(()=>{'use strict';const api=window.CityRouteCloud;if(!api)return;const tr=(a,b)=>document.body.classList.contains('english')?b:a;const cache=new Map();
async function profiles(ids){const missing=[...new Set(ids)].filter(x=>!cache.has(x));if(missing.length){const rows=await api.request('/rest/v1/cityroute_public_profiles?user_id=in.('+missing.join(',')+')&select=user_id,username,avatar');for(const id of missing)cache.set(id,null);for(const row of rows)cache.set(row.user_id,row)}return cache}
function author(id,self){
 const p=cache.get(id),invite=p?.username&&self!==id;
 const box=document.createElement(invite?'a':'span');
 if(invite){
  box.href='friends.html?invite';
  box.title=tr('Позвать на прогулку','Invite on a walk');
  box.setAttribute('aria-label',box.title+' · '+p.username);
  box.onclick=()=>{try{sessionStorage.setItem('meet-guest',p.username)}catch{}};
 }
 box.className='news-author';if(p?.avatar){const img=document.createElement('img');img.className='author-avatar';img.alt='';img.src=p.avatar;box.append(img)}box.append(document.createTextNode(p?.username||tr('Участник ','Member ')+id.slice(0,6)));return box}
window.CityRouteProfiles={profiles,author};
const $=id=>document.getElementById(id);
const form=$('profileForm');
if(!form)return;
const panel=$('publicProfile'),name=$('profileName'),preview=$('avatarPreview'),file=$('profileAvatar'),status=$('profileStatus');
const crop=$('avatarCrop'),canvas=$('cropCanvas'),ctx=canvas.getContext('2d');
const returning=location.search==='?return=meetups';
let owner=null,avatar=null,version=0,bitmap=null,selection=0;
function initial(){
 $('avatarInitial').textContent=name.value.trim().slice(0,1).toUpperCase()||'+';
}
function show(){
 $('removeAvatar').hidden=!avatar;
 $('avatarInitial').hidden=!!avatar;
 preview.hidden=!avatar;
 initial();
 if(avatar)preview.src=avatar;else preview.removeAttribute('src');
}
async function refresh(){
 const rev=++version,s=await api.current();
 if(rev!==version)return;
 panel.hidden=!s;$('avatarHint').hidden=!!s;
 if(!s){
  owner=null;avatar=null;name.value='';show();status.textContent='';
  ++selection;if(crop.open)crop.close();return;
 }
 if(owner===s.user.id)return;
 try{
  const data=await profiles([s.user.id]);
  if(rev!==version)return;
  owner=s.user.id;
  const p=data.get(owner);
  name.value=p?.username||'';avatar=p?.avatar||null;show();
  if(returning){
   $('backToMeet').hidden=false;
   status.textContent=p?tr('Профиль готов. Вернись к встречам.','Your profile is ready. Return to meetups.'):tr('Сохрани имя, чтобы открыть приглашения.','Save a username to open invitations.');
  }
 }catch(e){status.textContent=e.message}
}
name.addEventListener('input',initial);
$('avatarPick').onclick=$('chooseAvatar').onclick=()=>file.click();
function paint(){
 if(!bitmap)return;
 const side=Math.min(bitmap.width,bitmap.height)/Number($('cropZoom').value);
 const x=(bitmap.width-side)*Number($('cropX').value)/100;
 const y=(bitmap.height-side)*Number($('cropY').value)/100;
 $('cropX').disabled=bitmap.width===side;
 $('cropY').disabled=bitmap.height===side;
 ctx.fillStyle='#f3f6f2';ctx.fillRect(0,0,320,320);
 ctx.drawImage(bitmap,x,y,side,side,0,0,320,320);
}
crop.oninput=paint;
file.onchange=async()=>{
 const f=file.files[0];file.value='';if(!f)return;
 const seq=++selection;
 if(!f.type.startsWith('image/')||f.size>15000000){
  status.textContent=tr('Выбери фото до 15 МБ.','Choose a photo up to 15 MB.');return;
 }
 try{
  const image=await createImageBitmap(f);
  if(seq!==selection){image.close();return}
  bitmap=image;
  $('cropZoom').value=1;$('cropX').value=$('cropY').value=50;
  paint();crop.showModal();
 }catch{status.textContent=tr('Не удалось открыть фото. Попробуй JPG или PNG.','Cannot open this file. Try a JPG or PNG.')}
};
crop.onclose=()=>{bitmap?.close();bitmap=null;ctx.clearRect(0,0,320,320)};
$('cancelCrop').onclick=()=>crop.close();
function changed(){
 show();
 status.textContent=tr('Нажми «Сохранить профиль», чтобы применить изменения.','Save your profile to apply changes.');
}
$('applyCrop').onclick=()=>{
 const next=canvas.toDataURL('image/jpeg',.84);
 avatar=next.length<160000?next:canvas.toDataURL('image/jpeg',.65);
 crop.close();changed();
};
$('removeAvatar').onclick=()=>{++selection;avatar=null;changed()};
form.onsubmit=async e=>{
 e.preventDefault();
 const button=form.querySelector('button.primary');button.disabled=true;
 try{
  const s=await api.current();
  if(!s||s.user.id!==owner)throw Error(tr('Сначала войди.','Sign in first.'));
  await api.request('/rest/v1/cityroute_public_profiles?on_conflict=user_id',{method:'POST',auth:true,prefer:'resolution=merge-duplicates',body:{user_id:s.user.id,username:name.value.trim(),avatar}});
  cache.delete(s.user.id);owner=null;await refresh();
  status.textContent=tr('Профиль сохранён.','Profile saved.');
  if(returning)location.href='friends.html?resume';
 }catch(e){
  status.textContent=/duplicate|unique/i.test(e.message)?tr('Это имя уже занято.','This username is taken.'):
  /check constraint/i.test(e.message)?tr('Выбери имя длиной 2–32 символа. Подойдут буквы, цифры, пробел, точка, дефис или _.','Use 2–32 letters, numbers, spaces, dots, hyphens or underscores.'):e.message;
 }finally{button.disabled=false}
};
document.addEventListener('cityroute:auth',refresh);void refresh();
})();
