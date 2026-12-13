export const CELL = 72, ORIGIN = [84, 73];

// The same tile boundaries drive both the drawn rails and ball collisions.
function course(name, par, rows, obstacles = [], ponds = []) {
  const tiles = [], walls = [];
  let start, goal;
  const on = (x,y) => y >= 0 && y < rows.length && x >= 0 && x < 6 && rows[y][x] !== '.';
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const px = ORIGIN[0] + x * CELL, py = ORIGIN[1] + y * CELL;
    tiles.push({ x:px, y:py, w:CELL, h:CELL });
    if (ch === 'T') start = [px + CELL/2, py + CELL/2];
    if (ch === 'H') goal = [px + CELL/2, py + CELL/2];
    if (!on(x,y-1)) walls.push({x:px-4,y:py-4,w:CELL+8,h:8});
    if (!on(x,y+1)) walls.push({x:px-4,y:py+CELL-4,w:CELL+8,h:8});
    if (!on(x-1,y)) walls.push({x:px-4,y:py-4,w:8,h:CELL+8});
    if (!on(x+1,y)) walls.push({x:px+CELL-4,y:py-4,w:8,h:CELL+8});
  }));
  const circles = items => items.map(([x,y,r]) => ({x:ORIGIN[0]+(x+.5)*CELL,y:ORIGIN[1]+(y+.5)*CELL,r}));
  if (!start || !goal) throw new Error('Missing tee or cup: ' + name);
  return {name,par,start,goal,tiles,walls,bumpers:circles(obstacles),hazards:circles(ponds)};
}

export const levels = [
  course('The first putt',2,[
    '......','..H#..','..##..','..##..','..##..','..T#..','......']),
  course('Dogleg right',3,[
    '......','.###H.','.####.','.##...','.##...','.T#...','......']),
  course('The horseshoe',3,[
    '......','.####.','.####.','.#..#.','.#..#.','.T..H.','......']),
  course('Off the bank',3,[
    '......','.###H.','.####.','...##.','.####.','.T###.','......']),
  course('Split decision',3,[
    '..#H..','.####.','.##...','.##...','.##...','.##T..','......'],[[1.5,2,18]]),
  course('The chicane',4,[
    '....H.','..###.','..#...','..###.','....#.','.T###.','......']),
  course('Two ways round',3,[
    '..#H..','.####.','.####.','.####.','.####.','..T#..','......'],[[2.5,2.5,36]]),
  course('The inside line',4,[
    '......','.####.','.H###.','...##.','...##.','.T###.','......']),
  course('Three cushions',4,[
    '.H....','.####.','....#.','.####.','.#....','.T....','......']),
  course('Pond side',4,[
    '..#H..','.####.','.####.','.####.','.####.','..T#..','......'],[],[[2.5,2.5,28]]),
  course('The elbow',4,[
    '.H#...','.##...','.####.','.####.','...##.','...T#.','......'],[[2.5,2.5,20]]),
  course('Long way home',4,[
    '.H....','.####.','...##.','.####.','.##...','.T....','......']),
  course('Narrow margins',5,[
    '....H.','.####.','.#....','.####.','....#.','.T###.','......']),
  course('Bumper run',4,[
    '..#H..','.####.','.####.','.####.','.####.','..T#..','......'],[[1.5,1.7,21],[3.5,3.2,21]]),
  course('Water crossing',4,[
    '.##H#.','.####.','..##..','.####.','.####.','.T###.','......'],[],[[2.5,3.5,22]]),
  course('The switchback',5,[
    '.H###.','....#.','..###.','..#...','..###.','.T###.','......']),
  course('Around the island',5,[
    '.####.','.H.##.','.####.','.##...','.####.','.T###.','......'],[[3.5,4.5,20]]),
  course('The final bend',5,[
    '...H#.','.####.','.###..','.####.','...##.','.T###.','......'],[[2.5,1,17]],[[3.5,4,15]]),
  course('Twin lagoons',4,[
    '..H#..','.####.','.####.','.####.','.####.','..T#..','......'],[],[[1.5,2,20],[3.5,3.4,20]]),
  course('Harbor hook',4,[
    '.H###.','.####.','...##.','...##.','.####.','.T###.','......'],[],[[3.5,2.5,16]]),
  course('Cross current',4,[
    '..#H..','..##..','.####.','.####.','..##..','..T#..','......'],[[2.5,2.5,24]]),
  course('Canal bends',5,[
    '.###H.','.#....','.####.','....#.','.####.','.T....','......']),
  course('Narrow crossing',4,[
    '.##H#.','.####.','...#..','...#..','.####.','.T###.','......'],[],[[1.5,4.5,19]]),
  course('Lighthouse loop',5,[
    '.H###.','.##.#.','.##.#.','.##.#.','.####.','.T###.','......'],[[2,4.5,18]]),
  course('Evening tee',4,[
    '.##H#.','.####.','.##...','.####.','.####.','...T#.','......'],[],[[2.8,3.5,17]]),
  course('Bumper boulevard',5,[
    '.###H.','.####.','.####.','.####.','.####.','.T###.','......'],[[1.6,1.6,19],[3.4,2.8,19],[1.7,4,19]]),
  course('Ribbon run',5,[
    '...#H.','...#..','.###..','.#....','.####.','....#.','.T###.']),
  course('Crescent bend',4,[
    '.##H..','.##...','.##...','.##...','.####.','.####.','...T#.'],[[2.5,4.5,22]]),
  course('Quiet waters',5,[
    '.##H#.','.####.','.####.','.####.','.####.','.####.','.T##..'],[],[[1.6,2,24],[3.4,4,23]]),
  course('The weave',6,[
    '.H###.','....#.','..###.','..#...','.##...','.#....','.T....']),
  course('Ring road',5,[
    '.####.','.H.##.','.#.##.','.#.##.','.#.##.','.####.','.T##..']),
  course('Slalom lane',5,[
    '..#H..','.####.','.####.','.####.','.####.','.####.','..T#..'],[[2,1.4,24],[3,2.9,24],[2,4.4,24]]),
  course('Tucked away',5,[
    '......','.####.','.##H#.','.##...','.####.','...##.','.T###.'],[],[[1.5,1.5,16]]),
  course('Double dogleg',5,[
    '.H#...','.##...','.####.','.####.','...##.','.####.','.T###.'],[[2.5,2.5,19]]),
  course('The final approach',6,[
    '..#H#.','.####.','.####.','.###..','.####.','.####.','.T###.'],[[2.5,2.4,22]],[[1.5,4.5,19],[3.5,1,16]]),
  course('Victory lap',6,[
    '.####.','.##.#.','.##H#.','.#..#.','.####.','.##...','.T#...'],[[3,4,16]])
].map((level,index)=>({...level,themeIndex:Math.floor(index/12)}));

