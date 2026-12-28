// مغامرة الإثنين — قاذفة فوق المدينة. السكور = عدد الأهداف العسكرية المدمرة (عمود mon-highscore)
const $=i=>document.getElementById(i),cv=$('c'),g=cv.getContext('2d');
const VW=1344,VH=756,MX=VW/2,MY=VH/2;
// ───── إعدادات اللعب ─────
const SPEED=70,TURN=1.8,FALL=.75,BLAST=52,HOUSE_HIT=30,TANKS=16,CARS=60;
const START_BOMBS=2,BOMB_PRICE=25,TANK_REWARD=100,HOUSE_FINE=25;

// ───── المدينة ─────
// w عرض المربع، b مستطيلات البيوت جواه [x,y,w,h]
const TILES={"a":{"w":284,"b":[[203,15,63,120]]},"b":{"w":284,"b":[[184,15,84,122]]},"c":{"w":284,"b":[[17,59,66,77],[106,28,132,107]]},"d":{"w":284,"b":[[17,14,85,57],[17,80,67,56],[144,22,70,49],[228,21,33,55],[208,90,53,35]]},"h":{"w":284,"b":[[14,0,89,28],[166,0,101,141]]},"i":{"w":284,"b":[[198,16,68,87]]},"l":{"w":284,"b":[[22,20,73,51],[211,34,53,67],[29,84,47,68],[170,122,89,30]]},"e":{"w":150,"b":[[16,22,33,41],[16,84,43,50],[57,16,76,119]]},"f":{"w":150,"b":[[16,17,37,45],[63,15,70,54],[16,86,41,50],[63,89,70,47]]},"g":{"w":150,"b":[[16,16,61,51],[89,16,44,49],[16,79,45,56],[86,82,47,53]]},"j":{"w":150,"b":[[16,15,76,51],[99,16,34,48],[16,85,68,52],[92,87,41,50]]}};
const COLS=[284,150,284,150,284,150,284,150,284,150],NROWS=14,TH=152,RD=44;
const colX=[];let WW=0;for(const w of COLS){colX.push(WW+RD);WW+=RD+w}
const WH=NROWS*(TH+RD);
const VROADS=colX.map(x=>x-RD/2),HROADS=Array.from({length:NROWS},(_,i)=>i*(TH+RD)+RD/2);
const img={};
const load=Promise.all([...Object.keys(TILES).map(n=>'tile_'+n+'.webp'),...['tank','bomb','btn_home','btn_drop','btn_plus','car_orange','car_white','car_red','car_blue','car_green','car_yellow'].map(n=>n+'.png')]
  .map(f=>new Promise((ok,no)=>{const i=new Image();i.onload=ok;i.onerror=no;i.src='assets/'+f;img[f.split('.')[0]]=i})));
const CARNAMES=['orange','white','red','blue','green','yellow'];

const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const mod=(v,m)=>((v%m)+m)%m,wrap=(d,m)=>mod(d+m/2,m)-m/2;
const dist=(ax,ay,bx,by)=>Math.hypot(wrap(ax-bx,WW),wrap(ay-by,WH));

