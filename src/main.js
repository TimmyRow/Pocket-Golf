import Phaser from 'phaser';
import './style.css';
import {levels} from './levels.js';
import {dailyChallenge} from './daily.js';
import {createState,shoot,step,pullVector,inSand} from './physics.js';
import {drawCourse,drawTerrain,drawWater,courseView} from './render.js';
import {themes,applyTheme} from './themes.js';
import {createElement,CalendarDays,FlagTriangleRight,Volume2,VolumeX,Pause,Play,RotateCcw,Trophy,ArrowRight,Grid2X2,UserRound,UsersRound,ChevronLeft,Hand,Waves,TriangleAlert,ArrowLeftRight,CircleDot} from 'lucide';
import {initPlatform,loadingFinished,gameplay,commercial,rewards} from './platform.js';

const $=id=>document.getElementById(id);
const icons={CalendarDays,FlagTriangleRight,Volume2,VolumeX,Pause,Play,RotateCcw,Trophy,ArrowRight,Grid2X2,UserRound,UsersRound,ChevronLeft,Hand,Waves,TriangleAlert,ArrowLeftRight,CircleDot};
const icon=name=>createElement(icons[name],{'aria-hidden':'true',width:20,height:20,'stroke-width':2}).outerHTML;
const setIcon=(id,name)=>{$(id).innerHTML=icon(name);};
const SAVE_KEY='pocket-putt-golf-v1';
const DAILY_KEY='pocket-putt-daily-v1';
let daily=null;
const dailyScores={};
try{
  const scores=JSON.parse(localStorage.getItem(DAILY_KEY)||'{}');
  for(const [day,score] of Object.entries(scores)){
    if(Number.isInteger(Number(day))&&Number.isSafeInteger(score)&&score>0)dailyScores[day]=score;
  }
}catch{}
const SKIP_KEY='pocket-putt-skips-v1';
const skipped=new Set();
if(rewards)try{
  const list=JSON.parse(localStorage.getItem(SKIP_KEY)||'[]');
  if(Array.isArray(list))for(const i of list)if(Number.isInteger(i)&&i>=0&&i<levels.length-1)skipped.add(i);
}catch{}
let saved={};
try {
  const data=JSON.parse(localStorage.getItem(SAVE_KEY)||'{}');
  if(data&&typeof data==='object'&&!Array.isArray(data))
    for(let i=0;i<levels.length;i++) if(Number.isSafeInteger(data[i])&&data[i]>0) saved[i]=data[i];
} catch {}
let index=0,state=createState(levels[0]),mode='title',aim=null,particles=[],accumulator=0;
const currentLevel=()=>daily?.level??levels[index];
const bestScore=()=>daily?dailyScores[daily.day]:saved[index];
let audio=null,sound=false,ad=false,ready=false,hasPlayed=false,interrupted=false;
let playerCount=1,player=0,firstScore=null,matchScores={};
let newBest=false,previousBest=null,platformMuted=false,skipNotice=false;
let view={x:0,y:0,scale:1,width:600,height:650};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

