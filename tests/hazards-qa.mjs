import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {levels} from '../src/levels.js';
import {createState,shoot,step} from '../src/physics.js';

await mkdir('qa',{recursive:true});
const results=[];
for(const [name,engine,width,height,touch] of [
  ['desktop',chromium,1440,900,false],
  ['phone',chromium,390,844,true],
  ['phone-landscape',chromium,844,390,true],
  ['ipad-webkit',webkit,1024,768,false]
]){
  const browser=await engine.launch({headless:true});
  try{
    const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1});
    await context.addInitScript(()=>{
      window.testTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){testTools[t.name]=t;}}});
    });
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(process.env.QA_URL||'http://127.0.0.1:5188/');
    await page.locator('#primary:enabled').click();
    await page.evaluate(()=>testTools.start_bankshot_room.execute({room:5}));
    await page.waitForTimeout(250);
    await page.evaluate(()=>{
      const canvas=document.querySelector('canvas');
      canvas.addEventListener('pointerdown',e=>{window.testPointerStart={x:e.clientX,y:e.clientY};});
      canvas.addEventListener('pointerup',e=>{window.testPointerEnd={x:e.clientX,y:e.clientY};});
    });
    await page.screenshot({path:`qa/hazards-${name}.png`});
    const read=()=>page.evaluate(()=>testTools.get_bankshot_room.execute({}));
    const level=levels[4],bunker=level.sand[0],expected=createState(level);
    async function putt(dx,dy){
      const s=await read(),b=await page.locator('canvas').boundingBox(),v=s.view;
      const x=b.x+(v.x+s.puck.x*v.scale)/v.width*b.width;
      const y=b.y+(v.y+s.puck.y*v.scale)/v.height*b.height;
      const ex=x-dx*v.scale/v.width*b.width,ey=y-dy*v.scale/v.height*b.height;
      if(touch){
        const cdp=await context.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ex,y:ey}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await cdp.detach();
      }else{
        await page.mouse.move(x,y);await page.mouse.down();
        await page.mouse.move(ex,ey,{steps:8});await page.mouse.up();
      }
      // WebKit rounds native pointer coordinates; compare against the delivered gesture.
      const gesture=await page.evaluate(()=>({dx:testPointerStart.x-testPointerEnd.x,dy:testPointerStart.y-testPointerEnd.y}));
      shoot(expected,gesture.dx*v.width/b.width/v.scale,gesture.dy*v.height/b.height/v.scale);
      for(let i=0;i<1500&&expected.moving;i++)step(expected,level);
      await page.waitForFunction(shots=>{
        const s=testTools.get_bankshot_room.execute({});return s.shots===shots&&!s.moving;
      },expected.shots);
      const actual=await read();
      assert.ok(Math.hypot(actual.puck.x-expected.x,actual.puck.y-expected.y)<.5,'Actual input matches simulated sand physics');
      assert.equal(actual.aiming,false);
      expected.x=actual.puck.x;expected.y=actual.puck.y;
    }
    // Clear the tee's dogleg before approaching the bunker.
    await putt(-40,0);
    const dx=bunker.x-expected.x,dy=bunker.y-expected.y,d=Math.hypot(dx,dy);
    await putt(dx/d*50,dy/d*50);
    assert.ok(Math.hypot(expected.x-bunker.x,expected.y-bunker.y)<bunker.r,'Approach putt lands in bunker');
    await page.screenshot({path:`qa/hazards-${name}-sand.png`});
    await putt(-20,-100);
    assert.ok(Math.hypot(expected.x-bunker.x,expected.y-bunker.y)>bunker.r,'Angled putt escapes past the bumper');
    await page.locator('#retry').click();
    assert.equal((await read()).shots,0);assert.deepEqual((await read()).puck,{x:level.start[0],y:level.start[1]});
    await page.evaluate(()=>testTools.start_bankshot_room.execute({room:29}));
    await page.waitForTimeout(250);await page.screenshot({path:`qa/hazards-${name}-mixed.png`});
    assert.deepEqual(errors,[]);
    results.push({name,result:'PASS'});console.log('PASS',name);
  }catch(error){results.push({name,result:'FAIL',error:error.stack});console.error('FAIL',name,error.message);}
  finally{await browser.close();}
}
await writeFile('qa/hazard-results.json',JSON.stringify(results,null,2));
if(results.some(r=>r.result==='FAIL'))process.exitCode=1;