const ground=document.createElement('canvas');ground.width=WW;ground.height=WH;const gg=ground.getContext('2d');
let houses=[];
function buildCity(){
  gg.fillStyle='#535d61';gg.fillRect(0,0,WW,WH);
  for(let i=0;i<9000;i++){gg.fillStyle=Math.random()<.5?'#ffffff0a':'#00000012';gg.fillRect(rand(0,WW),rand(0,WH),rand(1,4),rand(1,3))}
  // خطوط الشوارع
  gg.strokeStyle='#d9dde0';gg.lineWidth=2;gg.setLineDash([14,12]);gg.beginPath();
  for(const x of VROADS)for(const y of HROADS){gg.moveTo(x,y+38);gg.lineTo(x,y+TH+RD-38)}
  for(let c=0;c<COLS.length;c++)for(const y of HROADS){gg.moveTo(colX[c]+18,y);gg.lineTo(colX[c]+COLS[c]-18,y)}
  gg.stroke();gg.setLineDash([]);
  // ممرات المشاة
  gg.fillStyle='#cfd4d7';
  for(const x of VROADS)for(const y of HROADS)for(let k=-18;k<=15;k+=8){
    for(const s of[-1,1]){
      const py=mod(y+s*30,WH),px=mod(x+s*30,WW);
      gg.fillRect(x+k,py-7,4,14);gg.fillRect(px-7,y+k,14,4);
    }
  }
  // توزيع الأحياء: كل عمود له كيس عشوائي حتى لا يتكرر نفس المربع جنب بعضه
  houses=[];
  const grid=[];
  for(let r=0;r<NROWS;r++){grid.push([]);for(let c=0;c<COLS.length;c++){
    // لا يتكرر نفس المربع فوق أو تحت أو على بعد خطوتين
    const near=[grid[r-1]?.[c],grid[r-2]?.[c],grid[r][c-2],grid[r-1]?.[c-2],r===NROWS-1&&grid[0][c]];
    const all=Object.keys(TILES).filter(n=>TILES[n].w===COLS[c]),free=all.filter(n=>!near.includes(n));
    const n=grid[r][c]=pick(free.length?free:all),x=colX[c],y=r*(TH+RD)+RD;
    gg.drawImage(img['tile_'+n],x,y,COLS[c],TH);
    for(const[bx,by,bw,bh]of TILES[n].b)houses.push({x:x+bx,y:y+by,w:bw,h:bh});
  }}
}

// ───── العربيات والدبابات ─────
// v: شارع رأسي أو أفقي، dir اتجاه الحركة على المحور
let cars=[],tanks=[];
const place=(o)=>{o.x=o.v?mod(o.road+o.lane,WW):mod(o.s,WW);o.y=o.v?mod(o.s,WH):mod(o.road+o.lane,WH);return o};
function makeCars(){
  cars=[];
  for(let i=0;i<CARS;i++){
    const v=Math.random()<.5,road=pick(v?VROADS:HROADS),dir=Math.random()<.5?1:-1,parked=i%3===0;
    // حارة اليمين للمتحركة، وجنب الرصيف للواقفة
    const lane=(v?-dir:dir)*(parked?15:9);
    cars.push(place({v,road,dir,lane,s:rand(0,v?WH:WW),speed:parked?0:rand(35,75),img:'car_'+pick(CARNAMES)}));
  }
}
function newTank(offscreen){
  for(let i=0;i<60;i++){
    const v=Math.random()<.5,road=pick(v?VROADS:HROADS);
    const t=place({v,road,lane:0,dir:Math.random()<.5?1:-1,s:rand(0,v?WH:WW),speed:Math.random()<.4?0:rand(10,24),img:'tank'});
    const seen=offscreen&&Math.abs(wrap(t.x-cam.x,WW))<760&&Math.abs(wrap(t.y-cam.y,WH))<460;
    if(!seen&&!tanks.some(o=>dist(o.x,o.y,t.x,t.y)<170))return tanks.push(t);
  }
}
function drive(o,dt){
  if(!o.speed)return;
  // العربية تقف لو قدامها دبابة أو حطام
  if(o.img!=='tank'&&[...tanks,...wrecks].some(t=>{const dx=wrap(t.x-o.x,WW),dy=wrap(t.y-o.y,WH),ahead=(o.v?dy:dx)*o.dir;return ahead>0&&ahead<46&&Math.abs(o.v?dx:dy)<22}))return;
  o.s+=o.speed*o.dir*dt;place(o);
}

