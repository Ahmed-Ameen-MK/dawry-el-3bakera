// محاكاة لعب الإثنين (خلفية القسم في الصفحة الرئيسية) — طيارة تعدي فوق المدينة وتضرب الدبابات
(window.WeekSim=window.WeekSim||{}).mon=function(canvas){
const g=canvas.getContext('2d'),W=1344,H=440,TH=152,RD=44;
canvas.width=W;canvas.height=H;
const load=n=>{const i=new Image();i.src='/week/monday/assets/'+n+'?v=4';return i};
const tiles='abcdhil'.split('').map(n=>load('tile_'+n+'.webp')),tank=load('tank.png');
const STEP=284+RD,ROW=TH+RD;
let raf,off=false,last=0,x=0,target=null,boom=null,marks=[],wait=1;
function loop(now){
  if(off)return;const dt=Math.min(.04,(now-(last||now))/1000);last=now;x+=60*dt;
  g.fillStyle='#535d61';g.fillRect(0,0,W,H);
  const first=Math.floor(x/STEP);
  for(let c=first;c<first+6;c++)for(let r=0;r<3;r++){const i=tiles[(c*3+r*2)%tiles.length];if(i.complete&&i.width)g.drawImage(i,c*STEP+RD-x,r*ROW+RD-60,284,TH)}
  const roadY=ROW+RD/2-60;
  if(!target&&!boom&&(wait-=dt)<0)target={x:x+W+30};
  for(const m of marks){g.fillStyle='#0e0a08cc';g.beginPath();g.arc(m-x,roadY,30,0,7);g.fill()}
  marks=marks.filter(m=>m-x>-40);
  if(target){
    if(tank.complete&&tank.width){g.save();g.translate(target.x-x,roadY);g.rotate(Math.PI/2);g.drawImage(tank,-tank.width/4,-tank.height/4,tank.width/2,tank.height/2);g.restore()}
    if(target.x-x<=W/2){marks.push(target.x);boom={x:target.x,t:0};target=null}
  }
  if(boom){
    boom.t+=dt;const k=boom.t/.8;
    if(k>=1){boom=null;wait=1.2}
    else{g.globalAlpha=1-k;for(let i=0;i<14;i++){const a=i*2.4,d=k*(30+i*5);g.fillStyle=['#ffe58a','#ff8a1e','#c9280e'][i%3];g.beginPath();g.arc(boom.x-x+Math.cos(a)*d,roadY+Math.sin(a)*d,22*(1-k*.5),0,7);g.fill()}g.globalAlpha=1}
  }
  g.strokeStyle='#d6f5dc';g.lineWidth=3;g.beginPath();g.arc(W/2,roadY,62,0,7);g.stroke();
  g.strokeStyle='#ff8f7a';g.beginPath();g.arc(W/2,roadY,36,0,7);g.stroke();
  raf=requestAnimationFrame(loop);
}
raf=requestAnimationFrame(loop);
return()=>{off=true;cancelAnimationFrame(raf)};
};
