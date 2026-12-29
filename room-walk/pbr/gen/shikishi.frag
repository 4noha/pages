// PBR 版の部屋。自作(Matsynth のコードは使っていない)。
//   元のテクスチャから焼き込みの明るさのむらを割って消し(デライト)、土壁と淡い木は接写写真の色へ置き換え、
//   その上で天井灯 1 個 + 環境光を計算し直す。土壁の粒は法線の凹凸、つやは粗さで出す。塗り分けは事前に作ったマスク画像(pbr/make_maps.py)。
precision highp float;
#define PATCH
#define SHIKISHI
uniform highp sampler2D uMap, uMask;
uniform sampler2D uMask2;   // 濃い色の横木・鴨居・長押(v27。正面図で横に 30cm 以上続く帯として形で決めた分。pbr/make_maps.py)
uniform vec3 uLamp, uCam;
uniform vec4 uLP;                 // 灯りの強さ, 環境光, 回り込み, 距離の下駄
uniform float uDelight, uLight, uRecolor, uDebug, uPatch, uBoard, uKamoi, uShelf, uShelf3, uShoji3, uSite, uLcd, uLwall, uDoorLow, uShN;
uniform vec3 uShO[4], uShU[4], uShV[4];   // 色紙の四角(左上の角、右への辺、下への辺。部屋の座標)
uniform highp sampler2D uDeskTex, uDeskKeep; uniform vec4 uDeskRect; uniform vec3 uDeskPlane; uniform vec3 uDeskUv; uniform float uDesk;   // 大きい机の天板: 木目の画像、塗り分け、四角(x0, y0, 幅, 奥行き)、平面、(左右を返す, 上下を返す, 縦の縮み)
uniform highp sampler2D uWoodD, uWoodN; uniform float uWood;   // 木部の細部(v25): 接写から作った「細部の倍率」と「法線・つや」。pbr/make_wood_tile.py
uniform vec3 uGlow[3];               // 補修したライトの光る面の位置(部屋の座標)。補修を切ると使わない
in vec3 vRoom, vN; in vec2 vUv;
#ifdef SHIKISHI
uniform float uShGold;   // 1 = 3 枚の色紙(金の塗りに角度で変わるつやを足す。v57)、0 = 左の一部だけの色紙
uniform highp sampler2D uShTex;   // 色紙 3 枚を並べた絵(v26。shikishi/make_shikishi.py)
#endif
#ifdef PATCH
uniform highp sampler2D uBake; uniform vec4 uBakeRect;   // 天井板の絵と、その範囲(x0, y0, 大きさ)
in float vKind, vFade; in vec3 vDir;
#endif
// 補修する角の寸法(スキャンの無傷な所から測った値。patch/patch.js と同じ)
const float P_XW = -0.065, P_YW = 0.02, P_ZC = 2.662;
out vec4 fragColor;
#define GN_UNIT 3.1
// 共通の雑音(自作。Matsynth のコードは使っていない)
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0; }
// 勾配雑音。平均 0、標準偏差がおよそ 1 になるように倍率を掛けてある(倍率は fit/calib で実測して合わせた)
float gn(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(h22(i), f), b = dot(h22(i + vec2(1, 0)), f - vec2(1, 0)), c = dot(h22(i + vec2(0, 1)), f - vec2(0, 1)), d = dot(h22(i + vec2(1, 1)), f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * GN_UNIT;
}
// 波長 lam(m) の帯。1 画素の幅 px より細かい帯は平均(0)に溶かす
float band(vec2 p, float lam, float px) { return gn(p / lam + lam * 9173.0) * (1.0 - smoothstep(0.35, 0.9, px / lam)); }
vec3 to_srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }

