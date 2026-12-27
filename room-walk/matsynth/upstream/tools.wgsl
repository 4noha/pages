// SPDX-License-Identifier: MPL-2.0
// Noise, grains and fades shared by solid.wgsl and earth.wgsl. The twins of the ones in src/solid.rs.

struct SolidRaw { c: vec3f, r: f32, h: f32 };

fn solid_ss(a: f32, b: f32, x: f32) -> f32 {
    let t = clamp((x - a) / (b - a), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}
fn solid_hash(x: i32, y: i32, z: i32) -> u32 {
    var h = u32(x) * 0x8da6b343u + u32(y) * 0xd8163841u + u32(z) * 0xcb1ab31fu;
    h ^= h >> 15u; h *= 0x2c1b3c6du; h ^= h >> 12u; h *= 0x297a2d39u;
    return h ^ (h >> 15u);
}
fn solid_unit(h: u32) -> f32 { return f32(h >> 8u) / 16777216.0; }
fn solid_own(seed: u32, k: i32) -> f32 { return solid_unit(solid_hash(i32(seed), k, 4177)); }
fn solid_three(h: u32) -> vec3f {
    return vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) / 1023.0;
}
fn solid_corner(c: vec3i, o: vec3i, f: vec3f) -> f32 {
    let q = c + o;
    return 2.8 * dot(solid_three(solid_hash(q.x, q.y, q.z)) - 0.5, f - vec3f(o));
}
fn solid_noise(p: vec3f) -> f32 {
    let i = floor(p);
    let f = p - i;
    let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    let c = vec3i(i);
    let a = mix(mix(solid_corner(c, vec3i(0, 0, 0), f), solid_corner(c, vec3i(1, 0, 0), f), u.x),
                mix(solid_corner(c, vec3i(0, 1, 0), f), solid_corner(c, vec3i(1, 1, 0), f), u.x), u.y);
    let b = mix(mix(solid_corner(c, vec3i(0, 0, 1), f), solid_corner(c, vec3i(1, 0, 1), f), u.x),
                mix(solid_corner(c, vec3i(0, 1, 1), f), solid_corner(c, vec3i(1, 1, 1), f), u.x), u.y);
    return mix(a, b, u.z);
}
fn solid_fbm(p: vec3f) -> f32 {
    return solid_noise(p) + 0.5 * solid_noise(p * 2.03 + vec3f(17.3, 5.1, 9.7))
        + 0.25 * solid_noise(p * 4.11 + vec3f(3.7, 41.3, 23.9));
}
fn solid_keep(w: f32, px: f32) -> f32 { return solid_ss(1.0, 3.0, w / max(px, 1e-6)); }
// Grains packed tight: x distance to the nearest border (cells), y z w random per grain.
fn solid_grains(p: vec3f) -> vec4f {
    let i = floor(p);
    let f = p - i;
    let c = vec3i(i);
    var a = 9.0; var b = 9.0; var id = 0u;
    for (var k = 0; k < 27; k++) {
        let o = vec3i(k % 3, (k / 3) % 3, k / 9) - 1;
        let h = solid_hash(c.x + o.x, c.y + o.y, c.z + o.z);
        let q = vec3f(o) + solid_three(h) - f;
        let d = dot(q, q);
        if (d < a) { b = a; a = d; id = h; } else if (d < b) { b = d; }
    }
    return vec4f(sqrt(b) - sqrt(a), solid_three((id * 0x9e3779b1u) ^ (id >> 13u)));
}

