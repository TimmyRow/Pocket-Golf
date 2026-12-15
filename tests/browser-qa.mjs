import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {dailyChallenge} from '../src/daily.js';
await fs.mkdir('qa',{recursive:true});
const report=[];
async function check(name,fn){if(process.env.QA_FILTER&&!name.includes(process.env.QA_FILTER))return;try{await fn();report.push({name,result:'PASS'});console.log('PASS',name);}catch(e){report.push({name,result:'FAIL',error:e.stack});console.log('FAIL',name,e.message);}}
async function setup(engine=chromium,viewport={width:390,height:844},options={}){const browser=await engine.launch({headless:true});const context=await browser.newContext({viewport,hasTouch:true,isMobile:engine!==webkit||viewport.width<1000,deviceScaleFactor:1});await context.addInitScript(()=>{window.testTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(tool){window.testTools[tool.name]=tool;}}});window.audioContexts=[];const Native=window.AudioContext;if(Native)window.AudioContext=class extends Native{constructor(...args){super(...args);window.audioContexts.push(this);}};});const page=await context.newPage();page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));if(options.poki){await page.route('**/poki-sdk.js',route=>options.block?route.abort():route.fulfill({contentType:'application/javascript',body:`window.adEvents=[];window.holdAd=false;window.PokiSDK={init(){adEvents.push('init');return ${options.initFail?'Promise.reject(new Error("blocked"))':'Promise.resolve()'}},gameLoadingFinished(){adEvents.push('loaded')},gameplayStart(){adEvents.push('start')},gameplayStop(){adEvents.push('stop')},commercialBreak(cb){adEvents.push('ad');if(cb)cb();if(!window.holdAd)return Promise.resolve();return new Promise((resolve,reject)=>{window.finishAd=resolve;window.failAd=()=>reject(new Error('ad failed'));});}};`}));}await page.goto('http://127.0.0.1:5188/'+(options.poki?'?poki':''));await page.locator('#primary:enabled').waitFor();await page.locator('canvas').waitFor();return {browser,context,page};}
const read=p=>p.evaluate(()=>testTools.get_bankshot_room.execute({}));
async function flick(page,dx,dy,touch=false,engine=chromium){
 const state=await read(page),box=await page.locator('canvas').boundingBox();
 const v=state.view,x=box.x+(v.x+state.puck.x*v.scale)/v.width*box.width,y=box.y+(v.y+state.puck.y*v.scale)/v.height*box.height;
 const ex=x-dx*v.scale/v.width*box.width,ey=y-dy*v.scale/v.height*box.height;
 if(touch&&engine===chromium){
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ex,y:ey}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
 }else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(ex,ey,{steps:5});await page.mouse.up();}
}
async function sinkFirst(page,touch=false,engine=chromium,goal=[264,181]){
 const s=await read(page),dx=goal[0]-s.puck.x,dy=goal[1]-s.puck.y,d=Math.hypot(dx,dy),drag=Math.exp(-1.55/120);
 const power=(d*(1-drag)*120/drag+13)/4.4;
 await flick(page,dx/d*power,dy/d*power,touch,engine);
}

await check('daily challenge: restart, touch, best, reload, rollover and separate campaign',async()=>{
  const {browser,page}=await setup();
  try{
    const date=new Date(2026,11,21,12),today=dailyChallenge(date);
    assert.equal(today.index,0);
    await page.clock.setFixedTime(date);
    await page.reload();
    await page.locator('#daily:enabled').tap();
    await page.locator('#retry').tap();
    assert.equal(await page.locator('#dailyLabel').isVisible(),true);
    assert.equal(await page.locator('#progress').innerText(),'Dec 21');
    assert.equal((await read(page)).puck.x,today.level.start[0]);
    await sinkFirst(page,true,chromium,today.level.goal);
    await page.locator('#again').waitFor({timeout:5000});
    assert.match(await page.locator('.eyebrow').innerText(),/DAILY COMPLETE/);
    await page.locator('#again').tap();
    assert.equal(await page.locator('#progress').innerText(),'Dec 21 · Done');
    assert.equal(await page.locator('#best').innerText(),'1');
    await flick(page,10,0,true);
    await page.waitForFunction(()=>!testTools.get_bankshot_room.execute({}).moving);
    await page.clock.setFixedTime(new Date(2026,11,22,12));
    await sinkFirst(page,true,chromium,today.level.goal);
    await page.locator('#next').waitFor({timeout:5000});
    assert.match(await page.locator('.result-summary').innerText(),/2 strokes.*Best 1/);
    await page.locator('#next').tap();
    assert.match(await page.locator('#daily').innerText(),/Dec 22/);
    assert.match(await page.locator('#progress').innerText(),/^0 \/ 36/);
    await page.clock.setFixedTime(date);
    await page.reload();
    await page.locator('#daily:enabled').waitFor();
    assert.match(await page.locator('#daily').innerText(),/Best 1/);
    await page.locator('#primary').tap();
    assert.equal((await read(page)).puck.x,264);
    assert.equal(await page.locator('#best').innerText(),'—');
    assert.deepEqual(page.errors,[]);
  }finally{await browser.close();}
});

