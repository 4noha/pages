// PBR 版(手元の試作): デライト + 接写基準の色 + マスク画像での塗り分け + 灯りの計算。作り方は pbr/make_maps.py と pbr/build_pbr.py。
import * as THREE from 'three';
import { setupPatch, GLOWS } from '../patch/patch.js?v=118';
import { setupShikishi } from '../shikishi/shikishi.js?v=118';
import { setupPins } from '../pins/pins.js?v=118';
import { setupBoard } from '../board/board.js?v=118';
import { setupDoorLow, postLook } from '../door/door.js?v=118';
import { setupGlass } from '../glass/glass.js?v=118';
import { setupKamoi } from '../kamoi/kamoi.js?v=118';
import { setupShelf, SHELF_VS } from '../shelf/shelf.js?v=118';
import { setupShelf3d } from '../shelf3d/shelf3d.js?v=118';
import { setupLcd } from '../lcd/lcd.js?v=118';
import { setupLwall } from '../lwall/lwall.js?v=118';
const V = '38';
const text = (p) => fetch(new URL(`${p}?v=${V}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.text(); });
const VS_ROOM = /* glsl */`
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform mat3 uUv; uniform float uLwall;
in vec3 position, normal; in vec2 uv;
out vec3 vRoom, vN; out vec2 vUv;
const float LWD[12] = float[12](0.0063, 0.0099, 0.0102, 0.0101, 0.0104, 0.0126, 0.0156, 0.0202, 0.0217, 0.0181, 0.0123, 0.0006);
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0); vec3 nw = normalize(mat3(modelMatrix) * normal);
  // v38: 左の壁の土壁(手前の隅〜間の柱、横木より上)。スキャンは y 0.9〜1.6m で 2〜3cm 部屋の側へふくらんでいるので、きれいな部分(x -0.073)の面へ押し戻す
  if (uLwall > 0.5 && nw.x > 0.80 && w.x > -0.090 && w.x < -0.025 && -w.z > 0.050 && -w.z < 1.450 && w.y > 1.880 - 0.017 * w.z && w.y < 2.640) w.x = min(w.x, mix(w.x, -0.0725, mix(1.0 - smoothstep(1.000, 1.180, -w.z), 1.0 - smoothstep(1.200, 1.450, -w.z), smoothstep(2.080, 2.200, w.y))));   // 色紙のある高さ(2.08m より下)は 1.0〜1.18m、その上は 1.2〜1.45m でスキャンの面へなだらかに戻す(その先は色紙と間の柱)
  // v41: 左の壁の奥の間(間の柱〜障子)。スキャンの壁は平らな面(x = -0.072。14:27 の指示で全長 45mm)より 6〜22mm 奥へ歪んでいるので、壁と小物をまとめて手前へ戻す(小物が新しい砂壁の面に埋まらないように)
  if (uLwall > 0.5 && w.x < 0.10 && w.x > -0.13 && -w.z > 1.900 && -w.z < 3.560 && w.y < 2.640) {
    float t = clamp((-w.z - 1.975) / 0.15, 0.0, 10.999); int i = int(t);
    w.x += mix(LWD[i], LWD[i + 1], fract(t)) * smoothstep(1.835, 1.851, w.y + 0.017 * w.z) * (1.0 - smoothstep(2.600, 2.640, w.y)); }
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(nw.x, -nw.z, nw.y); vUv = (uUv * vec3(uv, 1.0)).xy;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export async function setupPbr(ms, renderer) {
  const [roomFrag, woodFrag, deskFrag, maps] = await Promise.all([text('./gen/room.frag'), text('./gen/wood.frag'), text('./gen/desk.frag'), text('../assets/pbr/maps.json').then(JSON.parse)]);
  const mask = await new THREE.TextureLoader().loadAsync(new URL(`../assets/pbr/mask_4k.png?v=${V}`, import.meta.url).href);
  mask.flipY = false; mask.colorSpace = THREE.NoColorSpace; mask.generateMipmaps = true; mask.minFilter = THREE.LinearMipmapLinearFilter; mask.anisotropy = renderer.capabilities.getMaxAnisotropy(); mask.needsUpdate = true;
  const mask2 = await new THREE.TextureLoader().loadAsync(new URL(`../assets/pbr/mask2_4k.png?v=${V}`, import.meta.url).href);   // 濃い色の横木(形で決めた分。v27)
  mask2.flipY = false; mask2.colorSpace = THREE.NoColorSpace; mask2.generateMipmaps = true; mask2.minFilter = THREE.LinearMipmapLinearFilter; mask2.anisotropy = mask.anisotropy; mask2.needsUpdate = true;
  // 机の天板(手元の試作): 渡された木目 assets/desk/desk_top.jpg と、天板が見えている所の塗り分け。作り方は desk/make_desk.py。読めなければ貼らない
  let desk = null; try {
    const info = await text('../assets/desk/desk.json').then(JSON.parse), L = new THREE.TextureLoader(), href = (f) => new URL(`../assets/desk/${f}?v=${V}`, import.meta.url).href;
    const [tex, keep] = await Promise.all([L.loadAsync(href('desk_top.jpg')), L.loadAsync(href('desk_keep.png'))]);
    tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
    keep.flipY = false; keep.colorSpace = THREE.NoColorSpace; keep.wrapS = keep.wrapT = THREE.ClampToEdgeWrapping; keep.generateMipmaps = false; keep.minFilter = THREE.LinearFilter; keep.needsUpdate = true;
    desk = { info, tex, keep };
  } catch (e) { console.error('desk', e); }
  // 木部の細部(v25): 接写から作った、並べられる細部の画像 2 枚(pbr/make_wood_tile.py)。読めなければ掛けない
  let woodTex = null; try { const L = new THREE.TextureLoader(), href = (f) => new URL(`../assets/pbr/${f}?v=${V}`, import.meta.url).href;
    woodTex = await Promise.all([L.loadAsync(href('wood_detail.png')), L.loadAsync(href('wood_nrm.png'))]);
    for (const t of woodTex) { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.needsUpdate = true; }
  } catch (e) { console.error('wood detail', e); }
  const { room, map, woodGeometry, woodMesh, VS_PIECE } = ms.parts;
  const lampHome = new THREE.Vector3(...maps.lamp_guess);
  // 灯り: 環境光 0.62 + 天井灯。灯りから 1.75m の壁を正面から照らしたとき合計が 1 になる強さ(見込み。元の映像は自動露出なので物理的な強さは分からない)
  const U = { uLamp: { value: lampHome.clone() }, uCam: { value: new THREE.Vector3() }, uLP: { value: new THREE.Vector4(1.8, 0.62, 0.25, 1.2) },
    uMask2: { value: mask2 }, uDelight: { value: 1 }, uLight: { value: 1 }, uRecolor: { value: 1 }, uDebug: { value: 0 }, uPatch: { value: 0 }, uBoard: { value: 0 }, uKamoi: { value: 0 }, uLcd: { value: 0 }, uDoorLow: { value: 0 }, uShN: { value: 0 }, uShoji3: { value: 0 }, uShO: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uShU: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) }, uShV: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 1, 0)) }, uLwall: { value: 0 }, uShelf: { value: 0 }, uShelf3: { value: 0 }, uSite: { value: 1 }, uDesk: { value: 0 }, uWood: { value: woodTex ? 1 : 0 }, uWoodD: { value: woodTex ? woodTex[0] : mask }, uWoodN: { value: woodTex ? woodTex[1] : mask }, uGlow: { value: GLOWS.map((g) => new THREE.Vector3(...g)) } };
  const UD = { uDeskTex: { value: desk ? desk.tex : mask }, uDeskKeep: { value: desk ? desk.keep : mask }, uDeskRect: { value: new THREE.Vector4(...(desk ? desk.info.rect : [0, 0, 1, 1])) }, uDeskPlane: { value: new THREE.Vector3(...(desk ? desk.info.plane : [0, 0, 0])) },
    uDeskUv: { value: desk ? new THREE.Vector3(desk.info.flip[0], desk.info.flip[1], desk.info.aspect_tex / desk.info.aspect_rect) : new THREE.Vector3(0, 0, 1) } };
  const roomMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_ROOM, fragmentShader: roomFrag, side: THREE.DoubleSide,
    uniforms: { ...U, ...UD, uMap: { value: map }, uMask: { value: mask }, uUv: { value: map.matrix } } });
  let deskMesh = null;
  if (desk) {   // 天板に張る 1 枚の面(測った平面の 1mm 上。部屋の座標 → three.js は (x, z, -y))。部屋のメッシュと同じ親に置く
    const [x0, y0, w, h] = desk.info.rect, [c0, cx, cy] = desk.info.plane, zt = (x, y) => c0 + cx * x + cy * y + 0.001, g = new THREE.BufferGeometry();
    const P = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]].map(([x, y]) => [x, zt(x, y), -y]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const deskMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_ROOM, fragmentShader: deskFrag, side: THREE.DoubleSide, transparent: true, depthWrite: true,
      uniforms: { ...U, ...UD, uMap: { value: mask }, uMask: { value: mask }, uUv: { value: new THREE.Matrix3() } } });
    deskMesh = new THREE.Mesh(g, deskMat); deskMesh.name = 'desk_top_wood'; deskMesh.frustumCulled = false; deskMesh.visible = false; deskMesh.renderOrder = 2;
  }
  const woodMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_PIECE, fragmentShader: woodFrag, side: THREE.DoubleSide,
    uniforms: { uLamp: U.uLamp, uLP: U.uLP, uLight: U.uLight, uSite: U.uSite, uPatch: U.uPatch, uGlow: U.uGlow, uWood: U.uWood, uDoor: { value: 1 }, uWoodD: U.uWoodD, uWoodN: U.uWoodN, uFall: { value: new THREE.Vector2(0, 0) } } });
  const wood = new THREE.Mesh(woodGeometry, woodMat); wood.name = 'door_wood_pbr'; wood.frustumCulled = false; wood.visible = false; woodMesh.parent.add(wood);
  if (deskMesh) (room.parent.parent || room.parent).add(deskMesh);   // 補修の面と同じ親(世界の座標)
  // 補修(ライトの角の作り直し)。失敗しても PBR 版は動かす
  let patch = null; try { patch = await setupPatch(room.parent.parent || room.parent, U, V); } catch (e) { console.error('patch', e); }
  // 色紙(v26)。失敗しても PBR 版は動かす
  let shiki = null; try { shiki = await setupShikishi(room.parent.parent || room.parent, U, V, renderer); } catch (e) { console.error('shikishi', e); }
  let pins = null; try { pins = await setupPins(room.parent.parent || room.parent, U, V, renderer); } catch (e) { console.error('pins', e); }
  let board = null; try { board = await setupBoard(room.parent.parent || room.parent, U, V, renderer); } catch (e) { console.error('board', e); }
  let kamoi = null; try { kamoi = await setupKamoi(room.parent.parent || room.parent, U, V); } catch (e) { console.error('kamoi', e); }
  let shelf = null; try { shelf = await setupShelf(room.parent.parent || room.parent, U, V, renderer); } catch (e) { console.error('shelf', e); }
  let syncShelf3d = () => {}; const shelf3d = shelf ? setupShelf3d(room.parent.parent || room.parent, U, V, renderer, SHELF_VS, () => syncShelf3d()) : null;   // v85: 書棚の立体版。入室できるようになってから読む
  let lcd = null; try { lcd = await setupLcd(room.parent.parent || room.parent, U, V, renderer); } catch (e) { console.error('lcd', e); }
  let lwall = null; try { lwall = await setupLwall(room.parent.parent || room.parent, U, V); } catch (e) { console.error('lwall', e); }
  let glass = null; try { { let r = room; while (r.parent) r = r.parent; glass = setupGlass(r); } } catch (e) { console.error('glass', e); }
  let doorLow = null; try { doorLow = setupDoorLow(woodMesh.parent, ms.parts.pieceMesh, woodMat, glass && glass.mat); } catch (e) { console.error('doorlow', e); }
  const st = { on: false, delight: true, light: true, recolor: true, torch: false, debug: false, patch: !!patch, desk: !!desk, wood: !!woodTex, shikishi: !!shiki, gold: true, pins: !!pins, board: !!board, door: true, glass: !!glass, kamoi: !!kamoi, shelf: !!shelf, shelf3d: !!shelf, site: !!patch, lcd: !!lcd, lwall: !!lwall, doorlow: !!doorLow };
  // v43: 色紙・ピン・液晶(別メッシュ)も、スキャンの小物と同じだけ手前へ戻す(VS_ROOM の LWD と同じ表)。「左の壁の木」を切ると元の位置
  const LWD = [0.0063, 0.0099, 0.0102, 0.0101, 0.0104, 0.0126, 0.0156, 0.0202, 0.0217, 0.0181, 0.0123, 0.0006], sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const unwarp = [];
  for (const o of [shiki, pins, lcd]) if (o) o.mesh.traverse((q) => { if (!q.isMesh) return; const at = q.geometry.attributes.position, a0 = at.array.slice(), a1 = at.array.slice();
    for (let i = 0; i < a1.length; i += 3) { const x = a0[i], z = a0[i + 1], y = -a0[i + 2]; if (!(x < 0.10 && x > -0.13 && y > 1.9 && y < 3.56 && z < 2.64)) continue;
      const t = Math.min(10.999, Math.max(0, (y - 1.975) / 0.15)), k = Math.floor(t); a1[i] = x + (LWD[k] + (LWD[k + 1] - LWD[k]) * (t - k)) * sst(1.835, 1.851, z - 0.017 * y) * (1 - sst(2.6, 2.64, z)); }
    unwarp.push([at, a0, a1]); });
  let unwarpOn = null; const syncUnwarp = (on) => { if (on === unwarpOn) return; unwarpOn = on; for (const [at, a0, a1] of unwarp) { at.array.set(on ? a1 : a0); at.needsUpdate = true; } };
  let doorPost = null; try { if (doorLow && lwall) doorPost = postLook(doorLow, woodMesh, lwall.mesh.material); } catch (e) { console.error('doorpost', e); }   // v50: 戸と敷居を柱と同じ材料で
  // v53: 色紙の絵の内側で、絵の面より手前に浮いたスキャンのかすを描かない(room.frag の uShN)。色紙の四角は、いまの頂点(左の壁の木を入れると手前へ戻る)から読む
  const syncCards = (on) => { let n = 0; if (on && shiki) shiki.mesh.traverse((q) => { if (!q.isMesh) return; const at = q.geometry.attributes.position, P = (i) => new THREE.Vector3(at.getX(i), -at.getZ(i), at.getY(i));
    if (q.name !== 'shikishi_cards') return;   /* 左端の 1 枚(一部だけ)は、手前に立つスキャンの色紙を削るので対象外 */ for (let c = 0; c + 6 <= at.count && n < 4; c += 6, n++) { const tl = P(c), bl = P(c + 1), tr = P(c + 5); U.uShO.value[n].copy(tl); U.uShU.value[n].copy(tr.sub(tl)); U.uShV.value[n].copy(bl.sub(tl)); } }); U.uShN.value = n; };
  const syncShiki = () => { syncUnwarp(st.on && st.lwall && !!lwall); syncCards(st.on && st.shikishi); { const dl = st.on && st.doorlow && !!doorLow; U.uDoorLow.value = +dl; if (doorLow) { doorLow.mesh.visible = dl; if (doorLow.glass) doorLow.glass.visible = dl; } } if (shiki) shiki.mesh.visible = st.on && st.shikishi; if (shiki && shiki.basic) { shiki.basic.visible = !st.on && st.shikishi; for (const m of shiki.basic.children) m.material.uniforms.uGold.value = (m.name === 'shikishi_cards_basic' && st.gold) ? 1 : 0; } if (pins) pins.mesh.visible = st.on && st.pins; const bo = st.on && st.board && !!board; U.uBoard.value = +bo; if (board) board.mesh.visible = bo; { const wo = st.on && st.lwall && !!lwall; U.uLwall.value = +wo; if (lwall) lwall.mesh.visible = wo; } { const lo = st.on && st.lcd && !!lcd; U.uLcd.value = +lo; if (lcd) lcd.mesh.visible = lo; } { const so = st.on && st.shelf && !!shelf; U.uShelf.value = +so; if (so && st.shelf3d && shelf3d) shelf3d.request(); const s3 = so && st.shelf3d && !!shelf3d && shelf3d.state === 'ready'; U.uShelf3.value = +s3; if (shelf3d && shelf3d.group) shelf3d.group.visible = s3; if (shelf) { shelf.mesh.visible = so && !s3; shelf.floor.visible = so; } } { const ko = st.on && st.kamoi && !!kamoi; U.uKamoi.value = +ko; if (kamoi) kamoi.mesh.visible = ko; } if (glass) { const g = st.on && st.glass; glass.mesh.visible = g; glass.src.visible = !g; } };
  syncShelf3d = syncShiki;
  const syncPatch = () => { const on = st.on && st.patch && !!patch; U.uPatch.value = +on; if (patch) patch.group.visible = on; };
  U.uDesk.value = +st.desk; const syncDesk = () => { U.uDesk.value = +(st.desk && !!desk); if (deskMesh) deskMesh.visible = st.on && st.desk; };
  const api = {
    get state() { return { ...st }; }, get shelf3d() { return shelf3d; }, maps, patch, desk: desk && desk.info,
    set(on) { st.on = !!on; if (st.on) { room.material = roomMat; woodMesh.visible = false; } wood.visible = st.on && !doorPost; if (doorPost) doorPost.visible = st.on; syncPatch(); syncDesk(); syncShiki(); return st.on; },   // 切るときは呼ぶ側が ms.set() で元へ戻す
    opt(k, v) { st[k] = v === undefined ? !st[k] : !!v; if (shiki && shiki.mat) shiki.mat.uniforms.uShGold.value = +st.gold; U.uDelight.value = +st.delight; U.uLight.value = +st.light; U.uRecolor.value = +st.recolor; U.uDebug.value = +st.debug; U.uSite.value = +st.site; if (k === 'wood' && !woodTex) st.wood = false; woodMat.uniforms.uDoor.value = +st.door; if (k === 'shikishi' && !shiki) st.shikishi = false; if (k === 'pins' && !pins) st.pins = false; if (k === 'board' && !board) st.board = false; syncShiki(); U.uWood.value = +st.wood; if (k === 'desk' && !desk) st.desk = false; syncDesk(); if (!st.torch) U.uLamp.value.copy(lampHome); if (k === 'patch' && !patch) st.patch = false; syncPatch(); return st[k]; },
    update(pos, eye) { U.uCam.value.set(pos.x, pos.y, eye); if (st.torch) U.uLamp.value.set(pos.x, pos.y, eye); },                    // 部屋の座標(Z 上)
  };
  return api;
}