const vec3 Yw = vec3(0.2126, 0.7152, 0.0722);
const vec3 P_ALB = vec3(0.5610, 0.3520, 0.1430);       // 土壁: 接写 closeup_wall.png の色
const vec3 N_TINT = vec3(1.0), K_TINT = vec3(1.0);   // 長押・鴨居の色: 柱・廻り縁(種類 2)と同じ(2026-12-27 の指示。写真の比に合わせた橙は (0.745, 0.560, 0.100) / (0.603, 0.403, 0.053) だった)
const float P_REF = 0.6587;            // 焼き込みテクスチャの壁の明るさの中央値
const vec3 W_GAIN = vec3(1.2278, 0.7412, 0.4038);     // 淡い木: 接写 closeup_wood_door.png の長押の色 ÷ 同じ木(ガラス戸の框)が映像で写っていた色。掛けると映像の色のくせが抜ける
const float W_LUM = 0.3996;            // 接写の長押の明るさ
float irr(vec3 Lv, vec3 N, float useN) {
  float d2 = dot(Lv, Lv), ndl = dot(N, Lv) / sqrt(d2);
  float down = mix(0.30, 1.0, smoothstep(-0.25, 0.05, Lv.z / sqrt(d2)));          // 天井灯は主に下を照らす。灯りより上(天井)へは弱く
  return uLP.y + uLP.x * down * mix(0.75, max((ndl + uLP.z) / (1.0 + uLP.z), 0.0), useN) / (d2 + uLP.w);
}
void main() {
  // v47: ガラス戸の下側(door/door.js)。横木より下の、戸の面とその奥にあるスキャン(ぼけた戸の面・敷居)を捨てる。戸の手前の物は残す
#ifndef PATCH
  if (uDoorLow > 0.5 && vRoom.x > -0.300 && ((vRoom.y > 0.092 && vRoom.y < 3.615 && vRoom.z < 0.336 + 0.0188 * vRoom.y
      && vRoom.x < (vRoom.y > 2.720 && vRoom.y < 2.980 ? -0.045 : (vRoom.y < 1.005 ? -0.036 : vRoom.y < 1.785 ? -0.079 : vRoom.y < 2.720 ? -0.051 : -0.081) + (vRoom.z < 0.060 + 0.0188 * vRoom.y ? 0.018 : 0.006)))
      || (vRoom.y > 0.105 && vRoom.y < 3.625 && vRoom.x < 0.001 && vRoom.z > -0.0365 + 0.0155 * vRoom.y && vRoom.z < -0.0195 + 0.0155 * vRoom.y)
      || (vRoom.y > 0.105 && vRoom.y < 3.615 && vRoom.z < 0.600 && vRoom.x < (vRoom.y < 1.005 ? -0.070 : vRoom.y < 1.785 ? -0.113 : vRoom.y < 2.720 ? -0.085 : -0.115)))) discard;   // door.js の cutScan と同じ式。2 つ目は敷居の所の床(v50)
#endif
  float dk = 0.0;                                                                                     // 机の天板(木目の面)なら 1
#ifdef DESK
  // 机の天板に張る面: 渡された木目の画像。デライトも色合わせも掛けず(きれいな画像に、スキャンの照り返しのむらを戻さないため)、灯りの計算だけ部屋と同じ
  vec2 dm = (vRoom.xy - uDeskRect.xy) / uDeskRect.zw;
  vec2 tuv = vec2(mix(dm.x, 1.0 - dm.x, uDeskUv.x), 0.5 + (mix(dm.y, 1.0 - dm.y, uDeskUv.y) - 0.5) * uDeskUv.z);   // 縦横とも同じ縮尺(引き伸ばさず、縦を 1% ほど切る)
  vec4 photo = vec4(texture(uDeskTex, tuv).rgb, smoothstep(0.10, 0.60, texture(uDeskKeep, dm).r)); vec3 mk = vec3(0.0, 0.0, 127.0 / 255.0), c = photo.rgb; dk = 1.0;
  if (uDesk < 0.5 || photo.a < 0.004) discard;
#elif defined(PATCH)
  // 補修用の面: 種類ごとに「写真の色」と塗り分けを作り、あとは部屋と同じ計算に流す
  vec4 photo = vec4(vec3(P_REF), 1.0); vec3 mk = vec3(1.0, 0.0, 127.0 / 255.0);                       // 0: 土壁
  if (vKind > 0.5 && vKind < 1.5) { photo.rgb = texture(uBake, clamp((vRoom.xy - uBakeRect.xy) / uBakeRect.z, 0.002, 0.998)).rgb; mk = vec3(0.0, 1.0, 127.0 / 255.0); }   // 1: 天井板(無傷な側から写した絵)
  else if ((vKind > 1.5 && vKind < 2.5) || vKind > 7.5) {                                             // 8: 長押、9: 鴨居(v34。種類 2 と同じ計算に、写真から決めた色を掛ける)。2: 廻り縁・柱・鴨居(淡い木。色はスキャンの柱の中央値、木目は計算)
    float al = dot(vRoom, vDir); vec3 ac = vRoom - al * vDir; float u = (ac.x + ac.y + ac.z) * 520.0 + 2.2 * gn(vec2(al * 5.0, (ac.x + ac.y + ac.z) * 30.0));
    float ln = smoothstep(0.55, 1.0, abs(fract(u) - 0.5) * 2.0) * (0.5 + 0.5 * gn(vec2(al * 2.0, floor(u) * 7.3)));
    photo.rgb = vec3(0.424, 0.365, 0.263) * mix((1.0 - 0.16 * ln) * (1.0 + 0.10 * gn(vec2(al * 3.0, u * 0.13))), 0.973, uWood); mk = vec3(0.0, 1.0, 127.0 / 255.0); }
  else if (vKind > 5.5) { float al = vRoom.z, u = vRoom.y * 95.0 + 2.6 * gn(vec2(al * 2.2, vRoom.y * 9.0));                         // 6: 欄間の間の柱。色と塗り分けはほかの柱(種類 2 = スキャンの柱の中央値)と同じ。スキャンの柱は木目がほとんど写っていないので、木目はごく薄く
    float ln = smoothstep(0.6, 1.0, abs(fract(u) - 0.5) * 2.0);
    photo.rgb = vec3(0.424, 0.365, 0.263) * mix((1.0 - 0.04 * ln) * (1.0 + 0.03 * gn(vec2(al * 1.5, vRoom.y * 20.0))), 1.0, uWood); mk = vec3(0.0, 1.0, 127.0 / 255.0); }
  else if (vKind > 3.5) { photo.rgb = vec3(0.022, 0.021, 0.022); mk = vec3(0.0, 0.0, 127.0 / 255.0); }                                     // 4: (未使用)
  else if (vKind > 2.5) { photo.rgb = vec3(0.010, 0.009, 0.008); mk = vec3(0.0, 0.0, 127.0 / 255.0); }                                     // 3: 柱と襖の間の暗いすき間
  float fn = 0.05 * gn(vRoom.xy * 9.0 + vRoom.z * 7.0);
  photo.a = 1.0 - smoothstep(1.10 + fn, 1.36 + fn, max(vRoom.x, vRoom.y));                             // 外側はスキャンへなだらかに戻す(境い目は不ぞろいに)
  float fx = smoothstep(2.15 + fn, 2.35 + fn, vRoom.x), fz = smoothstep(2.04, 2.20, vRoom.z);
  if (vFade > 13.5) photo.a = fz;                                                                      // 14: 右奥の角の柱(下へ消える)
  else if (vFade > 12.5) photo.a = fx;                                                                 // 13: 奥の壁の廻り縁(横へ消える)
  else if (vFade > 11.5) photo.a = 1.0;                                                                // 12: 奥の壁の土壁(柱から角まで、下の横木まで)
  else if (vFade > 10.5) photo.a = 1.0;                                                                // 11: 右の壁(欄間の上)
  else if (vFade > 9.5) photo.a = max(1.0 - smoothstep(1.10 + fn, 1.36 + fn, vRoom.y), smoothstep(2.10 + fn, 2.35 + fn, vRoom.x));   // 10: 天井(手前の帯と右の帯)
  else if (vFade > 2.5) photo.a *= 1.0 - smoothstep(0.36 + fn, 0.50 + fn, vRoom.x);   // 戸の上框: 横へ消える
  else if (vFade > 1.5) photo.a *= (1.0 - smoothstep(0.24 + fn, 0.34 + fn, vRoom.y)) * smoothstep(1.98, 2.05, vRoom.z);   // 柱の脇: 奥と下へ消える
  else if (vFade > 0.5) photo.a *= smoothstep(2.22 + fn, 2.36 + fn, vRoom.z);
#ifdef SHIKISHI
  photo = texture(uShTex, vUv); mk = vec3(0.0, 0.0, 127.0 / 255.0);                    // 色紙(v26): 写真から切り出した絵。塗り分けは「その他」(デライトも色合わせも掛けない)
#endif
  if (photo.a < 0.004) discard;
  vec3 c = photo.rgb;
#else
  // v53: 色紙の絵の内側(縁から 1.5% 内)で、絵の面の 4mm 奥から 9cm 手前までにあるスキャンは描かない(下から見上げると絵にかぶるかす)。黒い物(色紙立て)と、サウンドバーのある範囲は残す。色紙のまわりは触らない
  for (int i = 0; i < 4; i++) { if (float(i) >= uShN) break; vec3 sd = vRoom - uShO[i], sn = normalize(cross(uShV[i], uShU[i])); if (sn.x < 0.0) sn = -sn;
    float sa = dot(sd, uShU[i]) / dot(uShU[i], uShU[i]), sb = dot(sd, uShV[i]) / dot(uShV[i], uShV[i]), sh = dot(sd, sn);
    if (sa > 0.015 && sa < 0.985 && sb > 0.015 && sb < 0.985 && sh > -0.004 && sh < 0.090 && !(vRoom.y < 2.630 && vRoom.z < 1.950)) { vec3 spc = texture(uMap, vUv).rgb; if (max(spc.r, max(spc.g, spc.b)) > 0.25) discard; } }
  if (uShelf3 > 0.5) {                                                                               // v85/v89: 立体版の書棚(shelf3d/)を出しているときは、天板と上に載っている物・右の側板も立体版の方を使う。範囲は shelf3d/build_blender.py の in_volume() と同じ
    vec3 r = vRoom;                                                                                  //   v89: v85 は段の右側(低い箱の天板の上)と、奥 3.595〜3.625・天板から 33cm より上を捨てておらず、前のスキャンのピカチュウの耳や背中が二重に見えていた
    if (r.x > 0.700 && r.x < 2.124 && r.y > 3.33 && r.y < 3.625) { float xi = clamp(r.x, 0.76, 2.084), top = xi < 1.530 ? 0.755 : xi < 1.718 ? 0.798 : xi < 1.906 ? 0.534 : 0.271;
      bool post = r.y > 3.595 && ((r.x > 0.82 && r.x < 0.90) || (r.x > 1.68 && r.x < 1.78));          // 障子の縦の太い桟(y 3.60 まで手前に出ている)は残す
      if (r.z >= top - 0.012 && r.z < top + 0.45 && !post) { bool keep = false;
        if (r.y > 3.595) { vec3 pc = texture(uMap, vUv).rgb; float mx = max(pc.r, max(pc.g, pc.b)), mn = min(pc.r, min(pc.g, pc.b)); keep = mx > 0.45 && (mx - mn) < 0.18 * mx && !(r.x > 1.906 && r.z < top + 0.12); }   // v98: 右端の低い段のすぐ上は残さない(前のスキャンのカードのへりが白くて紙と見分けられず、帯になって残っていた)   // 奥の 3cm は、障子紙(明るくて色が薄い)なら残す。紙が手前へふくらんだ所に穴をあけない
        if (!keep) discard; } }                                         // 奥は障子の面(y 3.64 前後)の 1.5cm 手前まで
    if (r.x >= 2.094 && r.x < 2.124 && r.y > 3.405 && r.y < 3.600 && r.z > 0.060 && r.z < 0.259) discard;   // 右端の箱の側板の外側の皮
    if (r.x > 1.916 && r.x < 2.124 && r.y >= 3.595 && r.y < 3.670 && r.z > 0.035 && r.z < 0.391) discard;   // v115: 右端の低い箱の奥(障子との間 約 8cm)は何もない空間。箱の天板の高さに張っていたスキャンの膜と切れ端を捨てる
    if (uShoji3 > 0.5 && r.x > 1.753 && r.x < 2.541 && r.z > (r.y > 3.672 ? 0.012 : 0.035) && r.z < 1.7175 && r.y > 3.650 && r.y < 3.760) discard;   // v117: 右から 2 枚目の障子の内側(縦がまちの間、上の横がまちの下)は、平らに作り直した障子(shelf3d/make_shoji_panel.py。絵はスキャンのまま)に置き換える。作り直した方が読めたときだけ(uShoji3)
  }
  if (uShelf > 0.5) {                                                                                // v34: 書棚。箱の中(表の面の少し手前から箱の奥まで、天板のすぐ下まで)のスキャンを捨てて、写真を貼った平らな面(shelf/shelf.js)に置き換える。天板と、上に載っている物は捨てない
    vec3 r = vRoom;
    float xr = r.z < 0.271 + 0.012 ? 2.094 : r.z < 0.534 + 0.012 ? 1.906 : 1.718;                     // 右の端(段になっている)
    if (r.x > (r.y < 3.41 ? (r.z < 0.375 ? 0.772 : 0.752) : 0.740) && r.x < xr + 0.012 && r.y > 3.26 && r.y < 3.645 && r.z < 0.790) {                // 側面の板は 1.2cm 外まで捨てて、平らな面に置き換える
      float xi = clamp(r.x, 0.76, xr - 0.01), top = xi < 1.530 ? 0.755 : xi < 1.718 ? 0.798 : xi < 1.906 ? 0.534 : 0.271;   // 段ごとの天板の高さ
      float yf = r.x < 1.272 ? (r.z < 0.375 ? 3.270 : 3.365) : 3.405;                                 // どこから捨てるか: 左の下の段は立て掛けた物が 13cm 手前まで出ている。ほかは表の面の 6cm 手前から
      bool floorLike = r.z < 0.060 && normalize(vN).z > 0.7;                                          // 床(じゅうたん)は捨てない
      bool outer = r.x > xr || r.x < 0.752;                                                          // 側面の外の 1.2cm は、障子のそば(奥の 4.5cm)を残す。そこを捨てると、障子との間のスキャンの抜けが見える
      if (r.z < top - 0.012 && !floorLike && r.y > yf && !(outer && r.y > 3.600)) discard;
    }
  }
  if (uLcd > 0.5 && vRoom.x < 0.150) {                                                                                  // v37: 左の壁の液晶サイネージと騒音計。画面が抜けて枠がぎざぎざのスキャンを捨てて、平らな箱(lcd/lcd.js)に置き換える
    vec3 r = vRoom;                                                                                 // 左の壁から 15cm までだけ(2026-12-27: この範囲の指定が抜けていて、右の壁に掛かったシャツまで捨てていた)
    if (r.y > 2.607 && r.y < 3.353 && r.z > 1.604 && r.z < 1.852) {                                  // 液晶: 箱の外形より 1〜2cm 広く。下に垂れているケーブルと、上の色紙の留め具は残す
      bool inside = r.y > 2.629 && r.y < 3.341 && r.z > 1.632 && r.z < 1.844;
      if (r.x > (inside ? -0.014 : r.z < 1.632 ? -0.022 : 0.002)) discard;                                                  // 箱の中は横木の面まで、まわりは横木の面より手前に出ている枠の切れ端だけ
    }
    if (r.y > 2.607 && r.y < 3.372 && r.z > 1.585 && r.z < 1.730 && r.x > -0.095) {                  // 高さは横木の下の面まで(箱の裏と戸の間に見える)                  // 液晶の下の縁から戸まで伸びた暗い板状のごみ。戸の木(黄・茶)と白いケーブルは色で残す
      vec3 pc = texture(uMap, vUv).rgb; bool woodc = pc.r > 1.25 * pc.b && pc.r > 0.25;
      if (!woodc && ((pc.b > 0.80 * pc.r && max(pc.r, max(pc.g, pc.b)) < 0.60) || abs(vN.z) > 0.40)) discard;   // 暗い青・灰の切れ端と、水平に広がった面(画面の映り込みが貼られた白・緑の切れ端)
    }
    if (r.y > 2.607 && r.y < 3.372 && r.z > 1.50 && r.z <= 1.585 && r.x > -0.095) { vec3 pc = texture(uMap, vUv).rgb; if (pc.b > 1.12 * pc.r && pc.b > 1.02 * pc.g) discard; }   // その下に垂れた青い切れ端(ケーブルは黒・白なので残る)
    { vec2 q = vec2(r.y - 3.2015, r.z - 1.9460); float mu = q.x * 0.99756 + q.y * 0.06976, mv = -q.x * 0.06976 + q.y * 0.99756;   // 騒音計: 箱と同じ傾き(右上がり 4 度)の枠で捨てる
      if (abs(mu) < 0.122 && mv > -0.062 && mv < 0.092 && r.x > -0.052) discard;                     // 白い箱と、上・右へにじんだ白い面。下の留め具は残す
      if (r.y > 3.048 && r.y < 3.368 && mv > -0.062 && r.z < 2.074 && r.x > -0.0795 && (r.y < 3.325 || r.z > 1.960)) discard; }   // 箱のまわりと裏: 影と白がにじんだ面。裏は平らな土壁(lcd/lcd.js の WALL)で覆う。右下の白いケーブルは残す
  }
  if (uLwall > 0.5 && (vRoom.x < 0.060 || (vRoom.x < 0.310 && vRoom.z > 2.55) || (vRoom.y < 1.090 && vRoom.x < 1.800 && (vRoom.y < 0.125 || vRoom.z > 2.55)) || (vRoom.y > 3.50 && vRoom.x < 2.43 && vRoom.z > 2.14))) {                                                             // v38: 左の壁(ガラス戸側)の長押・鴨居・廻り縁・隅の柱。溶けたスキャンを捨てて、まっすぐな角材(lwall/lwall.js)に置き換える
    vec3 r = vRoom; float zb = 1.691 + 0.017 * r.y /* スキャンの下の面。作り直した鴨居の下の面はこの 8.5mm 上 */, zc = 2.660 + 0.0098 * r.y, xu = -0.0045 - 0.0066 * r.y;   // 長押の下の面、天井、廻り縁の上の段の面
    bool netz = r.y < 0.970 && r.z < zb + 0.085;                                                    // 手前の区間の鴨居の高さ: 網と棒が面に貼り付いて手前(x 0 付近)へ出ている
    if (r.y > 0.060 && r.y < 3.5565 && r.x > -0.125 && r.z > zb + 0.004 && r.z < zb + 0.195 && r.x < (r.y < 0.970 ? 0.004 : -0.012) && !(r.y < 0.970 && r.x > -0.015 && r.z < 1.752 + 0.012 * r.y) && (r.z < zb + 0.164 || r.x > (r.y < 1.80 ? -0.042 : -0.072))) {   // 上の 3cm は、長押の上の縁が丸まってはみ出した分(土壁の面より手前だけ)
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b)), pmn = min(pc.r, min(pc.g, pc.b));
      bool thing = (pmx - pmn) < (pmx > 0.50 ? 0.10 : 0.22) * pmx || pc.b > (pmx > 0.50 ? 0.95 : 0.92) * pc.r || pc.g > 1.02 * pc.r;   // 明るい所は厳しく(スキャンの長押の白っぽい照り返しを物と間違えない)
      if (netz) thing = (pmx > 0.68 && (r.z < zb + 0.0605 || pc.b > 0.77 * pc.r)) || (pmx < 0.25 && pc.b > 0.80 * pc.r) || pc.g > 1.02 * pc.r;        // 網の間に見える面は灰色がかった木なので、白い物(縄・棒・鉤)・黒い物(カメラ)・緑(植物)だけ残す
      if (pmx < 0.35 && r.y > 1.20 && r.y < 2.40 && r.z < zb + 0.036) thing = false;                    // スピーカーの下から長押へ流れた黒い面(影)              // 載っている物・掛かっている物(黒・白・灰・青・緑寄り)は残す。木と土壁は黄〜茶
      if (r.y > 2.575 && r.y < 3.360 && r.z < 1.852) thing = false;                                  // 液晶の裏は見えないので、枠の切れ端も捨てる
      if (!thing) discard;
    }
    if (r.y > -0.130 && r.y < 0.360 && r.x > -0.0625 && r.x < (r.z > 1.9385 && r.z < 1.990 ? 0.075 : 0.030) && r.z > zb + 0.150 && r.z < 2.010 && (r.y > (r.x > -0.040 && r.z > 1.9385 ? 0.020 : 0.043) || r.x < -0.040)) {   // 手前の隅: 柱の下半分と、その脇の土壁の前に溶け出したスキャンの塊
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b));
      if (!(pmx > 0.80 && pc.b > 0.90 * pc.r)) discard;                                 // 白い紐は残す
    }
    if (r.x > -0.030 && r.x < 1.675 && r.y > (r.z > 1.9385 ? 0.004 : -0.130) && r.y < 0.110 && r.z > 1.692 && r.z < 1.9815 && (r.x > 0.0 || r.y < 0.068)) {   // 手前の壁の太い鴨居と、その上の土壁の帯
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b)), pmn = min(pc.r, min(pc.g, pc.b));
      if (!((pmx > 0.78 && pc.b > 0.86 * pc.r) || (r.x > 1.300 && r.y > (r.x > 1.490 && r.x < 1.640 ? 0.064 : 0.085) && pmx < 0.24 && pc.b > 0.80 * pc.r))) discard;
    }
    if (r.x > -0.030 && r.x < 1.675 && r.y > -0.060 && r.y < 0.110 && r.z > 1.650 && r.z <= 1.692 && (r.x > 0.0 || r.y < 0.068)) {   // 鴨居の下に垂れたスキャンの木色の切れ端(カーテンと暗い所は残す)
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b));
      if (!((pmx > 0.60 && pc.b > 0.80 * pc.r) || (r.x > 1.300 && r.y > (r.x > 1.490 && r.x < 1.640 ? 0.064 : 0.085) && pmx < 0.24 && pc.b > 0.80 * pc.r))) discard;                   // 白いケーブルと、表に付いた黒い物だけ残す
    }
    if (r.y > -0.030 && r.y < 0.090 && r.z > 2.392 && r.z < 2.566 && r.x > (r.z < 2.429 ? 0.129 : 1.000) && r.x < 1.675) discard;   // 天袋の戸の上: 黒い框のぎざぎざ(全幅)と、x 1.0m から棚の柱までの荒れた鴨居・土壁(補修の箱と土壁が後ろにある)
    if (r.y > 3.500 && r.y < 3.700 && r.x > -0.015 && r.x < 2.420 && r.z > 2.660 + 0.0098 * r.y - 0.105 && r.z < 2.660 + 0.0098 * r.y - 0.010) discard;   // v39: 奥の壁(障子の面)の左の間の廻り縁(荒れたスキャン)。角材 2 段に置き換える
    if (r.x >= 1.675 && r.x < (r.y < 0.066 ? 1.795 : 1.786) && r.y > -0.030 && r.y < (r.z < 1.885 ? 0.115 : 0.0685) && r.z > 1.692 && r.z < 2.570) {   // v39: 天袋の左の端の柱(と、その前を通る長押)。白いコードと黒い物は残す
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b));
      if (!((pmx > 0.78 && pc.b > 0.86 * pc.r) || (r.z < 1.900 && pmx < 0.24 && pc.b > 0.80 * pc.r))) discard; }
    if (r.x > 0.100 && r.x < 1.797 && r.y > 0.057 && r.y < 1.080 && r.z > 2.660 + 0.0098 * r.y - (r.y > 0.100 && r.x > 0.900 ? 0.060 : 0.030)) discard;
    if (r.x > 1.655 && r.x < 1.782 && r.y > 3.540 && r.y < 3.660 && r.z > 2.150 && r.z < 2.660 + 0.0098 * r.y - 0.085) {   // v40: 奥の壁の間の柱(スキャン)。板の上の黒いカメラ台は残す
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b)), pmn = min(pc.r, min(pc.g, pc.b));
      if (!(r.z < 2.260 && pmx < 0.45 && (pmx - pmn) < 0.25 * pmx)) discard; }
    { float ltop = 1.851 + 0.017 * r.y, lpl = -0.0720;                                   // v41: 左の壁(ガラス戸面)の砂壁と間の柱。スキャンの面とゴミを捨てて、平らな面(lwall.js)と角柱に置き換える
      if (r.y > 0.130 && r.y < 3.556 && r.z > ltop + 0.002 && r.z < zc - 0.095 && r.x > -0.140) {
        bool lpost = r.y > 1.725 && r.y < 1.872, lobj = (r.y > 1.950 && r.y < 2.700 && r.z < 2.220) || (r.y >= 2.700 && r.z < 2.040);                     // 間の柱 / 小物(色紙・紙もの・サウンドバー)のある範囲: ここは壁の面(2.5mm まで)だけ捨てる
        vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b));
        if (r.x < (lpost ? (r.z < 2.220 ? -0.0310 : -0.020) : lobj ? lpl + 0.0025 : -0.030) && !(r.z < 1.960 && !lobj && pmx < 0.35)) discard; } }   // 長押の上に出ている暗い物(網のクリップ)は残す
    if (r.y > 0.130 && r.y < 3.556 && r.x > -0.140 && r.x < -0.012 && r.z > zc - 0.125 && r.z <= zc - 0.095) discard;   // v42: 廻り縁の下の段のすぐ下に垂れたスキャンの縁
    if (r.y > 1.000 && r.y < 3.556 && r.x > -0.140 && r.x < 0.300 && r.z > zc - 0.080) {
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b)), pmn = min(pc.r, min(pc.g, pc.b));
      if ((r.z < zc - 0.006 && (r.x < xu + 0.012 || vN.z > -0.60)) || (pmx > 0.50 && pmn > 0.66 * pmx)) discard; }   // 垂れた切れ端と、天井板の端の白いちぎれ(後ろに lwall.js の当て板)      // v42: 天井板の端から垂れた白いちぎれ・廻り縁の前の切れ端(天井の面そのものは残す)
    if (r.x > -0.0665 && r.x < -0.030 && r.y >= 0.130 && r.y < 1.200 && r.z > 1.900 && r.z < 2.620) discard;   // v40: 左の壁の手前寄り。砂壁の面から浮いたスキャンの白い切れ端(この範囲に物は無い)
    if (r.x < -0.035 && r.x > -0.130 && r.y > -0.010 && r.y < 0.130 && r.z > 1.900 && r.z < 2.660) discard;   // v40: 手前の左の隅。隅柱の脇に残ったスキャンの壁の切れ端(柱そのものは補修のまま)   // v39: 柱の上の天井板に残った、すすけたスキャンの面(後ろに補修の天井板がある)
    if (r.x > 1.000 && r.x < (r.y < 0.066 ? 1.795 : 1.786) && r.y > -0.030 && r.y < 0.090 && r.z >= 2.566 && r.z < 2.652) discard;   // v39: 手前の壁の廻り縁(x 1.0m から神棚の板まで。荒れたスキャン)
    if (r.y > 3.300 && r.y < 3.5565 && r.x > -0.080 && r.x < 0.020 && r.z >= zb + 0.164 && r.z < 2.080) {   // 騒音計の右〜隅柱の手前、土壁の前に浮いたスキャンの破片(鉤と黒いケーブルは残す)
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b));
      if (pmx > 0.30 && !(r.y > 3.490 && pmx > 0.72 && pc.b > 0.95 * pc.r)) discard;                    // 隅柱の白いクリップは残す
    }
    if (r.y > 1.000 && r.y < 3.675 && r.z > zc - 0.100 && r.x < (r.z > zc - 0.008 ? xu - 0.002 : xu + 0.010)) discard;                 // 廻り縁(2 段)と、その奥
    if (r.y > 3.5565 && r.y < 3.700 && r.x < -0.012 && r.x > -0.130 && r.z > zb + 0.004 && r.z <= zc - 0.100) {   // 隅の柱(スキャンは角が斜めに溶けて、土壁の色に塗られていた)と、その足もと(長押の端と奥の壁の板の間)
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b));
      if (!(pmx > 0.60 && pc.b > 0.95 * pc.r)) discard;                                               // 白いクリップは残す
    }
  }
  if (uKamoi > 0.5) {                                                                                // v33: 右の壁の横木(欄間の下)と、その上の土壁の下の縁。荒れたスキャンを捨てて、まっすぐな角材(kamoi/kamoi.js)と平らな土壁に置き換える
    vec3 r = vRoom; float zb = 1.722 + 0.0098 * r.y;                                                  // 横木の下の面(奥へ上がる)。上の面は zb + 0.160
    if (r.y > 0.355 && r.y < 3.64 && r.x > 3.447 && r.z > zb - 0.012) {                               // 表の面(x 3.460)より 1.3cm 手前までを対象に。それより手前の物(クリップ・ハンガー・コード・服)は捨てない
      bool beam = r.x < 3.630 && r.z < zb + 0.166;                                                    // 横木(中の空洞と、下の面の奥の斜めの面まで)
      bool lip = r.z < 1.932 ? r.x < 3.530 : (r.x < 3.494 && r.z < 2.005 + 0.0098 * r.y - 0.004);    // 1.93m より下は壁の面ごと(v24 の土壁は 1.895m まで下りているが、スキャンの壁は 1.93m から上しか捨てていなかった)                                   // 横木の上から欄間の開口の下の端まで: 土壁の面より手前に残った斜めの面・めくれた縁
      // 2026-12-27: 横木に掛かっている物(ハンガー・服・クリップ・ぬいぐるみ)は捨てない。木と土壁は黄色みが強いので、色で分ける(黒・白・灰・紫は残す)。新しい面(x 3.480)より奥は角材の中なので対象外
      vec3 pc = texture(uMap, vUv).rgb; float pmx = max(pc.r, max(pc.g, pc.b)), pmn = min(pc.r, min(pc.g, pc.b));
      bool neutral = (pmx - pmn) < 0.22 * pmx || pc.b > 0.92 * pc.r;                                    // 色みが無い(黒・白・灰)か、青・紫寄り。木の陰(暗い茶)は当てはまらない
      bool thing = neutral && (r.z > zb + 0.146 ? pmx < 0.45 : r.x < 3.484);                            // 横木より上は暗い物(ハンガーの鉤・クリップ)だけ。土壁の白い照り返しを拾わないため
      if (r.y < 0.420) { lip = lip && r.z < 1.898; thing = false; }                                    // v39: 棚の側面まで延ばした分(y 0.355〜0.42m)。上の土壁は帯(1.900m まで)しか無いのでそこまで。陰の切れ端は残さない
      if ((beam || lip) && !thing) discard;
    }
  }
  if (uPatch > 0.5) {                                                                                 // 補修: 潰れたスキャンの面を捨てる(箱ごとではなく、天井・壁の面と、空中の塊だけ)
    vec3 r = vRoom; float t = max(r.x, r.y);
    bool junk = t < 1.04 && r.x > P_XW + 0.05 && r.y > P_YW + 0.07 && r.z > 2.45 && r.z < P_ZC - 0.012;   // 天井から垂れ下がった切れ端
    if (t < 0.76) junk = junk || (r.x > P_XW + 0.05 && r.y > P_YW + 0.07 && r.z > 2.0 && r.z < P_ZC - 0.012);   // 空中の塊(ライトだった物)
    if (t < 1.02) {
      junk = junk || r.z > P_ZC - 0.05 || (r.x < P_XW + 0.05 && r.z > 2.37) || (r.y < P_YW + 0.07 && (r.z > 2.415 || (r.x > P_XW + 0.010 && r.z > 2.0 && (r.x < 0.129 || (r.x < 0.175 && r.y > 0.022) || (r.x < 0.62 && r.y > 0.028) || (r.x < 0.50 && r.z > 2.385)))));
    }
    // 右の壁の側(欄間のライト 2 台): 欄間の上の土壁と廻り縁、白飛びした天井と奥の壁の上、ライトだった塊だけ
    float zc = 2.660 + 0.0098 * r.y, zo = 2.421 + 0.0098 * r.y;                                       // 天井と、欄間の開口の上の端(どちらも奥へ上がる)
    junk = junk || (r.x > 3.47 && r.z > zo && r.y > 0.22 && r.y < 3.64);
    junk = junk || (r.z > zc - 0.05 && r.x > 2.42 && r.x < 3.62 && r.y < 3.66 && (r.y > 0.60 || (r.x > 3.15 && r.y > 0.45)));
    junk = junk || (r.y > 3.53 && r.y < 3.66 && r.x > (r.z > zc - 0.10 ? 2.42 : 1.775) && r.x < 3.62 && r.z > (r.x > 1.92 ? 2.150 : 2.20));                                                                   // 奥の壁の土壁(柱から右。下の横木は残す)
    { float zb = 2.005 + 0.0098 * r.y, ya = r.y < 1.83 ? 0.20 : 2.000, yb = r.y < 1.83 ? 1.655 : 3.455;                                            // v24: 欄間の開口のまわりの土壁の面(荒れたスキャン。平らな面に置き換える)。開口(面取りつきの八角形)の中と、彫刻・上の板(x 3.537〜)は捨てない
      bool inOp = r.y > ya && r.y < yb && r.z > zb && r.z < zo && min(min(r.y - ya, yb - r.y) + min(r.z - zb, zo - r.z), 1.0) > 0.060;
      junk = junk || (!inOp && r.x > 3.492 && r.x < 3.5335 && r.y > 0.20 && r.y < 3.64 && r.z > 1.930 && r.z <= zo); }
    junk = junk || (r.x > 3.47 && r.x < 3.5335 && r.y < 3.64 && r.z > 2.20 && r.z <= zo && (r.y > 3.45 || (r.y > 3.40 && r.z > 2.421 + 0.0098 * 3.45 - (r.y - 3.40))));   // 右奥の開口の端から角の柱までの土壁の面(壁の面だけ。開口の中と欄間はスキャンのまま)
    junk = junk || (r.y > 1.7605 && r.y < 1.8805 && r.x > 3.40 && r.x < 3.56 && r.z > 1.905 && r.z <= zo);                                                            // 欄間の間の柱の下半分(スキャンの灰色の柱。木の柱に置き換える)
    junk = junk || (r.x > 3.10 && r.x < 3.47 && r.y > 0.44 && r.y < 1.00 && r.z > 2.12 && r.z < zc);
    junk = junk || (r.x > 2.95 && r.x < 3.47 && r.y > 2.90 && r.y < 3.53 && r.z > 2.05 && r.z < zc);
    junk = junk || (r.x > 3.30 && r.x < 3.530 && r.z > 2.04 && r.z < zo && (abs(r.y - 0.63) < 0.085 || abs(r.y - 3.33) < 0.07));   // 上枠の手前に残る、元のクランプとコード
    junk = junk || (r.x > 2.75 && r.x < 3.62 && r.y > 0.40 && r.y < 0.62 && r.z > zc - (r.x > 2.95 ? 0.075 : 0.035));                                          // 神棚の脇の、垂れた天井
    if (junk) discard;
  }
  if (uBoard > 0.5) {                                                                                 // v29: 障子の上の長い板。スキャンの板(右半分が欠け、左の端が奥へ曲がっている)を捨てて、平らな箱(board/board.js)に置き換える
    vec3 r = vRoom;
    if (r.x > -0.047 && r.x < 3.504 && r.y > 3.530 && r.y < 4.300) {   // v65: 板の両端(board.json x0 / x1)まで
      bool cam = r.x > 1.55 && r.x < 1.90 && r.z > 2.060 && r.y < 3.600;                              // 板の上に挟んであるカメラは残す
      bool slab = r.y < 3.612 ? (r.z > 1.740 && r.z < (r.x < 1.62 && r.y < 3.606 ? 2.176 : 2.146)) : (r.z > 1.745 && r.z < 2.146);
      slab = slab || (r.y < 3.700 && r.z > 1.740 && r.z < 1.775 && normalize(vN).z < -0.5);                // 板の下の面(スキャン。丸まって箱の下へはみ出す)。鴨居の表の面は残す   // 表の面と、その上下の丸まった縁(左の間だけ)。壁の中は板の高さだけ
      bool endR = r.x > 3.40 && (normalize(vN).x < -0.5 || r.z < 1.760);                                                // 右の端: 右の壁と角の柱の面(スキャン。斜めに潰れている)は残す
      if (slab && !cam && !endR) discard;
    }
  }
  vec4 photo = texture(uMap, vUv); vec3 mk = texture(uMask, vUv).rgb, c = photo.rgb;
  // v54(ユーザー指示 17:21「色紙のテクスチャの光の映り込みを直して」): サウンドバーの上に立つ左の色紙(スキャンの写真のまま)。全体に白いかすみ(照明の反射)が乗っていて、いちばん暗い所でも 0.64(sRGB)。
  //   かすみの分 0.47 を引いて、紙の白 0.90 は変えずに階調を伸ばす(絵は描き足さない)。色紙の面の近くで、青み〜無彩の画素だけ(黄みの壁・黒いサウンドバーには掛からない)。「色紙」を切ると元のまま
  if (uShN > 0.5) { float gxc = -0.001 - 0.23 * (vRoom.z - 1.870) + 0.008 * uLwall;
    if (vRoom.y > 2.050 && vRoom.y < 2.288 && vRoom.z > 1.860 && vRoom.z < 2.150 && vRoom.x > gxc - 0.020 && vRoom.x < gxc + 0.034) {
      vec3 gs = pow(max(photo.rgb, 0.0), vec3(1.0 / 2.2)); float gw = smoothstep(-0.090, -0.050, gs.b - gs.r) * smoothstep(0.40, 0.55, max(gs.r, max(gs.g, gs.b)));
      vec3 gd = clamp(0.90 * (gs - 0.47) / (0.90 - 0.47), 0.02, 1.0); gd = mix(gd, gs, step(0.90, gs));   // 0.90 より明るい所はそのまま
      photo.rgb = pow(mix(gs, gd, gw), vec3(2.2)); c = photo.rgb; } }
  if (uDesk > 0.5) {                                                                                  // 机の天板: 木目の面(別の板)を張る所では、荒れたスキャンの天板を捨てる(載っている物・布団・コードの所は捨てない)
    vec2 dm = (vRoom.xy - uDeskRect.xy) / uDeskRect.zw; float dz = vRoom.z - (uDeskPlane.x + uDeskPlane.y * vRoom.x + uDeskPlane.z * vRoom.y);
    if (dm.x > 0.0 && dm.x < 1.0 && dm.y > 0.0 && dm.y < 1.0 && dz > -0.012 && dz < 0.060 && texture(uDeskKeep, dm).r > 0.9) discard;
  }
