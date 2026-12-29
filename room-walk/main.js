// 部屋の 3D モデルの中を歩き回るビューア。
// 部屋の座標は右手系・Z 上・メートル（原点は床の角）。glTF は Y 上なので three では (x, z, -y)。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { setupMatsynth } from './matsynth/matsynth.js?v=113';
import { setupPbr } from './pbr/pbr.js?v=113';
import { setupDoorLowBasic, moveDoors } from './door/door.js?v=113';
import { setupLabels } from './labels/labels.js?v=113';
import { setupHatsuri } from './hatsuri/hatsuri.js?v=113';
let pbr = null;
let labels = null; setupLabels(113).then((l) => { labels = l; window.__labels = l; }).catch((e) => console.error('labels', e));   // v67: 物の名札

const params = new URLSearchParams(location.search);
const quality = params.get('q') === '8k' ? '8k' : '4k';

const EYE_STAND = 1.45, EYE_SIT = 0.85, RADIUS = 0.13;
const WALK = 1.3, RUN = 2.8;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
const hatsuri = setupHatsuri(scene, 113); window.__hatsuri = hatsuri;   // v77: こたつの中のはつり(別データ)
scene.background = new THREE.Color(0x0c0d10);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 60);
camera.rotation.order = 'YXZ';

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---- 状態 ----
const pos = { x: 1.42, y: 2.78 };          // 部屋の座標（床の上の位置）
let eye = EYE_STAND, eyeTarget = EYE_STAND, flyZ = EYE_STAND;
let yaw = Math.PI, pitch = -0.05;          // yaw=0 は +Y（障子の方）を向く
let fly = false, active = false;
let grid = null;

const $ = (id) => document.getElementById(id);
const overlay = $('overlay'), startBtn = $('start'), statusEl = $('status'), fill = $('fill');

// ---- 当たり判定（床の見取り図の升目。高さ 0.3〜1.45m に物がある升は通れない） ----
function blocked(x, y) {
  if (!grid) return false;
  const r = RADIUS, c = grid.cell;
  const i0 = Math.floor((x - r - grid.x0) / c), i1 = Math.floor((x + r - grid.x0) / c);
  const j0 = Math.floor((y - r - grid.y0) / c), j1 = Math.floor((y + r - grid.y0) / c);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      if (i < 0 || j < 0 || i >= grid.n || j >= grid.n) return true;
      if (grid.rows[j].charCodeAt(i) !== 49) continue;
      const cx = Math.max(grid.x0 + i * c, Math.min(x, grid.x0 + (i + 1) * c));
      const cy = Math.max(grid.y0 + j * c, Math.min(y, grid.y0 + (j + 1) * c));
      if ((cx - x) ** 2 + (cy - y) ** 2 < r * r) return true;
    }
  }
  return false;
}

function move(dx, dy) {
  if (fly) { pos.x += dx; pos.y += dy; return; }
  // 細かく刻んで、ぶつかったら壁に沿って滑る
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.03));
  for (let s = 0; s < steps; s++) {
    const sx = dx / steps, sy = dy / steps;
    if (!blocked(pos.x + sx, pos.y + sy)) { pos.x += sx; pos.y += sy; }
    else if (!blocked(pos.x + sx, pos.y)) pos.x += sx;
    else if (!blocked(pos.x, pos.y + sy)) pos.y += sy;
  }
}

// ---- 入力: キーボードとマウス ----
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyC') toggleSit();
  if (e.code === 'KeyF') toggleFly();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const isTouch = matchMedia('(pointer: coarse)').matches;

document.addEventListener('pointerlockchange', () => {
  if (isTouch) return;
  active = document.pointerLockElement === canvas;
  overlay.style.display = active ? 'none' : 'flex';
  if (!active) keys.clear();
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  look(e.movementX * 0.0022, e.movementY * 0.0022);
});

function look(dx, dy) {
  if (typeof goldShow !== 'undefined' && goldShow.t >= 0) return;   // v63: 金の色紙の動きの間は見回しを止める
  yaw -= dx / zoom;                       // ズーム中は見回しも同じ倍率で細かくする
  pitch = Math.max(-1.45, Math.min(1.45, pitch - dy / zoom));
}

