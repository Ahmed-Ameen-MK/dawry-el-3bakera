import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const $ = i => document.getElementById(i), cv = $('c'), V = THREE.Vector3;
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
R.setSize(1344, 756, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping;
const S = new THREE.Scene(); S.background = new THREE.Color('#071225'); S.fog = new THREE.Fog('#071225', 30, 70);
const cam = new THREE.PerspectiveCamera(42, 16 / 9, .1, 120);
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
const grass = tex(1024, 1024, (g, w) => {
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2f7d2c' : '#3a9134'; g.fillRect(0, i * 64, w, 64); }
  for (let i = 0; i < 40000; i++) { g.fillStyle = Math.random() < .5 ? '#0002' : '#fff1'; g.fillRect(Math.random() * w, Math.random() * w, 2, 4); }
  const X = x => (x + 25) * w / 50, Y = z => (z + 25) * w / 50, box = (x, z0, z1) => g.strokeRect(X(-x), Y(z0), X(x) - X(-x), Y(z1) - Y(z0));
  g.strokeStyle = g.fillStyle = '#eee'; g.lineWidth = 3; box(20.16, GZ, 5.5); box(9.16, GZ, -5.5);
  g.beginPath(); g.moveTo(0, Y(GZ)); g.lineTo(w, Y(GZ)); g.stroke(); g.beginPath(); g.arc(X(0), Y(0), 4, 0, 7); g.fill();
  g.beginPath(); g.arc(X(0), Y(0), 9.15 * w / 50, .65, Math.PI - .65); g.stroke();
});
const ground = add(new THREE.PlaneGeometry(50, 50), mat('#fff', { map: grass, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.castShadow = false;
const white = mat('#f4f4f4', { roughness: .3 });
for (const x of [-GW, GW]) add(new THREE.CylinderGeometry(.06, .06, GH, 16), white, x, GH / 2, GZ);
add(new THREE.CylinderGeometry(.06, .06, GW * 2 + .12, 16), white, 0, GH, GZ).rotation.z = Math.PI / 2;
const netTex = (rx, ry) => { const t = tex(32, 32, g => { g.strokeStyle = '#fffc'; g.lineWidth = 2; g.strokeRect(0, 0, 32, 32); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: 2, depthWrite: false }); };
const net = add(new THREE.PlaneGeometry(GW * 2, GH), netTex(48, 16), 0, GH / 2, GZ - 1.6); net.castShadow = false;
add(new THREE.PlaneGeometry(GW * 2, 1.6), netTex(48, 10), 0, GH, GZ - .8).rotation.x = Math.PI / 2;
for (const x of [-GW, GW]) add(new THREE.PlaneGeometry(1.6, GH), netTex(10, 16), x, GH / 2, GZ - .8).rotation.y = Math.PI / 2;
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
  // ثلاث مدرجات متدرجة: خلف المرمى ويمينه ويساره
  const step = mat('#33415e');
  for (let i = 0; i < N; i++) {
    const stand = i % 5 < 3 ? 0 : i % 5 - 2, row = Math.random() * 12 | 0, u = Math.random() - .5;
    const y = 1.3 + row * .55, d = row * .75;
    const p = stand === 0 ? new V(u * 44, y, -20 - d) : new V((stand === 1 ? -1 : 1) * (17 + d), y, -6 + u * 30);
    m4.compose(p, q, new V(1, 1, 1)); bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
    bodies.setColorAt(i, col.setHSL(Math.random() < .5 ? .98 : Math.random(), .75, .45)); heads.setColorAt(i, col.setHSL(.07, .5, .3 + Math.random() * .35));
  }
  for (let r = 0; r < 12; r++) {
    add(new THREE.BoxGeometry(45, .55, .75), step, 0, .7 + r * .55, -20 - r * .75);
    for (const x of [-1, 1]) add(new THREE.BoxGeometry(.75, .55, 31), step, x * (17 + r * .75), .7 + r * .55, -6);
  }
  const dark = mat('#141c30');
  add(new THREE.BoxGeometry(58, .4, 7), dark, 0, 10.5, -28.5);
  for (const x of [-1, 1]) add(new THREE.BoxGeometry(7, .4, 34), dark, x * 25, 10.5, -7);
  const lamp = new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false });
  for (let x = -22; x <= 22; x += 2) add(new THREE.BoxGeometry(.9, .3, .2), lamp, x, 10.2, -25);
}
const ball = add(new THREE.SphereGeometry(.11, 32, 24), mat('#fff', { roughness: .4, map: tex(512, 256, g => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#151515';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(i * 85 + r % 2 * 42 + 20 * Math.cos(k * 1.256), 50 + r * 78 + 20 * Math.sin(k * 1.256)); g.fill(); }
}) }), 0, .11, 0);