#endif
  float pm = mk.r, wm = mk.g * (1.0 - pm), S = mk.b * 255.0 / 127.0;
  if (uDebug > 0.5) { fragColor = vec4(to_srgb(mix(c * 0.35, vec3(pm, wm, abs(S - 1.0)), 0.7)), 1.0); return; }
  // 1) デライト: 焼き込まれた明るさのむらで割る
  vec3 x = c / mix(1.0, S, uDelight); float lx = dot(x, Yw);
  // 2) 色: 土壁と淡い木だけ接写の色へ。明るさの細部は写真のものを残す
  vec3 pl = P_ALB * clamp(lx / P_REF, mix(0.6, 0.9, uDelight), mix(1.5, 1.12, uDelight));
  vec3 wd = x * W_GAIN; float lw = max(dot(wd, Yw), 1e-3); wd *= clamp(lw, 0.45 * W_LUM, mix(1.9, 1.3, uDelight) * W_LUM) / lw;   // 木目や板ごとの色の差は写真のまま残る
  vec3 alb = mix(mix(x, wd, wm * uRecolor), pl, pm * uRecolor);
#ifdef PATCH
  if (vKind > 7.5) alb *= vKind > 8.5 ? K_TINT : N_TINT;                                                // 長押・鴨居の色は、色合わせのあとに掛ける(前に掛けると、色合わせが明るさをそろえ直して効かない)