function tone(f=440,d=.08) {
  if(!sound||ad||platformMuted)return;
  try {
    audio??=new AudioContext(); audio.resume().catch(()=>{});
    const o=audio.createOscillator(),g=audio.createGain();
    o.frequency.setValueAtTime(f,audio.currentTime);
    o.frequency.exponentialRampToValueAtTime(f*.65,audio.currentTime+d);
    g.gain.setValueAtTime(.07,audio.currentTime);
    g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);
    o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+d);
  } catch {}
}
function burst() {
  if(reduced)return;
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18;
    particles.push({x:state.x,y:state.y,vx:Math.cos(a)*(50+Math.random()*100),vy:Math.sin(a)*(50+Math.random()*100),life:1,color:i%2?0xffd15d:0xffffff});
  }
}
function spray({x,y},color){
  if(reduced)return;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,speed=45+Math.random()*60;
    particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-18,life:.55,color:i%3?color:0xffffff});
  }
}
const tips=[
  ['hazards','Waves','Avoid water! Ball resets, stroke counts.'],
  ['sand','TriangleAlert','Sand stops your ball.'],
  ['bumpers','CircleDot','Gold bumpers bounce your ball.'],
  ['slider','ArrowLeftRight','Moving wall! Time your putt.']
];
const seenTips=new Set();
let introducedState;
function hazardNotice(level){
  const notice=$('hazard');
  if(mode==='play'&&introducedState!==state){
    introducedState=state;
    const fresh=tips.filter(([kind])=>{
      if(!(kind==='slider'?level.slider:level[kind]?.length)||seenTips.has(kind))return false;
      seenTips.add(kind);
      try{
        const key='pocket-putt-tip-'+kind;
        if(localStorage.getItem(key)==='seen')return false;
        localStorage.setItem(key,'seen');
      }catch{}
      return true;
    });
    notice.innerHTML=fresh.map(([kind,symbol,message])=>'<span data-kind="'+kind+'">'+icon(symbol)+message+'</span>').join('');
  }
  notice.hidden=mode!=='play'||state.shots>0||!notice.childElementCount;
}
function hud() {
  const l=currentLevel();
  hazardNotice(l);
  const theme=themes[l.themeIndex];applyTheme(theme);
  $('themeName').textContent=theme.label;
  $('holeLabel').hidden=!!daily;
  $('dailyLabel').hidden=!daily;
  $('totalHoles').textContent=levels.length;
  $('roomNo').textContent=String(index+1).padStart(2,'0');
  $('roomName').textContent=l.name;
  $('shots').textContent=state.shots;
  $('par').textContent=l.par;
  $('bestLabel').textContent=playerCount===2?'PLAYER':'BEST';
  $('best').textContent=playerCount===2?player+1:bestScore()??'—';
  $('turn').textContent=playerCount===2?'Player '+(player+1):'Solo';
  const totals=Object.values(matchScores).reduce((s,v)=>[s[0]+v[0],s[1]+v[1]],[0,0]);
  $('progress').textContent=daily?daily.label+(bestScore()?' · Done':''):
    playerCount===2?'P1 '+totals[0]+' · P2 '+totals[1]:Object.keys(saved).length+' / '+levels.length+' completed';
  const power=aim?Math.min(100,Math.round(Math.hypot(aim.start.x-aim.end.x,aim.start.y-aim.end.y)/190*100)):0;
  $('power').value=power;
  $('hint').textContent=aim?'Power '+power+'%':state.moving?'Rolling…':state.won?'In the cup':inSand(state,l)?'In sand':state.fallen?'Water! Ball reset':skipNotice&&!state.shots?'Hole '+index+' skipped':'Your putt';
}
function show(html,nextMode) {
  if(nextMode!=='win'&&nextMode!=='handoff')audio?.suspend().catch(()=>{});
  mode=nextMode;aim=null;gameplay(false);
  $('overlay').innerHTML='<div class="card">'+html+'</div>';
  $('overlay').classList.remove('hidden');
  hud();
}
function hide() {
  if(ad||!ready)return;
  if(document.hidden){pauseScreen();return;}
  hasPlayed=true;mode='play';$('overlay').classList.add('hidden');
  setIcon('pause','Pause');$('pause').setAttribute('aria-label','Pause game');$('pause').title='Pause game';
  gameplay(true);if(sound&&!platformMuted)audio?.resume().catch(()=>{});hud();
}
async function enterGame(reset) {
  if(ad||!ready)return;
  aim=null;gameplay(false);ad=true;interrupted=false;audio?.suspend().catch(()=>{});
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  try {if(hasPlayed)await commercial();if(reset)reset();}
  finally {ad=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}
  if(document.hidden||interrupted){pauseScreen();return;}
  hide();
}
async function loadRoom(n,{fromSkip=false,challenge=null}={}) {
  if(!Number.isInteger(n)||n<0||n>=levels.length)return;
  await enterGame(()=>{
    daily=challenge;
    index=n;state=createState(currentLevel());player=0;firstScore=null;
    newBest=false;previousBest=null;skipNotice=fromSkip;
    aim=null;particles=[];accumulator=0;delete matchScores[n];
  });
}
function restartHole(){return loadRoom(index,{challenge:daily});}
function resume(){return enterGame();}
function pause(){if(ad){interrupted=true;return;}if(mode==='play')pauseScreen();}
function canSkip(){
  return !daily&&playerCount===1&&index<levels.length-1&&state.shots>0&&!state.moving&&!state.won&&
    !saved[index]&&!skipped.has(index)&&rewards?.canOffer();
}
async function skipHole(){
  if(ad||mode!=='pause'||!canSkip())return;
  ad=true;aim=null;
  $('skip').textContent='Loading ad...';
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  let earned=false;
  try{earned=await rewards.request();}
  finally{
    ad=false;
    document.querySelectorAll('button').forEach(b=>b.disabled=false);
  }
  if(!earned){pauseScreen('Ad unavailable. Your ball is still in place.');return;}
  skipped.add(index);
  try{localStorage.setItem(SKIP_KEY,JSON.stringify([...skipped]));}catch{}
  await loadRoom(index+1,{fromSkip:true});
}
function pauseScreen(message=''){
  const offer=canSkip()?'<button id="skip" class="primary">Watch ad to skip this hole</button>':'';
  show('<span class="eyebrow">PAUSED</span><h2>Take your time.</h2>'+(message?'<p role="status">'+message+'</p>':'')+'<button id="resume" class="primary">Resume</button>'+offer+'<button id="room-menu" class="secondary">Choose a hole</button><button id="new-game" class="secondary">New game</button>','pause');
  if(offer)$('skip').onclick=skipHole;
  $('resume').onclick=resume;$('room-menu').onclick=roomMenu;$('new-game').onclick=title;
  setIcon('pause','Play');$('pause').setAttribute('aria-label','Resume game');$('pause').title='Resume game';
}
let dailyTimer;
function refreshDailyButton(){
  clearTimeout(dailyTimer);
  if(mode!=='title'||!$('daily'))return;
  const now=new Date(),today=dailyChallenge(now),best=dailyScores[today.day];
  $('daily').innerHTML=icon('CalendarDays')+'Daily Challenge<span>'+ (best?icon('Trophy')+'Best '+best:today.label)+'</span>';
  const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  dailyTimer=setTimeout(refreshDailyButton,midnight-now+100);
}
function title(){
  if(daily){
    daily=null;index=0;state=createState(levels[0]);particles=[];
  }
  show('<span class="menu-emblem">'+icon('FlagTriangleRight')+'</span><span class="eyebrow">A LITTLE GOLF GETAWAY</span><h2>Pocket Putt</h2><div class="player-options" role="group" aria-label="Number of players"><button id="solo" aria-pressed="'+(playerCount===1)+'">'+icon('UserRound')+'Solo</button><button id="duo" aria-pressed="'+(playerCount===2)+'">'+icon('UsersRound')+'2 players</button></div><p class="mode-label">'+(playerCount===2?'Pass & play · Same device':levels.length+' holes · 3 courses')+'</p><button id="primary" class="primary">Tee off '+icon('ArrowRight')+'</button><button id="course-menu" class="text-button">'+icon('Grid2X2')+'Explore courses</button>','title');
  const select=n=>{playerCount=n;title();};
  $('solo').onclick=()=>select(1);$('duo').onclick=()=>select(2);
  let unfinished=levels.findIndex((_,i)=>!saved[i]&&!skipped.has(i));
  if(unfinished<0)unfinished=levels.findIndex((_,i)=>!saved[i]);
  const next=playerCount===1&&unfinished>0?unfinished:0;
  if(next>0)$('primary').innerHTML='Continue: hole '+(next+1)+' '+icon('ArrowRight');
  $('primary').onclick=()=>{matchScores={};loadRoom(next);};
  if(playerCount===1){
    $('primary').insertAdjacentHTML('afterend','<button id="daily"></button>');
    refreshDailyButton();
    $('daily').onclick=()=>{
      const challenge=dailyChallenge();
      loadRoom(challenge.index,{challenge});
    };
  }
  $('course-menu').onclick=roomMenu;
  document.querySelectorAll('button').forEach(b=>b.disabled=!ready);
}
function roomMenu(){
  if(ad||!ready)return;
  const previous=mode;
  function renderGroup(group){
    const theme=themes[group],start=group*12,holes=levels.slice(start,start+12);
    const completed=holes.filter((_,i)=>saved[start+i]).length;
    show('<span class="eyebrow">THE COLLECTION</span><h2>Pick your course.</h2><div class="course-tabs" role="tablist" aria-label="Courses">'+themes.map((t,i)=>'<button role="tab" aria-selected="'+(i===group)+'" data-course="'+i+'" aria-controls="course-holes" id="course-tab-'+i+'"><span class="course-swatch swatch-'+i+'"></span>'+t.short+'</button>').join('')+'</div><div class="course-heading"><strong>'+theme.name+'</strong><span>'+completed+' / '+holes.length+'</span></div><div class="room-grid" role="tabpanel" id="course-holes" aria-labelledby="course-tab-'+group+'">'+holes.map((l,i)=>{const n=start+i;return '<button data-room="'+n+'" class="'+(saved[n]?'done ':'')+(n===index?'current':'')+'" aria-label="Hole '+(n+1)+': '+l.name+(saved[n]?', best '+saved[n]+' strokes':'')+'"><span>'+String(n+1).padStart(2,'0')+'</span><small>'+(saved[n]?icon('Trophy')+' '+saved[n]:'PAR '+l.par)+'</small></button>';}).join('')+'</div><button id="back" class="text-button">'+icon('ChevronLeft')+'Back</button>','rooms');
    document.querySelectorAll('[data-room]').forEach(b=>{
      const n=Number(b.dataset.room);
      if(!saved[n]&&skipped.has(n)){
        b.querySelector('small').textContent='Skipped';
        b.setAttribute('aria-label',b.getAttribute('aria-label')+', skipped');
      }
      b.onclick=()=>loadRoom(n);
    });
    document.querySelectorAll('[data-course]').forEach(b=>{
      b.onclick=()=>{renderGroup(Number(b.dataset.course));document.querySelector('[data-course="'+b.dataset.course+'"]').focus();};
      b.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const next=(group+(e.key==='ArrowRight'?1:themes.length-1))%themes.length;renderGroup(next);document.querySelector('[data-course="'+next+'"]').focus();}};
    });
    $('back').onclick=()=>previous==='title'?title():state.won?resultScreen():resume();
  }
  renderGroup(levels[index].themeIndex);
}
function scoreName(){
  const d=state.shots-currentLevel().par;
  return state.shots===1?'Hole in one!':d<=-2?'Eagle!':d===-1?'Birdie!':d===0?'Par.':d===1?'Bogey.':'In the cup.';
}
function finish(){
  if(playerCount===1){
    if(!daily&&skipped.delete(index))try{localStorage.setItem(SKIP_KEY,JSON.stringify([...skipped]));}catch{}
    previousBest=bestScore()??null;
    newBest=previousBest!==null&&state.shots<previousBest;
    const scores=daily?dailyScores:saved;
    scores[daily?daily.day:index]=Math.min(previousBest??Infinity,state.shots);
    try{localStorage.setItem(daily?DAILY_KEY:SAVE_KEY,JSON.stringify(scores));}catch{}
  } else if(player===0) firstScore=state.shots;
  else matchScores[index]=[firstScore,state.shots];
  burst();tone(900,.24);hud();resultScreen();
}
function resultScreen(){
  if(playerCount===2&&player===0){
    show('<span class="eyebrow">PLAYER 1 · '+state.shots+' STROKES</span><h2>Player 2, you’re up.</h2><button id="handoff" class="primary">Player 2: tee off</button>','handoff');
    $('handoff').onclick=()=>enterGame(()=>{player=1;state=createState(levels[index]);accumulator=0;particles=[];});
    return;
  }
  const last=index===levels.length-1;
  const outcome=playerCount===1?scoreName():firstScore===state.shots?'A tie!':firstScore<state.shots?'Player 1 wins!':'Player 2 wins!';
  const summary=playerCount===1?state.shots+(state.shots===1?' stroke':' strokes')+' · Par '+currentLevel().par+' · Best '+bestScore():'Player 1: '+firstScore+' · Player 2: '+state.shots;
  const record=newBest?'<p class="record-result">'+icon('Trophy')+' New best! '+(previousBest-state.shots)+' fewer '+(previousBest-state.shots===1?'stroke':'strokes')+'</p>':'';
  const heading=daily?'DAILY COMPLETE · '+daily.label.toUpperCase():'HOLE '+(index+1)+' COMPLETE';
  const nextLabel=daily?'Main menu':last?'Scorecard':'Next hole';
  show('<span class="menu-emblem victory">'+icon('Trophy')+'</span><span class="eyebrow">'+heading+'</span><h2>'+outcome+'</h2>'+record+'<p class="result-summary">'+summary+'</p><button id="next" class="primary">'+nextLabel+icon('ArrowRight')+'</button><button id="again" class="text-button">'+icon('RotateCcw')+'Replay hole</button>','win');
  $('next').onclick=()=>daily?title():last?roomMenu():loadRoom(index+1);
  $('again').onclick=restartHole;
}
$('retry').onclick=()=>{if(mode==='play'||mode==='pause')restartHole();};
$('rooms').onclick=roomMenu;
$('pause').onclick=()=>mode==='pause'?resume():pause();
$('sound').onclick=()=>{
  if(ad)return;sound=!sound;setIcon('sound',sound?'Volume2':'VolumeX');
  $('sound').setAttribute('aria-label',sound?'Mute sound':'Enable sound');
  $('sound').title=sound?'Mute sound':'Enable sound';
  $('sound').setAttribute('aria-pressed',String(sound));
  if(sound)tone(660);else audio?.suspend().catch(()=>{});
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else refreshDailyButton();});
window.addEventListener('blur',()=>pause());
window.addEventListener('keydown',e=>{
  if(ad)return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)||(e.key===' '&&mode==='play'))e.preventDefault();
  if(e.key==='Escape'){if(aim){aim=null;hud();}else if(mode==='pause')resume();else pause();}
  if(e.key.toLowerCase()==='r'&&mode==='play')restartHole();
});
window.addEventListener('wheel',e=>{
  if(ad)return;
  const card=e.target.closest?.('.card');
  const canScroll=card&&(e.deltaY<0?card.scrollTop>0:card.scrollTop+card.clientHeight<card.scrollHeight);
  if(!canScroll)e.preventDefault();
},{passive:false});
class Course extends Phaser.Scene {
  create(){
    this.water=this.add.graphics();this.terrain=this.add.graphics();this.g=this.add.graphics();
    this.drawnLevel=null;this.trail=[];this.waterTime=-1000;ready=true;
    const canvas=this.game.canvas;
    const point=e=>{const r=canvas.getBoundingClientRect();return {x:((e.clientX-r.left)*view.width/r.width-view.x)/view.scale,y:((e.clientY-r.top)*view.height/r.height-view.y)/view.scale};};
    const cancel=()=>{aim=null;hud();};
    canvas.addEventListener('pointerdown',e=>{
      if(mode!=='play'||state.moving||ad||aim||e.button!==0)return;
      const p=point(e);
      if(Math.hypot(p.x-state.x,p.y-state.y)>55)return;
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      aim={id:e.pointerId,start:p,end:p};hud();
    });
    canvas.addEventListener('pointermove',e=>{if(aim?.id===e.pointerId){aim.end=point(e);hud();}});
    canvas.addEventListener('pointerup',e=>{
      if(aim?.id!==e.pointerId)return;
      const {dx,dy}=pullVector(aim.start,point(e));aim=null;
      if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
      if(mode==='play'&&!ad&&shoot(state,dx,dy))tone(260);
      hud();
    });
    canvas.addEventListener('pointercancel',cancel);
    canvas.addEventListener('lostpointercapture',cancel);
    window.addEventListener('resize',cancel);
    // CSS grid can resize the parent before Phaser's periodic scale check runs.
    const resize=new ResizeObserver(()=>{
      const r=canvas.parentElement.getBoundingClientRect();
      if(r.width>0&&r.height>0){
        cancel();this.scale.resize(Math.floor(r.width),Math.floor(r.height));
        view=courseView(currentLevel(),this.scale.width,this.scale.height);
        this.g.setPosition(view.x,view.y).setScale(view.scale);
        this.terrain.setPosition(view.x,view.y).setScale(view.scale);
        this.waterTime=-1000;
      }
    });
    resize.observe(canvas.parentElement);
    this.events.once('shutdown',()=>resize.disconnect());
    canvas.setAttribute('aria-label','Mini golf course. Drag backward from the ball and release to putt. Pull farther for more power.');
    canvas.setAttribute('role','img');
    loadingFinished();title();
  }
  update(time,delta){
    const level=currentLevel();
    const dt=Math.min(delta/1000,.05);
    if(mode==='play'&&!ad){
      accumulator+=dt;
      while(accumulator>=1/120){
        const events=step(state,level);accumulator-=1/120;
        for(const e of events){
          if(e==='bounce'||e==='bumper')tone(190,.035);
          if(e==='fall'){tone(100,.18);spray(state.splash,0x8feaff);}
          if(e==='sand'){tone(145,.12);spray(state,0xffd17d);}
          if(e==='win'){finish();break;}
          if(e==='rest'||e==='fall')hud();
        }
        if(mode!=='play')break;
      }
    }
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}
    particles=particles.filter(p=>p.life>0);
    view=courseView(level,this.scale.width,this.scale.height);
    const cue=$('gesture');
    cue.hidden=reduced||mode!=='play'||index!==0||state.shots>0||!!saved[0]||!!aim||ad;
    if(!cue.hidden){
      cue.style.left=(view.x+state.x*view.scale-12)+'px';
      cue.style.top=(view.y+state.y*view.scale-4)+'px';
      cue.style.setProperty('--pull-distance',Math.min(48,60*view.scale)+'px');
    }
    this.g.setPosition(view.x,view.y).setScale(view.scale);
    this.terrain.setPosition(view.x,view.y).setScale(view.scale);
    if(this.drawnLevel!==level){drawTerrain(this.terrain,level);this.drawnLevel=level;this.trail=[];this.waterTime=-1000;}
    if(this.waterTime<0||(!reduced&&time-this.waterTime>100)){
      drawWater(this.water,this.scale.width,this.scale.height,themes[level.themeIndex],time,reduced);this.waterTime=time;
    }
    if(state.moving&&mode==='play'&&!ad){this.trail.push({x:state.x,y:state.y});if(this.trail.length>9)this.trail.shift();}
    else this.trail=[];
    drawCourse(this.g,level,index,state,aim,particles,time,reduced,player,this.trail);
  }
}
setIcon('sound','VolumeX');setIcon('pause','Pause');setIcon('retry','RotateCcw');
$('brand-mark').innerHTML=icon('FlagTriangleRight');
$('gesture').innerHTML=icon('Hand');
title();
initPlatform(muted=>{
  platformMuted=muted;
  if(muted)audio?.suspend().catch(()=>{});
  else if(sound&&mode==='play'&&!ad)audio?.resume().catch(()=>{});
}).then(()=>new Phaser.Game({
  type:Phaser.AUTO,parent:'canvas',width:600,height:650,backgroundColor:'#93c8dc',banner:false,
  scale:{mode:Phaser.Scale.RESIZE},
  scene:Course,render:{antialias:true},audio:{noAudio:true}
}));
// Automation controls must never ship in a portal submission.
if(import.meta.env.VITE_POKI!=='true'&&import.meta.env.MODE!=='crazygames'&&import.meta.env.MODE!=='crazygames-rewarded'){
const context=document.modelContext;
if(context?.registerTool)try{
  context.registerTool({name:'get_bankshot_room',description:'Read golf hole, strokes, player, and ball state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},
    execute:()=>({room:index+1,name:levels[index].name,shots:state.shots,mode,moving:state.moving,puck:{x:state.x,y:state.y},adPending:ad,aiming:!!aim,player:player+1,players:playerCount,firstScore,matchScores,view})});
  context.registerTool({name:'start_bankshot_room',description:'Start a mini golf hole from 1 to '+levels.length+'.',inputSchema:{type:'object',properties:{room:{type:'integer',minimum:1,maximum:levels.length}},required:['room'],additionalProperties:false},
    execute:async input=>{if(!Number.isInteger(input.room)||input.room<1||input.room>levels.length)throw new Error('Choose a hole from 1 to '+levels.length+'.');if(ad)throw new Error('Wait for the transition.');await loadRoom(input.room-1);return {room:index+1,mode};}});
}catch{}
}
