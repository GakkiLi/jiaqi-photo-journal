// Author: Jiaqi LI
(() => {
  const excludedSavedPlaceNames=new Set(['Shanghai','Hangzhou','Arashiyama','Osaka','Kyoto','Nice','Compiegne']);
  const translate=text=>globalThis.siteI18n?siteI18n.t(text):text;
  const missingCountry='Location confirmed. Select a country or region for reliable map grouping.';
  function countryOptions(selected) {
    return `<option value="">${escapeHTML(translate('Country not specified'))}</option>${siteMap.countryOptions()
      .map(country=>`<option value="${country.code}" ${country.code===selected?'selected':''}>${escapeHTML(country.name)}</option>`).join('')}`;
  }
  function markup(photo={},records=[]) {
    const coordinates=[photo.location_latitude,photo.location_longitude];
    const confirmed=siteMap.validCoordinates(coordinates);
    const countryCode=siteMap.normalizeCountryCode(photo.location_country_code);
    const initialStatus=confirmed?(countryCode?'Location confirmed':missingCountry):photo.location?'Location not confirmed':'No location selected';
    const common=new Map();
    for (const record of records) {
      const point=[record.location_latitude,record.location_longitude];
      if (record.location && !excludedSavedPlaceNames.has(record.location) &&
        record.location_status==='confirmed' && siteMap.validCoordinates(point)) {
        const code=siteMap.normalizeCountryCode(record.location_country_code);
        const previous=common.get(record.location);
        if (!previous) common.set(record.location,{name:record.location,coordinates:point,countryCode:code,countryConflict:Boolean(record.location_country_code && !code)});
        else {
          previous.coordinates=point;
          if ((record.location_country_code && !code) || (code && previous.countryCode && code!==previous.countryCode)) {
            previous.countryCode='';
            previous.countryConflict=true;
          } else if (code && !previous.countryConflict) previous.countryCode=code;
        }
      }
    }
    return `<fieldset class="location-picker">
      <legend>Location</legend>
      <label>Place name<input name="location" maxlength="80" autocomplete="off" value="${escapeHTML(photo.location || '')}"></label>
      <label>Saved places<select class="location-saved"><option value="">Choose a place</option>${[...common.values()].map(place=>`<option value="${escapeHTML(JSON.stringify(place))}">${escapeHTML(place.name)}</option>`).join('')}</select></label>
      <button class="button button-outline location-search" type="button">Search locations</button>
      <div class="location-results" aria-label="Location candidates"></div>
      <label>Country or region<select name="location_country_code">${countryOptions(countryCode)}</select></label>
      <p class="location-status" role="status" data-location-message="${escapeHTML(initialStatus)}">${escapeHTML(initialStatus)}</p>
      <input type="hidden" name="location_status" value="${confirmed?'confirmed':photo.location_status==='legacy' || photo.location && !photo.location_status?'legacy':'pending'}">
      <input type="hidden" name="location_latitude" value="${confirmed?coordinates[0]:''}">
      <input type="hidden" name="location_longitude" value="${confirmed?coordinates[1]:''}">
      <svg class="location-preview" viewBox="0 0 660 320" role="img" aria-label="Selected location preview"></svg>
      <output class="location-coordinates">${confirmed?coordinates.map(value=>value.toFixed(5)).join(', '):''}</output>
      <a class="location-map-link" target="_blank" rel="noopener noreferrer" ${confirmed?`href="https://www.openstreetmap.org/?mlat=${coordinates[0]}&mlon=${coordinates[1]}#map=12/${coordinates[0]}/${coordinates[1]}"`:'hidden'}>Open detailed map</a>
      <details class="location-manual"><summary>Set location manually</summary>
        <div class="location-coordinate-inputs"><label>Latitude<input class="location-latitude" type="number" min="-90" max="90" step="any"></label><label>Longitude<input class="location-longitude" type="number" min="-180" max="180" step="any"></label></div>
        <button type="button" class="button button-outline location-set">Confirm coordinates</button>
      </details>
      <button type="button" class="button button-outline location-clear">Keep location unconfirmed</button>
    </fieldset>`;
  }
  function mount(container) {
    container.querySelectorAll('.location-picker').forEach(picker=>{
      const input=picker.querySelector('[name="location"]');
      const status=picker.querySelector('.location-status');
      const results=picker.querySelector('.location-results');
      const latitude=picker.querySelector('[name="location_latitude"]');
      const longitude=picker.querySelector('[name="location_longitude"]');
      const country=picker.querySelector('[name="location_country_code"]');
      const savedSelect=picker.querySelector('.location-saved');
      const state={timer:null,controller:null,updatePreview:()=>{}};
      const say=text=>{status.dataset.locationMessage=text;status.textContent=translate(text);};
      const confirmedMessage=()=>say(country.value?'Location confirmed':missingCountry);
      const invalidate=(clearCountry=true)=>{
        clearTimeout(state.timer);
        state.controller?.abort();
        state.controller=null;
        latitude.value=''; longitude.value='';
        if (clearCountry) country.value='';
        picker.querySelector('[name="location_status"]').value='pending';
        picker.querySelector('.location-coordinates').textContent='';
        picker.querySelector('.location-map-link').hidden=true;
        picker.querySelector('.location-latitude').value='';
        picker.querySelector('.location-longitude').value='';
        results.replaceChildren();
        state.updatePreview(null);
      };
      const select=(coordinates,name,countryCode)=>{
        if (busyForm(picker)) return;
        if (!siteMap.validCoordinates(coordinates)) return;
        if (!(name || input.value).trim()) { say('Enter a place name first'); return; }
        invalidate(false);
        if (name) input.value=name;
        if (countryCode!==undefined) country.value=siteMap.normalizeCountryCode(countryCode);
        latitude.value=coordinates[0]; longitude.value=coordinates[1];
        picker.querySelector('[name="location_status"]').value='confirmed';
        picker.querySelector('.location-latitude').value=coordinates[0];
        picker.querySelector('.location-longitude').value=coordinates[1];
        picker.querySelector('.location-coordinates').textContent=coordinates.map(value=>value.toFixed(5)).join(', ');
        const link=picker.querySelector('.location-map-link');
        link.href=`https://www.openstreetmap.org/?mlat=${coordinates[0]}&mlon=${coordinates[1]}#map=12/${coordinates[0]}/${coordinates[1]}`;
        link.hidden=false;
        state.updatePreview(coordinates);
        confirmedMessage();
      };
      const search=async()=>{
        if (!picker.isConnected || busyForm(picker)) return;
        clearTimeout(state.timer);
        state.controller?.abort();
        if (input.value.trim().length<2) { say('Enter at least two characters'); return; }
        const controller=new AbortController();
        state.controller=controller;
        const timeout=setTimeout(()=>controller.abort(),10000);
        results.replaceChildren();
        say('Searching locations...');
        try {
          const candidates=await siteMap.searchLocations(input.value.trim(),controller.signal);
          if (!picker.isConnected || busyForm(picker) || state.controller!==controller) return;
          results.replaceChildren(...candidates.map(place=>{
            const button=document.createElement('button');
            button.type='button'; button.className='location-candidate';
            button.textContent=place.label;
            button.addEventListener('click',()=>select(place.coordinates,place.value,place.countryCode));
            return button;
          }));
          say(candidates.length?'Select a location to confirm':'No matching location. The photo can still be saved.');
        } catch (error) {
          if (picker.isConnected && state.controller===controller) say('Location search unavailable. The photo can still be saved.');
        } finally { clearTimeout(timeout); }
      };
      input.addEventListener('input',()=>{
        invalidate();
        savedSelect.value='';
        say(input.value?'Location not confirmed':'No location selected');
        if (input.value.trim().length>=2) state.timer=setTimeout(search,600);
      });
      input.addEventListener('keydown',event=>{
        if (event.key==='Enter') { event.preventDefault(); search(); }
      });
      picker.querySelector('.location-search').addEventListener('click',search);
      savedSelect.addEventListener('change',event=>{
        if (!event.target.value) return;
        const place=JSON.parse(event.target.value);
        select(place.coordinates,place.name,place.countryCode);
      });
      country.addEventListener('change',()=>{
        if (picker.querySelector('[name="location_status"]').value==='confirmed') confirmedMessage();
      });
      picker.querySelector('.location-clear').addEventListener('click',()=>{
        invalidate(false);
        savedSelect.value='';
        say('Location not confirmed');
      });
      picker.querySelector('.location-set').addEventListener('click',()=>{
        const fields=[picker.querySelector('.location-latitude'),picker.querySelector('.location-longitude')];
        const point=fields.map(field=>field.value.trim()===''?NaN:Number(field.value));
        if (!siteMap.validCoordinates(point)) { say('Enter valid latitude and longitude'); return; }
        select(point);
      });
      const initial=latitude.value!=='' && longitude.value!==''?[Number(latitude.value),Number(longitude.value)]:null;
      if (initial) {
        picker.querySelector('.location-latitude').value=initial[0];
        picker.querySelector('.location-longitude').value=initial[1];
      }
      siteMap.locationPreview(picker.querySelector('.location-preview'),coordinates=>{
        if (!picker.querySelector('.location-manual').open || busyForm(picker)) return;
        select(coordinates);
      }).then(update=>{
        state.updatePreview=update;
        update(latitude.value!=='' && longitude.value!==''?[Number(latitude.value),Number(longitude.value)]:null);
      }).catch(()=>say('Map preview unavailable. Search or enter coordinates instead.'));
    });
  }
  function busyForm(picker) {
    return picker.querySelector('[name="location"]').disabled;
  }
  function values(data) {
    const location=String(data.get('location') || '').trim();
    const status=data.get('location_status');
    const rawCountryCode=String(data.get('location_country_code') || '').trim();
    const countryCode=siteMap.normalizeCountryCode(rawCountryCode);
    if (rawCountryCode && !countryCode) throw new Error(translate('Choose a valid country or region.'));
    if (countryCode && !location) throw new Error(translate('Enter a place name before selecting a country or region.'));
    const point=[data.get('location_latitude'),data.get('location_longitude')].map(value=>value===null || value===''?NaN:Number(value));
    const confirmed=location && status==='confirmed' && siteMap.validCoordinates(point);
    return {location,location_status:confirmed?'confirmed':location && status==='legacy'?'legacy':'pending',location_latitude:confirmed?point[0]:null,location_longitude:confirmed?point[1]:null,location_country_code:countryCode || null};
  }
  window.addEventListener('languagechange',()=>{
    document.querySelectorAll('.location-picker [name="location_country_code"]').forEach(select=>{
      select.innerHTML=countryOptions(select.value);
      const status=select.closest('.location-picker').querySelector('.location-status');
      status.textContent=translate(status.dataset.locationMessage);
    });
  });
  window.siteLocations={markup,mount,values};
})();