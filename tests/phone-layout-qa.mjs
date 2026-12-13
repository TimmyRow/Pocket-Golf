import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {levels} from '../src/levels.js';

await mkdir('qa',{recursive:true});
const results=[],browser=await chromium.launch({headless:true});
try{
  for(const [width,height,insets] of [
    [320,568],[360,640],[390,844],[430,932],
    [568,320],[667,375],[844,390],[932,430],
    [390,844,{top:59,bottom:34,left:0,right:0}],
    [844,390,{top:0,bottom:21,left:44,right:44}]
  ]){
    const name=width+'x'+height+(insets?'-safe-area':'');
    const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1});
    try{
      await context.addInitScript(()=>{
        window.testTools={};Object.defineProperty(document,'modelContext',{value:{registerTool(t){testTools[t.name]=t;}}});
      });
      const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
      if(insets){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets});}
      await page.goto(process.env.QA_URL||'http://127.0.0.1:5188/');
      await page.locator('#primary:enabled').tap();
      async function geometry(){
        await page.waitForTimeout(200);
        const rects=await page.evaluate(()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect().toJSON();
          const buttons=['#pause','#sound','#retry','#rooms'].map(s=>({selector:s,...rect(s)}));
          const hud=rect('.hud');
          const clipped=[...document.querySelectorAll('.hud strong,.hud small')].some(e=>{const r=e.getBoundingClientRect();return r.left<hud.left-1||r.right>hud.right+1||r.top<hud.top-1||r.bottom>hud.bottom+1;});
          return {clipped,canvas:rect('canvas'),board:rect('#board'),buttons,width:innerWidth,height:innerHeight,scrollWidth:document.body.scrollWidth,scrollHeight:document.body.scrollHeight};
        });
        assert.ok(rects.scrollWidth<=rects.width+1&&rects.scrollHeight<=rects.height+1,'No page scrolling: '+JSON.stringify(rects));
        assert.equal(rects.clipped,false,'Scores must stay inside the score bar');
        for(const r of rects.buttons){
          assert.ok(r.width>=44&&r.height>=44,'44px tap target '+r.selector);
          assert.ok(r.left>=(insets?.left||0)-1&&r.right<=rects.width-(insets?.right||0)+1,'Horizontal safe area');
          assert.ok(r.top>=(insets?.top||0)-1&&r.bottom<=rects.height-(insets?.bottom||0)+1,'Vertical safe area');
        }
        const c=rects.canvas,b=rects.board;
        assert.ok(Math.abs(c.width-b.width)<2&&Math.abs(c.height-b.height)<2,'Canvas fills board');
        if(width>height)assert.ok(b.height>=rects.height-(insets?.top||0)-(insets?.bottom||0)-1,'Landscape course fills available height');
        return rects;
      }
      await geometry();
      for(const room of [7,20,29]){
        await page.evaluate(room=>testTools.start_bankshot_room.execute({room}),room);
        await geometry();
        const s=await page.evaluate(()=>testTools.get_bankshot_room.execute({})),v=s.view;
        for(const tile of levels[room-1].tiles){
          assert.ok(v.x+tile.x*v.scale>=0&&v.x+(tile.x+tile.w)*v.scale<=v.width);
          assert.ok(v.y+(tile.y-12)*v.scale>=0&&v.y+(tile.y+tile.h+16)*v.scale<=v.height);
        }
      }
      await page.screenshot({path:'qa/phone-fit-'+name+'.png',animations:'disabled'});
      await page.locator('#rooms').tap();await page.locator('[data-course="2"]').tap();
      await page.screenshot({path:'qa/phone-menu-'+name+'.png',animations:'disabled'});
      await page.locator('[data-room="35"]').tap();
      await page.setViewportSize({width,height:height-56});await geometry();
      await page.setViewportSize({width,height});await geometry();
      await page.locator('#pause').tap();await page.locator('#resume').tap();
      assert.deepEqual(errors,[]);
      results.push({name,result:'PASS'});console.log('PASS',name);
    }catch(e){results.push({name,result:'FAIL',error:e.stack});console.error('FAIL',name,e.message);}
    finally{await context.close();}
  }
}finally{await browser.close();}
await writeFile('qa/phone-layout-results.json',JSON.stringify(results,null,2));
if(results.some(r=>r.result==='FAIL'))process.exitCode=1;
