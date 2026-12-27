// ガラス戸の下側(v47)。見本: fit/src/shoji_vacuum_remove_user_1505.png(実写。形と寸法はこちら)、glassdoor_lower_design_novacuum_1507.jpg。
//   上から: 角丸の大きいガラス → 横木(元のモデルの「下の框」) → 縦桟 1 本と横桟 3 本のガラスの段 → 木の腰板 → 敷居。
//   元のモデル(door_wood)は横木までしか無く、縦框も横木の下の面で止まっていた。ここで足すのは PBR 表示のときだけ。
//   寸法(見本の写真の画素比から。巻尺の実測ではない): 横木の下の面から戸の下の端まで 333mm。ガラスの段 241mm、
//   横桟は上から 91 / 125 / 160mm(太さ 8mm)、縦桟は幅 12mm で中央、腰板は上の縁 10mm + 板 82mm。大きいガラスの角の丸みは半径 22mm。
//   戸 4 枚の高さがそれぞれ違う(手前 0.303m → 奥 0.352m)のはスキャンの床の傾きで、床からの高さはどれも約 335mm。
//   スキャンの戸の下側(ぼけた面)を捨てるのは pbr/room.frag.glsl の uDoorLow の所。戸の手前にある物(掃除機・座布団・箱)は残す。
import * as THREE from 'three';
export const DOORS = [   // x0..x1 = 戸の奥の面..手前の面、ya/yb = 左右の縦框、zr = 横木の下の面、gb/gt = 大きいガラスの下端/上端、xg = ガラスの面
  { x0: -0.066, x1: -0.036, ya: [0.090, 0.138], yb: [0.920, 1.000], zr: 0.303, gb: 0.340, gt: 0.845, xg: -0.052 },
  { x0: -0.101, x1: -0.071, ya: [0.935, 1.000], yb: [1.795, 1.835], zr: 0.320, gb: 0.352, gt: 0.860, xg: -0.087 },
  { x0: -0.066, x1: -0.036, ya: [1.788, 1.835], yb: [2.660, 2.717], zr: 0.335, gb: 0.375, gt: 0.880, xg: -0.052 },
  { x0: -0.101, x1: -0.071, ya: [2.660, 2.717], yb: [3.550, 3.612], zr: 0.352, gb: 0.393, gt: 0.895, xg: -0.087 }];
// v51(ユーザー承認 16:27「動かして」): 戸の前後位置を実物(戸どうしの隙間 4〜5mm)へ。1・3 枚目は手前の面 x -0.036、2・4 枚目は -0.071(厚み 30mm と仮定 → 隙間 5mm)。
//   スキャン由来の上の戸の木(GLB の door_wood。箱 1 個 = 24 頂点)とガラス(戸ごとに 4 頂点)は、読み込み直後にここで動かす。SCAN = スキャンの読み(奥の面, 手前の面, ガラス, y の範囲) と動かす量
const SCAN = [[-0.066, -0.036, -0.052, 0.090, 1.000, 0], [-0.109, -0.079, -0.095, 0.935, 1.835, 0.008], [-0.081, -0.051, -0.067, 1.788, 2.717, 0.015], [-0.111, -0.081, -0.097, 2.660, 3.612, 0.010]];
export function moveDoors(root) {
  const by = {}; root.traverse((o) => { if (o.isMesh) by[o.name || (o.parent && o.parent.name)] = o; }); const out = { wood: 0, glass: 0, miss: 0 };
  for (const [name, per] of [['door_wood', 24], ['glass', 4]]) { const o = by[name]; if (!o) continue; o.updateWorldMatrix(true, false);
    const pos = o.geometry.attributes.position, n = pos.count, L = new Float32Array(n * 3), W = [], v = new THREE.Vector3(), inv = new THREE.Matrix3().setFromMatrix4(o.matrixWorld.clone().invert());
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); L[i * 3] = v.x; L[i * 3 + 1] = v.y; L[i * 3 + 2] = v.z; v.applyMatrix4(o.matrixWorld); W.push([v.x, -v.z, v.y]); }
    for (let b = 0; b + per <= n; b += per) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = b; i < b + per; i++) { x0 = Math.min(x0, W[i][0]); x1 = Math.max(x1, W[i][0]); y0 = Math.min(y0, W[i][1]); y1 = Math.max(y1, W[i][1]); }
      const d = SCAN.find((s) => x0 > s[0] - 0.0015 && x1 < s[1] + 0.0015 && y0 > s[3] - 0.003 && y1 < s[4] + 0.003); if (!d) { out.miss++; continue; } out[name === 'glass' ? 'glass' : 'wood']++;
      v.set(d[5], 0, 0).applyMatrix3(inv); for (let i = b; i < b + per; i++) { L[i * 3] += v.x; L[i * 3 + 1] += v.y; L[i * 3 + 2] += v.z; } }
    o.geometry.setAttribute('position', new THREE.BufferAttribute(L, 3)); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); }
  if (out.miss) console.error('moveDoors: unmatched boxes', JSON.stringify(out)); return out; }
