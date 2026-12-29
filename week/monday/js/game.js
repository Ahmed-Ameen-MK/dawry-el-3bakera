// مغامرة الإثنين — قاذفة فوق المدينة والبحر. السكور = عدد الأهداف العسكرية المدمرة (عمود mon-highscore)
// الخريطة: البحر فوق، وتحته 9 قطاعات (أحياء + قاعدة جوية + وسط البلد)، والعالم بيلف من كل ناحية
const $=i=>document.getElementById(i),cv=$('c'),g=cv.getContext('2d');
const VW=1344,VH=756,MX=VW/2,MY=VH/2;
// ───── إعدادات اللعب ─────
const SPEED=85,TURN=1.8,FALL=.75,BLAST=52,HOUSE_HIT=30,TANKS=23,BASE_TANKS=6,VILLAGE_TANKS=5,CARS=520,BUSES=18,VILLAGE_CARS=8;
const START_BOMBS=2,BOMB_PRICE=25,TANK_REWARD=100,HOUSE_FINE=25;
const FUEL=300,FUEL_PRICE=500,CARRIER_HP=3;

// ───── المدينة ─────
// w عرض المربع، b مستطيلات البيوت جواه [x,y,w,h]
const TILES={"a":{"w":284,"b":[[203,15,63,120]]},"b":{"w":284,"b":[[184,15,84,122]]},"c":{"w":284,"b":[[17,59,66,77],[106,28,132,107]]},"d":{"w":284,"b":[[17,14,85,57],[17,80,67,56],[144,22,70,49],[228,21,33,55],[208,90,53,35]]},"h":{"w":284,"b":[[14,0,89,28],[166,0,101,141]]},"i":{"w":284,"b":[[198,16,68,87]]},"l":{"w":284,"b":[[22,20,73,51],[211,34,53,67],[29,84,47,68],[170,122,89,30]]},"e":{"w":150,"b":[[16,22,33,41],[16,84,43,50],[57,16,76,119]]},"f":{"w":150,"b":[[16,17,37,45],[63,15,70,54],[16,86,41,50],[63,89,70,47]]},"g":{"w":150,"b":[[16,16,61,51],[89,16,44,49],[16,79,45,56],[86,82,47,53]]},"j":{"w":150,"b":[[16,15,76,51],[99,16,34,48],[16,85,68,52],[92,87,41,50]]}};
const SW=1388,SH=800,RD=44,TH=156,COLS=[288,152,288,152,288];
// من فوق لتحت: القرية، البحر، المدينة. SEA = أول البحر، LAND = أول المدينة
const SEA=SH*2+RD,LAND=SEA+1600,WW=SW*3,WH=LAND+SH*3+RD;
const ROWS_Y=[0,1,2,3].map(r=>LAND+22+r*SH),V_ROWS=[22,SH+22,SH*2+22],COLS_X=[0,1,2].map(c=>22+c*SW);
// مكان القاعدة ووسط البلد [عمود، صف]
const SPECIAL={'1,0':'base','2,1':'center'};
// بيوت وسط البلد بإحداثيات الصورة × 1.5 — [x0,y0,x1,y1]
const CENTER_HOUSES=[[565,0,665,55],[275,135,405,235],[410,155,480,225],[760,40,850,120],[850,0,945,65],[1160,15,1230,90],[1130,100,1225,210],[515,280,575,345],[290,345,355,450],[1640,345,1730,510],[285,620,400,725],[1545,620,1625,685],[1590,620,1730,720],[1640,740,1730,810],[865,910,940,1000],[1065,895,1170,1015],[1300,925,1430,1030],[1655,930,1730,1050],[40,75,159,178],[1590,74,1704,182],[1868,75,1986,178],[1870,962,1984,1070],[39,957,158,1060]];
// مباني القاعدة (أهداف غير مدنية: تتخرم وتولع من غير غرامة)
const BASE_BUILDINGS=[[230,50,346,140],[387,50,502,140],[560,72,628,145],[715,105,805,215],[758,18,812,75],[10,225,105,290],[1093,228,1152,330],[725,640,832,745],[560,590,625,756],[862,635,960,745]];
// بيوت القرية بإحداثيات الصورة
const VILLAGE_HOUSES=[[357,205,445,240],[380,280,445,335],[485,270,550,345],[555,203,592,243],[590,198,635,262],[710,202,770,252],[805,203,850,248],[793,283,852,348],[890,283,955,348],[950,232,985,268],[394,415,460,472],[498,413,540,475],[587,415,635,470],[570,515,630,560],[790,415,853,468],[780,503,852,552],[894,418,970,470],[980,490,1010,520],[762,112,812,156],[1075,215,1135,262],[1065,282,1140,350],[1175,282,1206,335],[1140,490,1197,530],[198,616,240,668]];
// طيارات القاعدة: مركز الطيارة في الصورة ونوع الرسمة
const JETS=[[362,202,0],[446,201,1],[258,623,2],[329,621,2],[399,621,2],[469,621,2]];
const img={};
const FILES=[...Object.keys(TILES).map(n=>'tile_'+n+'.webp'),...['carrier','ship_big','ship_big2','ship_mid','ship_small','boom','bus_red','bus_blue','bus_yellow','jet0','jet1','jet2','island1','island2','tank','bomb','btn_home','btn_drop','btn_plus','car_orange','car_white','car_red','car_blue','car_green','car_yellow'].map(n=>n+'.png'),'base.jpg','center.jpg','village.jpg'];
// الملفات بتتخزن على الجهاز أول مرة. بعد كده بنقرا manifest.json بس، وننزّل اللي بصمته اتغيرت
async function loadAssets(progress){
  let ver={},store=null;
  try{const r=await fetch('assets/manifest.json',{cache:'no-store'});if(!r.ok)throw 0;ver=await r.json();localStorage.setItem('week_mon_manifest',JSON.stringify(ver))}
  catch{try{ver=JSON.parse(localStorage.getItem('week_mon_manifest'))||{}}catch{}}
  try{store=await caches.open('week-mon')}catch{}
  const url=f=>new URL('assets/'+f+(ver[f]?'?v='+ver[f]:''),location.href).href;
  const missing=new Set();
  if(store)for(const f of FILES)if(!await store.match(url(f)))missing.add(f);
  const label=!store||missing.size===FILES.length?'جاري تحميل ملفات اللعبة…':missing.size?'جاري تنزيل التحديثات ('+missing.size+')…':'مفيش تحديثات — جاري فتح اللعبة…';
  let done=0,next=0;progress(label,0);
  async function one(f){
    let src=url(f),blob=null;
    if(store){
      let r=await store.match(src);
      if(!r){r=await fetch(src);if(!r.ok)throw new Error(f);try{await store.put(src,r.clone())}catch{}}
      blob=URL.createObjectURL(await r.blob());
    }
    const i=new Image();
    await new Promise((ok,no)=>{i.onload=ok;i.onerror=no;i.src=blob||src});
    try{await i.decode()}catch{}
    img[f.split('.')[0]]=i;progress(label,++done/FILES.length);
  }
  await Promise.all(Array.from({length:4},async()=>{while(next<FILES.length)await one(FILES[next++])}));
  if(store)try{const keep=new Set(FILES.map(url));for(const k of await store.keys())if(!keep.has(k.url))await store.delete(k)}catch{}
}
// نسيب المتصفح يرسم شريط التحميل بين كل خطوة والتانية علشان الجهاز ما يهنقش
const breathe=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
const CARNAMES=['orange','white','red','blue','green','yellow'];

