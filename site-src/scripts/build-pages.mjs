import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const out=resolve(root,'../docs');
mkdirSync(out,{recursive:true});
cpSync(join(root,'public'),out,{recursive:true,force:true});
const accountButton='<button id="accountButton" type="button" aria-haspopup="dialog" aria-controls="cloudAccountDialog"><span class="ru">Войти</span><span class="en">Sign in</span></button>';
const fix=html=>html
 .replaceAll('href="/"','href="index.html"')
 .replaceAll('href="/walks"','href="walks.html"')
 .replaceAll('href="/friends"','href="friends.html"')
 .replace(/(src|href)="\/(?!\/)/g,'$1="')
 .replace('<script defer src="social.js"></script>','<script defer src="static-shell.js"></script>')
 .replace(/<dialog id="accountDialog">[\s\S]*?<\/dialog>/g,'')
 .replace('<button id="accountButton" type="button">Войти</button>',accountButton)
 .replace('<script defer src="ai.js"></script>','<script defer src="ai-offline.js"></script>')
 .replace(/<a id="aiSignIn"[^>]*>[^<]*<\/a>/g,'<span id="aiSignIn" hidden></span>')
 .replace(/GPT-5\.4 mini переводит пожелания в настройки прогулки\. Для ИИ нужен вход в аккаунт\./g,'Пожелания применяются к настройкам прогулки без регистрации. Для настоящего GPT нужен отдельный сервер.')
 .replace(/GPT-5\.4 mini turns your wishes into walking preferences\. Sign in to use AI\./g,'Your notes adjust the walk filters without a sign-in. Real GPT requires a separate server.')
 .replace(/<summary><span class="ru">Пожелания для GPT<\/span>/g,'<summary><span class="ru">Пожелания к маршруту</span>')
 .replace(/<span class="en">Notes for GPT<\/span>/g,'<span class="en">Walk preferences</span>');
let home=fix(readFileSync(join(root,'pages/home.html'),'utf8'));
writeFileSync(join(out,'index.html'),home);
let walks=fix(readFileSync(join(root,'pages/walks.html'),'utf8'));
walks=walks
 .replace('После входа доступны маршруты из аккаунта. Старые прогулки остаются в этом браузере.','Сохранённые прогулки этого браузера. Можно открыть, удалить или построить новый маршрут.')
 .replace(/<button id="refreshSocial"[\s\S]*?<\/button>/,'')
 .replace(/<section class="card social-card"><div class="section-heading"><span class="step">02<\/span>[\s\S]*?<\/section>/,'')
 .replace('<script defer src="static-shell.js"></script>','<script defer src="static-shell.js"></script><script defer src="places-data.js"></script><script defer src="place-guide.js"></script><script defer src="place-photos.js"></script><script defer src="static-walks.js"></script>');
writeFileSync(join(out,'walks.html'),walks);
const friends=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CityRoute — друзья</title><link rel="stylesheet" href="app.css"><link rel="stylesheet" href="social.css"></head>
<body data-page="friends"><header><a class="logo" href="index.html">City<span>Route</span></a><nav class="project-nav"><a href="index.html">Маршрут</a><a href="walks.html">Мои прогулки</a><a href="friends.html" aria-current="page">Друзья</a></nav><div class="header-actions"><button id="language" type="button">EN</button><button id="theme" type="button">◐</button></div></header>
${readFileSync(join(root,'pages/meetups.html'),'utf8')}<script defer src="static-shell.js"></script></body></html>`;
writeFileSync(join(out,'friends.html'),friends.replace('</head>','<link rel="stylesheet" href="meetups.css"></head>'));
// Reuse the same Supabase account controls on every static page.
const accountModal=home.match(/<dialog id="cloudAccountDialog"[\s\S]*?<\/dialog>/)[0];
for(const page of ['walks.html','friends.html']){
 const file=join(out,page);let html=readFileSync(file,'utf8');
 html=html.replace(/<button id="accountButton"[\s\S]*?<\/button>/,'');
 html=html.replace('</nav>',accountButton+'</nav>');
 html=html.replace('</body>',accountModal+'<script defer src="postgres-client.js"></script><script defer src="postgres-ui.js"></script></body>');
 if(page==='friends.html')html=html.replace('</body>','<script defer src="profile.js"></script><script defer src="meetups.js"></script></body>');
 writeFileSync(file,html);
}
for(const name of ['about','news','account']){
 let body=readFileSync(join(root,'pages/'+name+'.html'),'utf8');
 if(name==='account')body=body.replace('<!-- ACCOUNT -->',accountModal.replace('<dialog','<section').replace('</dialog>','</section>')); 
 const header=home.match(/<header>[\s\S]*?<\/header>/)[0];
 const page='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CityRoute</title><link rel="stylesheet" href="app.css"><link rel="stylesheet" href="community.css"></head><body class="community-page" data-page="'+name+'">'+header+body+(name==='account'?'':accountModal)+'<script defer src="static-shell.js"></script><script defer src="postgres-client.js"></script><script defer src="postgres-ui.js"></script><script defer src="profile.js"></script><script defer src="community.js"></script></body></html>';
 writeFileSync(join(out,name+'.html'),page);
}
const assistant=readFileSync(join(root,'pages/assistant.html'),'utf8');
const assistantScripts=['static-shell','places-data','place-guide','building-search','photo-guide','ai-offline','postgres-client','postgres-ui'].map(name=>'<script defer src="'+name+'.js"></script>').join('');
writeFileSync(join(out,'assistant.html'),`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,interactive-widget=resizes-content"><title>Помощник · CityRoute</title><link rel="stylesheet" href="app.css"><link rel="stylesheet" href="assistant.css"></head><body data-page="chat">${home.match(/<header>[\s\S]*?<\/header>/)[0]}${assistant}${accountModal}${assistantScripts}</body></html>`);
// Refresh asset URLs on every page together, including the generated friends page.
for(const page of ['index.html','walks.html','friends.html','about.html','news.html','account.html','assistant.html']){
 const file=join(out,page);
 let content=readFileSync(file,'utf8').replace('<script defer src="static-shell.js"></script>','<script defer src="moderation.js"></script><script defer src="site-menu.js"></script><script defer src="static-shell.js"></script><script defer src="winter.js"></script>');
 content=content.replace(/(<iframe id="yandexWidget"[^>]*?) src=/,'$1 data-consent-src=');
 // Ship the interface in the document so slow or blocked subrequests
 // cannot leave an unstyled bilingual shell. Preserve deferred script order.
 content=content.replace(/<link rel="stylesheet" href="([\w./-]+\.css)(?:\?[^"]*)?">/g,(_,name)=>{
  const css=readFileSync(join(out,name),'utf8').replace(/[ \t]*\r?\n/g,'\n');
  return '<style>'+(name==='vendor/leaflet.css'?css.replaceAll('url(images/','url(vendor/images/'):css)+'</style>';
 });
 const scripts=[];
 content=content.replace(/<script defer src="([\w.-]+\.js)(?:\?[^"]*)?"><\/script>/g,(_,name)=>{
  const code=readFileSync(join(out,name),'utf8');
  if(/<\/script/i.test(code))throw Error('Unsafe inline script ending in '+name);
  scripts.push('<script data-source="'+name+'">\n'+code+'\n</script>');
  return '';
 });
 writeFileSync(file,content.replace('</body>',()=>scripts.join('\n')+'</body>'));
}
writeFileSync(join(out,'.nojekyll'),'');
console.log('Built static CityRoute based on latest full source, ready for GitHub Pages or a static host');
