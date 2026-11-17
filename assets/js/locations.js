(() => {
  const defaults=[
    {name:'Shanghai',coordinates:[31.2304,121.4737]},
    {name:'Hangzhou',coordinates:[30.2741,120.1551]},
    {name:'Arashiyama',coordinates:[35.0094,135.6668]},
    {name:'Osaka',coordinates:[34.6937,135.5023]},
    {name:'Kyoto',coordinates:[35.0116,135.7681]},
    {name:'Nice',coordinates:[43.7102,7.262]},
    {name:'Compiegne',coordinates:[49.4179,2.8261]}
  ];
  const hiddenPlacesKey='jiaqi-photo-journal.hidden-saved-places.v1';
  const defaultNames=new Set(defaults.map(place=>place.name));
  const translate=text=>globalThis.siteI18n?siteI18n.t(text):text;
  function hiddenPlaces() {
    try {
      const saved=localStorage.getItem(hiddenPlacesKey);
      if (!saved) return new Set();
      const names=JSON.parse(saved);
      if (!Array.isArray(names) || names.some(name=>typeof name!=='string')) {
        throw new Error('Saved-place exclusions are invalid.');
      }
      return new Set(names);
    } catch (error) {
      console.warn('Saved-place exclusions could not be loaded:',error);
      return new Set();
    }
  }
  function markup(photo={},records=[]) {
    const coordinates=[photo.location_latitude,photo.location_longitude];
    const confirmed=siteMap.validCoordinates(coordinates);
    const common=new Map(defaults.map(place=>[place.name,place]));
    for (const record of records) {
      const point=[record.location_latitude,record.location_longitude];
      if (record.location && record.location_status==='confirmed' && siteMap.validCoordinates(point)) {
        common.set(record.location,{name:record.location,coordinates:point,removable:!defaultNames.has(record.location)});
      }
    }
    const hidden=hiddenPlaces();
    const places=[...common.values()].filter(place=>!hidden.has(place.name) || defaultNames.has(place.name));
    return `<fieldset class="location-picker">
      <legend>Location</legend>
      <label>Place name<input name="location" maxlength="80" autocomplete="off" value="${escapeHTML(photo.location || '')}"></label>
      <label>Saved places<select class="location-saved"><option value="">Choose a place</option>${places.map(place=>`<option data-place-name="${escapeHTML(place.name)}" data-removable="${place.removable?'true':'false'}" value="${escapeHTML(JSON.stringify(place))}">${escapeHTML(place.name)}</option>`).join('')}</select></label>
      <button class="button button-outline location-delete" type="button" data-i18n="Remove saved place" disabled>Remove saved place</button>
      <button class="button button-outline location-search" type="button">Search locations</button>
      <div class="location-results" aria-label="Location candidates"></div>
      <p class="location-status" role="status">${confirmed?'Location confirmed':photo.location?'Location not confirmed':'No location selected'}</p>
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
      const savedSelect=picker.querySelector('.location-saved');
      const deleteButton=picker.querySelector('.location-delete');
      const state={timer:null,controller:null,updatePreview:()=>{}};
      const say=text=>{status.textContent=translate(text);};
      const invalidate=()=>{
        clearTimeout(state.timer);
        state.controller?.abort();
        state.controller=null;
        latitude.value=''; longitude.value='';
        picker.querySelector('[name="location_status"]').value='pending';
        picker.querySelector('.location-coordinates').textContent='';
        picker.querySelector('.location-map-link').hidden=true;
        picker.querySelector('.location-latitude').value='';
        picker.querySelector('.location-longitude').value='';
        results.replaceChildren();
        state.updatePreview(null);
      };
      const select=(coordinates,name)=>{
        if (busyForm(picker)) return;
        if (!siteMap.validCoordinates(coordinates)) return;
        if (!(name || input.value).trim()) { say('Enter a place name first'); return; }
        invalidate();
        if (name) input.value=name;
        latitude.value=coordinates[0]; longitude.value=coordinates[1];
        picker.querySelector('[name="location_status"]').value='confirmed';
        picker.querySelector('.location-latitude').value=coordinates[0];
        picker.querySelector('.location-longitude').value=coordinates[1];
        picker.querySelector('.location-coordinates').textContent=coordinates.map(value=>value.toFixed(5)).join(', ');
        const link=picker.querySelector('.location-map-link');
        link.href=`https://www.openstreetmap.org/?mlat=${coordinates[0]}&mlon=${coordinates[1]}#map=12/${coordinates[0]}/${coordinates[1]}`;
        link.hidden=false;
        state.updatePreview(coordinates);
        say('Location confirmed');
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
            button.addEventListener('click',()=>select(place.coordinates,place.value));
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
        deleteButton.disabled=true;
        say(input.value?'Location not confirmed':'No location selected');
        if (input.value.trim().length>=2) state.timer=setTimeout(search,600);
      });
      input.addEventListener('keydown',event=>{
        if (event.key==='Enter') { event.preventDefault(); search(); }
      });
      picker.querySelector('.location-search').addEventListener('click',search);
      savedSelect.addEventListener('change',event=>{
        if (!event.target.value) return;
        const option=event.target.selectedOptions[0];
        const place=JSON.parse(event.target.value);
        deleteButton.disabled=option.dataset.removable!=='true';
        select(place.coordinates,place.name);
      });
      deleteButton.addEventListener('click',()=>{
        const option=savedSelect.selectedOptions[0];
        if (!option || option.dataset.removable!=='true') return;
        const name=option.dataset.placeName;
        const first=translate('Remove “{place}” from Saved places on this device? Existing photo locations will not change.')
          .replace('{place}',()=>name);
        if (!confirm(first)) return;
        const second=translate('Confirm removal of “{place}” from Saved places? Photo data and the map will remain unchanged.')
          .replace('{place}',()=>name);
        if (!confirm(second)) return;
        try {
          const hidden=hiddenPlaces();
          hidden.add(name);
          localStorage.setItem(hiddenPlacesKey,JSON.stringify([...hidden]));
        } catch (error) {
          console.error('Saved place could not be removed:',error);
          say('This saved place could not be removed. Check browser storage and try again.');
          return;
        }
        document.querySelectorAll('.location-saved').forEach(selectElement=>{
          for (const savedOption of [...selectElement.options]) {
            if (savedOption.dataset.placeName===name && savedOption.dataset.removable==='true') savedOption.remove();
          }
          if (selectElement.selectedOptions[0]?.dataset.placeName===name) selectElement.value='';
          const currentOption=selectElement.selectedOptions[0];
          selectElement.closest('.location-picker').querySelector('.location-delete').disabled=
            currentOption?.dataset.removable!=='true';
        });
        say('Saved-place suggestion removed. Existing photo locations were not changed.');
      });
      picker.querySelector('.location-clear').addEventListener('click',()=>{
        invalidate();
        savedSelect.value='';
        deleteButton.disabled=true;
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
    const point=[data.get('location_latitude'),data.get('location_longitude')].map(value=>value===null || value===''?NaN:Number(value));
    const confirmed=location && status==='confirmed' && siteMap.validCoordinates(point);
    return {location,location_status:confirmed?'confirmed':location && status==='legacy'?'legacy':'pending',location_latitude:confirmed?point[0]:null,location_longitude:confirmed?point[1]:null};
  }
  window.siteLocations={markup,mount,values};
})();