const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const mod=(v,m)=>((v%m)+m)%m,wrap=(d,m)=>mod(d+m/2,m)-m/2;
const dist=(ax,ay,bx,by)=>Math.hypot(wrap(ax-bx,WW),wrap(ay-by,WH));

// الأرض متقسمة قطع 1024 حتى تشتغل على التابلت
// الأجهزة الضعيفة (موبايل/تابلت/رام قليلة) ترسم الأرض بنص الدقة = ربع الذاكرة
const WEAK=matchMedia('(pointer:coarse)').matches||(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
const RES=WEAK?.5:.75; // دقة قطع الأرض
const SEA_RES=WEAK?.25:.5; // دقة طبقة البحر المؤقتة
const CH=1024,chunks=[];
for(let y=0;y<WH;y+=CH)for(let x=0;x<WW;x+=CH){
  const w=Math.min(CH,WW-x),h=Math.min(CH,WH-y),c=document.createElement('canvas');c.width=Math.ceil(w*RES);c.height=Math.ceil(h*RES);
  const cg=c.getContext('2d',{alpha:false});cg.scale(RES,RES);chunks.push({x,y,w,h,c,g:cg});
}
// يرسم على الأرض بإحداثيات العالم، مع مراعاة اللف عند الحواف
function paint(x0,y0,x1,y1,fn){
  for(const ox of[-WW,0,WW])for(const oy of[-WH,0,WH])for(const k of chunks){
    if(x1+ox<=k.x||x0+ox>=k.x+k.w||y1+oy<=k.y||y0+oy>=k.y+k.h)continue;
    k.g.save();k.g.translate(ox-k.x,oy-k.y);fn(k.g);k.g.restore();
  }
}
let houses=[],blocks=[];
function drawSea(q){
  const H=LAND-SEA;
  q.fillStyle='#1d6485';q.fillRect(0,SEA,WW,H);
  // بقع أعمق وأفتح، ثم موجات صغيرة وزبد متناثر
  for(let i=0;i<(WEAK?180:520);i++){const x=rand(0,WW),r=rand(70,240),y=rand(SEA+r,LAND-r),c=Math.random()<.55?'9,52,84':'62,148,170';const gr=q.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(${c},.3)`);gr.addColorStop(1,`rgba(${c},0)`);q.fillStyle=gr;q.fillRect(x-r,y-r,r*2,r*2)}
  q.lineCap='round';
  for(let i=0;i<(WEAK?3000:9000);i++){const x=rand(0,WW),y=rand(SEA+10,LAND-10),w=rand(7,24),foam=Math.random()<.06;
    q.strokeStyle=foam?'rgba(230,246,250,.55)':Math.random()<.5?'rgba(140,205,222,.28)':'rgba(8,45,72,.3)';q.lineWidth=foam?3:2;
    q.beginPath();q.moveTo(x-w,y+2);q.quadraticCurveTo(x,y-rand(2,7),x+w,y);q.stroke()}
  for(const[n,x,y,s]of[['island2',420,380,1.3],['island1',1700,820,1.7],['island2',2950,300,1],['island1',3800,1180,1.5],['island2',1050,1250,1.5]])
    q.drawImage(img[n],x-img[n].width*s/2,SEA+y-img[n].height*s/2,img[n].width*s,img[n].height*s);
  // الشاطئ من الناحيتين
  for(const[edge,d]of[[LAND,-1],[SEA,1]]){
    q.fillStyle='#cdb98a';q.fillRect(0,edge+(d<0?-30:0),WW,30);
    for(let x=0;x<=WW;x+=24){q.beginPath();q.arc(x,edge+d*30,rand(9,18),0,7);q.fill()}
    q.strokeStyle='#e8f6f8cc';q.lineWidth=5;q.beginPath();for(let x=0;x<=WW;x+=24)q.lineTo(x,edge+d*(52+Math.sin(x/70)*7));q.stroke();
  }
}
const asphalt=document.createElement('canvas');asphalt.width=asphalt.height=256;
{const a=asphalt.getContext('2d');for(let i=0;i<90;i++){a.fillStyle=Math.random()<.5?'#ffffff0a':'#00000012';a.fillRect(rand(0,252),rand(0,253),rand(1,4),rand(1,3))}}
function drawRoads(q){
  q.fillStyle='#535d61';q.fillRect(0,LAND,WW,WH-LAND);
  // حبيبات الأسفلت: مربع صغير بيتكرر، بدل 14000 رسمة لكل قطعة أرض
  q.fillStyle=q.createPattern(asphalt,'repeat');q.fillRect(0,LAND,WW,WH-LAND);
  q.strokeStyle='#d9dde0';q.lineWidth=2;q.setLineDash([14,12]);q.beginPath();
  for(const y of ROWS_Y){q.moveTo(0,y);q.lineTo(WW,y)}
  for(const x of COLS_X){q.moveTo(x,LAND+44);q.lineTo(x,WH-44)}
  q.stroke();q.setLineDash([]);
}
// حي سكني: 5 أعمدة × 4 صفوف من المربعات
function drawCity(q,X,Y,grid){
  const xs=[];let x=X;for(const w of COLS){xs.push(x);x+=w+RD}
  q.strokeStyle='#d9dde0';q.lineWidth=2;q.setLineDash([14,12]);q.beginPath();
  for(let i=1;i<5;i++)for(let r=0;r<4;r++){q.moveTo(xs[i]-22,Y+r*200+24);q.lineTo(xs[i]-22,Y+r*200+TH-24)}
  for(let r=1;r<4;r++)for(let i=0;i<5;i++){q.moveTo(xs[i]+18,Y+r*200-22);q.lineTo(xs[i]+COLS[i]-18,Y+r*200-22)}
  q.stroke();q.setLineDash([]);
  q.fillStyle='#cfd4d7';
  for(let i=1;i<5;i++)for(let r=1;r<4;r++)for(let k=-18;k<=15;k+=8)for(const d of[-30,30]){
    q.fillRect(xs[i]-22+k,Y+r*200-22+d-7,4,14);q.fillRect(xs[i]-22+d-7,Y+r*200-22+k,14,4);
  }
  const tiles=[];
  for(let r=0;r<4;r++)for(let c=0;c<5;c++){
    const kind=COLS[c]>200?284:150,all=Object.keys(TILES).filter(n=>TILES[n].w===kind);
    const near=[grid[r*5+c-5],grid[r*5+c-2],grid[r*5+c-10]],free=all.filter(n=>!near.includes(n));
    const n=grid[r*5+c]=pick(free.length?free:all),px=xs[c],py=Y+r*200,sx_=COLS[c]/kind,sy_=TH/152;
    tiles.push([n,px,py,COLS[c]]);
    for(const[bx,by,bw,bh]of TILES[n].b)houses.push({x:px+bx*sx_,y:py+by*sy_,w:bw*sx_,h:bh*sy_});
  }
  for(const[n,px,py,w]of tiles)q.drawImage(img['tile_'+n],px,py,w,TH);
}
// القرية: صورة القرية متكررة ومعكوسة، وبينها طرق ترابية
function drawVillage(){
  paint(0,0,WW,SEA,q=>{
    q.fillStyle='#b79a68';q.fillRect(0,0,WW,SEA);
    for(let i=0;i<0;i++);
  });
  let n=(WW*31)|0;const rnd=()=>(n=(n*1103515245+12345)&0x7fffffff)/0x80000000;
  const bits=Array.from({length:2600},()=>{const h=rnd()<.6,u=rnd(),o=rnd();return{h,x:h?u*WW:((o*3|0)*SW+4+rnd()*36),y:h?V_ROWS[o*3|0]-18+rnd()*36:u*SEA,w:2+rnd()*9,c:rnd()<.5?'#8f7449aa':'#cdb384aa'}});
  paint(0,0,WW,SEA,q=>{for(const b of bits){q.fillStyle=b.c;q.fillRect(b.x,b.y,b.h?b.w:2,b.h?2:b.w)}});
  for(let c=0;c<3;c++)for(let r=0;r<2;r++){
    const X=c*SW+RD,Y=r*SH+RD,flip=(c+r)%2===1;
    paint(X,Y,X+1344,Y+756,q=>{if(flip){q.translate(X+1344,Y);q.scale(-1,1);q.drawImage(img.village,0,0)}else q.drawImage(img.village,X,Y)});
    for(const[a,b,cc,d]of VILLAGE_HOUSES)houses.push({x:X+(flip?1344-cc:a),y:Y+b,w:cc-a,h:d-b});
  }
}
async function buildCity(progress){
  let step=0;const tick=async()=>{progress(++step/13);await breathe()};
  await breathe(); // اعرض شاشة التحميل قبل أول خطوة تقيلة
  houses=[];blocks=[];
  for(const k of chunks){k.g.clearRect(0,0,k.w,k.h)}
  // البحر (بدقة قليلة لتوفير الذاكرة) ثم الشوارع
  const layer=document.createElement('canvas');layer.width=Math.ceil(WW*SEA_RES);layer.height=Math.ceil(LAND*SEA_RES)+32;const q=layer.getContext('2d');
  q.scale(SEA_RES,SEA_RES);drawSea(q);
  for(const k of chunks){
    const top=Math.max(k.y,SEA-60),bottom=Math.min(k.y+k.h,LAND+60);
    if(bottom>top)k.g.drawImage(layer,k.x*SEA_RES,top*SEA_RES,k.w*SEA_RES,(bottom-top)*SEA_RES,0,top-k.y,k.w,bottom-top);
  }
  layer.width=layer.height=0;await tick();
  paint(0,LAND,WW,WH,drawRoads);await tick();
  drawVillage();await tick();
  for(let c=0;c<3;c++)for(let r=0;r<3;r++){
    const X=c*SW+RD,Y=LAND+r*SH+RD,kind=SPECIAL[c+','+r];
    if(kind){
      paint(X,Y,X+1344,Y+756,q=>q.drawImage(img[kind],X,Y));
      if(kind==='base')for(const[a,b,cc,d]of BASE_BUILDINGS)blocks.push({x:X+a,y:Y+b,w:cc-a,h:d-b});
      if(kind==='center')for(const[a,b,cc,d]of CENTER_HOUSES)houses.push({x:X+a/1.5,y:Y+b/1.5,w:(cc-a)/1.5,h:(d-b)/1.5});
    }else{
      // الحي يترسم مرة واحدة ثم يتلزق على قطع الأرض
      const grid=[];
      const tmp=document.createElement('canvas');tmp.width=1344;tmp.height=756;const t=tmp.getContext('2d');
      t.translate(-X,-Y);t.fillStyle='#535d61';t.fillRect(X,Y,1344,756);drawCity(t,X,Y,grid);
      paint(X,Y,X+1344,Y+756,q=>q.drawImage(tmp,X,Y));tmp.width=tmp.height=0;
    }
    await tick();
  }
  buildMini();
}
const mini=document.createElement('canvas');mini.width=200;mini.height=Math.round(200*WH/WW);
function buildMini(){const q=mini.getContext('2d'),s=200/WW;for(const k of chunks)q.drawImage(k.c,k.x*s,k.y*s,k.w*s+.5,k.h*s+.5)}

// ───── شبكة الطرق ─────
// كل نقطة تقاطع، وجيرانها. العربيات والدبابات بتمشي من نقطة للتانية وتختار طريقها عند كل تقاطع
const nodes=new Map(),carEdges=[],tankEdges=[],baseEdges=[],villageEdges=[];
function node(x,y){
  x=Math.round(mod(x,WW));y=Math.round(y);const k=x+','+y;
  if(!nodes.has(k))nodes.set(k,{x,y,n:[]});return nodes.get(k);
}
function link(a,b,mil){
  if(a===b||a.n.some(e=>e.to===b))return;
  a.n.push({to:b,mil});b.n.push({to:a,mil});tankEdges.push([a,b]);(mil?baseEdges:a.y<SEA?villageEdges:carEdges).push([a,b]);
}
const line=(pts,mil)=>pts.slice(1).forEach((p,i)=>link(node(...pts[i]),node(...p),mil));
(function buildRoads(){
  // نقاط اتصال القطاعات بالشوارع الرئيسية
  const hx=ROWS_Y.map(()=>new Set(COLS_X)),vy=COLS_X.map(()=>new Set(ROWS_Y));
  const lines=[];
  for(let c=0;c<3;c++)for(let r=0;r<3;r++){
    const X=c*SW+RD,Y=LAND+r*SH+RD,L=COLS_X[c],R=L+SW,T=ROWS_Y[r],B=ROWS_Y[r+1],kind=SPECIAL[c+','+r];
    // يحوّل إحداثيات الصورة لإحداثيات العالم، والخارج من الحافة يوصل بالشارع الرئيسي
    const at=([px,py])=>{
      const x=px<0?L:px>1344?R:X+px,y=py<0?T:py>756?B:Y+py;
      if(px<0)vy[c].add(y);if(px>1344)vy[(c+1)%3].add(y);if(py<0)hx[r].add(x);if(py>756)hx[r+1].add(x);
      return[x,y];
    };
    const add=(pts,mil)=>lines.push([pts.map(at),mil]);
    if(!kind){
      const xs=[266,462,794,990],ys=[178,378,578];
      for(const x of xs)add([[x,-9],[x,ys[0]],[x,ys[1]],[x,ys[2]],[x,999]]);
      for(const y of ys)add([[-9,y],[xs[0],y],[xs[1],y],[xs[2],y],[xs[3],y],[1999,y]]);
    }else if(kind==='center'){
      const O=[671,379],ring=Array.from({length:16},(_,i)=>[Math.round(O[0]+124*Math.cos(i*Math.PI/8)),Math.round(O[1]+124*Math.sin(i*Math.PI/8))]);
      add([...ring,ring[0]]);
      const E=ring[0],SE=ring[2],S=ring[4],SW_=ring[6],W=ring[8],NW=ring[10],NE=ring[14];
      add([[-9,379],[150,379],W]);add([E,[993,379],[1185,379],[1999,379]]);add([S,[671,999]]);
      add([[150,-9],[150,197],[150,379],[150,663],[150,999]]);
      add([[993,-9],[993,187],[993,379],[993,577],[993,999]]);
      add([[1185,-9],[1185,190],[1185,379],[1185,577],[1185,999]]);
      add([[-9,197],[150,197],[300,193],[362,170],[407,143],NW]);
      add([NE,[867,190],[993,187],[1185,190],[1999,190]]);
      add([SE,[880,577],[993,577],[1185,577],[1999,577]]);
      add([SW_,[407,640],[333,663],[150,663],[-9,663]]);
    }else{
      add([[-9,379],[150,379],[671,379],[1000,379],[1185,379],[1999,379]],true);
      add([[150,-9],[150,195],[150,379],[150,506],[150,999]]);
      add([[1000,-9],[1000,195],[1000,379],[1000,575],[1000,999]]);
      add([[1185,-9],[1185,195],[1185,379],[1185,575],[1185,999]]);
      add([[671,-9],[671,379],[671,506],[671,999]],true);
      add([[671,379],[867,195],[1000,195],[1185,195],[1999,195]],true);
      add([[671,379],[887,575],[1000,575],[1185,575],[1999,575]],true);
      add([[-9,195],[150,195]]);add([[-9,506],[150,506],[671,506]],true);
    }
  }
  for(const[p,mil]of lines)line(p,mil);
  // طرق القرية الترابية
  const vx=[0,1,2].flatMap(c=>[COLS_X[c],c*SW+RD+672]);
  for(const y of[...V_ROWS.slice(0,2),...[0,1].map(r=>r*SH+RD+379)])line([...vx,vx[0]].map(x=>[x,y]));
  for(const x of vx)line([V_ROWS[0],RD+379,V_ROWS[1],SH+RD+379,V_ROWS[2]].map(y=>[x,y]));
  hx.forEach((set,r)=>{const a=[...set].sort((m,n)=>m-n);line([...a,a[0]].map(x=>[x,ROWS_Y[r]]))});
  vy.forEach((set,c)=>line([...set].sort((m,n)=>m-n).map(y=>[COLS_X[c],y])));
})();

// ───── العربيات والدبابات ─────
let cars=[],tanks=[];
function setPos(o){
  const dx=wrap(o.b.x-o.a.x,WW),dy=o.b.y-o.a.y,len=Math.hypot(dx,dy)||1,k=o.d/len;
  o.ux=dx/len;o.uy=dy/len;o.len=len;
  // حارة اليمين
  o.x=mod(o.a.x+dx*k-o.uy*o.lane,WW);o.y=mod(o.a.y+dy*k+o.ux*o.lane,WH);
}
function onRoad(edges,img_,speed,lane){
  let[a,b]=pick(edges);if(Math.random()<.5)[a,b]=[b,a];
  const o={a,b,d:0,lane,speed,img:img_};setPos(o);o.d=rand(0,o.len);setPos(o);o.ang=Math.atan2(o.uy,o.ux);return o;
}
function makeCars(){
  const car=edges=>onRoad(edges,'car_'+pick(CARNAMES),rand(35,80),9);
  cars=[...Array.from({length:BUSES},(_,i)=>onRoad(carEdges,['bus_red','bus_blue','bus_yellow'][i%3],rand(30,48),10)),
    ...Array.from({length:CARS},()=>car(carEdges)),...Array.from({length:VILLAGE_CARS},()=>car(villageEdges))];
}
// المسافة الآمنة: العربية تقف لو اللي قدامها قريبة في نفس الاتجاه
const CELL=72,grid=new Map();
const halfLen=o=>o.img.startsWith('bus')?24:12;
function buildGrid(){
  grid.clear();
  for(const o of cars){const k=(o.x/CELL|0)+','+(o.y/CELL|0);(grid.get(k)||grid.set(k,[]).get(k)).push(o)}
}
function blocked(o){
  const cx=o.x/CELL|0,cy=o.y/CELL|0;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of grid.get((cx+i)+','+(cy+j))||[]){
    if(p===o||p.ux*o.ux+p.uy*o.uy<.8)continue;
    const dx=wrap(p.x-o.x,WW),dy=wrap(p.y-o.y,WH),ahead=dx*o.ux+dy*o.uy,min=halfLen(o)+halfLen(p)+6;
    if(ahead>0&&ahead<min&&Math.abs(dx*o.uy-dy*o.ux)<9)return true;
  }
  return false;
}
function newTank(offscreen,base,village){
  for(let i=0;i<60;i++){
    const t=onRoad(base?baseEdges:village?villageEdges:tankEdges,'tank',Math.random()<.4?0:rand(10,24),0);
    const seen=offscreen&&Math.abs(wrap(t.x-cam.x,WW))<760&&Math.abs(wrap(t.y-cam.y,WH))<460;
    if(!seen&&!tanks.some(o=>dist(o.x,o.y,t.x,t.y)<150)){t.base=base;t.village=village;return tanks.push(t)}
  }
}
function drive(o,dt){
  if(!o.speed)return;
  // العربية اللي قدامها دبابة أو حطام بتلف وترجع
  if(o.img!=='tank'&&(o.turned=(o.turned||0)-dt)<=0){
    for(const t of[...tanks,...wrecks]){
      const dx=wrap(t.x-o.x,WW),dy=wrap(t.y-o.y,WH),ahead=dx*o.ux+dy*o.uy;
      if(ahead>0&&ahead<42&&Math.abs(dx*o.uy-dy*o.ux)<20){[o.a,o.b]=[o.b,o.a];o.d=o.len-o.d;o.turned=1.5;break}
    }
  }
  if(o.img!=='tank'){
    // لو اتزنقت أكتر من 4 ثواني تعدّي، علشان الزحمة ما تقفلش الشارع للأبد
    if((o.go=(o.go||0)-dt)<=0&&blocked(o)){if((o.stuck=(o.stuck||0)+dt)>4){o.stuck=0;o.go=1.5}return}
    o.stuck=0;
  }
  o.d+=o.speed*dt;
  if(o.d>=o.len){
    let opts=o.b.n.filter(e=>e.to!==o.a&&(o.img==='tank'||!e.mil));
    const back=o.a;o.a=o.b;o.d-=o.len;
    if(!opts.length)o.b=back;
    else{
      // الأغلب يكمّل على طول
      const straight=opts.find(e=>(wrap(e.to.x-o.a.x,WW)*o.ux+(e.to.y-o.a.y)*o.uy)/(Math.hypot(wrap(e.to.x-o.a.x,WW),e.to.y-o.a.y)||1)>.9);
      o.b=(straight&&Math.random()<.65?straight:pick(opts)).to;
    }
  }
  setPos(o);o.ang+=wrap(Math.atan2(o.uy,o.ux)-o.ang,Math.PI*2)*Math.min(1,dt*9);
}

// ───── الأسطول والطيارات ─────
let ships=[],jets=[];
function makeShips(){const keep=jets;makeFleet();jets=keep}
function makeFleet(){
  // [صورة، x، y، سرعة] — كل صف مية له سرعة واحدة حتى السفن ما تخبطش في بعض
  const lanes=[[250,18,[['ship_big',300],['ship_mid',1500],['ship_big2',2600],['ship_small',3500]]],
    [520,26,[['ship_mid',900],['ship_small',2000],['ship_big',3200]]],
    [1090,22,[['ship_small',200],['ship_big2',1300],['ship_mid',2500],['ship_big',3600]]],
    [1400,30,[['ship_mid',600],['ship_small',1900],['ship_big2',3000]]]];
  ships=lanes.flatMap(([y,speed,list])=>list.map(([n,x])=>({img:n,x,y:SEA+y,speed,hp:1,r:n==='ship_small'?28:n==='ship_mid'?70:100})));
  ships.push({img:'carrier',x:COLS_X[1]+700,y:SEA+800,speed:14,hp:CARRIER_HP,r:230});
  const X=SW+RD,Y=LAND+RD;
  jets=JETS.map(([x,y,n])=>({img:'jet'+n,x:X+x,y:Y+y,speed:0}));
}
// المسافة من نقطة القصف للسفينة (جسمها مستطيل طويل)
function shipDist(s,x,y){
  const w=img[s.img].width/2,h=img[s.img].height/2;
  return Math.hypot(Math.max(0,Math.abs(wrap(x-s.x,WW))-w/2),Math.max(0,Math.abs(wrap(y-s.y,WH))-h*.36));
}

// ───── الحالة ─────
let fires=[],booms=[],fuel=FUEL,fuelSaved=0,refueling=false,cam,heading,want,bombs,kills,high=0,falling=null,state='wait',fx=[],floats=[],wrecks=[],respawn=[],shake=0,overIn=0,toast=null,buying=false,sound=true,clock=0,ac;
async function reset(progress){
  await buildCity(progress);
  // البداية جنوب القاعدة الجوية والطيارة متجهة لأعلى
  cam={x:COLS_X[1]+22+671,y:ROWS_Y[1]+90};heading=want=-Math.PI/2;
  bombs=START_BOMBS;kills=0;falling=null;fx=[];floats=[];wrecks=[];respawn=[];tanks=[];shake=0;overIn=0;
  makeFleet();makeCars();
  // أول دبابة قدامك على طول
  const first={a:node(cam.x,ROWS_Y[1]),b:node(cam.x,LAND+RD+506),d:100,lane:0,speed:0,img:'tank',base:true};
  setPos(first);first.ang=-Math.PI/2;tanks.push(first);
  for(let i=1;i<TANKS;i++)newTank(false,i<BASE_TANKS,i>=BASE_TANKS&&i<BASE_TANKS+VILLAGE_TANKS);
  fires=[];booms=[];
}

// ───── البنزين ─────
// محفوظ لكل لاعب طول يوم الإثنين: الدور الجديد أو إعادة التحميل لا يملأ الخزان
const userId=()=>{try{return JSON.parse(localStorage.getItem('genius_user')).id}catch{return 0}};
const fuelDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(new Date());
const fuelKey=id=>'week_mon_fuel_'+id;
function readFuel(id){try{const f=JSON.parse(localStorage.getItem(fuelKey(id)));if(f&&f.day===fuelDay())return Math.max(0,Math.min(FUEL,f.left))}catch{}return FUEL}
function saveFuel(){fuelSaved=fuel;try{localStorage.setItem(fuelKey(userId()),JSON.stringify({day:fuelDay(),left:fuel}))}catch{}}
addEventListener('pagehide',()=>{if(state!=='wait')saveFuel()});
async function refuel(){
  if(refueling)return;refueling=true;
  const ok=await Week.spend(FUEL_PRICE);refueling=false;
  if(ok){fuel=FUEL;saveFuel();say('⛽ الخزان اتملى  (-'+FUEL_PRICE+' coin)');tone('square',220,660,.4,.1);resume()}
  else if(fuel<=0)outOfFuel('رصيدك لا يكفي لتموين البنزين');
  else{say('محتاج '+FUEL_PRICE+' coin لتموين البنزين');resume()}
}
function outOfFuel(note){
  state='nofuel';
  menu((note||'⛽ خلص البنزين!')+'\nالأهداف العسكرية المدمرة: '+kills,[['تموين ('+FUEL_PRICE+' coin)',refuel],['الرئيسية',()=>location.href='/']]);
}
function askFuel(){
  if(fuel>FUEL-10)return say('الخزان مليان');
  state='pause';menu('تموين الخزان بالكامل بـ '+FUEL_PRICE+' coin؟',[['موّن',refuel],['رجوع',resume]]);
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
function scorch(gg,x,y,r){
  // الأثر المتفحم يترسم على الأرض نفسها ويفضل موجود (مع مراعاة حواف العالم)
  let n=(x*7+y*13)|0;const rnd=(a,b)=>a+(b-a)*(((n=(n*1103515245+12345)&0x7fffffff)>>8)%1000)/1000;
  const blobs=Array.from({length:14},()=>({a:rnd(0,7),d:rnd(0,r*.65),r:rnd(r*.2,r*.5)}));
  const bits=Array.from({length:45},()=>({a:rnd(0,7),d:rnd(r*.4,r*1.35),s:rnd(1.5,5)}));
  const q=gg.createRadialGradient(x,y,3,x,y,r*1.15);q.addColorStop(0,'#0b0807f5');q.addColorStop(.55,'#17100ccc');q.addColorStop(1,'#1a120c00');
  gg.fillStyle=q;gg.beginPath();gg.arc(x,y,r*1.15,0,7);gg.fill();
  gg.fillStyle='#0d0a0899';for(const b of blobs){gg.beginPath();gg.arc(x+Math.cos(b.a)*b.d,y+Math.sin(b.a)*b.d,b.r,0,7);gg.fill()}
  gg.fillStyle='#14100e';for(const b of bits)gg.fillRect(x+Math.cos(b.a)*b.d,y+Math.sin(b.a)*b.d,b.s,b.s*.7);
}
// ثقب في سطح المبنى مكان القنبلة: حفرة سودا مسننة وشقوق وركام
function hole(x,y){
  const jag=(r,n)=>Array.from({length:n},(_,i)=>{const a=i/n*6.283,d=r*rand(.7,1.25);return[x+Math.cos(a)*d,y+Math.sin(a)*d]});
  const outer=jag(31,15),mid=jag(22,13),inner=jag(13,11);
  const cracks=Array.from({length:8},(_,i)=>{const a=i*.785+rand(-.3,.3);return[[x+Math.cos(a)*20,y+Math.sin(a)*20],[x+Math.cos(a+.2)*32,y+Math.sin(a+.2)*32],[x+Math.cos(a-.05)*rand(38,50),y+Math.sin(a-.05)*rand(38,50)]]});
  const rubble=Array.from({length:34},()=>{const a=rand(0,7),d=rand(20,52);return{x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,s:rand(2,7),r:rand(0,3),c:pick(['#8d8272','#b5a88f','#5b5046','#3a322c','#a0583c'])}});
  paint(x-70,y-70,x+70,y+70,q=>{
    const shape=(p,c)=>{q.beginPath();p.forEach(v=>q.lineTo(...v));q.closePath();q.fillStyle=c;q.fill()};
    q.strokeStyle='#2a211cdd';q.lineWidth=2;for(const c of cracks){q.beginPath();c.forEach(v=>q.lineTo(...v));q.stroke()}
    shape(outer,'#b09a7c');q.strokeStyle='#241b16';q.lineWidth=2;q.stroke();shape(mid,'#3a2a20');shape(inner,'#070504');
    for(const b of rubble){q.save();q.translate(b.x,b.y);q.rotate(b.r);q.fillStyle=b.c;q.fillRect(-b.s/2,-b.s/3,b.s,b.s*.66);q.strokeStyle='#241b1699';q.lineWidth=1;q.strokeRect(-b.s/2,-b.s/3,b.s,b.s*.66);q.restore()}
  });
}
const inRect=(list,x,y,r)=>list.some(h=>{const dx=Math.max(0,Math.abs(wrap(x-h.x-h.w/2,WW))-h.w/2),dy=Math.max(0,Math.abs(wrap(y-h.y-h.h/2,WH))-h.h/2);return Math.hypot(dx,dy)<r});
function addFire(x,y,t,size){fires.push({x,y,t,size,seed:rand(0,9)});if(fires.length>24)fires.shift()}
function flames(f){
  const x=sx(f.x),y=sy(f.y);if(x<-60||y<-60||x>VW+60||y>VH+60)return;
  const k=Math.min(1,f.t/3)*f.size;
  g.save();g.globalCompositeOperation='lighter';
  const q=g.createRadialGradient(x,y,0,x,y,34*k);q.addColorStop(0,'#ff8a1e77');q.addColorStop(1,'#ff5a0000');g.fillStyle=q;g.fillRect(x-34*k,y-34*k,68*k,68*k);g.restore();
  // ألسنة نار متحركة
  for(let i=0;i<6;i++){
    const a=f.seed+i*1.9,px=x+Math.cos(a)*11*k,py=y+Math.sin(a)*8*k,h=(11+7*Math.sin(clock*11+a*3))*k,w=6*k;
    for(const[c,m]of[['#d9360f',1],['#ff9a1f',.68],['#ffe16a',.38]]){
      g.fillStyle=c;g.beginPath();g.moveTo(px-w*m,py);g.quadraticCurveTo(px-w*m,py-h*m*.6,px+Math.sin(clock*8+a)*3,py-h*m*1.5);g.quadraticCurveTo(px+w*m,py-h*m*.5,px+w*m,py);g.arc(px,py,w*m,0,Math.PI);g.fill();
    }
  }
}
// الانفجار الكرتوني الكبير: يفرقع بسرعة ثم يكبر ويختفي
function drawBoom(b){
  const k=b.t/1.1,pop=Math.min(1,b.t/.14),s=b.size*(.3+.7*pop+Math.max(0,b.t-.14)*.18),im=img.boom;
  g.save();g.translate(sx(b.x),sy(b.y));g.rotate(b.rot+k*.12);g.globalAlpha=k<.6?1:Math.max(0,(1-k)/.4);
  g.drawImage(im,-s/2,-s*im.height/im.width/2,s,s*im.height/im.width);g.restore();
}
const boomAt=(x,y,size)=>booms.push({x,y,size,t:0,rot:rand(0,6.28)});

function particles(x,y,n,kind){
  for(let i=0;i<n;i++){
    const a=rand(0,7),s=kind==='smoke'?rand(5,45):kind==='debris'?rand(90,300):rand(20,190);
    const life=kind==='smoke'?rand(1.2,2.4):kind==='splash'?rand(.5,1.1):rand(.35,.85);
    const wind=kind==='smoke'?34:0;
    fx.push({kind,x,y,vx:Math.cos(a)*s+wind,vy:Math.sin(a)*s-wind*1.2,wind,life,max:life,size:kind==='debris'?rand(3,7):rand(10,26)});
  }
}
function destroyed(x,y,hits=1){
  kills++;high=Math.max(high,kills);Week.score(kills);Week.earn(TANK_REWARD*hits);
  float(x,y-30,'+'+TANK_REWARD*hits+' coin','#ffd84a');
  [523,784,1046].forEach((f,i)=>setTimeout(()=>tone('triangle',f,f,.18,.2),i*80));
}
async function impact(){
  const x=mod(cam.x,WW),y=mod(cam.y,WH);
  const shipHits=ships.filter(s=>shipDist(s,x,y)<BLAST*.6);
  const atSea=y>=SEA&&y<LAND;
  const hit=tanks.filter(t=>dist(t.x,t.y,x,y)<BLAST),planes=jets.filter(j=>dist(j.x,j.y,x,y)<BLAST);
  const civil=inRect(houses,x,y,HOUSE_HIT),building=civil||inRect(blocks,x,y,14);
  boom();shake=.5;overIn=1.8;
  if(!atSea){paint(x-90,y-90,x+90,y+90,q=>{q.globalAlpha=building?.55:1;scorch(q,x,y,BLAST)});if(building)hole(x,y);buildMini();particles(x,y,30,'debris')}
  else if(!shipHits.length)particles(x,y,60,'splash');
  if(!atSea||shipHits.length){
    boomAt(x,y,building?250:180);particles(x,y,building?16:12,'smoke');particles(x,y,14,'fire');fx.push({kind:'flash',x,y,vx:0,vy:0,life:.22,max:.22});
    // النار بتطول، وأكتر في المباني
    if(!atSea){if(building){addFire(x-6,y+4,18,1.1);for(const[a,b]of[[-34,-14],[30,-20],[24,26]])addFire(x+a,y+b,rand(10,15),rand(.65,.95))}else addFire(x,y,6,.8)}
  }
  fx.push({kind:'ring',x,y,vx:0,vy:0,life:.45,max:.45});
  cars=cars.filter(c=>dist(c.x,c.y,x,y)>=BLAST+(c.img.startsWith('bus')?16:0));
  for(const t of hit){
    tanks.splice(tanks.indexOf(t),1);wrecks.push({...t,speed:0,smoke:10});respawn.push({t:4,base:t.base,village:t.village});
    boomAt(t.x,t.y,130);addFire(t.x,t.y,10,.9);destroyed(t.x,t.y);
  }
  for(const j of planes){jets.splice(jets.indexOf(j),1);wrecks.push({...j,smoke:10});boomAt(j.x,j.y,170);addFire(j.x,j.y,10,1);destroyed(j.x,j.y)}
  for(const s of shipHits){
    if(--s.hp>0){(s.fires=s.fires||[]).push({dx:wrap(x-s.x,WW),dy:y-s.y});say('إصابة حاملة الطائرات! باقي '+s.hp);continue}
    ships.splice(ships.indexOf(s),1);wrecks.push({...s,speed:0,smoke:6,sink:6});
    for(let i=-1;i<=1;i++)boomAt(s.x+i*s.r/2,s.y,s.img==='carrier'?230:140);
    destroyed(s.x,s.y,s.img==='carrier'?CARRIER_HP:1);
  }
  // بعد تدمير الأسطول كله يوصل أسطول جديد
  if(!ships.length)respawn.push({t:8,fleet:true});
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
function menu(title,buttons,help=false){
  $('txt').textContent=title;$('help').hidden=!help;$('bar').hidden=true;$('btns').replaceChildren(...buttons.map(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{audio();fn()};return b}));$('msg').hidden=false;
}
function resume(){state='play';$('msg').hidden=true}
function progress(label,k){
  $('txt').textContent=label+'  '+Math.round(k*100)+'%';$('help').hidden=true;$('bar').hidden=false;$('bar').firstElementChild.style.width=k*100+'%';
  $('btns').replaceChildren();$('msg').hidden=false;
}
let loaded=false,busy=true,looping=false;
async function start(){
  state='wait';busy=true;
  try{
    let from=0;
    if(!loaded){await loadAssets((l,k)=>progress(l,k*.6));loaded=true;from=.6}
    await reset(k=>progress('بنجهّز المدينة…',from+(1-from)*k*.9));
    // أول رسم لقطع الأرض هنا، تحت شاشة التحميل، مش أثناء اللعب
    for(let i=0;i<chunks.length;i++){g.drawImage(chunks[i].c,0,0,64,64);await breathe()}
    progress('جاهز!',1);await breathe();
    busy=false;draw();
    if(!looping){looping=true;last=0;requestAnimationFrame(loop)}
    resume();if(fuel<=0)outOfFuel();
  }catch(e){console.error(e);menu('تعذّر تحميل اللعبة. تأكد من الإنترنت وحاول تاني',[['حاول تاني',start]])}
}
function outOfBombs(note){
  if(fuel<=0)return outOfFuel();
  state='over';
  menu((note?note+'\n':'انتهت القنابل!\n')+'الأهداف العسكرية المدمرة: '+kills,[['اشترِ قنبلة ('+BOMB_PRICE+' coin)',buy],['دور جديد',start]]);
}
function goHome(){
  state='pause';menu('الخروج للرئيسية؟ لا تنسَ الضغط على "أضف لرصيدي" أولاً',[['كمّل اللعب',resume],['خروج',()=>location.href='/']]);
}

// ───── السرعة ─────
// SPEED هي السرعة القصوى، واللاعب يقدر يهدّي لحد 30% منها
const MIN_THR=.3,THR_TOP=212,THR_BOT=410;
let throttle=1,thrPointer=null;
try{const v=+localStorage.getItem('week_mon_speed');if(v>=MIN_THR&&v<=1)throttle=v}catch{}
function setThrottle(v){throttle=Math.max(MIN_THR,Math.min(1,v));try{localStorage.setItem('week_mon_speed',throttle)}catch{}}
const slide=p=>setThrottle(MIN_THR+(1-MIN_THR)*(THR_BOT-p.y)/(THR_BOT-THR_TOP));
function speedBar(){
  const y=THR_BOT-(throttle-MIN_THR)/(1-MIN_THR)*(THR_BOT-THR_TOP);
  box(23,160,78,292,12,'#1d2c35e6','#8fa3ad');text('السرعة',62,186,17,'#fff');
  box(56,THR_TOP,12,THR_BOT-THR_TOP,6,'#14222b');box(56,y,12,THR_BOT-y,6,'#3ecf6a');
  box(34,y-11,56,22,9,'#e8862a','#fff');
  g.direction='ltr';text(Math.round(throttle*100)+'%',62,442,17,'#ffd84a');g.direction='rtl';
}

// ───── التحديث ─────
let steer=null;const keys={};
function update(dt){
  clock+=dt;
  if(toast&&(toast.life-=dt)<=0)toast=null;
  if(state==='pause'||state==='wait'||state==='nofuel'&&!falling&&overIn<=0)return;
  const turn=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0);
  if(turn)want=heading+turn*.6;
  const gas=(keys.ArrowUp||keys.w?1:0)-(keys.ArrowDown||keys.s?1:0);
  if(gas&&state==='play')setThrottle(throttle+gas*.7*dt);
  const diff=wrap(want-heading,Math.PI*2);heading+=Math.sign(diff)*Math.min(Math.abs(diff),TURN*dt);
  if(state==='play'){const v=SPEED*throttle;cam.x=mod(cam.x+Math.cos(heading)*v*dt,WW);cam.y=mod(cam.y+Math.sin(heading)*v*dt,WH)}
  buildGrid();
  for(const o of cars)drive(o,dt);
  for(const o of tanks)drive(o,dt);
  for(const s of ships){
    s.x=mod(s.x+s.speed*dt,WW);
    for(const f of s.fires||[])if(Math.random()<dt*8){particles(s.x+f.dx,s.y+f.dy,1,'smoke');particles(s.x+f.dx,s.y+f.dy,1,'fire')}
  }
  if(state==='play'){
    const before=fuel;fuel=Math.max(0,fuel-dt);
    if(before>60&&fuel<=60)say('⚠️ البنزين أوشك على النفاد');
    if(fuelSaved-fuel>=1)saveFuel();
    if(!fuel&&!falling){saveFuel();outOfFuel()}
  }
  if(falling&&(falling.t+=dt/FALL)>=1){falling=null;impact()}
  for(let i=respawn.length;i--;){const r=respawn[i];if((r.t-=dt)<=0){respawn.splice(i,1);if(r.fleet)makeShips();else newTank(true,r.base,r.village)}}
  wrecks=wrecks.filter(w=>w.sink===undefined||(w.sink-=dt)>0);
  for(const w of wrecks)if(w.smoke>0){w.smoke-=dt;if(Math.random()<dt*9){particles(w.x,w.y,1,'smoke');particles(w.x,w.y,1,'fire')}}
  for(const f of fx){f.life-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=1-dt*2.2;f.vy*=1-dt*2.2;if(f.wind){f.vx+=f.wind*dt*2.2;f.vy-=f.wind*1.2*dt*2.2}}
  fx=fx.filter(f=>f.life>0);
  for(const b of booms)b.t+=dt;booms=booms.filter(b=>b.t<1.1);
  for(const f of fires){f.t-=dt;if(Math.random()<dt*3*f.size)particles(f.x+rand(-8,8),f.y+rand(-8,8),1,'smoke')}
  fires=fires.filter(f=>f.t>0);
  floats=floats.filter(f=>(f.life-=dt)>0);
  shake=Math.max(0,shake-dt);
  // آخر قنبلة: استنى الانفجار يخلص وبعدين اعرض القائمة
  if(overIn>0)overIn-=dt;
  if(state==='play'&&!bombs&&!falling&&overIn<=0&&!buying)outOfBombs();
}

// ───── الرسم ─────
const sx=x=>MX+wrap(x-cam.x,WW),sy=y=>MY+wrap(y-cam.y,WH);
const darkCache={};
function dark(n){
  if(darkCache[n])return darkCache[n];
  const c=document.createElement('canvas');c.width=img[n].width;c.height=img[n].height;const q=c.getContext('2d');
  q.drawImage(img[n],0,0);q.globalCompositeOperation='source-atop';q.fillStyle='rgba(18,10,6,.74)';q.fillRect(0,0,c.width,c.height);
  return darkCache[n]=c;
}
function sprite(o,wreck){
  const x=sx(o.x),y=sy(o.y),im=img[o.img],k=o.img.startsWith('bus')?.36:.5,w=im.width*k,h=im.height*k;
  if(x<-w-40||y<-h-40||x>VW+w+40||y>VH+h+40)return;
  g.save();g.translate(x,y);
  // الصور الأصلية: الدبابة ماسورتها لتحت، والعربيات مقدمتها لفوق، والطيارات ثابتة
  if(o.img==='tank')g.rotate(o.ang-Math.PI/2);else if(o.img.startsWith('car'))g.rotate(o.ang+Math.PI/2);
  else if(o.img.startsWith('bus'))g.rotate(Math.cos(o.ang)<-.01?o.ang-Math.PI:o.ang);
  if(!o.img.startsWith('jet')){g.fillStyle='#0005';g.beginPath();g.roundRect(-w/2+4,-h/2+5,w,h*.8,5);g.fill()}
  g.drawImage(wreck?dark(o.img):im,-w/2,-h/2,w,h);g.restore();
}
// السفن: أثر المية ورا، والغارقة بتختفي بالتدريج
function ship(s,wreck){
  const x=sx(s.x),y=sy(s.y),im=img[s.img],w=im.width/2,h=im.height/2;
  if(x<-w-160||x>VW+w+160||y<-h-60||y>VH+h+60)return;
  g.save();g.translate(x,y);
  if(wreck){g.globalAlpha=Math.min(1,s.sink/3);g.rotate((6-s.sink)*.025)}
  else{
    // أثر المية: خطين بيتفتحوا ورا السفينة وزبد في النص
    for(let i=0;i<30;i++){
      const k=(clock*.5+i/30)%1,px=-w*.45-k*(w*.55+60),spread=h*.14+k*h*.4,j=Math.sin(i*12.9)*4;
      g.fillStyle=`rgba(232,248,252,${.3*(1-k)})`;
      for(const d of[-1,1]){g.beginPath();g.ellipse(px+j,d*spread+j,7+k*9,1.5+k*2,d*.2,0,7);g.fill()}
      g.beginPath();g.arc(px-j,j*h*.02,(2+h*.07)*(1-k*.6),0,7);g.fill();
    }
    g.strokeStyle='#e8f6f877';g.lineWidth=2;g.beginPath();
    for(const d of[-1,1]){g.moveTo(w*.5,0);g.quadraticCurveTo(w*.22,d*h*.62,-w*.3,d*h*.55)}
    g.stroke();
  }
  g.drawImage(wreck?dark(s.img):im,-w/2,-h/2,w,h);g.restore();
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
  let best=null,bd=1e9;for(const t of[...tanks,...ships,...jets]){const d=dist(t.x,t.y,cam.x,cam.y);if(d<bd){bd=d;best=t}}
  if(!best)return;const dx=wrap(best.x-cam.x,WW),dy=wrap(best.y-cam.y,WH);
  if(Math.abs(dx)<MX&&Math.abs(dy)<MY)return;
  const k=Math.min(560/Math.abs(dx||1),270/Math.abs(dy||1));
  g.save();g.translate(MX+dx*k,MY+dy*k);g.globalAlpha=.75+.25*Math.sin(clock*6);
  g.beginPath();g.arc(0,0,22,0,7);g.fillStyle='#b3261ecc';g.fill();g.rotate(Math.atan2(dy,dx));
  g.fillStyle='#fff';g.beginPath();g.moveTo(14,0);g.lineTo(-7,-10);g.lineTo(-7,10);g.fill();g.restore();
}
function minimap(){
  const X=1128,Y=752-mini.height,s=200/WW;
  box(X-4,Y-4,208,mini.height+8,8,'#1d2c35','#8fa3ad');g.drawImage(mini,X,Y);
  g.fillStyle='#ff3b2f';for(const t of[...tanks,...ships,...jets]){g.beginPath();g.arc(X+t.x*s,Y+t.y*s,t.img==='carrier'?5:2.6,0,7);g.fill()}
  g.save();g.translate(X+cam.x*s,Y+cam.y*s);g.rotate(heading);g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=1.5;g.beginPath();g.moveTo(9,0);g.lineTo(-6,-6);g.lineTo(-3,0);g.lineTo(-6,6);g.closePath();g.fill();g.stroke();g.restore();
}
function gauge(){
  const low=fuel<=60,blink=low&&clock%.6<.3;
  box(522,82,300,36,10,'#22333fe6',blink?'#ff4b3e':'#7d8f99',3);
  text('⛽',545,108,21,'#fff');
  box(564,93,150,14,6,'#14222b');if(fuel)box(564,93,Math.max(8,150*fuel/FUEL),14,6,low?'#e3261c':fuel<150?'#ffa31a':'#3ecf6a');
  g.direction='ltr';text(Math.floor(fuel/60)+':'+String(Math.floor(fuel%60)).padStart(2,'0'),744,107,18,'#fff');g.direction='rtl';
  box(772,86,44,28,7,'#e8862a');text('+',794,108,26,'#fff');
  if(low)outlined('تموين '+FUEL_PRICE+' coin',672,140,18,'#ffd84a');
}
function hud(){
  minimap();gauge();
  g.direction='rtl';
  g.drawImage(img.btn_home,23,24,78,77);
  box(23,112,78,40,10,'#1d2c35e6','#8fa3ad');text(sound?'🔊':'🔇',62,140,22,'#fff');
  speedBar();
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
  const left=cam.x-MX,top=cam.y-MY;
  for(const k of chunks)for(const ox of[-WW,0,WW])for(const oy of[-WH,0,WH]){
    const x=k.x+ox-left,y=k.y+oy-top;if(x<VW+20&&y<VH+20&&x+k.w>-20&&y+k.h>-20)g.drawImage(k.c,x,y,k.w+1,k.h+1);
  }
  for(const s of ships)ship(s);
  for(const w of wrecks)w.sink===undefined?sprite(w,true):ship(w,true);
  for(const j of jets)sprite(j);
  for(const o of cars)sprite(o);
  for(const o of tanks)sprite(o);
  for(const f of fx){
    const x=sx(f.x),y=sy(f.y),k=f.life/f.max;
    g.save();
    if(f.kind==='smoke'){g.globalAlpha=k*.38;g.fillStyle='#3a3531';g.beginPath();g.arc(x,y,f.size*(2-k),0,7);g.fill()}
    else if(f.kind==='fire'){g.globalCompositeOperation='lighter';g.globalAlpha=k;g.fillStyle=k>.65?'#ffe58a':k>.35?'#ff8a1e':'#c9280e';g.beginPath();g.arc(x,y,f.size*(.35+k*.75),0,7);g.fill()}
    else if(f.kind==='splash'){g.globalAlpha=k*.85;g.fillStyle='#e6f7fb';g.beginPath();g.arc(x,y,f.size*.3*(1.6-k),0,7);g.fill()}
    else if(f.kind==='debris'){g.globalAlpha=k;g.fillStyle='#1c1612';g.fillRect(x,y,f.size,f.size)}
    else if(f.kind==='ring'){g.globalAlpha=k;g.strokeStyle='#fff3cf';g.lineWidth=8*k;g.beginPath();g.arc(x,y,20+(1-k)*140,0,7);g.stroke()}
    else{g.globalCompositeOperation='lighter';g.globalAlpha=k;const q=g.createRadialGradient(x,y,0,x,y,150);q.addColorStop(0,'#fff');q.addColorStop(.4,'#ffb52e');q.addColorStop(1,'#ff5a0000');g.fillStyle=q;g.fillRect(x-150,y-150,300,300)}
    g.restore();
  }
  for(const f of fires)flames(f);
  for(const b of booms)drawBoom(b);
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
  if(p.x>505&&p.x<840&&p.y>78&&p.y<122)return askFuel();
  if((p.x>1124&&p.y>556)||(p.x>990&&p.y<100)||(p.x>460&&p.x<884&&p.y>690))return;
  if(p.x<110&&p.y<460){thrPointer=e.pointerId;cv.setPointerCapture(e.pointerId);return slide(p)}
  steer=e.pointerId;cv.setPointerCapture(e.pointerId);aim(p);
};
cv.onpointermove=e=>{if(e.pointerId===thrPointer)return slide(pos(e));if(e.pointerId===steer&&state==='play')aim(pos(e))};
cv.onpointerup=cv.onpointercancel=e=>{if(e.pointerId===thrPointer)thrPointer=null;if(e.pointerId===steer)steer=null};
addEventListener('keydown',e=>{
  keys[e.key]=true;
  if(e.key==='ArrowUp'||e.key==='ArrowDown')e.preventDefault();
  if(e.code==='Space'){e.preventDefault();if(!e.repeat){audio();drop()}}
});
addEventListener('keyup',e=>delete keys[e.key]);
addEventListener('blur',()=>{for(const k in keys)delete keys[k]});

let last=0;function loop(now){const dt=Math.min(.04,(now-(last||now))/1000);last=now;if(!busy){update(dt);draw()}requestAnimationFrame(loop)}
(async()=>{
  $('txt').style.whiteSpace='pre-line';
  // لو الخزان فاضي لا نخصم رسوم دخول: اللاعب أصلاً محتاج يموّن
  await Week.enter({key:'mon',day:'Monday',dayName:'الإثنين',free:id=>readFuel(id)<=0});
  high=Week.best;fuel=fuelSaved=readFuel(userId());
  const items=[['🎯','دمّر الأهداف العسكرية: الدبابات والطيارات والسفن'],['🏠','ابتعد عن البيوت السلمية: كل بيت = \u2066-'+HOUSE_FINE+' coin\u2069'],
    ['👆','المس الشاشة أو اسحب لتغيير اتجاه الطيارة'],['💣','اضغط DROP BOMB لما الهدف يبقى جوه الدايرة الحمراء'],['🎚️','اتحكم في السرعة من الشريط اللي على الشمال'],
    ['💰','كل هدف = \u2066+'+TANK_REWARD+' coin\u2069'],['🚢','حاملة الطائرات محتاجة '+CARRIER_HP+' قنابل'],['➕','تبدأ بقنبلتين، والقنبلة الزيادة بـ '+BOMB_PRICE+' coin'],['⛽','البنزين '+FUEL/60+' دقائق، والتموين بـ '+FUEL_PRICE+' coin']];
  $('help').replaceChildren(...items.map(([icon,t])=>{const li=document.createElement('li'),b=document.createElement('b'),sp=document.createElement('span');b.textContent=icon;sp.textContent=t;li.append(b,sp);return li}));
  menu('مغامرة الإثنين',[['ابدأ',start]],true);
})();