#endif
  // 3) 面の向き: スキャンの法線は荒れているので、壁と木は軸にそろえる。その他は向きを使わず距離だけ
  vec3 Ng = normalize(vN), a = abs(Ng), Np, T, B; vec2 q;
  if (a.x > a.y && a.x > a.z) { Np = vec3(sign(Ng.x), 0, 0); T = vec3(0, 1, 0); B = vec3(0, 0, 1); q = vRoom.yz; }
  else if (a.y > a.z) { Np = vec3(0, sign(Ng.y), 0); T = vec3(1, 0, 0); B = vec3(0, 0, 1); q = vRoom.xz; }
  else { Np = vec3(0, 0, sign(Ng.z)); T = vec3(1, 0, 0); B = vec3(0, 1, 0); q = vRoom.xy; }
  float snap = max(max(pm, dk), wm * smoothstep(0.80, 0.95, max(a.x, max(a.y, a.z)))), useN = max(max(pm, wm), dk);   // 天板は上向きの平らな面として照らす
  vec3 N = normalize(mix(Ng, Np, snap)); float bump = 0.0;
  // 4) 土壁の粒: 高さの傾きで法線を倒す。帯の強さは接写に合わせ込んだ値(fit/gen/gain.json)で、斜め 45 度の光で接写と同じ明暗になる
  float px = max(length(fwidth(vRoom)), 2e-5);
  if (pm > 0.01) {
    q /= 0.6667; px /= 0.6667;
    vec2 G = vec2(0.0); float iso = 0.0;
    #define DX(lam) (band(q + vec2((lam) * 0.25, 0.0), lam, px) - band(q - vec2((lam) * 0.25, 0.0), lam, px))
    #define DY(lam) (band(q + vec2(0.0, (lam) * 0.25), lam, px) - band(q - vec2(0.0, (lam) * 0.25), lam, px))
    G += 0.1012 * vec2(DX(0.008), DY(0.008)) + 0.2454 * vec2(DX(0.004), DY(0.004));
    G += 0.85 * (0.3080 * vec2(DX(0.002), DY(0.002)) + 0.4031 * vec2(DX(0.001), DY(0.001)) + 0.4938 * vec2(DX(0.0007), DY(0.0007)));
    iso = 0.30 * (0.1012 * band(q + 0.568, 0.008, px) + 0.2454 * band(q + 0.284, 0.004, px));   // 正面から照らしても粒が消えないよう、明暗の 3 割は色のむらとして持つ(見込み)
    iso += 0.35 * (0.3080 * band(q + 0.142, 0.002, px) + 0.4031 * band(q + 0.071, 0.001, px) + 0.4938 * band(q + 0.0497, 0.0007, px));
    iso -= 0.3080 * 0.5 * (1.0 - smoothstep(0.0, 0.30, abs(band(q + 3.7, 0.0025, px)))) * (1.0 - smoothstep(0.3, 0.8, px / 0.0012));
    float fp = 1.0 - smoothstep(0.3, 0.8, px / 0.0007);
    if (fp > 0.0) { vec2 g = q / 0.004, gi = floor(g); float rad = 0.06 + 0.05 * h21(gi + 5.0);
      iso -= fp * 0.55 * (1.0 - smoothstep(rad * 0.5, rad, length(fract(g) - 0.5 - 0.35 * h22(gi)))) * step(0.70, h21(gi + 17.0)); }
    N = normalize(N + pm * uLight * (T * G.x + B * G.y)); bump = pm * G.y;
    alb *= max(1.0 + pm * iso, 0.3);
    if (uLight < 0.5) alb *= max(1.0 + pm * dot(G, normalize(vec2(0.3, 0.6))), 0.3);     // 灯りを切ったときは、決まった向きの浮き彫りで代用
  }
  // 4b) 木部の細部(v25): 接写の板から作った細かい木目・色むら・法線・つやを、今の色に掛ける(平均 1 なので色味は変わらない)。
  //     木目の向きは部材ごと: 柱は縦、廻り縁・鴨居・横木は壁に沿う、天井は板の向き(x)。欄間の開口の中(彫刻・上の板・暗がり)には掛けない
  float wk = 0.0, wgl = 0.5, bumpW = 0.0; vec3 wDir = vec3(0.0, 0.0, 1.0), wC = vec3(0.0), wPert = vec3(0.0), wN = vec3(0.0, 0.0, 1.0);   // wC: スキャンの面は凸凹で面の向きが当てにならないので、木目を横切る座標を部材ごとに決め打ちする
  wN = Np;
