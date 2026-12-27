// ライトの白飛びで潰れた所(手前左の角、右の壁の欄間まわり、右奥の角、奥の壁の上)の補修(手元の試作、PBR 版でだけ出る)。
//   1) クリーンな面: 天井板・廻り縁・土壁・角の柱・襖の上の鴨居。寸法はスキャンの無傷な所から測った(patch/probe.py)。
//   2) 5 枚羽根の折り畳み LED ライト 3 台: 実物写真を見て形を作った。胴の背中のクリップが枠を挟む(欄間は上の板を表と裏から、手前左は開口の上の枠を上下から)。
//   3) 欄間の開口: 上の板と、その上・奥の暗がり、右奥の端の面取り。彫刻はスキャンのまま。
// 潰れたスキャンの面を捨てるのは pbr/room.frag.glsl の uPatch の所。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const XW = -0.065, YW = 0.02, ZC = 2.662;            // 左の壁の面、手前の壁の面、天井の高さ(部屋の座標、m)
const EXT = 1.44;                                    // 補修の面の広がり(1.10〜1.36m でスキャンへ溶かす)
// 天袋の引き戸(右へ少し開いている)。戸の端・面・開口はスキャンの無傷な高さ(2.05m)から測った
const DOOR_X = 0.10, DOOR_Y = 0.011, DOOR_TH = 0.022, POST_X = -0.037, POST_Y = 0.043;   // v45(ユーザー実測): 隅柱の面は廻り縁の下の段とツライチ(-0.037)。v38〜v44 は -0.041   // v38: 柱の稜を廻り縁の入隅の谷(x -0.041, y 0.044)に合わせた。それまでは -0.02 で、谷から 2.1cm 部屋の内へ出ていた(ユーザー指摘)
// 手前左の角: 襖の右と上の黒く見える所は材ではなく暗い空間(開口の奥)。その開口の上の枠(鴨居。表の面 y = 0.040、下の面 2.415m、上の面 2.464m。v38 で 2.478 から下げた: 高さ 6.3cm → 4.9cm、ほかの鴨居と同じ。スキャンは 2.42〜2.465)をライト A のクランプが上下から挟む
const KAMOI_Y = 0.030, KAMOI_Z0 = 2.428, KAMOI_Z1 = 2.464, GAP_X = 0.129;                          // GAP_X = 暗い開口の右の端(襖の紙の面が始まる所)
const STEM = 0.30;                                   // ソケットの根元からハブの中心まで
// 右の壁(欄間のある壁)と奥の壁。天井は奥へ向かって 3cm 上がる(スキャンの格子から)
const XRP = 3.525, YFP = 3.591;   // v39: 砂壁の面(実測)。右の壁 = 長押の表 3.480 + 45mm、奥の壁 = 大きい鴨居(板)の表 3.556 + 35mm。XR / YF は廻り縁・ライトの基準のまま
const XR = 3.515, YF = 3.578, ZCf = (y) => 2.660 + 0.0098 * y;
// 欄間の上枠(彫刻の板の上の横框): 上の面 2.36〜2.385m、表の面 x = 3.537。開口の上の端(土壁の下の端)は 2.43〜2.455m
const RAIL_X = 3.537, RZ = (y) => 2.353 + 0.0098 * y, OZ = (y) => 2.421 + 0.0098 * y;   // 上枠の上の面と開口の上の端。天井と同じく奥へ上がる(1cm 刻みの断面 8 か所から)
// ライト 3 台。A = 手前左の角(開口の上の枠)、B = 右の壁の手前(欄間の上枠)、C = 右の壁の奥(欄間の上枠)。どれも上枠を上下から挟む
// pivot = ソケットの根元、dir/lean = 室内側への傾き、phase = 羽根の向き(壁の真正面を向く羽根が無いように)
// at = クリップが枠を挟む位置(枠に沿った座標)、pz = 胴の下の端の高さ、d = 枠の表の面から胴の軸まで(クリップの出)、side = 握りの針金が出る側
export const RAIL_TH = 0.024, RAIL_H = 0.045;        // 欄間の上の板の厚みと高さ(スキャンの断面から。表の面 x 3.537〜3.542、淡い木の帯 2.335〜2.38m)
export const LAMPS = [
  { id: 'A', clamp: 'kamoi', at: 0.100, pz: 2.273, d: 0.080, dir: [0.33, 0.94], lean: 35, phase: 54, side: 1, xw: [XW, 1], yw: [YW, 1] },
  { id: 'B', clamp: 'ranma', at: 0.640, drop: 0.090, d: 0.062, dir: [-0.95, 0.31], lean: 36, phase: 36, side: 1, xw: [XR, -1], yw: null,
    tail: [[3.458, 0.627, 2.06], [3.462, 0.631, 1.99], [3.454, 0.633, 1.92], [3.446, 0.635, 1.84]] },
  { id: 'C', clamp: 'ranma', at: 3.335, drop: 0.110, d: 0.074, dir: [-0.93, 0.37], lean: 36, phase: 36, side: -1, xw: [XR, -1], yw: [YF, -1],
    tail: [[3.474, 3.328, 2.06], [3.478, 3.332, 1.99], [3.440, 3.334, 1.972], [3.345, 3.338, 1.948], [3.326, 3.341, 1.900], [3.328, 3.343, 1.800]] },   // 下に掛かっている服とパネル(x 3.35 まで出ている)の手前を回る
];
for (const l of LAMPS) {
  const dl = Math.hypot(l.dir[0], l.dir[1]), D = [l.dir[0] / dl, l.dir[1] / dl], tn = Math.tan(l.lean * Math.PI / 180);
  if (l.clamp === 'kamoi') { l.zk = KAMOI_Z0 - 0.012; l.grip = [l.at, KAMOI_Y + l.d, l.zk]; }                    // 胴がクリップに付く点(軸の上)
  else { const rz = RZ(l.at); l.zk = rz - 0.025; l.pz = rz - l.drop; l.grip = [RAIL_X - l.d, l.at, l.zk]; }
  const h = l.zk - l.pz; l.pivot = [l.grip[0] - h * tn * D[0], l.grip[1] - h * tn * D[1], l.pz];
  const s = STEM * Math.sin(l.lean * Math.PI / 180); l.hub = [l.pivot[0] + s * D[0], l.pivot[1] + s * D[1], l.pivot[2] + STEM * Math.cos(l.lean * Math.PI / 180)];
}
export const GLOWS = LAMPS.map((l) => [l.hub[0], l.hub[1], l.hub[2] + 0.03]);
const T = (x, y, z) => [x, z, -y];                   // 部屋 → three.js

