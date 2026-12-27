// ピンバッジ(v28): 写真 fit/src/pin_real_1..7.png から切り出した 9 個を、奥の壁の障子の紙の 4mm 手前に、平らな面として置く。
//   絵と四角は pins/make_pins.py が作る(assets/pins/)。部屋のメッシュ・テクスチャには手を入れない。灯りの計算は色紙と同じ(pbr/gen/shikishi.frag)。
import * as THREE from 'three';
const VS = `
in vec3 position, normal; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = uv; vKind = 7.0; vFade = 11.0; vDir = vec3(1.0, 0.0, 0.0);
  vec4 v = viewMatrix * w; v.xyz *= 1.0 - 0.006 / length(v.xyz);                      // 画面の上の位置は変えずに、奥行きだけ 6mm 手前にする(スキャンの紙の凸凹が絵の手前に出ないように。桟は紙より 1cm 以上手前なので隠さない)
  gl_Position = projectionMatrix * v;
}`;
export async function setupPins(scene, U, version, renderer) {
  const get = (f) => fetch(new URL(f + `?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
  const [frag, info] = await Promise.all([get('../pbr/gen/shikishi.frag').then((r) => r.text()), get('../assets/pins/pins.json').then((r) => r.json())]);
  const tex = await new THREE.TextureLoader().loadAsync(new URL(`../assets/pins/${info.atlas}?v=${version}`, import.meta.url).href);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.premultiplyAlpha = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
  const T = (x, y, z) => [x, z, -y]; const pos = [], nor = [], uv = [];                                // 部屋の座標(Z 上)→ three.js
  // 下敷きの紙(スキャンに写っているぼけたピンを隠す)を先に、ピンを後に描く
  for (const c of [...(info.under || []), ...info.pins]) { const [tl, tr, br, bl] = c.quad, [u0, v0, u1, v1] = c.uv;
    for (const [p, t] of [[tl, [u0, v0]], [bl, [u0, v1]], [br, [u1, v1]], [tl, [u0, v0]], [br, [u1, v1]], [tr, [u1, v0]]]) { pos.push(...T(...p)); nor.push(...T(...c.normal)); uv.push(...t); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: frag, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: tex } } });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'pins'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; scene.add(mesh);
  return { mesh, info };
}
