// ガラス戸のガラス(v32)。実物(fit/src/glass_door_real_1.jpg)に合わせる:
//   上の格子のマスは全面すりガラス。中段の大きいガラスは上が透明、下がすりガラスで、境目はぼけている。
//   写真の実測: ガラスの上端から 24% まで透明、41% ですりガラスになり切る(中心 33% = 上 1 : 下 2)。境目は粒状。
// PBR 表示のときだけ、元のガラスの面(glass。全面が 23% の薄い灰色)をこの面に替える。形は元のガラスの面をそのまま使う
import * as THREE from 'three';
const VS = /* glsl */`
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
in vec3 position; out vec3 vRoom;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vRoom = vec3(w.x, -w.z, w.y); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = /* glsl */`
precision highp float;
in vec3 vRoom; out vec4 fragColor;
uniform vec3 cameraPosition; uniform highp sampler2D uBack; uniform float uTrans;
// ガラスの奥の箱(glass_backdrop)の絵を、視線が当たる所で読む。箱の面ごとの UV は glb の値(床・奥の壁・天井・左右の壁が 1 枚の絵に並んでいる)
vec3 behind(vec3 o, vec3 d, float lod) {
  const vec3 lo = vec3(-1.4021, -0.1625, 0.0), hi = vec3(-0.1019, 3.85, 2.105);
  vec3 t3 = (mix(hi, lo, step(d, vec3(0.0))) - o) / (abs(d) + 1e-6) * sign(d); float tt = min(t3.x, min(t3.y, t3.z)); vec3 h = clamp(o + d * tt, lo, hi);
  float uy = (h.y - lo.y) / (hi.y - lo.y), ux = (hi.x - h.x) / (hi.x - lo.x), uz = (hi.z - h.z) / (hi.z - lo.z); vec2 uv;
  if (tt == t3.x) uv = vec2(mix(0.004, 0.996, uy), mix(0.3168, 0.6207, uz));                       // 奥の壁
  else if (tt == t3.z) uv = d.z < 0.0 ? vec2(mix(0.004, 0.996, uy), mix(0.004, 0.3083, ux)) : vec2(mix(0.004, 0.996, uy), mix(0.6292, 0.777, ux));   // 床 / 天井
  else uv = vec2(d.y < 0.0 ? mix(0.004, 0.2458, ux) : mix(0.2543, 0.4959, ux), mix(0.7854, 0.9958, uz));   // 左右の壁
  return textureLod(uBack, uv, lod).rgb;
}
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
vec3 to_srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
void main() {
  // 戸は 4 枚。大きいガラスの下端(下の框の上)と上端(中の框の下)は戸ごとに少し違う(door_wood の部材の位置から)
  float y = vRoom.y, z = vRoom.z; vec2 pane = y > 2.69 ? vec2(0.393, 0.895) : y > 1.815 ? vec2(0.375, 0.880) : y > 0.96 ? vec2(0.353, 0.860) : vec2(0.340, 0.845);
  float t = (pane.y - z) / (pane.y - pane.x);                                  // 大きいガラスの上端から下へ 0→1。上の格子では負
  float px = max(length(fwidth(vRoom.yz)), 1e-5);
  float grain = mix(0.5, h21(floor(vRoom.yz / 0.0007)), 1.0 - smoothstep(0.0004, 0.0016, px));   // 0.7mm の粒(遠くでは平均に溶かす)
  float f = t < 0.0 ? 1.0 : smoothstep(0.24, 0.41, t + 0.07 * (grain - 0.5) + 0.012 * (vn(vRoom.yz * 60.0) - 0.5));   // 写真の実測: 24% まで透明、41% ですりガラス
  // すりガラスの色: 写真では灰色で、上の格子はわずかに青く、大きいガラスは下へ向かって 2 割ほど暗い。むらと粒をわずかに
  vec3 frost = mix(vec3(0.185, 0.200, 0.205), vec3(0.205, 0.195, 0.165), step(0.0, t)) * (t > 0.0 ? 1.0 - 0.20 * smoothstep(0.4, 1.0, t) : 1.0);
  frost *= 1.0 + 0.07 * (vn(vRoom.yz * vec2(5.0, 7.0)) - 0.5) + 0.05 * (vn(vRoom.yz * 31.0) - 0.5) + 0.03 * (grain - 0.5);
  // すりガラス越しの奥: 視線の先の絵を、大きくぼかして(細部の段を落とし、向きを少しずつ変えた 5 本の平均)重ねる。すりガラスは光を散らすので、奥の物は形が分からない程度の色のにじみになる
  vec3 cam = vec3(cameraPosition.x, -cameraPosition.z, cameraPosition.y), d = normalize(vRoom - cam); if (d.x > -1e-4) d.x = -1e-4;
  vec3 bh = behind(vRoom, d, 5.0) * 0.4;
  bh += 0.15 * (behind(vRoom, normalize(d + vec3(0.0, 0.10, 0.0)), 5.5) + behind(vRoom, normalize(d - vec3(0.0, 0.10, 0.0)), 5.5) + behind(vRoom, normalize(d + vec3(0.0, 0.0, 0.10)), 5.5) + behind(vRoom, normalize(d - vec3(0.0, 0.0, 0.10)), 5.5));
  frost = mix(frost, frost * 0.55 + bh * 1.25, uTrans);
  vec3 clear = vec3(0.046);                                                    // 透明な所は元のガラスと同じ(薄い灰色を 23%)
  fragColor = vec4(to_srgb(mix(clear, frost, f)), mix(0.23, 0.965, f));
}`;
export function setupGlass(scene) {
  let src = null; scene.traverse((o) => { if (o.isMesh && (o.name || o.parent?.name) === 'glass') src = o; });
  if (!src) return null;
  let back = null; scene.traverse((o) => { if (o.isMesh && (o.name || o.parent?.name) === 'glass_backdrop') back = o; });
  if (back && back.material.map) { const m = back.material.map; if (!m.generateMipmaps || m.minFilter !== THREE.LinearMipmapLinearFilter) { m.generateMipmaps = true; m.minFilter = THREE.LinearMipmapLinearFilter; m.needsUpdate = true; } }
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uBack: { value: back ? back.material.map : null }, uTrans: { value: back && back.material.map ? 1 : 0 } } });
  const mesh = new THREE.Mesh(src.geometry, mat); mesh.name = 'glass_frost'; mesh.renderOrder = src.renderOrder; mesh.frustumCulled = false; mesh.visible = false; mesh.position.copy(src.position); mesh.quaternion.copy(src.quaternion); mesh.scale.copy(src.scale); src.parent.add(mesh);
  return { mesh, src, mat };
}
