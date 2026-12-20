'use strict';
function patchStory(html) {
  function one(a,b){if(!html.includes(a))throw Error("Game source mismatch: "+a.slice(0,65));html=html.replace(a,b);}
  function span(a,b,replacement){const i=html.indexOf(a),j=html.indexOf(b,i+a.length);if(i<0||j<0)throw Error("Game source mismatch: "+a);html=html.slice(0,i)+replacement+html.slice(j);}
  one("level=n;stage=0;card=false;encounter=false;", "level=n;stage=0;card=false;encounter=false;walking=false;face=1;travelDir='front';pull.count=0;pull.start=0;");
  one("function interact(){if(modalOpen)return;", "function interact(){if(modalOpen)return;if(level===1&&encounter){pullClick();return;}");
  span("if(level===1){encounter=true;openDialog(", "if(stage===0){card=true;", "if(level===1){encounter=true;walking=false;keys.clear();pull.count=0;pull.start=0;pullUI();return}");
  one("travelDir=Math.abs(dy)>Math.abs(dx)?(dy<0?'back':'front'):'side';if(len){if(Math.abs(dx)>1)face=dx>0?1:-1;", "if(len){travelDir=Math.abs(dx)>=Math.abs(dy)*.55?'side':dy<0?'back':'front';if(Math.abs(dx)>.01)face=dx>0?1:-1;");
  one("person(727,330,'boy',0,1,true);if(encounter)person(665,355,'girl',0,1);", "drawPullup(time);if(encounter)person(668,365,'girl',0,1);");
  one("if(sceneName==='gym'){drawPullup(time);", "if(sceneName==='gym'){drawPullup(time);");
  one("if(!encounter)marker(t.target[0],t.target[1],time,t.label);", "if(!encounter)marker(t.target[0],t.target[1],time,t.label);if(sceneName==='gym'&&encounter){rect(628,91,204,26,'#211d28dd');text('Подтягивания: '+pull.count+' / 3',730,109,15,'#ffdb94');}");
  const code=`
const pull={count:0,start:0};
function pullUI(){
 $('objective').textContent='Знакомство · '+pull.count+'/3';
 $('taskText').textContent=pull.count===3?'Получилось! Открой ваше первое воспоминание.':'Нажми «Подтянуться» три раза. Каждое нажатие — одно настоящее движение на турнике.';
 $('interact').textContent=pull.count===3?'Воспоминание ♡':'Подтянуться';
 $('interact').disabled=!!pull.start;
}
function pullClick(){
 if(pull.start)return;
 if(pull.count>=3){memory(1);return}
 pull.start=performance.now()/1000;pullUI();tone(440,.1);
}
function drawPullup(time){
 let progress=pull.start?Math.max(0,Math.min(1,(time-pull.start)/.95)):0;
 if(pull.start&&progress>=1){pull.start=0;pull.count++;pullUI();tone(659,.15)}
 const rise=pull.start?Math.sin(progress*Math.PI)*37:(!encounter?Math.sin(time*1.35)**2*23:0);
 const im=sports.boyfront,x=729,top=185-rise,h=147,w=49;
 ellipse(x,378,23,6,'#17152080');
 // Hands stay at the same place throughout the entire repetition.
 for(const d of [-1,1]){
  const hx=x+d*32,hy=152,shx=x+d*17,shy=top+35;
  const ex=x+d*(27+rise*.31),ey=(hy+shy)/2+rise*.18;
  line(shx,shy,ex,ey,'#24212a',11);line(ex,ey,hx,hy,'#d59b77',8);ellipse(hx,hy,5,6,'#e1ac87');
 }
 if(im.complete&&im.naturalWidth){
  // Keep the original head, torso and shoes; crop away the static arms.
  const sw=im.naturalWidth,sh=im.naturalHeight;
  ctx.drawImage(im,sw*.16,0,sw*.68,sh*.45,x-w*.34,top,w*.68,h*.45);
  ctx.drawImage(im,0,sh*.45,sw,sh*.55,x-w/2,top+h*.45,w,h*.55);
 }else{rect(x-15,top+23,30,44,'#1d1b25');ellipse(x,top+13,13,16,'#dba37e');}
 // Foreground bar: the hands visibly grip it, not the air.
 line(636,151,832,151,'#2c2831',11);line(642,149,825,149,'#b5a494',5);
 for(const d of [-1,1]){ellipse(x+d*32,151,5,6,'#e1ac87');line(x+d*32-3,153,x+d*32+3,153,'#a77256',1)}
}
function drawLegs(im,w,h,cut,step,sidePose){
 const sw=im.naturalWidth,sh=im.naturalHeight,sy=Math.floor(sh*cut),dy=-h+h*cut,lh=h*(1-cut);
 if(!step){ctx.drawImage(im,-w/2,-h,w,h);return}
 const swing=Math.sin(step);
 if(sidePose){
  for(const d of [-1,1]){
   ctx.save();ctx.translate(d*2,dy);ctx.rotate(d*swing*.20);ctx.translate(0,-Math.max(0,d*swing)*2.5);
   ctx.drawImage(im,0,sy,sw,sh-sy,-w/2,0,w,lh);ctx.restore();
  }
 }else{
  const mid=Math.floor(sw/2);
  for(const d of [-1,1]){
   const sx=d<0?0:mid,ww=d<0?mid:sw-mid,pivot=d*w*.19;
   ctx.save();ctx.translate(pivot,dy);ctx.rotate(d*swing*.19);
   ctx.translate(0,-Math.max(0,d*swing)*2.2);
   ctx.drawImage(im,sx,sy,ww,sh-sy,(d<0?-w/2:0)-pivot,0,w*ww/sw,lh);ctx.restore();
  }
 }
 ctx.drawImage(im,0,0,sw,Math.min(sh,sy+3),-w/2,-h,w,h*(sy+3)/sh);
}
function casualBoy(h,step){
 const head=sports.boyfront,top=sprites.boyfront,sw=Math.sin(step||0);
 // Rebuild missing pixels in the original everyday male sprite, preserving its GUESS top and brown belt.
 for(const d of [-1,1]){
  ctx.save();ctx.translate(d*h*.061,-h*.48);ctx.rotate(d*sw*.23);
  ctx.translate(0,-Math.max(0,d*sw)*h*.014);
  const a=h*.057,b=h*.074,l=h*.46;
  poly([[-a,0],[a,0],[a*.87,l*.58],[b,l],[-b,l],[-a*.88,l*.56]],d<0?'#34445e':'#42536e');
  line(-a*.65,3,-b*.7,l-2,'#64728a',1.2);
  line(a*.65,4,a*.54,l*.7,'#253349',1);
  ellipse(h*.009,l+2,b*1.16,h*.024,'#ded9ce');
  line(-b,l+4,b*1.24,l+4,'#a7a3a0',2);ctx.restore();
 }
 if(top.complete&&top.naturalWidth){
  const sy=Math.round(top.naturalHeight*.29);
  ctx.drawImage(top,0,sy,top.naturalWidth,top.naturalHeight-sy,-h*.183,-h*.76,h*.366,h*.30);
 }else{rect(-h*.145,-h*.76,h*.29,h*.29,'#c89e8d');rect(-h*.13,-h*.49,h*.26,h*.028,'#79503a')}
 if(head.complete&&head.naturalWidth){
  const sh=Math.round(head.naturalHeight*.20);
  ctx.drawImage(head,0,0,head.naturalWidth,sh,-h*.163,-h,h*.326,h*.252);
 }
}
function person(x,y,kind,step=0,side=1,hanging=false){
 if(kind==='dad')return oldPerson(x,y,kind,step,side,hanging);
 const sport=sceneName==='gym'||sceneName==='exit';
 const moving=!!step,dir=sport?'side':moving?travelDir:'front';
 const set=sport?sports:sprites,im=set[kind+dir]||set[kind+'front'];
 const h=(kind==='girl'?139:143)*(.86+(y-275)/1150);
 const w=im&&im.naturalWidth?im.naturalWidth/im.naturalHeight*h:h*.33;
 ellipse(x,y+1,(kind==='boy'&&!sport?h*.18:w*.52),6,'#17152080');
 ctx.save();ctx.translate(x,y+(moving?Math.sin(step*2)*1.25:0));
 if(kind==='boy'&&!sport){
  if(side>0)ctx.scale(-1,1);casualBoy(h,step);ctx.restore();return;
 }
 if(!im||!im.complete||!im.naturalWidth){ctx.restore();return oldPerson(x,y,kind,step,side,hanging)}
 // Sport girl art faces right; sport boy and casual girl side art face left.
 if(dir==='side'){
  const nativeRight=sport&&kind==='girl';
  if((side>0)!==nativeRight)ctx.scale(-1,1);
 }
 drawLegs(im,w,h,sport?(kind==='girl'?.53:.48):.56,step,!sport&&dir==='side');
 ctx.restore();
}
`;
  span("function person(x,y,kind,", "function marker(",code);
  one("function show(id){document.querySelectorAll", "function show(id){walking=false;document.querySelectorAll");
  one("function setStage(reset=true){const t=current();", "function setStage(reset=true){walking=false;const t=current();");
  one("$('interact').textContent=t.action;", "$('interact').textContent=t.action;$('interact').disabled=false;");
  return html;
}
