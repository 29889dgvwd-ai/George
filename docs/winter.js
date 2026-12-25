// Device-local appearance settings. No animation runs until snow is enabled.
(()=>{
'use strict';
const controls=document.querySelector('header .header-actions');
if(!controls)return;
const bi=(ru,en)=>'<span class="ru">'+ru+'</span><span class="en">'+en+'</span>';
const key='cityroute-winter-v1';
const defaults={mode:'off',amount:45,speed:45,size:45,lights:false,still:false,accent:'sage'};
const presets={soft:[26,24,46],snow:[54,48,53],wind:[78,75,35]};
let state={...defaults};
try{
 const saved=JSON.parse(localStorage.getItem(key));
 if(saved){
  if(['off',...Object.keys(presets)].includes(saved.mode))state.mode=saved.mode;
  if(['sage','pine','ice'].includes(saved.accent))state.accent=saved.accent;
  for(const name of ['amount','speed','size'])if(Number.isFinite(saved[name]))state[name]=Math.max(1,Math.min(100,saved[name]));
  state.lights=saved.lights===true;state.still=saved.still===true;
 }
}catch{}
const snowIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="23" height="23" aria-hidden="true">'+[0,60,120].map(a=>'<path transform="rotate('+a+' 12 12)" d="M12 1.5v21M9 4l3 3 3-3M9 20l3-3 3 3"/>').join('')+'</svg>';
const launch=document.createElement('button');
launch.id='winterToggle';launch.type='button';launch.innerHTML=snowIcon;
launch.setAttribute('aria-label','Зимнее оформление / Winter settings');
launch.title='Зимнее оформление / Winter settings';
launch.setAttribute('aria-haspopup','dialog');controls.prepend(launch);
const panel=document.createElement('dialog');
panel.id='winterPanel';panel.setAttribute('aria-labelledby','winterTitle');
const modes=[['off','Без снега','Off'],['soft','Лёгкий','Light'],['snow','Снегопад','Snowfall'],['wind','Метель','Blizzard']];
const shades=[['sage','Шалфей','Sage'],['pine','Хвоя','Pine'],['ice','Иней','Frost']];
const choices=(name,list)=>'<div class="winter-options">'+list.map(([value,ru,en])=>'<button type="button" data-pref="'+name+'" data-option="'+value+'">'+bi(ru,en)+'</button>').join('')+'</div>';
panel.innerHTML='<div class="winter-title">'+snowIcon+'<h2 id="winterTitle">'+bi('Зимнее оформление','Winter settings')+'</h2><button class="winter-close" aria-label="Закрыть / Close">×</button></div>'+
 '<fieldset><legend>'+bi('Снег','Snow')+'</legend>'+choices('mode',modes)+'</fieldset>'+
 '<div class="snow-tuning">'+[['amount','Густота','Density'],['speed','Скорость','Speed'],['size','Размер','Size']].map(([name,ru,en])=>'<label>'+bi(ru,en)+'<input type="range" min="1" max="100" name="'+name+'"><output></output></label>').join('')+
 '<label>'+bi('Без движения','Still snow')+'<input type="checkbox" name="still"></label></div>'+
 '<label>'+bi('Гирлянда','Fairy lights')+'<input type="checkbox" name="lights"></label>'+
 '<fieldset><legend>'+bi('Цвет акцентов','Accent colour')+'</legend>'+choices('accent',shades)+'</fieldset>'+
 '<div class="winter-actions"><button class="secondary">'+bi('Сбросить','Reset')+'</button><button class="primary">'+bi('Готово','Done')+'</button></div>';
document.body.append(panel);
const canvas=document.createElement('canvas');
canvas.id='winterSky';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;
document.body.append(canvas);
const ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let width=0,height=0,flakes=[],frame=0,last=0;
function resize(){
 const ratio=Math.min(devicePixelRatio||1,2);
 width=window.innerWidth;height=window.innerHeight;
 canvas.width=width*ratio;canvas.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
 flakes=[];redraw();
}
function flake(x,y,r,alpha,dark){
 ctx.save();
 ctx.translate(x,y);
 ctx.globalAlpha=alpha;
 ctx.fillStyle=ctx.strokeStyle=dark?'#effaf8':'#82a99f';
 if(r>3.8){
  ctx.lineWidth=1.2;ctx.beginPath();
  for(let i=0;i<6;i++){
   ctx.moveTo(0,0);ctx.lineTo(0,-r);
   ctx.moveTo(-r*.31,-r*.78);ctx.lineTo(0,-r*.51);ctx.lineTo(r*.31,-r*.78);
   ctx.rotate(Math.PI/3);
  }
  ctx.stroke();
 }else{
  ctx.beginPath();ctx.arc(0,0,r*.68,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
function lights(){
 const count=Math.ceil(width/156),step=width/count;
 ctx.beginPath();ctx.moveTo(0,0);
 for(let i=0;i<count;i++)ctx.quadraticCurveTo(step*(i+.5),24,step*(i+1),0);
 ctx.lineWidth=1;ctx.strokeStyle='#54706485';ctx.stroke();
 for(let i=0;i<count*6;i++){
  const t=(i%6+.5)/6;
  ctx.fillStyle=['#d9aa5c','#8ab7a4','#d79075','#edc784'][i%4];
  ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=6;
  ctx.beginPath();ctx.ellipse(step*(i+.5)/6,48*t*(1-t)+2,2.4,3.8,0,0,2*Math.PI);ctx.fill();
 }
 ctx.shadowBlur=0;
}
function draw(time){
 frame=0;
 const dt=last?Math.min(.06,(time-last)/1000):0;
 if(dt>0&&dt<.032){frame=requestAnimationFrame(draw);return}
 last=time;
 ctx.clearRect(0,0,width,height);
 const dark=document.body.classList.contains('dark'),wind=state.mode==='wind';
 const moving=!state.still&&!(reduced.matches&&!state.motionOptIn);
 if(state.mode!=='off'){
  const count=Math.round(Math.min(width*height/320000,2.2)*(12+state.amount*1.65));
  while(flakes.length<count)flakes.push({x:Math.random()*width,y:Math.random()*height,z:Math.random(),phase:Math.random()*6});
  for(let i=0;i<count;i++){
   const f=flakes[i];
   if(moving){
    const step=dt*(18+state.speed*1.18)*(.42+f.z);
    f.y+=step;f.x+=step*((wind ? .85 : .06)+.24*Math.sin(time*.00085+f.phase));
    if(f.y>height+10){f.y=-10;f.x=Math.random()*width}
    if(f.x>width+10)f.x=-10;
    if(f.x<-10)f.x=width+10;
   }
   flake(f.x,f.y,(1.2+f.z*f.z*5)*(.35+state.size*.016),.23+f.z*.38,dark);
  }
  if(moving)frame=requestAnimationFrame(draw);
 }
 if(state.lights)lights();
}
function redraw(){
 cancelAnimationFrame(frame);frame=0;last=0;
 canvas.hidden=state.mode==='off'&&!state.lights;
 if(!canvas.hidden&&!document.hidden)draw(performance.now());
}
function apply(){
 document.body.dataset.accent=state.accent;
 launch.classList.toggle('winter-on',state.mode!=='off'||state.lights);
 for(const item of panel.querySelectorAll('[data-pref]'))item.setAttribute('aria-pressed',String(item.dataset.option===state[item.dataset.pref]));
 panel.querySelector('.snow-tuning').hidden=state.mode==='off';
 for(const input of panel.querySelectorAll('input')){
  if(input.type==='range'){
   input.value=state[input.name];input.nextElementSibling.value=input.value;
   input.disabled=input.name==='speed'&&(state.still||(reduced.matches&&!state.motionOptIn));
  }else input.checked=state[input.name]||(input.name==='still'&&reduced.matches&&!state.motionOptIn);
 }
 try{localStorage.setItem(key,JSON.stringify(state))}catch{}
 redraw();
}
for(const option of panel.querySelectorAll('[data-pref]'))option.onclick=()=>{
 const {pref,option:value}=option.dataset;
 state[pref]=value;
 if(pref==='mode'&&presets[value])[state.amount,state.speed,state.size]=presets[value];
 apply();
};
panel.oninput=e=>{
 const input=e.target;
 state[input.name]=input.type==='range'?Number(input.value):input.checked;
 if(input.name==='still')state.motionOptIn=!input.checked;
 apply();
};
launch.onclick=()=>panel.showModal();
panel.querySelector('.winter-close').onclick=panel.querySelector('.primary').onclick=()=>panel.close();
panel.querySelector('.secondary').onclick=()=>{state={...defaults};apply()};
panel.onclick=e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()}};
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',redraw);
reduced.addEventListener('change',()=>{state.motionOptIn=false;apply()});
new MutationObserver(redraw).observe(document.body,{attributes:true,attributeFilter:['class']});
resize();apply();
})();
