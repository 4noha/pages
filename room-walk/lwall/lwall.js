// 左の壁(ガラス戸側)の木(v38): 長押・鴨居・天井の廻り縁と、奥の左の隅の柱。スキャンは面が溶けていて、PBR 表示では隅の柱が土壁の色に塗られていたので、
//   右の壁(kamoi/kamoi.js)と同じ方式で、まっすぐな角材に置き換える。PBR 表示のときだけ。木の色と木目は補修の柱・廻り縁と同じ計算(patch/gen/patch.frag)。
//   参考写真: fit/src/corner_post_glassdoor_side_real_1.png。寸法はスキャンから(scratch の測定。2026-12-27):
//     鴨居の下の面は奥の隅で 1.760m(障子側の大きい鴨居の下の面と同じ。ユーザー指摘)、1.6995 + 0.017y。その上に鴨居 4.9cm・目地 3mm・長押 9.95cm で、上の面は 1.851 + 0.017y(スキャンの上の面)。
//       最初はスキャンの下の面(1.691 + 0.017y)を長押の下の面と取り違え、その下に鴨居を足して全体が約 6cm 低かった。
//     長押: 表の面 x -0.027m、下の面 1.7515 + 0.017y、高さ 9.95cm。スキャンのとおり奥へ上がる(天井の傾き 0.0098 より急だが、載っている色紙・液晶・騒音計がスキャンの高さにあるので合わせた)。
//     鴨居: 長押の下、表の面は 2.3cm 奥(x -0.050m)、高さ 4.9cm(右の壁と同じ見込み。下の端は戸の枠に隠れて測れない)。襖の溝は作らない(ガラス戸が入っていて見えない)。
//     廻り縁: 2 段。上の段の面 x = -0.0045 - 0.0066y(スキャンの面が奥へ向かって壁側へ寄る)、下の段はその 1cm 奥。高さは天井から 0〜5cm と 4.8〜9.8cm。
//             y 1.00m から奥の壁まで。手前(y < 1.00m)は v13 の補修(patch/patch.js)のまま。
//     長押・鴨居は手前の角の柱(y 0.06m)から隅の柱の面(y 3.556m)まで 1 本。手前の区間(窓と網の所)も同じ断面(スキャンの木の面は 1.765〜1.857m、x -0.031m で、線に乗る)。
//       途中で、網と棒がスキャンで作った出っ張り(上の面 1.765m、x 0)を別の太い鴨居と読み違えて作り、本物の面を土壁で塗りつぶしたことがある。戻した。
//     隅の柱: 奥の壁の左の端。手前を向いた面 y 3.556m(濃い茶の板の表の面と同じ)、見える幅は左の壁の土壁から x -0.020m まで約 6cm(参考写真で騒音計の幅と比べた見込み。板の左の端 x -0.012m との間に 8mm の目地が残る)。スキャンは角が斜めに溶けていて奥行きは読めない。長押の上から廻り縁の下まで。
//   スキャンを捨てるのは pbr/room.frag.glsl の uLwall の所。長押に載っている物・掛かっている物(網・鉤・植物・スピーカー・色紙の留め具・ケーブル)は色で分けて残す。
import * as THREE from 'three';
export const LWALL = { xf: -0.027, xk: -0.042, xin: -0.110, y0: 0.068, y1: 3.556, near: { yf: 0.068, x1: 1.675, z0: 1.705, z1: 1.8525, yw: 0.023, yu: -0.060, zn: 1.905 }, zb: [1.7515, 0.017], h: 0.0995, hk: 0.049, gap: 0.003,
  rail: { y0: 1.000, y1: 3.660, xu: [-0.027, 0], xj: -0.027, step: 0.010,   /* v44(ユーザー実測): 上の段は長押の表とツライチ、下の段はその 10mm 奥(隅柱とツライチ)。それまではスキャンの歪みをなぞって xu [-0.0045, -0.0066]、xj -0.028、step 0.012 */ up: [-0.050, 0.020], lo: [-0.098, -0.048] }, post: { xl: -0.110, xr: -0.037 /* v45(ユーザー実測): 廻り縁の下の段とツライチ。それまでは -0.020 */, y: 3.556, yb: 3.660, zboard: 2.146 }, zc: [2.660, 0.0098] };
