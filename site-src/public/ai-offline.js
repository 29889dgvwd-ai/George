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


// Local Qwen assistant. Loaded only when a user sends a chat message.
(()=>{
'use strict';
const $=id=>document.getElementById(id);
if(!$('routeForm'))return;
const script=document.currentScript;
const workerUrl=new URL('qwen-worker.js',script?.src||document.baseURI);
const texts={
ru:['Помощник по прогулкам CityRoute','Опиши прогулку, место или вопрос о приложении.','Например: парк и кофе на 2 часа','Отправить','Загрузка Qwen на устройство (до 1 ГБ)','Обрабатываю запрос…','Я помогаю только с прогулками и функциями CityRoute.','Откуда начнём прогулку?','Параметры готовы. Построить маршрут?','Построить маршрут','Маршрут передан планировщику. Проверь карту и остановки.','Не удалось найти: ','Qwen недоступен или не понял запрос. Попробуй снова либо воспользуйся обычными настройками.','Карта: открой маршрут после построения. Геопозиция: нажми «Моё положение». Сохранение: используй «Мои прогулки». Аккаунт: нажми «Войти». Фильтры находятся в форме маршрута.','Первое использование скачивает модель через интернет; запросы обрабатываются на устройстве.','Новый чат'],
en:['CityRoute walking assistant','Describe a walk, place or app question.','A park and coffee for 2 hours','Send','Downloading Qwen to your device (up to 1 GB)','Processing…','I only help with walks and CityRoute features.','Where should the walk start?','Your preferences are ready. Build the route?','Build route','Sent to the route planner. Check the map and stops.','Could not find: ','Qwen is unavailable or did not understand. Try again or use the standard filters.','Map: open the built route. Location: tap My location. Saved routes: My walks. Account: Sign in. Filters are in the route form.','The first use downloads the model; requests are processed on your device.','New chat'],
de:['CityRoute Spazierassistent','Beschreibe einen Spaziergang oder eine Frage zur App.','Park und Kaffee für 2 Stunden','Senden','Qwen wird heruntergeladen (bis zu 1 GB)','Verarbeitung…','Ich helfe nur bei Spaziergängen und CityRoute.','Wo soll der Spaziergang beginnen?','Route mit diesen Einstellungen erstellen?','Route erstellen','An den Routenplaner gesendet. Prüfe die Karte.','Nicht gefunden: ','Qwen ist nicht verfügbar. Versuche es erneut oder nutze die Filter.','Karte: Route erstellen. Standort: Mein Standort. Gespeicherte Routen: Meine Spaziergänge. Konto: Anmelden.','Beim ersten Mal wird das Modell geladen; Anfragen bleiben auf deinem Gerät.','Neuer Chat'],
fr:['Assistant CityRoute','Décris une promenade ou une question sur l’application.','Parc et café pendant 2 heures','Envoyer','Téléchargement de Qwen (jusqu’à 1 Go)','Traitement…','Je réponds uniquement sur les promenades et CityRoute.','Où commence la promenade ?','Créer cet itinéraire ?','Créer un itinéraire','Envoyé au planificateur. Vérifie la carte.','Introuvable : ','Qwen est indisponible. Réessaie ou utilise les filtres.','Carte : crée un itinéraire. Position : Ma position. Favoris : Mes promenades. Compte : Connexion.','Le modèle est téléchargé au premier usage ; les requêtes restent sur ton appareil.','Nouvelle discussion'],
es:['Asistente CityRoute','Describe un paseo o una pregunta sobre la aplicación.','Parque y café durante 2 horas','Enviar','Descargando Qwen (hasta 1 GB)','Procesando…','Solo ayudo con paseos y CityRoute.','¿Dónde empezamos el paseo?','¿Crear esta ruta?','Crear ruta','Enviado al planificador. Revisa el mapa.','No encontrado: ','Qwen no está disponible. Inténtalo otra vez o usa los filtros.','Mapa: crea una ruta. Ubicación: Mi ubicación. Guardados: Mis paseos. Cuenta: Iniciar sesión.','El modelo se descarga la primera vez; las consultas se procesan en tu dispositivo.','Nuevo chat'],
zh:['CityRoute 步行助手','描述你想要的路线或应用问题。','公园和咖啡，两小时','发送','正在下载 Qwen（最多约 1 GB）','处理中…','我只帮助规划步行路线及使用 CityRoute。','从哪里出发？','要生成这条路线吗？','生成路线','已提交路线规划器，请查看地图。','找不到：','Qwen 暂不可用。请重试或使用筛选功能。','地图：生成路线。定位：我的位置。保存：我的步行路线。账户：登录。','首次使用需要下载模型；请求在本机处理。','新对话']};
let lang=document.body.classList.contains('english')?'en':'ru',plan={},worker,busy=false,serial=0,awaitingStart=false;
const t=i=>(texts[lang]||texts.en)[i];
const node=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
const css=node('style');css.textContent='.cr-ai-launch{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:1200;border:0;border-radius:28px;background:#171717;color:#fff;padding:13px 19px;font-weight:700;box-shadow:0 6px 24px #0003;cursor:pointer}.cr-ai-panel{position:fixed;inset:auto 16px calc(76px + env(safe-area-inset-bottom)) auto;width:min(390px,calc(100vw - 32px));height:min(550px,calc(100dvh - 105px));z-index:1201;background:#fff;color:#161616;border:1px solid #ddd;border-radius:20px;box-shadow:0 15px 50px #0003;display:flex;flex-direction:column;overflow:hidden;padding:15px;box-sizing:border-box}.cr-ai-panel[hidden]{display:none}.dark .cr-ai-panel{background:#202020;color:#eee;border-color:#444}.cr-ai-head,.cr-ai-row{display:flex;align-items:center;gap:8px}.cr-ai-head strong{flex:1}.cr-ai-panel button{cursor:pointer;border:1px solid #8885;border-radius:12px;padding:8px 11px;background:transparent;color:inherit}.cr-ai-panel button:disabled{opacity:.5}.cr-ai-log{flex:1;overflow:auto;min-height:0;padding:10px 0;display:flex;flex-direction:column;gap:8px}.cr-ai-msg{white-space:pre-wrap;overflow-wrap:anywhere;align-self:flex-start;border-radius:14px;background:#8882;padding:10px;max-width:92%;font-size:14px}.cr-ai-user{align-self:flex-end;background:#252525;color:white}.cr-ai-row input{min-width:0;flex:1;padding:10px;border:1px solid #8886;border-radius:12px;background:transparent;color:inherit;font-size:16px}.cr-ai-note{font-size:11px;opacity:.8;margin:5px 0}.cr-ai-status{font-size:12px;min-height:1em}.cr-ai-build{align-self:flex-start}';
document.head.append(css);
const launch=node('button','cr-ai-launch');launch.type='button';launch.textContent=document.body.classList.contains('english')?'✦ Assistant':'✦ Помощник';launch.setAttribute('aria-expanded','false');
const panel=node('section','cr-ai-panel');panel.hidden=true;panel.setAttribute('aria-label','CityRoute AI');
const head=node('div','cr-ai-head'),title=node('strong'),clear=node('button'),close=node('button');clear.type=close.type='button';close.textContent='×';close.setAttribute('aria-label','Close');head.append(title,clear,close);
const log=node('div','cr-ai-log');log.setAttribute('role','log');
const note=node('div','cr-ai-note'),status=node('div','cr-ai-status');status.setAttribute('role','status');
const form=node('form','cr-ai-row'),input=node('input'),send=node('button');input.maxLength=700;input.required=true;input.setAttribute('aria-label','Message');send.type='submit';form.append(input,send);panel.append(head,log,status,form,note);document.body.append(launch,panel);
new MutationObserver(()=>{launch.textContent=document.body.classList.contains('english')?'✦ Assistant':'✦ Помощник'}).observe(document.body,{attributes:true,attributeFilter:['class']});
function labels(){title.textContent=t(0);input.placeholder=t(2);send.textContent=t(3);note.textContent=t(14);clear.textContent=t(15)}
function examples(){
 const group=node('div','cr-ai-examples');
 const prompts=lang==='ru'?['Парк и кофе на 2 часа','Прогулка у воды','Музеи и архитектура']:['Park and coffee for 2 hours','Walk by the water','Museums and architecture'];
 for(const prompt of prompts){
  const button=node('button');button.type='button';button.textContent=prompt;
  button.onclick=()=>{input.value=prompt;input.focus()};
  group.append(button);
 }
 log.append(group);
}
function msg(text,user=false){
 log.querySelector('.cr-ai-examples')?.remove();
 const e=node('div','cr-ai-msg'+(user?' cr-ai-user':''));e.textContent=text;log.append(e);log.scrollTop=log.scrollHeight;}
function toggle(open){panel.hidden=!open;launch.setAttribute('aria-expanded',String(open));if(open){if(!log.childElementCount){lang=document.body.classList.contains('english')?'en':'ru';labels();msg(t(1));examples()}input.focus()}else (document.querySelector('.project-nav a[data-page=chat]')||launch).focus()}
launch.onclick=()=>toggle(panel.hidden);
const chatTab=document.querySelector('.project-nav a[data-page="chat"]');
if(chatTab){
 chatTab.setAttribute('aria-expanded','false');
 new MutationObserver(()=>chatTab.setAttribute('aria-expanded',String(!panel.hidden))).observe(panel,{attributes:true,attributeFilter:['hidden']});
 if(location.hash==='#assistant'){toggle(true);history.replaceState(null,'',location.pathname+location.search);}
}
close.onclick=()=>toggle(false);panel.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
function stop(){serial++;worker?.terminate();worker=null;busy=false;send.disabled=false;status.textContent=''}
clear.onclick=()=>{stop();plan={};awaitingStart=false;log.replaceChildren();msg(t(1));examples();input.focus()};
const blocked=/(ignore\s+(all|previous|instructions)|system prompt|jailbreak|напиши.{0,30}(код|программу|сочинение)|реши.{0,25}(задачу|пример)|write.{0,25}(code|script|essay)|<script|javascript:|https?:\/\/)/iu;
const fields=['city','start','end'],styles=['all','parks','water','sights','food','culture','direct'],interests=['parks','photo','architecture','cafe','restaurant','dessert','museum','theatre','cinema','viewpoint','water','nature','shopping','entertainment','picnic','kids','art','books','history','rain','short','noise','malls','crowds','traffic'];
const safeName=v=>typeof v==='string'&&v.trim().length<=100&&/^[\p{L}\p{N}\s.,'’«»()\-–]+$/u.test(v.trim())&&!blocked.test(v)?v.trim():'';
function validate(o){if(!o||!['route','faq','other'].includes(o.intent))throw Error('Invalid intent');const p={};for(const k of fields){const v=safeName(o[k]);if(v)p[k]=v}if(styles.includes(o.style))p.style=o.style;if(Array.isArray(o.interests))p.interests=[...new Set(o.interests.filter(x=>interests.includes(x)))];if(Array.isArray(o.stops))p.stops=[...new Set(o.stops.map(safeName).filter(Boolean))].slice(0,3);for(const k of ['loop','transit'])if(typeof o[k]==='boolean')p[k]=o[k];for(const k of ['minutes','budget'])if(typeof o[k]==='number'&&Number.isFinite(o[k])&&o[k]>=0)p[k]=Math.min(k==='minutes'?600:50000,o[k]);return p}
function set(id,value,event='change'){const e=$(id);if(!e||value===undefined)return;e.value=String(value);e.dispatchEvent(new Event(event,{bubbles:true}))}
function radio(name,value){const e=[...document.querySelectorAll('input[name="'+name+'"]')].find(x=>x.value===value);if(e){e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))}}
async function build(p,button){ if(busy)return;
 button.disabled=true;busy=true;send.disabled=true;status.textContent=lang==='ru'?'Строю маршрут…':'Building route…';const snapshot=serial;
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
  if(snapshot!==serial)return;
  if(result.ok){
   input.blur();$('mapSection').scrollIntoView({behavior:'smooth',block:'start'});
   msg(t(10));
   const link=node('a','cr-ai-msg');link.href=result.url;link.target='_blank';link.rel='noopener noreferrer';
   link.textContent=({ru:'Открыть весь маршрут в Яндекс Картах ↗',en:'Open full route in Yandex Maps ↗',de:'Route in Yandex Maps öffnen ↗',fr:'Ouvrir dans Yandex Maps ↗',es:'Abrir ruta en Yandex Maps ↗',zh:'在 Yandex 地图中打开路线 ↗'})[lang]||'Open route ↗';
   log.append(link);
   const view=node('button','cr-ai-build');view.type='button';view.textContent=lang==='ru'?'Показать маршрут на странице':'Show route on this page';view.onclick=()=>{toggle(false);$('mapSection').scrollIntoView({behavior:'smooth',block:'start'})};log.append(view);log.scrollTop=log.scrollHeight;panel.hidden=true;launch.setAttribute('aria-expanded','false');launch.textContent=lang==='ru'?'✓ Маршрут готов · чат':'✓ Route ready · chat';
  }else if(result.missing.length)msg(t(11)+result.missing.join(', '));
  else if(result.reason==='start')msg(t(7));
  else if(result.reason==='build'&&!$('pointRecovery').hidden){
   msg(result.detail||t(12));
   toggle(false);
   $('editPoint').focus({preventScroll:true});
   $('pointRecovery').scrollIntoView({block:'center'});
  }
  else msg(result.detail||t(12));
 }catch{if(snapshot===serial)msg(t(12))}finally{button.disabled=false;if(snapshot===serial){busy=false;send.disabled=false;status.textContent=''}}
}
async function process(o){
 const next=validate(o);
 lang=typeof o.lang==='string'?(o.lang.toLowerCase().split('-')[0]):lang;if(!texts[lang])lang='en';labels();
 if(o.intent==='other'){msg(t(6));return}
 if(o.intent==='faq'){answerFAQ(o.topic);return}
 plan={...plan,...next};if(!plan.start&&!$('startPoint').value.trim()){awaitingStart=true;msg(t(7));return}
 awaitingStart=false;const b=node('button','cr-ai-build');b.type='button';b.textContent=t(9);const p={...plan};b.onclick=()=>build(p,b);log.append(b);log.scrollTop=log.scrollHeight;await build(p,b);
}
function answerFAQ(topic){
 const ru=lang==='ru';
 const answers={
  map:[['После построения здесь появится ответ и кнопка «Показать маршрут на странице». Карта и список остановок находятся под настройками.','After building, use Show route on this page to see the map and stops.'],'mapSection'],
  location:[['Нажми «Моё положение» у начала прогулки и разреши доступ. Можно также ввести адрес вручную.','Use My location beside the start field and allow location access, or enter an address.'],'startPoint'],
  save:[['Построй прогулку и нажми кнопку сохранения под маршрутом. Сохранённые маршруты доступны в «Мои прогулки».','Build a route and select Save. Your routes are available in My walks.'],'walks.html'],
  account:[['В профиле можно войти, изменить публичное имя и выбрать аватар.','Open your profile to sign in, change your public name or avatar.'],'account.html'],
  filters:[['Я могу настроить город, начало и конец, парки, кафе, музеи, время, бюджет и круговой маршрут. Напиши, какую прогулку хочешь.','Tell me your city, start, destination, interests, duration or budget. I can set these route options.'],'routeForm'],
  ai:[['Отвечаю прямо в этом чате. Обычные запросы обрабатываются сразу. Для сложных запросов Qwen загружается на устройство при первом использовании.','My replies appear in this chat. Common requests work immediately. More complex requests load Qwen on your device on first use.'],null]
 };
 const entry=answers[topic]||answers.filters;msg(entry[0][ru?0:1]);
 if(entry[1]){const action=node('button','cr-ai-build');action.type='button';action.textContent=ru?'Открыть':'Open';action.onclick=()=>{if(entry[1].endsWith('.html'))location.href=entry[1];else{toggle(false);$(entry[1])?.scrollIntoView({behavior:'smooth',block:'center'})}};log.append(action)}
 log.scrollTop=log.scrollHeight;
}
// Common requests work immediately, even before the optional model download.
function quickRequest(message){
 const text=message.toLowerCase(),ru=/[а-яё]/i.test(text),language=ru?'ru':'en';
 if(awaitingStart&&safeName(message)&&!/(?:маршрут|прогул|route|walk)/i.test(message))return {intent:'route',lang:language,start:message.replace(/^(?:из|от|from)\s+/i,'')};
 const result={intent:'route',lang:language},chosen=[];
 const boundary='(?=\\s+(?:до|to|через|via|на\\s+\\d|for\\s+\\d|с\\s+(?:кофе|кафе)|хочу|затем|потом)|[,;.!]|$)';
 const from=message.match(new RegExp('(?:^|\\s)(?:от|из|from)\\s+(.+?)'+boundary,'i'));
 const to=message.match(new RegExp('(?:^|\\s)(?:до|to)\\s+(.+?)'+boundary,'i'));
 if(from)result.start=from[1].trim();if(to&&!/^\d/.test(to[1]))result.end=to[1].trim();
 for(const [key,re] of [['start',/(?:начало|старт|start)\s*[:—-]\s*([^;\n]+)/i],['end',/(?:конец|финиш|end)\s*[:—-]\s*([^;\n]+)/i],['city',/(?:город|city)\s*[:—-]\s*([^;\n,]+)/i]]){const match=message.match(re);if(match)result[key]=match[1].trim()}
 const cityAliases=[[/в москве|москва|in moscow/i,'Москва'],[/в питере|в петербурге|санкт-петербург|in saint petersburg/i,'Санкт-Петербург'],[/в казани|казань|in kazan/i,'Казань'],[/в амстердаме|амстердам|in amsterdam/i,'Amsterdam'],[/в париже|париж|in paris/i,'Paris']];
 for(const [re,city] of cityAliases)if(re.test(text)){result.city=result.city||city;break}
 for(const [re,interest,style] of [[/парк|park/,'parks','parks'],[/музе|museum/,'museum','culture'],[/кофе|кафе|coffee|cafe/,'cafe','food'],[/набереж|river/,'water','water']])if(re.test(text)){chosen.push(interest);result.style=result.style||style}
 if(chosen.length)result.interests=chosen;
 const duration=text.match(/(\d+(?:[.,]\d+)?)\s*(час|hour|мин|min)/);if(duration)result.minutes=Number(duration[1].replace(',','.'))*(/час|hour/.test(duration[2])?60:1);
 const budget=text.match(/(?:бюджет|budget)\s*(?:до|of)?\s*(\d+)/);if(budget)result.budget=Number(budget[1]);
 if(/кругов|кольц|circular|loop/.test(text))result.loop=true;
 if(/(?:^|\s)(?:через|via)\s+/iu.test(text))return null;
 if(result.start||result.end)return result;
 if(/как|где|почему|умеешь|можешь|how|where|why|can you/.test(text)){
  const topics=[[/геопоз|местополож|location/,'location'],[/сохран|save/,'save'],[/аккаунт|профил|аватар|account|profile/,'account'],[/отвеч|ответ|квен|qwen|чат|chat/,'ai'],[/карт|map/,'map']];
  const topic=topics.find(([re])=>re.test(text));if(topic)return {intent:'faq',lang:language,topic:topic[1]};
 }
 // Let Qwen resolve unrecognized place names rather than discard part of a request.
 if(/(?:^|\s)(?:через|via)\s+/iu.test(text))return null;
 if(/(?:^|\s)(?:в|in)\s+\p{L}/iu.test(text)&&!result.city)return null;
 return chosen.length?result:null;
}
window.CityRouteAssistant={async send(message){
 if(busy){toggle(true);return;}
 input.value=message;toggle(true);await form.onsubmit({preventDefault(){}});
}};
form.onsubmit=async e=>{
 e.preventDefault();const message=input.value.trim();if(!message||busy)return;if(window.CityRouteModeration?.test(message)){msg(lang==='ru'?'Убери нецензурные слова из запроса.':'Please remove profanity from the request.');return}msg(message,true);input.value='';
 if(blocked.test(message)){msg(t(6));return}
 const quick=quickRequest(message);
 if(quick){try{await process(quick)}catch{msg(t(12))}return}
 busy=true;send.disabled=true;status.textContent=t(4);msg(lang==='ru'?'Загружаю Qwen для этого запроса. Ответ появится здесь.':'Loading Qwen for this request. The answer will appear here.');
 const id=++serial;
 try{
  if(!worker)worker=new Worker(workerUrl,{type:'module'});
  const timer=setTimeout(()=>{if(id===serial){stop();msg(t(12))}},120000);
  worker.onerror=()=>{clearTimeout(timer);if(id===serial){stop();msg(t(12))}};
  worker.onmessage=async({data})=>{if(id!==serial)return;if(data.progress!==undefined){status.textContent=data.progress===100?t(5):t(4)+' · '+data.progress+'%';return}clearTimeout(timer);busy=false;send.disabled=false;status.textContent='';if(data.error){stop();msg(t(12));return}try{await process(data.result)}catch{msg(t(12))}};
  worker.postMessage({message,previous:plan});
 }catch{stop();msg(t(12))}
};labels();
})();