for(const [name,engine,viewport] of [['desktop-chromium',chromium,{width:1440,height:900}],['phone-chromium',chromium,{width:390,height:844}],['small-phone-webkit',webkit,{width:375,height:667}],['phone-landscape',chromium,{width:844,height:390}],['ipad-portrait-webkit',webkit,{width:768,height:1024}],['ipad-landscape-webkit',webkit,{width:1024,height:768}]])await check(name+' layout, touch shot, pause and screenshot',async()=>{const {browser,page}=await setup(engine,viewport);try{await page.screenshot({path:`qa/${name}-menu.png`});const layout=await page.evaluate(()=>{const b=document.querySelector('#board').getBoundingClientRect(),c=document.querySelector('.card').getBoundingClientRect(),f=document.querySelector('footer').getBoundingClientRect();return {right:b.right,bottom:Math.max(b.bottom,f.bottom),cardBottom:c.bottom,boardBottom:b.bottom,w:innerWidth,h:innerHeight};});assert.ok(layout.right<=layout.w+1,JSON.stringify(layout));assert.ok(layout.bottom<=layout.h+1,JSON.stringify(layout));assert.ok(layout.cardBottom<=layout.boardBottom+2,'Menu exceeds table: '+JSON.stringify(layout));await page.locator('#primary').tap();await sinkFirst(page,true,engine);await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).shots===1);await page.locator('#pause').tap();let a=await read(page);assert.equal(a.mode,'pause');await page.waitForTimeout(180);assert.deepEqual((await read(page)).puck,a.puck);await page.locator('#resume').tap();await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='win');assert.equal(await page.locator('#sparks').count(),0);await page.screenshot({path:`qa/${name}-win.png`});await page.locator('#next').tap();await page.screenshot({path:`qa/${name}-table.png`});assert.equal((await read(page)).room,2);assert.deepEqual(page.errors,[]);}finally{await browser.close();}});
await check('progress survives reload, best score retained, all 36 records and corrupt/blocked storage',async()=>{const {browser,page}=await setup();try{await page.locator('#primary').click();await sinkFirst(page);await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='win');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-putt-golf-v1'))[0]),1);await page.reload();await page.locator('#primary:enabled').waitFor();assert.match(await page.locator('#progress').innerText(),/^1 \/ 36/);await page.locator('#rooms').click();assert.match(await page.locator('[data-room="0"]').getAttribute('aria-label'),/best 1 strokes/);await page.locator('[data-room="0"]').click();await flick(page,10,0);await page.waitForFunction(()=>!testTools.get_bankshot_room.execute({}).moving);const s=await read(page);await sinkFirst(page);await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='win');assert.equal((await read(page)).shots,2);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-putt-golf-v1'))[0]),1);await page.evaluate(()=>localStorage.setItem('pocket-putt-golf-v1',JSON.stringify(Object.fromEntries(Array.from({length:36},(_,i)=>[i,i+1])))));await page.reload();await page.locator('#primary:enabled').waitFor();assert.match(await page.locator('#progress').innerText(),/^36 \/ 36/);for(const bad of ['{oops','[]','{"0":-2,"1":"bad","2":2,"99":1}']){await page.evaluate(b=>localStorage.setItem('pocket-putt-golf-v1',b),bad);await page.reload();await page.locator('#primary:enabled').waitFor();assert.match(await page.locator('#progress').innerText(),bad.includes('99')?/^1 \/ 36/:/^0 \/ 36/);}await page.addInitScript(()=>{Storage.prototype.getItem=()=>{throw new Error('storage blocked')};Storage.prototype.setItem=()=>{throw new Error('storage blocked')};});await page.reload();await page.locator('#primary:enabled').waitFor();await page.locator('#primary').click();await sinkFirst(page);await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='win');assert.deepEqual(page.errors,[]);}finally{await browser.close();}});
await check('Poki ad freezes simulation, audio and inputs; resume, rejection and background interruption',async()=>{const {browser,page}=await setup(chromium,{width:800,height:900},{poki:true});try{assert.deepEqual(await page.evaluate(()=>adEvents),['init','loaded']);await page.locator('#primary').click();await page.locator('#sound').click();await flick(page,80,-60);await page.locator('#pause').click();const stopped=await read(page);await page.evaluate(()=>holdAd=true);await page.locator('#resume').click();await page.waitForFunction(()=>window.finishAd);const before=await read(page);assert.equal(before.adPending,true);assert.equal(await page.evaluate(()=>audioContexts[0].state),'suspended');await page.keyboard.press('Escape');await page.keyboard.press('r');await page.locator('#sound').dispatchEvent('click');await flick(page,100,-100);await page.waitForTimeout(250);assert.deepEqual((await read(page)).puck,before.puck);assert.equal((await read(page)).shots,stopped.shots);assert.equal((await read(page)).adPending,true);assert.deepEqual(await page.evaluate(()=>adEvents),['init','loaded','start','stop','ad']);await page.evaluate(()=>finishAd());await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='play');await page.waitForFunction(()=>audioContexts[0].state==='running');await page.locator('#pause').click();await page.locator('#resume').click();await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).adPending);await page.evaluate(()=>failAd());await page.waitForFunction(()=>!testTools.get_bankshot_room.execute({}).adPending);assert.equal((await read(page)).mode,'play');await page.locator('#pause').click();await page.locator('#resume').click();await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).adPending);await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));finishAd();});await page.waitForFunction(()=>!testTools.get_bankshot_room.execute({}).adPending);assert.equal((await read(page)).mode,'pause');assert.equal(await page.evaluate(()=>audioContexts[0].state),'suspended');await page.evaluate(()=>holdAd=false);await page.locator('#resume').click();await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='play');const events=await page.evaluate(()=>adEvents.filter(e=>e==='start'||e==='stop'));for(let i=1;i<events.length;i++)assert.notEqual(events[i],events[i-1]);assert.deepEqual(page.errors,[]);}finally{await browser.close();}});
for(const options of [{poki:true,block:true},{poki:true,initFail:true}])await check(options.block?'SDK script blocked stays playable':'SDK initialization failure stays playable',async()=>{const {browser,page}=await setup(chromium,{width:390,height:844},options);try{await page.locator('#primary').click();await flick(page,50,-50);assert.equal((await read(page)).shots,1);await page.locator('#pause').click();await page.locator('#resume').click();await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='play');assert.deepEqual(page.errors,[]);}finally{await browser.close();}});
await check('saved progress survives closing and reopening the browser',async()=>{const dir=await fs.mkdtemp('qa/profile-');let context=await chromium.launchPersistentContext(dir,{headless:true,viewport:{width:390,height:844}});await context.addInitScript(()=>{window.testTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){testTools[t.name]=t;}}});});let page=context.pages()[0];await page.goto('http://127.0.0.1:5188/');await page.locator('#primary:enabled').click();await sinkFirst(page);await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='win');await context.close();context=await chromium.launchPersistentContext(dir,{headless:true,viewport:{width:390,height:844}});try{page=context.pages()[0];await page.goto('http://127.0.0.1:5188/');await page.locator('#primary:enabled').waitFor();assert.match(await page.locator('#progress').innerText(),/^1 \/ 36/);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-putt-golf-v1'))[0]),1);}finally{await context.close();}});
await check('rotation preserves room state and touch remains playable',async()=>{const {browser,page}=await setup();try{await page.locator('#primary').tap();await flick(page,30,0,true);await page.waitForFunction(()=>!testTools.get_bankshot_room.execute({}).moving);const before=await read(page);await page.setViewportSize({width:844,height:390});await page.waitForTimeout(200);assert.deepEqual((await read(page)).puck,before.puck);assert.equal((await read(page)).shots,1);await flick(page,30,0,true);assert.equal((await read(page)).shots,2);await page.setViewportSize({width:390,height:844});await page.screenshot({path:'qa/rotated-phone.png'});assert.deepEqual(page.errors,[]);}finally{await browser.close();}});
await check('completed-room menu and next-room ad transition',async()=>{const {browser,page}=await setup(chromium,{width:390,height:844},{poki:true});try{await page.locator('#primary').click();await sinkFirst(page);await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='win');await page.locator('#rooms').click();await page.locator('#back').click();assert.equal((await read(page)).mode,'win');await page.evaluate(()=>holdAd=true);await page.locator('#next').click();await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).adPending);assert.equal((await read(page)).room,1);await page.keyboard.press('r');await page.locator('#rooms').dispatchEvent('click');assert.equal((await read(page)).mode,'win');await page.evaluate(()=>finishAd());await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).room===2);assert.equal((await read(page)).shots,0);assert.equal((await read(page)).mode,'play');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-putt-golf-v1'))[0]),1);assert.deepEqual(await page.evaluate(()=>adEvents),['init','loaded','start','stop','ad','start']);assert.deepEqual(page.errors,[]);}finally{await browser.close();}});

