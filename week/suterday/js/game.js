const $=i=>document.getElementById(i),g=$('c').getContext('2d');
const img={};const load=Promise.all('bg.jpg water.png fox.png tail.png pillar.png pillar2.png island.png flag.png chest.png sign.png cliff.png coin.png'.split(' ').map(f=>new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=no;i.src='assets/'+f;img[f.split('.')[0]]=i})));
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
// المنصات: [س، ارتفاع السطح، نوع]
const P=[[0,520,'island'],[480,500,'pillar'],[810,480,'pillar2'],[1150,510,'pillar'],[1480,470,'pillar2'],[1820,500,'pillar'],[2150,470,'pillar2'],[2480,490,'island']];
const width=t=>t==='island'?346:t==='pillar'?188:177,END=P[7][0];
let fox,coins,cam,score,state='wait',t=0,safe=0;const key={};
function reset(){fox={x:120,y:520,vy:0,dir:1,ground:true,coyote:0};cam=score=safe=0;coins=[];
  for(let i=0;i<7;i++){const a=P[i][0]+width(P[i][2]),b=P[i+1][0];for(let k=0;k<3;k++)coins.push({x:a+(b-a)*k/2,y:Math.min(P[i][1],P[i+1][1])-(k==1?150:100)})}}
function jump(){if(state==='play'&&fox.coyote>0){fox.vy=-850;fox.coyote=0;fox.ground=false}}
function end(text,btn){state='wait';$('txt').textContent=text;$('go').textContent=btn;$('go').hidden=!btn;$('msg').hidden=false}
function update(dt){
  const move=(key.r?1:0)-(key.l?1:0);if(move)fox.dir=move;
  fox.x=Math.max(40,Math.min(END+320,fox.x+move*330*dt));
  const old=fox.y;fox.vy+=2100*dt;fox.y+=fox.vy*dt;fox.ground=false;fox.coyote-=dt;
  P.forEach(([x,y,ty],i)=>{if(fox.x>x-12&&fox.x<x+width(ty)+12&&fox.vy>=0&&old<=y+2&&fox.y>=y){fox.y=y;fox.vy=0;fox.ground=true;fox.coyote=.12;safe=i}});
  if(fox.y>850){const [x,y,ty]=P[safe];fox.x=x+width(ty)/2;fox.y=y;fox.vy=0}
  coins=coins.filter(c=>Math.hypot(c.x-fox.x,c.y-(fox.y-80))>75||!++score);
  cam+=(Math.max(0,Math.min(END+346-1344,fox.x-520))-cam)*Math.min(1,dt*6);
  if(fox.ground&&fox.x>END+120)end('وصلت للكنز! جمعت '+score+' من 21 عملة','العب مرة ثانية');
}
function draw(){
  g.drawImage(img.bg,0,0);g.save();g.translate(-cam,0);
  for(const [x,y,ty] of P){const i=img[ty];g.drawImage(i,x,y-(ty==='island'?20:18),ty==='island'?346:i.width,i.height)}
  g.drawImage(img.cliff,END+207,315);g.drawImage(img.flag,END+62,342);g.drawImage(img.chest,END+170,438);g.drawImage(img.sign,END+262,418);
  for(const c of coins){const s=Math.abs(Math.cos(t*3+c.x))*.6+.4;g.drawImage(img.coin,c.x-25*s,c.y-29+Math.sin(t*4+c.x)*5,51*s,58)}
  const run=fox.ground&&(key.l||key.r),sq=run?Math.sin(t*18)*.05:fox.ground?Math.sin(t*3)*.015:Math.max(-.08,Math.min(.1,-fox.vy/6000));
  g.translate(fox.x,fox.y-(run?Math.abs(Math.sin(t*18))*9:0));g.scale(fox.dir*(1-sq),1+sq);
  g.rotate(run?.07:fox.ground?0:fox.vy/7000);g.translate(-108,-192);
  g.save();g.translate(60,140);g.rotate(Math.sin(t*(run?16:4))*.14);g.drawImage(img.tail,-60,-140);g.restore();
  g.drawImage(img.fox,0,0);g.restore();
  for(const [y,v,a] of [[640,30,1],[668,-45,.7]]){g.globalAlpha=a;const o=((t*v-cam)%1344+1344)%1344,h=y+Math.sin(t*2+y)*6;g.drawImage(img.water,o,h);g.drawImage(img.water,o-1344,h)}
  g.globalAlpha=1;g.drawImage(img.coin,40,36);g.font='900 40px system-ui';g.lineWidth=7;g.strokeStyle='#6b3d0a';g.fillStyle='#ffe28a';g.direction='ltr';
  const s='x'+String(score).padStart(2,'0');g.strokeText(s,100,79);g.fillText(s,100,79);
}
let last=0;function loop(now){const dt=Math.min(.03,(now-last)/1000);last=now;t+=dt;if(state==='play')update(dt);draw();requestAnimationFrame(loop)}
const map={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
onkeydown=e=>{if(map[e.code])key[map[e.code]]=1;if(['Space','ArrowUp','KeyW'].includes(e.code)){e.preventDefault();if(!e.repeat)jump()}};
onkeyup=e=>key[map[e.code]]=0;onblur=()=>key.l=key.r=0;
for(const id of ['l','r']){$(id).onpointerdown=()=>key[id]=1;$(id).onpointerup=$(id).onpointercancel=$(id).onpointerleave=()=>key[id]=0}
$('j').onpointerdown=jump;$('go').onclick=()=>{reset();$('msg').hidden=true;state='play';$('go').blur()};
(async()=>{try{
  if(!await isAdmin()&&!await isSaturday())return end('اللعبة تفتح يوم السبت فقط 🔒');
  await load;reset();requestAnimationFrame(loop);end('اجمع العملات واقفز حتى تصل للكنز','ابدأ');
}catch{end('تعذّر تشغيل اللعبة. تأكد من الاتصال ثم أعد تحميل الصفحة')}})();