function surfaces() {
  const pos = [], nor = [], kind = [], dir = [], fade = [];
  const quad = (a, b, c, d, n, k, dr = [1, 0, 0], fd = 0) => { for (const p of [a, b, c, a, c, d]) { pos.push(...T(...p)); nor.push(...T(...n)); kind.push(k); dir.push(...dr); fade.push(fd); } };
  // 軸にそろった箱の、部屋の中から見える面だけ
  const box = (x0, x1, y0, y1, z0, z1, k, dr) => {
    quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], k, dr);        // +x
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], k, dr);        // +y
    quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], k, dr);       // 下
  };
  const XP = -0.0715;                                 // v38: 左の壁の土壁の面。それまでは XW + e = -0.060 で、スキャンのきれいな部分(-0.073)より 1.3cm 手前だった(ユーザー指摘)
  const e = 0.005;                                    // スキャンの面より少し手前へ出す
  // 天井板(真下向き)
  quad([XW, YW, ZCf(YW) - e], [3.58, YW, ZCf(YW) - e], [3.58, 3.72, ZCf(3.72) - e], [XW, 3.72, ZCf(3.72) - e], [0, 0, -1], 1, [1, 0, 0], 10);   // 部屋全体に張り、白飛びした帯(手前・右)でだけ見せる
  // 左の壁の土壁(下はなだらかに消える)
  quad([XP, YW, 2.20], [XP, EXT, 2.20], [XP, EXT, ZC], [XP, YW, ZC], [1, 0, 0], 0, [1, 0, 0], 1);
  quad([XP + 0.001, POST_Y, 1.98], [XP + 0.001, 0.36, 1.98], [XP + 0.001, 0.36, 2.40], [XP + 0.001, POST_Y, 2.40], [1, 0, 0], 0, [1, 0, 0], 2);   // 柱の脇の土壁(下まで)
  // 手前の壁: 戸の上の土壁の帯、鴨居、角の柱、開口(奥は暗い)、戸の縦框
  quad([POST_X, YW + e, KAMOI_Z1 - 0.003], [EXT, YW + e, 2.475], [EXT, YW + e, ZC], [POST_X, YW + e, ZC], [0, 1, 0], 0);
  box(POST_X, EXT, YW - 0.02, KAMOI_Y, KAMOI_Z0, KAMOI_Z1, 2, [1, 0, 0]);
  // 襖の上の黒い帯(2.385〜2.415m)は材ではなく、襖と鴨居の間から見える暗い空間。襖の厚みぶん奥へ引っ込めた暗い面にする
  quad([GAP_X, DOOR_Y - DOOR_TH, 2.385], [0.52, DOOR_Y - DOOR_TH, 2.385], [0.52, DOOR_Y - DOOR_TH, KAMOI_Z0], [GAP_X, DOOR_Y - DOOR_TH, KAMOI_Z0], [0, 1, 0], 3, [1, 0, 0], 3);
  box(XW - 0.015, POST_X, YW - 0.14, POST_Y, 1.98, ZC, 2, [0, 0, 1]);
  quad([POST_X, -0.12, 1.98], [GAP_X, -0.12, 1.98], [GAP_X, -0.12, KAMOI_Z0], [POST_X, -0.12, KAMOI_Z0], [0, 1, 0], 3);                             // 開口の奥(暗い空間)。v14 で黒い縦框にしていた幅も開口に含める
  quad([GAP_X, DOOR_Y, 1.98], [GAP_X, -0.12, 1.98], [GAP_X, -0.12, 2.385], [GAP_X, DOOR_Y, 2.385], [-1, 0, 0], 3);                                 // 襖の端から奥の暗がり
  quad([GAP_X, DOOR_Y - DOOR_TH, 2.385], [GAP_X, -0.12, 2.385], [GAP_X, -0.12, KAMOI_Z0], [GAP_X, DOOR_Y - DOOR_TH, KAMOI_Z0], [-1, 0, 0], 3);
  // 廻り縁(2 段。下の段が浅く、上の段が深い)。両方の壁に沿って
  box(XW - 0.015, -0.037, YW, EXT, 2.572, 2.612, 2, [0, 1, 0]); box(XW - 0.015, -0.027, YW, EXT, 2.610, ZC, 2, [0, 1, 0]);   // v48(ユーザー実測): 左の壁は上の段 = 長押の表(-0.027)、下の段 = その 10mm 奥(-0.037)。lwall.js の rail と同じ。それまでは -0.041 / -0.028   // v38: 土壁を奥へ戻したぶん、裏を 1.5cm 延ばす(表の面は同じ)
  box(XW, EXT, YW, YW + 0.024, 2.572, 2.612, 2, [1, 0, 0]); box(XW, EXT, YW, YW + 0.037, 2.610, ZC, 2, [1, 0, 0]);
  // ---- 右の壁(欄間の上)と右奥の角 ----
  const zR = (y, dz) => ZCf(y) + dz, Y0R = 0.20;
  // 壁に沿う帯(高さは天井からの差 dz0..dz1): 面 = 部屋を向く面、下の面、端のふた
  const railY = (x0, x1, y0, y1, dz0, dz1, k, fd) => {                                                 // 右の壁に沿う(y 方向)。x0 が部屋側
    quad([x0, y0, zR(y0, dz0)], [x0, y1, zR(y1, dz0)], [x0, y1, zR(y1, dz1)], [x0, y0, zR(y0, dz1)], [-1, 0, 0], k, [0, 1, 0], fd);
    quad([x0, y0, zR(y0, dz0)], [x1, y0, zR(y0, dz0)], [x1, y1, zR(y1, dz0)], [x0, y1, zR(y1, dz0)], [0, 0, -1], k, [0, 1, 0], fd);
    quad([x0, y0, zR(y0, dz0)], [x1, y0, zR(y0, dz0)], [x1, y0, zR(y0, dz1)], [x0, y0, zR(y0, dz1)], [0, -1, 0], k, [0, 1, 0], fd);
  };
  const railX = (y0, y1, xa, xb, dz0, dz1, k, fd) => {                                                 // 奥の壁に沿う(x 方向)。y0 が部屋側
    quad([xa, y0, zR(y0, dz0)], [xb, y0, zR(y0, dz0)], [xb, y0, zR(y0, dz1)], [xa, y0, zR(y0, dz1)], [0, -1, 0], k, [1, 0, 0], fd);
    quad([xa, y0, zR(y0, dz0)], [xb, y0, zR(y0, dz0)], [xb, y1, zR(y1, dz0)], [xa, y1, zR(y1, dz0)], [0, 0, -1], k, [1, 0, 0], fd);
  };
  quad([XRP, Y0R, OZ(Y0R)], [XRP, YFP, OZ(YFP)], [XRP, YFP, ZCf(YFP)], [XRP, Y0R, ZCf(Y0R)], [-1, 0, 0], 0, [1, 0, 0], 11);          // 欄間の上の土壁
  quad([XRP, Y0R, OZ(Y0R)], [3.60, Y0R, OZ(Y0R)], [3.60, YFP, OZ(YFP)], [XRP, YFP, OZ(YFP)], [0, 0, -1], 0, [1, 0, 0], 11);                 // 開口の上の見込み(壁の厚み)
  railY(XR - 0.024, XRP, Y0R, YFP, -0.090, -0.050, 2, 11); railY(XR - 0.037, XRP, Y0R, YFP, -0.052, 0, 2, 11);                                  // 廻り縁 2 段
  // 欄間 2 枚の間の柱の上。下に続くスキャンの柱と同じ寸法にする(v21): 幅 y 1.753〜1.888m(13.5cm)、表の面 x 3.485m(土壁より 3cm 出る)。断面 2 か所(2.05〜2.35m と 2.44〜2.52m)が同じ値
  const MP0 = 1.7605, MP1 = 1.8805, MPX = 3.485, MPZ = 1.885, MPB = XRP + 0.040;
  // v22: 写真(fit/src/pillar_real_ranma.png)のとおり、廻り縁の下から下の横木の上(z 1.925m)まで 1 本の柱にする。下半分のスキャンの柱(灰色)は捨てて置き換える(種類 6 = 柱の木の色)
  quad([MPX, MP0, MPZ], [MPX, MP1, MPZ], [MPX, MP1, zR(MP1, -0.090)], [MPX, MP0, zR(MP0, -0.090)], [-1, 0, 0], 6, [0, 0, 1], 11);
  quad([MPX, MP0, MPZ], [MPB, MP0, MPZ], [MPB, MP0, zR(MP0, -0.090)], [MPX, MP0, zR(MP0, -0.090)], [0, -1, 0], 6, [0, 0, 1], 11);
  quad([MPX, MP1, MPZ], [MPB, MP1, MPZ], [MPB, MP1, zR(MP1, -0.090)], [MPX, MP1, zR(MP1, -0.090)], [0, 1, 0], 6, [0, 0, 1], 11);
  quad([MPX, MP0, MPZ], [MPX, MP1, MPZ], [MPB, MP1, MPZ], [MPB, MP0, MPZ], [0, 0, -1], 6, [0, 1, 0], 11);                                          // 柱の下の面
  // 右奥の角の柱(下はスキャンへ消える)。スキャンは角が斜めに潰れていて柱の段が読めないので、写真 3 から: 見付け約 4.5cm、土壁からの出は約 1cm(v20 までは 7.8cm・2cm で大きすぎた)
  const CP0 = 3.556, CPX = XR - 0.024, CPB = 3.504 /* 板の右の端(board.json x1) */, CPZ = 1.900 /* 長押の上の面(1.907)まで。それまで 1.930 で、板の端との間に穴が見えた */;   // v65(実物写真 1830_b): 柱の 2 つの面は両方の壁の廻り縁の下の段とツライチ(右の壁 x 3.491、奥の壁 y 3.556 = 大きい鴨居(板)の表)。板は柱の稜(x 3.491)を約 13mm 越えて、柱の奥の壁と平行な面の途中(x 3.504)で止まり(柱を欠き込んで差してある)、柱は廻り縁の下から長押の上まで通る。それまでは 3.533 / 3.502(奥の壁の側で 2.3cm 出て、右の壁の側で 1.1cm 引っ込んでいた)
  quad([CPX, CP0, CPZ], [CPX, YFP, CPZ], [CPX, YFP, zR(YFP, -0.090)], [CPX, CP0, zR(CP0, -0.090)], [-1, 0, 0], 2, [0, 0, 1], 11);
  quad([CPB, CP0, CPZ], [XRP, CP0, CPZ], [XRP, CP0, 2.146], [CPB, CP0, 2.146], [0, -1, 0], 2, [0, 0, 1], 11);   // 板の高さ: 板の端(CPB)から右の細い帯だけ
  quad([CPX, CP0, 2.146], [XRP, CP0, 2.146], [XRP, CP0, zR(CP0, -0.090)], [CPX, CP0, zR(CP0, -0.090)], [0, -1, 0], 2, [0, 0, 1], 11);   // 板より上: 面の全幅
  // 奥の壁: 土壁と廻り縁(x 2.15〜2.35m でスキャンへ消える)
  quad([1.765, YFP, 2.134], [XRP, YFP, 2.134], [XRP, YFP, ZCf(YFP)], [1.765, YFP, ZCf(YFP)], [0, -1, 0], 0, [1, 0, 0], 12);          // 柱(x 1.66〜1.77)の右から右奥の角まで、土壁の下の端(2.14m。その下は濃い色の横木)まで
  quad([1.765, YFP, 2.137], [XRP, YFP, 2.137], [XRP, 3.640, 2.137], [1.765, 3.640, 2.137], [0, 0, -1], 0, [1, 0, 0], 12);              // 土壁の下の面(手前の 4cm。スキャンの破れた縁を隠す)
  // 欄間(彫刻・上の板・開口の暗がり・開口の端の見込みと框)は作り直さない。スキャンのまま(v19〜。欄間のテクスチャは許可なく変えない)
  { // v24: 欄間の開口のまわりの土壁を平らな面で作り直す(廻り縁の下〜下の横木の上、y 0.20m〜右奥の角の柱)。開口は面取りつきの八角形。開口の中(彫刻・上の板・暗がり)はスキャンのまま
    const xw = XRP, xr = 3.535, ZW = 1.930, ch = 0.060, ZB = (y) => 2.005 + 0.0098 * y;       // 壁の面、縁の奥行き、土壁の下の端(横木の上)、面取り、開口の下の端
    const W = (a, b, c, d) => quad(a, b, c, d, [-1, 0, 0], 0, [1, 0, 0], 11), P = (y, z) => [xw, y, z];
    W(P(Y0R, ZW - 0.035), P(CP0, ZW - 0.035), P(CP0, ZB(CP0)), P(Y0R, ZB(Y0R)));                                 // 開口の下の帯
    for (const [ya, yb] of [[1.655, 2.000], [3.455, CP0]]) W(P(ya, ZB(ya)), P(yb, ZB(yb)), P(yb, OZ(yb) + 0.004), P(ya, OZ(ya) + 0.004));   // 開口の間(柱の左右)と、右奥の端
    for (const [ya, yb] of [[Y0R, 1.655], [2.000, 3.455]]) {                                      // 開口 2 つ: 四隅の面取りの三角と、縁(壁の厚みの見込み。奥行き 2cm)
      const zb0 = ZB(ya), zb1 = ZB(yb), zt0 = OZ(ya), zt1 = OZ(yb);
      const oct = [[ya + ch, zb0], [yb - ch, zb1], [yb, zb1 + ch], [yb, zt1 - ch], [yb - ch, zt1], [ya + ch, zt0], [ya, zt0 - ch], [ya, zb0 + ch]];   // 下の辺から反時計回り
      const tri = (c, p, q) => W(P(...c), P(...p), P(...q), P(...q));
      tri([ya, zb0], oct[0], oct[7]); tri([yb, zb1], oct[2], oct[1]); tri([yb, zt1 + 0.004], oct[4], oct[3]); tri([ya, zt0 + 0.004], oct[6], oct[5]);
      for (let i = 0; i < 8; i++) { if (i === 4) continue; const [y0, z0] = oct[i], [y1, z1] = oct[(i + 1) % 8]; const n = [0, z1 - z0, -(y1 - y0)]; const l = Math.hypot(n[1], n[2]);
        quad([xw, y0, z0], [xw, y1, z1], [xr, y1, z1], [xr, y0, z0], [0, -n[1] / l, -n[2] / l], 0, [1, 0, 0], 11); }   // 上の辺(i = 4)は、元からある上の見込みが受け持つ
    }
  }
  railX(3.556, YFP, 2.05, XRP, -0.090, -0.050, 2, 13);   /* v65: 下の段の面 = 隅柱・板の表(3.556)。それまで 3.554 */ railX(YF - 0.037, YFP, 2.05, XRP, -0.052, 0, 2, 13);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aFade', new THREE.Float32BufferAttribute(fade, 1));
  return g;
}

