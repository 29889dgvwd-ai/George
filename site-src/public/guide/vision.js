// The reference builder and the photo picker use the same local feature extractor.
(()=>{
'use strict';
const cv=window.jsfeat;
function describe(img,size=320,angle=0){
 const scale=size/Math.max(img.width,img.height);
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const w=canvas.width=Math.max(1,Math.round(img.width*scale)),h=canvas.height=Math.max(1,Math.round(img.height*scale));
 if(Math.min(w,h)<50)return new Uint32Array();
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(img,0,0,w,h);
 const grey=new cv.matrix_t(w,h,cv.U8_t|cv.C1_t);
 cv.imgproc.grayscale(ctx.getImageData(0,0,w,h).data,w,h,grey);
 const corners=Array.from({length:Math.ceil(w*h/4)},()=>new cv.keypoint_t());
 cv.fast_corners.set_threshold(15);
 corners.length=cv.fast_corners.detect(grey,corners,20);
 corners.sort((a,b)=>b.score-a.score);
 const points=[],occupied=new Set();
 for(const pt of corners){
  const cell=(pt.y>>3)*100+(pt.x>>3);
  if(occupied.has(cell))continue;
  occupied.add(cell);pt.angle=angle;points.push(pt);
  if(points.length===200)break;
 }
 if(!points.length)return new Uint32Array();
 cv.imgproc.gaussian_blur(grey,grey,5,1.3);
 const desc=new cv.matrix_t(32,points.length,cv.U8_t|cv.C1_t);
 cv.orb.describe(grey,points,points.length,desc);
 // One coordinate pair and one 256-bit ORB descriptor per corner.
 const words=new Uint32Array(points.length*9);
 points.forEach(({x,y},i)=>{
  words[i*9]=(x<<16)|y;
  words.set(desc.buffer.i32.subarray(i*8,i*8+8),i*9+1);
 });
 return words;
}
function bits(v){
 v-=(v>>>1)&0x55555555;
 v=(v&0x33333333)+((v>>>2)&0x33333333);
 return (((v+(v>>>4))&0x0f0f0f0f)*0x01010101)>>>24;
}
function score(a,b){
 const pairs=new Map();
 for(let i=0;i<a.length;i+=9){
  let best=100,next=100,index=-1;
  for(let j=0;j<b.length;j+=9){
   let d=0;
   for(let k=1;k<=8&&d<next;k++)d+=bits(a[i+k]^b[j+k]);
   if(d<best){next=best;best=d;index=j}
   else if(d<next)next=d;
  }
  if(best>64||best>=next*.82||pairs.get(index)?.d<=best)continue;
  pairs.set(index,{x:a[i]>>>16,y:a[i]&65535,u:b[index]>>>16,v:b[index]&65535,d:best});
 }
 // Require multiple unique points that agree on a single scale, angle and position.
 const hits=[...pairs.values()];
 let strongest=0;
 if(hits.length<3)return 0;
 for(let i=0;i<Math.min(15,hits.length);i++)for(const p of hits){
  const o=hits[i],x=p.x-o.x,y=p.y-o.y,u=p.u-o.u,v=p.v-o.v,l=x*x+y*y;
  if(l<900||u*u+v*v<900)continue;
  const c=(x*u+y*v)/l,s=(x*v-y*u)/l;
  if(c<.45||c>2.2||Math.abs(s)>.56)continue;
  let count=0;
  for(const q of hits){
   const dx=q.x-o.x,dy=q.y-o.y;
   if((q.u-o.u-c*dx+s*dy)**2+(q.v-o.v-s*dx-c*dy)**2<64)count++;
  }
  strongest=Math.max(strongest,count);
 }
 return strongest;
}
async function match(image,refs,active){
 const scales=[320,240,430,560,182];
 const queries=scales.map(n=>describe(image,n));
 const hits=[];
 for(const [i,ref] of refs.entries()){
  if(!active())return null;
  if(i%3===0)await new Promise(resolve=>setTimeout(resolve,0));
  const data=new Uint32Array(Uint8Array.from(atob(ref.features),c=>c.charCodeAt(0)).buffer);
  const scores=queries.map(query=>score(query,data));
  const count=Math.max(...scores);
  if(count>=3)hits.push({id:ref.id,count,data,scale:scales[scores.indexOf(count)]});
 }
 hits.sort((a,b)=>b.count-a.count);
 // Recheck borderline candidates using tilted patches, keeping the geometric
 // consistency threshold and margin over competing views for the final match.
 if(hits.length&&hits[0].count<12){
  for(const hit of hits.slice(0,4)){
   if(!active())return null;
   await new Promise(resolve=>setTimeout(resolve,0));
   for(const angle of [-.23,.23]){
    const query=describe(image,hit.scale,angle);
    hit.count=Math.max(hit.count,score(query,hit.data));
   }
  }
  hits.sort((a,b)=>b.count-a.count);
 }
 return hits[0]?.count>=7&&(!hits[1]||hits[0].count>hits[1].count*1.35)?hits[0].id:null;
}
window.GuideVision={describe,match};
})();
