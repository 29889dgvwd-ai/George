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
  const copy=el('span');copy.append(el('strong','',tr('Узнать место по фото','Identify a landmark')),el('small','',tr('Фото остаётся на устройстве','Photo stays on your device')));
  b.append(copy);return b;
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
  const {pages=[]}=await wiki(language,{generator:'geosearch',ggscoord:center,ggsradius:900,ggslimit:10,
   prop:'coordinates|pageimages',piprop:'thumbnail',pithumbsize:330,pilimit:10});
  const options=pages.filter(p=>p.coordinates?.length).map(p=>{
   const {lat,lon}=p.coordinates[0];
   return {...wikiPlace({...p,lat,lon}),d:distance(gps,{lat,lng:lon}),image:p.thumbnail?.source};
  }).sort((a,b)=>a.d-b.d);
  if(!options.length)return {options:await geoWiki(gps,language)};
  if(!window.GuideVision||!active())return {options};
  const refs=[];
  await Promise.all(options.filter(p=>p.image).slice(0,6).map(async p=>{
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
    el('h3','',byName(p)),el('p','',lang()==='ru'?p.story:p.storyEn),links);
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
   for(const p of places.slice(0,5)){
    const b=button(byName(p),()=>p.pageid?article(p):story(p),'fg-choice');
    b.append(el('span','',Number.isFinite(p.d)?units(p.d)+' ›':'›'));list.append(b);
   }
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
  function choose(reason){
   const field=el('input','fg-search'),list=el('div','fg-list'),info=el('small','fg-info');
   field.type='search';field.maxLength=100;field.placeholder=tr('Название здания или места','Building or place name');field.setAttribute('aria-label',field.placeholder);
   const nearbyPlaces=gps?around(gps,.85,true):[];
   function local(){
    const term=normalize(field.value);
    const found=term?catalog.filter(p=>normalize(p.ru+' '+p.en).includes(term)):nearbyPlaces;
    options(list,found);
    info.textContent=term?'':gps?tr('Варианты по геометке снимка. В Википедию уйдут округлённые координаты только по кнопке ниже.','Photo GPS suggestions. Only the button below sends rounded coordinates to Wikipedia.'):tr('Можно найти место по названию.','You can search by name.');
    online.disabled=!term&&!gps;
    online.textContent=term||!gps?tr('Искать название в Википедии','Search Wikipedia by name'):tr('Искать рядом в Википедии','Search nearby on Wikipedia');
   }
   const online=button('',async()=>{
    const term=field.value.trim(),language=lang(),key=++revision;online.disabled=true;
    info.textContent=tr('Ищу места…','Searching…');
    try{
     const results=term?{options:(await wiki(language,{list:'search',srsearch:term,srlimit:5})).search.map(wikiPlace)}
       :await compareArea(gps,language,card.querySelector('canvas'),()=>active()&&key===revision);
     if(key!==revision||!active())return;
     options(list,results.options);
     info.textContent=results.id?tr('Первое место похоже на фото. Проверь название.','The first place looks like the photo. Check the name.')
      :results.options.length?tr('Выбери статью','Select an article'):tr('Попробуй другое название.','Try another name.');
    }catch{if(key===revision)info.textContent=retry()}
    finally{if(key===revision)online.disabled=false}
   });
   field.oninput=()=>{revision++;local()};
   show(el('h3','',reason||tr('Какое это место?','Which place is this?')),field,info,list,online);local();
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
   const canvas=el('canvas','fg-preview'),scale=Math.min(1,620/Math.max(img.width,img.height));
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
   if(place&&(!gps||distance(place,gps)<5))view.story(place,true);
   else view.choose(tr('Не удалось уверенно узнать место','No confident match'));
  }catch{
   if(!current())return;
   status.remove();
   if(card.querySelector('canvas'))guideCard(card,gps).choose(tr('Сравнение фото недоступно','Photo matching unavailable'));
   else{card.remove();notify(tr('Не удалось открыть снимок. Попробуй JPEG или PNG.','Cannot open the photo. Try JPEG or PNG.'))}
  }finally{URL.revokeObjectURL(url);if(!current())status.remove()}
 };
 return {intro,reset(){generation++}};
};
