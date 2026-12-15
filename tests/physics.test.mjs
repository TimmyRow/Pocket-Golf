import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {levels} from '../src/levels.js';
import {dailyChallenge} from '../src/daily.js';
import {createState,shoot,step,predict,pullVector,sliderAt,R,BOUNDS} from '../src/physics.js';
import {aimGuideSteps,courseView} from '../src/render.js';
test('the same putt gets a shorter guide on every hole, including course transitions',()=>{
  const level=levels[0],state=createState(level);
  const guides=levels.map((_,index)=>predict(state,level,0,-105,aimGuideSteps(index)));
  assert.deepEqual(guides[0],predict(state,level,0,-105).slice(0,19));
  const visible=points=>points.filter(([,y])=>state.y-y>R).length;
  assert.equal(visible(guides[0]),18);
  assert.equal(visible(guides.at(-1)),3);
  for(let i=1;i<guides.length;i++){
    assert.ok(guides[i].at(-1)[1]>guides[i-1].at(-1)[1], 'hole '+(i+1));
  }
});
test('36 unique holes preserve the original 18 saved-score identities',()=>{
  assert.equal(levels.length,36);
  assert.equal(new Set(levels.map(l=>l.name)).size,36);
  assert.equal(new Set(levels.map(({tiles,start,goal,bumpers,hazards})=>JSON.stringify({tiles,start,goal,bumpers,hazards}))).size,36);
  // Added obstacles leave the original fairways and record IDs intact.
  const originals=levels.slice(0,18).map(({themeIndex,sand,slider,...level})=>level);
  assert.equal(createHash('sha256').update(JSON.stringify(originals)).digest('hex'),'a70be1a833485552b044e4883aaca5e50a9e47f2f162d5c09d69015e7ea04f06');
  assert.deepEqual([0,1,2].map(t=>levels.filter(l=>l.themeIndex===t).length),[12,12,12]);
});
function settle(s,l){for(let i=0;i<1500&&s.moving;i++)step(s,l);assert.equal(s.moving,false);}
test('shots stop, cannot be repeated in motion, and never escape the table',()=>{for(let a=0;a<Math.PI*2;a+=.15){const s=createState(levels[0]);assert.ok(shoot(s,190*Math.cos(a),190*Math.sin(a)));assert.equal(shoot(s,100,0),false);settle(s,levels[0]);assert.ok(s.x>=BOUNDS.left+R&&s.x<=BOUNDS.right-R);assert.ok(s.y>=BOUNDS.top+R&&s.y<=BOUNDS.bottom-R);assert.equal(s.shots,1);}});
test('prediction does not mutate the game',()=>{const s=createState(levels[2]),before=JSON.stringify(s);assert.ok(predict(s,levels[2],100,-100).length);assert.equal(JSON.stringify(s),before);});
test('cup is open from the first stroke and fast putts roll over it',()=>{const l=levels[0],s=createState(l);s.x=l.goal[0];s.y=l.goal[1]+30;shoot(s,0,-20);settle(s,l);assert.equal(s.won,true);const fast=createState(l);fast.x=l.goal[0];fast.y=l.goal[1]+20;shoot(fast,0,-190);step(fast,l);step(fast,l);assert.equal(fast.won,false);});
test('water returns the ball to its previous lie without losing the stroke',()=>{const l=levels[9],s=createState(l);s.x=300;s.y=320;shoot(s,0,-40);settle(s,l);assert.equal(s.fallen,true);assert.equal(s.x,300);assert.equal(s.y,320);assert.equal(s.shots,1);});
function clear(x,y,l){
  if(!l.tiles.some(t=>x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h))return false;
  for(const w of l.walls){
    const cx=Math.max(w.x,Math.min(w.x+w.w,x)),cy=Math.max(w.y,Math.min(w.y+w.h,y));
    if(Math.hypot(x-cx,y-cy)<R+5)return false;
  }
  // Prove there is a route even without timing the shot.
  const m=l.slider;
  if(m&&Math.abs(x-m.x)<m.w/2+m.dx+R+3&&Math.abs(y-m.y)<m.h/2+m.dy+R+3)return false;
  for(const b of [...l.bumpers,...l.hazards,...(l.sand??[])])if(Math.hypot(x-b.x,y-b.y)<b.r+R+6)return false;
  return true;
}
test('moving walls travel, rebound, and cannot push or hit a resting ball',()=>{
  const courses=levels.filter(l=>l.slider);
  assert.equal(courses.length,6);
  for(const l of courses){
    const s=createState(l),m=l.slider,wall=sliderAt(m,0);
    for(let i=0;i<90;i++)step(s,l);
    assert.notDeepEqual(sliderAt(m,s.time),wall);
    assert.deepEqual([s.x,s.y],l.start);
    const probe=createState(l);
    probe.x=m.x+(m.dx?32:0);probe.y=m.y+(m.dy?32:0);
    for(let i=0;i<600;i++)step(probe,l);
    const stopped=sliderAt(m,probe.time);
    assert.ok(m.dx?probe.x>=stopped.x+m.w+R:probe.y>=stopped.y+m.h+R);
    assert.equal(probe.shots,0);
    const hit=createState(l);hit.x=m.x+(m.dy?24:0);hit.y=m.y+(m.dx?24:0);
    shoot(hit,m.dy?-80:0,m.dx?-80:0);
    const events=[];for(let i=0;i<4;i++)events.push(...step(hit,l));
    assert.ok(events.includes('bounce'),l.name);
    assert.ok((m.dy?hit.vx:hit.vy)>0);
  }
});
function segment(a,b,l){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<=d;t+=3){const f=d?t/d:0;if(!clear(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,l))return false;}return clear(...b,l);}
function route(start,goal,l){const nodes=[start,goal];for(let y=60;y<=590;y+=20)for(let x=60;x<=540;x+=20)if(clear(x,y,l))nodes.push([x,y]);const distances=nodes.map(()=>Infinity),previous=nodes.map(()=>-1),open=new Set(nodes.map((_,i)=>i));distances[0]=0;while(open.size){let n=-1;for(const i of open)if(n<0||distances[i]<distances[n])n=i;if(n<0||!Number.isFinite(distances[n]))break;open.delete(n);if(n===1){const path=[];for(let p=1;p!==0;p=previous[p])path.unshift(nodes[p]);return path;}for(const j of open){const d=Math.hypot(nodes[j][0]-nodes[n][0],nodes[j][1]-nodes[n][1]);if(d>100&&j!==1&&n!==0)continue;if(distances[n]+d<distances[j]&&segment(nodes[n],nodes[j],l)){distances[j]=distances[n]+d;previous[j]=n;}}}throw new Error(l.name+': no route to '+goal);}
function proveSolvable(l){
  const s=createState(l);
  for(const point of route([s.x,s.y],l.goal,l)){
    const dx=point[0]-s.x,dy=point[1]-s.y,d=Math.hypot(dx,dy);
    if(d<5)continue;
    const drag=Math.exp(-1.55/120),speed=d*(1-drag)*120/drag+13;
    shoot(s,dx/d*speed/4.4,dy/d*speed/4.4);
    settle(s,l);
    assert.equal(s.fallen,false,l.name+' fell');
  }
  assert.equal(s.won,true,l.name+' must be completable');
}
test('all 36 golf holes can be completed with actual physics',()=>levels.forEach(proveSolvable));
test('daily holes change at local midnight and all 144 setups are playable',()=>{
  const originals=JSON.stringify(levels),seen=new Set(),rotation=new Set();
  for(let i=0;i<144;i++){
    const daily=dailyChallenge(new Date(2026,10,1+i));
    assert.deepEqual(daily,dailyChallenge(new Date(2026,10,1+i,23,59)));
    if(i<36)rotation.add(daily.index);
    seen.add(JSON.stringify(daily.level));
    proveSolvable(daily.level);
  }
  assert.equal(rotation.size,36);
  assert.equal(seen.size,144);
  assert.equal(JSON.stringify(levels),originals);
});
test('pull-back gesture launches opposite the pointer and supports off-center grabs',()=>{assert.deepEqual(pullVector({x:100,y:200},{x:120,y:260}),{dx:-20,dy:-60});});
test('tiny putts do not count and sunk balls cannot be struck again',()=>{const s=createState(levels[0]);assert.equal(shoot(s,0,4),false);assert.equal(s.shots,0);s.won=true;assert.equal(shoot(s,50,20),false);});

