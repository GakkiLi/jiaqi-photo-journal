// Author: Jiaqi LI
(() => {
  let countryNames;
  const countryCodes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
  countryCodes.push('XK');
  const countryCodeSet=new Set(countryCodes);
  const presetCountries={shanghai:'CN',hangzhou:'CN',arashiyama:'JP',osaka:'JP',kyoto:'JP',nice:'FR',compiegne:'FR'};
  const portfolioCountryLabels={
    CN:{en:'China',zh:'中国',fr:'Chine',ja:'中国'},
    FR:{en:'France',zh:'法国',fr:'France',ja:'フランス'},
    JP:{en:'Japan',zh:'日本',fr:'Japon',ja:'日本'},
    KR:{en:'South Korea',zh:'韩国',fr:'Corée du Sud',ja:'韓国'},
    MC:{en:'Monaco',zh:'摩纳哥',fr:'Monaco',ja:'モナコ'}
  };
  function countryNameKey(value) {
    return value.normalize('NFKD').replace(/[\u0300-\u036f\u200B-\u200D\uFEFF]/g,'').toLowerCase()
      .replace(/[\u2018\u2019]/g,"'").replace(/[-\u2010-\u2015\u2212]/g,' ').replace(/\s+/g,' ').trim();
  }
  function countryLabel(code,names=new Intl.DisplayNames([siteI18n.language==='zh'?'zh-CN':siteI18n.language],{type:'region'})) {
    return code?(portfolioCountryLabels[code]?.[siteI18n.language] ?? names.of(code)):siteI18n.t('Country not specified');
  }
  function normalizeCountryCode(value) {
    const code=typeof value==='string'?value.trim().toUpperCase():'';
    return countryCodeSet.has(code)?code:'';
  }
  function countryOptions() {
    const language=siteI18n.language==='zh'?'zh-CN':siteI18n.language;
    const names=new Intl.DisplayNames([language],{type:'region'});
    const compare=new Intl.Collator(language,{sensitivity:'base'}).compare;
    return countryCodes.map(code=>({code,name:countryLabel(code,names)}))
      .sort((first,second)=>compare(first.name,second.name));
  }
  function countryDetails(location) {
    if (!countryNames) {
      countryNames=new Map();
      for (const language of ['en','zh-CN','fr','ja']) {
        const names=new Intl.DisplayNames([language],{type:'region'});
        for (const code of countryCodes) countryNames.set(countryNameKey(names.of(code)),code);
      }
      for (const [code,labels] of Object.entries(portfolioCountryLabels)) {
        for (const label of Object.values(labels)) countryNames.set(countryNameKey(label),code);
      }
      for (const [name,code] of Object.entries({
        'united states of america':'US','usa':'US','uk':'GB','great britain':'GB',
        'republic of korea':'KR','korea (south)':'KR','korea, republic of':'KR',
        '韓國':'KR','南韩':'KR','南韓':'KR','대한민국':'KR','한국':'KR',
        "people's republic of china":'CN','中國':'CN'
      })) countryNames.set(countryNameKey(name),code);
    }
    const parts=location.split(/[,，]/).map(part=>part.trim()).filter(Boolean);
    for (let length=parts.length;length>0;length--) {
      const code=countryNames.get(countryNameKey(parts.slice(-length).join(', ')));
      if (code) return {code,display:parts.slice(0,-length).join(', ') || location};
    }
    const preset=parts.length===1?countryNameKey(parts[0]):'';
    return {code:Object.hasOwn(presetCountries,preset)?presetCountries[preset]:'',display:location};
  }
  function photoCountry(photo) {
    return photo.location_country_code ? normalizeCountryCode(photo.location_country_code) : countryDetails(photo.location || '').code;
  }
  window.siteCountries={countryLabel,normalizeCountryCode,countryOptions,countryDetails,photoCountry};
})();
