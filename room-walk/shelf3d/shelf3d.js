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
    const texCache = new Map(), loadTex = (name) => { if (!texCache.has(name)) texCache.set(name, new THREE.TextureLoader().loadAsync(new URL(`../assets/shelf3d/${name}?v=${version}`, import.meta.url).href).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = an; t.needsUpdate = true; return t; }).catch(() => null)); return texCache.get(name); };   // 同じ絵を何度も読まない(v108)
    const shMat = (tex) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHELF_VS, fragmentShader: frag, side: THREE.DoubleSide,
      uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) }, uShTex: { value: tex } } });
    const tp = await fetch(new URL(`../assets/shelf3d/top_plate.json?v=${version}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (tp) {                                                                                    // v108: いちばん上の天板を、1 枚の木目の絵で描き直す(assets/shelf3d/top_plate.json、shelf3d/make_top_plate.py)。元の写真の板は、ぬいぐるみに隠れていた所が透明で、単色の埋め板とスキャンの切れ端がシールのまわりに見えていた
      const tex = await loadTex(tp.image);
      if (tex) { gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (tp.hide.includes(o.name)) o.visible = false; if (tp.lift && tp.lift[o.name]) o.position.y += tp.lift[o.name]; });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tp.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tp.uv, 2)); g.setIndex(tp.idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, shMat(tex)); m.name = 'shelf3d_top_plate'; m.frustumCulled = false; gltf.scene.add(m);
        const cl = tp.cut, scan = cl && gltf.scene.getObjectByName(cl.mesh);                       // スキャンの天板の皮(板の面のすぐ上下で上を向いた面と、板に張り付いた薄い面)を外す。上に載っている物(ぬいぐるみ・箱・石・カメラ)は残る
        if (scan && scan.geometry.index) { const P = scan.geometry.attributes.position, I = scan.geometry.index.array, keep = [], q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(); let cut = 0;
          for (let i = 0; i < I.length; i += 3) { let x = 0, y = 0, z = 0, lo = 1e9, hi = -1e9; for (let k = 0; k < 3; k++) { q[k].fromBufferAttribute(P, I[i + k]).applyMatrix4(scan.matrixWorld); const d = q[k].y - (cl.plane[0] * q[k].x + cl.plane[1] * -q[k].z + cl.plane[2]); lo = Math.min(lo, d); hi = Math.max(hi, d); x += q[k].x / 3; y += -q[k].z / 3; z += q[k].y / 3; }
            if (x > cl.x0 && x < cl.x1 && y > cl.y0 && y < cl.y1 && lo > cl.below_m) { const up = e1.subVectors(q[1], q[0]).cross(e2.subVectors(q[2], q[0])).normalize().y;   // 上を向いた面だけ(物の底は外さない)
              if ((hi < cl.above_m && up > cl.up_min) || (hi < cl.flat_above_m && lo > cl.flat_below_m)) { cut++; continue; } }
            keep.push(I[i], I[i + 1], I[i + 2]); }
          scan.geometry.setIndex(keep); st.top_cut = cut; } } }
    const rt = await fetch(new URL(`../assets/shelf3d/retex.json?v=${version}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    for (const e of (rt ? rt.retex : [])) {                                                      // v102: 部品の絵を別の画像に貼り替える(assets/shelf3d/retex.json)。glb の中の絵が部品の途中で切れている所の作り直し
      const o = gltf.scene.getObjectByName(e.node), tex = o && await loadTex(e.image); if (!tex) continue;
      const [u0, v0, u1, v1] = e.uv_rect, uvA = o.geometry.attributes.uv.clone();
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, (uvA.getX(i) - u0) / (u1 - u0), (uvA.getY(i) - v0) / (v1 - v0)); o.geometry = o.geometry.clone(); o.geometry.setAttribute('uv', uvA);
      if (e.quad) {                                                                              // v109: 板の形(古い輪郭の多角形)が絵より小さく、シールのふちを切り落としていた。絵の全体が入る四角の板に替える(輪郭は絵の透明で出る)。位置 = a + b u + c v を、元の頂点から最小二乗で求める
        const Pp = o.geometry.attributes.position, n = uvA.count, M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (let i = 0; i < n; i++) { const b = [1, uvA.getX(i), uvA.getY(i)], pp = [Pp.getX(i), Pp.getY(i), Pp.getZ(i)]; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) M[r][c] += b[r] * b[c]; for (let k = 0; k < 3; k++) R[r][k] += b[r] * pp[k]; } }
        const m3 = new THREE.Matrix3().set(...M[0], ...M[1], ...M[2]).invert().elements, co = [0, 1, 2].map((r) => [0, 1, 2].map((k) => m3[r] * R[0][k] + m3[r + 3] * R[1][k] + m3[r + 6] * R[2][k]));   // elements は列優先。対称行列なので行と列は同じ
        const at = (u, v) => [0, 1, 2].map((k) => co[0][k] + co[1][k] * u + co[2][k] * v), g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([...at(0, 0), ...at(1, 0), ...at(1, 1), ...at(0, 1)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); o.geometry = g; }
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
    const sj = await fetch(new URL(`../assets/shelf3d/shoji_p3.json?v=${version}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (sj) {                                                                                    // v117: 右から 2 枚目の障子の内側を、平らな紙と角のある桟の形に作り直す(shelf3d/make_shoji_panel.py)。絵と塗り分けは部屋のスキャンを正面向きに描き直したもので、材質は部屋と同じシェーダ(色の出方を部屋の障子と揃える)。部屋のスキャンの同じ所は pbr/room.frag.glsl の uShoji3 で捨てる
      let room = null; scene.traverse((o) => { if (o.isMesh && o.name === 'room' && o.material && o.material.uniforms && o.material.uniforms.uMask) room = o; });
      const ld = (n, srgb) => new THREE.TextureLoader().loadAsync(new URL(`../assets/shelf3d/${n}?v=${version}`, import.meta.url).href).then((t) => { t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 16; t.needsUpdate = true; return t; }).catch(() => null);
      const [tc, tm] = room ? await Promise.all([ld(sj.image, true), ld(sj.mask, false)]) : [null, null];
      if (room && tc && tm) { gltf.scene.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(gltf.scene.matrixWorld).invert(), P = [];
        for (let i = 0; i < sj.pos.length; i += 3) { const v = new THREE.Vector3(sj.pos[i], sj.pos[i + 2], -sj.pos[i + 1]).applyMatrix4(inv); P.push(v.x, v.y, v.z); }   // 部屋の座標 (x, y, z) → three.js (x, z, -y) → 立体版のグループの中の座標
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(sj.uv, 2)); g.setIndex(sj.idx); g.computeVertexNormals();
        const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; const rm = room.material;
        const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: rm.vertexShader, fragmentShader: rm.fragmentShader, side: THREE.DoubleSide,
          uniforms: { ...rm.uniforms, uMap: { value: tc }, uMask: { value: tm }, uMask2: { value: black }, uUv: { value: new THREE.Matrix3() }, uShoji3: { value: 0 } } });
        const m = new THREE.Mesh(g, mat); m.name = 'shelf3d_shoji_p3'; m.frustumCulled = false; gltf.scene.add(m); U.uShoji3.value = 1; st.shoji_p3 = true; } }
    const scp = await fetch(new URL(`../assets/shelf3d/stepC_plate.json?v=${version}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (scp) {                                                                                   // v114: 右端の低い段の天板(奥は障子まで)・右の側面・手前の小口を 1 つの形で描き直す(assets/shelf3d/stepC_plate.json、shelf3d/make_stepC_plate.py)。板の奥に単色の面とスキャンの切れ端が段々に重なり、右の側面は縁が破れていた
      const tex = await loadTex(scp.image);
      if (tex) { gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (scp.hide_meshes.includes(o.name)) o.visible = false; });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(scp.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(scp.uv, 2)); g.setIndex(scp.idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, shMat(tex)); m.name = 'shelf3d_stepC_plate'; m.frustumCulled = false; gltf.scene.add(m);
        const scan = gltf.scene.getObjectByName(scp.cut_mesh);                                     // スキャンから、この箱の天板の上・奥・右の側面の面を外す(部屋の座標の箱。三角形の中心で判定。nx_min があれば +x(箱の外)を向いた面だけ。箱の内側を向いた柱の面は残す)
        if (scan && scan.geometry.index) { const P = scan.geometry.attributes.position, I = scan.geometry.index.array, keep = [], q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(); let cut = 0;
          for (let i = 0; i < I.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { q[k].fromBufferAttribute(P, I[i + k]).applyMatrix4(scan.matrixWorld); x += q[k].x / 3; y += -q[k].z / 3; z += q[k].y / 3; }
            let nx = null, hit = false; for (const c of scp.cuts) { if (!(x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 && z > c.z0 && z < c.z1)) continue;
              if (c.nx_min != null) { if (nx === null) nx = e1.subVectors(q[1], q[0]).cross(e2.subVectors(q[2], q[0])).normalize().x; if (nx < c.nx_min) continue; } hit = true; break; }
            if (hit) { cut++; continue; } keep.push(I[i], I[i + 1], I[i + 2]); }
          scan.geometry.setIndex(keep); st.stepC_plate_cut = cut; } } }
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
