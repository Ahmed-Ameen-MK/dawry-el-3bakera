const $=i=>document.getElementById(i),cv=$('c'),g=cv.getContext('2d');
const img={};const load=Promise.all(['coin','trophy'].map(n=>new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=no;i.src='assets/'+n+'.png';img[n]=i})));
// الأحد بتوقيت القاهرة، والوقت من السيرفر حتى لا ينفع تغيير ساعة الجهاز
async function isSunday(){
  if(['localhost','127.0.0.1',''].includes(location.hostname))return true; // للتجربة المحلية فقط
  const r=await fetch(location.href,{method:'HEAD',cache:'no-store'});
  const now=new Date(Date.parse(r.headers.get('date'))+1000*(+r.headers.get('age')||0));
  return new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'Africa/Cairo'}).format(now)==='Sunday';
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
const N=8,GX=410,GY=71,STEP=65.6,CELL=62,SLOTS=[262,408,556],TX=1205;
const COL={r:['#ff5570','#f5234a','#c50f35'],b:['#35b8ff','#0795f5','#0670c4'],g:['#35e57a','#0cc955','#079c41'],y:['#ffdc3d','#ffc400','#d69500'],p:['#cc55ff','#ad1ff0','#8410bd'],o:['#ff9430','#ff7200','#cc5600']};
// كل شكل صفوف مفصولة بـ /
const SHAPES=['1','11','1/1','111','1/1/1','1111','1/1/1/1','11111','1/1/1/1/1','11/11','111/111','11/11/11','111/111/111',
 '10/11','01/11','11/10','11/01','100/111','001/111','111/100','111/001','10/10/11','01/01/11','11/10/10','11/01/01',
 '010/111','111/010','10/11/10','01/11/01','110/011','011/110','10/11/01','01/11/10'];
