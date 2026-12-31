import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const $ = i => document.getElementById(i), cv = $('c'), V = THREE.Vector3;
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
R.setSize(1344, 756, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping;
const S = new THREE.Scene(); S.background = new THREE.Color('#071225'); 
const cam = new THREE.PerspectiveCamera(42, 16 / 9, .1, 600);
S.add(new THREE.HemisphereLight('#cfe0ff', '#2a4a20', 1.4));
for (const [x, z, p, sh] of [[-10, 6, 2.2, true], [12, -4, 1.2], [0, -20, .8]]) {
  const l = new THREE.DirectionalLight('#fff5e0', p); l.position.set(x, 14, z); l.castShadow = !!sh;
  l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -12, right: 12, top: 14, bottom: -14 }); S.add(l);
}
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
const add = (geo, m, x = 0, y = 0, z = 0, parent = S) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

// ───── الملعب (نقطة الجزاء z=0 وخط المرمى z=-11) ─────
const GZ = -11, GW = 3.66, GH = 2.44;
const PW = 75, PL = 115, PZ = 40, END = GZ + 105, MID = GZ + 52.5; // أرضية كاملة، ملعب 68×105
const grass = tex(1024, 2048, (g, w, h) => {
  const X = x => (x + PW / 2) * w / PW, Y = z => (z - PZ + PL / 2) * h / PL, sx = w / PW, sy = h / PL;
  for (let z = PZ - PL / 2, i = 0; z < PZ + PL / 2; z += 5.25, i++) { g.fillStyle = i % 2 ? '#2f7d2c' : '#3a9134'; g.fillRect(0, Y(z), w, 5.25 * sy + 1); }
  for (let i = 0; i < 90000; i++) { g.fillStyle = Math.random() < .5 ? '#0002' : '#fff1'; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
  g.strokeStyle = g.fillStyle = '#eee'; g.lineWidth = 3;
  const box = (x, z0, z1) => g.strokeRect(X(-x), Y(Math.min(z0, z1)), 2 * x * sx, Math.abs(z1 - z0) * sy);
  const arc = (z, r, a, b) => { g.beginPath(); g.ellipse(X(0), Y(z), r * sx, r * sy, 0, a, b); g.stroke(); };
  const dot = z => { g.beginPath(); g.ellipse(X(0), Y(z), .15 * sx, .15 * sy, 0, 0, 7); g.fill(); };
  box(34, GZ, END); g.beginPath(); g.moveTo(X(-34), Y(MID)); g.lineTo(X(34), Y(MID)); g.stroke(); arc(MID, 9.15, 0, 7); dot(MID);
  for (const [line, d, a] of [[GZ, 1, .645], [END, -1, Math.PI + .645]]) {
    box(20.16, line, line + d * 16.5); box(9.16, line, line + d * 5.5);
    dot(line + d * 11); arc(line + d * 11, 9.15, a, a + Math.PI - 1.29);
  }
});
const ground = add(new THREE.PlaneGeometry(PW, PL), mat('#fff', { map: grass, roughness: 1 }), 0, 0, PZ); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.castShadow = false;
const white = mat('#f4f4f4', { roughness: .3 });
for (const x of [-GW, GW]) add(new THREE.CylinderGeometry(.06, .06, GH, 16), white, x, GH / 2, GZ);
add(new THREE.CylinderGeometry(.06, .06, GW * 2 + .12, 16), white, 0, GH, GZ).rotation.z = Math.PI / 2;
const netTex = (rx, ry) => { const t = tex(32, 32, g => { g.strokeStyle = '#fffc'; g.lineWidth = 2; g.strokeRect(0, 0, 32, 32); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: 2, depthWrite: false }); };
const net = add(new THREE.PlaneGeometry(GW * 2, GH), netTex(48, 16), 0, GH / 2, GZ - 1.6); net.castShadow = false;
add(new THREE.PlaneGeometry(GW * 2, 1.6), netTex(48, 10), 0, GH, GZ - .8).rotation.x = Math.PI / 2;
for (const x of [-GW, GW]) add(new THREE.PlaneGeometry(1.6, GH), netTex(10, 16), x, GH / 2, GZ - .8).rotation.y = Math.PI / 2;
// المرمى التاني: نسخة من المرمى الأول
for (const o of S.children.filter(o => o.isMesh && o !== ground && o.position.z <= GZ)) {
  const c = o.clone(); c.position.z = GZ + END - o.position.z; S.add(c);
}
let seatCrowd;
const time = { value: 0 }, cheer = { value: 0 };
{
  const N = 5200, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  const wave = (geo, o) => {
    const m = new THREE.MeshLambertMaterial(o);
    m.onBeforeCompile = sh => { sh.uniforms.time = time; sh.uniforms.cheer = cheer; sh.vertexShader = 'uniform float time,cheer;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x * 2.7 + instanceMatrix[3].z * 4.1 + instanceMatrix[3].y * 3.3;
      transformed.y += max(0.0, sin(time * (3.0 + cheer * 6.0) + ph)) * (0.08 + cheer * 0.35);
      transformed.x += sin(time * 2.0 + ph) * 0.05 * transformed.y;`); };
    const i = new THREE.InstancedMesh(geo, m, N); i.frustumCulled = false; S.add(i); return i;
  };
  const bodies = wave(new THREE.CapsuleGeometry(.16, .3, 3, 8)), heads = wave(new THREE.SphereGeometry(.12, 8, 6).translate(0, .42, 0));
  bodies.count = heads.count = 0;
  seatCrowd = seats => {
    const sampler = new MeshSurfaceSampler(seats).build(), p = new V();
    for (let i = 0; i < N; i++) {
      sampler.sample(p); p.applyMatrix4(seats.matrixWorld); p.y += .25;
      m4.compose(p, q, new V(1, 1, 1)); bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
      bodies.setColorAt(i, col.setHSL(Math.random() < .5 ? .98 : Math.random(), .75, .45)); heads.setColorAt(i, col.setHSL(.07, .5, .3 + Math.random() * .35));
    }
    bodies.count = heads.count = N;
    for (const o of [bodies, heads]) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
  };
}
// تركيب الملعب: مقاس حقيقي، وخط مرماه على z = -11
function placeStadium(model) {
  const k = .0975; model.scale.setScalar(k); model.position.set(-203.5 * k, -.5 * k - .03, GZ + 684 * k);
  S.add(model); model.updateMatrixWorld(true);
  let seats;
  model.traverse(o => {
    if (/^(goal|net|field)/i.test(o.name)) o.visible = false;
    if (o.isMesh && /seats_1_2/i.test(o.name + o.parent.name)) seats = o;
  });
  if (seats) seatCrowd(seats);
  putAds(model);
}
// ───── لوحات الإعلانات: دوري العباقرة ─────
function putAds(model) {
  const art = [['#0a1f5c', '#ffc53d', 'دوري العباقرة', 'اختبر معلوماتك'], ['#ffc53d', '#0a1f5c', 'دوري العباقرة', 'تحدّى صحابك والعب دلوقتي'], ['#7a0f23', '#fff', 'دوري العباقرة', 'dawry-el-3bakera.vercel.app']]
    .map(([bg, fg, big, small]) => new THREE.MeshBasicMaterial({ toneMapped: false, map: tex(1024, 64, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.direction = 'rtl'; g.font = '900 44px system-ui'; g.fillText(big, w * .73, h / 2 + 2, w * .45);
      g.direction = 'ltr'; if (/[\u0600-\u06FF]/.test(small)) g.direction = 'rtl'; g.font = 'bold 32px system-ui'; g.fillText(small, w * .26, h / 2 + 2, w * .48);
    }) }));
  const signs = []; model.traverse(o => o.isMesh && /^sign/i.test(o.name) && signs.push(o));
  signs.forEach((o, i) => {
    const box = new THREE.Box3().setFromObject(o), size = box.getSize(new V()), c = box.getCenter(new V()), alongX = size.x > size.z;
    // الوش ناحية الملعب
    const dir = alongX ? new V(0, 0, Math.sign(MID - c.z)) : new V(-Math.sign(c.x), 0, 0);
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? size.x : size.z, size.y), art[i % art.length]);
    ad.position.copy(c).addScaledVector(dir, (alongX ? size.z : size.x) / 2 + .02); ad.rotation.y = Math.atan2(dir.x, dir.z); S.add(ad);
  });
}
const ball = add(new THREE.SphereGeometry(.11, 32, 24), mat('#fff', { roughness: .4, map: tex(512, 256, g => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#151515';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(i * 85 + r % 2 * 42 + 20 * Math.cos(k * 1.256), 50 + r * 78 + 20 * Math.sin(k * 1.256)); g.fill(); }
}) }), 0, .11, 0);

// مجسم الكورة: يتظبط على نصف قطر 0.11 ويتركب مكان الكورة المرسومة
const ballMats = [];
function placeBall(g) {
  const box = new THREE.Box3().setFromObject(g.scene), k = .22 / box.getSize(new V()).x, holder = new THREE.Group();
  g.scene.position.sub(box.getCenter(new V())); holder.add(g.scene); holder.scale.setScalar(k);
  g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.renderOrder = 5; ballMats.push(o.material); o.material.depthTest = state !== 'aim'; } });
  ball.material.visible = false; ball.add(holder);
}

// ───── اللاعبين: مجسم حقيقي يتبع حركات Mixamo ─────
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), done = {};
// الوزن = حجم الملف بالكيلوبايت، عشان النسبة تمشي مع التحميل الفعلي
const SIZES = { player: 1839, kick: 62, idle: 126, miss: 84, block: 85, block2: 82, scoop: 91, ball: 333, stadium: 5044, celebrate: 661 };
const FILES = Object.keys(SIZES), TOTAL = Object.values(SIZES).reduce((x, y) => x + y, 0);
let pct = 0;
const show = (pc, text) => { pct = Math.max(pct, Math.round(pc)); $('bar').style.width = pct + '%'; $('pc').textContent = pct + '%'; if (text) $('step').textContent = text; };
// التحميل = 0..90%، وتجهيز الملعب = 90..100%
const progress = (n, v) => { done[n] = v; show(FILES.reduce((x, f) => x + (done[f] || 0) * SIZES[f], 0) / TOTAL * 90); };
const load = n => loader.loadAsync(`models/${n}.glb`, e => progress(n, Math.min(e.loaded / (e.total || SIZES[n] * 1024), .99))).then(g => (progress(n, 1), g));
// حركات الاحتفال (Transition ثم Jog ثم Laying) متحولة من FBX لملف واحد
const loadCelebrate = () => fetch('models/celebrate.json').then(r => { if (!r.ok) throw new Error('celebrate ' + r.status); return r.json(); })
  .then(j => (progress('celebrate', 1), Object.fromEntries(Object.entries(j).map(([k, c]) => [k, THREE.AnimationClip.parse(c)]))));
const paintNow = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));
const key = n => n.replace(/^mixamorig\d*:?/, '');
// تلوين الزي حسب موضع النقطة على الجسم، وطباعة الظهر والصدر على التيشرت
function paint(m, code, uniforms) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'varying vec3 vP,vN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN = normal;');
    sh.fragmentShader = 'varying vec3 vP,vN;\nuniform sampler2D tf,tb;uniform vec3 c1,c2;\n' + sh.fragmentShader.replace('#include <map_fragment>', code);
  };
  m.customProgramCacheKey = () => code; return m;
}
function dress(anim, model, kit) {
  const root = new THREE.Group(), body = clone(model), src = anim.scene, from = {}, b = {}, list = [];
  root.add(body); S.add(root);
  src.traverse(o => from[key(o.name)] = o); src.updateMatrixWorld(true);
  const shirtMat = paint(mat('#fff'), `if (vP.y < 1.0) discard; // قص ذيل الجاكيت عشان يبقى تيشرت كورة
    vec3 col = c1;
    if (abs(vP.x) < .17 && vP.y > 1.1 && vP.y < 1.52) { bool fr = vN.z > 0.0; vec2 uv = vec2((fr ? vP.x : -vP.x) / .34 + .5, (vP.y - 1.1) / .42);
      vec4 d = fr ? texture2D(tf, uv) : texture2D(tb, uv); col = mix(col, d.rgb, d.a); }
    diffuseColor.rgb = col;`, { c1: { value: new THREE.Color(kit.shirt) }, tf: { value: kit.front }, tb: { value: kit.back } });
  const legMat = paint(mat('#fff'), `diffuseColor.rgb = vP.y > .62 ? c1 : vP.y > .47 ? vec3(.45, .22, .12) : c2;`, { c1: { value: new THREE.Color(kit.short) }, c2: { value: new THREE.Color(kit.sock) } });
  // شعر قصير مرسوم على الرأس بعد ما شلنا القبعة
  const eye = body.getObjectByName('EyeLeft'); eye.geometry.computeBoundingBox();
  const eyeY = eye.geometry.boundingBox.getCenter(new V()).y;
  body.traverse(o => {
    if (o.isMesh && o.name.includes('Head') && !o.name.includes('Headwear')) {
      const skin = o.material.clone(), code = `#include <map_fragment>
        float line = vP.z > .06 ? c1.x + .065 : vP.z > -.01 ? c1.x + .03 : c1.x - .055;
        if (vP.y > line) diffuseColor.rgb = vec3(.012, .008, .006);`;
      o.material = paint(skin, code, { c1: { value: new THREE.Color(eyeY, 0, 0) } });
    }
    if (o.isBone) { b[o.name] = o; list.push(o); }
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    if (o.name.includes('Headwear') || o.name.includes('Beard')) o.visible = false;
    if (o.name.includes('Outfit_Top')) o.material = shirtMat;
    if (o.name.includes('Outfit_Bottom')) o.material = legMat;
    if (o.name.includes('Footwear')) o.material = mat('#111', { roughness: .35 });
  });
  body.updateMatrixWorld(true);
  const ratio = b.Hips.getWorldPosition(new V()).y / from.Hips.getWorldPosition(new V()).y, world = new Map(), tmp = new THREE.Quaternion();
  const sync = () => {
    src.updateMatrixWorld(true); world.clear();
    for (const o of list) {
      const parent = world.get(o.parent) || new THREE.Quaternion(), s = from[o.name], q = new THREE.Quaternion();
      if (s) { s.getWorldQuaternion(q); o.quaternion.copy(tmp.copy(parent).invert()).multiply(q); } else q.copy(parent).multiply(o.quaternion);
      world.set(o, q);
    }
    s_.setFromMatrixPosition(from.Hips.matrixWorld).multiplyScalar(ratio); b.Hips.position.copy(b.Hips.parent.position.y ? s_.sub(b.Hips.parent.position) : s_);
  };
  const s_ = new V(), mixer = new THREE.AnimationMixer(src);
  let cur;
  return { root, b, mixer, sync, update(dt) { mixer.update(dt); sync(); }, play(clip, once, speed = 1) { mixer.stopAllAction(); const a = mixer.clipAction(clip); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.timeScale = speed; a.reset().play(); return cur = a; },
    // انتقال ناعم من الحركة الحالية لحركة تانية
    fade(clip, sec, once, speed = 1) { const a = mixer.clipAction(clip).reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.timeScale = speed; a.play(); if (cur && cur !== a) a.crossFadeFrom(cur, sec); return cur = a; } };
}
const image = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const shirtTex = draw => tex(512, 512, g => { g.textAlign = 'center'; draw(g); });

// ───── الأصوات ─────
const audio = new (window.AudioContext || window.webkitAudioContext)(), sounds = {};
// [الملف، الصوت، تكرار] — صوت الجماهير واطي
for (const [name, volume, loop] of [['crowd', .12, true], ['kick', 1], ['post', .9]])
  fetch(`assets/${name}.mp3`).then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)).then(buffer => {
    const gain = audio.createGain(); gain.gain.value = volume; gain.connect(audio.destination);
    sounds[name] = { buffer, gain, loop }; if (loop) sound(name);
  }).catch(e => console.warn('sound', name, e));
function sound(name) {
  const x = sounds[name]; if (!x || (!x.loop && audio.state !== 'running')) return;
  const src = audio.createBufferSource(); src.buffer = x.buffer; src.loop = !!x.loop; src.connect(x.gain); src.start();
}
// المتصفح مش بيشغّل صوت غير بعد لمسة من اللاعب
for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, () => audio.state !== 'running' && audio.resume(), true);
document.addEventListener('visibilitychange', () => document.hidden ? audio.suspend() : audio.resume());

// ───── تعليق المباراة (assets/commentary1) ─────
const LINES = { open: ['open1', 'open2'], first: ['first'], before: ['before1'], goal: ['goal1', 'goal2'], save: ['save1', 'save2'], miss: ['miss'], post: ['miss'], replay: ['replay'] };
const voice = {}; let talking = null;
const loadVoices = () => Promise.all([...new Set(Object.values(LINES).flat())].map(n =>
  fetch(`assets/commentary1/${n}.mp3`).then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b)).then(b => voice[n] = b).catch(e => console.warn('sound', n, e))));
const duck = v => sounds.crowd && sounds.crowd.gain.gain.setTargetAtTime(v, audio.currentTime, .2);
function hush() { if (talking) { talking.onended = null; talking.stop(); talking = null; } duck(.12); }
// بيختار مقطع عشوائي من النوع (أو الأنواع) المطلوبة، والمقطع الجديد بيوقف اللي قبله
function say(...kinds) {
  hush(); const pool = kinds.flatMap(k => LINES[k]).filter(n => voice[n]); if (!pool.length || audio.state !== 'running') return 0;
  const src = audio.createBufferSource(); src.buffer = voice[pool[Math.random() * pool.length | 0]]; src.connect(audio.destination);
  src.onended = () => { talking = null; duck(.12); }; duck(.06); src.start(); talking = src; return src.buffer.duration;
}

// ───── الإعادة: بنسجّل الركلة ونعرضها تاني بسرعة عادية ثم بطيئة ─────
let tape = [], nodes = [], clockRec = 0, replay = null;
function record(dt) {
  clockRec += dt; const data = new Float32Array(nodes.length * 10);
  nodes.forEach((o, i) => { o.position.toArray(data, i * 10); o.quaternion.toArray(data, i * 10 + 3); o.scale.toArray(data, i * 10 + 7); });
  tape.push({ at: clockRec, data, state });
}
function pose(data) {
  nodes.forEach((o, i) => { o.position.fromArray(data, i * 10); o.quaternion.fromArray(data, i * 10 + 3); o.scale.fromArray(data, i * 10 + 7); });
}
// زوايا الكاميرا: [مكانها، ومدى متابعتها للكرة]
const ANGLES = [[[9, 2.2, -4], 1], [[-7, 1, -8.5], 1], [[2.4, 2.4, GZ - 4.6], .7], [[5, 7.5, 1], .8], [[-1.6, .7, 2.6], 1]];
function startReplay() {
  if (tape.length < 2) return endReplay();
  const i = Math.random() * ANGLES.length | 0, j = (i + 1 + (Math.random() * (ANGLES.length - 1) | 0)) % ANGLES.length;
  const kickAt = (tape.find(f => f.state === 'fly') || tape[0]).at;
  replay = { passes: [{ angle: i, speed: 1, from: tape[0].at, label: 'إعادة' }, { angle: j, speed: .35, from: Math.max(tape[0].at, kickAt - .3), label: 'إعادة بطيئة' }], n: 0, at: tape[0].at, kickAt };
  state = 'replay'; $('hud').hidden = true; $('cine').hidden = false;
  // تعليق النتيجة بيشتغل مع الإعادة: الجول يختار من تعليقات الجول والإعادة، وغيره من تعليقات نتيجته بس
  shot.goal ? say('goal', 'replay') : say(shot.kind); startPass();
}
function startPass() {
  const p = replay.passes[replay.n]; replay.at = p.from; $('cap').textContent = p.label;
  pose(tape[0].data); gaze.copy(ball.position);
}
function replayFrame(dt) {
  const p = replay.passes[replay.n], before = replay.at; replay.at += dt * p.speed;
  if (before <= replay.kickAt && replay.at > replay.kickAt) sound('kick');
  const f = tape.find(f => f.at >= replay.at);
  if (!f) { if (++replay.n < replay.passes.length) return startPass(); return endReplay(); }
  pose(f.data);
  const [pos, follow] = ANGLES[p.angle];
  cam.position.fromArray(pos); want.set(0, 1, GZ).lerp(ball.position, follow); gaze.lerp(want, 1 - Math.exp(-dt * 10)); cam.lookAt(gaze);
  $('fade').style.opacity = Math.max(0, 1 - (replay.at - p.from) / p.speed / .25);
}
function endReplay() {
  const goal = shot.goal; replay = null; tape = []; $('cine').hidden = true; $('hud').hidden = false;
  reset(); if (!goal) over();
}

// ───── اللعب ─────
let player, keeper, clips, kickClip, contact = .7, streak = 0, state = 'wait', t = 0, shot, swipe, side = 0, prev = new V();
const spot = new V(0, .11, 0), hud = () => { $('score').textContent = streak; $('best').textContent = Week.best; $('news').className = ''; $('news').textContent = ''; };
const news = (text, cls) => { $('news').textContent = text; $('news').className = cls; };
function reset() {
  state = 'aim'; t = 0; player.root.position.copy(home); player.root.rotation.set(0, Math.PI, 0); ball.position.copy(spot); net.position.z = GZ - 1.6;
  player.play(celeb.idle); player.update(0);
  keeper.play(clips.idle); keeper.root.position.set(0, 0, GZ + .25); keeper.root.rotation.set(0, 0, 0); keeper.root.scale.x = 1; side = 0;
  cam.position.set(0, 2.7, 6.6); cam.lookAt(0, .8, -7); ball.material.depthTest = false; ballMats.forEach(m => m.depthTest = false); ball.renderOrder = 5; hud();
}
function shoot(target, power, curve) {
  state = 'run'; t = 0; tape = []; clockRec = 0; say('before'); record(0); ball.material.depthTest = true; ballMats.forEach(m => m.depthTest = true); player.mixer.timeScale = 1; player.fade(kickClip, .2, true);
  shot = { target, curve, T: 1.05 - .6 * power };
}
function dive() {
  side = [-1, 0, 1][Math.random() * 3 | 0];
  const pool = side ? [clips.miss, clips.block, clips.block2] : [clips.block, clips.scoop];
  keeper.root.scale.x = side < 0 ? -1 : 1;
  keeper.play(pool[Math.random() * pool.length | 0], true, 1.6);
}
function finish(goal, why) {
  state = 'done'; t = 0;
  if (goal) { streak++; Week.earn(1); Week.score(streak); }
  $('score').textContent = streak; $('best').textContent = Week.best; goal ? news('GooooooooooooooL!', 'goal') : news(why, 'miss');
  shot.goal = goal; shot.kind = goal ? 'goal' : why === 'الحارس صدها!' ? 'save' : why.includes('العارضة') ? 'post' : 'miss';
  hush(); // مفيش تعليق على النتيجة غير لما الإعادة تبدأ
}
function over() {
  state = 'over'; $('txt').textContent = `انتهى الدور — سلسلتك ${streak}`;
  const again = document.createElement('button'); again.textContent = 'العب من جديد';
  again.onclick = () => { streak = 0; $('msg').hidden = true; reset(); say('first'); };
  $('btns').replaceChildren(again); $('msg').hidden = false;
}

// ───── احتفال الجول: وقفة، جري، وبعدين ينام على النجيلة ─────
const home = new V(), RUN = new V(.85, 0, .52).normalize(), from0 = new V(), to0 = new V(), want = new V(), gaze = new V();
let celeb, ct = 0, phase = 0;
let ending = 'sit';
function celebrate() {
  const choices = ['lay', 'victory', 'sit'].filter(n => n !== ending); ending = choices[Math.random() * choices.length | 0];
  state = 'celebrate'; ct = 0; phase = 0; gaze.set(0, .8, -7);
  // التسديدة بتحرك الجسم لقدام، فننقل الـ root لمكان الوسط مع الانتقال عشان اللاعب ما يتزحلقش
  player.root.updateMatrixWorld(true); player.b.Hips.getWorldPosition(to0).setY(0); from0.copy(player.root.position);
  player.mixer.timeScale = 1; player.fade(celeb.stand, .35, true);
}
function celebrateFrame(dt) {
  ct += dt; const p = player.root.position;
  if (phase === 0) { p.lerpVectors(from0, to0, Math.min(ct / .35, 1)); if (ct >= .65) { phase = 1; player.fade(celeb.jog, .25, false, 1.3); } }
  if (phase === 1) {
    let d = Math.atan2(RUN.x, RUN.z) - player.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    player.root.rotation.y += d * Math.min(dt * 7, 1);
    p.addScaledVector(RUN, 3.2 * Math.min((ct - .65) / .4, 1) * dt);
    if (ct >= 3.1) { phase = 2; player.fade(celeb[ending], .6, true); }
  }
  if (phase === 2) p.addScaledVector(RUN, 3.2 * Math.max(0, 1 - (ct - 3.1) / .7) * dt);
  // الكاميرا تسبقه وهو بيجري، وتطلع فوقه لما ينام
  const end = phase === 2, [dist, height, aim] = !end ? [4.2, 1.7, 1] : { lay: [1.8, 3.1, .2], victory: [3.6, 1.5, 1], sit: [3.8, 1.5, .8] }[ending];
  want.copy(p).addScaledVector(RUN, dist); want.y = height;
  cam.position.lerp(want, 1 - Math.exp(-dt * (end ? 2 : 3)));
  want.copy(p).setY(aim); gaze.lerp(want, 1 - Math.exp(-dt * 6)); cam.lookAt(gaze);
  if (ct >= (ending === 'lay' ? 5.8 : 7)) startReplay();
}

// ───── السحب من الكرة: الاتجاه = التصويب، والسرعة = القوة ─────
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * 1344 / r.width, y: (e.clientY - r.top) * 756 / r.height, t: e.timeStamp }; };
const onScreen = p => { const v = p.clone().project(cam); return { x: (v.x + 1) * 672, y: (1 - v.y) * 378 }; };
cv.onpointerdown = e => { if (state === 'celebrate') { if (ct > .5) startReplay(); return; } if (state !== 'aim') return; const p = at(e); const near = v => { const o = onScreen(v); return Math.hypot(p.x - o.x, p.y - o.y) < 90; };
  if (near(ball.position)) { swipe = [p]; cv.setPointerCapture(e.pointerId); } };
cv.onpointermove = e => swipe && swipe.push(at(e));
cv.onpointercancel = () => swipe = null;
cv.onpointerup = e => {
  if (!swipe) return; const pts = [...swipe, at(e)], a = pts[0], z = pts.at(-1); swipe = null;
  const dx = z.x - a.x, dy = z.y - a.y, len = Math.hypot(dx, dy); if (len < 60 || dy > -30) return;
  const power = THREE.MathUtils.clamp((len / Math.max(z.t - a.t, 30) - .4) / 3, 0, 1), o = onScreen(spot);
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((o.x + dx * 1.7) / 672 - 1, 1 - (o.y + dy * 1.5) / 378), cam);
  const target = ray.ray.intersectPlane(new THREE.Plane(new V(0, 0, 1), -GZ), new V()); if (!target) return;
  target.y = Math.max(.11, target.y + Math.max(0, power - .6) * 1.8);
  const mid = pts[pts.length >> 1], bend = ((mid.x - a.x) * dy - (mid.y - a.y) * dx) / len;
  shoot(target, power, THREE.MathUtils.clamp(-bend / 60, -1.3, 1.3));
};

// ───── استعراض الستاد: لقطات [المدة، العنوان، مسار الكاميرا، نقطة النظر من → إلى] ─────
const curve = (...p) => new THREE.CatmullRomCurve3(p.map(a => new V(...a)));
const v3 = (...a) => new V(...a);
const SHOTS = [
  [3.2, 'أهلاً بيكم في الستاد', curve([30, 34, 92], [40, 26, MID], [26, 19, 6]), v3(0, 0, MID), v3(0, 1, 2)],
  [2.6, 'الجماهير مولّعة المدرجات', curve([-19, 5, 22], [-22, 4.5, 6], [-17, 5, -9]), v3(-34, 4, 8), v3(-24, 4, -20)],
  [2.2, 'الحارس جاهز', curve([4.5, 1.1, -5], [1.8, 1.3, -6.4], [.6, 1.5, -7.4]), v3(0, 1.1, GZ), v3(0, 1.2, GZ)],
  [3, 'دورك تسدد', curve([-3.4, 1.5, -3], [-4.2, 2, 3], [0, 2.7, 6.6]), v3(0, 1, .6), v3(0, .8, -7)],
];
const INTRO = SHOTS.reduce((a, s) => a + s[0], 0), look = new V();
let pace = 1;
function intro() {
  let u = t / pace, i = 0;
  while (i < SHOTS.length - 1 && u > SHOTS[i][0]) u -= SHOTS[i++][0];
  const [dur, title, path, a, b] = SHOTS[i], k = THREE.MathUtils.smoothstep(u / dur, 0, 1);
  path.getPoint(k, cam.position); cam.lookAt(look.lerpVectors(a, b, k));
  if ($('cap').textContent !== title) $('cap').textContent = title;
  // إظلام خفيف بين اللقطات
  $('fade').style.opacity = Math.max(0, 1 - u / .25, i < SHOTS.length - 1 ? 1 - (dur - u) / .25 : 0);
  cheer.value = i === 1 ? 1 : cheer.value;
  if (t >= INTRO * pace) endIntro();
}
function startIntro() {
  reset(); state = 'intro'; t = 0;
  ball.material.depthTest = true; ballMats.forEach(m => m.depthTest = true);
  $('hud').hidden = true; $('cine').hidden = false;
}
function endIntro() {
  if (state !== 'intro') return;
  $('cine').hidden = true; $('hud').hidden = false; reset();
  $('txt').textContent = 'اسحب بسرعة من الكرة ناحية المكان اللي عايز تسدد فيه. ضياع ركلة واحدة ينهي الدور';
  const go = document.createElement('button'); go.textContent = 'ابدأ'; go.onclick = () => { $('msg').hidden = true; say('first'); };
  $('btns').replaceChildren(go); $('msg').hidden = false;
}
$('skip').onclick = () => { if (state === 'replay') { hush(); endReplay(); } else { hush(); endIntro(); } };
// بعد الجول: الحارس يقوم من ميلته ويلف وشه لقدام بدل العارضة
const lSh = new V(), rSh = new V();
function faceForward(dt) {
  const r = keeper.root, k = Math.min(dt * 5, 1);
  r.rotation.z -= r.rotation.z * k; r.position.y -= r.position.y * k; r.updateMatrixWorld(true);
  keeper.b.LeftShoulder.getWorldPosition(lSh).sub(keeper.b.RightShoulder.getWorldPosition(rSh));
  lSh.multiplyScalar(r.scale.x); // النسخة المعكوسة بتبدل اليمين والشمال
  r.rotation.y += Math.atan2(lSh.z, lSh.x) * k;
}
const clock = new THREE.Clock(), part = new V();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), .05); t += dt;
  if (state !== 'replay') { player.update(dt); keeper.update(dt); }
  if (state === 'intro') intro();
  time.value += dt; cheer.value += (((['done', 'celebrate', 'replay'].includes(state) && shot.goal) ? 1 : 0) - cheer.value) * dt * 4;
  if (state === 'run' && t >= contact) { state = 'fly'; t = 0; dive(); sound('kick'); }
  if (state === 'fly' || (state === 'done' && shot.goal !== undefined)) {
    const k = Math.min(t / .5, 1);
    if (state === 'fly') { keeper.root.position.x = side * 2.3 * k; keeper.root.position.y = side ? Math.sin(k * 2.4) * .45 : 0; keeper.root.rotation.z = -side * k * .9; }
  }
  if ((state === 'done' || state === 'celebrate') && shot.goal && (state === 'celebrate' || t > .55)) faceForward(dt);
  if (state === 'fly') {
    const u = t / shot.T, { target: g, T } = shot; prev.copy(ball.position);
    ball.position.lerpVectors(spot, g, u); ball.position.y += 4.9 * T * T * u * (1 - u); ball.position.x += shot.curve * 4 * u * (1 - u);
    ball.rotation.x -= dt * 22; ball.rotation.y += dt * shot.curve * 15;
    if (u > .8 && Object.values(keeper.b).some(o => o.getWorldPosition(part).distanceTo(ball.position) < .27)) finish(false, 'الحارس صدها!');
    else if (u >= 1) {
      const x = Math.abs(g.x), y = g.y;
      if (x < GW - .15 && y < GH - .14) finish(true);
      else {
        const post = x < GW + .18 && y < GH + .18; if (post) sound('post');
        finish(false, post ? 'في العارضة والقائم!' : 'برا المرمى!');
      }
    }
    if (state === 'done') shot.v = ball.position.clone().sub(prev).divideScalar(dt || .016);
  } else if (state === 'done' || state === 'celebrate') {
    const v = shot.v; v.y -= 9.8 * dt; ball.position.addScaledVector(v, dt);
    if (ball.position.y < .11) { ball.position.y = .11; v.y *= -.45; v.x *= .9; v.z *= .9; }
    if (shot.goal && ball.position.z < GZ - 1.5) { ball.position.z = GZ - 1.5; v.multiplyScalar(.15); net.position.z = GZ - 1.95; }
    if (!shot.goal && ball.position.z < GZ && v.z < 0 && Math.abs(ball.position.x) < GW + .2) v.z *= -.35;
    net.position.z += (GZ - 1.6 - net.position.z) * dt * 5;
    if (state === 'done') { if (shot.goal) { if (t > .8) celebrate(); } else if (t > 1.5) startReplay(); }
    if (state === 'celebrate') celebrateFrame(dt);
  }
  if (state === 'run' || state === 'fly' || state === 'done') record(dt);
  if (state === 'replay') replayFrame(dt);
  R.render(S, cam);
}

(async () => {
  await Week.enter({ key: 'tue', day: 'Tuesday', dayName: 'الثلاثاء' });
  try {
    $('load').hidden = false; show(0, 'بنحمّل الستاد واللاعبين…');
    const voices = loadVoices();
    const [me, anims, ...g] = await Promise.all([Week.player(), loadCelebrate(), ...FILES.filter(f => f !== 'celebrate').map(load)]);
    await voices;
    $('pname').textContent = me.name;
    celeb = anims;
    const [model, kick, idle, miss, block, block2, scoop, ballGlb, stadium] = g;
    show(92, 'بنركّب الستاد…'); await paintNow();
    placeStadium(stadium.scene); placeBall(ballGlb); kickClip = kick.animations[0];
    clips = { idle: idle.animations[0], miss: miss.animations[0], block: block.animations[0], block2: block2.animations[0], scoop: scoop.animations[0] };
    const [avatar, logo] = await Promise.all([image(me.avatar), image('/icon.png')]);
    const back = shirtTex(c => { c.fillStyle = '#fff'; c.font = 'bold 56px system-ui'; c.fillText(me.name, 256, 120, 300); c.font = '900 230px system-ui'; c.fillText(me.rank, 256, 350, 300); });
    const front = shirtTex(c => {
      if (logo) c.drawImage(logo, 206, 210, 100, 100);
      c.save(); c.beginPath(); c.arc(340, 130, 52, 0, 7); c.fillStyle = '#fff'; c.fill(); c.clip();
      if (avatar) c.drawImage(avatar, 288, 78, 104, 104); else { c.fillStyle = '#c8102e'; c.font = 'bold 64px system-ui'; c.fillText([...me.name][0] || '⚽', 340, 152); }
      c.restore();
    });
    player = dress(kick, model.scene, { shirt: '#c8102e', short: '#f2f2f2', sock: '#c8102e', front, back });
    keeper = dress(idle, model.scene, { shirt: '#ffd000', short: '#161616', sock: '#ffd000', front: new THREE.Texture(), back: new THREE.Texture() });
    // لحظة لمس الكرة = أسرع حركة لقدم قريبة من الأرض
    player.root.rotation.y = Math.PI; player.play(kickClip, true);
    const last = {}, now = new V(), foot = new V(); let best = 0;
    for (let s = 0; s <= kickClip.duration; s += 1 / 60) {
      player.mixer.setTime(s); player.sync(); player.root.updateMatrixWorld(true);
      for (const n of ['LeftToeBase', 'RightToeBase']) {
        player.b[n].getWorldPosition(now);
        if (last[n] && now.y < .4) { const speed = last[n].z - now.z; if (speed > best) { best = speed; contact = s; foot.copy(now); } }
        (last[n] ||= new V()).copy(now);
      }
    }
    player.root.position.set(-foot.x, 0, -foot.z + .14); home.copy(player.root.position);
    for (const who of [player, keeper]) who.root.traverse(o => nodes.push(o));
    nodes.push(ball, net);
    show(96, 'بنجهّز أرض الملعب…'); await paintNow();
    startIntro(); await R.compileAsync(S, cam); R.render(S, cam); // تجهيز الشيدرز قبل الاستعراض عشان ما يقطعش
    show(100, 'يلا بينا'); await new Promise(ok => setTimeout(ok, 300));
    $('load').hidden = true;
    // لو الصوت لسه مقفول، محتاجين لمسة قبل الافتتاحية
    if (audio.state !== 'running') await new Promise(ok => {
      $('txt').textContent = 'الستاد جاهز!'; const go = document.createElement('button'); go.textContent = 'ابدأ المباراة';
      go.onclick = async () => { await audio.resume().catch(() => {}); $('msg').hidden = true; ok(); };
      $('btns').replaceChildren(go); $('msg').hidden = false;
    });
    pace = Math.max(1, say('open') / INTRO); clock.getDelta(); frame();
      } catch (e) { console.error(e); $('load').hidden = true; $('txt').textContent = 'تعذّر تحميل اللعبة، أعد تحميل الصفحة'; $('msg').hidden = false; }
})();
