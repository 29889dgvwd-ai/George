(()=>{
'use strict';
const $=id=>document.getElementById(id);
const feed=$('newsFeed');
if(!feed)return;
const api=window.CityRouteCloud,profiles=window.CityRouteProfiles;
const root=feed.closest('main'),status=$('newsStatus'),composer=$('postBody');
const send=$('postForm').querySelector('[type=submit]'),more=$('showNew');
const endpoint='/rest/v1/cityroute_news';
const en=()=>document.body.classList.contains('english');
const tr=(a,b)=>en()?b:a;
const node=(tag,text,cls)=>{
 const e=document.createElement(tag);
 if(text)e.textContent=text;
 if(cls)e.className=cls;
 return e;
};
const button=(text,action)=>{
 const e=node('button',text);
 e.type='button';e.onclick=action;return e;
};
const store=(key,value)=>{try{sessionStorage.setItem(key,value)}catch{}};
const read=key=>{try{return sessionStorage.getItem(key)||''}catch{return ''}};
const draftKey='cityroute-chat-draft';
let sending=false,signature=null,revision=0,live=true;
const isChat=()=>root.dataset.view==='chat';
const atLatest=()=>isChat()?feed.scrollHeight-feed.scrollTop-feed.clientHeight<70:feed.scrollTop<70;
function latest(){
 feed.scrollTop=isChat()?feed.scrollHeight:0;
 more.hidden=true;
}
const gallery=$('wallGallery'),galleryToggle=$('galleryToggle');
const viewer=$('photoViewer'),editor=$('postEditor'),dock=root.querySelector('.compose-dock');
const icon=path=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('aria-hidden','true');
 const line=document.createElementNS(svg.namespaceURI,'path');
 line.setAttribute('d',path);
 svg.append(line);
 return svg;
};
function reveal(card){
 card.scrollIntoView({block:'center'});
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
  card.animate([{opacity:.55},{opacity:1}],{duration:280});
}
function renderGallery(){
 const items=[];
 for(const image of feed.querySelectorAll('.post-photo img')){
  const card=image.closest('article');
  const tile=button('',()=>{toggleGallery(false);reveal(card)});
  tile.setAttribute('aria-label',card.querySelector('.news-text').textContent.slice(0,100)||image.alt);
  tile.append(image.cloneNode());items.push(tile);
 }
 gallery.replaceChildren(...items);
 if(!items.length)gallery.append(node('p',tr('В последних записях пока нет фотографий.','No photos in recent posts.'),'feed-empty'));
}
function toggleGallery(show){
 gallery.hidden=!show;feed.hidden=show;
 galleryToggle.setAttribute('aria-pressed',String(show));
 if(show){for(const video of feed.querySelectorAll('video'))video.pause();renderGallery();gallery.scrollTop=0;more.hidden=true}
 else gallery.replaceChildren();
}
galleryToggle.onclick=()=>toggleGallery(gallery.hidden);
function viewPhoto(img){
 const full=viewer.querySelector('img');
 full.src=img.src;full.alt=img.alt;
 viewer.showModal();
}
viewer.querySelector('button').onclick=()=>viewer.close();
viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
viewer.onclose=()=>viewer.querySelector('img').removeAttribute('src');
$('writePost').onclick=()=>{
 editor.append(status,postForm);
 editor.showModal();
 updateInput();
 composer.focus();
};
$('closeEditor').onclick=()=>editor.close();
editor.onclose=()=>{dock.append(status,postForm);updateInput()};
editor.onclick=e=>{
 if(e.target!==editor)return;
 const r=editor.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)editor.close();
};
function setView(view){
 root.dataset.view=view;
 $('chatView').setAttribute('aria-pressed',String(isChat()));
 feed.setAttribute('aria-label',isChat()?tr('Чат','Chat'):tr('Стена','Wall'));
 $('wallView').setAttribute('aria-pressed',String(!isChat()));
 store('cityroute-view',view);
 more.querySelector('.ru').textContent=isChat()?'Новые сообщения ↓':'Новые записи ↑';
 more.querySelector('.en').textContent=isChat()?'New messages ↓':'New posts ↑';
 labels();
}
function labels(){
 document.title=(isChat()?tr('Чат','Chat'):tr('Стена','Wall'))+' · CityRoute';
 composer.placeholder=isChat()?tr('Написать сообщение…','Message…'):tr('Поделиться прогулкой…','Share a walk…');
}
function switchView(view){
 if(!gallery.hidden)toggleGallery(false);
 if(location.hash==='#wall'||location.hash==='#chat')history.replaceState(null,'',location.pathname+location.search+'#'+view);
 if(view===root.dataset.view){latest();return}
 for(const video of feed.querySelectorAll('video'))video.pause();
 setView(view);
 const cards=[...feed.children].reverse();
 for(const card of cards)feed.append(card);
 updateInput();latest();
}
$('chatView').onclick=()=>switchView('chat');
$('wallView').onclick=()=>switchView('wall');
setView(location.hash==='#wall'?'wall':location.hash==='#chat'?'chat':read('cityroute-view')==='wall'?'wall':'chat');
new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
more.onclick=latest;
feed.onscroll=()=>{if(atLatest())more.hidden=true};
function error(e){
 const message=e.message||'';
 if(/failed to fetch|load failed|networkerror|timed out|timeout/i.test(message))
  status.textContent=tr('Нет связи. Попробуй обновить чат.','Connection lost. Refresh the chat.');
 else if(/check constraint/i.test(message))
  status.textContent=tr('Проверь текст и его длину.','Please check the message and its length.');
 else status.textContent=message||tr('Попробуй ещё раз.','Please try again.');
}
function checkText(text){
 if(!text.trim())throw Error(tr('Добавь текст сообщения.','Add a message.'));
 if(window.CityRouteModeration?.test(text))throw Error(tr('Убери нецензурные слова.','Please remove profanity.'));
}
async function sessionForWrite(){
 const session=await api.current();
 if(!session)location.href='account.html?return=chat';
 return session;
}
async function write(session,body,parent_id=null,photo=null,video_path=null){
 await api.request(endpoint,{method:'POST',auth:true,body:{owner_id:session.user.id,body,parent_id,photo,video_path}});
}
function byline(p,self){
 const line=node('div',null,'byline'),date=new Date(p.created_at);
 const author=profiles.author(p.owner_id,self);
 if(!author.querySelector('img')){
  const initial=node('i',author.textContent.trim().slice(0,1).toUpperCase(),'avatar-letter');
  initial.setAttribute('aria-hidden','true');author.prepend(initial);
 }
 const time=node('time',date.toLocaleString(en()?'en-GB':'ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}));
 line.append(author,time);return line;
}
function deleteButton(p,after){
 return button(tr('Удалить','Delete'),async()=>{
  if(!confirm(p.parent_id?tr('Удалить ответ?','Delete reply?'):tr('Удалить запись вместе с ответами?','Delete post and replies?')))return;
  try{
   await api.request(endpoint+'?id=eq.'+encodeURIComponent(p.id),{method:'DELETE',auth:true});
   await after();
   if(p.video_path)await api.removeVideo(p.video_path).catch(()=>{status.textContent=tr('Не удалось удалить видео из хранилища.','The video could not be removed from storage.')});
  }catch(e){error(e)}
 });
}
function makePost(p,self,moderator){
 const mine=p.owner_id===self;
 const card=node('article',null,'news-post'+(mine?' mine':''));
 card.dataset.id=p.id;
 card.append(byline(p,self));
 if(p.photo){
  const img=node('img');
  const photo=button('',()=>viewPhoto(img));
  photo.className='post-photo';
  photo.setAttribute('aria-label',tr('Открыть фото целиком','View full photo'));
  img.alt=tr('Фото прогулки','Walk photo');img.loading='lazy';
  img.onload=()=>{
   const follow=isChat()&&atLatest();
   photo.style.setProperty('--ratio',Math.max(.88,Math.min(1.9,img.naturalWidth/img.naturalHeight)));
   if(follow)latest();
  };
  img.src=p.photo;
  photo.append(img,icon('M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6'));
  card.append(photo);
 }
 if(p.video_path){
  const video=node('video');video.src=api.BASE+'/storage/v1/object/public/cityroute-videos/'+p.video_path;
  video.controls=true;video.playsInline=true;video.preload='metadata';video.setAttribute('aria-label',tr('Видео прогулки','Walk video'));card.append(video);
 }
 const caption=node('p',p.body,'news-text');
 card.append(caption);
 const actions=node('div',null,'post-buttons');
 const thread=node('div',null,'post-thread'),comments=node('div'),form=node('form'),input=node('input'),submit=node('button',tr('Ответить','Reply'));
 thread.hidden=true;
 input.placeholder=tr('Написать ответ…','Write a reply…');input.required=true;input.maxLength=3000;
 const replyKey='cityroute-reply-'+p.id;
 input.value=read(replyKey);input.oninput=()=>store(replyKey,input.value);
 async function loadReplies(){
  try{
   const replies=await api.request(endpoint+'?parent_id=eq.'+encodeURIComponent(p.id)+'&order=created_at.asc&limit=100');
   await profiles.profiles(replies.map(r=>r.owner_id)).catch(()=>{});
   comments.replaceChildren(...replies.map(c=>{
    const row=node('div',null,'news-comment');
    row.append(byline(c,self),node('p',c.body,'news-text'));
    if(moderator||c.owner_id===self)row.append(deleteButton(c,loadReplies));
    return row;
   }));
   if(!replies.length)comments.append(node('small',tr('Ответов пока нет','No replies yet')));
  }catch(e){error(e)}
 }
 const open=button(tr('Ответы','Replies'),async()=>{
  thread.hidden=!thread.hidden;
  open.setAttribute('aria-expanded',String(!thread.hidden));
  open.lastChild.textContent=thread.hidden?tr('Ответы','Replies'):tr('Скрыть ответы','Hide replies');
  if(!thread.hidden){
   input.focus({preventScroll:true});
   form.scrollIntoView({block:'nearest'});
   await loadReplies();
   if(!thread.hidden)form.scrollIntoView({block:'nearest'});
  }
 });
 open.setAttribute('aria-expanded','false');
 open.prepend(icon('M21 11.5a9 8.5 0 0 1-9 8.5c-1.6 0-3-.3-4.1-.9L3 21l1.5-5A8 8 0 0 1 3 11.5a9 8.5 0 1 1 18 0Z'));
 const jump=button(tr('В чате','In chat'),()=>{switchView('chat');reveal(card)});
 jump.className='jump-chat';
 jump.append(icon('M5 12h14m-6-6 6 6-6 6'));
 actions.append(open,jump);
 if(mine||moderator)actions.append(deleteButton(p,()=>load(true)));
 form.append(input,submit);
 form.onsubmit=async e=>{
  e.preventDefault();submit.disabled=true;input.readOnly=true;
  try{
   const text=input.value.trim();checkText(text);
   const session=await sessionForWrite();if(!session)return;
   await write(session,text,p.id);
   input.value='';store(replyKey,'');status.textContent='';
   await loadReplies();form.scrollIntoView({block:'nearest'});
  }catch(e){error(e)}finally{submit.disabled=false;input.readOnly=false}
 };
 thread.append(comments,form);card.append(actions,thread);
 return card;
}
async function load(force=false,goToLatest=false){
 const token=++revision;
 const query=endpoint+'?parent_id=is.null&order=created_at.desc&limit=30';
 const refresh=$('refreshNews');
 refresh.disabled=true;
 try{
  if(!force&&signature!==null){
   const ids=await api.request(query+'&select=id');
   if(token!==revision||signature===ids.map(p=>p.id).join(','))return;
  }
  const rows=await api.request(query),session=await api.current();
  const self=session?.user.id;
  const [moderator]=await Promise.all([
   self?api.request('/rest/v1/cityroute_moderators?select=user_id',{auth:true}).then(r=>r.length>0).catch(()=>false):false,
   profiles.profiles(rows.map(p=>p.owner_id)).catch(()=>{})
  ]);
  if(token!==revision)return;
  const follow=goToLatest||signature===null||atLatest();
  const existing=new Map([...feed.querySelectorAll('article')].map(e=>[e.dataset.id,e]));
  const anchor=[...existing.values()].find(c=>c.getBoundingClientRect().bottom>=feed.getBoundingClientRect().top);
  const oldY=anchor?.getBoundingClientRect().top;
  signature=rows.map(p=>p.id).join(',');
  feed.querySelector('.feed-empty')?.remove();
  for(const [id,card] of existing)if(!rows.some(p=>String(p.id)===id))card.remove();
  for(const p of rows.slice().reverse()){
   if(existing.has(String(p.id)))continue;
   const card=makePost(p,self,moderator);
   if(isChat())feed.append(card);else feed.prepend(card);
  }
  if(!gallery.hidden)renderGallery();
  if(!rows.length)feed.append(node('p',tr('Здесь пока тихо. Расскажи о любимом месте для прогулки.','Start the conversation with your favourite walk.'),'feed-empty'));
  if(follow)latest();
  else{
   if(anchor?.isConnected)feed.scrollTop+=anchor.getBoundingClientRect().top-oldY;
   more.hidden=!gallery.hidden;
  }
 }catch(e){
  if(token!==revision)return;
  if(signature===null)feed.replaceChildren(node('p',tr('Чат пока недоступен. Нажми ↻, чтобы повторить.','Chat unavailable. Tap ↻ to retry.'),'feed-empty'));
  else if(force)error(e);
 }finally{if(token===revision)refresh.disabled=false}
}
async function photo(file){if(!file)return null;if(!file.type.startsWith('image/')||file.size>15000000)throw Error('Выбери JPG, PNG или WebP до 15 МБ.');const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const result=canvas.toDataURL('image/jpeg',.65);if(result.length>=450000)throw Error('Фото слишком большое. Выбери изображение поменьше.');return result}
const postForm=document.getElementById('postForm'),picker=document.getElementById('postPhoto'),preview=document.getElementById('mediaPreview'),remove=document.getElementById('removeMedia'),mediaName=document.getElementById('mediaName');
let previewURL=null;
function clearPreview(){for(const v of preview.querySelectorAll('video')){v.pause();v.removeAttribute('src');v.load()}preview.replaceChildren();if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;preview.parentElement.hidden=true;preview.hidden=true;remove.hidden=true;mediaName.textContent=''}
function validate(file){if(!file)return;const video=['video/mp4','video/quicktime','video/webm'].includes(file.type);if(!video&&!file.type.startsWith('image/'))throw Error('Выбери фотографию или видео MP4, MOV, WebM.');if(file.size>(video?20*1024*1024:15000000))throw Error(video?'Видео должно быть до 20 МБ.':'Фото должно быть до 15 МБ.');}
picker.onchange=()=>{clearPreview();const file=picker.files[0];if(!file)return;try{validate(file);const media=node(file.type.startsWith('video/')?'video':'img');previewURL=URL.createObjectURL(file);media.src=previewURL;if(media.tagName==='VIDEO'){media.controls=true;media.playsInline=true;media.preload='metadata'}else media.alt='Предпросмотр фотографии';media.onerror=()=>{status.textContent='Не удалось показать файл. Выбери другое фото или видео в формате MP4.'};preview.append(media);preview.parentElement.hidden=false;preview.hidden=false;remove.hidden=false;mediaName.textContent=file.name;status.textContent=''}catch(e){picker.value='';error(e)}};
remove.onclick=()=>{picker.value='';clearPreview()};
// On iOS the keyboard resizes the visual viewport, not the layout viewport.
const viewport=window.visualViewport;
function fitKeyboard(){
 const writing=viewport&&viewport.scale===1&&innerHeight-viewport.height>110
  &&root.contains(document.activeElement)&&document.activeElement.matches('textarea,input');
 const follow=atLatest();
 document.body.classList.toggle('writing',!!writing);
 if(writing){
  document.body.style.setProperty('--visible-top',viewport.offsetTop+'px');
  document.body.style.setProperty('--visible-height',viewport.height+'px');
  if(document.activeElement!==composer)document.activeElement.scrollIntoView({block:'nearest'});
  else if(follow)latest();
 }
}
viewport?.addEventListener('resize',fitKeyboard);
viewport?.addEventListener('scroll',fitKeyboard);
root.addEventListener('focusout',()=>requestAnimationFrame(fitKeyboard));
function updateInput(){
 store(draftKey,composer.value);
 send.disabled=sending||!composer.value.trim();
 composer.style.height='auto';
 composer.style.height=Math.min(editor.open?208:114,composer.scrollHeight)+'px';
}
composer.value=read(draftKey);
composer.oninput=updateInput;
composer.onkeydown=event=>{
 if(!editor.open&&event.key==='Enter'&&!event.isComposing&&!event.shiftKey&&matchMedia('(pointer:fine)').matches){
  event.preventDefault();if(!send.disabled)postForm.requestSubmit();
 }
};
updateInput();
postForm.onsubmit=async event=>{
 event.preventDefault();if(sending)return;
 const text=composer.value.trim(),file=picker.files[0];
 let uploaded=null;
 sending=true;send.disabled=picker.disabled=remove.disabled=composer.readOnly=true;
 try{
  checkText(text);validate(file);
  const session=await sessionForWrite();if(!session)return;
  status.textContent=tr('Отправляем…','Sending…');
  let image=null;
  if(file?.type.startsWith('video/'))uploaded=await api.uploadVideo(file);
  else image=await photo(file);
  await write(session,text,null,image,uploaded);
  uploaded=null;postForm.reset();clearPreview();
  if(editor.open)editor.close();
  if(!gallery.hidden)toggleGallery(false);
  status.textContent='';updateInput();
  await load(true,true);
 }catch(e){if(uploaded)await api.removeVideo(uploaded).catch(()=>{});error(e)}
 finally{sending=picker.disabled=remove.disabled=composer.readOnly=false;updateInput()}
};
$('refreshNews').onclick=()=>{status.textContent='';load(true,true)};
const poll=()=>{if(live&&!document.hidden&&!sending&&!$('refreshNews').disabled)load()};
setInterval(poll,15000);
document.addEventListener('visibilitychange',poll);
window.addEventListener('pagehide',()=>{live=false});
window.addEventListener('pageshow',event=>{live=true;if(event.persisted)load(true)});
void load();
})();