// ライト。頭(羽根〜ソケット)は原点 = ハブの中心・Y が上で作り、ソケットの根元を支点に室内側へ傾けて置く。
// クランプとコードは部屋の座標で作る(戸・欄間にそろえる)。色は線形の反射率、emis = 光る面
const WHITE = [0.80, 0.80, 0.78], RIB = [0.70, 0.70, 0.69], BLACK = [0.035, 0.035, 0.038], GREY = [0.09, 0.09, 0.095], RED = [0.55, 0.06, 0.03];
function lamp(spec) {
  const head = [], fixed = [];
  const add = (g, rgb, emis = 0, to = head) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3), em = new Float32Array(n).fill(emis);
    for (let i = 0; i < n; i++) c.set(rgb, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aEmis', new THREE.BufferAttribute(em, 1)); to.push(g); return g; };
  const lathe = (pts, rgb) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40), rgb);
  // 白い本体: 口金のカバー → ラッパ状に広がるハブ → 円盤
  lathe([[0, -0.118], [0.0205, -0.118], [0.0205, -0.078], [0.0235, -0.062], [0.034, -0.032], [0.049, -0.013], [0.056, -0.005], [0.057, 0.006], [0.050, 0.011], [0, 0.011]], WHITE);
  // 黒いソケット(クリップライトの胴): 放熱の穴のある太い所 → 細い柄
  lathe([[0, -0.315], [0.0165, -0.315], [0.0170, -0.205], [0.0205, -0.188], [0.0245, -0.172], [0.0245, -0.121], [0.021, -0.118], [0, -0.118]], BLACK);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, g = new THREE.BoxGeometry(0.0035, 0.016, 0.002); g.translate(0, -0.147, 0.0245); g.rotateY(a); add(g, [0.012, 0.012, 0.012]); }   // 放熱の穴
  // スイッチとラベルは室内側(傾く向き)へ
  const face = new THREE.Matrix4().makeRotationY(Math.atan2(spec.dir[0], spec.dir[1]) + Math.PI);
  { const g = new THREE.BoxGeometry(0.011, 0.020, 0.006); g.translate(0, -0.222, -0.0185); g.applyMatrix4(face); add(g, GREY); }
  { const g = new THREE.BoxGeometry(0.013, 0.030, 0.0015); g.translate(0.004, -0.262, -0.0172); g.applyMatrix4(face); add(g, RED); }
  // 5 枚の羽根: 腕(蝶番) + 角の丸い板 + 下面の放熱フィン + 上面の光る板
  const L = 0.118, HW = 0.035, R0 = 0.064, TH = 0.011, TILT = 9 * Math.PI / 180;
  const sh = new THREE.Shape(); sh.moveTo(0, -HW + 0.008); sh.quadraticCurveTo(0, -HW, 0.008, -HW); sh.lineTo(L - 0.028, -HW); sh.quadraticCurveTo(L, -HW, L, -HW + 0.028);
  sh.lineTo(L, HW - 0.028); sh.quadraticCurveTo(L, HW, L - 0.028, HW); sh.lineTo(0.008, HW); sh.quadraticCurveTo(0, HW, 0, HW - 0.008); sh.closePath();
  for (let k = 0; k < 5; k++) {
    const ry = new THREE.Matrix4().makeRotationY(-(spec.phase + 72 * k) * Math.PI / 180);
    const m = ry.clone().multiply(new THREE.Matrix4().makeTranslation(R0, 0.002, 0)).multiply(new THREE.Matrix4().makeRotationZ(TILT));
    const place = (g, rgb, em) => { g.applyMatrix4(m); add(g, rgb, em); };
    { const g = new THREE.ExtrudeGeometry(sh, { depth: TH, bevelEnabled: false, curveSegments: 8 }); g.rotateX(Math.PI / 2); g.translate(0, TH / 2, 0); place(g, WHITE); }      // 板(厚みは Y)
    for (let i = 0; i < 9; i++) { const z = (i - 4) * 0.0066, len = L - 0.032 - Math.abs(i - 4) * 0.005, g = new THREE.BoxGeometry(len, 0.0034, 0.0020); g.translate(0.012 + len / 2, -TH / 2 - 0.0017, z); place(g, RIB); }   // フィン(長手方向の筋)
    { const g = new THREE.BoxGeometry(L - 0.020, 0.0008, HW * 2 - 0.014); g.translate(L / 2, TH / 2 + 0.0004, 0); place(g, [1, 1, 1], 1); }                                    // 上面の LED の板
    { const g = new THREE.BoxGeometry(0.026, 0.009, 0.022); g.applyMatrix4(ry.clone().multiply(new THREE.Matrix4().makeTranslation(0.060, 0.001, 0))); add(g, WHITE); }   // 腕
  }
  // 頭を置く: 支点(ソケットの根元)まわりに傾ける
  const P = spec.pivot, LEAN = spec.lean * Math.PI / 180, dl = Math.hypot(spec.dir[0], spec.dir[1]), D = [spec.dir[0] / dl, spec.dir[1] / dl];
  const axis = new THREE.Vector3(-D[1], 0, -D[0]).normalize();
  const M = new THREE.Matrix4().makeTranslation(...T(...P)).multiply(new THREE.Matrix4().makeRotationAxis(axis, LEAN)).multiply(new THREE.Matrix4().makeTranslation(0, STEM, 0));
  for (const g of head) g.applyMatrix4(M);
  const onAxis = (z) => { const s = (z - P[2]) * Math.tan(LEAN); return [P[0] + s * D[0], P[1] + s * D[1], z]; };   // 軸がその高さを通る点
  const rbox = (x0, x1, y0, y1, z0, z1, rgb) => { const g = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0); g.translate(...T((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); add(g, rgb, 0, fixed); };
  const tube = (pts, r = 0.0036) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...T(...q)))), 56, r, 8), BLACK, 0, fixed);
  // クリップ(写真 3・4): 胴の背中に付いた挟み口が枠を挟む。枠に付けた座標(n = 枠の表の面から部屋側へ、u = 枠に沿って、z)で作る
  const kam = spec.clamp === 'kamoi', G = spec.grip, d = spec.d, zk = spec.zk, sd = spec.side;
  const LF = kam ? (n, u, z) => [G[0] + u, KAMOI_Y + n, z] : (n, u, z) => [RAIL_X - n, G[1] + u, z];
  const lbox = (n0, n1, u0, u1, z0, z1, rgb = BLACK) => { const a = LF(n0, u0, z0), b = LF(n1, u1, z1); rbox(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), z0, z1, rgb); };
  const lcyl = (rad, len, n, u, z, rgb) => { const g = new THREE.CylinderGeometry(rad, rad, len, 20); if (kam) g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(...T(...LF(n, u, z))); add(g, rgb, 0, fixed); };
  let jaw;
  if (kam) {
    // 手前の壁の暗い開口の上の枠(高さ 6.3cm)を、上の面と下の面から挟む。枠の上は土壁が 1.5cm 引っ込んでいて、そこへ上のあごが掛かる
    lbox(-0.014, 0.018, -0.019, 0.019, KAMOI_Z1, KAMOI_Z1 + 0.009);                 // 上のあご
    lbox(-0.032, 0.018, -0.019, 0.019, KAMOI_Z0 - 0.009, KAMOI_Z0);                 // 下のあご(開口の暗がりの中)
    lbox(0.004, 0.018, -0.019, 0.019, KAMOI_Z0 - 0.009, KAMOI_Z1 + 0.009);          // あごをつなぐ背(枠の表に当たる)
    lbox(0.016, d - 0.020, -0.013, 0.013, zk - 0.017, zk + 0.017);                  // 胴の背中の台
    jaw = { frame_top: KAMOI_Z1, frame_bottom: KAMOI_Z0, upper_jaw_bottom: KAMOI_Z1, lower_jaw_top: KAMOI_Z0, frame_face_y: KAMOI_Y, spine_y: KAMOI_Y + 0.004 };
  } else {
    // 欄間の上の板(厚み 2.4cm)を、表と裏から挟む。板の上は暗いすき間なので、挟み口は上からまたぐ
    const rz = RZ(G[1]);
    lbox(0, 0.012, -0.019, 0.019, rz - 0.040, rz + 0.012);                          // 表のあご(板の表に当たる)
    lbox(-RAIL_TH - 0.010, -RAIL_TH, -0.019, 0.019, rz - 0.034, rz + 0.012);        // 裏のあご(暗がりの中)
    lbox(-RAIL_TH - 0.010, 0.012, -0.011, 0.011, rz + 0.003, rz + 0.012);           // 上をまたぐ橋
    lbox(0.010, d - 0.014, -0.013, 0.013, zk - 0.017, zk + 0.017);                  // 胴の背中の台
    jaw = { rail_top: Math.round(rz * 1000) / 1000, rail_front_x: RAIL_X, rail_back_x: RAIL_X + RAIL_TH, front_jaw_x: RAIL_X, back_jaw_x: RAIL_X + RAIL_TH, bridge_gap: 0.003 };
  }
  jaw.axis_to_frame = d; jaw.at = spec.at;
  lcyl(0.0085, 0.010, d * 0.45, -sd * 0.018, zk, GREY); lcyl(0.0035, 0.052, d * 0.45, 0, zk, GREY);                    // 軸のねじと、つまみ
  { const q = [[d * 0.45, sd * 0.012, zk + 0.006], [d * 0.62, sd * 0.045, zk + 0.004], [d * 0.55, sd * 0.082, zk - 0.004], [d * 0.22, sd * 0.090, zk - 0.010], [d * 0.10, sd * 0.060, zk - 0.014], [d * 0.30, sd * 0.012, zk - 0.010]];
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q.map((v) => new THREE.Vector3(...T(...LF(...v)))), false), 48, 0.0030, 8), GREY, 0, fixed); }   // 握りの針金(横へ輪になって出る)
  // コード: 胴の下の端から出て垂れる
  const cord = kam
    ? [[P[0], P[1], P[2] + 0.004], [P[0] + 0.012, P[1] + 0.030, P[2] - 0.050], [0.150, 0.095, 2.165], [0.215, 0.070, 2.130], [0.240, 0.030, 2.085], [0.238, 0.032, 2.030], [0.233, 0.070, 1.975], [0.226, 0.080, 1.880], [0.220, 0.080, 1.760]]
    : [[P[0], P[1], P[2] + 0.004], [P[0] - 0.006, P[1] + 0.003, P[2] - 0.045], [(P[0] + spec.tail[0][0]) / 2 - 0.004, (P[1] + spec.tail[0][1]) / 2, (P[2] - 0.045 + spec.tail[0][2]) / 2], ...spec.tail];
  tube(cord);
  // すき間・食い込みの検算(m。正 = 離れている): 頭(羽根・ハブ・ソケット)と、壁・廻り縁・天井
  const clear = { wall_x: 9, wall_y: 9, ceiling: 9, trim: 9 };
  for (const g of head) { const at = g.attributes.position; for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = -at.getZ(i), z = at.getY(i), zc = ZCf(y);
    const dx = spec.xw && !(spec.clamp === 'ranma' && z < OZ(y)) && !(spec.clamp === 'kamoi' && z < KAMOI_Z0 && y < POST_Y) ? (x - spec.xw[0]) * spec.xw[1] : 9, dy = spec.yw ? (y - spec.yw[0]) * spec.yw[1] : 9, depth = z > zc - 0.052 ? 0.037 : z > zc - 0.090 ? 0.024 : -1;
    clear.wall_x = Math.min(clear.wall_x, dx); clear.wall_y = Math.min(clear.wall_y, spec.clamp === 'kamoi' && z < KAMOI_Z1 ? (z > KAMOI_Z0 ? y - KAMOI_Y : 9) : dy); clear.ceiling = Math.min(clear.ceiling, zc - z);
    if (depth > 0) clear.trim = Math.min(clear.trim, dx - depth, dy - depth); } }
  for (const k in clear) clear[k] = Math.round(clear[k] * 1000) / 1000;
  return { geoms: [...head, ...fixed], clear, cord, jaw };
}