// ---- ズーム（画角を狭める。位置は動かないので壁に寄らなくても細部を見られる） ----
const FOV0 = camera.fov, ZOOM_MAX = 12;
let zoom = 1;
function setZoom(z) {
  zoom = Math.max(1, Math.min(ZOOM_MAX, z));
  camera.fov = 2 * Math.atan(Math.tan(FOV0 * Math.PI / 360) / zoom) * 180 / Math.PI;
  camera.updateProjectionMatrix();
  const b = document.getElementById('zoomv'); if (b) b.textContent = '×' + (zoom < 10 ? zoom.toFixed(1) : zoom.toFixed(0));
  return zoom;
}
addEventListener('wheel', (e) => {       // ホイール、トラックパッドの 2 本指スクロールとピンチ(ctrlKey 付きで来る)
  if (overlay.style.display !== 'none' && !isTouch) return;
  e.preventDefault();
  setZoom(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018)));
}, { passive: false });
addEventListener('keydown', (e) => {
  if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'Semicolon' && e.shiftKey) setZoom(zoom * 1.25);
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') setZoom(zoom / 1.25);
  if (e.code === 'Digit0' || e.code === 'Numpad0' || e.code === 'KeyZ') setZoom(1);
});
window.__zoom = setZoom;

// ---- 入力: タッチ（左半分で歩く、右半分で見回す） ----
const touch = { moveId: null, lookId: null, mx: 0, my: 0, ox: 0, oy: 0, lx: 0, ly: 0 };
const pts = new Map(); let pinch = 0;   // 2 本指のあいだの距離(ピンチでズーム)
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  canvas.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); touch.mx = touch.my = 0; }
  if (e.clientX < innerWidth / 2 && touch.moveId === null) {
    touch.moveId = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; touch.mx = touch.my = 0;
  } else if (touch.lookId === null) {
    touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2 && pinch > 0) {
    const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    setZoom(zoom * d / pinch); pinch = d; touch.mx = touch.my = 0; touch.lx = e.clientX; touch.ly = e.clientY; return;
  }
  if (e.pointerId === touch.moveId) {
    const k = 1 / 60;
    touch.mx = Math.max(-1, Math.min(1, (e.clientX - touch.ox) * k));
    touch.my = Math.max(-1, Math.min(1, (e.clientY - touch.oy) * k));
  } else if (e.pointerId === touch.lookId) {
    look((e.clientX - touch.lx) * 0.005, (e.clientY - touch.ly) * 0.005);
    touch.lx = e.clientX; touch.ly = e.clientY;
  }
});
const endTouch = (e) => {
  pts.delete(e.pointerId); pinch = 0;
  if (e.pointerId === touch.moveId) { touch.moveId = null; touch.mx = touch.my = 0; }
  if (e.pointerId === touch.lookId) touch.lookId = null;
};
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);

// ---- ボタン ----
function toggleSit() {
  eyeTarget = eyeTarget === EYE_STAND ? EYE_SIT : EYE_STAND;
  $('sit').textContent = eyeTarget === EYE_STAND ? '座る' : '立つ';
}
function toggleFly() {
  fly = !fly;
  $('fly').textContent = fly ? '歩く' : '飛ぶ';
  if (fly) flyZ = eye;
  else if (blocked(pos.x, pos.y) && grid) { pos.x = grid.start[0]; pos.y = grid.start[1]; }
}
$('sit').addEventListener('click', toggleSit);
$('zin').addEventListener('click', () => setZoom(zoom * 1.5));
$('zout').addEventListener('click', () => setZoom(zoom / 1.5));
$('zoomv').addEventListener('click', () => setZoom(1));
$('fly').addEventListener('click', toggleFly);
$('quality').textContent = quality === '8k' ? '標準画質' : '高画質';
$('quality').addEventListener('click', () => {
  location.search = quality === '8k' ? '' : '?q=8k';
});

startBtn.addEventListener('click', () => {
  if (isTouch) { active = true; overlay.style.display = 'none'; }
  else canvas.requestPointerLock();
});
canvas.addEventListener('click', () => {
  if (!isTouch && document.pointerLockElement !== canvas && overlay.style.display === 'none') canvas.requestPointerLock();
});

// ---- 読み込み ----
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const gridReady = fetch('./assets/collision.json').then((r) => r.json()).then((g) => {
  grid = g; pos.x = g.start[0]; pos.y = g.start[1];
}).catch(() => { /* 当たり判定なしでも見られる */ });