// v50(見本: fit/src/glassdoor_sill_rail_carpet_user_1553.jpg): 敷居は木の帯(実物は濃い茶だが、ユーザー指示で戸・柱と同じ見た目にした。濃い茶に掛ける tinted() と SILL.tint は残してある)で、カーペットとほぼ同じ高さ。カーペットは敷居の手前の縁に直に突き当たる。戸の溝に真鍮色の細いレール。戸の下框は敷居のすぐ上。
//   FL = 戸の前のスキャンの床の高さ(y 1.1〜2.1m で ±1mm)。戸の下の端は FL + 6mm(腰板の高さで吸収)、敷居の上の面は FL + 4mm(スキャンの床の凹凸を隠すぶん)、手前の縁は x = 0(手前の戸の面から 36mm。写真の画素比からの見込み)。
//   レールは幅 6mm・高さ 1mm の 2 本(手前の溝 x -0.051、奥の溝 x -0.086。戸の厚みの中央)。
export const FL = (y) => -0.0395 + 0.0155 * y, SILL = { x0: -0.125, x1: 0.000, y0: 0.060, y1: 3.625, rails: [-0.051, -0.086], tint: [0.56, 0.44, 0.36], brass: 0xa8873a };
export const LOW = { h: 0.333, glass: 0.241, bars: [0.091, 0.125, 0.160], bar: 0.008, mull: 0.012, lip: 0.010, r: 0.022 };
function build() {
  const tri = [], groups = []; let cur = null;
  const begin = () => { cur = []; groups.push(cur); };
  const T = (a, b, c, want) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const f = n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0; cur.push(tri.length / 3); tri.push(...a, ...(f ? c : b), ...(f ? b : c)); };
  const Q = (a, b, c, d, want) => { T(a, b, c, want); T(a, c, d, want); };
  const hex = (p) => { Q(p[0], p[1], p[3], p[2], [-1, 0, 0]); Q(p[4], p[5], p[7], p[6], [1, 0, 0]); Q(p[0], p[1], p[5], p[4], [0, -1, 0]); Q(p[2], p[3], p[7], p[6], [0, 1, 0]); Q(p[0], p[2], p[6], p[4], [0, 0, -1]); Q(p[1], p[3], p[7], p[5], [0, 0, 1]); };
  const box = (x0, x1, y0, y1, z0, z1) => { begin(); const p = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) p.push([x, y, z]); hex(p); };
  const gl = [];
  for (const d of DOORS) {
    const { x0, x1, ya, yb, zr, gb, gt, xg } = d, zb = FL((ya[1] + yb[0]) / 2) + 0.006, zg = zr - LOW.glass, yi0 = ya[1], yi1 = yb[0], ym = (yi0 + yi1) / 2;
    box(x0, x1, ya[0], ya[1], zb, zr); box(x0, x1, yb[0], yb[1], zb, zr);                                   // 縦框を下まで
    box(x0, x1, yi0, yi1, zg - LOW.lip, zg);                                                              // 腰板の上の縁
    box(x0 + 0.004, x1 - 0.006, yi0, yi1, zb, zg - LOW.lip);                                              // 腰板(框より 6mm 奥)
    box(x1 - 0.020, x1 - 0.002, ym - LOW.mull / 2, ym + LOW.mull / 2, zg, zr);                            // 縦桟
    for (const b of LOW.bars) { box(x1 - 0.018, x1 - 0.004, yi0, ym - LOW.mull / 2, zr - b - LOW.bar / 2, zr - b + LOW.bar / 2); box(x1 - 0.018, x1 - 0.004, ym + LOW.mull / 2, yi1, zr - b - LOW.bar / 2, zr - b + LOW.bar / 2); }   // 横桟 3 本(縦桟で左右に分かれる)
    for (const [yc, zc, sy, sz] of [[yi0, gb, 1, 1], [yi1, gb, -1, 1], [yi0, gt, 1, -1], [yi1, gt, -1, -1]]) {   // 大きいガラスの四隅の丸み(框の入隅を埋める)
      begin(); const r = LOW.r, n = 8, A = []; for (let i = 0; i <= n; i++) { const th = Math.PI / 2 * i / n; A.push([yc + sy * r * (1 - Math.sin(th)), zc + sz * r * (1 - Math.cos(th))]); }
      for (let i = 0; i < n; i++) { T([x1, yc, zc], [x1, ...A[i]], [x1, ...A[i + 1]], [1, 0, 0]); T([x0, yc, zc], [x0, ...A[i]], [x0, ...A[i + 1]], [-1, 0, 0]);
        Q([x0, ...A[i]], [x1, ...A[i]], [x1, ...A[i + 1]], [x0, ...A[i + 1]], [0, sy, sz]); } }
    gl.push([xg, yi0, zg], [xg, yi1, zg], [xg, yi1, zr], [xg, yi0, zr]);
  }
  const nDoor = tri.length, gDoor = groups.length;
  // 戸の下の端を敷居の傾き(スキャンの床の傾き)に沿わせる。戸ごとに水平のままだと、手前の端で 7mm 浮いて下からレールが見え、奥の端で敷居へ 7mm 沈む(v51)
  for (const d of DOORS) { const zb = FL((d.ya[1] + d.yb[0]) / 2) + 0.006; for (let i = 0; i < nDoor; i += 3) if (Math.abs(tri[i + 2] - zb) < 1e-7 && tri[i + 1] > d.ya[0] - 0.001 && tri[i + 1] < d.yb[1] + 0.001 && tri[i] > d.x0 - 0.02 && tri[i] < d.x1 + 0.02) tri[i + 2] = FL(tri[i + 1]) + 0.006; }
  { begin(); const p = []; for (const x of [SILL.x0, SILL.x1]) for (const y of [SILL.y0, SILL.y1]) for (const dz of [-0.001, 0.004]) p.push([x, y, FL(y) + dz]); hex(p); }   // 薄い板(床より下へ側面を伸ばすと、床のくぼみから側面が三角に見える。下は床色の当て板 underlay)   // 敷居(スキャンの床と同じ傾き)
  const sillTri = tri.slice(nDoor), sillGroups = [groups[gDoor].map((t) => t - nDoor / 3)]; tri.length = nDoor; groups.length = gDoor;
  const rail = []; for (const xr of SILL.rails) { const q = []; for (const x of [xr - 0.003, xr + 0.003]) for (const y of [SILL.y0, SILL.y1]) for (const dz of [0.004, 0.005]) q.push([x, y, FL(y) + dz]);
    for (const [a, b, c, d] of [[1, 3, 7, 5], [4, 5, 7, 6], [0, 1, 3, 2]]) rail.push(q[a], q[b], q[c], q[a], q[c], q[d]); }   // 上の面と両脇
  return { tri, groups, gl, sillTri, sillGroups, rail };
}
// 同じ計算式の材料の、色だけ掛け替えた版(敷居の濃い茶)。uniform は元と同じ物を共有する
function tinted(mat, t) { const m = /out\s+vec4\s+(\w+)\s*;/.exec(mat.fragmentShader); if (!m || !mat.fragmentShader.includes('void main()')) return mat;
  return new THREE.RawShaderMaterial({ glslVersion: mat.glslVersion, vertexShader: mat.vertexShader, side: mat.side, uniforms: mat.uniforms,
    fragmentShader: mat.fragmentShader.replace('void main()', 'void main_door()') + `\nvoid main() { main_door(); ${m[1]}.rgb *= vec3(${t.map((v) => v.toFixed(3)).join(', ')}); }\n` }); }