// ───── الحالة ─────
let cam,heading,want,bombs,kills,high=0,falling=null,state='wait',fx=[],floats=[],wrecks=[],respawn=[],shake=0,overIn=0,toast=null,buying=false,sound=true,clock=0,ac;
function reset(){
  buildCity();
  // البداية فوق تقاطع، والطيارة متجهة لأعلى
  cam={x:VROADS[4],y:HROADS[7]+90};heading=want=-Math.PI/2;
  bombs=START_BOMBS;kills=0;falling=null;fx=[];floats=[];wrecks=[];respawn=[];tanks=[];shake=0;overIn=0;
  makeCars();
  // أول دبابة قدامك على طول
  tanks.push(place({v:true,road:VROADS[4],lane:0,dir:1,s:HROADS[6],speed:0,img:'tank'}));
  for(let i=1;i<TANKS;i++)newTank(false);
}

// ───── الصوت ─────
function audio(){ac??=new AudioContext();ac.resume()}
function tone(type,f0,f1,d,vol){
  if(!sound||!ac)return;const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime;
  o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);
  v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d);
}
function boom(){
  if(!sound||!ac)return;const n=ac.sampleRate*.9,b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);
  for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n)**2;
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=600;v.gain.value=.7;
  s.connect(f).connect(v).connect(ac.destination);s.start();tone('sine',110,30,.6,.5);
}

// ───── القصف ─────
function drop(){
  if(state!=='play'||falling)return;
  if(!bombs)return outOfBombs();
  bombs--;falling={t:0};tone('sine',1500,300,FALL,.12);
}
function float(x,y,s,color){floats.push({x,y,s,color,life:1.6})}
function scorch(x,y,r){
  // الأثر المتفحم يترسم على الأرض نفسها ويفضل موجود (مع مراعاة حواف العالم)
  const blobs=Array.from({length:14},()=>({a:rand(0,7),d:rand(0,r*.65),r:rand(r*.2,r*.5)}));
  const bits=Array.from({length:45},()=>({a:rand(0,7),d:rand(r*.4,r*1.35),s:rand(1.5,5)}));
  for(const ox of[-WW,0,WW])for(const oy of[-WH,0,WH]){
    const cx=x+ox,cy=y+oy;if(cx<-90||cy<-90||cx>WW+90||cy>WH+90)continue;
    const q=gg.createRadialGradient(cx,cy,3,cx,cy,r*1.15);q.addColorStop(0,'#0b0807f5');q.addColorStop(.55,'#17100ccc');q.addColorStop(1,'#1a120c00');
    gg.fillStyle=q;gg.beginPath();gg.arc(cx,cy,r*1.15,0,7);gg.fill();
    gg.fillStyle='#0d0a0899';for(const b of blobs){gg.beginPath();gg.arc(cx+Math.cos(b.a)*b.d,cy+Math.sin(b.a)*b.d,b.r,0,7);gg.fill()}
    gg.fillStyle='#14100e';for(const b of bits)gg.fillRect(cx+Math.cos(b.a)*b.d,cy+Math.sin(b.a)*b.d,b.s,b.s*.7);
  }
}
function particles(x,y,n,kind){
  for(let i=0;i<n;i++){
    const a=rand(0,7),s=kind==='smoke'?rand(5,45):kind==='debris'?rand(90,300):rand(20,190);
    const life=kind==='smoke'?rand(1.2,2.4):rand(.35,.85);
    fx.push({kind,x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life,max:life,size:kind==='debris'?rand(3,7):rand(10,26)});
  }
}
async function impact(){
  const x=mod(cam.x,WW),y=mod(cam.y,WH);
  const hit=tanks.filter(t=>dist(t.x,t.y,x,y)<BLAST);
  const civil=houses.some(h=>{const dx=Math.max(0,Math.abs(wrap(x-h.x-h.w/2,WW))-h.w/2),dy=Math.max(0,Math.abs(wrap(y-h.y-h.h/2,WH))-h.h/2);return Math.hypot(dx,dy)<HOUSE_HIT});
  scorch(x,y,BLAST);boom();shake=.5;overIn=1.8;
  particles(x,y,45,'fire');particles(x,y,26,'smoke');particles(x,y,30,'debris');
  fx.push({kind:'ring',x,y,vx:0,vy:0,life:.45,max:.45},{kind:'flash',x,y,vx:0,vy:0,life:.22,max:.22});
  cars=cars.filter(c=>dist(c.x,c.y,x,y)>=BLAST);
  for(const t of hit){
    tanks.splice(tanks.indexOf(t),1);wrecks.push({...t,speed:0,smoke:10});respawn.push(4);
    particles(t.x,t.y,25,'fire');
    kills++;high=Math.max(high,kills);Week.score(kills);Week.earn(TANK_REWARD);
    float(t.x,t.y-30,'+'+TANK_REWARD+' coin','#ffd84a');
    [523,784,1046].forEach((f,i)=>setTimeout(()=>tone('triangle',f,f,.18,.2),i*80));
  }
  if(civil){
    float(x,y+20,'أصبت بيوتاً سلمية!','#ff6b6b');
    const taken=await Week.spend(HOUSE_FINE,true);
    if(taken)float(x,y+48,'-'+taken+' coin','#ff6b6b');
  }
}
async function buy(){
  if(buying)return;buying=true;
  const ok=await Week.spend(BOMB_PRICE);buying=false;
  if(ok){bombs++;say('+1 قنبلة  (-'+BOMB_PRICE+' coin)');tone('square',440,880,.15,.1);if(state==='over')resume()}
  else{say('محتاج '+BOMB_PRICE+' coin لشراء قنبلة');if(state==='over')outOfBombs('رصيدك لا يكفي لشراء قنبلة')}
}
const say=s=>toast={s,life:2.2};

