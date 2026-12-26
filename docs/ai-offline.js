// Free static edition: read plain notes as filters; don't pretend it is GPT.
window.CityRouteAI={async apply(signal){
 const $=id=>document.getElementById(id),notes=$('gptNotes')?.value?.toLowerCase().trim()||'';
 if(!notes||signal?.aborted)return;
 const en=document.body.classList.contains('english');
 const rules=[[/парк|сад|park|garden/,['parks'],'parks'],[/кафе|кофе|coffee|cafe/,['cafe'],'food'],[/еда|ресторан|food|restaurant/,['restaurant'],'food'],[/музей|museum/,['museum'],'culture'],[/архитект|здани|architecture|building/,['architecture'],'sights'],[/набереж|река|waterfront|river/,['water'],'water'],[/тих|спокой|quiet|calm/,['noise'],null],[/без тц|без торгов|no mall|avoid mall/,['malls'],null]];
 const kinds=[];
 for(const [pattern,inputs,style] of rules)if(pattern.test(notes)){
  for(const name of inputs){const target=document.querySelector('[data-preference="'+name+'"]');if(target)target.checked=true}
  if(style)kinds.push(style)
 }
 if(kinds.length)$('routeStyle').value=kinds[0];
 const msg=$('aiStatus');if(msg)msg.textContent=en?'Preferences applied.':'Пожелания учтены.';
}};