// 床のスキャンの、敷居の手前の縁にある小さな穴の下に敷く床色の当て板(穴から敷居の側面が三角に見えていた。v51)
export function underlay(color) { const z = (y) => FL(y) - 0.006, a = SILL.y0, b = SILL.y1, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.001, z(a), -a, 0.014, z(a), -a, 0.014, z(b), -b, -0.001, z(a), -a, 0.014, z(b), -b, -0.001, z(b), -b], 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); m.name = 'door_sill_underlay'; m.frustumCulled = false; return m; }
function railMesh(rail) { const P = []; for (const [x, y, z] of rail) P.push(x, z, -y); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: SILL.brass, side: THREE.DoubleSide })); m.name = 'door_low_rail'; m.frustumCulled = false; m.renderOrder = -1; return m; }   // 戸より先に描く(写真表示の戸の材料は奥行きを書かないので、後に描くと戸を透けて見える)
// スキャンを描かない範囲(room.frag の uDoorLow と同じ式。xb = 奥の限り)
export const cutScan = (x, y, z, xb) => (y > 0.092 && y < 3.615 && x > xb && z < 0.336 + 0.0188 * y && x < (y > 2.720 && y < 2.980 ? -0.045 : (y < 1.005 ? -0.036 : y < 1.785 ? -0.079 : y < 2.720 ? -0.051 : -0.081) + (z < 0.060 + 0.0188 * y ? 0.018 : 0.006)))
  || (y > 0.105 && y < SILL.y1 && x > xb && x < SILL.x1 + 0.001 && z > FL(y) + 0.003 && z < FL(y) + 0.020)   // 敷居の上に載ったスキャンのふくらみ(床そのものは敷居の下に隠れるので残す。境目がまっすぐになる)
  || (y > 0.105 && y < 3.615 && x > xb && z < 0.600 && x < (y < 1.005 ? -0.070 : y < 1.785 ? -0.113 : y < 2.720 ? -0.085 : -0.115));   // 戸の裏より奥に残ったスキャンの切れ端(ガラス越しに見える。高さ 0.6m まで)