const VS_PATCH = /* glsl */`
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
in vec3 position, normal, aDir; in float aKind, aFade;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = vec2(0.0); vKind = aKind; vFade = aFade; vDir = aDir;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const VS_LAMP = /* glsl */`
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
in vec3 position, normal, color; in float aEmis;
out vec3 vN, vC, vW; out float vE;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vC = color; vE = aEmis; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS_LAMP = /* glsl */`
precision highp float;
uniform float uLight, uSite; uniform vec3 cameraPosition; uniform vec3 uGlow[3];
in vec3 vN, vC, vW; in float vE;
out vec4 fragColor;
vec3 to_srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.0) n = -n;
  if (uLight > 0.5 && uSite > 0.5) {
    // v36: 点灯した現場ライト。白い本体 = つや消し寄りの白い樹脂(ABS)、黒い胴 = つやのある黒い樹脂。three.js の座標(Y が上)で計算する
    float lum = dot(vC, vec3(0.3333)), white = smoothstep(0.08, 0.5, lum), rough = mix(0.24, 0.46, white);
    float g = h31(floor(vW * 2600.0)) - 0.5;                                                           // 成形の細かいざらつき(0.4mm 刻み)
    n = normalize(n + 0.035 * mix(1.0, 0.6, white) * vec3(g, h31(floor(vW * 2600.0) + 7.0) - 0.5, h31(floor(vW * 2600.0) + 19.0) - 0.5));
    vec3 ceilC = vec3(1.30, 1.22, 1.08), gndC = vec3(0.40, 0.37, 0.32);                                // 上 = LED で照らされた板張りの天井(暖色)、下 = 部屋
    vec3 E = mix(gndC, ceilC, 0.5 + 0.5 * n.y) + vec3(0.85, 0.92, 1.05) * 0.55 * smoothstep(0.15, 0.9, n.y);   // 上を向いた面は、羽根の LED の光を近くで受ける
    float ndv = max(dot(n, v), 0.0), rim = pow(1.0 - ndv, 3.0);
    vec3 col = vC * (1.0 + 0.03 * g) * E;
    col += white * vec3(0.60, 0.68, 0.80) * 0.30 * rim;                                                // 白い樹脂は薄いので、縁が LED の光で青白くにじむ(写真の羽根の縁)
    vec3 r = reflect(-v, n); float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    col += fres * mix(gndC, ceilC, smoothstep(-0.25, 0.55, r.y)) * (1.0 - rough) * 1.1;                // 映り込み(上は明るい天井、下は部屋)
    float a2 = rough * rough * rough * rough;
    for (int i = 0; i < 3; i++) { vec3 Lp = vec3(uGlow[i].x, uGlow[i].z, -uGlow[i].y) - vW; float d2 = dot(Lp, Lp); vec3 L = Lp / sqrt(d2), hv = normalize(L + v);   // ほかのライトのハイライト(自分の LED は上の面なので、近すぎるものは除く)
      float nh = max(dot(n, hv), 0.0), dd = nh * nh * (a2 - 1.0) + 1.0; col += step(0.09, d2) * (0.04 + 0.96 * pow(1.0 - max(dot(hv, v), 0.0), 5.0)) * a2 / (3.14159 * dd * dd) * max(dot(n, L), 0.0) * 0.25 / (d2 + 0.3); }
    col = mix(col, vec3(1.0, 0.995, 0.97), vE);                                                        // LED の板は白く飛ぶ
    col = mix(col, 0.85 + 0.15 * tanh((col - 0.85) / 0.15), step(0.85, col));
    fragColor = vec4(to_srgb(col), 1.0); return;
  }
  // 光は上面から出て天井で跳ね返る: 上と横を向いた面が明るく、下面は部屋の照り返しだけ
  float e = uLight > 0.5 ? 0.52 + 0.40 * smoothstep(-0.7, 0.8, n.y) + 0.10 * pow(1.0 - max(dot(n, v), 0.0), 3.0) : 0.80;
  vec3 col = vC * e + 0.05 * pow(max(dot(reflect(-v, n), vec3(0.0, 1.0, 0.0)), 0.0), 24.0) * uLight;
  col = mix(col, vec3(1.0, 0.985, 0.95), vE);
  fragColor = vec4(to_srgb(col), 1.0);
}`;