#if defined(DESK) || defined(SHIKISHI)
#elif defined(PATCH)
  if (vKind > 0.5 && vKind < 1.5) { wk = 0.45; wDir = vec3(1.0, 0.0, 0.0); }                          // 天井板: 板目は絵に写っているので、細部は控えめ
  else if ((vKind > 1.5 && vKind < 2.5) || vKind > 7.5) { wk = 1.0; wDir = vDir; }
  else if (vKind > 5.5) { wk = 1.0; }
#else
  { vec3 r = vRoom; float zcl = 2.660 + 0.0098 * r.y, dxw = min(r.x + 0.065, 3.515 - r.x), dyw = min(r.y - 0.02, 3.578 - r.y);
    bool ranma = r.x > 3.40 && r.y > 0.15 && r.y < 3.50 && r.z > 1.96 && r.z < 2.431 + 0.0098 * r.y;                            // 欄間の開口の中
    float pale = wm * smoothstep(1.70, 1.74, r.z) * max(1.0 - smoothstep(0.12, 0.15, min(dxw, dyw)), step(zcl - 0.12, r.z));   // 壁から 12cm 以内か天井だけ(棚の上の物は木部ではない)                                                                             // 塗り分けの「淡い木」のうち、鴨居より上(柱・廻り縁・天井)。障子の桟は向きが決められないので掛けない
    if (r.x > 2.75 && r.y < 0.62 && r.z > 1.96 && r.z < zcl - 0.12) pale = 0.0;                                                 // 神棚のまわり(紙垂・だるま・棚の物)
    float lx0 = dot(x, Yw), brown = smoothstep(0.012, 0.03, lx0) * (1.0 - smoothstep(0.80, 0.95, lx0)) * smoothstep(1.15, 1.35, x.r / max(x.b, 1e-3)) * smoothstep(0.30, 0.42, x.g / max(x.r, 1e-3));   // 赤い物(だるま)は木ではない
    float ztop = r.y > 3.578 - 0.16 ? 2.17 : 1.97;                                                                             // 奥の壁の長押は背が高い(上の端 2.12m 付近。その上は土壁)
    float beam = texture(uMask2, vUv).r * (1.0 - pm) * (1.0 - wm) * brown * smoothstep(1.70, 1.74, r.z) * (1.0 - smoothstep(ztop - 0.03, ztop, r.z)) * (1.0 - smoothstep(0.14, 0.18, min(dxw, dyw)));   // 塗り分けに入っていない横木・鴨居・長押: 形で決めた帯(uMask2)の中だけ。高さ・壁からの距離・色は、そこから外すためにだけ使う(v27)
    wk = ranma ? 0.0 : max(pale * (r.z > zcl - 0.03 && a.z > max(a.x, a.y) ? 0.45 : 1.0), beam * mix(0.80, 1.0, smoothstep(0.10, 0.25, lx0)));   // 木目が写っている濃い材と天井は控えめに
    if (a.z > max(a.x, a.y)) wDir = (r.z > zcl - 0.03 || dxw > dyw) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);              // 水平な面: 天井は x、ほかは近い壁に沿う
    else if (r.z > 1.97 && r.z < zcl - 0.095) wDir = vec3(0.0, 0.0, 1.0);                                                      // 壁の面で、鴨居と廻り縁の間にあるのは柱
    else wDir = T;
    if (beam > pale) { wN = dxw < dyw ? vec3(r.x < 1.7 ? 1.0 : -1.0, 0.0, 0.0) : vec3(0.0, r.y < 1.8 ? 1.0 : -1.0, 0.0); wDir = dxw < dyw ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0); }   // 横木・鴨居・長押: スキャンの面の向きは三角形ごとにばらつくので、近い壁の向きの面として扱う(木目は壁に沿う)
    wC = wDir.z > 0.5 ? (dxw < dyw ? vec3(0.35, 1.0, 0.0) : vec3(1.0, 0.35, 0.0)) : (r.z > zcl - 0.03 && a.z > max(a.x, a.y)) ? vec3(0.0, 1.0, 0.0) : vec3(wDir.y, wDir.x, 0.0) * 0.35 + vec3(0.0, 0.0, 1.0); }           // 柱: 壁に沿う向き + 出。天井: y。横の材: 高さ + 出の 0.35 倍(上の面にも筋が出て、前の面の凸凹では筋があまり曲がらない)