// v50(ユーザー指示「敷居も戸も柱と同じテクスチャ、ルックに」): PBR では戸(上のスキャン由来の戸の木・下側)と敷居を、柱・廻り縁と同じ材料(room.frag の種類 2。色はスキャンの柱の中央値、木目は計算)で描く。
//   木目の向き aDir は部材の長い辺(下側と敷居は部材ごと、上の戸は三角形ごとの長い辺を軸へ丸める)
function postGeom(tri, groups) { const P = [], N = [], K = [], D = [];
  for (const g of groups) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of g) for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) { const v = tri[(t + k) * 3 + a]; lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
    const e = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], ax = e[2] >= e[1] && e[2] >= e[0] ? 2 : e[1] >= e[0] ? 1 : 0, d = [0, 0, 0]; d[ax] = 1;
    for (const t of g) { const q = [0, 1, 2].map((k) => new THREE.Vector3(tri[(t + k) * 3], tri[(t + k) * 3 + 2], -tri[(t + k) * 3 + 1])), n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
      for (const p of q) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); K.push(2); D.push(...d); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(D, 3)); return g; }
// v52(ユーザー指示 16:47「上側の木部分をすべて、下側と同じ木のテクスチャ・色・ルックに」): 上の戸の木(GLB の door_wood。箱 1 個 = 24 頂点)を、下側と同じ形式(部屋の座標の三角形と、部材ごとのまとまり)へ直す。
//   3 つの表示とも、上側はこの三角形を下側と同じ関数・同じ材料で描き、元の上の戸のメッシュは隠す
export function upperBoxes(wood) { wood.updateWorldMatrix(true, false); const pos = wood.geometry.attributes.position, ix = wood.geometry.index, v = new THREE.Vector3(), W = [], tri = [], groups = [];
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(wood.matrixWorld); W.push([v.x, -v.z, v.y]); }
  const nt = (ix ? ix.count : pos.count) / 3, tv = (t, k) => ix ? ix.getX(t * 3 + k) : t * 3 + k, byBox = new Map();
  for (let t = 0; t < nt; t++) { const b = Math.floor(tv(t, 0) / 24); if (!byBox.has(b)) byBox.set(b, []); byBox.get(b).push(t); }
  for (const [b, ts] of byBox) { const c = [0, 0, 0]; for (let i = b * 24; i < b * 24 + 24; i++) for (let k = 0; k < 3; k++) c[k] += W[i][k] / 24; const g = []; groups.push(g);
    for (const t of ts) { const A = W[tv(t, 0)], B = W[tv(t, 1)], C = W[tv(t, 2)], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const out = n[0] * ((A[0] + B[0] + C[0]) / 3 - c[0]) + n[1] * ((A[1] + B[1] + C[1]) / 3 - c[1]) + n[2] * ((A[2] + B[2] + C[2]) / 3 - c[2]) >= 0; g.push(tri.length / 3); tri.push(...A, ...(out ? B : C), ...(out ? C : B)); } }
  return { tri, groups }; }