await check('two-player handoff, independent strokes and hole winner',async()=>{
 const {browser,page}=await setup();try{
  await page.locator('#duo').click();await page.locator('#primary').click();
  await sinkFirst(page);await page.locator('#handoff').waitFor();
  assert.equal((await read(page)).firstScore,1);assert.equal((await read(page)).mode,'handoff');
  await page.locator('#handoff').click();assert.equal((await read(page)).player,2);assert.equal((await read(page)).shots,0);
  await flick(page,10,0);await page.waitForFunction(()=>!testTools.get_bankshot_room.execute({}).moving);
  await sinkFirst(page);await page.waitForFunction(()=>testTools.get_bankshot_room.execute({}).mode==='win');
  assert.match(await page.locator('.card h2').innerText(),/Player 1 wins/);
  assert.deepEqual((await read(page)).matchScores['0'],[1,2]);
  assert.equal(await page.evaluate(()=>localStorage.getItem('pocket-putt-golf-v1')),null);
  await page.locator('#next').click();assert.equal((await read(page)).player,1);assert.equal((await read(page)).shots,0);
  assert.match(await page.locator('#progress').innerText(),/P1 1.*P2 2/);assert.deepEqual(page.errors,[]);
 }finally{await browser.close();}
});
await check('cancel, off-center grab and outside-canvas release',async()=>{
 const {browser,page}=await setup();try{
  await page.locator('#primary').click();
  const s=await read(page),box=await page.locator('canvas').boundingBox(),x=box.x+(s.view.x+s.puck.x*s.view.scale)/s.view.width*box.width,y=box.y+(s.view.y+s.puck.y*s.view.scale)/s.view.height*box.height;
  await page.mouse.move(x+8,y);await page.mouse.down();await page.mouse.move(x+8,y+35);
  assert.equal((await read(page)).aiming,true);await page.locator('canvas').dispatchEvent('pointercancel',{pointerId:1});
  await page.mouse.up();assert.equal((await read(page)).shots,0);assert.equal((await read(page)).aiming,false);
  await page.mouse.move(x+8,y);await page.mouse.down();await page.mouse.move(x+8,y+25);await page.mouse.up();
  await page.waitForFunction(()=>!testTools.get_bankshot_room.execute({}).moving);
  assert.ok(Math.abs((await read(page)).puck.x-s.puck.x)<1,'Offset grab must not change direction');
  await page.locator('#retry').click();
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(box.x-30,y);await page.mouse.up();
  assert.equal((await read(page)).aiming,false);assert.equal((await read(page)).shots,1);
  await page.screenshot({path:'qa/drag-release.png'});assert.deepEqual(page.errors,[]);
 }finally{await browser.close();}
});


