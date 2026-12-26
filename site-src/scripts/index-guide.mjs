// Rebuild manually after changing guide/catalog.json. Needs playwright-core and Chromium.
// Optionally pass a directory of cached Wikimedia thumbnails named <id>.jpg.
import {chromium} from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const dir=resolve(import.meta.dirname,'../public/guide');
const catalog=JSON.parse(await readFile(join(dir,'catalog.json'),'utf8'));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage(),result=[];
 for(const file of ['jsfeat.min.js','vision.js'])await page.addScriptTag({path:join(dir,file)});
 for(const {id,reference} of catalog){
  if(!reference)continue;
  let bytes;
  if(reference.startsWith('https://upload.wikimedia.org/')||reference.startsWith('https://thumb.wikimedia.org/')){
   if(process.argv[2])bytes=await readFile(join(process.argv[2],id+'.jpg'));
   else{
    const response=await fetch(reference);
    if(!response.ok)throw Error('Missing reference '+id);
    bytes=Buffer.from(await response.arrayBuffer());
   }
  }else bytes=await readFile(join(dir,'../place-images',reference));
  const features=await page.evaluate(async src=>{
   const image=new Image();image.src=src;await image.decode();
   const data=window.GuideVision.describe(image);
   return btoa(String.fromCharCode(...new Uint8Array(data.buffer)));
  },'data:image/'+(reference.endsWith('.webp')?'webp':'jpeg')+';base64,'+bytes.toString('base64'));
  if(!features)throw Error('No features for '+id);
  result.push({id,features});
 }
 await writeFile(join(dir,'index.json'),JSON.stringify(result)+'\n');
 console.log('Indexed',result.length,'reference views');
}finally{await browser.close()}
