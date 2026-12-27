// 液晶サイネージと騒音計(v37): 左の壁、ガラス戸の上の横木の前に吊ってある横長の液晶と、その右上の棚に載っている騒音計。
//   スキャンは画面が抜けて枠がぎざぎざなので捨てて(pbr/room.frag.glsl の uLcd の所)、平らな箱に置き換える。PBR 表示のときだけ。
//   画面と騒音計の表示は、はつりさんの正面写真から正面に直して切り出した絵(assets/lcd/lcd.jpg、lcd/make_lcd.py)。表示は自分で光る(灯り・現場ライトの切り替えで変わらない)。
//   寸法: 液晶は LG LD290EJS(29 型 1920x540)。表示面 698x196mm は記憶している仕様値で未確認、外形 712x212mm はスキャンの幅(約 71cm)に合わせた見込み。
//         位置はスキャンから(y 2.629〜3.341m、下の辺 1.632m、表の面 x 0.012m)。厚さ 24mm は見込み(裏は横木の面に付けた)。
//         騒音計は 218x112x28mm、右上がりに 4 度・上が奥へ 12 度ほど傾いている(スキャンの黒い面の 4 隅から)。白い縁は細い(3mm、下だけ 8mm。写真から)。
//   スキャンのまま残したもの: 垂れているケーブル(黒 2 本・白 1 本)、色紙の留め具、騒音計の下の留め具。
import * as THREE from 'three';
export const LCD = { y0: 2.629, y1: 3.341, z0: 1.632, z1: 1.844, xf: 0.012, xb: -0.012, bez: [0.007, 0.007, 0.008, 0.008] };          // bez = 左・右・上・下
export const METER = { cy: 3.2015, cz: 1.9460, w: 0.218, h: 0.112, roll: 4.0, xf0: 0.003, xf1: -0.020, depth: 0.028, bez: [0.003, 0.003, 0.003, 0.008] };   // 中心・外形・右上がりの傾き(度)・表の面の x(下の辺 / 上の辺)。スキャンの黒い面の 4 隅から
export const WALL = { x: -0.080, rect: [2.960, 3.400, 1.850, 2.300] };                                    // 騒音計の裏の土壁(スキャンの壁の面 x -0.085 の少し手前)。y0, y1, z0, z1
const VSW = `
in vec3 position, normal, aDir; in float aKind;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = vec2(0.0); vKind = aKind; vFade = 11.0; vDir = aDir; gl_Position = projectionMatrix * viewMatrix * w; }`;
const VS = `
in vec3 position, normal; in vec2 uv; in float aKind;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vW, vN; out vec2 vUv; out float vKind;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vUv = uv; vKind = aKind; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `
precision highp float;
in vec3 vW, vN; in vec2 vUv; in float vKind;
uniform sampler2D uTex; uniform vec3 cameraPosition; uniform float uLight;
out vec4 o;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - vW); float nv = max(dot(N, V), 0.0), fr = pow(1.0 - nv, 5.0);
  vec3 sky = mix(vec3(0.40, 0.37, 0.32), vec3(0.95, 0.90, 0.80), 0.5 + 0.5 * reflect(-V, N).y);          // 映り込み: 下は部屋、上は天井
  vec3 col;
  if (vKind < 0.5) { col = texture(uTex, vUv).rgb * 1.12 + sky * (0.012 + 0.10 * fr); }                  // 液晶の画面: 自分で光る + 表面のうすい映り込み
  else if (vKind > 2.5) { vec3 t = texture(uTex, vUv).rgb; float red = clamp((t.r - max(t.g, t.b)) * 2.2, 0.0, 1.0); col = t * (0.75 + 0.75 * red) + sky * (0.015 + 0.12 * fr); }   // 騒音計の黒い面: 赤い 7 セグだけ強く光る
  else {
    vec3 base = vKind < 1.5 ? vec3(0.035, 0.036, 0.040) : vec3(0.80, 0.80, 0.78); float rough = vKind < 1.5 ? 0.35 : 0.55;   // 黒い枠 / 白い箱(樹脂)
    float L = uLight > 0.5 ? 0.62 + 0.30 * N.y + 0.10 * abs(N.x) : 1.0;                                   // three の座標: y が上
    col = base * L + sky * (0.02 + 0.5 * fr) * (1.0 - rough);
  }
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
export async function setupLcd(scene, U, version, renderer) {
  const B = await fetch(new URL(`../assets/lcd/lcd.json?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('lcd.json ' + r.status); return r.json(); });
  const tex = await new THREE.TextureLoader().loadAsync(new URL(`../assets/lcd/${B.texture}?v=${version}`, import.meta.url).href);
  tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
  const T = (x, y, z) => [x, z, -y]; const pos = [], nor = [], uv = [], kind = [];
  // a = 左上、b = 右上、c = 右下、d = 左下(部屋の中から見て。左の壁では +y が右)
  const quad = (a, b, c, d, k, t = [0, 0, 0, 0]) => { const [u0, v0, u1, v1] = t; const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]], l = Math.hypot(...n) || 1;
    for (const [p, q] of [[a, [u0, v0]], [b, [u1, v0]], [c, [u1, v1]], [a, [u0, v0]], [c, [u1, v1]], [d, [u0, v1]]]) { pos.push(...T(...p)); nor.push(...T(n[0] / l, n[1] / l, n[2] / l)); uv.push(...q); kind.push(k); } };
  // 箱: 表の面の 4 隅 f(y,z) と、奥へ depth。表・側面 4 つ・裏
  const box = (y0, y1, z0, z1, xf, depth, k) => { const f = (y, z) => [xf(z), y, z], bk = (y, z) => [xf(z) - depth, y, z];
    quad(f(y0, z1), f(y1, z1), f(y1, z0), f(y0, z0), k); quad(bk(y1, z1), bk(y0, z1), bk(y0, z0), bk(y1, z0), k);
    quad(bk(y0, z1), bk(y1, z1), f(y1, z1), f(y0, z1), k); quad(f(y0, z0), f(y1, z0), bk(y1, z0), bk(y0, z0), k);
    quad(bk(y0, z1), f(y0, z1), f(y0, z0), bk(y0, z0), k); quad(f(y1, z1), bk(y1, z1), bk(y1, z0), f(y1, z0), k); };
  { const { y0, y1, z0, z1, xf, xb, bez } = LCD, e = 0.0006;
    box(y0, y1, z0, z1, () => xf, xf - xb, 1);
    quad([xf + e, y0 + bez[0], z1 - bez[2]], [xf + e, y1 - bez[1], z1 - bez[2]], [xf + e, y1 - bez[1], z0 + bez[3]], [xf + e, y0 + bez[0], z0 + bez[3]], 0, B.screen_uv); }
  { const { cy, cz, w, h, roll, xf0, xf1, depth, bez } = METER, e = 0.0006, ca = Math.cos(roll * Math.PI / 180), sa = Math.sin(roll * Math.PI / 180);
    const f = (u, v, d = 0) => [xf0 + (xf1 - xf0) * (v / h + 0.5) - d, cy + u * ca - v * sa, cz + u * sa + v * ca];           // 箱の中の座標(u = 右、v = 上、d = 奥)→ 部屋の座標
    const U0 = -w / 2, U1 = w / 2, V0 = -h / 2, V1 = h / 2;
    quad(f(U0, V1), f(U1, V1), f(U1, V0), f(U0, V0), 2); quad(f(U1, V1, depth), f(U0, V1, depth), f(U0, V0, depth), f(U1, V0, depth), 2);
    quad(f(U0, V1, depth), f(U1, V1, depth), f(U1, V1), f(U0, V1), 2); quad(f(U0, V0), f(U1, V0), f(U1, V0, depth), f(U0, V0, depth), 2);
    quad(f(U0, V1, depth), f(U0, V1), f(U0, V0), f(U0, V0, depth), 2); quad(f(U1, V1), f(U1, V1, depth), f(U1, V0, depth), f(U1, V0), 2);
    quad(f(U0 + bez[0], V1 - bez[2], -e), f(U1 - bez[1], V1 - bez[2], -e), f(U1 - bez[1], V0 + bez[3], -e), f(U0 + bez[0], V0 + bez[3], -e), 3, B.face_uv); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: { uTex: { value: tex }, uLight: U.uLight } });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'lcd'; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  // 騒音計の裏の土壁: スキャンは騒音計の影と箱の白がにじんでいるので、平らな土壁の面で覆う(補修の土壁と同じ計算 = patch/gen/patch.frag の種類 0)
  const pf = await fetch(new URL(`../patch/gen/patch.frag?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('patch.frag ' + r.status); return r.text(); });
  const wp = [], wn = [], wk = [], wd = []; { const x = WALL.x, [ya, yb, za, zb] = WALL.rect; for (const q of [[x, ya, zb], [x, yb, zb], [x, yb, za], [x, ya, zb], [x, yb, za], [x, ya, za]]) { wp.push(...T(...q)); wn.push(...T(1, 0, 0)); wk.push(0); wd.push(...T(0, 1, 0)); } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(wn, 3)); wg.setAttribute('aKind', new THREE.Float32BufferAttribute(wk, 1)); wg.setAttribute('aDir', new THREE.Float32BufferAttribute(wd, 3));
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const wall = new THREE.Mesh(wg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VSW, fragmentShader: pf, side: THREE.DoubleSide, uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) } } }));
  wall.name = 'lcd_wall'; wall.frustumCulled = false; mesh.add(wall);
  return { mesh, info: { LCD, METER, WALL } };
}
