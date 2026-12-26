import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const sandbox={window:{},AbortSignal,URLSearchParams};
for(const file of ['places-data.js','building-search.js'])vm.runInNewContext(read(file),sandbox);
const guide=sandbox.window.CityBuildings;
const catalog=JSON.parse(read('guide/catalog.json'));
test('every reference view resolves to one local story',()=>{
 const index=JSON.parse(read('guide/index.json'));
 assert.deepEqual(index.map(x=>x.id),catalog.map(p=>p.id));
 assert.equal(new Set(index.map(r=>r.id)).size,index.length);
 for(const entry of index)assert.equal(Buffer.from(entry.features,'base64').length%36,0);
});
test('district searches understand culture house abbreviations and street numbers',()=>{
 for(const term of ['ДК Зуева','дом культуры имени Зуева','Москва Лесная 18'])assert.equal(guide.search(catalog,term)[0].ru,'Дом культуры имени Зуева');
 assert.equal(guide.search(catalog,'Лесная 1').length,0);
 assert.equal(guide.search(catalog,'ДК ЗИЛ')[0].ru,'Дворец культуры ЗИЛ');
});
test('a building with no name or wiki article can be selected by its street address',()=>{
 const points=guide.osmPlaces({elements:[{type:'way',id:55,tags:{'addr:street':'Лесная','addr:housenumber':'17','building:material':'brick'},geometry:[{lat:55.7501,lon:37.599},{lat:55.7501,lon:37.61}]}]}, {lat:55.75,lng:37.6},'ru');
 assert.equal(points[0].name,'Лесная, 17');
 assert.ok(points[0].d>.01&&points[0].d<.012,'distance to wall rather than centre');
 assert.equal(guide.facts(points[0].tags,false)[0][1],'кирпич');
 assert.equal(guide.facts({},false).length,0);
});
test('if geometry is unavailable, reverse search still finds the district club and can load its details',async()=>{
 const requests=[];
 sandbox.fetch=async (url,options)=>{
  requests.push(url);assert.ok(!options.body);
  if(url.includes('overpass'))throw Error('offline');
  if(url.includes('api.openstreetmap.org'))return {ok:true,json:async()=>({elements:[{tags:{'building:levels':'3'}}]})};
  return {ok:true,json:async()=>({features:[{geometry:{coordinates:[37.5902,55.7792]},properties:{name:'Клуб',osm_type:'W',osm_id:12,osm_key:'amenity',osm_value:'community_centre'}}]})};
 };
 const [item]=await guide.near({lat:55.7791791,lng:37.5902123},'ru');
 assert.equal(item.name,'Клуб');
 assert.equal((await guide.details(item,'ru')).tags['building:levels'],'3');
 assert.ok(!requests.some(u=>u.includes('55.7791791')||u.includes('37.5902123')));
});