// ───── القوائم ─────
function menu(title,buttons){
  $('txt').textContent=title;$('btns').replaceChildren(...buttons.map(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{audio();fn()};return b}));$('msg').hidden=false;
}
function resume(){state='play';$('msg').hidden=true}
function start(){reset();resume()}
function outOfBombs(note){
  state='over';
  menu((note?note+'\n':'انتهت القنابل!\n')+'الأهداف العسكرية المدمرة: '+kills,[['اشترِ قنبلة ('+BOMB_PRICE+' coin)',buy],['دور جديد',start]]);
}
function goHome(){
  state='pause';menu('الخروج للرئيسية؟ لا تنسَ الضغط على "أضف لرصيدي" أولاً',[['كمّل اللعب',resume],['خروج',()=>location.href='/']]);
}

// ───── التحديث ─────
let steer=null;const keys={};
function update(dt){
  clock+=dt;
  if(toast&&(toast.life-=dt)<=0)toast=null;
  if(state==='pause'||state==='wait')return;
  const turn=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0);
  if(turn)want=heading+turn*.6;
  const diff=wrap(want-heading,Math.PI*2);heading+=Math.sign(diff)*Math.min(Math.abs(diff),TURN*dt);
  if(state==='play'){cam.x=mod(cam.x+Math.cos(heading)*SPEED*dt,WW);cam.y=mod(cam.y+Math.sin(heading)*SPEED*dt,WH)}
  for(const o of cars)drive(o,dt);
  for(const o of tanks)drive(o,dt);
  if(falling&&(falling.t+=dt/FALL)>=1){falling=null;impact()}
  for(let i=respawn.length;i--;)if((respawn[i]-=dt)<=0){respawn.splice(i,1);newTank(true)}
  for(const w of wrecks)if(w.smoke>0){w.smoke-=dt;if(Math.random()<dt*9){particles(w.x,w.y,1,'smoke');particles(w.x,w.y,1,'fire')}}
  for(const f of fx){f.life-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=1-dt*2.2;f.vy*=1-dt*2.2}
  fx=fx.filter(f=>f.life>0);
  floats=floats.filter(f=>(f.life-=dt)>0);
  shake=Math.max(0,shake-dt);
  // آخر قنبلة: استنى الانفجار يخلص وبعدين اعرض القائمة
  if(overIn>0)overIn-=dt;
  if(state==='play'&&!bombs&&!falling&&overIn<=0&&!buying)outOfBombs();
}

