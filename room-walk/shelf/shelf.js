// 書棚(v34): 奥の障子の前の、竹の箱を積んだ棚。スキャンは本の背がつぶれて読めないので、箱の表の面を平らな面にして、写真を正面へ直した絵(assets/shelf/shelf.jpg、shelf/make_shelf.py)を貼る。PBR 表示のときだけ。
//   本は 1 冊ずつ作らない(背表紙が読めればよい、という依頼)。箱の上に載っている物(ぬいぐるみ・カメラなど)と天板はスキャンのまま。
//   スキャンの棚を捨てるのは pbr/room.frag.glsl の uShelf の所。灯りの計算は色紙・ピン・奥の板と同じ(pbr/gen/shikishi.frag。塗り分けは「その他」)。
import * as THREE from 'three';
export const SHELF_VS = `
in vec3 position, normal; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = uv; vKind = 7.0; vFade = 11.0; vDir = vec3(1.0, 0.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export async function setupShelf(scene, U, version, renderer) {
  const get = (f) => fetch(new URL(f + `?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
  const [frag, B] = await Promise.all([get('../pbr/gen/shikishi.frag').then((r) => r.text()), get('../assets/shelf/shelf.json').then((r) => r.json())]);
  const tex = await new THREE.TextureLoader().loadAsync(new URL(`../assets/shelf/${B.texture}?v=${version}`, import.meta.url).href);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
  const T = (x, y, z) => [x, z, -y]; const pos = [], nor = [], uv = [];
  const quad = (a, b, c, d, n, t) => { const [u0, v0, u1, v1] = t; for (const [p, q] of [[a, [u0, v0]], [b, [u1, v0]], [c, [u1, v1]], [a, [u0, v0]], [c, [u1, v1]], [d, [u0, v1]]]) { pos.push(...T(...p)); nor.push(...T(...n)); uv.push(...q); } };
  const bm = B.bamboo_uv, back = B.back, bx = B.boxes, at = (x, z) => bx.find((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
  for (const b of bx) {
    quad([b.x0, b.y, b.z1], [b.x1, b.y, b.z1], [b.x1, b.yb, b.z0], [b.x0, b.yb, b.z0], [0, -1, 0], b.uv);                         // 表の面(写真)。yb が y より手前なら、下が手前に出た傾いた面
    const L = at(b.x0 - 0.01, (b.z0 + b.z1) / 2), R = at(b.x1 + 0.01, (b.z0 + b.z1) / 2), Up = at((b.x0 + b.x1) / 2, b.z1 + 0.01), f = Math.min(b.y, b.yb);
    const ly = L ? Math.max(L.y, L.yb) : back, ry = R ? Math.max(R.y, R.yb) : back;
    if (ly > f + 1e-4) quad([b.x0, ly, b.z1], [b.x0, b.y, b.z1], [b.x0, b.yb, b.z0], [b.x0, ly, b.z0], [-1, 0, 0], bm);             // 左の側面(隣に箱が無い、または隣が引っ込んでいる所)
    if (ry > f + 1e-4) quad([b.x1, b.y, b.z1], [b.x1, ry, b.z1], [b.x1, ry, b.z0], [b.x1, b.yb, b.z0], [1, 0, 0], bm);             // 右の側面
    if (!Up) { const zt = b.z1 - 0.014; quad([b.x0, back, zt], [b.x1, back, zt], [b.x1, b.y, zt], [b.x0, b.y, zt], [0, 0, 1], bm); }   // 天板(スキャンの天板のすぐ下。スキャンが抜けている所でだけ見える)
  }
  const nBox = pos.length / 3;                                                                                                       // v85: ここから後ろ(床)は別メッシュ。立体版(shelf3d/)に入れ替えたときも床は残す
  quad([0.740, back, 0.012], [2.106, back, 0.012], [2.106, 3.262, 0.012], [0.740, 3.262, 0.012], [0, 0, 1], B.carpet_uv);     // 棚の下と前の床。スキャンはここが抜けている(立て掛けた物を捨てた跡)。スキャンの床が残っている所ではその下に隠れる
  const geo = (a, b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(a * 3, b * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor.slice(a * 3, b * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.slice(a * 2, b * 2), 2)); return g; };
  const g = geo(0, nBox), gf = geo(nBox, pos.length / 3);
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHELF_VS, fragmentShader: frag, side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: tex } } });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'shelf'; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const floor = new THREE.Mesh(gf, mat); floor.name = 'shelf_floor'; floor.frustumCulled = false; floor.visible = false; scene.add(floor);
  return { mesh, floor, info: B };
}
