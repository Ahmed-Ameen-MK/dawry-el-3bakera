// محاكاة لعب الثلاثاء (خلفية القسم في الصفحة الرئيسية) — ركلات جزاء
(window.WeekSim=window.WeekSim||{}).tue=function(canvas){
const g=canvas.getContext('2d'),W=1344,H=440;canvas.width=W;canvas.height=H;
const fans=Array.from({length:620},(_,i)=>[(i*197)%W,8+(i*61)%92,['#e5484d','#ffd45e','#22d3ee','#fff','#9b6bff'][i%5],i%7]);
const shots=[[-175,-95],[170,-40],[-60,-105],[190,-100],[30,-20]];
let raf,off=false,start=0,n=0;
const line=(a,b,c,d,w,col)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
function man(x,y,shirt,swing,rot){
  g.save();g.translate(x,y);g.rotate(rot);
  line(-4,-30,-12-swing*4,8,10,'#d9a57c');line(4,-30,12+swing*26,8-Math.max(0,swing)*16,10,'#d9a57c');
  line(0,-34,0,-72,26,shirt);line(-10,-66,-30,-44-swing*14,8,shirt);line(10,-66,30,-44+swing*14,8,shirt);
  g.fillStyle='#d9a57c';g.beginPath();g.arc(0,-90,13,0,7);g.fill();g.restore();
}
function loop(now){
  if(off)return;start=start||now;let t=(now-start)/1000;
  if(t>3){start=now;t=0;n=(n+1)%shots.length}
  const [sx,sy]=shots[n],run=Math.min(1,t/.8),fly=Math.max(0,Math.min(1,(t-.8)/.8)),goal=n%3!==2;
  g.fillStyle='#14193a';g.fillRect(0,0,W,110);
  for(const [x,y,c,p] of fans){g.fillStyle=c;g.beginPath();g.arc(x,y+(fly===1&&goal?Math.sin(now/90+p)*4:0),4,0,7);g.fill()}
  for(let i=0;i<8;i++){g.fillStyle=i%2?'#2f7d2c':'#3a9134';g.fillRect(0,110+i*42,W,43)}
  g.fillStyle='#0a1f5c';g.fillRect(0,108,W,26);g.fillStyle='#ffc53d';g.font='900 18px Cairo,sans-serif';g.textAlign='center';
  for(let x=130;x<W;x+=270)g.fillText('دوري العباقرة',x,128);
  g.save();g.globalAlpha=.35;for(let x=452;x<=892;x+=22)line(x,62,x,212,1,'#fff');for(let y=62;y<=212;y+=18)line(452,y,892,y,1,'#fff');g.restore();
  line(452,212,452,60,8,'#fff');line(452,60,892,60,8,'#fff');line(892,60,892,212,8,'#fff');line(120,212,1224,212,3,'#fff');
  const dive=Math.min(1,Math.max(0,(t-.9)/.6)),dir=(goal?-1:1)*Math.sign(sx);
  man(672+dir*130*dive,208-55*Math.sin(dive*2.4),'#ffd400',0,dir*1.2*dive);
  man(560+55*run,430-30*run,'#c8102e',t<.65?Math.sin(t*16)*.5:Math.max(0,1-(t-.65)*2),0);
  let bx=672+sx*fly,by=390+(110+sy-390+40)*fly-70*Math.sin(fly*Math.PI);
  const r=17-7*fly;g.fillStyle='#fff';g.beginPath();g.arc(bx,by,r,0,7);g.fill();g.fillStyle='#111';g.beginPath();g.arc(bx+Math.cos(t*9)*r*.2,by+Math.sin(t*9)*r*.2,r*.38,0,7);g.fill();
  if(fly===1){g.font='900 52px Cairo,sans-serif';g.fillStyle=goal?'#ffd45e':'#fff';g.fillText(goal?'GOOOL!':'صدّة!',672,175)}
  raf=requestAnimationFrame(loop);
}
raf=requestAnimationFrame(loop);
return()=>{off=true;cancelAnimationFrame(raf)};
};
