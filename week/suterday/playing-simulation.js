// محاكاة لعب السبت (خلفية القسم في الصفحة الرئيسية) — الثعلب يجري ويقفز وحده
(window.WeekSim=window.WeekSim||{}).sat=function(canvas){
const g=canvas.getContext('2d'),base='/week/suterday/assets/',img={};
canvas.width=1344;canvas.height=756;
const names='bg.jpg coin.png pillar.png pillar2.png island.png cloud1.png cloud2.png cloud3.png tail.png body.png handF.png handB.png bootF.png bootB.png'.split(' ');
const W={island:346,pillar:188,pillar2:177},SPEED=300;
let fox={x:100,y:500,vy:0,ground:true},P=[{x:0,y:500,ty:'island'}],coins=[],t=0,last=0,raf,off=false;
// الثعلب: الذراع والرجل قطعة واحدة بمفاصل دائرية حتى لا يظهر أي قص
function limb(pts,w,colors){
  g.lineCap=g.lineJoin='round';
  const line=(a,b,width,color)=>{g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=width;g.strokeStyle=color;g.stroke()};
  for(let i=0;i<2;i++)line(pts[i],pts[i+1],w+5,'#3b2a1e');
  for(let i=0;i<2;i++)line(pts[i],pts[i+1],w,colors[i]);
}
const at=([x,y],len,a)=>[x+Math.sin(a)*len,y+Math.cos(a)*len],mix=(a,b,u)=>a+(b-a)*u;
// u: من 0 (الرجل للخلف) إلى 1 (الرجل للأمام)، lift: ثني الركبة وهي راجعة للأمام
function leg(hip,u,lift,far){
  const knee=at(hip,19,mix(-.85,1.05,u)),a=mix(-1.4,.4,u)-lift*.7,ankle=at(knee,18,a);
  limb([hip,knee,ankle],19,far?['#8a7350','#8a7350']:['#b59a6e','#b59a6e']);
  const [n,px,py]=far?['bootB',76,175]:['bootF',147,169];
  g.save();g.translate(...ankle);g.rotate(far?-(a+.95)*.8:-(a-.4)*.8);g.drawImage(img[n],-px,-py);g.restore();
}
// u: من 0 (الذراع للخلف) إلى 1 (الذراع للأمام)
function arm(shoulder,u,far){
  const a=far?mix(-1.75,-.35,u):mix(.25,1.95,u),elbow=at(shoulder,15,a),wrist=at(elbow,17,a+.35);
  limb([shoulder,elbow,wrist],13,['#cdb891','#e8943f']);
  const [n,px,py,rest]=far?['handB',73,111,-1.4]:['handF',180,108,2];
  g.save();g.translate(...wrist);g.rotate(rest-(a+.35));g.drawImage(img[n],-px,-py);g.restore();
}
function drawFox(){
  const run=fox.ground,k=t*300/26,s=run?Math.sin(k):1,c=run?Math.cos(k):0,u=(s+1)/2;
  g.save();g.translate(fox.x-108,fox.y-198-(run?s*s*11:0)); // وهو فاتح رجليه يكون ناطط
  g.save();g.translate(78,152);g.rotate(Math.sin(t*(run?14:4))*.12);g.translate(-78,-152);
  limb([[52,150],[70,153],[92,152]],24,['#e8943f','#e8943f']);g.drawImage(img.tail,0,0);g.restore();
  leg([104,152],1-u,Math.max(0,-c),true);leg([122,153],u,Math.max(0,c),false);
  g.drawImage(img.body,0,0);
  arm([93,109],1-u,true);arm([154,113],u,false);
  g.restore();
}
function extend(){
  while(P[P.length-1].x<fox.x+1800){
    const l=P[P.length-1],a=l.x+W[l.ty],x=a+130,y=460+Math.random()*60;
    P.push({x,y,ty:['pillar','pillar2','island'][Math.random()*3|0]});
    for(let k=0;k<3;k++)coins.push({x:a+65*k,y:Math.min(l.y,y)-(k==1?150:100)});
  }
}
function loop(now){
  if(off)return;const dt=Math.min(.03,(now-(last||now))/1000);last=now;t+=dt;extend();
  const p=P.find(p=>fox.x<=p.x+W[p.ty]+10&&fox.x>=p.x-60);
  if(fox.ground&&p&&fox.x>p.x+W[p.ty]-25){fox.vy=-800;fox.ground=false}
  fox.x+=SPEED*dt;const old=fox.y;fox.vy+=2100*dt;fox.y+=fox.vy*dt;fox.ground=false;
  for(const q of P)if(fox.x>q.x-12&&fox.x<q.x+W[q.ty]+12&&fox.vy>=0&&old<=q.y+2&&fox.y>=q.y){fox.y=q.y;fox.vy=0;fox.ground=true}
  if(fox.y>750){const q=P.find(q=>q.x>fox.x)||P[0];fox.x=q.x+10;fox.y=q.y;fox.vy=0}
  coins=coins.filter(c=>c.x>fox.x-600&&Math.hypot(c.x-fox.x,c.y-(fox.y-80))>75);
  while(P.length>2&&P[0].x+400<fox.x-500)P.shift();
  g.drawImage(img.bg,0,0);
  [[208,55,9],[852,72,6],[444,222,12]].forEach(([x,y,v],i)=>{const c=img['cloud'+(i+1)],span=1344+c.width;g.drawImage(c,((x+c.width-t*v)%span+span)%span-c.width,y)});
  g.save();g.translate(420-fox.x,0);
  for(const q of P)g.drawImage(img[q.ty],q.x,q.y-(q.ty==='island'?20:18));
  for(const c of coins)g.drawImage(img.coin,c.x-25,c.y-29);
  drawFox();g.restore();raf=requestAnimationFrame(loop);
}
const state='play';
Promise.all(names.map(f=>new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=no;i.src=base+f;img[f.split('.')[0]]=i}))).then(()=>{if(!off)raf=requestAnimationFrame(loop)}).catch(()=>{});
return()=>{off=true;cancelAnimationFrame(raf)};
};