const make=(s,c)=>{const m=s.split('/');return{id:s,rows:m.map(r=>[...r].reduce((a,v,x)=>v==='1'?a|1<<x:a,0)),c,w:m[0].length,h:m.length,cells:m.flatMap((row,y)=>[...row].flatMap((v,x)=>v==='1'?[[x,y]]:[]))}};
// score = عدد المربعات المحطمة، و high أعلى سكور في الجلسة (يتصفر مع تحديث الصفحة لحد ما يتربط بقاعدة بيانات)
let board,tray,score,high=0,clock=0,drag=null,fx=[],beams=[],state='wait',sound=true,ac;
const fits=(p,cx,cy)=>p.cells.every(([x,y])=>cx+x>=0&&cy+y>=0&&cx+x<N&&cy+y<N&&!board[cy+y][cx+x]);
const canPlace=p=>board.some((r,y)=>r.some((_,x)=>fits(p,x,y)));
// هل يمكن وضع القطع كلها بترتيب ما؟ مع حساب الصفوف والأعمدة اللي تتمسح في النص (كل صف = رقم ثنائي)
function solvable(rows,pieces,seen=new Set()){
  if(!pieces.length)return true;
  const key=rows.join()+'|'+pieces.map(p=>p.id).join();if(seen.has(key))return false;seen.add(key);
  return pieces.some((p,i)=>{
    const rest=pieces.filter((_,j)=>j!==i);
    for(let y=0;y<=N-p.h;y++)for(let x=0;x<=N-p.w;x++){
      if(p.rows.some((m,k)=>rows[y+k]&(m<<x)))continue;
      const next=rows.slice();p.rows.forEach((m,k)=>next[y+k]|=m<<x);
      const cols=next.reduce((a,b)=>a&b);
      if(solvable(next.map(r=>r===255?0:r&~cols),rest,seen))return true;
    }
    return false;
  });
}
function deal(){
  const keys=Object.keys(COL),pick=a=>a[Math.random()*a.length|0];
  const rows=board.map(r=>r.reduce((m,c,x)=>c?m|1<<x:m,0));
  for(let i=0;i<300;i++){
    // لو اللوحة زحمة ومالقيناش حل، نصغّر القطع المقترحة
    const max=i<150?9:i<250?4:2,pool=SHAPES.filter(v=>v.split('1').length-1<=max);
    tray=[0,1,2].map(()=>make(pick(pool),pick(keys)));
    if(solvable(rows,tray))return;
  }
  tray=[0,1,2].map(()=>make('1',pick(keys))); // ثلاث مربعات مفردة لها حل دائماً
}
function reset(){
  board=Array.from({length:N},()=>Array(N).fill(null));
  score=0;fx=[];beams=[];drag=null;deal();
}
function beep(f,d=.1,delay=0){
  if(!sound||!ac)return;const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+delay;
  o.type='triangle';o.frequency.value=f;v.gain.setValueAtTime(.15,t);v.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d);
}
function burst(x,y,c){
  const add=(color,size,speed)=>{const a=Math.random()*7,s=speed*(.4+Math.random());fx.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-60,color,size,rot:a,life:.5+Math.random()*.4})};
  for(let i=0;i<5;i++)add(COL[c][i%2],10+Math.random()*9,170);
  for(let i=0;i<4;i++)add(COL[Object.keys(COL)[Math.random()*6|0]][1],5,330);
  for(let i=0;i<3;i++)add('#fff8d0',4,240);
  fx.push({x,y,vx:0,vy:0,color:COL[c][0],size:CELL,rot:0,life:.25,block:true});
}
function place(i,cx,cy){
  const p=tray[i];p.cells.forEach(([x,y])=>board[cy+y][cx+x]=p.c);tray[i]=null;beep(320);
  const rows=[...Array(N).keys()].filter(y=>board[y].every(Boolean)),cols=[...Array(N).keys()].filter(x=>board.every(r=>r[x]));
  const lines=rows.length+cols.length;
  if(lines){
    const gone=new Set();
    rows.forEach(y=>{beams.push({row:true,i:y,life:.55});for(let x=0;x<N;x++)gone.add(y*N+x)});
    cols.forEach(x=>{beams.push({row:false,i:x,life:.55});for(let y=0;y<N;y++)gone.add(y*N+x)});
    gone.forEach(k=>{const x=k%N,y=k/N|0;burst(GX+x*STEP+CELL/2,GY+y*STEP+CELL/2,board[y][x]);board[y][x]=null});
    score+=gone.size;
    [520,660,880].forEach((f,j)=>beep(f,.18,j*.07));
  }
  high=Math.max(high,score);
  if(tray.every(v=>!v))deal();
  if(!tray.some(v=>v&&canPlace(v))){state='over';setTimeout(()=>menu('انتهت المساحة! السكور: '+score,[['العب مرة ثانية',start]]),900)}
}
// ---------- الرسم ----------
function box(x,y,w,h,r,fill,stroke,lw=2){g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}}
const grad=(x0,y0,x1,y1,...c)=>{const q=g.createLinearGradient(x0,y0,x1,y1);c.forEach((v,i)=>q.addColorStop(i/(c.length-1),v));return q};
function block(x,y,s,c){
  const[light,mid,dark]=COL[c],b=s*.14;
  box(x,y,s,s,s*.12,dark);box(x+1,y+1,s-2,s-b*.7,s*.11,light);
  box(x+b*.7,y+b*.7,s-b*1.4,s-b*1.4,s*.08,grad(x,y,x+s,y+s,light,mid,mid));
}
// لمعة تعدّي على المربع من وقت للتاني
function shine(x,y,s,delay){
  const t=(clock+4-delay)%4;if(t>.6)return;const k=t/.6,a=Math.sin(k*Math.PI);
  g.save();g.beginPath();g.roundRect(x,y,s,s,s*.12);g.clip();
  const cx=x-s*.6+k*s*2.2;g.beginPath();g.moveTo(cx,y);g.lineTo(cx+s*.3,y);g.lineTo(cx-s*.2,y+s);g.lineTo(cx-s*.5,y+s);g.fillStyle=`rgba(255,255,255,${.55*a})`;g.fill();g.restore();
  star(x+s*.8,y+s*.2,s*.16*a);
}
function star(x,y,r){if(r<=0)return;g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,q=i%2?r*.22:r;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.fillStyle='#fff';g.fill()}
function text(s,x,y,size,color,align='left'){g.font=`900 ${size}px system-ui,Arial`;g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y)}
function panel(x,y,w,h){box(x,y,w,h,14,'#8fc0ff22','#9cc8ff44')}
function round(x,y,r){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=grad(x,y-r,x,y+r,'#6f9fe0','#3d68ad');g.fill();g.lineWidth=3;g.strokeStyle='#9cc4f5';g.stroke()}
function icons(){
  round(1221,58,23);g.strokeStyle=g.fillStyle='#fff';
  g.lineWidth=6;g.beginPath();g.arc(1221,58,7,0,7);g.stroke();
  for(let i=0;i<8;i++){g.save();g.translate(1221,58);g.rotate(i*Math.PI/4);g.fillRect(-2.5,-15,5,7);g.restore()}
  round(1285,58,23);g.fillStyle=g.strokeStyle='#fff';g.beginPath();[[1272,52],[1278,52],[1286,45],[1286,71],[1278,64],[1272,64]].forEach(p=>g.lineTo(...p));g.fill();
  g.lineWidth=3;g.lineCap='round';
  if(sound)for(const r of[6,12]){g.beginPath();g.arc(1287,58,r,-.8,.8);g.stroke()}
  else{g.beginPath();g.moveTo(1291,52);g.lineTo(1300,64);g.moveTo(1300,52);g.lineTo(1291,64);g.stroke()}
}
function background(){
  const q=g.createRadialGradient(672,330,80,672,378,820);q.addColorStop(0,'#3565b5');q.addColorStop(1,'#1b3683');g.fillStyle=q;g.fillRect(0,0,1344,756);
  panel(-16,129,287,476);panel(1074,128,290,477);
  // لوحة أعلى نتيجة
  g.beginPath();[[-5,150],[280,150],[297,159],[281,251],[-5,251]].forEach(p=>g.lineTo(...p));g.closePath();
  g.fillStyle=grad(0,150,0,251,'#2c5190','#1a356b');g.shadowColor='#ffc85a';g.shadowBlur=12;g.fill();g.shadowBlur=0;g.lineWidth=4;g.strokeStyle=grad(0,150,297,251,'#b8813a','#ffe49a','#b8813a');g.stroke();
  // ضوء يلف على الحدود الذهبية
  const edge=[[-5,150],[280,150],[297,159],[281,251],[-5,251]],glint=(clock*.35)%1;
  g.save();g.shadowColor='#ffd76a';g.shadowBlur=16;g.strokeStyle='#fffbe0';g.lineWidth=4;g.lineCap='round';g.setLineDash([70,800]);g.lineDashOffset=-glint*870;g.stroke();g.restore();
  star(280,150,13*Math.max(0,Math.sin(clock*2.6)));star(40,251,10*Math.max(0,Math.sin(clock*2.6+2)));
  g.drawImage(img.trophy,32,167);
  g.direction='ltr';text('HIGH SCORE',121,187,21,'#ffe2a0');text(String(high),120,229,36,'#ffe9b0');
  // العملات
  box(35,288,212,60,13,'#1d3a74','#5b86c8');g.drawImage(img.coin,52,302,32,36);
  text(String(score).padStart(2,'0'),94,329,29,'#ffe7a8');text('×',147,329,29,'#ffe7a8','center');text('سكور',230,328,29,'#ffe7a8','right');
  round(141,544,31);box(130,529,8,30,3,'#fff');box(145,529,8,30,3,'#fff');
  icons();
  box(402,63,541,540,14,'#24508f','#4d7fc4',3);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)box(GX+x*STEP,GY+y*STEP,CELL,CELL,6,'#111f48','#0b1636',2);
  for(const y of SLOTS){
    g.beginPath();[[1127,y-5],[1283,y-5],[1304,y+14],[1107,y+14]].forEach(p=>g.lineTo(...p));g.fillStyle='#7fa6dc99';g.fill();
    box(1107,y+14,197,9,3,'#46689f');
  }
}
// مكان القطعة وهي في الصينية
function slot(i){const p=tray[i],s=Math.min(45,180/p.w,112/p.h);return{s,x:TX-p.w*s/2,y:SLOTS[i]+5-p.h*s}}
function target(){
  const p=tray[drag.i],x=drag.x-p.w*STEP/2,y=drag.y-p.h*STEP-(drag.touch?50:-p.h*STEP/2);
  return{x,y,cx:Math.round((x-GX)/STEP),cy:Math.round((y-GY)/STEP)};
}
function draw(dt){
  background();
  clock+=dt;
  board.forEach((r,y)=>r.forEach((c,x)=>{if(c){block(GX+x*STEP,GY+y*STEP,CELL,c);shine(GX+x*STEP,GY+y*STEP,CELL,(x+y)*.08)}}));
  tray.forEach((p,i)=>{if(!p||drag?.i===i)return;const{s,x,y}=slot(i);
    g.save();g.shadowColor=COL[p.c][0];g.shadowBlur=22;g.beginPath();g.ellipse(TX,SLOTS[i]+5,p.w*s/2+12,9,0,0,7);g.strokeStyle='#ffffffcc';g.lineWidth=2;g.stroke();g.restore();
    g.globalAlpha=canPlace(p)?1:.4;p.cells.forEach(([a,b])=>{block(x+a*s,y+b*s,s-1,p.c);shine(x+a*s,y+b*s,s-1,1.6+i*.3+(a+b)*.08)});g.globalAlpha=1});
  if(drag){const p=tray[drag.i],t=target();
    if(fits(p,t.cx,t.cy)){g.globalAlpha=.35;p.cells.forEach(([a,b])=>block(GX+(t.cx+a)*STEP,GY+(t.cy+b)*STEP,CELL,p.c));g.globalAlpha=1}
    p.cells.forEach(([a,b])=>block(t.x+a*STEP,t.y+b*STEP,CELL,p.c))}
  // شعاع المسح
  g.save();g.globalCompositeOperation='lighter';
  beams=beams.filter(b=>(b.life-=dt)>0);
  for(const b of beams){
    g.save();if(!b.row){g.translate(GX+b.i*STEP+CELL/2,GY-GX);g.rotate(Math.PI/2);g.translate(0,0)}
    const y=b.row?GY+b.i*STEP+CELL/2:0,a=Math.min(1,b.life*2.5);g.globalAlpha=a;
    for(const[h,c]of[[48,'#ffb52e'],[20,'#ffe27a'],[6,'#ffffff']]){g.fillStyle=grad(350,0,995,0,'#0000',c,c,c,'#0000');g.globalAlpha=a*(h>40?.3:h>10?.55:1);g.fillRect(350,y-h/2,645,h)}
    g.restore();
  }
  g.restore();
  fx=fx.filter(f=>(f.life-=dt)>0);
  for(const f of fx){f.vy+=(f.block?0:420)*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.rot+=dt*(f.block?1:7);
    const s=f.block?f.size*(1.25-f.life):f.size;g.save();g.translate(f.x,f.y);g.rotate(f.rot);g.globalAlpha=Math.min(1,f.life*3);
    box(-s/2,-s/2,s,s,2,f.color);g.restore()}
  g.globalAlpha=1;
}
// ---------- التحكم ----------
function menu(title,buttons){
  $('txt').textContent=title;$('btns').replaceChildren(...buttons.map(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b}));$('msg').hidden=false;
}
function resume(){state='play';$('msg').hidden=true}
function start(){reset();resume()}
function toggleSound(){sound=!sound}
function pause(title){state='pause';drag=null;menu(title,[['كمّل',resume],['لعبة جديدة',start],...(title==='الإعدادات'?[[sound?'إيقاف الصوت':'تشغيل الصوت',()=>{toggleSound();pause(title)}]]:[])])}
function pos(e){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*1344/r.width,y:(e.clientY-r.top)*756/r.height,touch:e.pointerType==='touch'}}
const near=(p,x,y,r)=>Math.hypot(p.x-x,p.y-y)<r;
cv.onpointerdown=e=>{
  if(state!=='play'||drag)return;ac??=new AudioContext();ac.resume();const p=pos(e);
  if(near(p,141,544,45))return pause('متوقفة مؤقتاً — السكور: '+score);
  if(near(p,1221,58,30))return pause('الإعدادات');
  if(near(p,1285,58,30))return toggleSound();
  const i=SLOTS.findIndex((y,i)=>tray[i]&&p.x>1075&&p.y>y-125&&p.y<y+25);
  if(i>=0){drag={i,id:e.pointerId,...p};cv.setPointerCapture(e.pointerId)}
};
cv.onpointermove=e=>{if(drag&&e.pointerId===drag.id)Object.assign(drag,pos(e))};
cv.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;Object.assign(drag,pos(e));
  const t=target(),i=drag.i,ok=fits(tray[i],t.cx,t.cy);drag=null;if(ok)place(i,t.cx,t.cy);
};
cv.onpointercancel=()=>drag=null;
let last=0;function loop(now){const dt=Math.min(.03,(now-last)/1000);last=now;draw(dt);requestAnimationFrame(loop)}
(async()=>{try{
  if(!await isAdmin()&&!await isSunday())return menu('اللعبة تفتح يوم الأحد فقط 🔒',[]);
  await load;reset();requestAnimationFrame(loop);menu('اسحب القطع إلى اللوحة، واملأ صفاً أو عموداً لتحطم المربعات',[['ابدأ',resume]]);
}catch{menu('تعذّر تشغيل اللعبة. تأكد من الاتصال ثم أعد تحميل الصفحة',[])}})();
