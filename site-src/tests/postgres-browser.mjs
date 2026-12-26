import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';

const root=resolve(process.cwd(),'docs');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(path.includes('..')){res.writeHead(403).end();return}
  const filename=join(root,path==='/'?'index.html':path),body=await readFile(filename);
  res.writeHead(200,{'content-type':types[extname(filename)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404).end('Not found')}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
const fakeUserId='123e4567-e89b-42d3-a456-426614174000';
const fakeUser={id:fakeUserId,email:'example@example.invalid'};
let publicProfile=[],posts=[],videoPath;
let browser;let remoteSaved=[],settingsSaved=[],errors=[],authCalls=0;
function answer(route,data,status=200){
 return route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)})
}
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const request=route.request(),url=request.url();
  if(url.startsWith(origin))return route.continue();
  if(url.includes('yandex.ru/map-widget/'))return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body>Yandex widget</body></html>'});
  if(!url.includes('nueldyadzypealriurmu.supabase.co'))return route.abort();
  if(url.includes('/functions/v1/cityroute-login')){
   authCalls++;
   const body=JSON.parse(request.postData()||'{}');
   if(body.login!=='example@example.invalid'||body.password!=='example-secret-password')return answer(route,{message:'invalid credentials'},400);
   return answer(route,{access_token:'test-jwt-for-browser-qa',refresh_token:'fake-refresh-token',token_type:'bearer',expires_in:3600,user:{...fakeUser,user_metadata:{login:'example@example.invalid'}}});
  }
  if(url.includes('/rest/v1/cityroute_public_profiles')){if(request.method()==='POST')publicProfile=[JSON.parse(request.postData())];return answer(route,publicProfile)}
  if(url.includes('/storage/v1/object/cityroute-videos/') && request.method()==='POST'){videoPath=new URL(url).pathname.split('/cityroute-videos/')[1];return answer(route,{Key:videoPath})}
  if(url.includes('/rest/v1/cityroute_moderators'))return answer(route,[]);
  if(url.includes('/rest/v1/cityroute_news')){if(request.method()==='POST')posts.push({...JSON.parse(request.postData()),id:fakeUserId,created_at:new Date().toISOString()});return answer(route,posts)}
  if(url.endsWith('/auth/v1/logout'))return answer(route,{});
  if(url.includes('/rest/v1/routes')){
   if(request.method()==='GET')return answer(route,remoteSaved);
   if(request.method()==='DELETE'){remoteSaved=[];return answer(route,[],204)}
   if(request.method()==='POST'){
    const saved=JSON.parse(request.postData()||'[]');
    if(!saved.every(x=>x.owner_id===fakeUserId))return answer(route,{message:'RLS owner denied'},403);
    remoteSaved.push(...saved.map(x=>({...x,created_at:new Date().toISOString()})));
    return answer(route,remoteSaved);
   }
  }
  if(url.includes('/rest/v1/cityroute_settings')){
   if(request.method()==='POST'){settingsSaved=JSON.parse(request.postData()||'[]');return answer(route,[])}
   return answer(route,[])
  }
  if(url.includes('/rest/v1/cityroute_places'))return answer(route,[]);
  return route.abort()
 });
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 await page.locator('.map-consent button').click();
 await page.locator('.cookie-actions button').nth(1).click();
 assert.equal(await page.locator('#yandexWidget').getAttribute('src'),null,'Declining cookies prevents map load');
 await page.addStyleTag({content:'html{scroll-behavior:auto!important}'});
 assert(await page.locator('#cloudAccountDialog').isHidden(),'Account form does not extend the home page');
 await page.locator('header #accountButton').click();
 assert(await page.locator('#postgresPanel').isVisible(),'Account opens from the top navigation');
 assert(await page.locator('#pgAuthForm').isVisible(),'Account login must be optional and available');
 const buttons=await page.evaluate(()=>['pgLogin','pgSignup'].map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),s=getComputedStyle(e);return {width:r.width,height:r.height,radius:s.borderRadius};}));
 assert.deepEqual(buttons[0],buttons[1],'Sign in and sign up have identical dimensions and rounding');
 assert(page.url().endsWith('/account.html'),'Account has a separate page');
 assert.equal(await page.locator('dialog[open]').count(),0,'No account modal');
 await page.locator('#pgEmail').fill('example@example.invalid');
 await page.locator('#pgPassword').fill('example-secret-password');
 await page.locator('#pgSignup').click();
 await page.locator('#pgMember').waitFor({state:'visible',timeout:8000});
 assert.equal(authCalls,1,'Should authenticate once against Supabase Auth');
 assert(await page.locator('#pgAuthForm').isHidden(),'Login form hidden after authentication');
 assert((await page.locator('#accountButton').innerText()).includes('Аккаунт'),'Header reflects signed-in account');
 const png=await page.evaluate(()=>document.createElement('canvas').toDataURL());
 const img={name:'avatar.png',mimeType:'image/png',buffer:Buffer.from(png.split(',')[1],'base64')};
 const chooser=page.waitForEvent('filechooser');await page.locator('#chooseAvatar').click();await (await chooser).setFiles(img);
 await page.locator('#applyCrop').click();await page.locator('#avatarPreview').waitFor({state:'visible'});
 await page.locator('#profileName').fill('Георгий');
 await page.locator('#profileForm button.primary').click();
 await page.waitForFunction(()=>document.getElementById('profileStatus').textContent.includes('сохранён'));
 assert.equal(publicProfile[0].username,'Георгий');
 await page.reload();
 await page.waitForFunction(()=>document.getElementById('profileName').value==='Георгий');
 assert(publicProfile[0].avatar.startsWith('data:image/jpeg'));
 await page.goto(origin+'/news.html');await page.locator('#postPhoto').setInputFiles(img);await page.locator('#mediaPreview img').waitFor();await page.locator('#removeMedia').click();assert(await page.locator('#mediaPreview').isHidden());
 await page.locator('#postPhoto').setInputFiles({name:'walk.webm',mimeType:'video/webm',buffer:Buffer.from('test-video')});await page.locator('#mediaPreview video').waitFor();
 await page.locator('#postBody').fill('Прогулка');await page.locator('#postForm button[type=submit]').click();await page.locator('.news-post video').waitFor();assert(videoPath.startsWith(fakeUserId+'/'));assert.equal(posts[0].video_path,videoPath);
 for(const path of ['about','news','account']){await page.goto(origin+'/'+path+'.html');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+path)}
 console.log('PASS mobile profile, native picker, saved avatar, photo/video previews and mocked video publication');
 await page.goto(origin+'/');
 await page.locator('#routeStyle').selectOption('direct');
 await page.locator('#startPoint').fill('Красная площадь');
 await page.locator('#endPoint').fill('Парк Зарядье');
 await page.locator('#buildReal').click();
 await page.locator('.cityroute-save-route').waitFor({state:'visible'});
 await page.locator('.cityroute-save-route').click();
 await page.waitForFunction(()=>document.getElementById('saveStatus')?.textContent?.includes('PostgreSQL'),{timeout:8000});
 assert.equal(remoteSaved.length,1,'Explicit Save uploaded one route to PostgreSQL');
 assert.equal(remoteSaved[0].owner_id,fakeUserId,'Cloud route owned by signed-in account');
 assert.equal(remoteSaved[0].payload.v,3,'Original CityRoute payload persisted');
 assert.equal(remoteSaved[0].payload.start,'Красная площадь','Named start is preserved');
 await page.locator('#accountButton').click();
 await page.locator('#pgReload').click();
 await page.locator('.postgres-route').first().waitFor({state:'visible'});
 assert(await page.locator('#pgSaveSettings').isHidden(),'Planner settings are not shown on the account page');
 await page.locator('#pgLogout').click();
 await page.locator('#pgAuthForm').waitFor({state:'visible'});
 assert.equal(await page.locator('#pgMember').isHidden(),true,'Cloud account signed out');
 await page.goto(origin+'/');
 for(const path of ['walks.html','friends.html']){
  await page.goto(origin+'/'+path);
  await page.locator('header #accountButton').click();
  assert(await page.locator('#pgAuthForm').isVisible(),'Account available on '+path);
  assert(await page.locator('#pgSaveSettings').isHidden(),'Planner-only settings hidden on '+path);
  await page.goto(origin+'/');
 }

 const modelRequests=[];
 page.on('request',req=>{
  if(/qwen|huggingface|transformers|\.onnx/i.test(req.url()))modelRequests.push(req.url());
 });
 await page.addInitScript(()=>{
  window.workerStarts=[];
  window.Worker=class {constructor(url){window.workerStarts.push(String(url));throw Error('Unexpected worker')}};
 });
 await page.goto(origin+'/');
 await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
  window.CityRouteAssistantRoute=async stops=>{
   window.requestedStops=stops;
   return {ok:true,url:'https://yandex.ru/maps/?rtext=55.75,37.61~55.76,37.62'};
  };
 }));
 await page.locator('nav [data-page=chat]').click();
 await page.waitForURL('**/assistant.html');
 assert(await page.locator('main#assistantPage').isVisible());
 assert.equal(await page.locator('dialog[open],.cr-ai-panel').count(),0);
 assert.equal(await page.locator('nav [data-page=chat]').getAttribute('aria-current'),'page');
 await page.locator('.cr-ai-row input').fill('парк и кофе на 2 часа');
 await page.locator('.cr-ai-row button').click();
 await page.waitForFunction(()=>document.querySelector('.cr-ai-log').textContent.includes('Откуда'));
 await page.locator('.cr-ai-row input').fill('Красная площадь');
 await page.locator('.cr-ai-row button').click();
 await page.locator('.cr-ai-build').click();
 await page.waitForFunction(()=>!!window.requestedStops);
 assert.equal(await page.locator('#startPoint').inputValue(),'Красная площадь');
 assert(await page.locator('[data-preference="parks"]').isChecked());
 assert(await page.locator('[data-preference="cafe"]').isChecked());
 await page.locator('nav [data-page=chat]').click();
 await page.locator('.cr-ai-row input').fill('где ты отвечаешь?');
 await page.locator('.cr-ai-row button').click();
 await page.waitForFunction(()=>document.querySelector('.cr-ai-log').textContent.includes('Отвечаю прямо'));
 await page.locator('.cr-ai-row input').fill('Что ты умеешь?');
 await page.locator('.cr-ai-row button').click();
 await page.waitForFunction(()=>document.querySelector('.cr-ai-log').textContent.includes('Я могу настроить'));
 await page.evaluate(()=>window.CityRouteAssistant.send('что-нибудь необычное'));
 assert.equal(await page.locator('.fg-search').inputValue(),'что-нибудь необычное');
 assert(await page.locator('.cr-ai-row button').isEnabled());
 await page.evaluate(()=>window.CityRouteAssistant.send('От Красная площадь через Зарядье и Парящий мост до Никольская улица'));
 await page.locator('.cr-ai-build').last().click();
 await page.waitForFunction(()=>!!window.requestedStops);
 assert.deepEqual(await page.evaluate(()=>window.requestedStops),['Зарядье','Парящий мост']);
 assert.equal(await page.locator('#endPoint').inputValue(),'Никольская улица');
 await page.locator('nav [data-page=chat]').click();
 await page.locator('#guideReset').click();
 const gallery=page.waitForEvent('filechooser');
 await page.locator('.fg-intro').click();
 await (await gallery).setFiles(join(root,'place-images/tretyakov.webp'));
 await page.locator('.fg-label').waitFor({timeout:8000});
 assert.match(await page.locator('.fg-body h3').innerText(),/Третьяковская/);
 assert.equal(await page.locator('.fg-place').count(),3);
 assert.match(await page.locator('.fg-place').first().getAttribute('href'),/^https:\/\/yandex[.]ru\/maps/);
 await page.locator('#guidePhoto').setInputFiles(img);
 await page.locator('.fg-search').waitFor({timeout:8000});
 assert.match(await page.locator('.fg-body h3').last().innerText(),/Уточним/);
 await page.locator('.fg-search').fill('Исаакиевский');
 await page.locator('.fg-choice').first().click();
 assert.match(await page.locator('.fg-body').last().innerText(),/гранита/);
 await page.locator('#guideReset').click();
 assert.equal(await page.locator('.fg-preview').count(),0);
 await page.locator('#guideAddress').click();
 await page.locator('.fg-search').fill('ДК Зуева');
 await page.locator('.fg-choice').first().click();
 assert.match(await page.locator('.fg-body').innerText(),/Лесная улица, 18/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(await page.evaluate(()=>window.workerStarts),[]);
 assert.deepEqual(modelRequests,[]);
 console.log('PASS assistant follow-up, chat answers, unknown requests and intermediate stops without model downloads');

 assert.equal(errors.length,0,'Uncaught errors: '+errors.join('\n'));
 console.log('PASS: cloud email/password login, owner-only REST payload, explicit PostgreSQL route save, listing, settings, logout.');
}finally{
 await browser?.close();
 await new Promise(done=>server.close(done))
}