#endif
  if (uWood > 0.5 && wk > 0.002) {
    vec3 Dn = wDir - wN * dot(wDir, wN); Dn = dot(Dn, Dn) < 0.01 ? T : normalize(Dn); vec3 Cn = cross(wN, Dn);
    vec2 t = (dot(wC, wC) > 0.5 ? vec2(dot(vRoom, wDir), dot(vRoom, wC)) : vec2(dot(vRoom, Dn), dot(vRoom, Cn))) / vec2(0.29257, 0.07314);
    vec2 u1 = t + vec2(0.13, 0.29) * dot(wN, vec3(1.0, 2.0, 3.0)), u2 = t * vec2(0.83, 1.31) + vec2(0.37, 0.61) + 0.02 * gn(t * vec2(0.7, 2.0));   // 2 枚を違う縮尺でずらして重ね、繰り返しを目立たなくする
    vec3 d = 1.0 + 0.72 * ((texture(uWoodD, u1).rgb + texture(uWoodD, u2).rgb) * 2.0 - 2.0); vec3 nm = 0.72 * ((texture(uWoodN, u1).rgb + texture(uWoodN, u2).rgb) - 1.0);
    d = mix(vec3(dot(d, Yw)), d, 0.6);                                                                 // 色の付き方は 6 割(接写は電球色の下なので、そのままだと赤みが強い)
    alb *= mix(vec3(1.0), d, wk);
    vec2 g2 = 2.0 * nm.xy; wgl = clamp(0.5 + nm.z, 0.0, 1.0);
    wPert = wk * 0.55 * (Dn * g2.x + Cn * g2.y);
    N = normalize(N + uLight * wPert); bumpW = wk * 0.25 * (Dn.z * g2.x + Cn.z * g2.y);
    if (uLight < 0.5) alb *= max(1.0 + wk * 0.25 * dot(g2, normalize(vec2(0.3, 0.6))), 0.3);
  }
  // 5) 灯り
  vec3 col = alb;
  if (uLight > 0.5) {
    vec3 Lv = uLamp - vRoom, V = normalize(uCam - vRoom), Ln = normalize(Lv), Hh = normalize(Ln + V);
    float E = irr(Lv, N, useN), lampE = E - uLP.y;
    // v36: 現場ライト(補修で作った 3 台)を光源にする。LED は羽根の上の面にあって上を照らし、天井で跳ね返って部屋を照らす(実物写真 light_real_1〜4)。
    //   直接光 = ライトより上と横(天井・壁の上)、照り返し = ライトの真上の天井から下向き。部屋の中央の灯りと環境光はそのぶん弱める。強さは目で合わせた値(測っていない)
    //   欄間(右の壁の開口の中でスキャンのままの所: 彫刻・上の板・暗がり)は v35 の計算のまま(欄間の色を変えない、という指示のため)
#ifdef PATCH
    bool ranmaKeep = false;                                                                           // 補修で作った面(土壁・柱・見込み)は照らす
#else
    bool ranmaKeep = vRoom.x > 3.495 && vRoom.y > 0.35 && vRoom.z > 1.995 + 0.0098 * vRoom.y && vRoom.z < 2.431 + 0.0098 * vRoom.y;   // スキャンのままの欄間(彫刻・上の板・開口の中の暗がり): 開口の下の端から上の端まで
#endif
    float siteOn = (uSite > 0.5 && uPatch > 0.5 && !ranmaKeep) ? 1.0 : 0.0, sE = 0.0;
    if (siteOn > 0.5) {
      E = uLP.y * 0.74 + lampE * 0.28; lampE *= 0.28;
      for (int i = 0; i < 3; i++) {
        vec3 Lh = uGlow[i] - vRoom; float d2 = dot(Lh, Lh); vec3 dh = Lh / sqrt(d2);
        sE += 0.17 * smoothstep(-0.30, 0.35, -dh.z) * mix(0.75, max((dot(N, dh) + 0.25) / 1.25, 0.0), useN) / (d2 + 0.05);
        vec3 Lb = vec3(uGlow[i].xy, 2.660 + 0.0098 * uGlow[i].y) - vRoom; float b2 = dot(Lb, Lb); vec3 db = Lb / sqrt(b2);
        sE += 3.1 * max(db.z, 0.0) * mix(0.75, max((dot(N, db) + 0.25) / 1.25, 0.0), useN) / (b2 + 1.0);
      }
    }
    E += uLP.y * 0.8 * (bump + bumpW);
    if (uPatch > 0.5 && siteOn < 0.5) for (int i = 0; i < 3; i++) { vec3 gd = vRoom - uGlow[i]; E += 0.38 * exp(-dot(gd, gd) / 0.10); }             // ライトのすぐ上と脇は、照り返しで少し明るい(見込み。白飛びはさせない)                                                                    // 環境光は天井からの照り返しが主なので、上を向いた粒が少し明るい(見込み)
    float shin = mix(mix(mix(20.0, 44.0, wm), 6.0, pm), 60.0, dk), ks = mix(mix(mix(0.05, 0.16, wm), 0.015, pm), 0.10, dk);   // 机の天板は塗装した木のつや(見込み)       // 粗さ: 土壁はほぼつや無し、木は少しつやがある
    if (uWood > 0.5 && wk > 0.002) { float w2 = wk * wm; ks = mix(ks, 0.07 + 0.20 * wgl, w2); shin = mix(shin, mix(18.0, 64.0, wgl), w2); }   // つやは木目で変わる: 早材はなめらか、濃い筋は粗い(見込み)
    float sp = ks * pow(max(dot(N, Hh), 0.0), shin) * step(0.0, dot(N, Ln)) * useN;
    if (uWood > 0.5 && wk > 0.002 && useN < 0.999) {                                                   // 塗り分けに入っていない横木・鴨居・長押は面の向きを灯りに使っていない(明るさを v24 から変えないため)。木目の凹凸とつやだけ、面を軸にそろえた向きで足す
      float wb = wk * (1.0 - useN); vec3 Nb = normalize(wN + wPert);
      E += lampE * 0.8 * (1.0 - useN) * dot(wPert, Ln);
      float sh = mix(18.0, 64.0, wgl); sp += wb * (0.07 + 0.20 * wgl) * (pow(max(dot(Nb, Hh), 0.0), sh) - pow(max(dot(wN, Hh), 0.0), sh)) * step(0.0, dot(wN, Ln)); }   // つやは「平らな面との差」だけ足す(面全体の明るさは v24 のまま)
    col = alb * (E + sE * vec3(0.97, 0.99, 1.05)) + vec3(sp) * (lampE + 0.5 * sE) * 1.5;                  // 現場ライトは白色 LED(少し青い)
  }
  col = mix(col, 0.85 + 0.15 * tanh((col - 0.85) / 0.15), step(0.85, col));                          // 明るい側をなだらかに頭打ち
