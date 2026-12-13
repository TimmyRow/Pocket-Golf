import {chromium} from 'playwright';
import {readFile, mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {courseView} from '../src/render.js';
import {levels} from '../src/levels.js';

const root='crazygames-rewarded-dist';
const sdkUrl='https://sdk.crazygames.com/crazygames-sdk-v3.js';
const html=await readFile(root+'/index.html','utf8');
assert.ok(html.includes(sdkUrl));
const bundle=await readFile(root+'/'+html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1],'utf8');
for(const name of ['PokiSDK','get_bankshot_room','start_bankshot_room'])assert.ok(!bundle.includes(name));
await mkdir('qa',{recursive:true});
const browser=await chromium.launch();
try{
  for(const scenario of ['finished','failed','blocked','unavailable','duo','timeout']){
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    const errors=[];
    page.setDefaultTimeout(8000);
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.href===sdkUrl){
        if(scenario==='unavailable')return route.abort();
        return route.fulfill({contentType:'application/javascript',body:`
          window.events=[];
          window.CrazyGames={SDK:{
            environment:'crazygames',init:async()=>events.push('init'),
            game:{settings:{muteAudio:false},gameplayStart:()=>events.push('play'),gameplayStop:()=>events.push('pause')},
            ad:{hasAdblock:async()=>${scenario==='blocked'},
              requestAd(type,callbacks){events.push(type);window.callbacks=callbacks;}}
          }};`});
      }
      assert.equal(url.origin,'https://preview.test');
      return route.fulfill({path:root+(url.pathname==='/'?'/index.html':url.pathname)});
    });
    await page.goto('https://preview.test/');
    if(scenario==='duo')await page.locator('#duo:enabled').click();
    await page.locator('#primary:enabled').click();
    await page.locator('#pause').click();
    assert.equal(await page.locator('#skip').count(),0);
    await page.locator('#resume').click();
    const b=await page.locator('canvas').boundingBox(),l=levels[0],v=courseView(l,b.width,b.height);
    const x=b.x+v.x+l.start[0]*v.scale,y=b.y+v.y+l.start[1]*v.scale;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+15*v.scale);await page.mouse.up();
    await page.waitForFunction(()=>document.querySelector('#shots').textContent==='1'&&document.querySelector('#hint').textContent==='Your putt');
    await page.locator('#pause').click();
    const skip=page.locator('#skip');
    if(['blocked','unavailable','duo'].includes(scenario)){
      assert.equal(await skip.count(),0);
      await page.locator('#resume').click();
    }else{
      if(scenario==='finished')await page.screenshot({path:'qa/reward-offer.png',animations:'disabled'});
      if(scenario==='timeout')await page.clock.install();
      await skip.click();await page.keyboard.press('Escape');await page.keyboard.press('r');
      assert.ok(await page.locator('#resume').isDisabled());
      assert.equal(await page.locator('#roomNo').innerText(),'01');
      assert.equal(await page.evaluate(()=>events.filter(e=>e==='rewarded').length),1);
      if(scenario==='finished'){
        await page.evaluate(()=>{callbacks.adStarted();callbacks.adFinished();callbacks.adFinished();});
        await page.getByText('Hole 1 skipped').waitFor();
        assert.equal(await page.locator('#roomNo').innerText(),'02');
        assert.match(await page.locator('#progress').innerText(),/^0 \/ 36/);
        await page.reload();await page.getByText('Continue: hole 2').waitFor();
        await page.locator('#course-menu').click();
        assert.match(await page.locator('[data-room="0"]').innerText(),/Skipped/i);
      }else{
        if(scenario==='timeout')await page.clock.fastForward(21000);
        else await page.evaluate(()=>{callbacks.adStarted();callbacks.adError({});});
        await page.getByText(/Ad unavailable/).waitFor();
        await page.evaluate(()=>callbacks.adFinished());
        assert.equal(await page.locator('#roomNo').innerText(),'01');
        assert.equal(await page.locator('#shots').innerText(),'1');
        assert.equal(await skip.count(),0);
        await page.locator('#resume').click();
      }
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS simulated SDK:',scenario);
  }
}finally{await browser.close();}
