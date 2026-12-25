const $=i=>document.getElementById(i),g=$('c').getContext('2d');
const img={};const load=Promise.all('bg.jpg water.png fox.png tail.png pillar.png pillar2.png island.png flag.png chest.png sign.png cliff.png coin.png body.png armB.png armF.png legB.png legF.png'.split(' ').map(f=>new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=no;i.src='assets/'+f;img[f.split('.')[0]]=i})));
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
let fox,P,coins,cam,score,time,safe,goal,state='wait',t=0,buf=0;
const speed=()=>260+30*Math.min(4,Math.floor(time/60));
function extend(){
  while(!goal&&P[P.length-1].x<fox.x+1800){
    const l=P[P.length-1],a=l.x+W[l.ty],x=a+speed()*rnd(.36,.5),y=Math.max(450,Math.min(530,l.y+rnd(-35,35)));
    const ty=time>=WIN?'island':['pillar','pillar2','island'][Math.random()*3|0];
    const p={x,y,ty};P.push(p);if(time>=WIN)goal=p;
    for(let k=0;k<3;k++)coins.push({x:a+(x-a)*k/2,y:Math.min(l.y,y)-(k==1?150:100)});
  }
}
function reset(){time=score=safe=cam=buf=0;goal=null;coins=[];P=[{x:0,y:500,ty:'island'},{x:450,y:500,ty:'island'}];fox={x:100,y:500,vy:0,ground:true,coyote:0};extend()}
function jump(){if(state==='play')buf=.12}
function end(text,btn){state='wait';$('txt').textContent=text;$('go').textContent=btn;$('go').hidden=!btn;$('msg').hidden=false}
function update(dt){
  time+=dt;buf-=dt;
  if(buf>0&&fox.coyote>0){fox.vy=-850;fox.coyote=buf=0}
  fox.x+=speed()*dt;const old=fox.y;fox.vy+=2100*dt;fox.y+=fox.vy*dt;fox.ground=false;fox.coyote-=dt;
  for(const p of P)if(fox.x>p.x-12&&fox.x<p.x+W[p.ty]+12&&fox.vy>=0&&old<=p.y+2&&fox.y>=p.y){fox.y=p.y;fox.vy=0;fox.ground=true;fox.coyote=.12;safe=p}
  if(fox.y>850){fox.x=safe.x+10;fox.y=safe.y;fox.vy=0;time=Math.floor(time/60)*60} // السقوط يعيدك لبداية الدقيقة
  coins=coins.filter(c=>c.x>fox.x-600&&(Math.hypot(c.x-fox.x,c.y-(fox.y-80))>75||!++score));
  extend();while(P.length>2&&P[0].x+400<fox.x-500)P.shift();
  cam=fox.x-420;
  if(goal&&fox.ground&&fox.x>goal.x+150)end('مبروك! صمدت 5 دقائق ووصلت للكنز، وجمعت '+score+' عملة','العب مرة ثانية');
}
function part(n,px,py,angle){g.save();g.translate(px,py);g.rotate(angle);g.drawImage(img[n],-px,-py);g.restore()}
function draw(){
  g.drawImage(img.bg,0,0);g.save();g.translate(-cam,0);
  for(const p of P){const i=img[p.ty];g.drawImage(i,p.x,p.y-(p.ty==='island'?20:18),W[p.ty],i.height)}
  if(goal){g.drawImage(img.flag,goal.x+40,goal.y-148);g.drawImage(img.chest,goal.x+165,goal.y-55);g.drawImage(img.sign,goal.x+260,goal.y-75)}
  for(const c of coins){const s=Math.abs(Math.cos(t*3+c.x))*.6+.4;g.drawImage(img.coin,c.x-25*s,c.y-29+Math.sin(t*4+c.x)*5,51*s,58)}
  const run=fox.ground&&state==='play',k=t*speed()/20,p=(Math.sin(k)+1)/2;
  g.translate(fox.x-108,fox.y-192-(run?Math.abs(Math.cos(k))*7:0));
  part('tail',60,140,Math.sin(t*(run?14:4))*.14);
  if(run){part('armB',90,108,-p);part('legB',106,164,-p*1.4);g.drawImage(img.body,0,0);part('legF',114,158,p*1.5);part('armF',162,112,p*1.1)}
  else g.drawImage(img.fox,0,0); // القفز: نفس وضعية الصورة
  g.restore();
  for(const [y,v,a] of [[640,30,1],[668,-45,.7]]){g.globalAlpha=a;const o=((t*v-cam)%1344+1344)%1344,h=y+Math.sin(t*2+y)*6;g.drawImage(img.water,o,h);g.drawImage(img.water,o-1344,h)}
  g.globalAlpha=1;g.drawImage(img.coin,40,36);g.font='900 40px system-ui';g.lineWidth=7;g.strokeStyle='#6b3d0a';g.fillStyle='#ffe28a';g.direction='ltr';
  const left=Math.ceil(Math.max(0,WIN-time)),clock=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  for(const [s,x] of [['x'+String(score).padStart(2,'0'),100],[clock,1210]]){g.strokeText(s,x,79);g.fillText(s,x,79)}
}
let last=0;function loop(now){const dt=Math.min(.03,(now-last)/1000);last=now;t+=dt;if(state==='play')update(dt);draw();requestAnimationFrame(loop)}
onpointerdown=e=>{if(e.target.id!=='go')jump()};
onkeydown=e=>{if(['Space','ArrowUp'].includes(e.code)&&state==='play'){e.preventDefault();if(!e.repeat)jump()}};
$('go').onclick=()=>{reset();$('msg').hidden=true;state='play';$('go').blur()};
(async()=>{try{
  if(!await isAdmin()&&!await isSaturday())return end('اللعبة تفتح يوم السبت فقط 🔒');
  await load;reset();requestAnimationFrame(loop);end('المس الشاشة ليقفز الثعلب. اصمد 5 دقائق حتى تصل للكنز','ابدأ');
}catch{end('تعذّر تشغيل اللعبة. تأكد من الاتصال ثم أعد تحميل الصفحة')}})();
