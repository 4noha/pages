
// ---- ここから下は 3dstudio の部屋ビューア用の包み(自作。上は Matsynth の tools.wgsl + solid.wgsl) ----
// 写真のテクスチャはそのまま使い、塗り壁の所だけ、近づいたときの細かい粒と凹凸を計算で重ねる。
const RW_MATTER: u32 = %MATTER%;
const RW_TINT: vec3f = vec3f(%TINT%);
const RW_STRENGTH: f32 = %STRENGTH%;

@group(0) @binding(0) var rw_tex: texture_2d<f32>;
@group(0) @binding(1) var rw_smp: sampler;

struct RwIn {
    @location(0) p: vec3f,
    @location(1) n: vec3f,
    @location(2) l: vec3f,
    @location(3) v: vec3f,
    @location(4) uv: vec2f,
    @location(5) mask: f32,          // 壁の面らしさ(法線が水平なら 1)
    @location(6) on: f32,            // 0 なら写真のまま(切り替え用)
    @location(7) room: vec3f,        // 部屋の座標(m)
};

fn rw_srgb(c0: vec3f) -> vec3f {
    let c = clamp(c0, vec3f(0.0), vec3f(1.0));
    return mix(c * 12.92, 1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), c));
}

@fragment
fn fs(i: RwIn) -> @location(0) vec4f {
    let photo = textureSample(rw_tex, rw_smp, i.uv);
    let px = max(length(fwidth(i.p)), 0.00002);
    var c = photo.rgb;
    // 塗り壁の色(明るいクリーム色)の所だけに掛ける。木部・紙・小物は写真のまま
    let lum = dot(c, vec3f(0.2126, 0.7152, 0.0722));
    let warm = c.b / max(c.r, 0.001);
    let tone = smoothstep(0.30, 0.42, lum) * smoothstep(0.38, 0.50, warm) * (1.0 - smoothstep(0.80, 0.92, warm));
    // 1 画素が 1.5mm より粗い距離では写真のままで足りるので消す
    let near = 1.0 - smoothstep(0.0008, 0.0030, px);
    // 塗り壁の場所: 部屋の外周の壁の面(模型で測った位置)から 9cm 以内で、鴨居より上・天井より下
    let edge = min(min(abs(i.room.x + 0.05), abs(i.room.x - 3.54)), min(abs(i.room.y - 0.02), abs(i.room.y - 3.60)));
    let place = (1.0 - smoothstep(0.09, 0.13, edge)) * smoothstep(1.85, 1.95, i.room.z) * (1.0 - smoothstep(2.62, 2.68, i.room.z));
    let w = i.mask * place * tone * near * i.on * RW_STRENGTH;
    if (w > 0.003) {
        var a: SolidAt;
        a.p = i.p; a.n = normalize(i.n); a.half_ = vec3f(4.0, 4.0, 0.02); a.tint = RW_TINT;
        a.matter = RW_MATTER; a.seed = 7u; a.face = SOLID_FINISHED; a.px = px;
        a.burn = 0.0; a.wet = 0.0; a.wear = 0.0;
        let k = solid_look(a);
        // 同じ場所を「粗い目」でも計算する。細部は平均に溶けるので、割れば細部だけが残り、写真の色は変わらない
        a.px = 0.03;
        let k0 = solid_look(a);
        let n = normalize(k.normal);
        let l = normalize(i.l);
        let flat_diff = max(dot(a.n, l), 0.25);
        let shade = 0.4 + 0.6 * clamp(max(dot(n, l), 0.0) / flat_diff, 0.0, 2.0);
        let grain = dot(k.albedo, vec3f(0.2126, 0.7152, 0.0722)) / max(dot(k0.albedo, vec3f(0.2126, 0.7152, 0.0722)), 0.01);
        c = c * mix(1.0, clamp(grain * shade, 0.3, 1.8), w);
    }
    return vec4f(rw_srgb(c), photo.a);
}
