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
      if (m.transparent && !m.alphaTest) { const sm = o.material; sm.transparent = true; sm.depthWrite = false; o.renderOrder = 6;
        // v103: 板の表と裏の両方に絵が貼ってあり、透けて 2 重に見えていた。部屋の側(手前)を向いた面だけ残す。裏から見ると、同じ 1 枚が裏返しに見える
        const g = o.geometry, P = g.attributes.position, I = g.index.array, keep = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); o.updateWorldMatrix(true, false);
        for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(P, I[i + 1]).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, I[i + 2]).applyMatrix4(o.matrixWorld);
          if (b.sub(a).cross(c.sub(a)).normalize().z > 0.3) keep.push(I[i], I[i + 1], I[i + 2]); }
        st.stand_faces = [I.length / 3, keep.length / 3]; if (keep.length) g.setIndex(keep); } });   // v94: アクリルスタンド(glb で BLEND)。絵のまわりの透明な板(絵の α 0.07)が、不透明に描かれて白く見えていた。シェーダーは α をそのまま出しているので、合成を有効にするだけ
    const rt = await fetch(new URL(`../assets/shelf3d/retex.json?v=${version}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    for (const e of (rt ? rt.retex : [])) {                                                      // v102: 部品の絵を別の画像に貼り替える(assets/shelf3d/retex.json)。glb の中の絵が部品の途中で切れている所の作り直し
      const o = gltf.scene.getObjectByName(e.node), tex = o && await new THREE.TextureLoader().loadAsync(new URL(`../assets/shelf3d/${e.image}?v=${version}`, import.meta.url).href).catch(() => null); if (!tex) continue;
      tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = an; tex.needsUpdate = true; const [u0, v0, u1, v1] = e.uv_rect, uvA = o.geometry.attributes.uv.clone();
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, (uvA.getX(i) - u0) / (u1 - u0), (uvA.getY(i) - v0) / (v1 - v0)); o.geometry = o.geometry.clone(); o.geometry.setAttribute('uv', uvA);
      o.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHELF_VS, fragmentShader: frag, side: THREE.DoubleSide,
        uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: tex } } }); }
    const sc = await fetch(new URL(`../assets/shelf3d/stepC.json?v=${version}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (sc) {                                                                                    // v98: 右端の低い段の天板を、写真 1 枚で丸ごと描き直す(assets/shelf3d/stepC.json)。写真のファイルを差し替えるだけで絵が変わる
      const tex = await new THREE.TextureLoader().loadAsync(new URL(`../assets/shelf3d/${sc.photo}?v=${version}`, import.meta.url).href).catch(() => null);
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = an; tex.needsUpdate = true;
        gltf.scene.traverse((o) => { if (sc.hide.includes(o.name)) o.visible = false; });
        const cl = sc.clear, scan = cl && gltf.scene.getObjectByName(cl.mesh);                     // スキャンの面のうち、この段の天板の上に浮いている切れ端(カードのへりなど)と天板そのものを外す。三角形の中心が範囲に入るものを索引から抜く
        if (scan && scan.geometry.index) { const P = scan.geometry.attributes.position, I = scan.geometry.index.array, keep = []; scan.updateWorldMatrix(true, false); const q = new THREE.Vector3(); let cut = 0;
          const [c0, c1, c2, c3] = sc.corners_room, zAt = (x, y) => { const s = (x - c0[0]) / (c1[0] - c0[0]), t = (c0[1] - y) / (c0[1] - c3[1]); return (1 - s) * (1 - t) * c0[2] + s * (1 - t) * c1[2] + s * t * c2[2] + (1 - s) * t * c3[2]; };
          for (let i = 0; i < I.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { q.fromBufferAttribute(P, I[i + k]).applyMatrix4(scan.matrixWorld); x += q.x / 3; y += -q.z / 3; z += q.y / 3; }
            const dz = z - zAt(x, y); if (x > cl.x0 && x < cl.x1 && y > cl.y0 && y < cl.y1 && dz > cl.below_m && dz < cl.above_m) { cut++; continue; } keep.push(I[i], I[i + 1], I[i + 2]); }
          scan.geometry.setIndex(keep); st.stepC_cut = cut; }
        // 単位の四角(s, t) → 写真の画素 への射影変換を、四隅 4 点から解く(8 元の連立方程式)
        const src = [[0, 0], [1, 0], [1, 1], [0, 1]], dst = sc.corners_px, A = [], bv = []; for (let i = 0; i < 4; i++) { const [x, y] = src[i], [X, Y] = dst[i]; A.push([x, y, 1, 0, 0, 0, -X * x, -X * y], [0, 0, 0, x, y, 1, -Y * x, -Y * y]); bv.push(X, Y); }
        for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [bv[c], bv[p]] = [bv[p], bv[c]];
          for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; bv[r] -= f * bv[c]; } }
        const h = bv.map((v, i) => v / A[i][i]), G = sc.grid || 24, [BL, BR, FR, FL] = sc.corners_room, pos = [], nor = [], uv = [], idx = [];
        for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const s = i / G, t = j / G, w = h[6] * s + h[7] * t + 1;
          const rp = [0, 1, 2].map((k) => (1 - s) * (1 - t) * BL[k] + s * (1 - t) * BR[k] + s * t * FR[k] + (1 - s) * t * FL[k]);
          pos.push(rp[0], rp[2] + (sc.lift_m || 0), -rp[1]); nor.push(0, 1, 0); uv.push((h[0] * s + h[1] * t + h[2]) / w / sc.photo_px[0], (h[3] * s + h[4] * t + h[5]) / w / sc.photo_px[1]); }
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b2 = a + 1, c2 = a + G + 1, d2 = c2 + 1; idx.push(a, c2, b2, b2, c2, d2); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
        const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHELF_VS, fragmentShader: frag, side: THREE.DoubleSide,
          uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: tex } } }));
        m.name = 'shelf3d_stepC'; m.frustumCulled = false; gltf.scene.add(m); } }
    {                                                                                            // v101: ぬいぐるみの下のフレークシールの上にかぶさっている、スキャンの切れ端(ぬいぐるみの下から天板へ垂れた膜)を外す。シール(名前に sticker が付く板)の真上 CLEAN_UP m まで
      const scan = gltf.scene.getObjectByName('mesh_tex'), boxes = [], bb = new THREE.Box3(), PAD = 0.002, CLEAN_UP = (backs && backs.sticker_clear_up_m) || 0.008;
      gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isMesh && /sticker/.test(o.name)) { bb.setFromObject(o); boxes.push([bb.min.x - PAD, bb.max.x + PAD, -bb.max.z - PAD, -bb.min.z + PAD, bb.min.y - 0.002, bb.max.y + CLEAN_UP]); } });
      if (scan && scan.geometry.index && boxes.length) { const P = scan.geometry.attributes.position, I = scan.geometry.index.array, keep = [], q = new THREE.Vector3(); let cut = 0;
        for (let i = 0; i < I.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { q.fromBufferAttribute(P, I[i + k]).applyMatrix4(scan.matrixWorld); x += q.x / 3; y += -q.z / 3; z += q.y / 3; }
          if (boxes.some((b) => x > b[0] && x < b[1] && y > b[2] && y < b[3] && z > b[4] && z < b[5])) { cut++; continue; } keep.push(I[i], I[i + 1], I[i + 2]); }
        scan.geometry.setIndex(keep); st.sticker_cut = cut; st.sticker_boxes = boxes; } }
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
