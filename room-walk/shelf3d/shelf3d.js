// 書棚の立体版(v85): spirula-studio が作った本棚の 3D モデル(背表紙を平らな板に直し、天板・ピカチュウ・アクリルスタンドを直したもの)を、棚の範囲だけ切り出して置く。PBR 表示のときだけ。
//   元は SfM の座標・約 150MB・210 万面。部屋の座標へ合わせ(shelf3d/align.json。部屋のスキャンとのずれは中央値 3〜4mm)、棚の範囲だけ 15 万面に減らして絵を縮めた(shelf3d/build_blender.py → pack_glb.py)。
//   起動時には読まない。入室できるようになってから読み、読めたら v34 の平らな書棚(shelf/shelf.js)と入れ替える。読めなければ v34 のまま。
//   部屋のスキャンの棚(箱の中 + 天板と上の物)を捨てるのは pbr/room.frag.glsl の uShelf / uShelf3。灯りの計算は v34 の書棚と同じ(pbr/gen/shikishi.frag、塗り分けは「その他」)。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export function setupShelf3d(scene, U, version, renderer, SHELF_VS, onReady) {   // SHELF_VS: v34 の書棚と同じ頂点シェーダ(shelf/shelf.js)
  const url = new URL(`../assets/shelf3d/shelf3d.glb?v=${version}`, import.meta.url).href;
  const st = { group: null, state: 'idle',
    request() { if (st.state !== 'idle') return; st.state = 'waiting'; const go = () => { if (window.__ready) setTimeout(run, 1200); else setTimeout(go, 300); }; go(); } };
  const run = () => { st.state = 'loading'; load().then((g) => { st.group = g; st.state = g ? 'ready' : 'missing'; if (g && onReady) onReady(); }).catch((e) => { st.state = 'error'; console.error('shelf3d', e); }); };
  async function load() {
    const head = await fetch(url, { method: 'HEAD' }); if (!head.ok) return null;
    const backs = await fetch(new URL(`../assets/shelf3d/backs.json?v=${version}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [frag, gltf] = await Promise.all([fetch(new URL(`../pbr/gen/shikishi.frag?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => r.text()), new GLTFLoader().loadAsync(url)]);
    const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true; const mats = new Map(), an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    gltf.scene.name = 'shelf3d'; gltf.scene.visible = false;
    gltf.scene.traverse((o) => { if (!o.isMesh) return; const m = o.material; o.frustumCulled = false;
      if (!m.map) { o.material = new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: Math.min(m.opacity, 0.35), side: THREE.DoubleSide, depthWrite: false }); o.renderOrder = 5; return; }   // 透明なアクリルの板
      if (!mats.has(m.map)) { const t = m.map; t.anisotropy = an; t.needsUpdate = true;
        mats.set(t, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHELF_VS, fragmentShader: frag, side: THREE.DoubleSide,
          uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: t } } })); }
      o.material = mats.get(m.map);
      if (m.transparent && !m.alphaTest) { const sm = o.material; sm.transparent = true; sm.depthWrite = false; o.renderOrder = 6; } });   // v94: アクリルスタンド(glb で BLEND)。絵のまわりの透明な板(絵の α 0.07)が、不透明に描かれて白く見えていた。シェーダーは α をそのまま出しているので、合成を有効にするだけ
    if (backs) {                                                                                 // v87: 箱の奥の裏当て。スキャンが届かなかった箱の奥の穴を、その箱の奥の色で埋める(v85 は竹の見本色 1 色で、うすい肌色に見えた)
      const B = backs.backs, px = new Uint8Array(B.length * 4), pos = [], nor = [], uv = []; B.forEach((b, i) => { px.set([...b.rgb, 255], i * 4); const u = (i + 0.5) / B.length;
        if (b.y0 !== undefined) { for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y], [b.x0, b.y0], [b.x1, b.y], [b.x0, b.y]]) { pos.push(x, b.z0, -y); nor.push(0, 1, 0); uv.push(u, 0.5); } return; }   // v90: y0 があれば水平のふた(高さ z0、奥行き y0〜y)。天板の奥と障子の間のすき間を上からふさぐ
        for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) { pos.push(x, z, -b.y); nor.push(0, 0, 1); uv.push(u, 0.5); } });
      const t = new THREE.DataTexture(px, B.length, 1); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHELF_VS, fragmentShader: frag, side: THREE.DoubleSide,
        uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: t } } })); m.name = 'shelf3d_backs'; m.frustumCulled = false; gltf.scene.add(m); }
    scene.add(gltf.scene);
    return gltf.scene;
  }
  return st;
}
