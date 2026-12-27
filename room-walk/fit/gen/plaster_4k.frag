// 塗り壁(土壁)。写真のテクスチャはそのまま使い、近づいたときだけ、実物(動画フレーム x10/15873)から測った粒の明暗を重ねる自作の計算式。
//   粒: 接写写真(src/closeup_wall.png)の中央 768px 角から帯ごとの明暗を測った(8px で 12.6% など)。写真に物差しが無いので 1mm = 4 画素と置いた(見込み)。
//   色: 同じ写真の壁の色味(線形 RGB 0.561 / 0.352 / 0.143)。
precision highp float;
uniform highp sampler2D _group_0_binding_0_fs;
in vec3 _vs2fs_location0, _vs2fs_location1, _vs2fs_location2, _vs2fs_location3;
in vec2 _vs2fs_location4;
in float _vs2fs_location5, _vs2fs_location6;
in vec3 _vs2fs_location7;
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

void main() {
  vec4 photo = texture(_group_0_binding_0_fs, _vs2fs_location4);
  vec3 c = photo.rgb, p = _vs2fs_location0, room = _vs2fs_location7;
  float px = max(length(fwidth(p)), 2e-5);
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)), warm = c.b / max(c.r, 0.001);
  // 塗り壁の色のところだけ。焼き込みテクスチャで測った値: 壁は 緑/赤 0.96〜1.01・明るさ 0.60〜0.72、柱や鴨居(淡い木)は 緑/赤 0.84〜0.87・明るさ 0.42〜0.47
  float tone = smoothstep(0.48, 0.56, lum) * smoothstep(0.89, 0.94, c.g / max(c.r, 0.001)) * smoothstep(0.55, 0.68, warm) * (1.0 - smoothstep(0.93, 0.97, warm));   // 青/赤 0.97 以上は白い紙(壁に立て掛けた色紙など。壁は 0.75〜0.95)
  float edge = min(min(abs(room.x + 0.05), abs(room.x - 3.54)), min(abs(room.y - 0.02), abs(room.y - 3.60)));
  float place = (1.0 - smoothstep(0.09, 0.13, edge)) * smoothstep(1.85, 1.95, room.z) * (1.0 - smoothstep(2.62, 2.68, room.z));
  // 手前の壁の天袋の襖(x 0〜1.65m、高さ 2.43m まで。壁と同じ色の紙なので色では分けられない。モデルに光線を当てて範囲を測った)は外す
  float cabinet = (1.0 - smoothstep(0.10, 0.14, abs(room.y - 0.02))) * (1.0 - smoothstep(1.62, 1.68, room.x)) * (1.0 - smoothstep(2.41, 2.45, room.z));
  place *= 1.0 - cabinet;
  // 土壁(砂壁)の色: 接写写真(src/closeup_wall.png)の壁の色味に置き換える。明るさは焼き込みテクスチャの陰影を残して 0.72 倍
  // 色の塗り分けは粒より広く取り、白く飛ぶほど薄くする(境目を作らない)。距離に関係なく掛ける
  float toneTint = smoothstep(0.35, 0.50, lum) * smoothstep(0.86, 0.93, c.g / max(c.r, 0.001)) * smoothstep(0.55, 0.68, warm) * (1.0 - smoothstep(0.86, 1.02, warm));
  
  c = mix(c, lum * 0.72 * vec3(1.4686, 0.9215, 0.3743), _vs2fs_location5 * place * toneTint);
  float w = _vs2fs_location5 * place * tone * _vs2fs_location6;
  if (w > 0.003) {
    // 下の長さ(mm)は「1mm = 4 画素」のときの値。縮尺の見込みを変えたら 0.6667 倍に伸び縮みさせる(いまは 1mm = 6 画素)
    vec2 q = p.xy / 0.6667; px /= 0.6667;
    // 粒は凹凸。灯りの向き(面に沿った成分)にずらした 2 点の高さの差 = 浮き彫りの明暗にする。帯ごとの強さは接写写真から測って合わせ込んだ値
    vec2 L = normalize(_vs2fs_location2.xy + vec2(1e-4, 0.0));
    #define EMB(lam) (band(q + L * (lam) * 0.25, lam, px) - band(q - L * (lam) * 0.25, lam, px))
    // 粗い帯は浮き彫り、細かい帯(2mm 以下)は ほぐれた粒 = 浮き彫り + 向きの無い粒を少し
    #define GR(lam) (0.35 * band(q + (lam) * 71.0, lam, px) + 0.85 * EMB(lam))
    float d = 0.1012 * EMB(0.008) + 0.2454 * EMB(0.004) + 0.3080 * GR(0.002) + 0.4031 * GR(0.001) + 0.4938 * GR(0.0007);
    // 粒どうしのすき間の暗い筋(接写で見える、ほぐれた粒の縁)
    d -= 0.3080 * 0.5 * (1.0 - smoothstep(0.0, 0.30, abs(band(q + 3.7, 0.0025, px)))) * (1.0 - smoothstep(0.3, 0.8, px / 0.0012));
    c *= max(1.0 + w * d, 0.25);
    // 小さな暗い穴(接写で数えた密度に近づけた。4mm の升目に 3 割、直径 0.5〜0.9mm)
    float fp = 1.0 - smoothstep(0.3, 0.8, px / 0.0007);
    if (fp > 0.0) {
      vec2 g = q / 0.004, gi = floor(g); float rad = 0.06 + 0.05 * h21(gi + 5.0);
      float pit = (1.0 - smoothstep(rad * 0.5, rad, length(fract(g) - 0.5 - 0.35 * h22(gi)))) * step(0.70, h21(gi + 17.0));
      c *= 1.0 - w * fp * pit * 0.55;
    }
  }
  fragColor = vec4(to_srgb(c), photo.a);
}
