// CityRoute saved walks: quick Yandex routes and earlier CityRoute geometry versions.
(()=>{'use strict';
const KEY='cityroute-saved-itineraries-v1',list=document.getElementById('walksList');if(!list)return;
const node=(tag,value,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e};
let saved=[];try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(data))saved=data.filter(x=>x&&(x.v===3&&Array.isArray(x.waypoints)||x.data?.trip?.legs?.length))}catch{}
const tr=(ru,en)=>document.body.classList.contains('english')?en:ru;
const search=node('input',undefined,'saved-search');search.type='search';
list.before(search);search.addEventListener('input',render);
function render(){
 search.placeholder=tr('Найти прогулку или место…','Find a walk or place…');search.setAttribute('aria-label',search.placeholder);
 list.replaceChildren();
 search.hidden=!saved.length;
 if(!saved.length){
  const empty=node('div',undefined,'walks-empty');
  const explore=node('a',tr('Выбрать прогулку','Browse walks'),'primary inline-link');
  explore.href='index.html#readyTitle';
  empty.append(node('strong',tr('Здесь будут твои прогулки','Your walks will appear here')),
   node('p',tr('Выбери маршрут и сохрани его, чтобы вернуться к нему позже.','Choose a walk and save it to find it here later.')),explore);
  list.append(empty);return;
 }
 const query=search.value.trim().toLocaleLowerCase();
 for(const [i,item] of saved.entries()){
  const searchable=[item.start,item.finish,item.city,...(item.stops||item.places||[]).map(p=>p.name||p.label||'')].join(' ').toLocaleLowerCase();
  if(query&&!searchable.includes(query))continue;
  const isNew=item.v===3,article=node('article',undefined,'saved-route'),body=node('div');
  const destination=isNew?(item.loop?tr('круговой маршрут','round trip'):item.finish||item.stops?.at(-1)?.name||tr('прогулка','walk')):(Math.round((item.data?.trip?.summary?.length||0)*10)/10+' км');
  body.append(node('h3',(isNew?(item.start||tr('Начало','Start')):(item.city||'Москва'))+' → '+destination),node('p',tr('Остановок: ','Stops: ')+(isNew?item.stops?.length||0:item.places?.length||0),'field-note'));
  const media=typeof window!=='undefined'&&window.CityRoutePhotos;
  const stops=item.waypoints||item.places||[];
  const place=stops.find(p=>p&&typeof p==='object'&&media&&window.CityRouteGuide?.photo(p))||stops.find(p=>p&&typeof p==='object'&&p.name);
  if(media&&place){const cover=node('div',undefined,'saved-cover');body.append(cover);media.renderInline(place,cover)}
  const actions=node('div',undefined,'saved-actions'),open=node('button',tr('Открыть','Open'),'secondary'),remove=node('button',tr('Удалить','Delete'),'secondary');
  open.type=remove.type='button';
  open.onclick=()=>{try{sessionStorage.setItem('cityroute-open-walk',JSON.stringify(item));location.href='index.html'}catch{alert(tr('Не удалось открыть маршрут.','Cannot open route.'))}};
  remove.onclick=()=>{if(!confirm(tr('Удалить эту прогулку?','Delete this walk?')))return;saved.splice(i,1);try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}render()};
  actions.append(open);
  if(isNew){
   const invite=node('a',tr('Позвать друзей','Invite friends'),'secondary inline-link');
   invite.href='friends.html?route='+encodeURIComponent(item.id);
   actions.append(invite);
  }
  actions.append(remove);article.append(body,actions);list.append(article)
 }
 if(!list.children.length)list.append(node('p',tr('Ничего не найдено. Попробуй другое название.','No matches. Try another name.'),'field-note'));
}
document.getElementById('language')?.addEventListener('click',()=>queueMicrotask(render));
render();
})();