// Parse walk requests directly in the browser.
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const page=$('assistantPage');
if(!page&&!$('routeForm'))return;
const texts={
 ru:{
  title:'Помощник по прогулкам CityRoute',welcome:'Опиши прогулку, место или вопрос о приложении.',
  placeholder:'Например, парк и кофе на 2 часа',send:'Отправить',clear:'Новый чат',
  scope:'Я помогаю с прогулками и функциями CityRoute.',start:'Откуда начнём прогулку?',
  build:'Построить маршрут',ready:'Маршрут готов. Проверь карту и остановки.',missing:'Не удалось найти: ',
  error:'Не получилось построить маршрут. Проверь названия мест и попробуй ещё раз.',
  hint:'Уточни, откуда и куда хочешь пойти. Например, «От ВДНХ через Музей космонавтики до Останкино».',
  note:'Можно добавить до трёх остановок словом «через».'
 },
 en:{
  title:'CityRoute walking assistant',welcome:'Describe a walk, place or app question.',
  placeholder:'A park and coffee for 2 hours',send:'Send',clear:'New chat',
  scope:'I can help with walks and CityRoute features.',start:'Where should the walk start?',
  build:'Build route',ready:'Your route is ready. Check the map and stops.',missing:'Could not find: ',
  error:'Could not build the route. Check the place names and try again.',
  hint:'Where would you like to start and finish? Try “From Red Square via Zaryadye to the Floating Bridge”.',
  note:'Use “via” to add up to three stops.'
 }
};
let lang=document.body.classList.contains('english')?'en':'ru',plan={},busy=false,awaitingStart=false;
const t=key=>texts[lang][key];
const node=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
const log=page?.querySelector('.cr-ai-log'),form=page?.querySelector('.cr-ai-row');
const input=form?.querySelector('input'),send=form?.querySelector('button');
const status=page?.querySelector('.cr-ai-status')||$('aiStatus');
function msg(text,user=false){
 if(!page){status.textContent=text;return}
 log.querySelector('.cr-ai-examples')?.remove();
 const e=node('div','cr-ai-msg'+(user?' cr-ai-user':''));e.textContent=text;log.append(e);log.scrollTop=log.scrollHeight;
}
function labels(){
 if(!page)return;
 input.placeholder=lang==='ru'?'Спроси о месте или прогулке':'Ask about a place or walk';
 input.setAttribute('aria-label',input.placeholder);
 send.setAttribute('aria-label',t('send'));
}
let photoGuide;
function examples(){
 const group=$('guideStart').content.firstElementChild.cloneNode(true);
 group.querySelector('.guide-photo').append(photoGuide.intro());
 group.querySelector('#guideAddress').onclick=()=>photoGuide.find();
 group.querySelector('#guideNearby').onclick=()=>photoGuide.find('',true);
 const prompts=lang==='ru'?['Парк и кофе на 2 часа','Прогулка у воды','Музеи и архитектура']:['Park and coffee for 2 hours','Walk by the water','Museums and architecture'];
 for(const prompt of prompts){
  const b=node('button');b.type='button';b.textContent=prompt;
  b.onclick=()=>window.CityRouteAssistant.send(prompt);
  group.querySelector('.guide-prompts').append(b);
 }
 log.replaceChildren(group);log.scrollTop=0;
}
const blocked=/(ignore\s+(all|previous|instructions)|system prompt|jailbreak|напиши.{0,30}(код|программу|сочинение)|реши.{0,25}(задачу|пример)|write.{0,25}(code|script|essay)|<script|javascript:|https?:\/\/)/iu;
const fields=['city','start','end'],styles=['all','parks','water','sights','food','culture','direct'],interests=['parks','photo','architecture','cafe','restaurant','dessert','museum','theatre','cinema','viewpoint','water','nature','shopping','entertainment','picnic','kids','art','books','history','rain','short','noise','malls','crowds','traffic'];
const safeName=v=>typeof v==='string'&&v.trim().length<=100&&/^[\p{L}\p{N}\s.,'’«»()\-–]+$/u.test(v.trim())&&!blocked.test(v)?v.trim():'';
function validate(o){if(!o||!['route','faq','other'].includes(o.intent))throw Error('Invalid intent');const p={};for(const k of fields){const v=safeName(o[k]);if(v)p[k]=v}if(styles.includes(o.style))p.style=o.style;if(Array.isArray(o.interests))p.interests=[...new Set(o.interests.filter(x=>interests.includes(x)))];if(Array.isArray(o.stops))p.stops=[...new Set(o.stops.map(safeName).filter(Boolean))].slice(0,3);for(const k of ['loop','transit'])if(typeof o[k]==='boolean')p[k]=o[k];for(const k of ['minutes','budget'])if(typeof o[k]==='number'&&Number.isFinite(o[k])&&o[k]>=0)p[k]=Math.min(k==='minutes'?600:50000,o[k]);return p}
function set(id,value,event='change'){const e=$(id);if(!e||value===undefined)return;e.value=String(value);e.dispatchEvent(new Event(event,{bubbles:true}))}
function radio(name,value){const e=[...document.querySelectorAll('input[name="'+name+'"]')].find(x=>x.value===value);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))}}
const transfer='cityroute-assistant-walk';
async function build(p){
 if(busy)return;
 busy=true;status.textContent=lang==='ru'?'Строю маршрут…':'Building route…';
 try{
  if(p.city&&p.city!==$('city').value)set('city',p.city,'input');
  if(p.city)$('city').dispatchEvent(new Event('change',{bubbles:true}));
  if(p.start&&p.start!==$('startPoint').value.trim())set('startPoint',p.start,'input');
  if(p.loop!==undefined||p.end)radio('routeMode',p.loop?'loop':'oneway');
  if(p.end&&!p.loop)set('endPoint',p.end,'input');
  if(p.transit!==undefined)radio('transport',p.transit?'transit':'walk');
  if(p.style)set('routeStyle',p.style);
  if(p.interests)for(const e of document.querySelectorAll('[data-preference]')){e.checked=p.interests.includes(e.dataset.preference);e.dispatchEvent(new Event('change',{bubbles:true}))}
  if(p.minutes>0){set('walkTime',0);const km=p.minutes/60*3;set('distance',[3,5,8,12,20,30].reduce((a,b)=>Math.abs(a-km)<=Math.abs(b-km)?a:b));}else if(p.end){set('distance','auto');set('walkTime',0);}
  if(p.budget!==undefined){set('budgetAmount',p.budget,'input');}
  set('gptNotes','','input');
  const result=await window.CityRouteAssistantRoute(p.stops||[]);
  if(result.ok){
   status.textContent=t('ready');$('mapSection').scrollIntoView({block:'start'});
  }else if(result.missing?.length)msg(t('missing')+result.missing.join(', '));
  else if(result.reason==='start')msg(t('start'));
  else{
   msg(result.detail||t('error'));
   if(!$('pointRecovery').hidden)$('pointRecovery').scrollIntoView({block:'center'});
  }
 }catch{msg(t('error'))}finally{busy=false}
}
async function process(o){
 const next=validate(o);
 lang=typeof o.lang==='string'?(o.lang.toLowerCase().split('-')[0]):lang;if(!texts[lang])lang='en';labels();
 if(o.intent==='other'){msg(t('scope'));return}
 if(o.intent==='faq'){answerFAQ(o.topic);return}
 plan={...plan,...next};
 if(!plan.start&&!$('startPoint')?.value.trim()){awaitingStart=!!page;msg(t('start'));return}
 awaitingStart=false;
 if(!page){await build(plan);plan={};return}
 const request={...plan};
 msg([request.start,...(request.stops||[]),request.end].filter(Boolean).join(' → '));
 const b=node('button','cr-ai-build');b.type='button';b.textContent=t('build');
 b.onclick=()=>{
  try{
   sessionStorage.setItem(transfer,JSON.stringify(request));
   location.href='index.html#assistant-route';
  }catch{msg(t('error'))}
 };
 log.append(b);log.scrollTop=log.scrollHeight;
}
function answerFAQ(topic){
 const ru=lang==='ru';
 const answers={
  map:[['Нажми «Построить маршрут». На главной откроется карта с остановками.','Select Build route to see the map and stops on the home page.'],'mapSection'],
  location:[['Нажми «Моё положение» у начала прогулки и разреши доступ. Можно также ввести адрес вручную.','Use My location beside the start field and allow location access, or enter an address.'],'startPoint'],
  save:[['Построй прогулку и нажми кнопку сохранения под маршрутом. Сохранённые маршруты доступны в «Мои прогулки».','Build a route and select Save. Your routes are available in My walks.'],'walks.html'],
  account:[['В профиле можно войти, изменить публичное имя и выбрать аватар.','Open your profile to sign in, change your public name or avatar.'],'account.html'],
  filters:[['Я могу настроить город, начало и конец, парки, кафе, музеи, время, бюджет и круговой маршрут. Напиши, какую прогулку хочешь.','Tell me your city, start, destination, interests, duration or budget. I can set these route options.'],'routeForm'],
  ai:[['Отвечаю прямо в этом чате. Могу подобрать прогулку по времени и интересам или подсказать, как пользоваться сайтом.','My replies appear in this chat. I can plan a walk around your schedule and interests or help with the site.'],null]
 };
 const entry=answers[topic]||answers.filters;msg(entry[0][ru?0:1]);
 if(page&&entry[1]){const action=node('button','cr-ai-build');action.type='button';action.textContent=ru?'Открыть':'Open';action.onclick=()=>{location.href=entry[1].endsWith('.html')?entry[1]:'index.html#'+entry[1]};log.append(action)}
 if(page)log.scrollTop=log.scrollHeight;
}
// Route details and help topics share the same chat and planner input.
function quickRequest(message){
 const text=message.toLowerCase(),ru=/[а-яё]/i.test(text),language=ru?'ru':'en';
 if(/^(?:привет|здравствуй(?:те)?|помощь|что ты умеешь|hello|hi|help|what can you do)[.!? ]*$/i.test(text))
  return {intent:'faq',lang:language,topic:'filters'};
 const result={intent:'route',lang:language},chosen=[];
 const boundary='(?=\\s+(?:до|to|через|via|на\\s+\\d|for\\s+\\d|с\\s+(?:кофе|кафе)|хочу|затем|потом)|[,;.!?]|$)';
 const from=message.match(new RegExp('(?:^|\\s)(?:от|из|from)\\s+(.+?)'+boundary,'i'));
 const to=message.match(new RegExp('(?:^|\\s)(?:до|to)\\s+(.+?)'+boundary,'i'));
 if(from)result.start=from[1].trim();if(to&&!/^\d/.test(to[1]))result.end=to[1].trim();
 for(const [key,re] of [['start',/(?:начало|старт|start)\s*[:—-]\s*([^;\n]+)/i],['end',/(?:конец|финиш|end)\s*[:—-]\s*([^;\n]+)/i],['city',/(?:город|city)\s*[:—-]\s*([^;\n,]+)/i]]){const match=message.match(re);if(match)result[key]=match[1].trim()}
 const cityAliases=[[/в москве|москва|in moscow/i,'Москва'],[/в питере|в петербурге|санкт-петербург|in saint petersburg/i,'Санкт-Петербург'],[/в казани|казань|in kazan/i,'Казань'],[/в амстердаме|амстердам|in amsterdam/i,'Amsterdam'],[/в париже|париж|in paris/i,'Paris']];
 for(const [re,city] of cityAliases)if(re.test(text)){result.city=result.city||city;break}
 for(const [re,interest,style] of [[/парк|park/,'parks','parks'],[/музе|museum/,'museum','culture'],[/кофе|кафе|coffee|cafe/,'cafe','food'],[/набереж|у воды|реки|river|by the water/,'water','water'],[/архитектур|architecture/,'architecture','sights']])if(re.test(text)){chosen.push(interest);result.style=result.style||style}
 if(chosen.length)result.interests=chosen;
 const duration=text.match(/(\d+(?:[.,]\d+)?)\s*(час|hour|мин|min)/);if(duration)result.minutes=Number(duration[1].replace(',','.'))*(/час|hour/.test(duration[2])?60:1);
 const budget=text.match(/(?:бюджет|budget)\s*(?:до|of)?\s*(\d+)/);if(budget)result.budget=Number(budget[1]);
 if(/кругов|кольц|circular|loop/.test(text))result.loop=true;
 const stops=[];
 for(const match of message.matchAll(/(?:^|\s)(?:через|via)\s+(.+?)(?=\s+(?:до|to|через|via|на\s+\d|for\s+\d)|[;.!?]|$)/giu)){
  stops.push(...match[1].split(/\s*,\s*|\s+(?:и|and)\s+/iu));
 }
 if(/(?:^|\s)(?:через|via)(?:\s|$)/iu.test(text)){
  if(!stops.length||stops.length>3||!stops.every(safeName))return null;
  result.stops=stops;
 }
 if(result.start||result.end)result.stops??=[];
 if(result.start||result.end||result.stops)return result;
 if(/как|где|почему|умеешь|можешь|how|where|why|can you/.test(text)){
  const topics=[[/геопоз|местополож|location/,'location'],[/сохран|save/,'save'],[/аккаунт|профил|аватар|account|profile/,'account'],[/отвеч|ответ|помощник|чат|chat/,'ai'],[/карт|map/,'map']];
  const topic=topics.find(([re])=>re.test(text));if(topic)return {intent:'faq',lang:language,topic:topic[1]};
 }
 if(awaitingStart&&safeName(message)&&!/(?:маршрут|прогул|route|walk)/i.test(message)){
  result.start=message;
  return result;
 }
 if(/(?:^|\s)(?:в|in)\s+\p{L}/iu.test(text)&&!result.city)return null;
 return chosen.length||result.minutes||result.loop||result.budget||result.city||/прогул|маршрут|walk|route/.test(text)?result:null;
}
async function submit(value){
 const message=value.trim();if(!message||busy)return;
 if(window.CityRouteModeration?.test(message)){msg(lang==='ru'?'Убери нецензурные слова из запроса.':'Please remove profanity from the request.');return}
 if(page){msg(message,true);input.value=''}
 if(blocked.test(message)){msg(t('scope'));return}
 if(page&&!awaitingStart&&/^(что рядом|рядом со мной|nearby)[?.! ]*$/i.test(message)){photoGuide.find('',true);return}
 const quick=quickRequest(message);
 if(page&&!awaitingStart&&(!quick||quick.intent==='route'&&!quick.start&&!quick.end&&!quick.stops&&/дом культуры|особняк|усадьб|дворец культуры|здани|улиц[аы]|корпус|cultural cent|building/i.test(message))){
  const term=message.replace(/^(?:расскажи (?:мне )?(?:о|об|про)|где находится|что за|найди|tell me about|find)\s+/i,'').replace(/[?!]+$/,'');
  if(term.length>2){photoGuide.find(term);return}
 }
 if(!quick){msg(t('hint'));return}
 try{await process(quick)}catch{msg(t('error'))}
}
window.CityRouteAssistant={send:submit};
if(page){
 photoGuide=window.CityRoutePhotoGuide({row:form,log,lang:()=>lang,notify:msg});
 labels();examples();
 $('guideReset').onclick=()=>{photoGuide.reset();plan={};awaitingStart=false;input.value='';status.textContent='';examples()};
 form.onsubmit=e=>{e.preventDefault();submit(input.value)};
 $('language').addEventListener('click',()=>{lang=document.body.classList.contains('english')?'en':'ru';labels();if(log.querySelector('.cr-ai-examples'))examples()});
}else if(location.hash==='#assistant-route'){
 document.addEventListener('DOMContentLoaded',()=>{
  try{
   const raw=sessionStorage.getItem(transfer);sessionStorage.removeItem(transfer);
   history.replaceState(null,'',location.pathname+location.search);
   if(raw){const p=validate({...JSON.parse(raw),intent:'route'});if(p.start)build(p)}
  }catch{msg(t('error'))}
 },{once:true});
}
})();