// ───── اللاعبين: مجسم حقيقي يتبع حركات Mixamo ─────
const loader = new GLTFLoader(), load = n => loader.loadAsync(`models/${n}.glb`);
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
  const shirtMat = paint(mat('#fff'), `vec3 col = c1;
    if (abs(vP.x) < .17 && vP.y > 1.1 && vP.y < 1.52) { bool fr = vN.z > 0.0; vec2 uv = vec2((fr ? vP.x : -vP.x) / .34 + .5, (vP.y - 1.1) / .42);
      vec4 d = fr ? texture2D(tf, uv) : texture2D(tb, uv); col = mix(col, d.rgb, d.a); }
    diffuseColor.rgb = col;`, { c1: { value: new THREE.Color(kit.shirt) }, tf: { value: kit.front }, tb: { value: kit.back } });
  const legMat = paint(mat('#fff'), `diffuseColor.rgb = vP.y > .62 ? c1 : vP.y > .47 ? vec3(.45, .22, .12) : c2;`, { c1: { value: new THREE.Color(kit.short) }, c2: { value: new THREE.Color(kit.sock) } });
  body.traverse(o => {
    if (o.isBone) { b[o.name] = o; list.push(o); }
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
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
  return { root, b, mixer, sync, update(dt) { mixer.update(dt); sync(); }, play(clip, once, speed = 1) { mixer.stopAllAction(); const a = mixer.clipAction(clip); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.timeScale = speed; a.reset().play(); return a; } };
}
const image = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const shirtTex = draw => tex(512, 512, g => { g.textAlign = 'center'; draw(g); });

// ───── اللعب ─────
let player, keeper, clips, kickClip, contact = .7, streak = 0, state = 'wait', t = 0, shot, swipe, side = 0, prev = new V();
const spot = new V(0, .11, 0), hud = () => { $('score').textContent = streak; $('best').textContent = Week.best; $('news').className = ''; $('news').textContent = 'ركلات الترجيح'; };
const news = (text, cls) => { $('news').textContent = text; $('news').className = cls; };
function reset() {
  state = 'aim'; t = 0; ball.position.copy(spot); net.position.z = GZ - 1.6;
  player.play(kickClip, true); player.update(0); player.mixer.timeScale = 0;
  keeper.play(clips.idle); keeper.root.position.set(0, 0, GZ + .25); keeper.root.rotation.z = 0; keeper.root.scale.x = 1; side = 0;
  cam.position.set(0, 2.7, 6.6); cam.lookAt(0, .8, -7); ball.material.depthTest = false; ball.renderOrder = 5; hud();
}
function shoot(target, power, curve) {
  state = 'run'; t = 0; ball.material.depthTest = true; player.mixer.timeScale = 1;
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
  shot.goal = goal;
}
function over() {
  state = 'over'; $('txt').textContent = `انتهى الدور — سلسلتك ${streak}`;
  const again = document.createElement('button'); again.textContent = 'العب من جديد';
  again.onclick = () => { streak = 0; $('msg').hidden = true; reset(); };
  $('btns').replaceChildren(again); $('msg').hidden = false;
}

// ───── السحب من الكرة: الاتجاه = التصويب، والسرعة = القوة ─────
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * 1344 / r.width, y: (e.clientY - r.top) * 756 / r.height, t: e.timeStamp }; };
const onScreen = p => { const v = p.clone().project(cam); return { x: (v.x + 1) * 672, y: (1 - v.y) * 378 }; };
cv.onpointerdown = e => { if (state !== 'aim') return; const p = at(e), o = onScreen(ball.position); if (Math.hypot(p.x - o.x, p.y - o.y) < 90) { swipe = [p]; cv.setPointerCapture(e.pointerId); } };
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

