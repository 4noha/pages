// こたつの中に隠れているはつり(v77): 部屋とは別データ(assets/hatsuri/hatsuri_kotatsu.glb)を、部屋の座標のまま置くだけ。部屋のメッシュには手を入れない。
//   元は ~/works/4noha-studio-family/hatsuri_kotatsu/hatsuri_kotatsu_character.blend(動画生成のセッションが作ったポーズ。読むだけ)。ポーズと表情を頂点へ焼いて、骨なしの glb にした(hatsuri/export_blender.py)。
//   glb は git に入れない(帽子が購入素材で再配布不可。.gitignore)。ファイルが無ければ何も出さない。公開版には入れない。
//   材質は絵の色そのまま(灯りの計算なし)。こたつの中は暗く、部屋の灯りの計算(PBR)は部屋のメッシュ専用なので。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const SHIFT = [0.30, 0, 0];   // v78: 元の位置からのずらし(部屋の座標 m)。初期視点(障子側から手前を見る)で左へ 30cm = +X(ユーザー指定)。体は X 1.12〜2.42 になり、足が小さい机の側へ 15cm ほど出る
// v81: 起動時には読まない(読み込みが重くなった。glb 9.7MB・2048px の絵 11 枚を部屋と同時に読んでいた)。
//   目の高さが NEAR.z より低く、こたつのまわり(NEAR の範囲)に入ったときに初めて読む。絵は 1024px に縮めた版(hatsuri/shrink_glb.py、約 3.9MB)。
const NEAR = { x0: 0.2, x1: 3.2, y0: 0.7, y1: 2.9, z: 0.80 };
export function setupHatsuri(scene, version) {
  const url = new URL(`../assets/hatsuri/hatsuri_kotatsu.glb?v=${version}`, import.meta.url).href;
  const st = { mesh: null, state: 'idle', update(pos, eye) {
    if (st.state !== 'idle' || eye > NEAR.z || pos.x < NEAR.x0 || pos.x > NEAR.x1 || pos.y < NEAR.y0 || pos.y > NEAR.y1) return;
    st.state = 'loading'; load(scene, url).then((m) => { st.mesh = m; st.state = m ? 'ready' : 'missing'; }).catch((e) => { st.state = 'error'; console.error('hatsuri', e); }); } };
  return st;
}
async function load(scene, url) {
  const head = await fetch(url, { method: 'HEAD' }); if (!head.ok) return null;
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.name = 'hatsuri_kotatsu';
  gltf.scene.position.set(SHIFT[0], SHIFT[2], -SHIFT[1]);
  gltf.scene.traverse((o) => { if (!o.isMesh) return; const m = o.material, cut = m.alphaTest > 0 || m.transparent;
    o.material = new THREE.MeshBasicMaterial({ map: m.map || null, color: m.map ? 0xffffff : m.color, side: THREE.DoubleSide, alphaTest: cut ? 0.5 : 0, transparent: false });
    if (o.material.map) o.material.map.anisotropy = 4; o.frustumCulled = false; });
  scene.add(gltf.scene);
  return gltf.scene;
}
