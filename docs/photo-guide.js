// Only the reference index is fetched for matching. Never send the selected file off-device.
window.CityRoutePhotoGuide=({row,log,lang,notify})=>{
 const tr=(ru,en)=>lang()==='ru'?ru:en;
 function el(tag,cls,text){
  const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;
 }
 function button(text,action,cls='fg-action'){
  const b=el('button',cls,text);b.type='button';b.onclick=action;return b;
 }
 function link(text,href){
  const a=el('a','fg-link',text.replace(' ↗',''));a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 const picker=el('input');picker.type='file';picker.accept='image/*';picker.hidden=true;picker.id='guidePhoto';
 const icon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h4L9 4h6l2 2.5h4a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>';
 const camera=el('label','fg-camera');camera.htmlFor=picker.id;camera.innerHTML=icon;camera.tabIndex=0;
 camera.setAttribute('role','button');camera.setAttribute('aria-label','Фотогид / Photo guide');
 camera.title=tr('Узнать место по фото','Identify a landmark');
 camera.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();picker.click()}};
 row.prepend(camera);row.after(picker);
 function intro(){
  const b=button('',()=>picker.click(),'fg-intro');b.innerHTML=icon;
  b.append(el('strong','',tr('Узнать по фото','Choose photo')));return b;
 }
 let generation=0,catalog=[],refs;
 const loaded=new Map();
 function script(name){
  if(!loaded.has(name))loaded.set(name,new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src='guide/'+name+'.js';s.onload=resolve;
   s.onerror=()=>{loaded.delete(name);reject(Error(name))};document.head.append(s);
  }));
  return loaded.get(name);
 }
 async function read(name){
  const r=await fetch('guide/'+name+'.json',{cache:'no-cache'});
  if(!r.ok)throw Error('Missing guide asset');return r.json();
 }
 const buildings=window.CityBuildings;
 async function recognizeText(canvas){
  await script('ocr/tesseract.min');
  const root=new URL('guide/ocr/',document.baseURI).href;
  const worker=await window.Tesseract.createWorker('rus',1,{
   workerPath:root+'worker.min.js',corePath:root+'tesseract-core-lstm.wasm.js',langPath:root,
   workerBlobURL:false,cachePath:'cityroute-signs'
  });
  try{
   await worker.setParameters({tessedit_pageseg_mode:'11'});
   const {data}=await worker.recognize(canvas,{}, {text:true,tsv:true});
   const words=(data.tsv||'').split('\n').map(line=>line.split('\t'))
    .filter(r=>r[0]==='5'&&Number(r[10])>=55&&/[а-яё]{2}|\d/i.test(r[11])).map(r=>r[11]);
   return words.join(' ').slice(0,100).trim();
  }finally{await worker.terminate()}
 }
 async function wiki(language,params){
  const url=new URL('https://'+language+'.wikipedia.org/w/api.php');
  url.search=new URLSearchParams({action:'query',format:'json',formatversion:2,origin:'*',...params});
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)});
  const data=await response.json();if(!data.query)throw Error('No Wikipedia data');
  return data.query;
 }
 const byName=p=>p[lang()]||p.name;
 const distance=(a,b)=>window.CityRoutePlaces.haversine(a,b);
 const units=d=>d<1?Math.max(1,Math.round(d*1000))+tr(' м',' m'):d.toFixed(1)+tr(' км',' km');
 const map=p=>'https://yandex.ru/maps/?'+new URLSearchParams({ll:p.lng+','+p.lat,z:'17',text:byName(p)});
 const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const landmarks=[
  [48.8556,2.2986,'Марсово поле','Champ de Mars'],[48.8616,2.2893,'Сады Трокадеро','Trocadéro Gardens'],
  [48.8655,2.2967,'Пале-де-Токио','Palais de Tokyo'],[48.8744,2.3072,'Музей Жакмар-Андре','Musée Jacquemart-André'],
  [41.8899,12.4905,'Арка Константина','Arch of Constantine'],[41.8925,12.4853,'Римский форум','Roman Forum'],[41.8892,12.4875,'Палатин','Palatine Hill'],
  [41.9022,12.4565,'Площадь Святого Петра','St. Peter’s Square'],[41.9065,12.4536,'Музеи Ватикана','Vatican Museums'],[41.9031,12.4663,'Замок Святого Ангела','Castel Sant’Angelo'],
  [41.4043,2.1767,'Сквер Гауди','Plaça de Gaudí'],[41.4136,2.1744,'Госпиталь Сан-Пау','Hospital de Sant Pau'],[41.3954,2.1619,'Дом Мила','Casa Milà'],
  [52.5186,13.3762,'Рейхстаг','Reichstag'],[52.5164,13.379,'Парижская площадь','Pariser Platz'],[52.514,13.3788,'Мемориал жертвам Холокоста','Holocaust Memorial'],
  [51.4993,-.1273,'Вестминстерское аббатство','Westminster Abbey'],[51.5009,-.1220,'Вестминстерский мост','Westminster Bridge'],[51.5033,-.1195,'Лондонский глаз','London Eye'],
  [51.5081,-.0761,'Лондонский Тауэр','Tower of London'],[51.5054,-.0813,'Крейсер «Белфаст»','HMS Belfast'],[51.5073,-.0718,'Доки Святой Екатерины','St Katharine Docks']
 ].map(([lat,lng,ru,en])=>({lat,lng,ru,en}));
 function around(center,limit,all=false){
  const points=all?catalog:[...catalog,...landmarks,...window.CityRoutePlaces.items,...window.CityRouteGuide.regions.flatMap(r=>r.items)];
  const result=[];
  for(const p of points.map(p=>({...p,d:distance(p,center)})).filter(p=>p.d<=limit&&(all||p.d>.045)).sort((a,b)=>a.d-b.d)){
   if(result.some(q=>distance(q,p)<.045))continue;
   result.push(p);
  }
  return result;
 }
 const wikiPlace=p=>({name:p.title,pageid:p.pageid,lat:p.lat,lng:p.lon});
 async function geoWiki(center,language){
  const location=center.lat.toFixed(3)+'|'+center.lng.toFixed(3);
  const {geosearch}=await wiki(language,{list:'geosearch',gscoord:location,gsradius:1200,gslimit:10});
  return geosearch.map(wikiPlace).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng));
 }
 // A geotag can point to several buildings. Only request public thumbnails
 // after the user explicitly chooses to look up that area.
 async function compareArea(gps,language,photo,active){
  const center=gps.lat.toFixed(3)+'|'+gps.lng.toFixed(3);
  const {pages=[]}=await wiki(language,{generator:'geosearch',ggscoord:center,ggsradius:720,ggslimit:25,
   prop:'coordinates|pageimages',piprop:'thumbnail',pithumbsize:330,pilimit:25});
  const options=pages.filter(p=>p.coordinates?.length).map(p=>{
   const {lat,lon}=p.coordinates[0];
   return {...wikiPlace({...p,lat,lon}),d:distance(gps,{lat,lng:lon}),image:p.thumbnail?.source};
  }).sort((a,b)=>a.d-b.d);
  if(!options.length)return {options:await geoWiki(gps,language)};
  if(!window.GuideVision||!active())return {options};
  const refs=[];
  await Promise.all(options.filter(p=>p.image).slice(0,10).map(async p=>{
   try{
    const url=new URL(p.image);
    if(url.protocol!=='https:'||!['upload.wikimedia.org','thumb.wikimedia.org'].includes(url.hostname))return;
    const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5500)});
    if(!r.ok||!active())return;
    const blob=await r.blob();if(blob.size>2000000||!active())return;
    const image=await createImageBitmap(blob);
    try{
     const data=window.GuideVision.describe(image);
     refs.push({id:p.pageid,features:btoa(String.fromCharCode(...new Uint8Array(data.buffer)))});
    }finally{image.close()}
   }catch{/* Keep a selectable title if a thumbnail cannot be read. */}
  }));
  const id=active()&&refs.length?await window.GuideVision.match(photo,refs,active):null;
  if(id)options.sort((a,b)=>Number(b.pageid===id)-Number(a.pageid===id));
  return {options,id};
 }
 function nearby(body,place,remote=[]){
  const points=remote.length?remote.map(q=>({...q,d:distance(q,place)})).filter(p=>p.d>.04&&p.pageid!==place.pageid):around(place,2);
  if(!points.length)return;
  body.append(el('h4','',tr('Рядом · по прямой','Nearby · straight line')));
  for(const p of points.slice(0,3)){
   const a=link(byName(p),map(p));a.classList.add('fg-place');a.append(el('span','',units(p.d)));body.append(a);
  }
 }
 // P186 lists documented materials. A missing statement is not a reason to guess.
 async function materials(id,language,target){
  if(!/^Q[0-9]+$/.test(id))return;
  async function entities(ids,props){
   const params=new URLSearchParams({action:'wbgetentities',ids:ids.join('|'),props,format:'json',origin:'*',languages:language});
   const response=await fetch('https://www.wikidata.org/w/api.php?'+params,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
   return (await response.json()).entities;
  }
  const entity=(await entities([id],'claims'))[id];
  const ids=(entity.claims?.P186||[]).filter(s=>s.rank!=='deprecated').map(s=>s.mainsnak.datavalue?.value?.id).filter(v=>/^Q[0-9]+$/.test(v)).slice(0,6);
  if(!ids.length||!target.isConnected)return;
  const labels=await entities(ids,'labels');
  const names=[...new Set(ids.map(i=>labels[i]?.labels?.[language]?.value).filter(Boolean))];
  if(names.length)target.append(el('h4','',tr('Материалы','Materials')),el('p','',names.join(', ')),link('Wikidata ↗','https://www.wikidata.org/wiki/'+id+'#P186'));
 }
 function guideCard(card,gps){
  const body=el('section','fg-body');card.append(body);
  const active=()=>card.isConnected;
  let revision=0;
  function show(...items){
   revision++;body.replaceChildren(...items);
   if(active())log.scrollTop=card.offsetTop-8;
  }
  function change(){return button(tr('Уточнить место','Choose another place'),()=>choose())}
  const mapLabel=()=>tr('На карте ↗','View map ↗');
  function story(p,guess=false){
   const links=el('div','fg-links');
   links.append(link(mapLabel(),map(p)),link(tr('О месте ↗','Read more ↗'),p.source));
   show(el('small','fg-label',guess?tr('По фото · похоже на','Photo match · looks like'):tr('Твой выбор','Your selection')),
    el('h3','',byName(p)),...(p.address?[el('small','fg-info',p.city+' · '+p.address)]:[]),el('p','',lang()==='ru'?p.story:p.storyEn),links);
   nearby(body,p);
   if(!body.querySelector('.fg-place'))body.append(button(tr('Найти рядом в Википедии','Find nearby on Wikipedia'),async e=>{
    const b=e.currentTarget;b.disabled=true;
    try{const items=await geoWiki(p,lang());if(!b.isConnected)return;nearby(body,p,items);if(body.querySelector('.fg-place'))b.remove();else b.textContent=tr('Нет мест поблизости','No nearby places')}
    catch{b.disabled=false;b.textContent=retry()}
   }));
   body.append(change());
  }
  const retry=()=>tr('Нет ответа · повторить','No response · retry');
  function options(list,places){
   list.replaceChildren();
   for(const p of places.slice(0,24)){
    const b=button('',()=>p.osm?building(p,places):p.pageid?article(p):story(p),'fg-choice');
    const copy=el('span','fg-choice-copy');copy.append(el('strong','',byName(p)));
    const detail=[p.city,p.address!==p.name?p.address:null,p.pageid?'Wikipedia':null].filter(Boolean).join(' · ');
    if(detail)copy.append(el('small','',detail));
    b.append(copy,el('span','',Number.isFinite(p.d)?units(p.d)+' ›':'›'));list.append(b);
   }
   if(places.some(p=>p.osm))list.append(osmCredit());
  }
  async function article(p){
   show(el('p','',tr('Ищу справку…','Looking up the article…')),change());
   const key=revision,language=lang();
   try{
    const {pages}=await wiki(language,{pageids:p.pageid,prop:'extracts|coordinates|pageprops',exintro:1,explaintext:1,exchars:680});
    if(!active()||key!==revision)return;
    const page=pages[0],at=page.coordinates?.[0];
    const point={...p,name:page.title,lat:at?.lat??p.lat,lng:at?.lon??p.lng};
    const href='https://'+language+'.wikipedia.org/?curid='+p.pageid;
    const links=el('div','fg-links');
    links.append(link('Wikipedia ↗',href),link('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'));
    show(el('small','fg-label',tr('Твой выбор','Your selection')),el('h3','',page.title),
      el('p','',page.extract||tr('Открой статью, чтобы узнать больше.','See the article for details.')),links);
    const facts=el('div'),more=el('div');body.append(facts,more,change());
    materials(page.pageprops?.wikibase_item,language,facts).catch(()=>{});
    if(Number.isFinite(point.lat)&&Number.isFinite(point.lng)){
     links.prepend(link(mapLabel(),map(point)));
     const close=await geoWiki(point,language).catch(()=>[]);
     if(more.isConnected)nearby(more,point,close);
    }
   }catch{if(key===revision)show(el('p','',retry()),button(byName(p),()=>article(p)),change())}
  }
  function osmCredit(){
   const a=link('© OpenStreetMap contributors','https://www.openstreetmap.org/copyright');
   a.classList.add('fg-credit');return a;
  }
  async function building(place,results){
   const parts=el('div','district-facts'),links=el('div','fg-links');
   const title=el('h3','',place.name);
   links.append(link(mapLabel(),map(place)),link('OpenStreetMap','https://www.openstreetmap.org/'+place.osm));
   show(el('small','fg-label',tr('Объект на карте','Map feature')),title,parts,links);
   if(card.querySelector('canvas')&&place.fromSearch)body.append(button(tr('Сравнить фото с местами рядом','Compare with photos nearby'),()=>choose(tr('Рядом с адресом','Near this address'),'',false,place)));
   const more=el('div','fg-neighbors');
   const close=results.filter(p=>p!==place&&p.osm!==place.osm&&distance(p,place)>.02&&distance(p,place)<2)
    .map(p=>({...p,d:distance(p,place)})).sort((a,b)=>a.d-b.d);
   nearby(more,place,close);body.append(more,osmCredit(),change());
   function render(p){
    title.textContent=p.name;
    parts.replaceChildren();
    if(p.address&&p.address!==p.name)parts.append(el('p','',p.address));
    const facts=buildings.facts(p.tags,lang()==='en');
    for(const [label,value] of facts){
     const line=el('div','fg-fact');line.append(el('span','',label),el('strong','',value));parts.append(line);
    }
    if(!facts.length)parts.append(el('p','fg-info',tr('Для этого дома на карте есть только адрес или название.','Only the address or name is available for this building.')));
    if(p.tags.wikipedia&&/^(ru|en):.+/.test(p.tags.wikipedia)){
     const [language,...name]=p.tags.wikipedia.split(':');
     const title=name.join(':');
     const source=link('Wikipedia','https://'+language+'.wikipedia.org/wiki/'+encodeURIComponent(title));
     parts.append(source);
     if(lang()===language)wiki(language,{titles:title,redirects:1,prop:'extracts',exintro:1,explaintext:1,exchars:500}).then(data=>{
      if(!source.isConnected||!data.pages?.[0]?.extract)return;
      source.before(el('p','',data.pages[0].extract));
      source.after(link('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'));
     }).catch(()=>{});
    }
    if(p.tags.wikidata&&!p.tags['building:material']&&!p.tags.material)materials(p.tags.wikidata,lang(),parts).catch(()=>{});
   }
   render(place);
   if(place.fromSearch){
    const detail=await buildings.details(place,lang()).catch(()=>null);
    if(detail&&parts.isConnected)render(detail);
   }
   if(!more.querySelector('.fg-place')&&more.isConnected){
    const found=await geoWiki(place,lang()).catch(()=>[]);
    if(more.isConnected&&found.length)nearby(more,place,found);
   }
  }
  function choose(reason,initial='',useHere=false,addressCenter=null){
   const field=el('input','fg-search'),list=el('div','fg-list'),info=el('small','fg-info');
   field.type='search';field.maxLength=100;field.value=initial;
   field.placeholder=tr('Название или город, улица, дом','Name or city, street, number');field.setAttribute('aria-label',field.placeholder);
   const position=el('div','fg-tools'),photo=card.querySelector('canvas');
   const loc=button(tr('Я у здания','I’m there'),here);
   const area=button(tr('Искать по геометке','Use photo GPS'),()=>searchArea(gps));
   const online=button('',search);
   const error=()=>tr('Поиск недоступен. Попробуй ещё раз или введи другое название.','Search unavailable. Try again or enter another name.');
   const hint=el('small','fg-info',tr('При поиске на карте запрос или координаты отправятся в OpenStreetMap, Photon и Википедию.','Online searches share a query or coordinates with OpenStreetMap, Photon and Wikipedia.'));
   const nearbyPlaces=gps?around(gps,.85,true):[];
   function local(){
    const term=normalize(field.value);
    const found=term?buildings.search(catalog,term):nearbyPlaces;
    options(list,found);online.disabled=!term;
    info.textContent=term?(found.length?tr('В каталоге','In the guide'):tr('Укажи город для точного поиска.','Include a city for better results.')):
     gps?tr('Ближайшие места из каталога по геометке','Guide entries near the photo'):
     tr('Например, «ДК Зуева» или «Москва, Лесная 18».','Try “Zuev Club” or a full street address.');
    online.textContent=tr('Найти на карте и в Википедии','Search map and Wikipedia');
   }
   function awaiting(text){
    const id=++revision;info.textContent=text;
    list.replaceChildren();return ()=>active()&&revision===id;
   }
   async function search(){
    const term=field.value.trim();if(!term)return;field.blur();
    const valid=awaiting(tr('Проверяю адрес…','Checking the address…'));
    const [osm,pages]=await Promise.allSettled([
     buildings.address(term,lang()).then(hits=>{
      if(valid()&&hits.length){options(list,hits);info.textContent=tr('Варианты на карте','Map results')}
      return hits;
     }),wiki(lang(),{list:'search',srsearch:term,srlimit:5})
    ]);
    if(!valid())return;
    const found=[...buildings.search(catalog,term).slice(0,3),...(osm.value||[]).map(p=>({...p,fromSearch:true})),...(pages.value?.search||[]).map(wikiPlace)];
    info.textContent=found.length?tr('Выбери дом или статью','Select a building or article'):
     osm.status==='rejected'&&pages.status==='rejected'?error():tr('Не нашёл. Попробуй улицу и номер дома.','No results. Try a street and house number.');
    options(list,found);
   }
   async function searchArea(center){
    const valid=awaiting(tr('Ищу дома, клубы и сооружения рядом…','Finding nearby buildings…'));
    const nearby=around(center,.75,true);
    if(nearby.length)options(list,nearby);
    const [osm,wikiResult]=await Promise.allSettled([
     buildings.near(center,lang()).then(points=>{
      if(valid()&&points.length){options(list,buildings.ranked(center,[...nearby,...points]));info.textContent=tr('Дома рядом · проверяю справки…','Nearby buildings · checking references…')}
      return points;
     }),photo?compareArea(center,lang(),photo,valid):geoWiki(center,lang()).then(options=>({options}))
    ]);
    if(!valid())return;
    const items=buildings.ranked(center,[...nearby,...(osm.value||[]),...(wikiResult.value?.options||[])]);
    const matched=wikiResult.value?.id;
    if(matched)items.sort((a,b)=>Number(b.pageid===matched)-Number(a.pageid===matched));
    info.textContent=matched?tr('Первое место похоже на фото. Проверь название.','The first place looks like the photo. Check the name.'):
     items.length?tr('По расстоянию. Выбери здание на снимке.','Nearby options. Select the building.'):
     osm.status==='rejected'&&wikiResult.status==='rejected'?error():tr('Поблизости ничего не нашёл. Введи адрес.','Nothing nearby. Enter the address.');
    options(list,items);
   }
   function here(){
    const valid=awaiting(tr('Определяю местоположение…','Locating…'));
    const denied=()=>{if(valid())info.textContent=tr('Нет доступа к геопозиции. Введи адрес вручную.','Location unavailable. Enter an address.')};
    if(!navigator.geolocation){denied();return}
    navigator.geolocation.getCurrentPosition(({coords})=>{
     if(valid())searchArea({lat:coords.latitude,lng:coords.longitude});
    },denied,{enableHighAccuracy:true,maximumAge:15000,timeout:10000});
   }
   position.append(loc);if(gps)position.prepend(area);
   if(photo){
    const readSign=button(tr('Прочитать вывеску · до 7 МБ','Read Russian sign · up to 7 MB'),async()=>{
     const valid=awaiting(tr('Читаю надписи на устройстве…','Reading signs on this device…'));
     readSign.disabled=true;
     try{
      const text=await recognizeText(photo);
      if(!valid())return;
      if(text){field.value=text;local();info.textContent=tr('Проверь текст перед поиском.','Check the text before searching.')}
      else info.textContent=tr('Нет разборчивой надписи. Сфотографируй вывеску крупнее.','No readable text. Try a closer photo.');
     }catch{if(valid())info.textContent=tr('Не удалось прочитать. Можно ввести текст вручную.','Cannot read the sign. Try typing it.')}
     finally{readSign.disabled=false}
    });
    position.append(readSign);
   }
   field.oninput=()=>{revision++;local()};
   field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();online.click()}};
   show(el('h3','',reason||tr('Какое это место?','Which place is this?')),position,field,online,info,list,hint);local();
   if(addressCenter)searchArea(addressCenter);
   else if(useHere)here();
   else if(!initial&&!photo)field.focus({preventScroll:true});
  }
  return {story,choose};
 }
 picker.onchange=async()=>{
  const file=picker.files?.[0];picker.value='';if(!file)return;
  if(file.size>24*1024*1024||!/^image\/(jpe?g|png|webp|heic|heif|avif)$/i.test(file.type)){
   notify(tr('Выбери фотографию до 24 МБ, например JPEG или PNG.','Choose a photo up to 24 MB, such as JPEG or PNG.'));return;
  }
  if(log.querySelector('.fg-loading'))return;
  const key=++generation,card=el('article','fg-card'),status=el('p','fg-loading',tr('Сравниваю с фото из каталога…','Comparing landmark photos…'));
  log.querySelector('.cr-ai-examples')?.remove();log.append(card);card.append(status);log.scrollTop=log.scrollHeight;
  const current=()=>key===generation&&card.isConnected;
  const url=URL.createObjectURL(file),img=new Image();
  let gps=null;
  try{
   img.src=url;await img.decode();if(!current())return;
   const canvas=el('canvas','fg-preview'),scale=Math.min(1,1500/Math.max(img.width,img.height));
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   canvas.setAttribute('aria-label',tr('Твоя фотография','Your photo'));card.prepend(canvas);
   log.scrollTop=log.scrollHeight;
   const [places,coordinates]=await Promise.all([
    catalog.length?catalog:read('catalog'),
    script('exifr.min').then(()=>window.exifr.gps(file)).catch(()=>null)
   ]);
   catalog=places;
   if(Number.isFinite(coordinates?.latitude)&&Number.isFinite(coordinates?.longitude)&&Math.abs(coordinates.latitude)<=90&&Math.abs(coordinates.longitude)<=180)
    gps={lat:coordinates.latitude,lng:coordinates.longitude};
   if(!current())return;
   await Promise.all([script('jsfeat.min').then(()=>script('vision')),refs?null:read('index').then(data=>{refs=data})]);
   const id=await window.GuideVision.match(img,refs,current);
   if(!current())return;
   const place=catalog.find(p=>p.id===id);
   status.remove();const view=guideCard(card,gps);
   if(place&&(!gps||distance(place,gps)<2))view.story(place,true);
   else view.choose(tr('Уточним место','Let’s narrow it down'));
  }catch{
   if(!current())return;
   status.remove();
   if(card.querySelector('canvas'))guideCard(card,gps).choose(tr('Сравнение фото недоступно','Photo matching unavailable'));
   else{card.remove();notify(tr('Не удалось открыть снимок. Попробуй JPEG или PNG.','Cannot open the photo. Try JPEG or PNG.'))}
  }finally{URL.revokeObjectURL(url);if(!current())status.remove()}
 };
 async function find(term='',here=false){
  const card=el('article','fg-card');
  log.querySelector('.cr-ai-examples')?.remove();log.append(card);
  const title=tr('Поиск здания','Find a building');
  const view=guideCard(card,null);
  if(!catalog.length)catalog=await read('catalog').catch(()=>[]);
  if(!card.isConnected)return;
  if(here){view.choose(title,term,true);return}
  const found=term&&buildings.search(catalog,term);
  if(found.length===1&&term.length>=4)view.story(found[0]);
  else view.choose(title,term);
 }
 return {intro,find,reset(){generation++}};
};