await check('all 36 fairways render and fit after rotation',async()=>{
 const {browser,page}=await setup();try{
  await page.locator('#primary').click();
  for(let hole=1;hole<=36;hole++){
   await page.evaluate(room=>testTools.start_bankshot_room.execute({room}),hole);
   await page.waitForTimeout(60);
   assert.equal((await read(page)).room,hole);
   if([3,6,10,18,24,29,36].includes(hole))await page.screenshot({path:'qa/golf-hole-'+hole+'.png'});
  }
  await page.setViewportSize({width:844,height:390});await page.waitForTimeout(200);
  const fits=await page.evaluate(()=>{
    const b=document.querySelector('#board').getBoundingClientRect(),c=document.querySelector('canvas').getBoundingClientRect();
    return c.right<=b.right+1&&c.bottom<=b.bottom+1&&c.bottom<=innerHeight+1;
  });
  assert.ok(fits,'Resized canvas must fit the visible board immediately');
  await page.screenshot({path:'qa/golf-final-landscape.png'});assert.deepEqual(page.errors,[]);
 }finally{await browser.close();}
});

await check('three course menus, 36 records and original progress migration',async()=>{
 const {browser,page}=await setup(chromium,{width:390,height:844});try{
  await page.evaluate(()=>localStorage.setItem('pocket-putt-golf-v1',JSON.stringify(Object.fromEntries(Array.from({length:18},(_,i)=>[i,2])))));
  await page.reload();await page.locator('#primary:enabled').waitFor();
  assert.match(await page.locator('#progress').innerText(),/^18 \/ 36/);
  await page.locator('#course-menu').click();
  const names=['Garden Club','Blue Lagoon','Afterglow Links'];
  for(let group=0;group<3;group++){
   await page.locator('[data-course="'+group+'"]').click();
   assert.equal(await page.locator('[data-room]').count(),12);
   assert.equal(await page.locator('.course-heading strong').innerText(),names[group]);
   const room=group*12+11;
   await page.locator('[data-room="'+room+'"]').click();
   assert.equal((await read(page)).room,room+1);
   assert.equal(await page.locator('html').getAttribute('data-theme'),String(group));
   await page.waitForTimeout(350);await page.screenshot({path:'qa/theme-'+group+'-phone.png'});
   await page.locator('#rooms').click();
  }
  await page.locator('[data-course="2"]').focus();await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('[data-course="1"]').getAttribute('aria-selected'),'true');
  await page.waitForTimeout(350);await page.screenshot({path:'qa/course-picker.png'});
  await page.locator('[data-room="17"]').click();
  assert.equal(await page.locator('#best').innerText(),'2');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-putt-golf-v1'))[35]),undefined);
  assert.deepEqual(page.errors,[]);
 }finally{await browser.close();}
});

await check('three visual themes stay framed on desktop and tablet',async()=>{
 const {browser,page}=await setup(chromium,{width:1440,height:900});try{
  for(const [width,height,label] of [[1440,900,'desktop'],[1024,768,'ipad'],[320,568,'small-phone']]){
   await page.setViewportSize({width,height});
   for(const room of [7,20,29]){
    await page.evaluate(room=>testTools.start_bankshot_room.execute({room}),room);
    await page.waitForTimeout(300);
    const bounds=await page.locator('canvas').boundingBox();
    assert.ok(bounds.width>100&&bounds.height>100&&bounds.x+bounds.width<=width+1&&bounds.y+bounds.height<=height+1);
    await page.screenshot({path:'qa/theme-hole-'+room+'-'+label+'.png'});
   }
  }
  assert.deepEqual(page.errors,[]);
 }finally{await browser.close();}
});

await fs.writeFile(process.env.QA_FILTER?'qa/targeted-results.json':'qa/results.json',JSON.stringify(report,null,2));if(report.some(r=>r.result==='FAIL'))process.exitCode=1;
