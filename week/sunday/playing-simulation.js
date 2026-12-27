// محاكاة لعب الأحد (خلفية القسم في الصفحة الرئيسية) — القطع تنزل وتتمسح وحدها
(window.WeekSim=window.WeekSim||{}).sun=function(canvas){
const g=canvas.getContext('2d'),COLS=14,ROWS=5,S=88;
canvas.width=1344;canvas.height=440;
const COL=['#f5234a','#0795f5','#0cc955','#ffc400','#ad1ff0','#ff7200'];
const SHAPES=['11','1/1','111','1/1/1','1111','11/11','10/11','11/01','010/111','111/010','110/011','111/111'].map(s=>s.split('/').flatMap((r,y)=>[...r].flatMap((v,x)=>v==='1'?[[x,y]]:[])));
const OX=(1344-COLS*S)/2,OY=0;
let board,piece,flash=[],clock=0,last=0,raf,off=false;
// تبدأ بلوحة نصها مليان حتى يظهر اللعب من أول لحظة
const empty=()=>Array.from({length:ROWS},(_,y)=>Array.from({length:COLS},(_,x)=>(x*7+y*3)%5<2&&y>0?COL[(x+y)%6]:null));
const fits=(c,x,y)=>c.every(([a,b])=>x+a<COLS&&y+b<ROWS&&!board[y+b][x+a]);
function next(){
  const cells=SHAPES[Math.random()*SHAPES.length|0],spots=[];
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(fits(cells,x,y)){
    // يفضّل الأماكن اللي تقرّب الصف أو العمود من الاكتمال
    const score=cells.reduce((s,[a,b])=>s+board[y+b].filter(Boolean).length+board.filter(r=>r[x+a]).length,0)/cells.length;
    spots.push({x,y,score:score+y*.3+Math.random()});
  }
  if(!spots.length){board=empty();return next()}
  spots.sort((a,b)=>b.score-a.score);
  piece={cells,...spots[0],color:COL[Math.random()*6|0],t:0};
}
function block(x,y,color){g.fillStyle=color;g.beginPath();g.roundRect(x+3,y+3,S-6,S-6,12);g.fill();g.fillStyle='#ffffff40';g.beginPath();g.roundRect(x+12,y+10,S-24,S*.3,8);g.fill()}
function loop(now){
  if(off)return;const dt=Math.min(.03,(now-(last||now))/1000);last=now;clock+=dt;piece.t+=dt;
  if(piece.t>.8){
    piece.cells.forEach(([a,b])=>board[piece.y+b][piece.x+a]=piece.color);
    const rows=board.map((r,i)=>r.every(Boolean)?i:-1).filter(i=>i>=0),cols=[...Array(COLS).keys()].filter(x=>board.every(r=>r[x]));
    rows.forEach(y=>board[y].forEach((_,x)=>flash.push({x,y,life:.4})));cols.forEach(x=>board.forEach((_,y)=>flash.push({x,y,life:.4})));
    flash.forEach(f=>board[f.y][f.x]=null);next();
  }
  g.fillStyle='#1b3683';g.fillRect(0,0,1344,440);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    g.fillStyle='#111f48';g.fillRect(OX+x*S+2,OY+y*S+2,S-4,S-4);
    if(board[y][x]){block(OX+x*S,OY+y*S,board[y][x]);
      const p=(clock+4-(x+y)*.08)%4;if(p<.4){g.fillStyle=`rgba(255,255,255,${.5*Math.sin(p/.4*Math.PI)})`;g.fillRect(OX+x*S+3,OY+y*S+3,S-6,S-6)}}
  }
  const k=Math.min(1,piece.t/.6),e=1-(1-k)**3;
  piece.cells.forEach(([a,b])=>block(OX+(piece.x+a)*S+(1-e)*(1150-OX-piece.x*S),OY+(piece.y+b)*S+(1-e)*(-200-OY-piece.y*S),piece.color));
  flash=flash.filter(f=>(f.life-=dt)>0);
  for(const f of flash){g.fillStyle=`rgba(255,240,180,${f.life*2.2})`;g.fillRect(OX+f.x*S,OY+f.y*S,S,S)}
  raf=requestAnimationFrame(loop);
}
board=empty();next();raf=requestAnimationFrame(loop);
return()=>{off=true;cancelAnimationFrame(raf)};
};
