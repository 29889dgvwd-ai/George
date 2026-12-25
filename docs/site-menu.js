(()=>{'use strict';
const en=()=>document.documentElement.lang==='en'||document.body.classList.contains('english');
const el=(tag,html,cls)=>{const e=document.createElement(tag);if(html)e.innerHTML=html;if(cls)e.className=cls;return e};
const bi=(ru,en)=>'<span class="ru">'+ru+'</span><span class="en">'+en+'</span>';
const key='cityroute-cookie-choice-v1';let choice=null;try{choice=localStorage.getItem(key)}catch{}
// Keep third-party maps off until the user chooses to enable them in map settings.
const banner=el('section','', 'cookie-banner');banner.setAttribute('aria-label','Cookies');banner.hidden=true;
banner.append(el('p',bi('Используем необходимые данные для входа и сохранения прогулок. Встроенная Яндекс-карта может использовать сторонние cookies. Разрешить её загрузку?','We use essential data for sign-in and saved walks. The embedded Yandex map may use third-party cookies. Allow it to load?')));
const actions=el('div','', 'cookie-actions');
function openCookies(){banner.hidden=false;banner.scrollIntoView({block:'nearest'});actions.querySelector('button')?.focus();}

function button(ru,eng,fn){const b=el('button',bi(ru,eng));b.type='button';b.onclick=fn;return b}
function apply(){const frame=document.getElementById('yandexWidget');if(!frame)return;const ok=choice==='accept';if(ok&&frame.dataset.consentSrc)frame.src=frame.dataset.consentSrc;else frame.removeAttribute('src');frame.hidden=!ok;placeholder.hidden=ok;}
function choose(value){choice=value;try{localStorage.setItem(key,value)}catch{}banner.hidden=true;apply();}
actions.append(button('Согласен','Accept',()=>choose('accept')),button('Отмена','Decline',()=>choose('reject')),button('Подробнее','Details',()=>show('privacy')));banner.append(actions);document.body.append(banner);
const placeholder=el('div',bi('Карта отключена до согласия на сторонние cookies.','Map disabled until third-party cookies are accepted.'),'map-consent');placeholder.append(button('Настроить cookies','Cookie settings',openCookies));document.getElementById('yandexWidget')?.after(placeholder);
window.CityRouteConsent={allowed:()=>choice==='accept'};apply();
const info=el('dialog','','account-modal info-modal');info.setAttribute('aria-labelledby','infoTitle');
const close=button('×','×',()=>info.close());close.className='info-close';close.setAttribute('aria-label','Закрыть / Close');const title=el('h2');title.id='infoTitle';const content=el('div');info.append(close,title,content);document.body.append(info);
const pages={about:[bi('О нас','About us'),bi('CityRoute — школьный проект для планирования прогулок. Выбирай старт, интересы и остановки, сохраняй маршруты и открывай их в картах.','CityRoute is a school project for planning walks. Choose a start, interests and stops, save routes and open them in maps.')],news:[bi('Новости','News'),bi('1 декабря 2026: вход по почте, выбор туристических городов, настройки cookies и раздел «О нас».<br><br>30 ноября 2026: обновлены кнопки аккаунта и помощь при отказе в геолокации.','1 December 2026: email sign-in, tourist city picker, cookie settings and About section.<br><br>30 November 2026: updated account buttons and location permission recovery.')],privacy:[bi('Данные и cookies','Data and cookies'),bi('В браузере хранятся выбранная тема, язык, сохранённые прогулки, решение о cookies и данные сессии после входа. Пароль в браузере не сохраняем. Аккаунты и выбранные для синхронизации прогулки обрабатывает Supabase. Адреса и координаты передаются сервисам поиска мест при использовании соответствующих функций. Фото загружаются из внешних источников. Встроенная Яндекс-карта загружается только с твоего согласия; при отказе можно открыть маршрут отдельной ссылкой. Свою аналитику и рекламные счётчики не подключаем. Изменить выбор можно через «Cookies» внизу страницы.','Your browser stores theme, language, saved walks, cookie choice and sign-in session. We do not store passwords in the browser. Supabase processes accounts and walks you choose to sync. Addresses and coordinates are sent to place search services when those features are used. Photos load from external sources. The embedded Yandex map loads only with consent; otherwise routes can be opened through a separate link. We do not add analytics or advertising trackers. Change your choice using Cookies in the footer.')]};
function show(name){if(name==='about'||name==='news'){location.href=name+'.html';return;}title.innerHTML=pages[name][0];content.innerHTML=pages[name][1];if(!info.open)info.showModal();menu.hidden=true;toggle.setAttribute('aria-expanded','false');}
const nav=document.querySelector('.project-nav');const group=el('div','','about-menu');const toggle=button('О нас','About us',()=>{menu.hidden=!menu.hidden;toggle.setAttribute('aria-expanded',String(!menu.hidden));});toggle.id='aboutToggle';toggle.setAttribute('aria-expanded','false');const menu=el('div','','about-options');menu.id='aboutOptions';menu.hidden=true;toggle.setAttribute('aria-controls',menu.id);menu.append(button('О нас','About us',()=>show('about')),button('Чат и стена','Chat and wall',()=>show('news')));group.append(toggle,menu);nav?.after(group);
document.addEventListener('click',e=>{if(!group.contains(e.target)){menu.hidden=true;toggle.setAttribute('aria-expanded','false')}});document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.hidden=true;toggle.setAttribute('aria-expanded','false')}});
const cityInput=document.getElementById('city');
if(cityInput){
 const wrap=el('div','','city-picker');cityInput.before(wrap);wrap.append(cityInput);
 cityInput.addEventListener('focus',()=>wrap.classList.add('editing'));
 cityInput.addEventListener('blur',()=>wrap.classList.remove('editing'));
 const trigger=button('▾','▾',()=>{list.hidden=!list.hidden;trigger.setAttribute('aria-expanded',String(!list.hidden))});trigger.id='cityPicker';trigger.setAttribute('aria-label','Выбрать город / Choose city');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','cityOptions');
 const list=el('div','','city-options');list.id='cityOptions';list.hidden=true;
 const cities=[['Москва','Moscow','Москва'],['Санкт-Петербург','Saint Petersburg','Санкт-Петербург'],['Казань','Kazan','Казань'],['Амстердам','Amsterdam','Amsterdam'],['Париж','Paris','Paris'],['Рим','Rome','Rome'],['Барселона','Barcelona','Barcelona'],['Прага','Prague','Prague'],['Вена','Vienna','Vienna'],['Лондон','London','London'],['Стамбул','Istanbul','Istanbul'],['Лиссабон','Lisbon','Lisbon'],['Тбилиси','Tbilisi','Tbilisi'],['Сочи','Sochi','Сочи'],['Калининград','Kaliningrad','Калининград']];
 const hide=()=>{list.hidden=true;trigger.setAttribute('aria-expanded','false')};
 for(const [ru,eng,value] of cities)list.append(button(ru,eng,()=>{cityInput.value=value;cityInput.dispatchEvent(new Event('input',{bubbles:true}));cityInput.dispatchEvent(new Event('change',{bubbles:true}));hide();trigger.focus()}));
 list.append(button('Другой город…','Other city…',()=>{hide();cityInput.focus();cityInput.select()}));wrap.append(trigger,list);
 document.addEventListener('click',e=>{if(!wrap.contains(e.target))hide()});wrap.addEventListener('keydown',e=>{if(e.key==='Escape'){hide();trigger.focus()}});
}
// One set of links for the desktop header and the mobile tab bar.
const paths={
 home:'M3 19 9 5l6 3 6-3v14l-6 2-6-3-6 2ZM9 5v13m6-10v13',
 walks:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z',
 news:'M21 11.5c0 5-4 8.5-9 8.5-1.6 0-3-.3-4.1-.9L3 21l1.5-5A8 8 0 0 1 3 11.5C3 6.7 7 3 12 3s9 3.7 9 8.5ZM8 10h8m-8 4h5',
 friends:'M2 20v-1a6 5 0 0 1 12 0v1M8 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8Zm8-7a3.6 3.6 0 0 1 0 7m1 3q5 1 5 6',
 chat:'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9Zm9-1v6m-3-3h6',
 menu:'M4 7h16M4 12h16M4 17h16',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
 pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
 arrow:'M5 12h14m-6-6 6 6-6 6',
 down:'M6 9l6 6 6-6',
 plus:'M12 4v16M4 12h16'
};
const icon=name=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
if(nav){
 const header=nav.parentElement;
 const links=[...nav.querySelectorAll('a')];
 const isStatic=links[0].getAttribute('href').includes('.html');
 const stories=el('a');stories.href=isStatic?'news.html':'/news';
 links[2].before(stories);
 const chat=el('a');chat.href=links[0].getAttribute('href')+'#assistant';
 nav.append(chat);
 for(const [a,page,ru,eng] of [[links[0],'home','Главная','Explore'],[links[1],'walks','Прогулки','My walks'],[links[2],'friends','Друзья','Friends'],[stories,'news','Чат','Chat'],[chat,'chat','Помощник','Assistant']]){
  a.dataset.page=page;a.innerHTML=icon(page)+bi(ru,eng);
 }
 const account=document.getElementById('accountButton');
 const controls=header.querySelector('.header-actions');
 if(account)controls.append(account);
 const theme=document.getElementById('theme');
 theme.innerHTML=icon('moon');theme.setAttribute('aria-label','Сменить тему');
 toggle.innerHTML=icon('menu');toggle.setAttribute('aria-label','Меню / Menu');
 header.append(group);
 menu.prepend(document.getElementById('language'),theme);
 theme.append(el('span',bi('Сменить тему','Switch theme')));
 if(document.body.dataset.page==='home'){
  chat.onclick=e=>{const launcher=document.querySelector('.cr-ai-launch');if(launcher){e.preventDefault();launcher.click()}};
 }
}
const hero=document.querySelector('.city-title');
if(hero){
 hero.querySelector('h1').innerHTML=bi('Куда пойдём?','Where to next?');
 const create=document.querySelector('.ready-heading>a');
 create.innerHTML=icon('plus')+bi('Свой маршрут','Plan a walk');
 create.classList.add('create-walk');hero.append(create);
 document.getElementById('cityPicker').innerHTML=icon('pin')+icon('down');
 document.querySelector('#readyTitle .ru').textContent='Подборки';
 document.querySelector('#readyTitle .en').textContent='Collections';
}

for(const link of document.querySelectorAll('.project-nav a[data-page]')){
 if(link.dataset.page===document.body.dataset.page)link.setAttribute('aria-current','page');
}
// The chat keeps the composer above the bottom navigation.
if(document.body.dataset.page==='news'){
 menu.append(button('Cookies','Cookies',openCookies),button('Данные','Privacy',()=>show('privacy')));
 return;
}
const footer=document.querySelector('main footer')||el('footer');
footer.classList.add('site-footer');
if(!footer.isConnected)(document.querySelector('main')||document.body).append(footer);
footer.append(button('Cookies','Cookies',openCookies),button('Данные','Privacy',()=>show('privacy')));
})();
