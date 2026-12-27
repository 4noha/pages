// 障子の上の長い板(v29): スキャンの板(右半分が欠け、左の端が奥へ曲がっている)を捨てて、平らな箱に置き換える。PBR 表示のときだけ。
//   寸法は assets/board/board.json(board/make_board.py)。正面の UV は 0〜1(左端 u=0、上の辺 v=0)。絵は assets/board/board.jpg を差し替えればよい。
//   スキャンの板を捨てるのは pbr/room.frag.glsl の uBoard の所。灯りの計算は色紙と同じ(pbr/gen/shikishi.frag。塗り分けは「その他」)。
import * as THREE from 'three';
const VS = `
in vec3 position, normal; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = uv; vKind = 7.0; vFade = 11.0; vDir = vec3(1.0, 0.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const VS_PL = `
in vec3 position, normal; in float aKind;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = vec2(0.0); vKind = aKind; vFade = 12.0; vDir = vec3(1.0, 0.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export async function setupBoard(scene, U, version, renderer) {
  const get = (f) => fetch(new URL(f + `?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
  const [frag, fragPl, B] = await Promise.all([get('../pbr/gen/shikishi.frag').then((r) => r.text()), get('../patch/gen/patch.frag').then((r) => r.text()), get('../assets/board/board.json').then((r) => r.json())]);
  const tex = await new THREE.TextureLoader().loadAsync(new URL(`../assets/board/${B.texture}?v=${version}`, import.meta.url).href);
  const prep = (t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; return t; };
  prep(tex);
  const T = (x, y, z) => [x, z, -y]; const pos = [], nor = [], uv = [];                                // 部屋の座標(Z 上)→ three.js
  const quad = (a, b, c, d, n, ta, tb, tc, td) => { for (const [p, t] of [[a, ta], [b, tb], [c, tc], [a, ta], [c, tc], [d, td]]) { pos.push(...T(...p)); nor.push(...T(...n)); uv.push(...t); } };
  const { x0, x1, y_front: yf, y_back: yb, z0, z1 } = B, e = (yb - yf) / (x1 - x0), d = (yb - yf) / (z1 - z0);                                      // 上・下・木口の面は、正面の絵を縁で折り返して同じ縮尺で使う(木目の向きが続く)
  quad([x0, yf, z1], [x1, yf, z1], [x1, yf, z0], [x0, yf, z0], [0, -1, 0], [0, 0], [1, 0], [1, 1], [0, 1]);       // 正面(UV 0〜1)
  quad([x0, yb, z1], [x1, yb, z1], [x1, yf, z1], [x0, yf, z1], [0, 0, 1], [0, d], [1, d], [1, 0], [0, 0]);        // 上の面
  quad([x0, yf, z0], [x1, yf, z0], [x1, yb, z0], [x0, yb, z0], [0, 0, -1], [0, 1], [1, 1], [1, 1 - d], [0, 1 - d]); // 下の面
  quad([x0, yb, z1], [x0, yf, z1], [x0, yf, z0], [x0, yb, z0], [-1, 0, 0], [e, 0], [0, 0], [0, 1], [e, 1]);       // 左の木口
  { const xl = -0.070, yl = 3.600;                                                                      // 左の木口の奥(角の柱の陰)。スキャンはここが抜けているので、板の色でふさぐ(手前のスキャンの柱に隠れて、下からのぞいたときだけ見える)
    quad([xl, yl, z1], [x0, yl, z1], [x0, yl, z0], [xl, yl, z0], [0, -1, 0], [0, 0], [0, 0], [0, 1], [0, 1]);
    quad([xl, yl, z0], [x0, yl, z0], [x0, yb, z0], [xl, yb, z0], [0, 0, -1], [0, 1], [0, 1], [0, 1 - d], [0, 1 - d]); }
  { const xr = 3.560;                                                                                  // 右の端の奥(角の柱の中)。柱の面(補修の柱は 1.93m から上。その下はスキャン)の陰で、すき間からだけ見える
    // v65: 表の面の延長は外した(板は隅柱の側面 x1 で止まり、その右は隅柱の面)
    quad([x1, yf, z0], [xr, yf, z0], [xr, yb, z0], [x1, yb, z0], [0, 0, -1], [1, 1], [1, 1], [1, 1 - d], [1, 1 - d]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: frag, side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: tex } } });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'board'; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  // 近寄ったとき(画面の 1 画素が普段の絵の 1 画素より細かくなったとき)だけ、原寸の絵を読んで差し替える。読めない機械(テクスチャの上限が足りない、タッチ端末)では普段の絵のまま
  const hi = { state: B.texture_hi && renderer.capabilities.maxTextureSize >= B.texture_hi_px[0] && !matchMedia('(pointer: coarse)').matches ? 'idle' : 'off', force: false };
  const basePxPerM = (B.texture_px ? B.texture_px[0] : 4096) / (x1 - x0), size = new THREE.Vector2(), cp = new THREE.Vector3();
  mesh.onBeforeRender = (r, sc, cam) => {
    if (hi.state !== 'idle') return;
    cam.getWorldPosition(cp); const dx = Math.max(x0 - cp.x, 0, cp.x - x1), dz = Math.max(z0 - cp.y, 0, cp.y - z1), dy = Math.max(yf + cp.z, 0.05), dist = Math.hypot(dx, dy, dz);   // three.js の z = -部屋の y
    r.getDrawingBufferSize(size); const pxPerM = size.y / (2 * Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1)) / dist;
    if (!hi.force && pxPerM < basePxPerM * 0.9) return;
    hi.state = 'loading'; new THREE.TextureLoader().load(new URL(`../assets/board/${B.texture_hi}?v=${version}`, import.meta.url).href, (t) => { mat.uniforms.uShTex.value = prep(t); tex.dispose(); hi.state = 'on'; }, undefined, () => { hi.state = 'off'; });
  };
  // 板の上の辺と、左の間の土壁(スキャン。下の縁が破れている)の間をふさぐ土壁の帯。土壁の色と質感は補修の土壁(種類 0)と同じ計算
  const pp = [], pn = [], pk = []; const pq = (a, b, c, d, n, k = 0) => { for (const p of [a, b, c, a, c, d]) { pp.push(...T(...p)); pn.push(...T(...n)); pk.push(k); } };
  const [sx0, sx1, sy, syb, sz0, sz1] = B.plaster_strip;
  pq([sx0, sy, sz0], [sx1, sy, sz0], [sx1, sy, sz1], [sx0, sy, sz1], [0, -1, 0]); pq([sx0, sy, sz1], [sx1, sy, sz1], [sx1, syb, sz1], [sx0, syb, sz1], [0, 0, 1]);
  pq([x0, yb, z0 - 0.045], [3.560, yb, z0 - 0.045], [3.560, yb, z0], [x0, yb, z0], [0, -1, 0], 3); pq([3.560, 3.500, z0 - 0.045], [3.560, yb, z0 - 0.045], [3.560, yb, z0], [3.560, 3.500, z0], [-1, 0, 0], 3);                 // 板の下の面と鴨居(スキャン。上の縁が破れている)のすき間の奥。暗がり(種類 3)。鴨居の表より奥なので、すき間からだけ見える
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); gp.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); gp.setAttribute('aKind', new THREE.Float32BufferAttribute(pk, 1));
  const strip = new THREE.Mesh(gp, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_PL, fragmentShader: fragPl, side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) } } }));
  strip.name = 'board_plaster'; strip.frustumCulled = false; mesh.add(strip);
  return { mesh, info: B, hi };
}