test('full-power putts cannot escape any shaped fairway',()=>{
  for(const l of levels) for(let angle=0;angle<Math.PI*2;angle+=.2){
    const s=createState(l);shoot(s,Math.cos(angle)*190,Math.sin(angle)*190);
    for(let i=0;i<1500&&s.moving;i++){
      step(s,l);
      assert.ok(l.tiles.some(t=>s.x>=t.x&&s.x<=t.x+t.w&&s.y>=t.y&&s.y<=t.y+t.h),l.name+' escaped a rail');
    }
    assert.equal(s.moving,false,l.name+' failed to settle');
  }
});
test('every fairway fits the phone, tablet and desktop course view',()=>{
  for(const l of levels)for(const [w,h] of [[390,662],[674,338],[720,568],[720,700]]){
    const v=courseView(l,w,h);
    for(const tile of l.tiles){
      assert.ok(v.x+tile.x*v.scale>=0);
      assert.ok(v.y+(tile.y-12)*v.scale>=0);
      assert.ok(v.x+(tile.x+tile.w)*v.scale<=w);
      assert.ok(v.y+(tile.y+tile.h+16)*v.scale<=h);
    }
  }
});

test('fixed-step rolling is identical at 30, 60, 120, 144 and 165 Hz',()=>{
  for(const level of [levels[5],levels[13],levels[28]]){
    const simulate=rate=>{
      const state=createState(level);shoot(state,117,-142);let accumulator=0;
      for(let frame=0;frame<rate*10;frame++){
        accumulator+=Math.min(1/rate,.05);
        while(accumulator>=1/120){step(state,level);accumulator-=1/120;}
      }
      assert.equal(state.moving,false);return state;
    };
    const reference=simulate(60);
    for(const rate of [30,120,144,165])assert.deepEqual(simulate(rate),reference,level.name+' at '+rate+' Hz');
  }
});

