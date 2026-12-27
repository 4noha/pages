
// ---- ここから下は 3dstudio の部屋ビューア用の包み(自作。上は Matsynth の tools.wgsl + solid.wgsl) ----
// 部材 1 個ぶんの面を、テクスチャなしで計算だけで塗る。%...% は build.sh が材料ごとに置き換える。
const RW_MATTER: u32 = %MATTER%;
const RW_TINT: vec3f = vec3f(%TINT%);
const RW_WEAR: f32 = %WEAR%;
const RW_GAIN: vec3f = vec3f(%GAIN%);

struct RwIn {
    @location(0) p: vec3f,                          // 部材の座標(m)。x が木目の向き、z が厚み
    @location(1) n: vec3f,                          // 部材の座標での法線
    @location(2) l: vec3f,                          // 光の向き(点から灯りへ)
    @location(3) v: vec3f,                          // 視線(点から目へ)
    @location(4) @interpolate(flat) half_: vec3f,   // 部材の大きさの半分
    @location(5) @interpolate(flat) seed: f32,      // 部材ごとの乱数
    @location(6) gain: f32,                         // 明るさ(奥ほど暗くする用)
};

fn rw_srgb(c0: vec3f) -> vec3f {
    let c = clamp(c0, vec3f(0.0), vec3f(1.0));
    return mix(c * 12.92, 1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), c));
}

@fragment
fn fs(i: RwIn) -> @location(0) vec4f {
    var a: SolidAt;
    a.p = i.p; a.n = normalize(i.n); a.half_ = i.half_; a.tint = RW_TINT;
    a.matter = RW_MATTER; a.seed = u32(i.seed); a.face = SOLID_FINISHED;
    a.px = max(length(fwidth(i.p)), 0.00002);
    a.burn = 0.0; a.wet = 0.0; a.wear = RW_WEAR;
    let k = solid_look(a);
    // 部屋は焼き込み照明なので、ここだけ簡単な照明を当てる: 細かい凹凸の陰影 + 弱い艶
    let n = normalize(k.normal);
    let l = normalize(i.l);
    let h = normalize(l + normalize(i.v));
    let flat_diff = max(dot(a.n, l), 0.25);
    let shade = 0.55 + 0.45 * clamp(max(dot(n, l), 0.0) / flat_diff, 0.0, 2.0);
    let gloss = pow(max(dot(n, h), 0.0), mix(160.0, 8.0, k.rough)) * (1.0 - k.rough) * 0.18;
    return vec4f(rw_srgb((k.albedo * RW_GAIN * shade + vec3f(gloss)) * i.gain), 1.0);
}