// Small, avoidable hazards introduce shot planning before the mixed late courses.
const challenges = {
  5: {sand:[[1.5,3.5,26]]},
  7: {sand:[[3.7,3.8,24]]},
  11: {sand:[[1.5,1.1,24]]},
  14: {sand:[[2.5,4,28]]},
  15: {sand:[[3.3,1,26]]},
  19: {sand:[[2.5,2.7,24]]},
  21: {sand:[[2.5,4,23]]},
  24: {sand:[[3.5,4.5,24]]},
  26: {sand:[[3.5,4.4,27]],hazards:[[3.6,1.2,20]]},
  29: {sand:[[2.5,3,28]],bumpers:[[3.5,1,18]]},
  32: {sand:[[1.5,3,24]],hazards:[[3.7,4.7,19]]},
  35: {sand:[[2.5,3.7,25]],bumpers:[[3.7,4.8,18]]},
  36: {sand:[[1.5,1,25],[1.5,4.2,23]]}
};
for (const [hole,features] of Object.entries(challenges)) {
  const level=levels[Number(hole)-1];
  for (const [kind,items] of Object.entries(features)) {
    level[kind]=[...(level[kind]??[]),...items.map(([x,y,r])=>({
      x:ORIGIN[0]+(x+.5)*CELL,y:ORIGIN[1]+(y+.5)*CELL,r
    }))];
  }
}

// Slide along the long axis. Each run leaves a permanent bypass on one side.
for(const [hole,x,y,vertical,period] of [
  [8,2.8,1.25,true,4.2],
  [17,2.5,4.25,true,3.8],
  [21,2.25,1,false,3.5],
  [28,1.25,2.4,false,3.2],
  [31,3.25,2.5,false,3],
  [34,2.5,5.15,true,2.8]
]){
  levels[hole-1].slider={
    x:ORIGIN[0]+(x+.5)*CELL,y:ORIGIN[1]+(y+.5)*CELL,
    w:vertical?12:40,h:vertical?40:12,dx:vertical?0:17,dy:vertical?17:0,period
  };
}
