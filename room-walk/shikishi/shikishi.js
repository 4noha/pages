// 色紙(v26): 写真 fit/src/shikishi_real.png から切り出した 3 枚と、左端の 1 枚の写っている部分を、スキャンの色紙の 6mm 手前に平らな面として置く。
//   テクスチャと四角は shikishi/make_shikishi.py が作る(assets/shikishi/)。部屋のメッシュ・補修の面には手を入れない。灯りの計算は部屋と同じ(pbr/gen/shikishi.frag)。
import * as THREE from 'three';
const VS = `
in vec3 position, normal; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = uv; vKind = 7.0; vFade = 11.0; vDir = vec3(1.0, 0.0, 0.0);
  vec4 v = viewMatrix * w; v.xyz *= 1.0 - 0.012 / length(v.xyz);                      // 画面の上の位置は変えずに、奥行きだけ 12mm 手前にする(スキャンの色紙の凸凹が絵の手前に出ないように)
  gl_Position = projectionMatrix * v;
}`;
export async function setupShikishi(scene, U, version, renderer) {
  const get = (f) => fetch(new URL(f + `?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
  const [frag, info] = await Promise.all([get('../pbr/gen/shikishi.frag').then((r) => r.text()), get('../assets/shikishi/shikishi.json').then((r) => r.json())]);
  const tex = await new THREE.TextureLoader().loadAsync(new URL(`../assets/shikishi/${info.atlas}?v=${version}`, import.meta.url).href);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
  const T = (x, y, z) => [x, z, -y]; let pos = [], nor = [], uv = [];                                  // 部屋の座標(Z 上)→ three.js
  const add = (c, [u0, v0, u1, v1]) => { const [tl, tr, br, bl] = c.quad;
    for (const [p, t] of [[tl, [u0, v0]], [bl, [u0, v1]], [br, [u1, v1]], [tl, [u0, v0]], [br, [u1, v1]], [tr, [u1, v0]]]) { pos.push(...T(...p)); nor.push(...T(...c.normal)); uv.push(...t); } };
  const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pos = []; nor = []; uv = []; return g; };
  for (const c of info.cards) add(c, c.uv);
  const g = geo();
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: frag, side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: tex }, uShGold: { value: 1 } } });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'shikishi'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1; scene.add(mesh);
  // 左端の 1 枚: 写真に写っている右上だけ(切れ目は透明へぼかしてある)
  const group = new THREE.Group(); group.name = 'shikishi'; group.visible = false; mesh.name = 'shikishi_cards'; mesh.visible = true; scene.remove(mesh); group.add(mesh); scene.add(group);
  const lp = info.left_partial;
  if (lp && lp.placed) { const t2 = await new THREE.TextureLoader().loadAsync(new URL(`../assets/shikishi/${lp.file}?v=${version}`, import.meta.url).href);
    t2.flipY = false; t2.colorSpace = THREE.SRGBColorSpace; t2.wrapS = t2.wrapT = THREE.ClampToEdgeWrapping; t2.premultiplyAlpha = false; t2.anisotropy = tex.anisotropy; t2.needsUpdate = true;
    add(lp, [0, 0, 1, 1]); const m2 = mat.clone(); m2.uniforms = { ...mat.uniforms, uShTex: { value: t2 }, uShGold: { value: 0 } }; m2.transparent = true; m2.depthWrite = false;
    const part = new THREE.Mesh(geo(), m2); part.name = 'shikishi_left_partial'; part.frustumCulled = false; part.renderOrder = 2; group.add(part); }
  // v59(ユーザー指示「PBRじゃなくても見せて」): 写真・既製・実物合わせ表示でも同じ色紙を出す。灯りの計算は無し(絵の色のまま)。2 人の絵の金のつやは PBR と同じ式
  const bmat = (t, gold, alpha) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: alpha, depthWrite: !alpha, uniforms: { uT: { value: t }, uGold: { value: gold }, uLamp: U.uLamp },
    vertexShader: `varying vec3 vRoom; varying vec2 vUv2;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vRoom = vec3(w.x, -w.z, w.y); vUv2 = uv; vec4 v = viewMatrix * w; v.xyz *= 1.0 - 0.012 / length(v.xyz); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D uT; uniform float uGold; uniform vec3 uLamp; varying vec3 vRoom; varying vec2 vUv2;
      void main() { vec4 ph = texture2D(uT, vUv2); if (ph.a < 0.004) discard; vec3 col = ph.rgb;
        if (uGold > 0.5 && vUv2.x > 0.348 && vUv2.x < 0.652 && vUv2.y > 0.035 && vUv2.y < 0.965) {
          vec3 gp = ph.rgb; float gr = gp.g / max(gp.r, 0.02), gm = smoothstep(1.15, 1.35, gp.r / max(gp.b, 0.02)) * smoothstep(0.38, 0.48, gr) * (1.0 - smoothstep(0.95, 1.02, gr)) * smoothstep(0.10, 0.20, gp.r);
          if (gm > 0.001) { vec3 cam = vec3(cameraPosition.x, -cameraPosition.z, cameraPosition.y), gV = normalize(cam - vRoom), gN = normalize(cross(dFdx(vRoom), dFdy(vRoom))); if (dot(gN, gV) < 0.0) gN = -gN;
            float nv = clamp(dot(normalize(gN.xy), normalize(gV.xy)), 0.0, 1.0), gt = pow(clamp((nv + 0.05 * (gp.g - 0.30) - 0.90) / 0.097, 0.0, 1.0), 3.0);   // v61: 左右の向きだけで見る。真正面で元の塗りの色 = いちばん薄い(それより薄くはしない)。6 度で 1 割、12 度で 5 割、25 度で最大まで濃くなる
            col = mix(col, col * mix(vec3(0.36, 0.25, 0.10), vec3(1.0), gt), gm); } }
        gl_FragColor = vec4(col, ph.a);
        #include <colorspace_fragment>
      }` });
  const basic = new THREE.Group(); basic.name = 'shikishi_basic'; basic.visible = false; scene.add(basic);
  group.traverse((q) => { if (!q.isMesh) return; const lpq = q.name === 'shikishi_left_partial'; const m = new THREE.Mesh(q.geometry, bmat(q.material.uniforms.uShTex.value, lpq ? 0 : 1, lpq)); m.name = q.name + '_basic'; m.frustumCulled = false; m.renderOrder = q.renderOrder; basic.add(m); });
  return { mesh: group, info, mat, basic };
}
