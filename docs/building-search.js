// Only send coordinates or a confirmed text query. Photos never leave the browser.
(()=>{
'use strict';
const km=window.CityRoutePlaces.haversine;
const normalize=s=>String(s||'').toLowerCase().replaceAll('ё','е')
 .replace(/(^|\s)дк(?=\s|$)/gu,' дом культуры ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const tokens=s=>normalize(s).split(' ').filter(x=>x&&!['д','им','имени','ул','улица','проспект','пер','район','г','года'].includes(x));
const fold=w=>w.length>=6?w.replace(/(ого|ому|ова|ева|ой|ом|ов|ев|ый|ий|ая|ых|а|у|е|ы|и)$/u,''):w;
function search(items,text){
 const words=tokens(text);
 if(!words.length)return [];
 return items.map(p=>{
  const name=[p.ru,p.en,p.address,p.city,p.aliases].join(' ');
  const keys=tokens(name);
  if(!words.every(w=>keys.some(k=>k===w||w.length>=3&&!/^\d/.test(w)&&(k.startsWith(w)||fold(k)===fold(w)))))return null;
  return {p,score:words.filter(w=>tokens(p.ru).includes(w)).length};
 }).filter(Boolean).sort((a,b)=>b.score-a.score).map(v=>v.p);
}
async function request(host,params){
 const r=await fetch(host+'?'+new URLSearchParams(params),{credentials:'omit',signal:AbortSignal.timeout(6000)});
 if(!r.ok)throw Error('Place provider unavailable');
 return r.json();
}
function point(t,lat,lng,language,osm){
 const address=[t['addr:street']||t['addr:place'],t['addr:housenumber']].filter(Boolean).join(', ');
 const name=t['name:'+language]||t.name||t['official_name']||address;
 if(!name||!Number.isFinite(lat)||!Number.isFinite(lng))return null;
 return {name,lat,lng,address,tags:t,osm};
}
// Compare distance to the nearest wall, not just the centre of a long building.
function nearestWall(origin,ring){
 const xScale=111320*Math.cos(origin.lat*Math.PI/180);
 let best=Infinity,previous;
 for(const p of ring||[]){
  if(!p)continue;
  const x=(p.lon-origin.lng)*xScale,y=(p.lat-origin.lat)*111320;
  if(previous){
   const dx=previous.x-x,dy=previous.y-y;
   const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
   best=Math.min(best,Math.hypot(x+t*dx,y+t*dy));
  }
  previous={x,y};
 }
 return best/1000;
}
function osmPlaces(data,origin,language){
 const items=[];
 for(const raw of data.elements||[]){
  const t=raw.tags||{},ring=raw.geometry||[];
  const p=raw.center||(!ring.length?raw:{lat:ring.reduce((s,p)=>s+p.lat,0)/ring.length,lon:ring.reduce((s,p)=>s+p.lon,0)/ring.length});
  const item=point(t,p.lat,p.lon,language,raw.type+'/'+raw.id);
  if(!item)continue;
  item.d=Math.min(km(origin,item),nearestWall(origin,ring));
  if(item.d<=.31)items.push(item);
 }
 return items;
}
async function near(origin,language){
 const lat=origin.lat.toFixed(4),lon=origin.lng.toFixed(4);
 const area='(around:235,'+lat+','+lon+')';
 const query='[out:json][timeout:8];('+[
  'way[building]["addr:housenumber"]','way[building][name]','nwr[historic][name]',
  'nwr[amenity~"^(community_centre|arts_centre|theatre|library|cinema|social_centre|place_of_worship|university|school)$"][name]',
  'nwr[tourism~"^(museum|attraction|gallery)$"][name]','nwr[man_made][name]','nwr[bridge][name]','nwr[heritage]'
 ].map(f=>f+area+';').join('')+');out geom 100;';
 const reverse=new URLSearchParams({lat,lon,radius:.24,limit:40});
 for(const type of ['building','historic','amenity:community_centre','amenity:arts_centre','amenity:library','amenity:theatre','amenity:cinema','tourism:museum','man_made','bridge'])
  reverse.append('osm_tag',type);
 const results=await Promise.allSettled([
  request('https://overpass-api.de/api/interpreter',{data:query}).then(data=>osmPlaces(data,origin,language)),
  request('https://photon.komoot.io/reverse',reverse).then(data=>photon(data,language))
 ]);
 if(results.every(v=>v.status==='rejected'))throw Error('No response');
 return ranked(origin,results.flatMap(v=>v.value||[]));
}
function ranked(origin,items){
 const seen=new Set(),rows=[];
 for(const p of items){
  p.d??=km(origin,p);
  p.rank=p.d-(p.tags?.name||p.story||p.pageid?0.022:0);
 }
 for(const p of items.sort((a,b)=>a.rank-b.rank)){
  const key=normalize(p.ru||p.name);
  if(seen.has(p.osm||p.id)||rows.some(q=>normalize(q.ru||q.name)===key&&km(p,q)<.12))continue;
  if(p.osm||p.id)seen.add(p.osm||p.id);rows.push(p);
 }
 return rows;
}
function photon(data,language){
 const kinds={N:'node',W:'way',R:'relation'};
 return (data.features||[]).map(f=>{
  const t=f.properties||{},[lon,lat]=f.geometry?.coordinates||[];
  if(!kinds[t.osm_type]||!t.osm_id||(!t.housenumber&&!t.name))return null;
  const p=point({name:t.name,'addr:street':t.street,'addr:housenumber':t.housenumber,[t.osm_key]:t.osm_value},lat,lon,language,kinds[t.osm_type]+'/'+t.osm_id);
  if(p){p.city=t.city||t.district;p.fromSearch=true}
  return p;
 }).filter(Boolean);
}
async function address(text,language,center){
 const q={q:text,limit:12};
 if(center)Object.assign(q,{lat:center.lat.toFixed(3),lon:center.lng.toFixed(3)});
 return photon(await request('https://photon.komoot.io/api/',q),language);
}
async function details(place,language){
 if(!/^(node|way|relation)\/\d+$/.test(place.osm))return place;
 const row=await request('https://api.openstreetmap.org/api/0.6/'+place.osm+'.json',{});
 const t=row.elements?.[0]?.tags;
 if(!t)return place;
 return {...place,...point({...place.tags,...t},place.lat,place.lng,language,place.osm)};
}
const types={
 community_centre:['Дом культуры или общественный центр','Community centre'],arts_centre:['Центр искусств','Arts centre'],
 apartments:['Многоквартирный дом','Apartment building'],residential:['Жилой дом','Residential building'],house:['Дом','House'],
 theatre:['Театр','Theatre'],library:['Библиотека','Library'],cinema:['Кинотеатр','Cinema'],museum:['Музей','Museum'],
 school:['Школа','School'],industrial:['Промышленное здание','Industrial building'],commercial:['Коммерческое здание','Commercial building'],
 tower:['Башня','Tower'],water_tower:['Водонапорная башня','Water tower'],church:['Церковь','Church'],office:['Офисное здание','Office building'],
 bridge:['Мост','Bridge'],monument:['Памятник','Monument'],university:['Университет','University'],civic:['Общественное здание','Public building']
};
function facts(tags,english){
 const t=tags||{},type=[t.amenity,t.tourism,t.historic,t.man_made,t.building,t.bridge==='yes'?'bridge':''].find(k=>Object.hasOwn(types,k));
 const translate={brick:'кирпич',concrete:'бетон',reinforced_concrete:'железобетон',concrete_plates:'бетонные панели',glass:'стекло',wood:'дерево',timber:'дерево',stone:'камень',steel:'сталь',metal:'металл',plaster:'штукатурка',sandstone:'песчаник',granite:'гранит'};
 const material=t['building:material']||t.material;
 return [
  ['Назначение','Use',types[type]?.[english?1:0]],['Дата постройки','Built',t['building:year']||t['year_of_construction']],
  ['Дата','Date',t.start_date?.replace('..','–')],['Архитектор','Architect',t.architect||t['architect:name']],
  [t['building:material']?'Материал фасада':'Материал',t['building:material']?'Exterior':'Material',material?.split(';').map(m=>!english&&translate[m]||m.replaceAll('_',' ')).join(', ')],
  ['Этажей','Floors',t['building:levels']],['Прежнее название','Former name',t.old_name],['Стиль','Style',!english&&t['building:architecture']==='constructivism'?'конструктивизм':t['building:architecture']||t.architecture]
 ].filter(r=>r[2]).map(r=>[r[english?1:0],r[2]]);
}
window.CityBuildings={near,address,details,search,ranked,osmPlaces,facts};
})();