export function postLook(doorLow, srcWood, postMat) {
  const b = build(), all = b.groups.map((g) => g.slice()), base = b.tri.length / 3; const tri = b.tri.concat(b.sillTri); for (const g of b.sillGroups) all.push(g.map((t) => t + base));
  doorLow.mesh.geometry = postGeom(tri, all); doorLow.mesh.material = postMat; for (const c of doorLow.mesh.children) if (c.name === 'door_low_sill') c.visible = false;
  const up = upperBoxes(srcWood), m = new THREE.Mesh(postGeom(up.tri, up.groups), postMat); m.name = 'door_wood_post'; m.frustumCulled = false; m.visible = false; doorLow.mesh.parent.add(m); return m; }
export function setupDoorLow(parent, pieceMesh, woodMat, glassMat) {
  const { tri, groups, gl, sillTri, sillGroups, rail } = build();
  const sill = pieceMesh(sillTri, sillGroups, tinted(woodMat, SILL.tint)); sill.name = 'door_low_sill'; const rm = railMesh(rail);
  const mesh = pieceMesh(tri, groups, woodMat); mesh.name = 'door_low_wood'; mesh.visible = false; parent.add(mesh); mesh.add(sill); mesh.add(rm);
  let glass = null;
  if (glassMat) { const g = new THREE.BufferGeometry(), P = [], I = []; gl.forEach(([x, y, z], i) => { P.push(x, z, -y); if (i % 4 === 0) I.push(i, i + 1, i + 2, i, i + 2, i + 3); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const gm = glassMat.clone(); gm.uniforms.uBack.value = glassMat.uniforms.uBack.value; gm.uniforms.uTrans.value = 0.35 * glassMat.uniforms.uTrans.value;   // 奥の透けは弱く(見本では下の段は一様な灰色)
    glass = new THREE.Mesh(g, gm); glass.name = 'door_low_glass'; glass.renderOrder = 2; glass.frustumCulled = false; glass.visible = false; parent.add(glass); }
  return { mesh, glass, info: { pieces: groups.length, triangles: tri.length / 9 } };
}

// v49: 写真表示・Matsynth 既製・実物合わせ表示(0〜2)にも戸の下側を出す。PBR 表示(3)は上の setupDoorLow と room.frag の uDoorLow が受け持つ。
//   木部: 写真表示は元の door_wood の材料(絵の 1 点の色)、既製・実物合わせは元の戸と同じ計算式の材料。ガラスは元の glass の材料(薄い灰色)。
//   スキャンの戸の下側は、三角形の重心が「横木より下の、戸の面とその奥」(uDoorLow と同じ範囲)にあるものを描かない索引に替える。頂点・絵は変えない。
export function setupDoorLowBasic(root, pieceMesh) {
  const by = {}; root.traverse((o) => { if (o.isMesh) by[o.name || o.parent?.name] = o; });
  const room = by.room, wood = by.door_wood, glass = by.glass; if (!room || !wood) return null;
  const { tri, groups, gl, sillTri, sillGroups, rail } = build(), shown = [[], [], []];
  { const up = upperBoxes(wood), base = tri.length / 3; for (const v of up.tri) tri.push(v); for (const g of up.groups) groups.push(g.map((t) => t + base)); }   // v52: 上の戸の木も下側と同じ描き方で(元の上の戸のメッシュは set() で隠す)
  const n = tri.length / 3;
  const uv0 = (m) => { const a = m.geometry.attributes.uv, v = new THREE.Vector2().fromBufferAttribute(a, 0); return [v.x, v.y]; };
  { const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), [u, v] = uv0(wood), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < n; t += 3) { const q = (k) => new THREE.Vector3(tri[(t + k) * 3], tri[(t + k) * 3 + 2], -tri[(t + k) * 3 + 1]); a.copy(q(0)); b.copy(q(1)); c.copy(q(2)); const nn = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      [a, b, c].forEach((p, k) => { P.set([p.x, p.y, p.z], (t + k) * 3); N.set([nn.x, nn.y, nn.z], (t + k) * 3); U.set([u, v], (t + k) * 2); }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    const m = new THREE.Mesh(g, wood.material); m.name = 'door_low_wood_photo'; m.frustumCulled = false; root.add(m); shown[0].push(m);
    const sp = [], sn = [], su = []; for (let t = 0; t < sillTri.length / 3; t += 3) { const q = [0, 1, 2].map((k) => new THREE.Vector3(sillTri[(t + k) * 3], sillTri[(t + k) * 3 + 2], -sillTri[(t + k) * 3 + 1])), nn = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(); for (const p of q) { sp.push(p.x, p.y, p.z); sn.push(nn.x, nn.y, nn.z); su.push(u, v); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
    const sm = wood.material; const s = new THREE.Mesh(sg, sm); s.name = 'door_low_sill_photo'; s.frustumCulled = false; m.add(s); }
  { const pm = pieceMesh(tri, groups, (by.door_wood_matsynth || wood).material); pm.name = 'door_low_wood_matsynth'; root.add(pm); shown[1].push(pm); { const s = pieceMesh(sillTri, sillGroups, pm.material); pm.add(s); }
    const fm = new THREE.Mesh(pm.geometry, (by.door_wood_fit || wood).material); fm.name = 'door_low_wood_fit'; fm.frustumCulled = false; root.add(fm); shown[2].push(fm); { const s = pieceMesh(sillTri, sillGroups, fm.material); fm.add(s); }
    const r = railMesh(rail); root.add(r); for (const s of shown) s.push(r); root.add(underlay(0xab9f83)); }
  if (glass) { const P = [], N = [], U = [], I = [], [u, v] = uv0(glass); gl.forEach(([x, y, z], i) => { P.push(x, z, -y); N.push(1, 0, 0); U.push(u, v); if (i % 4 === 0) I.push(i, i + 1, i + 2, i, i + 2, i + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const m = new THREE.Mesh(g, glass.material); m.name = 'door_low_glass_basic'; m.renderOrder = glass.renderOrder; m.frustumCulled = false; root.add(m); for (const s of shown) s.push(m); }
  // スキャン: 範囲に重心が入る三角形を抜いた索引
  room.updateMatrixWorld(true); const pos = room.geometry.attributes.position, idx = room.geometry.index, W = new Float32Array(pos.count * 3), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(room.matrixWorld); W[i * 3] = p.x; W[i * 3 + 1] = -p.z; W[i * 3 + 2] = p.y; }
  const inR = (x, y, z) => cutScan(x, y, z, -1.450) && !(y <= 0.105 && z >= FL(y) + 0.020);
  const keep = []; let cut = 0;
  for (let t = 0; t < idx.count; t += 3) { const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (inR((W[a * 3] + W[b * 3] + W[c * 3]) / 3, (W[a * 3 + 1] + W[b * 3 + 1] + W[c * 3 + 1]) / 3, (W[a * 3 + 2] + W[b * 3 + 2] + W[c * 3 + 2]) / 3)) cut++; else keep.push(a, b, c); }
  const g1 = room.geometry, g2 = g1.clone(); g2.setIndex(keep);
  const set = (mode) => { shown.forEach((s, k) => s.forEach((m) => { m.visible = false; })); if (mode >= 0 && mode <= 2) shown[mode].forEach((m) => { m.visible = true; }); room.geometry = mode === 3 ? g1 : g2;
    const orig = [wood, by.door_wood_matsynth, by.door_wood_fit][mode]; if (orig) orig.visible = false; };
  return { set, info: { cut, kept: keep.length / 3 } };
}
