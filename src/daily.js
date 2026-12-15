import {levels} from './levels.js';
import {BOUNDS} from './physics.js';

const pins=[[9,0],[0,9],[-9,0],[0,-9]];
const dateLabel=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'});

// Count local calendar days without adding or losing an hour at DST changes.
export function dayNumber(date=new Date()){
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
}

export function dailyChallenge(date=new Date()){
  const day=dayNumber(date);
  // 13 is coprime to 36, so every fairway appears once per rotation.
  const index=day*13%levels.length;
  const base=levels[index];
  const [dx,dy]=pins[Math.floor(day/levels.length)%pins.length];
  const mirror=x=>BOUNDS.left+BOUNDS.right-x;
  const rect=r=>({...r,x:mirror(r.x)-r.w});
  const circle=c=>({...c,x:mirror(c.x)});
  const level={
    ...base,
    start:[mirror(base.start[0]),base.start[1]],
    goal:[mirror(base.goal[0])+dx,base.goal[1]+dy],
    tiles:base.tiles.map(rect),walls:base.walls.map(rect),
    bumpers:base.bumpers.map(circle),hazards:base.hazards.map(circle),
    sand:base.sand?.map(circle),
    // Keep travel amplitudes positive; the slider oscillates around its center.
    slider:base.slider&&circle(base.slider)
  };
  return {day,index,level,label:dateLabel.format(date)};
}
