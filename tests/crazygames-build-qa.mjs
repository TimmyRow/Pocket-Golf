import {chromium,webkit,firefox} from 'playwright';
import {createServer} from 'node:http';
import {readFile,readdir,mkdir,writeFile,stat,mkdtemp} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {courseView} from '../src/render.js';
import {levels} from '../src/levels.js';

const root=resolve('crazygames-dist'),report=[];
await mkdir('qa',{recursive:true});
async function check(name,fn){
  if(process.env.QA_FILTER&&!name.includes(process.env.QA_FILTER))return;
  try{await fn();report.push({name,result:'PASS'});console.log('PASS',name);}
  catch(e){report.push({name,result:'FAIL',error:e.stack});console.error('FAIL',name,e.message);}
}
await check('Basic Launch package: relative assets, no SDK, ads, hooks or source maps',async()=>{
  const html=await readFile(resolve(root,'index.html'),'utf8');
  assert.ok(!/<script[^>]*src="https?:/i.test(html));
  assert.match(html,/src="\.\/assets\//);
  let bytes=(await stat(resolve(root,'index.html'))).size;
  const assets=await readdir(resolve(root,'assets'));
  for(const file of assets){
    assert.ok(!file.endsWith('.map'));
    bytes+=(await stat(resolve(root,'assets',file))).size;
    if(file.endsWith('.js')){
      const code=await readFile(resolve(root,'assets',file),'utf8');
      for(const forbidden of ['PokiSDK','poki-sdk.js','get_bankshot_room','start_bankshot_room','commercialBreak'])assert.ok(!code.includes(forbidden),forbidden+' must not ship');
    }
  }
  assert.ok(bytes<20_000_000,'Mobile download limit');
  assert.ok(assets.length+2<1500);
  assert.match(await readFile(resolve(root,'THIRD-PARTY-NOTICES.txt'),'utf8'),/Phaser/);
});
const server=createServer(async(req,res)=>{
  try{
    let path=decodeURIComponent(new URL(req.url,'http://local').pathname);
    if(path==='/frame.html'){
      res.setHeader('content-type','text/html');
      return res.end('<body style="margin:0;height:3000px"><div style="height:100px"></div><iframe title="Golf" src="/nested/?poki" style="border:0;width:821px;height:462px"></iframe></body>');
    }
    path=path.replace(/^\/nested\//,'/');
    const file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
    res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[extname(file)]||'application/octet-stream');
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
async function setup(engine,width,height,options={}){
  const browser=await engine.launch({headless:true,...(options.channel?{channel:options.channel}:{})});
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:!!options.touch,reducedMotion:options.reduced?'reduce':'no-preference'});
  await context.addInitScript(({blocked,seed})=>{
    window.testTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){testTools[t.name]=t;}}});
    window.audioContexts=[];const Native=window.AudioContext;
    if(Native)window.AudioContext=class extends Native{constructor(...a){super(...a);audioContexts.push(this);}};
    if(seed)try{localStorage.setItem('pocket-putt-golf-v1',seed);}catch{}
    if(blocked){Storage.prototype.getItem=()=>{throw Error('blocked');};Storage.prototype.setItem=()=>{throw Error('blocked');};}
  },options);
  const page=await context.newPage();page.errors=[];page.external=[];
  page.on('pageerror',e=>page.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith(origin))page.external.push(r.url());});
  await page.goto(origin+(options.frame?'/frame.html':'/nested/?poki'));
  return {browser,context,page};
}
async function ball(page,level=levels[0]){
  await page.waitForFunction(()=>{
    const c=document.querySelector('canvas'),b=c.parentElement.getBoundingClientRect(),r=c.getBoundingClientRect();
    return Math.abs(r.width-b.width)<2&&Math.abs(r.height-b.height)<2&&Math.abs(c.width-b.width)<2&&Math.abs(c.height-b.height)<2;
  },null,{timeout:2000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const b=await page.locator('canvas').boundingBox();
  const v=courseView(level,Math.floor(b.width),Math.floor(b.height));
  return {x:b.x+v.x+level.start[0]*v.scale,y:b.y+v.y+level.start[1]*v.scale,scale:v.scale};
}
async function putt(page,touch=false){
  const {x,y,scale}=await ball(page),decay=Math.exp(-1.55/120),pull=(288*(1-decay)*120/decay+13)/4.4,ey=y+pull*scale;
  if(touch){
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:ey}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
  }else{
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,ey,{steps:8});await page.mouse.up();
  }
}
async function fits(page){
  assert.ok(await page.evaluate(()=>{
    const c=document.querySelector('canvas').getBoundingClientRect();
    return c.width>100&&c.height>100&&c.right<=innerWidth+1&&c.bottom<=innerHeight+1&&document.body.scrollWidth<=innerWidth+1;
  }),'Canvas must fit without page scrolling');
}
try{
  await check('Basic Launch package: sand stops shots and water warns before resetting',async()=>{
    const {browser,page}=await setup(chromium,320,568);
    try{
      await page.locator('#course-menu:enabled').click();
      for(const [room,kind,warning,result] of [[14,'sand','Sand stops','In sand'],[10,'hazards','Avoid water','Water! Ball reset']]){
        const l=levels[room-1],target=l[kind][0];
        await page.locator('[data-course="'+l.themeIndex+'"]').click();
        await page.locator('[data-room="'+(room-1)+'"]').click();
        const notice=page.locator('#hazard');
        await page.getByText(warning).waitFor();
        const box=await notice.boundingBox();
        assert.ok(box.x>=0&&box.x+box.width<=320);
        const {x,y,scale}=await ball(page,l);
        await page.mouse.move(x,y);await page.mouse.down();
        await page.mouse.move(x-(target.x-l.start[0])*.6*scale,y-(target.y-l.start[1])*.6*scale,{steps:6});
        await page.mouse.up();
        await page.getByText(result,{exact:true}).waitFor();
        assert.equal(await notice.isVisible(),false);
        assert.equal(await page.locator('#shots').innerText(),'1');
        await page.locator('#rooms').click();
      }
      assert.deepEqual(page.errors,[]);assert.deepEqual(page.external,[]);
    }finally{await browser.close();}
  });
  const sizes=[[907,510],[1216,684],[1077,606],[821,462],[1366,768],[1920,1080],[1536,864],[1280,720],[800,450],[1080,607]];
  for(const [w,h] of sizes)await check('CrazyGames required viewport '+w+'x'+h,async()=>{
    const {browser,page}=await setup(chromium,w,h,{touch:w===800});
    try{
      await page.locator('#primary:enabled').click();await page.waitForTimeout(120);await fits(page);
      assert.deepEqual(await page.evaluate(()=>Object.keys(testTools)),[]);
      await page.screenshot({path:`qa/crazygames-${w}x${h}.png`});
      await putt(page,w===800);await page.locator('#next').waitFor();
      assert.equal(await page.locator('#shots').innerText(),'1');
      await page.locator('#next').click();assert.equal(await page.locator('#roomNo').innerText(),'02');
      assert.deepEqual(page.errors,[]);assert.deepEqual(page.external,[]);
    }finally{await browser.close();}
  });
  for(const [label,engine,w,h,options] of [
    ['Safari phone',webkit,375,667,{touch:true}],['Safari iPad',webkit,1024,768,{touch:true}],
    ['Firefox desktop',firefox,1440,900,{}],
    ...(process.platform==='win32'?[['Edge desktop',chromium,1366,768,{channel:'msedge'}]]:[])
  ])await check(label+' compiled gameplay and rotation',async()=>{
    const {browser,page}=await setup(engine,w,h,options);
    try{
      await page.locator('#primary:enabled').click();await page.waitForTimeout(150);
      await putt(page);
      try{await page.locator('#next').waitFor();}catch(error){
        await page.screenshot({path:'qa/crazygames-'+label.replaceAll(' ','-')+'-failure.png'});
        throw new Error(error.message+'\nVisible game: '+await page.locator('body').innerText());
      }
      await page.setViewportSize({width:h,height:w});await page.waitForTimeout(200);await fits(page);
      await page.locator('#next').click();await page.locator('#pause').click();await page.locator('#resume').click();
      assert.deepEqual(page.errors,[]);assert.deepEqual(page.external,[]);
    }finally{await browser.close();}
  });
  await check('Touch cancel and rotation do not fire a putt; next touch still works',async()=>{
    const {browser,page,context}=await setup(chromium,390,844,{touch:true});
    try{
      await page.locator('#primary:enabled').tap();await page.waitForTimeout(150);
      const {x,y}=await ball(page),cdp=await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+45}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
      assert.equal(await page.locator('#shots').innerText(),'0');
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+45}]});
      await page.setViewportSize({width:844,height:390});await page.waitForTimeout(180);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
      assert.equal(await page.locator('#shots').innerText(),'0');
      await putt(page,true);await page.locator('#next').waitFor();assert.deepEqual(page.errors,[]);
    }finally{await browser.close();}
  });
  await check('Continue, new personal best, replay, sound and reset',async()=>{
    const {browser,page}=await setup(chromium,390,844,{seed:'{"0":3}'});
    try{
      await page.locator('#primary:enabled').waitFor();assert.match(await page.locator('#primary').innerText(),/Continue: hole 2/);
      await page.locator('#primary').click();assert.equal(await page.locator('#roomNo').innerText(),'02');
      await page.locator('#rooms').click();await page.locator('[data-room="0"]').click();await page.locator('#sound').click();
      await putt(page);await page.locator('#next').waitFor();
      assert.match(await page.locator('.record-result').innerText(),/New best! 2 fewer strokes/);
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-putt-golf-v1'))[0]),1);
      assert.equal(await page.evaluate(()=>audioContexts[0].state),'running','Victory sound must not be suspended immediately');
      await page.screenshot({path:'qa/crazygames-new-best.png'});
      await page.locator('#again').click();await putt(page);await page.locator('#next').waitFor();
      assert.equal(await page.locator('.record-result').count(),0,'Tied best is not a new record');
      await page.locator('#again').click();await page.locator('#pause').click();
      assert.equal(await page.evaluate(()=>audioContexts[0].state),'suspended');
      await page.locator('#resume').click();await page.waitForFunction(()=>audioContexts[0].state==='running');
      await page.locator('#retry').click();assert.equal(await page.locator('#shots').innerText(),'0');assert.deepEqual(page.errors,[]);
    }finally{await browser.close();}
  });
  for(const options of [{blocked:true},{seed:'{oops',reduced:true}])await check(options.blocked?'Blocked storage remains playable':'Corrupt storage and reduced motion remain playable',async()=>{
    const {browser,page}=await setup(chromium,360,640,options);
    try{await page.locator('#primary:enabled').click();await putt(page);await page.locator('#next').waitFor();assert.deepEqual(page.errors,[]);}
    finally{await browser.close();}
  });
  await check('Iframe input stays inside the game',async()=>{
    const {browser,page}=await setup(chromium,1000,800,{frame:true});
    try{
      const f=page.frameLocator('iframe');await f.locator('#primary:enabled').click();
      const initialScroll=await page.evaluate(()=>scrollY);
      const b=await f.locator('canvas').boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
      await page.mouse.wheel(0,600);await page.keyboard.press('ArrowDown');await page.keyboard.press('Space');
      await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>scrollY),initialScroll);assert.deepEqual(page.external,[]);
    }finally{await browser.close();}
  });
  await check('Compiled save survives browser restart and stays separate from another player profile',async()=>{
    const dir=await mkdtemp(resolve('qa/crazygames-profile-'));
    let ctx=await chromium.launchPersistentContext(dir,{headless:true,viewport:{width:390,height:844}});
    try{
      let p=ctx.pages()[0];await p.goto(origin);await p.locator('#primary:enabled').click();await putt(p);await p.locator('#next').waitFor();
      await ctx.close();ctx=await chromium.launchPersistentContext(dir,{headless:true,viewport:{width:390,height:844}});
      p=ctx.pages()[0];await p.goto(origin);await p.locator('#primary:enabled').waitFor();
      assert.match(await p.locator('#primary').innerText(),/Continue: hole 2/);
      assert.match(await p.locator('#progress').innerText(),/^1 \/ 36/);
    }finally{await ctx.close();}
    const {browser,page}=await setup(chromium,390,844);
    try{await page.locator('#primary:enabled').waitFor();assert.match(await page.locator('#progress').innerText(),/^0 \/ 36/);}
    finally{await browser.close();}
  });
  await check('Two players have independent turns and do not overwrite solo saves',async()=>{
    const {browser,page}=await setup(chromium,390,844);
    try{
      await page.locator('#duo:enabled').click();await page.locator('#primary').click();await putt(page);await page.locator('#handoff').click();
      assert.equal(await page.locator('#best').innerText(),'2');assert.equal(await page.locator('#shots').innerText(),'0');
      await putt(page);await page.locator('#next').waitFor();assert.match(await page.locator('.card h2').innerText(),/A tie/);
      assert.equal(await page.evaluate(()=>localStorage.getItem('pocket-putt-golf-v1')),null);assert.deepEqual(page.errors,[]);
    }finally{await browser.close();}
  });
}finally{await new Promise(done=>server.close(done));}
await writeFile(process.env.QA_FILTER?'qa/crazygames-targeted-results.json':'qa/crazygames-results.json',JSON.stringify(report,null,2));
if(report.some(r=>r.result==='FAIL'))process.exitCode=1;