loader.load(`./assets/room_${quality}.glb?v=lighter1`, async (gltf) => {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.map) { m.map.anisotropy = maxAniso; m.map.needsUpdate = true; }
    if (m.transparent) { m.depthWrite = false; o.renderOrder = 2; }
  });
  scene.add(gltf.scene);
  try { window.__moveDoors = moveDoors(gltf.scene); } catch (e) { console.error('moveDoors', e); }   // v51: 戸の前後位置を実物へ(材料を掛け替える前に)
  // 試作: 計算式の材料を一部に当てる(M キーか左下のボタンで 写真 → Matsynth 既製 → 実物合わせ と切り替え)
  try {
    const ms = await setupMatsynth(gltf.scene, quality);
    window.__matsynth = ms;
    // 材料の切り替え: 0 写真のまま / 1 Matsynth 既製 / 2 実物合わせ(変更前) / 3 PBR(デライト + 接写基準の色 + マスク + 灯りの計算)
    let mode = 2;
    try { pbr = await setupPbr(ms, renderer); window.__pbr = pbr; } catch (e) { console.error('pbr', e); }
    const NAMES = ['材料: 写真のまま', '材料: Matsynth 既製', '材料: 実物合わせ', '材料: PBR'];
    const OPTS = [['delight', 'pbrD', 'デライト'], ['light', 'pbrL', '灯り'], ['recolor', 'pbrK', '色合わせ'], ['torch', 'pbrT', '手持ち灯'], ['debug', 'pbrB', 'マスク表示'], ['patch', 'pbrP', '補修'], ['desk', 'pbrW', '机の木目'], ['wood', 'pbrG', '木部の細部'], ['shikishi', 'pbrS', '色紙'], ['pins', 'pbrN', 'ピン'], ['board', 'pbrO', '奥の板'], ['door', 'pbrJ', 'ガラス戸の木'], ['glass', 'pbrQ', 'すりガラス'], ['kamoi', 'pbrY', '右の横木'], ['shelf', 'pbrH', '書棚'], ['shelf3d', 'pbrH3', '書棚の立体版'], ['site', 'pbrE', '現場ライト'], ['lcd', 'pbrC', '液晶'], ['lwall', 'pbrM', '左の壁の木'], ['doorlow', 'pbrZ', 'ガラス戸の下側']];
    const label = () => {
      $('matsynth').textContent = NAMES[mode];
      for (const [k, id, name] of OPTS) { const b = $(id); b.style.display = mode === 3 && pbr ? '' : 'none'; if (pbr) { b.textContent = `${name}: ${pbr.state[k] ? '入' : '切'}`; b.style.opacity = pbr.state[k] ? 1 : 0.6; } }
    };
    let doorLowBasic = null; try { doorLowBasic = setupDoorLowBasic(gltf.scene, ms.parts.pieceMesh); window.__doorLowBasic = doorLowBasic; } catch (e) { console.error('doorlow basic', e); }   // v49: 写真・既製・実物合わせ表示にも戸の下側
    const setMode = (v) => { mode = ((v % (pbr ? 4 : 3)) + 4) % (pbr ? 4 : 3); ms.set(mode === 3 ? 0 : mode); if (pbr) pbr.set(mode === 3); if (doorLowBasic) doorLowBasic.set(mode); label(); return mode; };
    window.__mode = setMode;
    const nextMode = () => setMode(mode === 3 || !pbr ? 0 : 3);   // v62(ユーザー指示「Matsynth既製と実物併せモード要らない」): 切り替えは 写真 ⇔ PBR だけ。既製(1)・実物合わせ(2)は画面からは出さない(__mode(1)/(2) は確認用に残す)
    $('matsynth').addEventListener('click', nextMode);
    OPTS.forEach(([k, id], n) => { $(id).addEventListener('click', () => { pbr.opt(k); label(); }); addEventListener('keydown', (e) => { if (mode === 3 && pbr && e.code === 'Digit' + (n + 1)) { pbr.opt(k); label(); } }); });
    addEventListener('keydown', (e) => { if (e.code === 'KeyM') nextMode(); });
    setMode(pbr ? 3 : 0);
  } catch (e) { console.error('matsynth', e); $('matsynth').textContent = 'Matsynth: 失敗'; }
  await gridReady;
  renderer.compile(scene, camera);
  fill.style.width = '100%';
  statusEl.textContent = quality === '8k' ? '高画質（テクスチャ 8192px）' : '標準画質（テクスチャ 4096px）';
  startBtn.disabled = false;
  window.__ready = true;
}, (ev) => {
  if (ev.total) {
    const f = ev.loaded / ev.total;
    fill.style.width = `${(f * 100).toFixed(0)}%`;
    statusEl.textContent = `読み込み中… ${(ev.loaded / 1e6).toFixed(1)} / ${(ev.total / 1e6).toFixed(1)} MB`;
  }
}, (err) => {
  statusEl.textContent = '読み込みに失敗しました。ページを開き直してください。';
  console.error(err);
});

