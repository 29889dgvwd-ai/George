(()=>{
'use strict';
const $=id=>document.getElementById(id);
const api=window.CityRouteCloud,profiles=window.CityRouteProfiles;
const en=()=>document.body.classList.contains('english');
const tr=(a,b)=>en()?b:a;
const ui=(tag,text='',cls='')=>{
 const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;
};
function button(text,action,cls='secondary'){
 const b=ui('button',text,cls);b.type='button';b.onclick=action;return b;
}
const call=(cmd,args={})=>api.request('/rest/v1/rpc/cityroute_meetups',{method:'POST',auth:true,body:{cmd,args}});
const editor=$('meetEditor'),people=$('meetPeople'),select=$('meetRoute');
let me=null,walks=[],users=new Map(),busy=false;
const saved=[];
try{
 for(const r of JSON.parse(localStorage.getItem('cityroute-saved-itineraries-v1')||'[]')){
  if(r?.v!==3||!Array.isArray(r.waypoints)||r.waypoints.length<2)continue;
  const points=r.waypoints.map(p=>{
   if(typeof p==='string')return p.trim();
   const coords=Array.isArray(p)?p:[p?.lat,p?.lng];
   return coords.length===2&&coords.every(Number.isFinite)?coords.join(','):'';
  });
  if(!points.every(Boolean))continue;
  const url='https://yandex.ru/maps/?'+new URLSearchParams({rtext:points.join('~'),rtt:r.transport==='transit'?'mt':'pd'});
  if(url.length<=3000)saved.push({id:String(r.id),url,title:[r.start,r.loop?r.start:r.finish||r.stops?.at(-1)?.name].filter(Boolean).join(' → ')||r.city});
 }
}catch{}
const tiers=[
 [90,'👑','Легенда','Legend'],[75,'⭐','Человек слова','True to their word'],
 [50,'💬','Балабол','Big talker'],[25,'☁️','Воздухан','Cloud chaser'],[0,'🌀','Вентилятор','Wind machine']
];
const rankOf=g=>g.total<3?null:tiers.find(([min])=>g.hits*100>=g.total*min);
const replies=()=>({waiting:tr('Ждём ответ','Pending'),yes:tr('Иду','Going'),maybe:tr('Пока не знаю','Maybe'),no:tr('Не могу','Can’t go')});
function name(id){return users.get(id)?.username||tr('Участник','Member')}
function face(id,tier){
 const wrap=ui('div','','meet-face'),src=users.get(id)?.avatar;
 if(src){
  const img=ui('img');img.src=src;img.alt='';wrap.append(img);
 }else wrap.textContent=name(id).slice(0,1).toUpperCase();
 if(tier){
  if(tier===tiers[4]&&src)wrap.append(ui('i','','nose'));
  const badge=ui('span',tier[1],'meet-badge'+(tier===tiers[0]?' crown':''));
  badge.setAttribute('aria-hidden','true');wrap.append(badge);
 }
 return wrap;
}
function fail(err){
 const messages={
  unknown_guest:tr('Проверь имена. Не добавляй своё имя и повторы.','Check usernames and remove duplicates or your own name.'),
  guests_required:tr('Укажи от 1 до 12 друзей.','Invite 1–12 people.'),
  invalid_time:tr('Выбери будущее время в пределах года.','Choose a date within the next year.'),
  daily_limit:tr('Сегодня достигнут лимит встреч.','Daily meetup limit reached.'),
  action_denied:tr('Время встречи прошло или действие недоступно. Обнови список.','Action unavailable. Refresh your meetups.'),
  walk_unavailable:tr('Встреча уже недоступна.','Meetup no longer available.')
 };
 const message=Object.entries(messages).find(([key])=>err.message.includes(key))?.[1];
 $(editor.open?'meetError':'meetMessage').textContent=message||tr('Не удалось связаться с сервером. Обнови список и проверь вход.','Unable to sync. Refresh or check your login.');
}
async function load(){
 if(busy)return;
 busy=true;$('meetReload').disabled=true;
 try{
  me=(await api.current())?.user.id;
  walks=me?await call('list'):[];
  const ids=[...new Set([me,...walks.flatMap(w=>[w.host,...w.members.map(m=>m.id)])].filter(Boolean))];
  for(let i=0;i<ids.length;i+=40)users=await profiles.profiles(ids.slice(i,i+40));
  $('meetMessage').textContent='';render();
 }catch(e){fail(e)}finally{busy=false;$('meetReload').disabled=false}
}
async function change(cmd,args){
 if(busy)return;
 busy=true;
 $('meetSend').disabled=true;
 try{
  await call(cmd,args);
  if(cmd==='create'){
   editor.close();$('meetForm').reset();tab(false);
   try{sessionStorage.removeItem('meet-draft')}catch{}
   history.replaceState(null,'',location.pathname);
  }
 }catch(e){fail(e);return}finally{busy=false;$('meetSend').disabled=false}
 await load();
}
function person(id,detail,tier){
 const line=ui('div','','meet-person'),copy=ui('div','','meet-copy');
 copy.append(ui('strong',name(id)),ui('small',detail));line.append(face(id,tier),copy);return line;
}
function renderWalk(w){
 const host=w.host===me,card=ui('article','','card meet-card'),when=new Date(w.starts);
 const over=w.past||when.getTime()<=Date.now();
 const date=when.toLocaleString(en()?'en-GB':'ru-RU',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 card.append(ui('div',date,'meet-date'),ui('h3',w.title),ui('p',w.meeting,'meeting-place'));
 if(w.cancelled){card.append(ui('small',tr('Отменено','Cancelled')));return card}
 const summary=host?tr('Ты организатор','You’re hosting'):tr('Приглашает ','Hosted by ')+name(w.host);
 card.append(ui('small',summary+' · '+tr('Подтвердили ','Going ')+w.going));
 if(w.route?.startsWith('https://yandex.ru/maps/?')){
  const link=ui('a',tr('Маршрут в Яндексе','Route in Yandex Maps'),'meet-link');
  link.href=w.route;link.target='_blank';link.rel='noopener noreferrer';card.append(link);
 }
 if(host){
  for(const g of w.members){
   const line=person(g.id,replies()[g.reply]);
   if(over&&g.reply==='yes'){
    const marks=ui('div','','meet-choice');
    for(const [value,text] of [[true,tr('Был','Came')],[false,tr('Не был','Missed')]]){
     const b=button(text,()=>change('attendance',{walk:w.id,person:g.id,attended:g.attended===value?null:value}));
     b.setAttribute('aria-pressed',String(g.attended===value));marks.append(b);
    }
    line.append(marks);
   }
   card.append(line);
  }
  if(!over)card.append(button(tr('Отменить встречу','Cancel meetup'),()=>{
   if(confirm(tr('Отменить встречу для всех?','Cancel for everyone?')))change('cancel',{walk:w.id});
  },'meet-link'));
 }else{
  const mine=w.members[0];
  const row=person(w.host,tr('Твой ответ · ','Your reply · ')+replies()[mine.reply]);
  card.append(row);
  if(!over){
   const options=ui('div','','meet-choice');
   for(const reply of ['yes','maybe','no']){
    const b=button(replies()[reply],()=>change('reply',{walk:w.id,reply}));
    b.setAttribute('aria-pressed',String(mine.reply===reply));options.append(b);
   }
   card.append(options);
  }
 }
 return card;
}
function render(){
 const list=$('meetList'),rank=$('ranking'),guide=$('rankGuide');
 const wasOpen=list.querySelector('.meet-past')?.open;
 list.replaceChildren();rank.replaceChildren();guide.replaceChildren();
 const friends=new Map(),past=[],next=[];
 for(const w of walks){
  const over=w.past||Date.parse(w.starts)<=Date.now();
  (over||w.cancelled?past:next).push(w);
  if(w.cancelled)continue;
  for(const g of w.members){
   if(g.reply!=='yes')continue;
   const id=w.host===me?g.id:w.host;
   if(!friends.has(id))friends.set(id,{id,total:0,hits:0});
   if(over&&w.host===me&&g.attended!==null){
    const score=friends.get(id);score.total++;score.hits+=Number(g.attended);
   }
  }
 }
 if(!me||!users.get(me)){
  const login=ui('a',me?tr('Задать имя профиля','Set a username'):tr('Войти в аккаунт','Sign in'),'meet-link');
  login.href='account.html?return=meetups';
  const notice=ui('div','','card meet-notice');
  notice.append(ui('strong',tr('Вместе интереснее','Better together')),ui('p',tr('Для приглашений нужен аккаунт с именем. Здесь появятся встречи и ответы друзей.','Invitations need a named profile. See plans and replies here.'),'meet-hint'),login);
  list.append(notice);
 }else if(!next.length){
  list.append(ui('p',tr('Пока нет планов. Позови друзей по имени из профиля CityRoute.','No plans yet. Invite friends by CityRoute username.'),'card meet-notice'));
 }
 next.forEach(w=>list.append(renderWalk(w)));
 if(past.length){
  const section=ui('details','','meet-past');
  section.append(ui('summary',tr('Прошедшие и отменённые','Past and cancelled')+' · '+past.length));
  section.open=wasOpen??past.some(w=>!w.cancelled&&w.host===me&&w.members.some(g=>g.reply==='yes'&&g.attended===null));
  for(const w of past.reverse())section.append(renderWalk(w));
  list.append(section);
 }
 const sorted=[...friends.values()].sort((a,b)=>(b.total?b.hits/b.total:-1)-(a.total?a.hits/a.total:-1)||b.total-a.total);
 const quick=$('quickGuests');quick.replaceChildren();
 for(const friend of sorted){
  const tier=rankOf(friend),id=friend.id;
  const label=tier?tier[en()?3:2]:tr('Пока без ранга','No badge yet');
  const line=person(id,label+' · '+friend.hits+'/'+friend.total,tier);
  if(friend.total)line.append(ui('strong',Math.floor(friend.hits*100/friend.total)+'%','meet-percent'));
  if(users.get(id)){
   const invite=button('+',()=>openPlan(name(id)));
   invite.setAttribute('aria-label',tr('Позвать ','Invite ')+name(id));line.append(invite);
   quick.append(button(name(id),()=>{
    const names=guestNames();if(!names.includes(name(id)))people.value=[...names,name(id)].join(', ');
   }));
  }
  rank.append(line);
 }
 if(!sorted.length)rank.append(ui('p',tr('Когда кто-то примет приглашение, здесь появится ваша компания.','Your group appears here after an invitation is accepted.'),'card meet-notice'));
 tiers.forEach(([min,icon,ru,eng],i)=>{
  const line=ui('div','','meet-line');
  line.append(ui('span',icon+'  '+tr(ru,eng)),ui('strong',min+'–'+(i?tiers[i-1][0]-1:100)+'%'));
  guide.append(line);
 });
 updateLabels();
}
function updateLabels(){
 $('meetSend').textContent=!me?tr('Войти для приглашения','Sign in to invite'):!users.get(me)?tr('Настроить профиль','Set up profile'):tr('Отправить приглашения','Send invitations');
 select.options[0].textContent=tr('Без маршрута','No route');
 $('meetName').placeholder=tr('Например, вечер в парке','An evening in the park');
 $('meetPlace').placeholder=tr('Город и место встречи','City and meeting point');
 people.placeholder=tr('Имена профилей через запятую','Usernames separated by commas');
}
function guestNames(){return people.value.split(',').map(x=>x.trim()).filter(Boolean)}
select.add(new Option('',''));
for(const r of saved)select.add(new Option(r.title,r.id));
select.onchange=()=>{
 const route=saved.find(r=>r.id===select.value);
 const link=$('routePreview');link.hidden=!route;
 if(route)link.href=route.url;else link.removeAttribute('href');
};
function openPlan(guest='',route=''){
 $('meetError').textContent='';
 if(guest)people.value=guest;
 if(route&&saved.some(r=>r.id===route))select.value=route;
 select.onchange();updateLabels();editor.showModal();
}
$('newMeet').onclick=()=>openPlan();
$('closeMeet').onclick=()=>editor.close();
$('meetForm').onsubmit=e=>{
 e.preventDefault();
 const title=$('meetName').value.trim(),meeting=$('meetPlace').value.trim(),date=$('meetDate').value;
 const guests=guestNames(),starts=new Date(date);
 const invalid=message=>{$('meetError').textContent=message};
 if(!title||!meeting||!guests.length||guests.length>12)return invalid(tr('Заполни название, место и имена 1–12 друзей.','Enter a title, place and 1–12 guests.'));
 if(starts>new Date().setFullYear(new Date().getFullYear()+1))return invalid(tr('Выбери дату в пределах года.','Choose a date within one year.'));
 if(!(starts>Date.now()))return invalid(tr('Выбери время в будущем.','Choose a future time.'));
 if(!me||!users.get(me)){
  try{sessionStorage.setItem('meet-draft',JSON.stringify({title,meeting,date,guests,route:select.value}))}catch{}
  location.href='account.html?return=meetups';return;
 }
 change('create',{title,meeting,starts:starts.toISOString(),guests,route:saved.find(r=>r.id===select.value)?.url||null});
};
function tab(rank){
 $('rankPage').hidden=!rank;$('planPage').hidden=rank;
 $('rankTab').setAttribute('aria-pressed',String(rank));$('planTab').setAttribute('aria-pressed',String(!rank));
}
$('planTab').onclick=()=>tab(false);
$('rankTab').onclick=()=>tab(true);
$('meetReload').onclick=load;
$('language').addEventListener('click',()=>queueMicrotask(render));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!editor.open)load()});
setInterval(()=>{if(!document.hidden&&!editor.open)load()},60000);
updateLabels();
load().then(()=>{
 const params=new URLSearchParams(location.search);
 if(params.has('invite')){
  let guest='';
  try{guest=sessionStorage.getItem('meet-guest')||'';sessionStorage.removeItem('meet-guest')}catch{}
  openPlan(guest);
 }else if(params.has('route'))openPlan('',params.get('route'));
 else if(params.has('resume')){
  try{
   const draft=JSON.parse(sessionStorage.getItem('meet-draft'));
   if(draft){
    $('meetName').value=draft.title;$('meetPlace').value=draft.meeting;$('meetDate').value=draft.date;
    openPlan(draft.guests.join(', '),draft.route);
   }
  }catch{}
 }
});
})();
