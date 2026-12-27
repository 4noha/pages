// 右の壁(欄間の下)の横木(v33): スキャンの横木(上の縁が波打ち、面がでこぼこで、中が空洞になっている)を捨てて、まっすぐな角材に置き換える。PBR 表示のときだけ。
//   実物の写真は fit/src/kamoi_wall_real_1.jpg。寸法はスキャンの断面(y 2.0〜2.9m のきれいな所)から:
//     表の面 x 3.460m(土壁の面 3.510m から 5cm 出る)、下の面 1.722 + 0.0098y、高さ 16cm(上の面 1.882 + 0.0098y。天井と同じ傾きで奥へ上がる)。
//     y 0.355m(神棚の棚の側面。v39 で 0.42m から延ばした)から奥の壁まで。それより手前は棚とだるまの陰なのでスキャンのまま。
//   スキャンの横木を捨てるのは pbr/room.frag.glsl の uKamoi の所。木の色と木目は補修の柱・廻り縁(種類 2)と同じ計算、土壁は種類 0。
import * as THREE from 'three';
// 2026-12-27: 「部屋にせり出しすぎ、1.5cm くらい引っ込めていい」の指示で、長押の表の面を x 3.460 → 3.475m に、続けて「あと 0.5cm」で 3.480m に(鴨居は 3.495m。溝の位置は襖に合わせたまま)
// 2026-12-27: 「1cm 下かも」の指示で、下の面を 1.722 → 1.712m(+0.0098y)に。高さ 16cm はそのまま(上の面も 1cm 下がり、そのぶん上の土壁が伸びる)
export const KAMOI = { x0: 3.480, xb: 3.620, y0: 0.355, y1: 3.600, zb: [1.712, 0.0098], h: 0.160, wall: 3.530 };
const VS = `
in vec3 position, normal, aDir; in float aKind;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = vec2(0.0); vKind = aKind; vFade = 11.0; vDir = aDir;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export async function setupKamoi(scene, U, version) {
  const r = await fetch(new URL(`../patch/gen/patch.frag?v=${version}`, import.meta.url), { cache: 'no-cache' }); if (!r.ok) throw new Error('patch.frag ' + r.status); const frag = await r.text();
  const T = (x, y, z) => [x, z, -y]; const pos = [], nor = [], kind = [], dir = [];
  const quad = (a, b, c, d, n, k, dr = [0, 1, 0]) => { for (const p of [a, b, c, a, c, d]) { pos.push(...T(...p)); nor.push(...T(...n)); kind.push(k); dir.push(...dr); } };
  const { x0, xb, y0, y1, zb, h, wall } = KAMOI, ZB = (y) => zb[0] + zb[1] * y, ZT = (y) => ZB(y) + h;
  // v34: 上 = 長押(種類 8)、下 = 鴨居(種類 9)の 2 段。間に 3mm の溝。鴨居の面は長押の面より 1.5cm 奥(はつりさんの指定)。鴨居の下の面に襖の溝 2 本(幅 21mm・深さ 15mm。幅と深さは一般的な寸法で実測ではない。位置はスキャンの襖に合わせた)
  const hk = 0.049, gap = 0.003, xk = x0 + 0.015, Z = (y, d) => ZB(y) + d, N = 8, K = 9;
  const strip = (xa, xc, da, dc, n, k) => quad([xa, y0, Z(y0, da)], [xa, y1, Z(y1, da)], [xc, y1, Z(y1, dc)], [xc, y0, Z(y0, dc)], n, k);   // y 方向に通る帯(xa,da)-(xc,dc)
  strip(x0, x0, hk + gap, h, [-1, 0, 0], N);                                                                   // 長押の表の面
  quad([x0, y0, ZT(y0)], [x0, y1, ZT(y1)], [wall + 0.004, y1, ZT(y1)], [wall + 0.004, y0, ZT(y0)], [0, 0, 1], N);   // 長押の上の面(土壁まで)
  strip(x0, xk + 0.006, hk + gap, hk + gap, [0, 0, -1], N);                                                    // 長押の下の面(鴨居より出ている 1.5cm)
  strip(xk + 0.006, xk + 0.006, hk, hk + gap, [-1, 0, 0], 3);                                                  // 長押と鴨居の間の溝(暗い)
  strip(xk, xk + 0.006, hk, hk, [0, 0, 1], K);                                                                 // 溝の下(鴨居の上の面の見える所)
  strip(xk, xk, 0, hk, [-1, 0, 0], K);                                                                         // 鴨居の表の面
  // 鴨居の下の面: 溝は襖の位置に合わせる。スキャンの襖の面は x 3.51〜3.52m(手前の 1 枚)と 3.57〜3.58m(奥の 1 枚)にあるので、溝はその面のすぐ手前(2mm)から奥へ 21mm
  let xa = xk; for (const [xe, groove] of [[3.508, 0], [3.529, 1], [3.568, 0], [3.589, 1], [xb, 0]]) {
    if (groove) { strip(xa, xa, 0, 0.015, [1, 0, 0], K); strip(xa, xe, 0.015, 0.015, [0, 0, -1], 3); strip(xe, xe, 0, 0.015, [-1, 0, 0], K); } else strip(xa, xe, 0, 0, [0, 0, -1], K);
    xa = xe; }
  quad([x0, y0, Z(y0, hk + gap)], [xb, y0, Z(y0, hk + gap)], [xb, y0, ZT(y0)], [x0, y0, ZT(y0)], [0, -1, 0], N, [1, 0, 0]);   // 手前の木口(長押)
  quad([xk, y0, ZB(y0)], [xb, y0, ZB(y0)], [xb, y0, Z(y0, hk + gap)], [xk, y0, Z(y0, hk + gap)], [0, -1, 0], K, [1, 0, 0]);   // 手前の木口(鴨居)
  quad([xb, y0, ZB(y0)], [xb, y1, ZB(y1)], [xb, y1, ZB(y1) + 0.075], [xb, y0, ZB(y0) + 0.075], [-1, 0, 0], 2); // 下の面の奥の立ち上がり(その奥はスキャンの押入れの天井)
  quad([wall - 0.004, y0 - 0.10, ZB(y0) - 0.02], [wall - 0.004, y0 + 0.01, ZB(y0) - 0.02], [wall - 0.004, y0 + 0.01, 1.950], [wall - 0.004, y0 - 0.10, 1.950], [-1, 0, 0], 0, [1, 0, 0]);   // v39: 手前の木口の後ろ(棚の陰のスキャンに穴がある)。スキャンより奥なので穴からだけ見える
  quad([wall - 0.005, y0, ZT(y0) - 0.004], [wall - 0.005, y1, ZT(y1) - 0.004], [wall - 0.005, y1, 1.900], [wall - 0.005, y0, 1.900], [-1, 0, 0], 0, [1, 0, 0]);   // 横木の上の面から、v24 の土壁の下の端(1.895m)までの土壁
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const u = { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) } };
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: frag, side: THREE.DoubleSide, uniforms: u });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'kamoi'; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, info: KAMOI };
}
