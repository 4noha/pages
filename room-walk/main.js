// 部屋の 3D モデルの中を歩き回るビューア。
// 部屋の座標は右手系・Z 上・メートル（原点は床の角）。glTF は Y 上なので three では (x, z, -y)。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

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
  yaw -= dx;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - dy));
}

// ---- 入力: タッチ（左半分で歩く、右半分で見回す） ----
const touch = { moveId: null, lookId: null, mx: 0, my: 0, ox: 0, oy: 0, lx: 0, ly: 0 };
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  canvas.setPointerCapture(e.pointerId);
  if (e.clientX < innerWidth / 2 && touch.moveId === null) {
    touch.moveId = e.pointerId; touch.ox = e.clientX; touch.oy = e.clientY; touch.mx = touch.my = 0;
  } else if (touch.lookId === null) {
    touch.lookId = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY;
  }
});
canvas.addEventListener('pointermove', (e) => {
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

loader.load(`./assets/room_${quality}.glb`, async (gltf) => {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.map) { m.map.anisotropy = maxAniso; m.map.needsUpdate = true; }
    if (m.transparent) { m.depthWrite = false; o.renderOrder = 2; }
  });
  scene.add(gltf.scene);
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

// ---- 毎フレーム ----
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (active) {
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
  eye += ((fly ? flyZ : eyeTarget) - eye) * Math.min(1, dt * 8);
  camera.position.set(pos.x, eye, -pos.y);
  camera.rotation.set(pitch, yaw, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

// 動作確認用（自動テストから視点を置く）
window.__pos = pos;
window.__view = (x, y, yawDeg, pitchDeg = 0, z = EYE_STAND) => {
  pos.x = x; pos.y = y; yaw = yawDeg * Math.PI / 180; pitch = pitchDeg * Math.PI / 180;
  eye = eyeTarget = flyZ = z;
};