// ───── الرسم ─────
const sx=x=>MX+wrap(x-cam.x,WW),sy=y=>MY+wrap(y-cam.y,WH);
function sprite(o,wreck){
  const x=sx(o.x),y=sy(o.y);if(x<-50||y<-50||x>VW+50||y>VH+50)return;
  const im=img[o.img],w=im.width/2,h=im.height/2;
  g.save();g.translate(x,y);
  // الصور الأصلية رأسية: الدبابة ماسورتها لتحت، والعربيات مقدمتها لفوق
  const down=o.img==='tank'?1:-1;
  g.rotate(o.v?(o.dir===down?0:Math.PI):(o.dir===down?-Math.PI/2:Math.PI/2));
  g.fillStyle='#0005';g.beginPath();g.roundRect(-w/2+4,-h/2+5,w,h*.8,5);g.fill();
  if(wreck)g.filter='brightness(.28) sepia(.5)';
  g.drawImage(im,-w/2,-h/2,w,h);g.restore();
}
function box(x,y,w,h,r,fill,stroke,lw=2){g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}}
function text(s,x,y,size,color,align='center'){g.font=`900 ${size}px system-ui,Arial`;g.textAlign=align;g.fillStyle=color;g.fillText(s,x,y)}
function outlined(s,x,y,size,color){g.font=`900 ${size}px system-ui,Arial`;g.textAlign='center';g.lineWidth=5;g.strokeStyle='#000b';g.lineJoin='round';g.direction=/^[+-]/.test(s)?'ltr':'rtl';g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y)}
function crosshair(){
  g.save();g.translate(MX,MY);g.lineWidth=4;
  g.strokeStyle='#d6f5dcdd';for(const r of[108,92]){g.beginPath();g.arc(0,0,r,0,7);g.stroke();g.lineWidth=2}
  g.strokeStyle='#ff8f7a';g.lineWidth=3;g.beginPath();g.arc(0,0,BLAST,0,7);g.stroke();
  for(let i=0;i<4;i++){
    g.rotate(Math.PI/2);
    g.strokeStyle='#d6f5dc';g.lineWidth=4;g.beginPath();g.moveTo(80,0);g.lineTo(126,0);g.stroke();
    g.strokeStyle='#ff8f7a';g.lineWidth=2;g.beginPath();g.moveTo(BLAST-12,0);g.lineTo(BLAST+12,0);g.stroke();
    g.strokeStyle='#d6f5dc';g.lineWidth=4;g.beginPath();g.moveTo(108,80);g.lineTo(108,108);g.lineTo(80,108);g.stroke();
  }
  g.restore();
  // سهم اتجاه الطيران
  g.save();g.translate(MX,MY);g.rotate(heading);g.fillStyle='#d6f5dc';g.beginPath();g.moveTo(150,0);g.lineTo(134,-10);g.lineTo(134,10);g.fill();g.restore();
}
// ظل الطيارة اللي إحنا راكبينها
function planeShadow(){
  g.save();g.translate(MX+190+Math.sin(clock*1.3)*4,MY+150+Math.cos(clock*1.7)*3);g.rotate(heading);g.fillStyle='#0000003a';
  g.beginPath();[[62,0],[46,-9],[14,-10],[-10,-84],[-28,-84],[-18,-10],[-48,-8],[-62,-34],[-74,-34],[-68,0],[-74,34],[-62,34],[-48,8],[-18,10],[-28,84],[-10,84],[14,10],[46,9]].forEach(p=>g.lineTo(...p));g.fill();g.restore();
}
function radar(){
  // سهم يدل على أقرب دبابة خارج الشاشة
  let best=null,bd=1e9;for(const t of tanks){const d=dist(t.x,t.y,cam.x,cam.y);if(d<bd){bd=d;best=t}}
  if(!best)return;const dx=wrap(best.x-cam.x,WW),dy=wrap(best.y-cam.y,WH);
  if(Math.abs(dx)<MX&&Math.abs(dy)<MY)return;
  const k=Math.min(560/Math.abs(dx||1),270/Math.abs(dy||1));
  g.save();g.translate(MX+dx*k,MY+dy*k);g.globalAlpha=.75+.25*Math.sin(clock*6);
  g.beginPath();g.arc(0,0,22,0,7);g.fillStyle='#b3261ecc';g.fill();g.rotate(Math.atan2(dy,dx));
  g.fillStyle='#fff';g.beginPath();g.moveTo(14,0);g.lineTo(-7,-10);g.lineTo(-7,10);g.fill();g.restore();
}
function hud(){
  g.direction='rtl';
  g.drawImage(img.btn_home,23,24,78,77);
  box(23,112,78,40,10,'#1d2c35e6','#8fa3ad');text(sound?'🔊':'🔇',62,140,22,'#fff');
  // القنابل المتبقية
  box(1030,36,268,54,12,'#22333f','#7d8f99',3);
  text('القنابل المتبقية: ',1240,72,23,'#fff','right');text(String(bombs),1086,72,26,'#ffd84a');
  g.drawImage(img.bomb,1004,28,70,71);g.drawImage(img.btn_plus,1260,33,60,60);
  box(1190,98,130,28,8,'#1d2c35dd');text('سعر القنبلة: '+BOMB_PRICE,1255,118,15,'#ffd84a');
  // عداد الأهداف
  box(522,14,300,62,14,'#22333fe6','#7d8f99',3);
  text('🎯 أهداف عسكرية: '+kills,672,44,23,'#fff');text('أعلى سكور: '+high,672,66,15,'#ffd84a');
  // زر القصف
  g.globalAlpha=bombs&&!falling?1:.5;g.drawImage(img.btn_drop,27,592,142,143);g.globalAlpha=1;
  // لوحة المهمة، وشريطها = القنبلة وهي نازلة
  g.beginPath();[[436,760],[500,702],[520,690],[824,690],[844,702],[908,760]].forEach(p=>g.lineTo(...p));g.fillStyle='#2b404c';g.fill();g.strokeStyle='#8fa3ad';g.lineWidth=3;g.stroke();
  box(530,699,284,18,9,'#14222b');
  const k=falling?falling.t:bombs?1:0;
  if(k){const q=g.createLinearGradient(532,0,812,0);q.addColorStop(0,'#e3261c');q.addColorStop(1,'#ffa31a');box(532,701,Math.max(14,280*k),14,7,q)}
  g.direction='ltr';text('DESTROY ENEMY ARMOR',672,743,20,'#fff');g.direction='rtl';
  if(toast){box(MX-210,150,420,44,12,'#000c');text(toast.s,MX,180,21,'#fff')}
}
function draw(){
  g.save();
  if(shake)g.translate(rand(-1,1)*shake*16,rand(-1,1)*shake*16);
  const x0=-mod(cam.x-MX,WW),y0=-mod(cam.y-MY,WH);
  for(let x=x0-WW;x<VW+20;x+=WW)for(let y=y0-WH;y<VH+20;y+=WH)if(x+WW>-20&&y+WH>-20)g.drawImage(ground,x,y);
  for(const w of wrecks)sprite(w,true);
  for(const o of cars)sprite(o);
  for(const o of tanks)sprite(o);
  for(const f of fx){
    const x=sx(f.x),y=sy(f.y),k=f.life/f.max;
    g.save();
    if(f.kind==='smoke'){g.globalAlpha=k*.55;g.fillStyle='#2a2725';g.beginPath();g.arc(x,y,f.size*(2-k),0,7);g.fill()}
    else if(f.kind==='fire'){g.globalCompositeOperation='lighter';g.globalAlpha=k;g.fillStyle=k>.65?'#ffe58a':k>.35?'#ff8a1e':'#c9280e';g.beginPath();g.arc(x,y,f.size*(.35+k*.75),0,7);g.fill()}
    else if(f.kind==='debris'){g.globalAlpha=k;g.fillStyle='#1c1612';g.fillRect(x,y,f.size,f.size)}
    else if(f.kind==='ring'){g.globalAlpha=k;g.strokeStyle='#fff3cf';g.lineWidth=8*k;g.beginPath();g.arc(x,y,20+(1-k)*140,0,7);g.stroke()}
    else{g.globalCompositeOperation='lighter';g.globalAlpha=k;const q=g.createRadialGradient(x,y,0,x,y,150);q.addColorStop(0,'#fff');q.addColorStop(.4,'#ffb52e');q.addColorStop(1,'#ff5a0000');g.fillStyle=q;g.fillRect(x-150,y-150,300,300)}
    g.restore();
  }
  planeShadow();
  g.restore();
  radar();crosshair();
  if(falling){
    // القنبلة تنطلق من الطيارة وتصغر وهي نازلة بسرعة متزايدة
    const k=falling.t*falling.t,s=170-140*k;
    g.save();g.translate(MX+(1-k)*120,MY+(1-k)*300);g.rotate(-.3-k*.5);g.drawImage(img.bomb,-s/2,-s/2,s,s);g.restore();
  }
  for(const f of floats)outlined(f.s,sx(f.x),sy(f.y)-(1.6-f.life)*30,26,f.color);
  hud();
}

