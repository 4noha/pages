// Matsynth(https://github.com/xirtus/Matsynth)の「solid」材料を、部屋の一部に当てる試作。
//  A. ガラス戸の枠と桟(door_wood)       → pine。テクスチャなし、画素ごとに計算
//  B. ガラスの奥の空間の床(glass_backdrop) → floorboard。同上
//  C. 部屋の塗り壁(room の上の方)         → 写真のテクスチャに、近づいたときだけ細かい粒と凹凸を重ねる
// gen/*.frag は build.sh が Matsynth の WGSL から naga で作った GLSL ES 3.00。
// 部屋の座標は右手系・Z 上(m)。three では (x, z, -y) なので room = (X, -Z, Y)。
import * as THREE from 'three';

const LAMP = new THREE.Vector3(1.75, 1.75, 2.45);   // 天井灯のだいたいの位置(部屋の座標)
const strip = (s) => s.replace(/^#version[^\n]*\n/, '');
const load = (name) => fetch(new URL(name.includes('/') ? `${name}.frag` : `./gen/${name}.frag`, import.meta.url), { cache: 'no-cache' }).then((r) => {
  if (!r.ok) throw new Error(`${name}.frag ${r.status}`);
  return r.text();
}).then(strip);

const VS_PIECE = /* glsl */`
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 cameraPosition, uLamp;
uniform vec2 uFall;            // x: ガラスの面の位置, y: 明るさ(0 なら減衰なし)
in vec3 position, aP, aN, aHalf, aPerm;
in float aSeed;
out vec3 _vs2fs_location0, _vs2fs_location1, _vs2fs_location2, _vs2fs_location3;
flat out vec3 _vs2fs_location4;
flat out float _vs2fs_location5;
out float _vs2fs_location6;
vec3 perm(vec3 r) { return vec3(r[int(aPerm.x)], r[int(aPerm.y)], r[int(aPerm.z)]); }
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 room = vec3(w.x, -w.z, w.y);
  vec3 cam = vec3(cameraPosition.x, -cameraPosition.z, cameraPosition.y);
  _vs2fs_location0 = aP;
  _vs2fs_location1 = aN;
  _vs2fs_location2 = perm(uLamp - room);
  _vs2fs_location3 = perm(cam - room);
  _vs2fs_location4 = aHalf;
  _vs2fs_location5 = aSeed;
  _vs2fs_location6 = uFall.y > 0.0 ? uFall.y * exp(-(uFall.x - room.x) / 0.45) + 0.03 : 1.0;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const VS_ROOM = /* glsl */`
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 cameraPosition, uLamp;
uniform mat3 uUv;
uniform float uOn;
in vec3 position, normal;
in vec2 uv;
out vec3 _vs2fs_location0, _vs2fs_location1, _vs2fs_location2, _vs2fs_location3;
out vec2 _vs2fs_location4;
out float _vs2fs_location5, _vs2fs_location6;
out vec3 _vs2fs_location7;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 room = vec3(w.x, -w.z, w.y);
  vec3 nw = normalize(mat3(modelMatrix) * normal);
  vec3 nr = vec3(nw.x, -nw.z, nw.y);
  vec3 cam = vec3(cameraPosition.x, -cameraPosition.z, cameraPosition.y);
  vec3 l = uLamp - room, v = cam - room, a = abs(nr);
  // 面の向きに合わせて、部材の z を面の法線にする
  if (a.x > a.y && a.x > a.z) {
    _vs2fs_location0 = room.yzx; _vs2fs_location1 = nr.yzx; _vs2fs_location2 = l.yzx; _vs2fs_location3 = v.yzx;
  } else if (a.y > a.z) {
    _vs2fs_location0 = room.xzy; _vs2fs_location1 = nr.xzy; _vs2fs_location2 = l.xzy; _vs2fs_location3 = v.xzy;
  } else {
    _vs2fs_location0 = room; _vs2fs_location1 = nr; _vs2fs_location2 = l; _vs2fs_location3 = v;
  }
  _vs2fs_location4 = (uUv * vec3(uv, 1.0)).xy;
  _vs2fs_location5 = 1.0 - smoothstep(0.25, 0.45, a.z);   // 壁の面(法線が水平)。場所の判定は画素ごとにシェーダ側でやる
  _vs2fs_location6 = uOn;
  _vs2fs_location7 = room;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// メッシュの三角形を部屋の座標で取り出す
function triangles(mesh) {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
  const n = idx ? idx.count : pos.count, out = new Float32Array(n * 3), v = new THREE.Vector3();
  out.vid = new Int32Array(n);   // 角ごとの元の頂点番号
  for (let i = 0; i < n; i++) {
    out.vid[i] = idx ? idx.getX(i) : i;
    v.fromBufferAttribute(pos, out.vid[i]).applyMatrix4(mesh.matrixWorld);
    out[i * 3] = v.x; out[i * 3 + 1] = -v.z; out[i * 3 + 2] = v.y;
  }
  return out;
}

// 三角形の集まりを、頂点を共有する面(箱の 1 面 = 四角形)ごとに分ける。
// 箱ごとにまとめたいが、桟どうしが角で接していて位置では分けられないので、面ごとにしている
function components(tri) {
  const nv = tri.length / 3, parent = new Int32Array(nv).map((_, i) => i), key = new Map();
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < nv; i++) {
    const k = tri.vid[i];
    if (key.has(k)) parent[find(i)] = find(key.get(k)); else key.set(k, i);
  }
  for (let t = 0; t < nv; t += 3) { parent[find(t + 1)] = find(t); parent[find(t + 2)] = find(t); }
  const groups = new Map();
  for (let t = 0; t < nv; t += 3) {
    const r = find(t);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(t);
  }
  return [...groups.values()];
}