// ---- v63: 金の色紙(2 人の絵)を押すと、色紙を中心にカメラが左右へ少し回って金の変わり方を見せる ----
//   マウス: 画面の中央(視線)が色紙に乗っている時にクリック。タッチ: 色紙を軽くタップ。もう一度押すか動くと、その場で元の位置へ戻る
const goldShow = { card: null, t: -1, from: null, D: 0.7, back: false };
fetch(new URL('./assets/shikishi/shikishi.json', import.meta.url), { cache: 'no-cache' }).then((r) => r.json()).then((info) => {
  const c = info.cards.find((q) => q.name === 'two'); if (!c) return;
  const V = (a) => new THREE.Vector3(...a), tl = V(c.quad[0]), u = V(c.quad[1]).sub(tl), v = V(c.quad[3]).sub(tl), n = new THREE.Vector3().crossVectors(u, v);
  const cen = tl.clone().addScaledVector(u, 0.5).addScaledVector(v, 0.5), hn = new THREE.Vector2(c.normal[0], c.normal[1]).normalize();
  goldShow.card = { tl, u, v, n, cen, hn };
}).catch((e) => console.error('goldShow', e));
const goldRay = new THREE.Raycaster();
function goldHit(nx, ny) {                                   // 画面の位置(-1〜1)からの視線が 2 人の絵に当たるか。部屋の座標で四角と交差を取る
  const k = goldShow.card; if (!k) return false;
  camera.updateMatrixWorld(); goldRay.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const o = new THREE.Vector3(goldRay.ray.origin.x, -goldRay.ray.origin.z, goldRay.ray.origin.y), d = new THREE.Vector3(goldRay.ray.direction.x, -goldRay.ray.direction.z, goldRay.ray.direction.y);
  const dn = d.dot(k.n); if (Math.abs(dn) < 1e-6) return false;
  const t = k.tl.clone().sub(o).dot(k.n) / dn; if (t < 0.05 || t > 5) return false;
  const q = o.addScaledVector(d, t).sub(k.tl), a = q.dot(k.u) / k.u.lengthSq(), b = q.dot(k.v) / k.v.lengthSq();
  return a > 0 && a < 1 && b > 0 && b < 1 && (pos.x - k.cen.x) * k.hn.x + (pos.y - k.cen.y) * k.hn.y > 0.15;   // 表側にいる時だけ
}
function goldStart() {
  const k = goldShow.card; if (!k) return false;
  if (goldShow.t >= 0) { if (!goldShow.back) { goldShow.back = true; goldShow.t = 0; goldShow.hold = { x: pos.x, y: pos.y, yaw, pitch }; } return true; }   // 再生中にもう一度 → 戻る
  goldShow.from = { x: pos.x, y: pos.y, yaw, pitch }; goldShow.D = Math.max(0.55, Math.min(0.90, Math.hypot(pos.x - k.cen.x, pos.y - k.cen.y)));
  goldShow.t = 0; goldShow.back = false; goldShow.hold = null; return true;
}
const GOLD_IN = 0.9, GOLD_SWEEP = 4.4, GOLD_OUT = 0.9, GOLD_ANGLE = 27 * Math.PI / 180;
function goldPose(a) {                                       // 色紙の中心を見ながら、正面から a だけ横に回った位置
  const k = goldShow.card, c = Math.cos(a), s = Math.sin(a), dx = k.hn.x * c - k.hn.y * s, dy = k.hn.x * s + k.hn.y * c;
  return { x: k.cen.x + goldShow.D * dx, y: k.cen.y + goldShow.D * dy, yaw: Math.atan2(dx, -dy), pitch: Math.atan2(k.cen.z - eye, goldShow.D) };
}
function goldStep(dt) {                                      // 再生中は true(歩く・見回す入力は効かせない)
  if (goldShow.t < 0) return false;
  goldShow.t += dt;
  const ease = (x) => x * x * (3 - 2 * x), mix = (A, B, w) => { let dy = B.yaw - A.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); return { x: A.x + (B.x - A.x) * w, y: A.y + (B.y - A.y) * w, yaw: A.yaw + dy * w, pitch: A.pitch + (B.pitch - A.pitch) * w }; };
  let P;
  if (goldShow.back) { const w = Math.min(1, goldShow.t / GOLD_OUT); P = mix(goldShow.hold, goldShow.from, ease(w)); if (w >= 1) { P = goldShow.from; goldShow.t = -1; } }
  else if (goldShow.t < GOLD_IN) P = mix(goldShow.from, goldPose(0), ease(goldShow.t / GOLD_IN));
  else if (goldShow.t < GOLD_IN + GOLD_SWEEP) P = goldPose(GOLD_ANGLE * Math.sin(2 * Math.PI * (goldShow.t - GOLD_IN) / GOLD_SWEEP));
  else { goldShow.back = true; goldShow.t = 0; goldShow.hold = goldPose(0); P = goldShow.hold; }
  pos.x = P.x; pos.y = P.y; yaw = P.yaw; pitch = P.pitch;
  return true;
}
window.__goldShow = goldStart; window.__goldHit = goldHit; window.__goldState = goldShow;
canvas.addEventListener('click', () => { if (isTouch || document.pointerLockElement !== canvas) return; if (labels && labels.current() && labels.current().click !== 'camera') { document.exitPointerLock(); labels.open(); return; }   // v69: click が camera の物(金の色紙)は、クリックでは X を開かずカメラの動きにする。X は X キーか名札のタップで   // v68: 名札が出ていれば X を開く
  if (goldShow.t >= 0 || goldHit(0, 0)) goldStart(); });
{ let tap = null;                                            // タッチ: 0.35 秒以内・12px 以内で離したらタップ
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => { if (!tap || tap.id !== e.pointerId) return; const ok = performance.now() - tap.t < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12; tap = null;
    if (ok && pts.size <= 1 && (goldShow.t >= 0 || goldHit(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2))) goldStart(); }); }

