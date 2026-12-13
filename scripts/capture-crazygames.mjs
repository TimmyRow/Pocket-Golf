import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {createState,shoot,step} from '../src/physics.js';
import {levels} from '../src/levels.js';

const url=process.env.QA_URL||'http://127.0.0.1:5188/';
const out='release/crazygames';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const shots={};
function bestShot(room){
  const l=levels[room-1];let best={distance:Infinity};
  for(let angle=0;angle<Math.PI*2;angle+=Math.PI/180)for(let power=35;power<=190;power+=3){
    const s=createState(l),dx=Math.cos(angle)*power,dy=Math.sin(angle)*power;
    shoot(s,dx,dy);for(let i=0;i<1000&&s.moving;i++)step(s,l);
    if(s.fallen)continue;
    const distance=Math.hypot(s.x-l.goal[0],s.y-l.goal[1]);
    if(distance<best.distance)best={dx,dy,distance,won:s.won};
    if(s.won)return best;
  }
  return best;
}
for(const room of [7,19,29])shots[room]=bestShot(room);
async function setup(width,height){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  await page.addInitScript(()=>{
    window.gameTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){gameTools[t.name]=t;}}});
  });
  await page.goto(url);await page.locator('#primary:enabled').click();
  return page;
}
async function course(page,room){
  await page.evaluate(room=>gameTools.start_bankshot_room.execute({room}),room);
  await page.waitForTimeout(180);
}
async function resizeArt(page,width,height){
  await page.setViewportSize({width:width+1,height:height+1});
  await page.waitForTimeout(600);
  await page.setViewportSize({width,height});
  await page.waitForFunction(()=>{
    const c=document.querySelector('canvas'),r=c.parentElement.getBoundingClientRect();
    return Math.abs(c.width-r.width)<2&&Math.abs(c.height-r.height)<2;
  });
  await page.waitForTimeout(200);
}
async function drag(page,shot,release=true){
  const s=await page.evaluate(()=>gameTools.get_bankshot_room.execute({}));
  const b=await page.locator('canvas').boundingBox(),v=s.view;
  const x=b.x+v.x+s.puck.x*v.scale,y=b.y+v.y+s.puck.y*v.scale;
  await page.mouse.move(x,y);await page.mouse.down();
  for(let i=1;i<=24;i++){
    await page.mouse.move(x-shot.dx*v.scale*i/24,y-shot.dy*v.scale*i/24);
    await page.waitForTimeout(18);
  }
  if(release)await page.mouse.up();
}
const clean='header,.hud,footer,#gesture,.overlay{display:none!important}#app{display:block!important;width:100%;height:100dvh}#board{position:absolute;inset:0;width:100%;height:100%}*{cursor:none!important}';
try{
  for(const [label,width,height] of [['landscape',1920,1080],['portrait',800,1200],['square',800,800]]){
    const page=await setup(width,height);await course(page,29);
    const landscape=label==='landscape',square=label==='square';
    await page.addStyleTag({content:clean+`
      #board{inset:${landscape?'0 0 0 34%':square?'22% 0 0':'23% 0 0'};width:${landscape?'66%':'100%'};height:${landscape?'100%':square?'78%':'77%'}}
      #cover-title{position:absolute;z-index:2;left:${landscape?'5%':'0'};top:${landscape?'30%':'4%'};width:${landscape?'43%':'100%'};margin:0;color:#fffdf3;font-family:'Trebuchet MS','Segoe UI',sans-serif;font-weight:900;font-size:${landscape?142:square?91:104}px;line-height:.98;letter-spacing:0;text-align:${landscape?'left':'center'};text-shadow:0 6px 0 #365c52,0 12px 24px #365c5240;pointer-events:none}
      #cover-title span{display:${landscape?'block':'inline'}}
    `});
    await page.evaluate(()=>{const title=document.createElement('h1');title.id='cover-title';title.innerHTML='<span>Pocket</span> <span>Putt</span>';document.body.append(title);});
    await resizeArt(page,width,height);await drag(page,shots[29],false);
    await page.screenshot({path:`${out}/Pocket-Putt-cover-${label}.png`});
    await page.mouse.up();await page.close();
  }
  for(const [label,width,height] of [['landscape',1920,1080],['portrait',1080,1620]]){
    const page=await setup(width,height);await page.addStyleTag({content:clean});await course(page,7);
    await resizeArt(page,width,height);
    await page.evaluate(()=>{
      const stream=document.querySelector('canvas').captureStream(30),chunks=[];
      const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm;codecs=vp8';
      const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5_000_000});
      window.recordingReady=new Promise(resolve=>{
        recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
        recorder.onstop=async()=>{
          stream.getTracks().forEach(t=>t.stop());
          const blob=new Blob(chunks,{type:'video/webm'}),reader=new FileReader();
          reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob);
        };
      });
      recorder.start();setTimeout(()=>recorder.stop(),18000);
    });
    for(const room of [7,19,29]){
      await course(page,room);await drag(page,shots[room]);
      await page.waitForFunction(()=>!gameTools.get_bankshot_room.execute({}).moving);
      const actual=await page.evaluate(()=>gameTools.get_bankshot_room.execute({}));
      if(actual.shots!==1||actual.mode!=='win')throw Error('Preview shot failed on hole '+room);
      await page.waitForTimeout(500);
    }
    const data=await page.evaluate(()=>recordingReady);
    await writeFile(`${out}/Pocket-Putt-preview-${label}.webm`,Buffer.from(data,'base64'));
    await page.screenshot({path:`${out}/Pocket-Putt-gameplay-${label}.png`});
    await page.close();
    if(process.env.FFMPEG){
      const filter=`[0:v]scale=${width}:${height},fps=30,setsar=1,format=yuv420p[a];[1:v]fps=30,setsar=1,format=yuv420p[b];[a][b]concat=n=2:v=1:a=0[v]`;
      const result=spawnSync(process.env.FFMPEG,['-hide_banner','-loglevel','error','-y','-loop','1','-t','0.7','-i',`${out}/Pocket-Putt-cover-${label}.png`,'-i',`${out}/Pocket-Putt-preview-${label}.webm`,'-filter_complex',filter,'-map','[v]','-t','18','-an','-r','30','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',`${out}/Pocket-Putt-preview-${label}.mp4`],{stdio:'inherit'});
      if(result.status!==0)throw Error('MP4 encoding failed');
    }
  }
  await writeFile(`${out}/media-provenance.json`,JSON.stringify({source:url,capture:'Original game renderer; live mouse putts, normal game speed; covers composed with original renderer and title.',video:{seconds:18,fps:30,audio:false},shots},null,2));
}finally{await browser.close();}
console.log('CrazyGames covers and silent gameplay videos saved in '+out);