test('bunkers stop putts but allow the next shot to escape',()=>{
  const base={start:[260,400],goal:[500,100],walls:[],bumpers:[],hazards:[]};
  const bunker={...base,sand:[{x:260,y:350,r:36}]};
  const grass=createState(base),sand=createState(bunker);
  shoot(grass,0,-40);shoot(sand,0,-40);settle(grass,base);settle(sand,bunker);
  assert.ok(sand.y>grass.y+25,'sand should shorten the same putt');
  assert.ok(Math.hypot(sand.x-260,sand.y-350)<36,'ball can rest in sand');
  assert.equal(sand.fallen,false);assert.equal(sand.shots,1);
  shoot(sand,0,-100);settle(sand,bunker);
  assert.ok(sand.y<300,'a stronger shot can leave the bunker');
  assert.equal(sand.shots,2);
});

test('a full-power direct hit is caught once, but a shot from sand does not hit the lip again',()=>{
  const l={start:[260,400],goal:[500,100],walls:[],bumpers:[],hazards:[],sand:[{x:260,y:350,r:23}]};
  const s=createState(l);shoot(s,0,-190);
  let hits=0;
  for(let i=0;i<1500&&s.moving;i++){
    const speed=Math.hypot(s.vx,s.vy);
    const events=step(s,l);
    if(events.includes('sand')){
      hits++;
      assert.ok(speed>700);
      assert.deepEqual(events,['sand','rest']);
      assert.deepEqual([s.moving,s.vx,s.vy],[false,0,0]);
      assert.ok(s.y>=350+23-speed/120,'stops in the first tick inside sand');
    }
  }
  assert.equal(hits,1);assert.equal(s.moving,false);
  assert.ok(Math.abs(s.y-350)<23);assert.equal(s.shots,1);
  shoot(s,0,-85);assert.ok(!step(s,l).includes('sand'));settle(s,l);
  assert.ok(s.y<300);assert.equal(s.shots,2);
});

test('water prediction ends at the splash rather than jumping back to the tee',()=>{
  const l=levels[9],s=createState(l),h=l.hazards[0];
  const dx=(h.x-s.x)*.5,dy=(h.y-s.y)*.5;
  const path=predict(s,l,dx,dy);
  assert.equal(path.at(-1)[2],'water');assert.equal(s.shots,0);
  shoot(s,dx,dy);settle(s,l);
  assert.deepEqual(path.at(-1),[s.splash.x,s.splash.y,'water']);
  assert.deepEqual([s.x,s.y],l.start);assert.equal(s.shots,1);
});

test('bunker prediction follows actual physics without altering the ball',()=>{
  const level=levels[4],bunker=level.sand[0],s=createState(level);
  s.x=bunker.x;s.y=bunker.y+45;
  const before=JSON.stringify(s),points=predict(s,level,0,-40);
  assert.equal(JSON.stringify(s),before);
  const actual=structuredClone(s),expected=[];shoot(actual,0,-40);
  for(let i=0;i<180&&actual.moving;i++){
    const events=step(actual,level);
    if(events.includes('sand'))expected.push([actual.x,actual.y,'sand']);
    else if(i%5===0)expected.push([actual.x,actual.y]);
  }
  assert.deepEqual(points.at(-1),[actual.x,actual.y,'sand']);
  assert.deepEqual(points,expected);
});

test('new hazards stay on the fairway and leave tees and cups clear',()=>{
  assert.ok(levels.slice(0,4).every(l=>!l.sand));
  assert.equal(levels.filter(l=>l.sand?.length).length,13);
  for(const level of levels)for(const h of [...(level.sand??[]),...level.hazards,...level.bumpers]){
    for(let a=0;a<Math.PI*2;a+=.1){
      const x=h.x+Math.cos(a)*(h.r+3),y=h.y+Math.sin(a)*(h.r+3);
      assert.ok(level.tiles.some(t=>x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h),level.name+' hazard outside fairway');
    }
    for(const [x,y] of [level.start,level.goal])assert.ok(Math.hypot(x-h.x,y-h.y)>h.r+20,level.name+' obstructs tee or cup');
  }
});