#ifdef SHIKISHI
  // v57(ユーザー指示「2人の絵の金色の部分は塗りはそのままで見る角度で金の深みが変わるシェーダー」): 2 人の絵(並べた絵の x 0.34〜0.66、縁の金は除く)の金色の塗りだけ。
  //   塗りの色とむら(写真)には倍率を掛けるだけ。正面から見ると明るい金、斜めから見ると深い飴色、灯りの照り返しの向きで金のつやが乗る(見込みの値)。「金のつや」を切ると元のまま
  if (uShGold > 0.5 && vUv.x > 0.348 && vUv.x < 0.652 && vUv.y > 0.035 && vUv.y < 0.965) {
    vec3 gp = photo.rgb; float gm = smoothstep(1.15, 1.35, gp.r / max(gp.b, 0.02)) * smoothstep(0.38, 0.48, gp.g / max(gp.r, 0.02)) * (1.0 - smoothstep(0.95, 1.02, gp.g / max(gp.r, 0.02))) * smoothstep(0.10, 0.20, gp.r);   // v64: 目と後ろ髪の薄い金(r/b 1.3〜1.8、g/r 0.82〜0.93)も入れる。紙は r/b 0.84 以下
    if (gm > 0.001) { vec3 gV = normalize(uCam - vRoom), gN = normalize(cross(dFdx(vRoom), dFdy(vRoom))); if (dot(gN, gV) < 0.0) gN = -gN;
      float nv = clamp(dot(normalize(gN.xy), normalize(gV.xy)), 0.0, 1.0), gt = pow(clamp((nv + 0.05 * (gp.g - 0.30) - 0.90) / 0.097, 0.0, 1.0), 3.0);   // v61: 左右の向きだけで見る。真正面で元の塗りの色 = いちばん薄い(それより薄くはしない)。6 度で 1 割、12 度で 5 割、25 度で最大まで濃くなる
      col = mix(col, col * mix(vec3(0.36, 0.25, 0.10), vec3(1.0), gt), gm); } }
#endif
  fragColor = vec4(to_srgb(col), photo.a);
}
