const $=i=>document.getElementById(i),g=$('c').getContext('2d');
const img={};const load=Promise.all('bg.jpg water.png cloud1.png cloud2.png cloud3.png tail.png pillar.png pillar2.png island.png flag.png chest.png sign.png cliff.png coin.png body.png handF.png handB.png bootF.png bootB.png'.split(' ').map(f=>new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=no;i.src='assets/'+f;img[f.split('.')[0]]=i})));
// السبت بتوقيت القاهرة، والوقت من السيرفر حتى لا ينفع تغيير ساعة الجهاز
async function isSaturday(){
  if(['localhost','127.0.0.1',''].includes(location.hostname))return true; // للتجربة المحلية فقط
  const r=await fetch(location.href,{method:'HEAD',cache:'no-store'});
  const now=new Date(Date.parse(r.headers.get('date'))+1000*(+r.headers.get('age')||0));
  return new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'Africa/Cairo'}).format(now)==='Saturday';
}
// الأدمن يدخل أي يوم: نفس فحص لوحة الإدارة (genius_user ثم status من قاعدة البيانات)
async function isAdmin(){
  try{
    const u=JSON.parse(localStorage.getItem('genius_user')||'null');if(!u||!u.id)return false;
    const key='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNwYmJ0c3JhYm9ocWFzcHF6c3BoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNTk4ODEsImV4cCI6MjA5MzYzNTg4MX0.SfgtGV2RpvmpthbR9D036bXWJZdBkDQFrUJbqsOjHsI';
    const r=await fetch('https://spbbtsrabohqaspqzsph.supabase.co/rest/v1/system?id=eq.'+encodeURIComponent(u.id)+'&select=status',{headers:{apikey:key,Authorization:'Bearer '+key},cache:'no-store'});
    const d=await r.json();return d?.[0]?.status==='admin';
  }catch{return false}
}
// طريق لا نهائي: كل دقيقة تزيد السرعة، والوصول بعد 5 دقائق
const WIN=300,W={island:346,pillar:188,pillar2:177},rnd=(a,b)=>a+Math.random()*(b-a);
let fox,P,coins,cam,score,time,goal,state='wait',t=0,buf=0;
const speed=()=>260+30*Math.min(4,Math.floor(time/60));
function extend(){
  while(!goal&&P[P.length-1].x<fox.x+1800){
    const l=P[P.length-1],a=l.x+W[l.ty],x=a+speed()*rnd(.36,.5),y=Math.max(450,Math.min(530,l.y+rnd(-35,35)));
    const ty=time>=WIN?'island':['pillar','pillar2','island'][Math.random()*3|0];
    const p={x,y,ty};P.push(p);if(time>=WIN)goal=p;
    for(let k=0;k<3;k++)coins.push({x:a+(x-a)*k/2,y:Math.min(l.y,y)-(k==1?150:100)});
  }
}
function reset(){time=score=buf=0;cam=-320;goal=null;coins=[];P=[{x:0,y:500,ty:'island'},{x:450,y:500,ty:'island'}];fox={x:100,y:500,vy:0,ground:true,coyote:0};extend()}
function jump(){if(state==='play')buf=.12}
function end(text,btn){state='wait';$('txt').textContent=text;$('go').textContent=btn;$('go').hidden=!btn;$('msg').hidden=false}
function update(dt){
  time+=dt;buf-=dt;
  if(buf>0&&fox.coyote>0){fox.vy=-850;fox.coyote=buf=0}
  fox.x+=speed()*dt;const old=fox.y;fox.vy+=2100*dt;fox.y+=fox.vy*dt;fox.ground=false;fox.coyote-=dt;
  for(const p of P)if(fox.x>p.x-12&&fox.x<p.x+W[p.ty]+12&&fox.vy>=0&&old<=p.y+2&&fox.y>=p.y){fox.y=p.y;fox.vy=0;fox.ground=true;fox.coyote=.12}
  if(fox.y>850){reset();return} // السقوط: العملات ترجع صفر واللعبة من الأول
  coins=coins.filter(c=>c.x>fox.x-600&&(Math.hypot(c.x-fox.x,c.y-(fox.y-80))>75||!++score));
  extend();while(P.length>2&&P[0].x+400<fox.x-500)P.shift();
  cam=fox.x-420;
  if(goal&&fox.ground&&fox.x>goal.x+150)end('مبروك! صمدت 5 دقائق ووصلت للكنز، وجمعت '+score+' عملة','العب مرة ثانية');
}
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
  const run=fox.ground&&state==='play',k=t*speed()/26,s=run?Math.sin(k):1,c=run?Math.cos(k):0,u=(s+1)/2;
  g.save();g.translate(fox.x-108,fox.y-198-(run?s*s*11:0)); // وهو فاتح رجليه يكون ناطط
  g.save();g.translate(78,152);g.rotate(Math.sin(t*(run?14:4))*.12);g.translate(-78,-152);
  limb([[52,150],[70,153],[92,152]],24,['#e8943f','#e8943f']);g.drawImage(img.tail,0,0);g.restore();
  leg([104,152],1-u,Math.max(0,-c),true);leg([122,153],u,Math.max(0,c),false);
  g.drawImage(img.body,0,0);
  arm([93,109],1-u,true);arm([154,113],u,false);
  g.restore();
}
function draw(){
  g.drawImage(img.bg,0,0);
  // الغيم يتحرك ببطء
  [[208,55,9],[852,72,6],[444,222,12]].forEach(([x,y,v],i)=>{const c=img['cloud'+(i+1)],span=1344+c.width;g.drawImage(c,((x+c.width-t*v)%span+span)%span-c.width,y)});
  g.save();g.translate(-cam,0);
  for(const p of P){const i=img[p.ty];g.drawImage(i,p.x,p.y-(p.ty==='island'?20:18),W[p.ty],i.height)}
  if(goal){g.drawImage(img.flag,goal.x+40,goal.y-148);g.drawImage(img.chest,goal.x+165,goal.y-55);g.drawImage(img.sign,goal.x+260,goal.y-75)}
  for(const c of coins){const s=Math.abs(Math.cos(t*3+c.x))*.6+.4;g.drawImage(img.coin,c.x-25*s,c.y-29+Math.sin(t*4+c.x)*5,51*s,58)}
  drawFox();
  g.restore();
  for(const [y,v,a] of [[640,30,1],[668,-45,.7]]){g.globalAlpha=a;const o=((t*v-cam)%1344+1344)%1344,h=y+Math.sin(t*2+y)*6;g.drawImage(img.water,o,h);g.drawImage(img.water,o-1344,h)}
  g.globalAlpha=1;g.drawImage(img.coin,40,36);g.font='900 40px system-ui';g.lineWidth=7;g.strokeStyle='#6b3d0a';g.fillStyle='#ffe28a';g.direction='ltr';
  const n='x'+String(score).padStart(2,'0');g.strokeText(n,100,79);g.fillText(n,100,79);
}
let last=0;function loop(now){const dt=Math.min(.03,(now-last)/1000);last=now;t+=dt;if(state==='play')update(dt);draw();requestAnimationFrame(loop)}
onpointerdown=e=>{if(e.target.id!=='go')jump()};
onkeydown=e=>{if(['Space','ArrowUp'].includes(e.code)&&state==='play'){e.preventDefault();if(!e.repeat)jump()}};
$('go').onclick=()=>{reset();$('msg').hidden=true;state='play';$('go').blur()};
(async()=>{try{
  if(!await isAdmin()&&!await isSaturday())return end('اللعبة تفتح يوم السبت فقط 🔒');
  await load;reset();requestAnimationFrame(loop);end('المس الشاشة ليقفز الثعلب. اصمد 5 دقائق حتى تصل للكنز','ابدأ');
}catch{end('تعذّر تشغيل اللعبة. تأكد من الاتصال ثم أعد تحميل الصفحة')}})();