export async function setupPatch(scene, U, version) {
  const frag = await fetch(new URL(`./gen/patch.frag?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('patch.frag ' + r.status); return r.text(); });
  const info = await fetch(new URL(`../assets/patch/patch.json?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => r.json());
  const bake = await new THREE.TextureLoader().loadAsync(new URL(`../assets/patch/ceiling_bake.jpg?v=${version}`, import.meta.url).href);
  bake.flipY = false; bake.colorSpace = THREE.SRGBColorSpace; bake.wrapS = bake.wrapT = THREE.ClampToEdgeWrapping; bake.anisotropy = 8; bake.needsUpdate = true;
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_PATCH, fragmentShader: frag, side: THREE.DoubleSide, transparent: true, depthWrite: true,
    uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: bake }, uBakeRect: { value: new THREE.Vector4(info.x0, info.y0, info.size, 0) } } });
  const group = new THREE.Group(); group.name = 'corner_patch'; group.visible = false;
  const surf = new THREE.Mesh(surfaces(), mat); surf.name = 'patch_surfaces'; surf.frustumCulled = false; surf.renderOrder = 1;
  const built = LAMPS.map((l) => ({ id: l.id, hub: l.hub.map((v) => Math.round(v * 1000) / 1000), ...lamp(l) }));
  const lampMesh = new THREE.Mesh(mergeGeometries(built.flatMap((b) => b.geoms), false), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_LAMP, fragmentShader: FS_LAMP, side: THREE.DoubleSide, uniforms: { uLight: U.uLight, uSite: U.uSite, uGlow: U.uGlow } })); lampMesh.name = 'patch_lamp';
  group.add(surf, lampMesh); scene.add(group);
  return { group, info, lamps: built.map((b) => ({ id: b.id, hub: b.hub, clear: b.clear, cord: b.cord, jaw: b.jaw })), triangles: { surfaces: surf.geometry.attributes.position.count / 3, lamp: lampMesh.geometry.attributes.position.count / 3 } };
}
