// ガラス戸の木部。色と柾目は接写写真 src/closeup_wood_door.png(長押・鴨居)から測った値。むらと縁の暗さは動画フレームから測った値。
//   接写の部材は戸そのものではない(同じ部屋の同じ色味の木として基準にした)。柾目の実寸は縮尺の見込み(1mm = 7 画素)による。
precision highp float;
in vec3 _vs2fs_location0, _vs2fs_location1, _vs2fs_location2, _vs2fs_location3;
flat in vec3 _vs2fs_location4;
flat in float _vs2fs_location5;
in float _vs2fs_location6;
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

const vec3 GROUND = vec3(0.7097, 0.3477, 0.1083);     // 接写(closeup_wood_door.png)の地の色
const vec3 LINE = vec3(0.7340, 0.6230, 0.4370);         // 柾目の濃い筋の色(地に対する倍率。接写の実測)
const float PERIOD = 0.002457;          // 柾目の間隔(m)。接写で 17.2 画素、1mm = 7 画素と置いた見込み
const float MOTTLE = 0.0316;               // 動画から測った長手のむら
void main() {
  vec3 p = _vs2fs_location0, hf = _vs2fs_location4; float seed = _vs2fs_location5;
  float px = max(length(fwidth(p)), 2e-5);
  vec2 q = p.xy + seed * 0.37;
  float m = MOTTLE * (0.75 * band(q * vec2(0.14, 1.0), 0.012, px) + 0.65 * band(q * vec2(0.08, 1.0), 0.004, px));
  // 柾目: 細く濃い筋が、ほぼ等間隔でまっすぐ通る。間隔は 1 本ごとに少し違い、長手にゆっくり傾く(接写の見え方)
  float v = q.y / PERIOD;
  float u = v + 1.6 * gn(vec2(v * 0.11, seed)) + 0.45 * gn(vec2(q.x * 14.0, v * 0.07 + seed)) + q.x * 9.0 * (h21(vec2(seed, 3.0)) - 0.5);
  float ring = floor(u), f = fract(u), strength = 0.25 + 0.75 * h21(vec2(ring, seed));
  strength *= 0.75 + 0.35 * gn(vec2(q.x * 25.0, ring * 3.1));                 // 1 本の筋も長手で濃淡がある
  float wdt = 0.035 + 0.07 * h21(vec2(ring + 7.0, seed)), aa = clamp(px / PERIOD, 0.0, 1.0);
  float line = (1.0 - smoothstep(wdt, wdt + 0.07 + aa, abs(f - 0.5))) * clamp(strength, 0.0, 1.2);
  line = mix(line, 0.11, smoothstep(0.35, 0.8, aa));          // 遠くでは筋を平均の濃さに溶かす
  float g = 0.015 * (0.6 * band(vec2(q.x * 0.03, q.y), 0.00045, px) + 0.4 * band(vec2(q.x * 0.5, q.y * 2.0), 0.00022, px));   // 仮定: 導管のごく細い筋
  // 幅の外側が暗い(実測の横断の明暗を、中央平ら・外側 14% で落ちる形に単純化)。細い桟には掛けない
  float t = abs(p.y) / hf.y, edge = mix(1.0, 1.0 - 0.154 * smoothstep(0.72, 1.0, t), step(0.009, hf.y) * step(0.5, abs(normalize(_vs2fs_location1).z)));
  // 面の向きで明るさを少し変える(部屋は焼き込み照明なので、灯りの向きとの角度だけ)
  vec3 n = normalize(_vs2fs_location1); float lit = (0.80 + 0.20 * max(dot(n, normalize(_vs2fs_location2)), 0.0)) / 0.98;   // 灯りに正対した面が実測の色になるように
  fragColor = vec4(to_srgb(GROUND * mix(vec3(1.0), LINE, line * 1.0) * (1.0 + m + g) * edge * lit * _vs2fs_location6), 1.0);
}