// ───── التحكم ─────
const pos=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*VW/r.width,y:(e.clientY-r.top)*VH/r.height}};
const aim=p=>{if(Math.hypot(p.x-MX,p.y-MY)>30)want=Math.atan2(p.y-MY,p.x-MX)};
cv.onpointerdown=e=>{
  if(state!=='play')return;audio();const p=pos(e);
  if(Math.hypot(p.x-98,p.y-663)<76)return drop();
  if(p.x<110&&p.y<105)return goHome();
  if(p.x<110&&p.y<158){sound=!sound;return}
  if(p.x>1180&&p.y<132)return buy();
  if((p.x>990&&p.y<100)||(p.x>460&&p.x<884&&p.y>690))return;
  steer=e.pointerId;cv.setPointerCapture(e.pointerId);aim(p);
};
cv.onpointermove=e=>{if(e.pointerId===steer&&state==='play')aim(pos(e))};
cv.onpointerup=cv.onpointercancel=e=>{if(e.pointerId===steer)steer=null};
addEventListener('keydown',e=>{
  keys[e.key]=true;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat){audio();drop()}}
});
addEventListener('keyup',e=>delete keys[e.key]);
addEventListener('blur',()=>{for(const k in keys)delete keys[k]});

let last=0;function loop(now){const dt=Math.min(.04,(now-(last||now))/1000);last=now;update(dt);draw();requestAnimationFrame(loop)}
(async()=>{
  $('txt').style.whiteSpace='pre-line';
  await Week.enter({key:'mon',day:'Monday',dayName:'الإثنين'});
  try{
    high=Week.best;await load;reset();requestAnimationFrame(loop);
    menu('دمّر الدبابات وابتعد عن البيوت السلمية!\nالمس الشاشة أو اسحب لتغيير اتجاه الطيارة، واضغط DROP BOMB لما الدبابة تكون داخل الدايرة الحمراء\nدبابة = +'+TANK_REWARD+' coin  •  بيت = -'+HOUSE_FINE+' coin',[['ابدأ',resume]]);
  }catch(e){console.error(e);menu('تعذّر تشغيل اللعبة. أعد تحميل الصفحة',[])}
})();