addEventListener('keydown', (e) => { if (e.code === 'KeyX' && !e.repeat && labels && labels.current()) { if (document.pointerLockElement === canvas) document.exitPointerLock(); labels.open(); } });   // v69: X キーで、出ている名札の X を開く

// ---- 毎フレーム ----
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const showing = goldStep(dt);
  if (active && !showing) {
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
    f -= touch.my; s += touch.mx;
    const len = Math.hypot(f, s);
    if (len > 1) { f /= len; s /= len; }
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK) * dt;
    // 向いている方向（部屋の座標）: 前 = (-sin yaw, cos yaw)、右 = (cos yaw, sin yaw)
    const fx = -Math.sin(yaw), fy = Math.cos(yaw), rx = Math.cos(yaw), ry = Math.sin(yaw);
    move((fx * f + rx * s) * speed, (fy * f + ry * s) * speed);
    if (fly) {
      if (keys.has('KeyE') || keys.has('Space')) flyZ += WALK * dt;
      if (keys.has('KeyQ')) flyZ -= WALK * dt;
    }
  }
  if (!showing) eye += ((fly ? flyZ : eyeTarget) - eye) * Math.min(1, dt * 8);
  camera.position.set(pos.x, eye, -pos.y);
  camera.rotation.set(pitch, yaw, 0);
  if (pbr) pbr.update(pos, camera.position.y);
  hatsuri.update(pos, eye);
  if (labels) { labels.flags.hatsuri = hatsuri.state === 'ready'; labels.update(camera, true); }   // v95: はつりの名札は、はつりが出ている間だけ
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

// 動作確認用（自動テストから視点を置く）
window.__pos = pos; window.__scene = scene;
window.__view = (x, y, yawDeg, pitchDeg = 0, z = EYE_STAND) => {
  pos.x = x; pos.y = y; yaw = yawDeg * Math.PI / 180; pitch = pitchDeg * Math.PI / 180;
  eye = eyeTarget = flyZ = z;
};