const clock = new THREE.Clock(), part = new V();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), .05); t += dt;
  player.update(dt); keeper.update(dt);
  time.value += dt; cheer.value += ((state === 'done' && shot.goal ? 1 : 0) - cheer.value) * dt * 4;
  if (state === 'run' && t >= contact) { state = 'fly'; t = 0; dive(); }
  if (state === 'fly' || (state === 'done' && shot.goal !== undefined)) {
    const k = Math.min(t / .5, 1);
    if (state === 'fly') { keeper.root.position.x = side * 2.3 * k; keeper.root.position.y = side ? Math.sin(k * 2.4) * .45 : 0; keeper.root.rotation.z = -side * k * .9; }
  }
  if (state === 'fly') {
    const u = t / shot.T, { target: g, T } = shot; prev.copy(ball.position);
    ball.position.lerpVectors(spot, g, u); ball.position.y += 4.9 * T * T * u * (1 - u); ball.position.x += shot.curve * 4 * u * (1 - u);
    ball.rotation.x -= dt * 22; ball.rotation.y += dt * shot.curve * 15;
    if (u > .8 && Object.values(keeper.b).some(o => o.getWorldPosition(part).distanceTo(ball.position) < .27)) finish(false, 'الحارس صدها!');
    else if (u >= 1) {
      const x = Math.abs(g.x), y = g.y;
      if (x < GW - .15 && y < GH - .14) finish(true);
      else finish(false, x < GW + .18 && y < GH + .18 ? 'في العارضة والقائم!' : 'برا المرمى!');
    }
    if (state === 'done') shot.v = ball.position.clone().sub(prev).divideScalar(dt || .016);
  } else if (state === 'done') {
    const v = shot.v; v.y -= 9.8 * dt; ball.position.addScaledVector(v, dt);
    if (ball.position.y < .11) { ball.position.y = .11; v.y *= -.45; v.x *= .9; v.z *= .9; }
    if (shot.goal && ball.position.z < GZ - 1.5) { ball.position.z = GZ - 1.5; v.multiplyScalar(.15); net.position.z = GZ - 1.95; }
    if (!shot.goal && ball.position.z < GZ && v.z < 0 && Math.abs(ball.position.x) < GW + .2) v.z *= -.35;
    net.position.z += (GZ - 1.6 - net.position.z) * dt * 5;
    if (t > 2) shot.goal ? reset() : over();
  }
  R.render(S, cam);
}

(async () => {
  await Week.enter({ key: 'tue', day: 'Tuesday', dayName: 'الثلاثاء' });
  try {
    const [me, ...g] = await Promise.all([Week.player(), ...['player', 'kick', 'idle', 'miss', 'block', 'block2', 'scoop'].map(load)]);
    const [model, kick, idle, miss, block, block2, scoop] = g; kickClip = kick.animations[0];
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
    player.root.position.set(-foot.x, 0, -foot.z + .14);
    reset(); frame();
    $('txt').textContent = 'اسحب بسرعة من الكرة ناحية المكان اللي عايز تسدد فيه. ضياع ركلة واحدة ينهي الدور';
    const go = document.createElement('button'); go.textContent = 'ابدأ'; go.onclick = () => $('msg').hidden = true;
    $('btns').replaceChildren(go); $('msg').hidden = false;
  } catch (e) { console.error(e); $('txt').textContent = 'تعذّر تحميل اللعبة، أعد تحميل الصفحة'; $('msg').hidden = false; }
})();
