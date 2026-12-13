import {chromium} from 'playwright';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';

const root='release/crazygames',report=[];
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:960,height:900}});
  await page.route('http://media.test/**',async r=>{
    const name=new URL(r.request().url()).pathname.slice(1);
    if(!name)return r.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"><canvas style="max-width:960px;max-height:900px;display:block"></canvas></body>'});
    if(!/^Pocket-Putt-[a-z-]+\.(png|mp4)$/.test(name))return r.abort();
    return r.fulfill({contentType:name.endsWith('.mp4')?'video/mp4':'image/png',body:await readFile(root+'/'+name)});
  });
  await page.goto('http://media.test/');
  for(const [label,width,height] of [['landscape',1920,1080],['portrait',800,1200],['square',800,800]]){
    const name=`Pocket-Putt-cover-${label}.png`;
    const dimensions=await page.evaluate(async name=>{const img=new Image();img.src='/'+name;await img.decode();return [img.width,img.height];},name);
    assert.deepEqual(dimensions,[width,height]);report.push({name,result:'PASS',width,height});
  }
  for(const [label,width,height] of [['landscape',1920,1080],['portrait',1080,1620]]){
    const name=`Pocket-Putt-preview-${label}.mp4`;
    assert.ok((await stat(root+'/'+name)).size<50_000_000);
    const info=await page.evaluate(async name=>{
      window.preview=document.createElement('video');preview.muted=true;preview.preload='auto';
      preview.src='/'+name;
      await new Promise((resolve,reject)=>{preview.onloadeddata=resolve;preview.onerror=()=>reject(Error('Video cannot decode'));});
      return {width:preview.videoWidth,height:preview.videoHeight,duration:preview.duration};
    },name);
    assert.equal(info.width,width);assert.equal(info.height,height);assert.ok(info.duration>=15&&info.duration<=20);
    const hashes=[];
    for(const time of [0.1,2,8,14,17]){
      const frame=`qa/crazygames-video-${label}-${time}.png`;
      const decoded=spawnSync(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-ss',String(time),'-i',root+'/'+name,'-frames:v','1',frame],{encoding:'utf8'});
      assert.equal(decoded.status,0,decoded.error?.message||decoded.stderr);
      const data=await readFile(frame);
      const range=await page.evaluate(async base64=>{
        const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
        const c=document.querySelector('canvas');c.width=preview.videoWidth;c.height=preview.videoHeight;
        const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
        const data=ctx.getImageData(0,0,c.width,c.height).data;
        let min=255,max=0;for(let i=0;i<data.length;i+=64){min=Math.min(min,data[i]);max=Math.max(max,data[i]);}
        return max-min;
      },data.toString('base64'));
      assert.ok(range>80,'Frame is not blank');
      hashes.push(createHash('sha256').update(data).digest('hex'));
    }
    assert.equal(new Set(hashes).size,hashes.length,'Preview changes throughout the video');
    report.push({name,result:'PASS',...info,frameSamples:hashes.length});
  }
}finally{await browser.close();}
await writeFile('qa/crazygames-media-results.json',JSON.stringify(report,null,2));
console.log('PASS all 3 covers and both MP4 previews; dimensions, duration, size, decoding and nonblank changing frames');