// 部材ごとの座標(x = いちばん長い向き = 木目、z = 面の法線か、いちばん薄い向き)を付けたメッシュを作る
function pieceMesh(tri, groups, material, flatNormalAsZ) {
  const nv = groups.reduce((s, g) => s + g.length * 3, 0);
  const P = new Float32Array(nv * 3), aP = new Float32Array(nv * 3), aN = new Float32Array(nv * 3);
  const aHalf = new Float32Array(nv * 3), aPerm = new Float32Array(nv * 3), aSeed = new Float32Array(nv);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  let o = 0;
  groups.forEach((g, gi) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const t of g) for (let k = 0; k < 9; k++) { const x = tri[t * 3 + k]; lo[k % 3] = Math.min(lo[k % 3], x); hi[k % 3] = Math.max(hi[k % 3], x); }
    const ext = [0, 1, 2].map((k) => hi[k] - lo[k]), mid = [0, 1, 2].map((k) => (hi[k] + lo[k]) / 2);
    // z = 面の法線(いちばん薄い向き)、x = 残りのうち長い方 = 木目の向き
    const zAxis = flatNormalAsZ !== undefined ? flatNormalAsZ : [0, 1, 2].sort((p, q) => ext[p] - ext[q])[0];
    const rest = [0, 1, 2].filter((k) => k !== zAxis).sort((p, q) => ext[q] - ext[p]);
    const perm = [rest[0], rest[1], zAxis];
    const half = perm.map((k) => Math.max(ext[k] / 2, 0.012));
    for (const t of g) {
      a.fromArray(tri, t * 3); b.fromArray(tri, t * 3 + 3); c.fromArray(tri, t * 3 + 6);
      n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
      const nr = [n.x, n.y, n.z];
      for (let k = 0; k < 3; k++) {
        const r = [tri[(t + k) * 3], tri[(t + k) * 3 + 1], tri[(t + k) * 3 + 2]];
        P.set([r[0], r[2], -r[1]], o * 3);
        aP.set(perm.map((q) => r[q] - mid[q]), o * 3);
        aN.set(perm.map((q) => nr[q]), o * 3);
        aHalf.set(half, o * 3); aPerm.set(perm, o * 3); aSeed[o] = 11 + gi * 7;
        o++;
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  for (const [name, arr, size] of [['aP', aP, 3], ['aN', aN, 3], ['aHalf', aHalf, 3], ['aPerm', aPerm, 3], ['aSeed', aSeed, 1]]) {
    geo.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const m = new THREE.Mesh(geo, material);
  m.frustumCulled = false;
  return m;
}

const raw = (vertexShader, fragmentShader, uniforms) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, side: THREE.DoubleSide,
});

// 切り替え: 0 = 写真のまま、1 = Matsynth の既製の材料(1 回目の試作)、2 = 実物の映像から測って作った自作の計算式(fit/)
export async function setupMatsynth(root, quality = '4k') {
  const [pine, floorboard, plaster, fitWood, fitPlaster] = await Promise.all(['pine', 'floorboard', 'plaster', '../fit/gen/wood', `../fit/gen/plaster_${quality}`].map(load));
  const byName = {};
  root.traverse((o) => { if (o.isMesh) byName[o.name || o.parent?.name] = o; });
  const info = {}, parts = { VS_PIECE, pieceMesh };
  const undo = [];
  const made = [], madeFit = [];

  // A. ガラス戸の枠と桟
  const wood = byName.door_wood;
  if (wood) {
    const tri = triangles(wood), groups = components(tri);
    const m = pieceMesh(tri, groups, raw(VS_PIECE, pine, { uLamp: { value: LAMP }, uFall: { value: new THREE.Vector2(0, 0) } }));
    m.name = 'door_wood_matsynth'; root.add(m); made.push(m);
    const m2 = new THREE.Mesh(m.geometry, raw(VS_PIECE, fitWood, { uLamp: { value: LAMP }, uFall: { value: new THREE.Vector2(0, 0) } }));
    parts.woodGeometry = m.geometry; parts.woodMesh = wood;
    m2.name = 'door_wood_fit'; m2.frustumCulled = false; root.add(m2); madeFit.push(m2);
    undo.push((mode) => { wood.visible = mode === 0; });
    info.door_wood = { triangles: tri.length / 9, pieces: groups.length };
  }

  // B. ガラスの奥の空間の床(上を向いた、高さ 0 の面だけ)
  const back = byName.glass_backdrop;
  if (back) {
    const tri = triangles(back), floor = [], rest = [];
    for (let t = 0; t < tri.length / 3; t += 3) {
      const z = [tri[t * 3 + 2], tri[t * 3 + 5], tri[t * 3 + 8]];
      (Math.max(...z) < 0.05 ? floor : rest).push(t);
    }
    if (floor.length) {
      let x1 = -Infinity;
      for (const t of floor) for (let k = 0; k < 3; k++) x1 = Math.max(x1, tri[(t + k) * 3]);
      const fm = pieceMesh(tri, [floor], raw(VS_PIECE, floorboard, { uLamp: { value: LAMP }, uFall: { value: new THREE.Vector2(x1, 0.7) } }), 2);
      fm.name = 'glass_backdrop_floor_matsynth'; root.add(fm); made.push(fm);
      // 元のメッシュは床の三角形だけ描かない版を作って切り替える
      const g2 = back.geometry.clone();
      const idx = back.geometry.index, keep = [];
      for (const t of rest) keep.push(idx ? idx.getX(t) : t, idx ? idx.getX(t + 1) : t + 1, idx ? idx.getX(t + 2) : t + 2);
      g2.setIndex(keep);
      const g1 = back.geometry;
      undo.push((mode) => { back.geometry = mode === 1 ? g2 : g1; });
      info.backdrop_floor = { triangles: floor.length };
    }
  }

  // C. 部屋の塗り壁
  const room = byName.room;
  if (room && room.material.map) {
    const map = room.material.map;
    map.updateMatrix();
    const mat = raw(VS_ROOM, plaster, {
      uLamp: { value: LAMP }, uUv: { value: map.matrix }, uOn: { value: 1 },
      _group_0_binding_0_fs: { value: map },
    });
    const matFit = raw(VS_ROOM, fitPlaster, { uLamp: { value: LAMP }, uUv: { value: map.matrix }, uOn: { value: 1 }, _group_0_binding_0_fs: { value: map } });
    const orig = room.material; parts.room = room; parts.map = map;
    undo.push((mode) => { room.material = mode === 1 ? mat : mode === 2 ? matFit : orig; });
    info.room_plaster = { texture: `${map.image.width}x${map.image.height}` };
  }

  let mode = 0;
  const set = (v) => { mode = Number(v) | 0; made.forEach((m) => { m.visible = mode === 1; }); madeFit.forEach((m) => { m.visible = mode === 2; }); undo.forEach((f) => f(mode)); return mode; };
  set(2);
  return { set, toggle: () => set((mode + 1) % 3), get mode() { return mode; }, info, parts };
}