const VS = `
in vec3 position, normal, aDir; in float aKind;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vRoom, vN, vDir; out vec2 vUv; out float vKind, vFade;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vRoom = vec3(w.x, -w.z, w.y); vN = vec3(normal.x, -normal.z, normal.y); vUv = vec2(0.0); vKind = aKind; vFade = 11.0; vDir = aDir; gl_Position = projectionMatrix * viewMatrix * w; }`;
export async function setupLwall(scene, U, version) {
  const r = await fetch(new URL(`../patch/gen/patch.frag?v=${version}`, import.meta.url), { cache: 'no-cache' }); if (!r.ok) throw new Error('patch.frag ' + r.status); const frag = await r.text();
  const T = (x, y, z) => [x, z, -y]; const pos = [], nor = [], kind = [], dir = [];
  const quad = (a, b, c, d, n, k, dr = [0, 1, 0]) => { for (const p of [a, b, c, a, c, d]) { pos.push(...T(...p)); nor.push(...T(...n)); kind.push(k); dir.push(...dr); } };
  const { xf, xk, xin, y0, y1, zb, h, hk, gap, rail, post, zc, near } = LWALL, ZB = (y) => zb[0] + zb[1] * y, ZC = (y) => zc[0] + zc[1] * y, N = 8, K = 9;
  // y 方向に通る帯: (xa, 下の面からの高さ da) - (xc, dc)
  const strip = (xa, xc, da, dc, n, k) => quad([xa, y0, ZB(y0) + da], [xa, y1, ZB(y1) + da], [xc, y1, ZB(y1) + dc], [xc, y0, ZB(y0) + dc], n, k);
  strip(xf, xf, 0, h, [1, 0, 0], N);                                   // 長押の表の面
  strip(xf, xin, h, h, [0, 0, 1], N);                                  // 長押の上の面(土壁の中まで)
  strip(xf, xk - 0.006, 0, 0, [0, 0, -1], N);                          // 長押の下の面(鴨居より出ている所)
  strip(xk - 0.006, xk - 0.006, -gap, 0, [1, 0, 0], 3);                // 長押と鴨居の間の溝(暗い)
  strip(xk, xk - 0.006, -gap, -gap, [0, 0, 1], K);                     // 溝の下(鴨居の上の面の見える所)
  strip(xk, xk, -gap - hk, -gap, [1, 0, 0], K);                        // 鴨居の表の面
  strip(xk, xin, -gap - hk, -gap - hk, [0, 0, -1], K);                 // 鴨居の下の面
  for (const [y, n] of [[y0, [0, -1, 0]], [y1, [0, 1, 0]]]) {          // 両端の木口
    quad([xf, y, ZB(y)], [xin, y, ZB(y)], [xin, y, ZB(y) + h], [xf, y, ZB(y) + h], n, N, [1, 0, 0]);
    quad([xk, y, ZB(y) - gap - hk], [xin, y, ZB(y) - gap - hk], [xin, y, ZB(y)], [xk, y, ZB(y)], n, K, [1, 0, 0]); }
  // 手前の隅の柱の下半分: v13 の補修(patch/patch.js)の柱は 1.98m より上だけなので、同じ面のまま長押の上の面まで下ろす(手前の隅の写真のとおり、柱は横木の上まで見える)。脇の土壁も足す
  { const px = -0.037, py = 0.043, zt = 1.985, za = ZB(y0) + h - 0.002;
    quad([px, -0.12, za], [px, py, za], [px, py, zt], [px, -0.12, zt], [1, 0, 0], 2, [0, 0, 1]); quad([xin, py, za], [px, py, za], [px, py, zt], [xin, py, zt], [0, 1, 0], 2, [0, 0, 1]);
    quad([-0.0700, py, za], [-0.0700, 0.40, za], [-0.0700, 0.40, 2.40], [-0.0700, py, 2.40], [1, 0, 0], 0, [1, 0, 0]);
    quad([px, -0.011, 1.978], [0.129, -0.011, 1.978], [0.129, -0.011, 2.415], [px, -0.011, 2.415], [0, 1, 0], 3, [1, 0, 0]); }   // 隅柱の右の暗い隙間を小襖の面の所で塞ぐ(v13 は 12cm 奥まで開いていて、柱の横の面が 16cm 見えて柱が太く見えた。天袋の写真では柱の見える幅は 6〜7cm)。v13 の土壁は下の端がなだらかに消えるので、その前まで上げて塞ぐ
  // 手前の壁の太い鴨居(隅〜x 1.40m): スキャンは隅寄りで表の面がえぐれていたので箱で作り直す。表の面 y 0.068m、下の面 1.705m、上の面は左の壁の横木の上の面と同じ(手前の隅の写真のとおり隅で突き合う)。上の面の奥は土壁
  { const { yf, x1, z0, z1, yw, yu } = near, xa = xk, zn0 = z1 - h, zk1 = zn0 - gap, yk = yf - 0.015, zs = 1.940, xs = -0.037, xn = 1.797;   // x1 = 棚の柱の面(鴨居・横木・砂壁はここで柱に当たる)。xn = 神棚の板(長押は柱の前を通ってここまで)
    // 下: 長押(表の面 yf、高さ h)と、その下の鴨居(2.3cm 引っ込む、高さ z0..zk1)。v38 の途中まで 1 本の箱だった(ユーザー指摘「長押と一体化」)
    quad([xa, yf, zn0], [xn, yf, zn0], [xn, yf, z1], [xa, yf, z1], [0, 1, 0], N, [1, 0, 0]);
    quad([xa, yf, z1], [xn, yf, z1], [xn, yw, z1], [xa, yw, z1], [0, 0, 1], N, [1, 0, 0]);
    quad([xa, yf, zn0], [xn, yf, zn0], [xn, yk - 0.006, zn0], [xa, yk - 0.006, zn0], [0, 0, -1], N, [1, 0, 0]);
    quad([xa, yk - 0.006, zk1], [x1, yk - 0.006, zk1], [x1, yk - 0.006, zn0], [xa, yk - 0.006, zn0], [0, 1, 0], 3, [1, 0, 0]);   // 溝(暗い)
    quad([xa, yk, zk1], [x1, yk, zk1], [x1, yk - 0.006, zk1], [xa, yk - 0.006, zk1], [0, 0, 1], K, [1, 0, 0]);
    quad([xa, yk, z0], [x1, yk, z0], [x1, yk, zk1], [xa, yk, zk1], [0, 1, 0], K, [1, 0, 0]);
    quad([xa, yk, z0], [x1, yk, z0], [x1, yu, z0], [xa, yu, z0], [0, 0, -1], K, [1, 0, 0]);
    quad([xa, yk, z0], [xa, yf, z0], [xa, yf, zk1], [xa, yk, zk1], [1, 0, 0], K, [0, 1, 0]);   // 左の壁の鴨居の表の面を、引っ込んだ手前の鴨居まで延ばす
    quad([xa, yk, z0], [xa, yf, z0], [xa - 0.06, yf, z0], [xa - 0.06, yk, z0], [0, 0, -1], K, [1, 0, 0]);
    // 中: 天袋の戸の下の横木。高さをほかの鴨居と同じ hk に(それまで 7.5cm)
    quad([xs, yw, zs], [x1, yw, zs], [x1, 0.054, zs], [xs, 0.054, zs], [0, 0, -1], K, [1, 0, 0]);
    quad([xs, 0.054, zs], [x1, 0.054, zs], [x1, 0.054, 1.978], [xs, 0.054, 1.978], [0, 1, 0], K, [1, 0, 0]); quad([xs, 0.054, 1.978], [x1, 0.054, 1.978], [x1, -0.020, 1.978], [xs, -0.020, 1.978], [0, 0, 1], K, [1, 0, 0]);
    quad([xa, yu, 1.480], [x1 + 0.03, yu, 1.480], [x1 + 0.03, yu, z0 + 0.03], [xa, yu, z0 + 0.03], [0, 1, 0], 3, [1, 0, 0]);   // 鴨居の下の奥(暗い)
    quad([xs, yw, z1 - 0.004], [x1, yw, z1 - 0.004], [x1, yw, zs + 0.004], [xs, yw, zs + 0.004], [0, 1, 0], 0, [1, 0, 0]);
    // 上: 天袋の戸の上の鴨居は patch/patch.js の箱(KAMOI_Z0..Z1)。ここでは戸の上の黒い框を、襖の右の端から棚の柱まで足す
    quad([0.12, -0.021, 2.385], [x1, -0.021, 2.385], [x1, -0.021, 2.464], [0.12, -0.021, 2.464], [0, 1, 0], 3, [1, 0, 0]);
    { const xa2 = 0.14, xb2 = x1, yk2 = 0.0305, zk0 = 2.4275, zk2 = 2.4645;   // 補修の箱と土壁は x 1.10〜1.36m で消えていくので、その後ろに同じ形を棚の柱まで足す(同じ面だとちらつくので 0.5mm 手前。奥に置くと、消えかけの補修の面が先に深度を書いて細い穴になった)
      quad([xa2, yk2, zk0], [xb2, yk2, zk0], [xb2, yk2, zk2], [xa2, yk2, zk2], [0, 1, 0], 2, [1, 0, 0]);
      quad([xa2, yk2, zk0], [xb2, yk2, zk0], [xb2, 0.0, zk0], [xa2, 0.0, zk0], [0, 0, -1], 2, [1, 0, 0]);
      quad([xa2, yk2, zk2], [xb2, yk2, zk2], [xb2, 0.0255, zk2], [xa2, 0.0255, zk2], [0, 0, 1], 2, [1, 0, 0]);
      quad([xa2, 0.0255, zk2 - 0.003], [xb2, 0.0255, zk2 - 0.003], [xb2, 0.0255, 2.610], [xa2, 0.0255, 2.610], [0, 1, 0], 0, [1, 0, 0]); } }
  { // v39: 天袋の左の端の柱(神棚の板の裏)。スキャンの面: 襖の側 x 1.675m、表 y 0.058m、板は x 1.79m から。鴨居の下の面(1.701m)から廻り縁の下まで。その下はスキャン
    const xp = near.x1, xq = 1.797, yp = 0.058, za = 1.690, zt = 2.572;
    quad([xp, yp, za], [xq, yp, za], [xq, yp, zt], [xp, yp, zt], [0, 1, 0], 6, [0, 0, 1]);
    quad([xp, -0.021, za], [xp, yp, za], [xp, yp, zt], [xp, -0.021, zt], [-1, 0, 0], 6, [0, 0, 1]);
    quad([xp, 0.0435, zt], [xq, 0.0435, zt], [xq, yp, zt], [xp, yp, zt], [0, 0, 1], 6, [1, 0, 0]);
    quad([xq, yp - 0.03, za], [xq, 0.082, za], [xq, 0.082, 2.662], [xq, yp - 0.03, 2.662], [-1, 0, 0], 6, [0, 0, 1]);   // 柱と神棚の板の間(スキャンの板は y 0.08m から)
    // 廻り縁 2 段(補修の廻り縁は x 1.10〜1.36m で消えていく)を x 1.0m から板まで。0.5mm 手前
    const xr = 1.000;
    for (const [yr, ybk, zr0, zr1] of [[0.0435, 0.0255, 2.572, 2.612], [0.0565, 0.0435, 2.610, 2.662]]) {
      quad([xr, yr, zr0], [xq, yr, zr0], [xq, yr, zr1], [xr, yr, zr1], [0, 1, 0], 2, [1, 0, 0]);
      quad([xr, yr, zr0], [xq, yr, zr0], [xq, ybk, zr0], [xr, ybk, zr0], [0, 0, -1], 2, [1, 0, 0]); } }
  quad([-0.0712, 0.043, 1.900], [-0.0712, 0.140, 1.900], [-0.0712, 0.140, 2.662], [-0.0712, 0.043, 2.662], [1, 0, 0], 0, [0, 1, 0]);   // v40: 手前の左の隅、隅柱の脇の砂壁(スキャンの切れ端を捨てた後ろ)
  { // v40: 奥の壁(障子の面)の間の柱。スキャンの面: 表 y 3.569m、x 1.665〜1.772m。大きい鴨居の上(2.146m)から廻り縁の下まで
    const xa = 1.665, xb = 1.772, yf2 = 3.569, yb2 = 3.640, zt = ZC(yf2) - 0.090;
    quad([xa, yf2, 2.146], [xb, yf2, 2.146], [xb, yf2, zt], [xa, yf2, zt], [0, -1, 0], 6, [0, 0, 1]);
    quad([xa, yf2, 2.146], [xa, yb2, 2.146], [xa, yb2, zt], [xa, yf2, zt], [-1, 0, 0], 6, [0, 0, 1]);
    quad([xb, yf2, 2.146], [xb, yb2, 2.146], [xb, yb2, zt], [xb, yf2, zt], [1, 0, 0], 6, [0, 0, 1]); }
  { // v41: 左の壁(ガラス戸面)の砂壁を平らな面で。長押の表(-0.027)から全長 45mm 奥の平らな面(14:27 の指示。それまでは奥へ 2.8mm/m 傾けていた)
    const P = (y) => -0.072, T = (y) => ZB(y) + h - 0.010, ya = 0.043, yb = 3.556;
    quad([P(ya), ya, T(ya)], [P(yb), yb, T(yb)], [P(yb), yb, ZC(yb)], [P(ya), ya, ZC(ya)], [1, 0, 0], 0, [0, 1, 0]);
    // 間の柱(スキャン: 表 x -0.033m、y 1.742〜1.855m)。長押の上の面から廻り縁の下まで
    const pa = 1.742, pb = 1.855, px = -0.037 /* v45: 廻り縁の下の段・隅柱とツライチ。スキャンは -0.033 */, zt = (y) => ZC(y) + rail.lo[0] + 0.004;
    quad([px, pa, T(pa)], [px, pb, T(pb)], [px, pb, zt(pb)], [px, pa, zt(pa)], [1, 0, 0], 6, [0, 0, 1]);
    quad([px, pa, T(pa)], [-0.095, pa, T(pa)], [-0.095, pa, zt(pa)], [px, pa, zt(pa)], [0, -1, 0], 6, [0, 0, 1]);
    quad([px, pb, T(pb)], [-0.095, pb, T(pb)], [-0.095, pb, zt(pb)], [px, pb, zt(pb)], [0, 1, 0], 6, [0, 0, 1]); }
  // 網を吊っている丸棒(y 0.10〜0.95m)。スキャンは縄の間で切れ切れだったので角棒で通す。縄と結び目はスキャンのまま前に残る
  { const ra = 0.10, rb = 0.95, zr = (y) => 1.760 + 0.012 * y, xa = -0.007, xb = 0.009, r = 0.008;
    quad([xb, ra, zr(ra) - r], [xb, rb, zr(rb) - r], [xb, rb, zr(rb) + r], [xb, ra, zr(ra) + r], [1, 0, 0], 2);
    quad([xa, ra, zr(ra) + r], [xa, rb, zr(rb) + r], [xb, rb, zr(rb) + r], [xb, ra, zr(ra) + r], [0, 0, 1], 2);
    quad([xa, ra, zr(ra) - r], [xa, rb, zr(rb) - r], [xb, rb, zr(rb) - r], [xb, ra, zr(ra) - r], [0, 0, -1], 2); }
  quad([-0.0740, y0, ZB(y0) + h], [-0.0788, 1.745, ZB(1.745) + h], [-0.0788, 1.745, ZC(1.745) - 0.04], [-0.0740, y0, ZC(y0) - 0.04], [1, 0, 0], 0, [1, 0, 0]);   // 押し戻したスキャンの土壁の裏当て(裂け目を塞ぐ)
  // 長押の上の土壁: スキャンの壁の面の 4mm 奥に平らな面を置く。スキャンの壁が抜けている所(スピーカーの下、溶けた縁を捨てた跡)でだけ見える。間の柱(y 1.74〜1.86)で壁の面が変わる
  quad([-0.088, 3.28, 1.93], [-0.088, y1, 1.93], [-0.088, y1, 2.10], [-0.088, 3.28, 2.10], [1, 0, 0], 0, [1, 0, 0]);   // 騒音計の右: 破片を捨てた跡の土壁
  for (const [ya, yb, xw, xv] of [[y0, 1.745, -0.0735, -0.0782], [1.855, y1, -0.090, -0.090]]) quad([xw, ya, ZB(ya) + h - 0.004], [xv, yb, ZB(yb) + h - 0.004], [xv, yb, ZB(yb) + h + 0.080], [xw, ya, ZB(ya) + h + 0.080], [1, 0, 0], 0, [1, 0, 0]);
  // 廻り縁 2 段(天井からの差 dz0..dz1)。面は奥へ向かって壁側へ寄る
  // 手前の端(y 1.00m)は v13 の補修の廻り縁の面(x -0.028m)に合わせ、間の柱(y 1.75m)までにスキャンの線へ寄せる(段を作らない)
  { // v39: 奥の壁(障子の面)。砂壁は大きい鴨居(板。表の面 y 3.556)から 35mm 奥(ユーザー実測)。左の間(隅柱〜間の柱)の砂壁と、廻り縁 2 段(隅柱から x 2.42m まで。その先は補修の廻り縁)
    const yp = 3.591, xa = -0.037, xm = 1.665, xe = 2.420, y1r = 3.5555 /* v65: 隅柱の面・板の表(3.556)とツライチ(補修の廻り縁と重なる所のちらつきを避けて 0.5mm だけ手前)。それまで 3.5535 */, y2r = 3.5405;
    quad([xa, yp, 2.146], [xm, yp, 2.146], [xm, yp, ZC(yp)], [xa, yp, ZC(yp)], [0, -1, 0], 0, [1, 0, 0]);
    quad([xa, yp, 2.146], [xm, yp, 2.146], [xm, 3.640, 2.146], [xa, 3.640, 2.146], [0, 0, -1], 0, [1, 0, 0]);
    for (const [yr, d0, d1] of [[y1r, -0.090, -0.050], [y2r, -0.052, 0]]) {
      quad([-0.045, yr, ZC(yr) + d0], [xe, yr, ZC(yr) + d0], [xe, yr, ZC(yr) + d1], [-0.045, yr, ZC(yr) + d1], [0, -1, 0], 2, [1, 0, 0]);
      quad([-0.045, yr, ZC(yr) + d0], [xe, yr, ZC(yr) + d0], [xe, yp, ZC(yp) + d0], [-0.030, yp, ZC(yp) + d0], [0, 0, -1], 2, [1, 0, 0]); } }
  const XL = (y) => rail.xu[0] + rail.xu[1] * y, YJ = 1.750, XU = (y) => y >= YJ ? XL(y) : rail.xj + (XL(YJ) - rail.xj) * (y - rail.y0) / (YJ - rail.y0);
  const railY = (off, dz0, dz1) => { seg(off, dz0, dz1, rail.y0, YJ, true); seg(off, dz0, dz1, YJ, rail.y1, false); };
  const seg = (off, dz0, dz1, ra, rb, cap) => { const xa = XU(ra) - off, xb = XU(rb) - off;
    quad([xa, ra, ZC(ra) + dz0], [xb, rb, ZC(rb) + dz0], [xb, rb, ZC(rb) + dz1], [xa, ra, ZC(ra) + dz1], [1, 0, 0], 2);
    quad([xa, ra, ZC(ra) + dz0], [xb, rb, ZC(rb) + dz0], [xin - 0.02, rb, ZC(rb) + dz0], [xin - 0.02, ra, ZC(ra) + dz0], [0, 0, -1], 2);
    if (off === 0 || dz1 > 0) quad([xa - 0.004, ra, ZC(ra) - 0.006], [xb - 0.004, rb, ZC(rb) - 0.006], [xb + 0.013, rb, ZC(rb) - 0.006], [xa + 0.013, ra, ZC(ra) - 0.006], [0, 0, -1], 2);   // 天井の端のすき間(天井が 8mm より下がっている所を捨てている)を塞ぐ細い面
    if (cap) quad([xa, ra, ZC(ra) + dz0], [xin - 0.02, ra, ZC(ra) + dz0], [xin - 0.02, ra, ZC(ra) + dz1], [xa, ra, ZC(ra) + dz1], [0, -1, 0], 2, [1, 0, 0]); };
  railY(0, rail.up[0], rail.up[1]); railY(rail.step, rail.lo[0], rail.lo[1]);
  quad([-0.030, rail.y0, ZC(rail.y0) + 0.004], [-0.030, 3.600, ZC(3.600) + 0.004], [0.320, 3.600, ZC(3.600) + 0.004], [0.320, rail.y0, ZC(rail.y0) + 0.004], [0, 0, -1], 2);   // v43: 天井板の端の当て板(スキャンの天井より 4mm 上。白いちぎれを捨てた穴からだけ見える)
  // 隅の柱: 奥の壁の左の端に立つ。見えるのは手前を向いた面(奥の壁の濃い茶の板の表の面と同じ y)と、板より上の右の面。長押の上の面から廻り縁の下まで
  { const { xl, xr, y, yb, zboard } = post, za = ZB(y) + h - 0.002, zt = ZC(y) + rail.lo[0] + 0.002;
    quad([xl, y, za], [-0.047, y, za], [-0.047, y, zboard], [xl, y, zboard], [0, -1, 0], 6, [0, 0, 1]);   // v65: 板の高さでは、板の左の端(x -0.047 = board.json x0。稜 -0.037 を 10mm 越える)から左だけ
    quad([xl, y, zboard], [xr, y, zboard], [xr, y, zt], [xl, y, zt], [0, -1, 0], 6, [0, 0, 1]);
    quad([xr, y, za], [xr, yb, za], [xr, yb, zt], [xr, y, zt], [1, 0, 0], 6, [0, 0, 1]);
  }   // v65: 足もとの面(長押・鴨居の端と板の間)は外した。板が柱の稜を越えて来るので、長押・鴨居は板の表に突き当たる
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
  const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); dummy.needsUpdate = true;
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: frag, side: THREE.DoubleSide, uniforms: { ...U, uMap: { value: dummy }, uMask: { value: dummy }, uBake: { value: dummy }, uBakeRect: { value: new THREE.Vector4(0, 0, 1, 0) } } });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'lwall'; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, info: LWALL };
}
