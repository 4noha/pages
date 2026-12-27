// SPDX-License-Identifier: MPL-2.0
// Materials that go all the way through: solid_look(SolidAt) -> SolidLook. No bindings.
// The twin of src/solid.rs, which explains each step; tests/solid_gpu.rs holds the two together.

const SOLID_PINE = 0u;
const SOLID_OAK = 1u;
const SOLID_MAPLE = 2u;
const SOLID_PAINTED_WOOD = 3u;
const SOLID_FIBRE_CEMENT = 4u;
const SOLID_OSB = 5u;
const SOLID_DRYWALL = 6u;
const SOLID_BRICK = 7u;
const SOLID_MORTAR = 8u;
const SOLID_CONCRETE = 9u;
const SOLID_SHINGLE = 10u;
const SOLID_TILE = 11u;
const SOLID_BATT = 12u;
const SOLID_CARPET = 13u;
const SOLID_LINEN = 14u;
const SOLID_LEATHER = 15u;
const SOLID_GRANITE = 16u;
const SOLID_QUARTZ = 17u;
const SOLID_PORCELAIN = 18u;
const SOLID_BRUSHED_STEEL = 19u;
const SOLID_CHROME = 20u;
const SOLID_ALUMINIUM = 21u;
const SOLID_MILL_STEEL = 22u;
const SOLID_FELT = 23u;
const SOLID_HOUSEWRAP = 24u;
const SOLID_STONE = 25u;
const SOLID_FLOORBOARD = 26u;

const SOLID_FINISHED = 0u;
const SOLID_SAWN = 1u;
const SOLID_BROKEN = 2u;

struct SolidAt {
    p: vec3f,       // place in the piece: x along it, y across, z through; origin in the middle, metres
    n: vec3f,       // normal there, same space
    half_: vec3f,   // half the size of the whole piece as it was made
    tint: vec3f,    // paint, glaze or clay, linear
    matter: u32,
    seed: u32,
    face: u32,      // SOLID_FINISHED, SOLID_SAWN or SOLID_BROKEN
    px: f32,        // width of a pixel there, metres
    burn: f32,      // 0 none, 0.3 scorched, 1 charred
    wet: f32,       // 0 dry .. 1 soaked
    wear: f32,      // 0 new .. 1 worn out: painted wood, oak, maple, floorboards
};
struct SolidLook {
    albedo: vec3f,  // linear
    normal: vec3f,  // same space as the input
    rough: f32,
    height: f32,    // relief above the face, metres
    metal: f32,     // 1 bare metal (albedo is then its reflection colour), 0 anything else
};
struct SolidWood {
    early: vec3f, late: vec3f, knot: vec3f,
    ring: f32, band: f32, fall: f32, pores: f32, rays: f32, knots: f32,
};
fn solid_pine() -> SolidWood {
    return SolidWood(vec3f(0.62, 0.41, 0.205), vec3f(0.40, 0.195, 0.070), vec3f(0.135, 0.055, 0.020), 0.0034, 0.62, 0.03, 0.0, 0.0, 2.6);
}
fn solid_oak() -> SolidWood {
    return SolidWood(vec3f(0.33, 0.185, 0.082), vec3f(0.46, 0.275, 0.135), vec3f(0.12, 0.055, 0.024), 0.0026, 0.55, 0.10, 1.0, 1.0, 0.25);
}
fn solid_maple() -> SolidWood {
    return SolidWood(vec3f(0.60, 0.42, 0.26), vec3f(0.50, 0.32, 0.175), vec3f(0.22, 0.11, 0.05), 0.0030, 0.30, 0.04, 0.12, 0.35, 0.15);
}

fn solid_wood(w: SolidWood, s: u32, thick: f32, px: f32, p: vec3f) -> SolidRaw {
    let off = vec3f(solid_own(s, 1), solid_own(s, 2), solid_own(s, 3)) * 90.0;
    let away = mix(0.015, 0.13, solid_own(s, 4)) + thick;
    let turn = (solid_own(s, 5) - 0.5) * 2.4;
    let x = p.x;
    let bow = 0.006 * solid_noise(vec3f(x * 1.7 + off.x, off.y, 0.5));
    let y = p.y - away * sin(turn) - (solid_own(s, 6) - 0.5) * 0.05 * x - bow;
    let z = p.z + away * cos(turn) - (solid_own(s, 7) - 0.5) * 0.07 * x - 0.7 * bow;
    var r = max(sqrt(y * y + z * z), 1e-5);
    let cy = y / r; let cz = z / r;

    var knot = 0.0; var knot_ring = 0.0;
    let gap = 1.0 / w.knots;
    let kx = i32(floor((x + off.z) / gap));
    for (var k = -1; k <= 1; k++) {
        let h = solid_hash(kx + k, i32(s), 91);
        let q = solid_three(h);
        let at = f32(kx + k) * gap + gap * q.x - off.z;
        let dir = vec2f(cos(q.y * 6.2831853), sin(q.y * 6.2831853));
        let along = y * dir.x + z * dir.y;
        if (along <= 0.0) { continue; }
        let size = mix(0.004, 0.012, q.z) * min(along / 0.06, 1.3);
        let side = y * dir.y - z * dir.x;
        let dx = x - at - 0.35 * along;
        let wob = 1.0 + 0.22 * solid_noise(vec3f(dx * 90.0, side * 90.0, f32(h) * 1e-8));
        let d = sqrt(dx * dx * 0.55 + side * side) * wob;
        let e = d / (1.9 * size);
        r += 1.9 * size * exp(-e * e);
        let inside = solid_ss(size * 1.08, size * 0.90, d);
        if (inside > knot) { knot = inside; knot_ring = d / 0.0011; }
    }

    let wave = solid_noise(vec3f(x * 2.2 + off.x, cy * 2.0 + off.y, cz * 2.0)) * 1.1
        + solid_noise(vec3f(x * 9.0 + off.y, cy * 7.0, cz * 7.0 + off.z)) * 0.22;
    var t = r / w.ring + wave;
    t += 0.9 * solid_noise(vec3f(t * 0.23, off.z, 3.5));
    let year = floor(t);
    let f = t - year;
    let good = solid_unit(solid_hash(i32(year), i32(s), 17));
    var late = solid_ss(1.0 - w.band * mix(0.7, 1.25, good), 1.0 - w.fall, f) * solid_ss(1.0, 1.0 - w.fall, f);
    late = mix(w.band * 0.42, late, solid_keep(w.ring, px)) * mix(0.65, 1.0, good);
    var c = mix(w.early, w.late, late);
    var h = late * 0.00002;

    let fibre = solid_noise(vec3f(x * 9.0 + off.x, p.y * 1500.0 + off.y, p.z * 1500.0)) * solid_keep(0.0007, px)
        + 0.8 * solid_noise(vec3f(x * 4.0 + off.z, p.y * 420.0, p.z * 420.0 + off.x)) * solid_keep(0.0024, px);
    let streak = solid_noise(vec3f(x * 1.6 + off.y, p.y * 130.0 + off.z, p.z * 130.0));
    c *= 1.0 + 0.085 * fibre + 0.055 * streak;
    h += 0.000006 * fibre;

    let around = atan2(cy, cz) * max(r, 0.02);
    if (w.pores > 0.0) {
        let row = select(1.0, solid_ss(0.42, 0.10, f), w.pores > 0.5);
        let kp = solid_keep(0.0005, px);
        let tube = solid_ss(0.16, 0.46, solid_noise(vec3f(x * 62.0 + off.y, r * 2600.0, around * 2600.0))) * row * w.pores;
        c *= 1.0 - 0.52 * mix(0.22 * row * w.pores, tube, kp);
        let tick = solid_ss(0.05, 0.5, solid_noise(vec3f(x * 34.0 + off.z, r * 900.0, around * 900.0))) * row * w.pores * solid_keep(0.0011, px);
        c *= 1.0 - 0.26 * tick;
        h -= 0.00005 * tube * kp;
    }
    if (w.rays > 0.0) {
        let fleck = solid_ss(0.38, 0.60, solid_noise(vec3f(x * 40.0 + off.x, r * 95.0, around * 1500.0))) * w.rays * solid_keep(0.0007, px);
        c = mix(c, (w.late + vec3f(0.05, 0.05, 0.04)) * 1.05, 0.42 * fleck);
    }
    c *= 1.0 + 0.24 * (solid_own(s, 8) - 0.5) + 0.07 * solid_noise(vec3f(x * 3.0 + off.z, p.y * 14.0, p.z * 14.0));
    c.z *= 1.0 + 0.16 * (solid_own(s, 9) - 0.5);

    if (knot > 0.0) {
        let rings = 0.5 + 0.5 * sin(knot_ring * 3.14159265 + 2.0 * solid_noise(p * 160.0));
        c = mix(c, mix(w.knot, (w.knot + w.late) * 0.62, rings * 0.55), knot * 0.92);
        c *= 1.0 - 0.45 * knot * (1.0 - knot) * 4.0;
        h += knot * 0.00003;
    }
    return SolidRaw(c, 0.62 - 0.06 * late, h);
}

fn solid_worked(a: SolidAt, p: vec3f, w0: SolidRaw) -> SolidRaw {
    var w = w0;
    let end = abs(a.n.x);
    if (a.face == SOLID_SAWN) {
        let run = select(p.x + p.y * p.y * 0.9, p.y + p.z * p.z * 0.8, end > 0.7);
        let mark = solid_noise(vec3f(run * 420.0, solid_own(a.seed, 21) * 50.0, 0.5))
            + 0.5 * solid_noise(vec3f(run * 1100.0, 9.5, solid_own(a.seed, 22) * 50.0));
        w.h += 0.00005 * mark * solid_keep(0.0024, a.px);
        w.c *= (0.93 + 0.05 * mark) * mix(1.0, 0.72, solid_ss(0.5, 0.9, end));
        w.r = 0.86;
    } else if (a.face == SOLID_BROKEN) {
        let o = solid_own(a.seed, 23) * 40.0;
        let g = solid_grains(vec3f(p.x * 7.0 + o, p.y * 260.0 + 0.8 * solid_noise(vec3f(o, p.y * 300.0, p.z * 300.0)), p.z * 330.0));
        let fine = solid_grains(vec3f(p.x * 16.0 + o, p.y * 520.0, p.z * 700.0));
        let tear = solid_noise(vec3f(p.x * 14.0, p.y * 95.0 + o, p.z * 95.0));
        w.h += (0.0030 * tear + 0.0017 * (g.y - 0.5) * solid_ss(0.0, 0.25, g.x)
            + 0.0011 * (fine.y - 0.5) * solid_ss(0.0, 0.2, fine.x)) * solid_keep(0.002, a.px);
        let shade = (1.0 + 0.28 * tear + 0.30 * (g.y - 0.5) + 0.22 * (fine.y - 0.5)) * mix(0.84, 1.0, solid_ss(0.0, 0.14, g.x));
        w.c = mix(w.c, vec3f(0.62, 0.45, 0.26), 0.25) * shade;
        w.r = 0.93;
    }
    return w;
}
fn solid_varnish(w: SolidRaw, rough: f32, fill: f32) -> SolidRaw {
    return SolidRaw(pow(max(w.c, vec3f(0.0)), vec3f(1.12)) * 1.02, rough, w.h * (1.0 - fill));
}
fn solid_paint(a: SolidAt, p: vec3f, under: f32, brush: bool) -> SolidRaw {
    let o = solid_own(a.seed, 31) * 40.0;
    var h: f32; var w: f32;
    if (brush) {
        h = 0.000010 * (solid_noise(vec3f(p.x * 7.0 + o, p.y * 900.0, p.z * 900.0))
            + 0.6 * solid_noise(vec3f(p.x * 3.0, p.y * 2100.0 + o, p.z * 2100.0)));
        w = 0.0011;
    } else {
        h = 0.000045 * (solid_noise(vec3f(p.x * 520.0 + o, p.y * 520.0, 1.5))
            + 0.6 * solid_noise(vec3f(p.x * 1150.0, p.y * 1150.0 + o, 7.5)));
        w = 0.0019;
    }
    let dirt = 0.5 * solid_fbm(vec3f(p.x * 3.0 + o, p.y * 3.0, p.z * 3.0));
    return SolidRaw(a.tint * (1.0 + 0.035 * dirt), 0.42 + 0.05 * dirt, h * solid_keep(w, a.px) + under);
}

fn solid_osb(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = vec2f(solid_own(a.seed, 1), solid_own(a.seed, 2)) * 60.0;
    let flat_ = abs(a.n.z);
    var c = vec3f(0.42, 0.26, 0.135);
    var h = -0.0006; var top = -1.0;
    let core = solid_ss(0.0, 0.004, a.half_.z - abs(p.z));
    let ply = i32(floor(p.z / 0.0007));
    let q0 = vec2i(floor((p.xy + o) / vec2f(0.065, 0.032)));
    for (var layer = 0; layer < 6; layer++) {
        for (var k = 0; k < 9; k++) {
            let l = select(layer + ply * 6, layer, flat_ > 0.5);
            let g = q0 + vec2i(k % 3, k / 3) - 1;
            let id = solid_hash(g.x, g.y, l * 131 + i32(a.seed) % 977);
            let q = solid_three(id);
            let e = solid_three((id * 0x9e3779b1u) ^ (id >> 11u));
            let turn = (q.z - 0.5) * mix(1.1, 3.1, core);
            let d = p.xy + o - (vec2f(g) + q.xy) * vec2f(0.065, 0.032);
            let sn = sin(turn); let cs = cos(turn);
            let u = d.x * cs + d.y * sn;
            let v = d.y * cs - d.x * sn;
            let lu = mix(0.022, 0.056, e.x);
            let lv = mix(0.0016, 0.0115, e.y * e.y);
            let over = e.z + f32(layer) * 0.35;
            // most flakes are nowhere near: skip their noise
            if (over <= top || abs(u) > lu + 0.006 || abs(v) > lv + 0.002) { continue; }
            let ragged = 0.0045 * solid_noise(vec3f(v * 130.0, f32(l) * 7.7, e.z * 30.0)) + 0.0012 * solid_noise(vec3f(v * 900.0, 4.5, e.z * 30.0));
            let edge = min(lu - abs(u) + ragged, lv - abs(v) + 0.0012 * solid_noise(vec3f(u * 45.0, 3.3, e.x * 50.0)));
            if (edge > 0.0) {
                top = over;
                let grain = solid_noise(vec3f(u * 14.0 + q.x * 50.0, v * 900.0, 0.5)) * solid_keep(0.0011, a.px)
                    + 0.9 * solid_noise(vec3f(u * 6.0, v * 260.0, e.y * 40.0));
                let kind = e.x * 0.55 + q.y * 0.45;
                var base = mix(vec3f(0.66, 0.46, 0.255), vec3f(0.52, 0.285, 0.145), solid_ss(0.35, 0.65, kind));
                base = mix(base, vec3f(0.27, 0.125, 0.065), solid_ss(0.84, 0.92, kind));
                let stain = solid_noise(vec3f(u * 22.0 + q.x * 90.0, v * 75.0, e.z * 60.0));
                c = base * ((1.0 + 0.10 * grain + 0.22 * stain) * mix(0.86, 1.1, q.z) * mix(0.84, 1.0, solid_ss(0.0, 0.0010, edge)));
                h = -0.00045 + 0.00014 * over + 0.00003 * grain + 0.00008 * solid_ss(0.0, 0.001, edge);
            }
        }
    }
    let bits = solid_grains(vec3f(p.x * 150.0 + o.x + 0.8 * solid_noise(vec3f(p.x * 90.0, p.y * 90.0, 2.5)), p.y * 620.0 + o.y + 2.0 * solid_noise(vec3f(p.x * 60.0, p.y * 60.0, 9.5)), 0.5));
    let drift = solid_ss(-0.15, 0.55, solid_noise(vec3f(p.x * 23.0 + o.y, p.y * 34.0, 5.5)));
    let bit = solid_ss(0.02, 0.25, bits.x) * solid_keep(0.0016, a.px) * drift;
    c = mix(c, vec3f(0.13, 0.075, 0.042), 0.55 * bit * solid_ss(0.80, 0.90, bits.y));
    c = mix(c, vec3f(0.62, 0.43, 0.235), 0.45 * bit * solid_ss(0.60, 0.80, bits.z));
    if (flat_ < 0.5) {
        let line = solid_noise(vec3f(p.x * 60.0, p.y * 60.0, p.z * 1900.0));
        return SolidRaw(c * (0.72 + 0.34 * line), 0.9, 0.00012 * line);
    }
    if (a.face == SOLID_BROKEN) {
        let t = solid_noise(p * vec3f(130.0, 300.0, 700.0));
        return SolidRaw(c * (1.05 + 0.2 * t), 0.95, h + 0.0012 * t);
    }
    return SolidRaw(c, 0.58, h);
}

fn solid_drywall(a: SolidAt, p: vec3f) -> SolidRaw {
    let deep = a.half_.z - abs(p.z);
    let o = solid_own(a.seed, 1) * 40.0;
    if (abs(a.n.z) > 0.7 && a.face == SOLID_FINISHED) {
        if (p.z > 0.0) {
            let peel = solid_ss(-0.10, 0.45, solid_noise(vec3f(p.x * 210.0 + o, p.y * 210.0, 2.5))
                + 0.45 * solid_noise(vec3f(p.x * 470.0, p.y * 470.0 + o, 5.5)));
            var w = solid_paint(a, p, 0.00010 * peel * solid_keep(0.004, a.px), false);
            w.r = 0.60;
            return w;
        }
        let f = solid_noise(vec3f(p.x * 300.0, p.y * 1400.0 + o, 4.5)) + solid_noise(vec3f(p.x * 900.0 + o, p.y * 700.0, 8.5));
        return SolidRaw(vec3f(0.33, 0.27, 0.205) * (1.0 + 0.10 * f * solid_keep(0.0012, a.px)), 0.93, 0.000012 * f);
    }
    let b = solid_grains(p * 640.0 + vec3f(o, 0.0, 0.0));
    let hole = solid_ss(0.42, 0.72, b.x) * min(b.y * 1.6, 1.0) * solid_keep(0.0016, a.px);
    let crumb = solid_fbm(p * 190.0 + vec3f(o, 0.0, 0.0));
    let glass = solid_ss(0.55, 0.62, solid_noise(p * vec3f(60.0, 1300.0, 1300.0)));
    var c = vec3f(0.74, 0.73, 0.70) * ((1.0 - 0.30 * hole) * (1.0 + 0.05 * crumb));
    c = mix(c, vec3f(0.80), 0.3 * glass);
    var h = -0.00025 * hole;
    if (a.face == SOLID_BROKEN) { h += 0.0013 * crumb; }
    let paper = solid_ss(0.00046, 0.00038, deep);
    let pc = select(vec3f(0.33, 0.27, 0.205), vec3f(0.62, 0.60, 0.54), p.z > 0.0);
    c = mix(c, pc * (0.92 + 0.15 * solid_noise(p * 1500.0)), paper);
    return SolidRaw(c, 0.95, h + 0.0003 * paper);
}

fn solid_edge_near(a: SolidAt, p: vec3f) -> f32 {
    let e = select(vec3f(9.0), a.half_ - abs(p), abs(a.n) < vec3f(0.7));
    return min(e.x, min(e.y, e.z));
}
fn solid_brick(a: SolidAt, p: vec3f) -> SolidRaw {
    let s = a.seed;
    let q = p + vec3f(solid_own(s, 1), solid_own(s, 2), solid_own(s, 3)) * 50.0;
    var clay = a.tint * mix(1.28, 0.72, solid_own(s, 4));
    clay = mix(clay, vec3f(0.060, 0.030, 0.028), solid_ss(0.82, 1.0, solid_own(s, 5)) * 0.7);
    clay *= mix(vec3f(0.88, 0.82, 1.05), vec3f(1.20, 1.48, 1.30), solid_own(s, 8));
    let cloud = solid_fbm(q * 26.0);
    let speck = solid_grains(q * 520.0);
    let big = solid_grains(q * 330.0 + vec3f(solid_noise(q * 700.0), solid_noise(q * 700.0 + vec3f(7.0, 0.0, 0.0)), 0.0) * 0.5);
    let ks = solid_keep(0.0019, a.px);
    var c = clay * (1.0 + 0.24 * cloud + 0.26 * (speck.y - 0.5) * ks);
    c = mix(c, vec3f(0.045, 0.026, 0.024), solid_ss(0.95, 0.97, big.y) * solid_ss(0.05, 0.4, big.x) * 0.6);
    c = mix(c, vec3f(0.40, 0.29, 0.21), solid_ss(0.982, 0.99, big.z) * solid_ss(0.08, 0.4, big.x) * 0.45);
    var h = 0.00010 * (speck.x - 0.35) * ks;
    var r = 0.90;
    if (a.face == SOLID_FINISHED) {
        let drag = solid_noise(q * vec3f(190.0, 60.0, 60.0)) * 0.6 + solid_noise(q * vec3f(60.0, 260.0, 260.0));
        let crease = solid_ss(0.34, 0.50, solid_noise(q * vec3f(24.0, 95.0, 95.0))) * solid_ss(-0.1, 0.4, solid_noise(q * 14.0));
        let flash = solid_ss(0.05, 0.75, solid_noise(q * vec3f(11.0, 17.0, 17.0)) + 0.5 * (solid_own(s, 6) - 0.3));
        c = mix(c, vec3f(0.085, 0.040, 0.036) * (1.0 + 0.4 * cloud), 0.62 * flash);
        c *= (1.0 + 0.10 * drag) * (1.0 - 0.45 * crease);
        let bloom = solid_ss(0.012, 0.0, solid_edge_near(a, p) + 0.007 * cloud) * solid_ss(0.1, 0.5, solid_noise(q * 60.0)) * solid_own(s, 7);
        c = mix(c, vec3f(0.46, 0.41, 0.36), 0.40 * bloom);
        let dent = solid_fbm(q * vec3f(70.0, 110.0, 110.0));
        c *= 1.0 + 0.10 * dent;
        h += 0.0004 * dent + 0.00016 * drag * solid_keep(0.004, a.px) - 0.0009 * crease + 0.0005 * cloud;
        r = 0.86;
    } else if (a.face == SOLID_SAWN) {
        c *= 1.06;
    } else {
        let step_ = solid_grains(q * 75.0);
        c *= 1.22 * (0.88 + 0.24 * step_.y);
        h += 0.0020 * cloud + 0.0030 * (step_.y - 0.5) * solid_ss(0.0, 0.25, step_.x) + 0.0005 * (big.x - 0.3);
        r = 0.96;
    }
    return SolidRaw(c, r, h);
}

fn solid_mortar(a: SolidAt, p: vec3f) -> SolidRaw {
    let q = p + vec3f(solid_own(a.seed, 1) * 50.0, solid_own(a.seed, 2) * 50.0, 0.0);
    let sand = solid_grains(q * 1150.0);
    let cloud = solid_fbm(q * 45.0);
    let k = solid_keep(0.0012, a.px);
    var c = mix(vec3f(0.235, 0.220, 0.195), vec3f(0.31, 0.285, 0.24), solid_own(a.seed, 3)) * (1.0 + 0.13 * cloud);
    let g = mix(vec3f(0.40, 0.33, 0.24), vec3f(0.10, 0.085, 0.07), solid_ss(0.72, 0.80, sand.y));
    c = mix(c, g, 0.30 * solid_ss(0.05, 0.35, sand.x) * solid_ss(0.35, 0.60, sand.z) * k);
    return SolidRaw(c, 0.95, 0.00014 * (sand.x - 0.3) * k + select(0.0003, 0.0016, a.face == SOLID_BROKEN) * cloud);
}

fn solid_concrete(a: SolidAt, p: vec3f) -> SolidRaw {
    let q = p + vec3f(solid_own(a.seed, 1), solid_own(a.seed, 2), solid_own(a.seed, 3)) * 50.0;
    let cloud = solid_fbm(q * 3.1);
    let blot = solid_fbm(q * 19.0);
    let fine = solid_fbm(q * 130.0) * solid_keep(0.005, a.px);
    let sand = solid_grains(q * 700.0);
    let k = solid_keep(0.0014, a.px);
    var c = mix(vec3f(0.285, 0.270, 0.240), vec3f(0.33, 0.305, 0.262), solid_own(a.seed, 4))
        * (1.0 + 0.14 * cloud + 0.15 * blot + 0.13 * fine + 0.14 * (sand.y - 0.5) * k);
    if (a.face == SOLID_FINISHED) {
        var h = 0.00004 * (sand.x - 0.3) * k + 0.00025 * cloud;
        if (a.n.z > 0.7) {
            let x = q.x + 0.004 * solid_noise(vec3f(q.y * 3.0, 1.5, 0.5));
            let g = solid_noise(vec3f(x * 330.0, q.y * 2.6, 2.5)) + 0.7 * solid_noise(vec3f(x * 720.0, q.y * 5.0, 6.5));
            let press = 0.55 + 0.45 * solid_ss(-0.4, 0.4, solid_noise(vec3f(x * 9.0, q.y * 1.3, 8.5)));
            let kg = solid_keep(0.003, a.px);
            h += 0.00034 * g * press * kg;
            c *= 1.0 + 0.11 * g * press * kg;
        }
        let pit = solid_ss(0.60, 0.70, solid_noise(q * 260.0)) * solid_ss(0.0, 0.3, solid_noise(q * 13.0)) * solid_keep(0.004, a.px);
        return SolidRaw(c * (1.0 - 0.45 * pit), 0.88, h - 0.0007 * pit);
    }
    let bend = vec3f(solid_noise(q * 120.0), solid_noise(q * 120.0 + vec3f(31.0, 0.0, 0.0)), solid_noise(q * 120.0 + vec3f(0.0, 57.0, 0.0)));
    let st = solid_grains(q * 82.0 + bend * 0.30);
    let least = mix(0.12, 0.62, st.w * st.w);
    let stone = solid_ss(least, least + 0.07, st.x) * solid_ss(0.30, 0.32, st.y);
    let sc = mix(vec3f(0.17, 0.165, 0.155), vec3f(0.36, 0.30, 0.23), st.z) * (0.9 + 0.35 * (st.w - 0.5) + 0.12 * blot);
    c = mix(c, sc, stone);
    if (a.face == SOLID_SAWN) { return SolidRaw(c, mix(0.8, 0.5, stone), -0.00005 * (1.0 - stone)); }
    let out = select(-1.0, 1.0, st.z > 0.5);
    return SolidRaw(c * 1.08, 0.95, 0.0022 * blot + 0.0032 * out * stone * solid_ss(least, least + 0.4, st.x));
}

fn solid_shingle(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    let deep = a.half_.z - p.z;
    if (((a.n.z < 0.5 || a.face != SOLID_FINISHED) && deep > 0.0011) || a.n.z < -0.5) {
        let g = solid_ss(0.35, 0.5, solid_noise(vec3f(p.x * 90.0 + o, p.y * 1700.0, p.z * 1700.0)));
        let b = solid_fbm((p + vec3f(o, 0.0, 0.0)) * 160.0);
        return SolidRaw(mix(vec3f(0.016, 0.015, 0.014) * (1.0 + 0.3 * b), vec3f(0.12, 0.115, 0.105), 0.35 * g), 0.62, 0.0004 * b);
    }
    let q = vec3f(p.x * 690.0 + o, p.y * 690.0, 0.5);
    let g = solid_grains(q);
    let k = solid_keep(0.0014, a.px);
    let t = a.tint;
    let blend = solid_ss(-0.45, 0.45, solid_noise(vec3f(p.x * 7.0 + o, p.y * 5.0, 3.5)) + 1.3 * (solid_own(a.seed, 2) - 0.5));
    let warm = t * vec3f(1.75, 1.45, 1.12);
    let pale = t * 2.1 + 0.03;
    let dark = t * 0.34;
    let w1 = mix(0.16, 0.44, blend);
    let w2 = mix(0.10, 0.22, 1.0 - blend) * 0.6;
    var c = mix(t, warm, solid_ss(1.0 - w1 - 0.01, 1.0 - w1 + 0.01, g.y));
    c = mix(c, pale, solid_ss(1.0 - w2 - 0.01, 1.0 - w2 + 0.01, g.y));
    c = mix(dark, c, solid_ss(0.29, 0.31, g.y));
    c *= 0.75 + 0.5 * g.z;
    c = mix(mix(mix(mix(t, warm, w1), pale, w2), dark, 0.30), c, k);
    c *= 1.0 - mix(0.10, 0.72 * solid_ss(0.10, 0.0, g.x), k);
    let f = q - floor(q) - 0.5;
    let h = k * (0.00055 * solid_ss(0.0, 0.45, g.x) + 0.00022 * ((g.z - 0.5) * f.x + (g.w - 0.5) * f.y));
    let worn = solid_ss(0.42, 0.7, solid_noise(vec3f(p.x * 40.0, p.y * 40.0 + o, 9.5)));
    return SolidRaw(mix(c, vec3f(0.030, 0.028, 0.026), 0.35 * worn), 0.93, h);
}

fn solid_tile(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    let skin = a.half_.z - p.z;
    if ((a.n.z > 0.5 || skin < 0.0007) && a.face == SOLID_FINISHED) {
        let w = solid_fbm(vec3f(p.x * 28.0 + o, p.y * 28.0, 1.5));
        let thin = solid_ss(0.0018, 0.0, min(a.half_.x - abs(p.x), a.half_.y - abs(p.y)));
        let c = a.tint * ((1.0 + 0.018 * w) * mix(1.0, 0.90, thin) * (1.0 + 0.05 * (solid_own(a.seed, 2) - 0.5)));
        let pin = solid_ss(0.80, 0.86, solid_noise(vec3f(p.x * 900.0, p.y * 900.0 + o, 6.5)));
        return SolidRaw(c * (1.0 - 0.25 * pin), 0.09 + 0.02 * abs(w), 0.000035 * w - 0.0009 * thin * thin);
    }
    let g = solid_grains((p + vec3f(o, 0.0, 0.0)) * 1500.0);
    let b = solid_fbm((p + vec3f(o, 0.0, 0.0)) * 150.0);
    let glass = solid_ss(0.00075, 0.00060, skin);
    let c = mix(vec3f(0.55, 0.40, 0.29) * (1.0 + 0.10 * b + 0.14 * (g.y - 0.5) * solid_keep(0.0007, a.px)), a.tint, glass);
    return SolidRaw(c, mix(0.93, 0.15, glass), select(0.0, 0.0009 * b, a.face == SOLID_BROKEN) * (1.0 - glass));
}

fn solid_batt(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    if (a.n.z > 0.7 && a.face == SOLID_FINISHED) {
        let f = solid_noise(vec3f(p.x * 1300.0 + o, p.y * 260.0, 1.5)) + solid_noise(vec3f(p.x * 420.0, p.y * 900.0 + o, 4.5));
        let fold = solid_fbm(vec3f(p.x * 14.0 + o, p.y * 14.0, 2.5));
        return SolidRaw(vec3f(0.33, 0.205, 0.105) * (1.0 + 0.09 * f + 0.10 * fold), 0.80, 0.0012 * fold + 0.00002 * f);
    }
    let q = p + vec3f(o, 0.0, 0.0);
    let curl = vec3f(solid_noise(q * 70.0), solid_noise(q * 70.0 + vec3f(31.0, 0.0, 0.0)), solid_noise(q * 70.0 + vec3f(0.0, 57.0, 0.0)));
    let w = q + curl * 0.006;
    let clump = solid_fbm(w * vec3f(36.0, 36.0, 90.0));
    let t1 = 1.0 - min(abs(solid_noise(w * vec3f(420.0, 420.0, 700.0)) * 4.0), 1.0);
    let t2 = 1.0 - min(abs(solid_noise(w * vec3f(1100.0, 1100.0, 1500.0)) * 4.0), 1.0);
    let thread = 0.6 * t1 * solid_keep(0.0016, a.px) + 0.5 * t2 * solid_keep(0.0007, a.px);
    let lit = clamp(0.74 + 0.34 * clump + 0.30 * thread, 0.25, 1.25);
    let c = a.tint * pow(vec3f(lit), vec3f(0.55, 1.35, 1.2));
    return SolidRaw(mix(c, vec3f(0.86, 0.72, 0.72), 0.28 * thread), 1.0, 0.0035 * clump + 0.0006 * thread);
}

fn solid_siding(a: SolidAt, p: vec3f) -> SolidRaw {
    if (a.face != SOLID_FINISHED || a.n.z < 0.5) {
        let l = solid_noise(p * vec3f(50.0, 50.0, 2600.0));
        let f = solid_fbm(p * 230.0);
        return SolidRaw(vec3f(0.30, 0.29, 0.265) * (1.0 + 0.10 * l + 0.10 * f), 0.94, select(0.0, 0.0008 * f + 0.0004 * l, a.face == SOLID_BROKEN));
    }
    var plate = solid_oak();
    plate.ring = 0.0075; plate.band = 0.8; plate.fall = 0.35; plate.pores = 0.0; plate.rays = 0.0; plate.knots = 0.5;
    let line = solid_noise(vec3f(p.x * 11.0, p.y * 420.0, 4.5));
    let g = (solid_wood(plate, a.seed % 7u + 3u, 0.004, a.px, vec3f(p.x * 0.9, p.y * 0.45, 0.0)).h / 0.00002 - 0.4) * 0.00022
        + 0.00007 * line * solid_keep(0.0024, a.px);
    var w = solid_paint(a, p, g, true);
    let run = solid_fbm(vec3f(p.x * 22.0, p.y * 3.0, solid_own(a.seed, 41) * 30.0));
    w.c = mix(w.c, vec3f(0.20, 0.185, 0.155), min(0.07 * solid_ss(0.00006, -0.00006, g) + 0.05 * solid_ss(0.0, 0.8, run), 0.2));
    w.r = 0.58;
    return w;
}

// ---- src/solid/fittings.rs: what a house is fitted out and wrapped with

fn solid_o3(s: u32) -> vec3f { return vec3f(solid_own(s, 1), solid_own(s, 2), solid_own(s, 3)) * 50.0; }

fn solid_carpet(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    let up = p.z + a.half_.z;
    if (up < 0.0018) {
        let w = solid_noise(vec3f(p.x * 900.0 + o, p.y * 160.0, 1.5)) + solid_noise(vec3f(p.x * 160.0, p.y * 900.0 + o, 4.5));
        return SolidRaw(vec3f(0.34, 0.27, 0.175) * (1.0 + 0.16 * w), 0.95, 0.0001 * w);
    }
    let sway = vec2f(solid_noise(vec3f(p.x * 9.0 + o, p.y * 9.0, 2.5)), solid_noise(vec3f(p.x * 9.0, p.y * 9.0 + o, 7.5)));
    let lean = 0.35 * (up - 0.0018);
    let kf = solid_keep(0.0009, a.px);
    let fuzz = vec2f(solid_noise(vec3f(p.x * 1300.0, p.y * 1300.0 + o, p.z * 300.0)), solid_noise(vec3f(p.x * 1300.0 + o, p.y * 1300.0, p.z * 300.0 + 7.5))) * kf;
    let g = solid_grains(vec3f((p.x + sway.x * lean) * 330.0 + o + 0.30 * fuzz.x, (p.y + sway.y * lean) * 330.0 + 0.30 * fuzz.y, 0.5));
    let k = solid_keep(0.0042, a.px);
    let dome = solid_ss(-0.12, 0.62, g.x);
    let sn = sin(g.z * 6.2831853); let cs = cos(g.z * 6.2831853);
    let u = p.x * cs + p.y * sn; let v = p.y * cs - p.x * sn;
    let twist = solid_noise(vec3f(u * 420.0 + g.w * 40.0, v * 2600.0 + p.z * 500.0, g.y * 9.0)) * kf;
    let shade = mix(0.61, mix(0.34, 1.0, dome) * (0.84 + 0.32 * g.y) * (1.0 + 0.42 * twist), k);
    let brushed = 1.0 + 0.10 * solid_ss(-0.3, 0.3, sway.x + 0.4 * solid_noise(vec3f(p.x * 31.0, p.y * 31.0 + o, 3.5))) - 0.05;
    let warm = 1.0 + 0.10 * (g.w - 0.5) * k;
    return SolidRaw(a.tint * shade * brushed * vec3f(warm, 1.0, 1.0 / warm), 1.0,
        select(0.0004 * dome * k, 0.0012 * dome * k + 0.00016 * twist, a.n.z > 0.5));
}

fn solid_linen(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    let t = 0.00062;
    let x = p.x + 0.00035 * solid_noise(vec3f(p.y * 60.0, p.x * 130.0 + o, 1.5));
    let y = p.y + 0.00035 * solid_noise(vec3f(p.x * 60.0 + o, p.y * 130.0, 6.5));
    let i = i32(floor(x / t)); let j = i32(floor(y / t));
    let u = x / t - floor(x / t) - 0.5; let v = y / t - floor(y / t) - 0.5;
    let over = ((i + j) & 1) == 0;
    let s = i32(a.seed);
    let warp = solid_unit(solid_hash(i, s, 61)); let weft = solid_unit(solid_hash(j, s, 67));
    let fat_i = 0.40 + 0.09 * solid_noise(vec3f(warp * 50.0, p.y * 45.0, 2.5));
    let fat_j = 0.40 + 0.09 * solid_noise(vec3f(weft * 50.0, p.x * 45.0, 8.5));
    let across = select(v, u, over); let along = select(u, v, over);
    let fat = select(fat_j, fat_i, over); let yarn = select(weft, warp, over);
    let round_ = 1.0 - (across / fat) * (across / fat);
    let hole = solid_ss(-0.05, 0.10, round_);
    let up = sqrt(max(round_, 0.0)) * (1.0 - 1.6 * along * along);
    let fibre = solid_noise(vec3f(across * 9.0 + yarn * 70.0, along * 1.5 + f32(i + 3 * j) * 1.7, 0.5));
    let k = solid_keep(0.0013, a.px);
    let fine = mix(0.30, 1.0, hole) * mix(0.80, 1.06, max(up, 0.0)) * (1.0 + 0.10 * fibre * hole);
    let bands = 1.0 + 0.13 * ((warp - 0.5) + (weft - 0.5)) * solid_keep(0.0011, a.px)
        + 0.03 * solid_noise(vec3f(p.x * 210.0 + o, p.y * 6.0, 3.5)) + 0.03 * solid_noise(vec3f(p.x * 6.0, p.y * 210.0 + o, 5.5));
    let fold = solid_noise(vec3f(p.x * 11.0 + o, p.y * 11.0, 9.5));
    return SolidRaw(a.tint * mix(0.86, fine, k) * bands, 0.92, 0.00011 * up * hole * k + 0.0005 * fold);
}

fn solid_leather(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    if (a.face != SOLID_FINISHED || a.n.z < 0.5) {
        let f = solid_noise(vec3f(p.x * 700.0 + o, p.y * 260.0, p.z * 1900.0)) + 0.6 * solid_noise(vec3f(p.x * 300.0, p.y * 1100.0 + o, p.z * 2600.0));
        return SolidRaw(mix(a.tint, vec3f(0.50, 0.35, 0.22), 0.55) * (1.0 + 0.14 * f), 0.98, 0.00025 * f);
    }
    let d = vec2f(solid_noise(vec3f(p.x * 40.0 + o, p.y * 40.0, 1.5)), solid_noise(vec3f(p.x * 40.0, p.y * 40.0 + o, 5.5)));
    let g = solid_grains(vec3f(p.x * 620.0 + 2.2 * d.x + o, p.y * 980.0 + 2.2 * d.y, 0.5));
    let small = solid_grains(vec3f(p.x * 1500.0 + 1.5 * d.y, p.y * 1900.0 + o, 2.5));
    let k = solid_keep(0.0014, a.px);
    let crease = solid_ss(0.13, 0.0, g.x);
    let fine = solid_ss(0.12, 0.0, small.x) * solid_keep(0.0007, a.px);
    let cloud = solid_fbm(vec3f(p.x * 13.0 + o, p.y * 13.0, 3.5));
    let rub = solid_ss(0.15, 0.9, solid_fbm(vec3f(p.x * 8.0, p.y * 8.0 + o, 8.5)));
    let shade = 1.0 + 0.20 * cloud - mix(0.075, 0.34 * crease + 0.10 * fine, k) + 0.10 * (g.y - 0.5) * k;
    var c = mix(a.tint * shade, vec3f(0.42, 0.24, 0.135) * shade, 0.35 * rub * (1.0 - crease * k));
    let line = solid_ss(0.010, 0.0, abs(solid_noise(vec3f(p.x * 26.0 + o, p.y * 7.0, 2.5)))) * solid_ss(0.45, 0.65, solid_noise(vec3f(p.x * 19.0, p.y * 19.0 + o, 6.5)));
    c = mix(c, vec3f(0.46, 0.29, 0.18), 0.22 * line * k);
    return SolidRaw(c, 0.48 + 0.10 * rub + 0.08 * crease, -0.00010 * crease * k - 0.000022 * fine + 0.0006 * cloud);
}

fn solid_granite(a: SolidAt, p: vec3f) -> SolidRaw {
    let q = p + solid_o3(a.seed);
    let bend = vec3f(solid_noise(q * 230.0), solid_noise(q * 230.0 + vec3f(31.0, 0.0, 0.0)), solid_noise(q * 230.0 + vec3f(0.0, 57.0, 0.0)));
    let big = solid_grains(q * 175.0 + bend * 0.55);
    let small = solid_grains(q * 430.0 + bend * 0.7);
    let kb = solid_keep(0.0055, a.px); let ks = solid_keep(0.0023, a.px);
    let zone = solid_noise(q * 90.0);
    let cleave = solid_noise(vec3f(q.x * 900.0 + big.z * 30.0, (q.y + q.z) * 160.0, big.w * 9.0)) * solid_keep(0.0014, a.px);
    let cream = vec3f(0.60, 0.53, 0.46); let grey = vec3f(0.235, 0.225, 0.215);
    let feld = mix(a.tint, cream, 0.65 * big.z + 0.12 * zone) * (0.88 + 0.14 * zone + 0.16 * (small.z - 0.5) * ks + 0.07 * cleave);
    var c = mix(feld, grey * (0.80 + 0.4 * big.w + 0.12 * cleave), solid_ss(0.68, 0.76, big.y) * solid_ss(0.0, 0.05, big.x));
    let chain = solid_noise(q * 62.0) + 0.35 * solid_ss(0.22, 0.0, big.x);
    let mica = solid_ss(0.80, 0.86, small.y + 0.40 * chain) * solid_ss(0.0, 0.10, small.x);
    c = mix(c, vec3f(0.026, 0.025, 0.026) * (0.6 + 1.2 * small.w), mica * 0.94);
    let far = mix(mix(mix(a.tint, cream, 0.325), grey, 0.25), vec3f(0.031, 0.030, 0.031), 0.20);
    c = mix(far * 0.92, c, kb);
    if (a.face == SOLID_FINISHED) { return SolidRaw(c, mix(0.07, 0.20, mica), -0.000003 * mica * ks); }
    if (a.face == SOLID_SAWN) {
        return SolidRaw(mix(c * 0.9, vec3f(0.36, 0.34, 0.32), 0.22), 0.62, 0.00002 * solid_noise(vec3f(q.x * 700.0, 3.5, 0.5)));
    }
    let step_ = (big.y - 0.5) * solid_ss(0.0, 0.25, big.x) * 0.0024 + (small.z - 0.5) * solid_ss(0.0, 0.25, small.x) * 0.0009;
    return SolidRaw(mix(c, vec3f(0.42, 0.39, 0.36), 0.24), 0.85, step_ + 0.0018 * solid_fbm(q * 32.0));
}

fn solid_quartz(a: SolidAt, p: vec3f) -> SolidRaw {
    let q = p + solid_o3(a.seed);
    let g = solid_grains(q * 640.0);
    let k = solid_keep(0.0016, a.px);
    let inside = solid_ss(0.02, 0.30, g.x);
    var c = a.tint * (1.0 + 0.035 * solid_fbm(q * 14.0) + 0.10 * (g.y - 0.5) * k);
    c = mix(c, a.tint * 0.42, solid_ss(0.955, 0.965, g.z) * inside * k * 0.75);
    c = mix(c, a.tint * 0.70, solid_ss(0.90, 0.92, g.w) * inside * k * 0.6);
    let vein = solid_ss(0.030, 0.0, abs(solid_noise(q * 3.1) + 0.30 * solid_noise(q * 17.0)));
    c = mix(c * mix(0.975, 1.0, k), a.tint * 0.62, 0.22 * vein);
    if (a.face == SOLID_FINISHED) { return SolidRaw(c, 0.10, 0.0); }
    if (a.face == SOLID_SAWN) { return SolidRaw(c * 0.96, 0.6, 0.00002 * solid_noise(vec3f(q.x * 700.0, 3.5, 0.5))); }
    return SolidRaw(c, 0.72, 0.0016 * solid_fbm(q * 40.0) + 0.0005 * (g.y - 0.5) * inside * k);
}

fn solid_porcelain(a: SolidAt, p: vec3f) -> SolidRaw {
    let q = p + vec3f(solid_own(a.seed, 1) * 50.0, 0.0, 0.0);
    if (a.face == SOLID_FINISHED) {
        let w = solid_fbm(q * 11.0);
        return SolidRaw(a.tint * (1.0 + 0.008 * w), 0.055 + 0.01 * abs(w), 0.00005 * w);
    }
    let e = a.half_ - abs(p);
    let glaze = solid_ss(0.0010, 0.0008, min(e.z, min(e.y, e.x)));
    let shell = solid_noise(q * 46.0);
    let sugar = solid_fbm(q * 900.0) * solid_keep(0.0011, a.px);
    let h = select(0.0, 0.0022 * shell + 0.00014 * sin(shell * 34.0), a.face == SOLID_BROKEN);
    return SolidRaw(mix(vec3f(0.70, 0.68, 0.635), a.tint, glaze) * (1.0 + 0.04 * sugar), mix(0.52, 0.06, glaze), (h + 0.00003 * sugar) * (1.0 - 0.7 * glaze));
}

fn solid_rust(a: SolidAt, p: vec3f) -> f32 {
    let q = p + vec3f(solid_own(a.seed, 1), solid_own(a.seed, 2), 0.0) * 50.0;
    let edge = solid_ss(0.010, 0.0, solid_edge_near(a, p));
    return solid_ss(0.34, 0.72, solid_fbm(q * 15.0) + 0.35 * solid_noise(q * 160.0) + 0.30 * edge + 0.5 * (solid_own(a.seed, 3) - 0.5));
}
fn solid_metal(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    let cloud = solid_fbm(vec3f(p.x * 7.0 + o, p.y * 7.0, p.z * 7.0));
    if (a.face != SOLID_FINISHED) {
        let c = select(vec3f(0.53, 0.52, 0.50), vec3f(0.86, 0.87, 0.88), a.matter == SOLID_ALUMINIUM);
        if (a.face == SOLID_SAWN) {
            let d = p.x + p.y + p.z;
            let s = solid_noise(vec3f(d * 900.0, 1.5, o)) + 0.5 * solid_noise(vec3f(d * 2300.0, 4.5, o));
            return SolidRaw(c * (0.96 + 0.04 * s), 0.34, 0.000016 * s * solid_keep(0.0011, a.px));
        }
        let g = solid_grains((p + vec3f(o, 0.0, 0.0)) * 900.0);
        return SolidRaw(c * (0.55 + 0.3 * g.y), 0.68, (0.00035 * solid_ss(0.0, 0.5, g.x) + 0.0003 * (g.z - 0.5)) * solid_keep(0.0011, a.px) + 0.0012 * cloud);
    }
    switch a.matter {
        case 19u: {
            let k = solid_keep(0.0006, a.px);
            let s = solid_noise(vec3f(p.x * 7.0 + o, p.y * 3600.0, p.z * 3600.0)) + 0.8 * solid_noise(vec3f(p.x * 23.0, p.y * 7300.0 + o, p.z * 7300.0)) * solid_keep(0.0004, a.px);
            let broad = solid_noise(vec3f(p.x * 2.5, p.y * 420.0 + o, p.z * 420.0));
            return SolidRaw(vec3f(0.555, 0.545, 0.525) * (1.0 + 0.045 * s * k + 0.025 * broad), 0.29 + 0.03 * cloud, 0.000005 * s * k);
        }
        case 20u: { return SolidRaw(vec3f(0.55, 0.556, 0.554), 0.045 + 0.02 * solid_ss(0.1, 0.9, cloud), 0.0); }
        case 21u: {
            let s = solid_noise(vec3f(p.x * 0.8 + o, p.y * 900.0, p.z * 900.0));
            return SolidRaw(vec3f(0.84, 0.85, 0.86) * (1.0 + 0.02 * s + 0.02 * cloud), 0.36 + 0.04 * cloud, 0.000006 * s * solid_keep(0.0014, a.px));
        }
        default: {
            let r = solid_rust(a, p);
            let grit = solid_fbm(p * 620.0 + vec3f(o, 0.0, 0.0)) * solid_keep(0.0016, a.px);
            let flake = solid_noise(p * 75.0 + vec3f(0.0, o, 0.0));
            let scale = vec3f(0.150, 0.155, 0.170) * (1.0 + 0.22 * cloud + 0.10 * flake);
            let red = mix(vec3f(0.205, 0.075, 0.028), vec3f(0.095, 0.036, 0.020), solid_ss(-0.4, 0.5, flake)) * (1.0 + 0.30 * grit);
            return SolidRaw(mix(scale, red, r), mix(0.46 + 0.06 * cloud, 0.95, r), r * (0.00008 + 0.00009 * grit) + 0.00002 * flake);
        }
    }
}

fn solid_felt(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    let f = solid_noise(vec3f(p.x * 500.0 + o, p.y * 1500.0, p.z * 2200.0)) + 0.7 * solid_noise(vec3f(p.x * 1700.0, p.y * 420.0 + o, p.z * 2200.0));
    let k = solid_keep(0.0011, a.px);
    let crepe = solid_noise(vec3f(p.x * 5.0 + o, p.y * 70.0, 2.5));
    let dust = solid_ss(0.0, 0.9, solid_fbm(vec3f(p.x * 6.0, p.y * 6.0 + o, 5.5)));
    let c = mix(vec3f(0.021, 0.020, 0.019) * (1.0 + 0.32 * f * k), vec3f(0.10, 0.092, 0.080), 0.16 * dust);
    return SolidRaw(c, 0.88, 0.000035 * f * k + 0.00030 * crepe + select(0.0, 0.0006, a.face == SOLID_BROKEN) * f);
}

fn solid_housewrap(a: SolidAt, p: vec3f) -> SolidRaw {
    let o = solid_own(a.seed, 1) * 50.0;
    let w = p.xy + 0.004 * vec2f(solid_noise(vec3f(p.x * 90.0 + o, p.y * 90.0, 1.5)), solid_noise(vec3f(p.x * 90.0, p.y * 90.0 + o, 4.5)));
    let t1 = 1.0 - min(abs(solid_noise(vec3f(w.x * 190.0 + o, w.y * 190.0, 2.5)) * 5.0), 1.0);
    let t2 = 1.0 - min(abs(solid_noise(vec3f(w.x * 520.0, w.y * 520.0 + o, 6.5)) * 5.0), 1.0);
    let web = 0.6 * t1 * solid_keep(0.003, a.px) + 0.5 * t2 * solid_keep(0.0012, a.px);
    let cloud = solid_fbm(vec3f(p.x * 45.0 + o, p.y * 45.0, 7.5));
    let skew = vec2f(p.x + 0.3 * p.y, p.y - 0.2 * p.x);
    let f1 = 1.0 - min(abs(solid_noise(vec3f(skew.x * 2.0 + o, skew.y * 17.0, 3.5)) * 5.0), 1.0);
    let f2 = 1.0 - min(abs(solid_noise(vec3f(skew.x * 13.0, skew.y * 1.7 + o, 5.5)) * 5.0), 1.0);
    let fold = max(f1, f2);
    return SolidRaw(a.tint * (0.95 + 0.05 * web + 0.025 * cloud), 0.42, 0.000012 * web + 0.0008 * fold * fold + select(0.0, 0.0006, a.face == SOLID_BROKEN) * t1);
}

fn solid_stone(a: SolidAt, p: vec3f) -> SolidRaw {
    let s = a.seed;
    let q = p + solid_o3(s);
    let base = a.tint * mix(0.72, 1.28, solid_own(s, 5)) * mix(vec3f(1.18, 1.0, 0.78), vec3f(0.90, 1.0, 1.12), solid_own(s, 4));
    let lift = q.y + 0.006 * solid_noise(q * 14.0) + 0.10 * (solid_own(s, 6) - 0.5) * q.x;
    let bed = solid_noise(vec3f(q.x * 4.0, lift * 95.0, q.z * 4.0)) + 0.5 * solid_noise(vec3f(q.x * 9.0, lift * 260.0, q.z * 9.0));
    let cloud = solid_fbm(q * 21.0);
    let sand = solid_grains(q * 1050.0);
    let ks = solid_keep(0.0010, a.px);
    var c = base * (1.0 + 0.17 * bed + 0.20 * cloud + 0.34 * (sand.y - 0.5) * ks);
    c = mix(c, vec3f(0.30, 0.155, 0.062), 0.34 * solid_ss(0.25, 0.95, cloud + 0.5 * bed));
    if (a.face == SOLID_SAWN) { return SolidRaw(c * 1.05, 0.80, 0.00003 * solid_noise(vec3f(q.x * 600.0, 2.5, 0.5))); }
    let chip = solid_grains(vec3f(q.x * 38.0, lift * 80.0, q.z * 38.0) + vec3f(cloud, bed, 0.0) * 0.35);
    let h = 0.0042 * cloud + 0.0011 * bed + 0.0042 * (chip.y - 0.5) * solid_ss(0.0, 0.22, chip.x) + 0.00016 * (sand.x - 0.3) * ks
        + 0.00025 * solid_fbm(q * 260.0) * solid_keep(0.003, a.px);
    if (a.face == SOLID_FINISHED) { c *= 1.0 - 0.22 * solid_ss(0.0, -0.0045, h); }
    return SolidRaw(c, 0.93, h);
}

// ---- src/solid/worn.rs: finishes people have lived with

fn solid_brushed(a: SolidAt, p: vec3f) -> SolidRaw {
    let s = a.seed;
    let q = p + vec3f(solid_own(s, 31), solid_own(s, 32), solid_own(s, 33)) * 40.0;
    let wood = solid_wood(solid_pine(), s, a.half_.z, a.px, p);
    let across = q.y + q.z + 0.0025 * solid_noise(vec3f(q.x * 6.0, 1.5, q.z * 3.0));
    let lane = across / 0.043 + 0.25 * solid_noise(vec3f(q.x * 2.3, 5.5, 0.5));
    let id = floor(lane);
    let side = abs(lane - id - 0.5);
    let full = solid_ss(-0.5, 0.5, solid_noise(vec3f(q.x * 3.4 + id * 7.3, id * 1.7, 2.5)));
    let bristle = solid_noise(vec3f(q.x * 6.0 + id * 3.1, across * 780.0, 0.5)) * solid_keep(0.0013, a.px)
        + 0.7 * solid_noise(vec3f(q.x * 2.5 + id * 5.7, across * 330.0, 4.5)) * solid_keep(0.003, a.px);
    let lap = solid_ss(0.44, 0.5, side) * solid_keep(0.004, a.px);
    var h = 0.000045 * bristle * (0.45 + 0.75 * full) + 0.000022 * lap + 0.4 * wood.h;
    let cloud = 0.5 * solid_fbm(q * 3.0);
    var c = a.tint * (1.0 + 0.03 * cloud + 0.018 * bristle);
    var r = 0.36 + 0.05 * cloud + 0.04 * (1.0 - full);
    if (a.wear > 0.0) {
        let e = solid_edge_near(a, p);
        let rag = solid_fbm(q * 70.0);
        let film = a.wear * solid_ss(0.035, 0.0, e) * (0.55 + 0.45 * cloud);
        c *= mix(vec3f(1.0), vec3f(0.80, 0.735, 0.63), film);
        var gone = e - a.wear * (0.0016 + 0.012 * solid_ss(-0.35, 1.0, rag) * solid_ss(-0.45, 0.6, solid_noise(q * 9.0)));
        let bend = vec3f(solid_noise(q * 160.0), solid_noise(q * 160.0 + vec3f(31.0, 0.0, 0.0)), 0.0);
        let g = solid_grains(q * 62.0 + bend * 0.35);
        let kept = select(1.0, 0.0, g.y > 1.0 - 0.20 * a.wear * mix(1.0, 0.18, solid_ss(0.004, 0.030, e)));
        gone = min(gone, (0.55 - 0.40 * g.z - g.x) * 0.016 + kept);
        let primer = solid_ss(0.0009, 0.0005, gone);
        let bare = solid_ss(0.0002, -0.0002, gone);
        c = mix(c, vec3f(0.60, 0.585, 0.54) * (1.0 + 0.08 * rag), primer);
        c = mix(c, wood.c * vec3f(0.66, 0.57, 0.46), bare);
        h += -0.00007 * primer - 0.00010 * bare + 0.6 * wood.h * bare;
        r = mix(mix(r + 0.10 * a.wear, 0.70, primer), 0.66, bare);
    }
    return SolidRaw(c, r, h);
}

fn solid_scuffed(a: SolidAt, p: vec3f, w0: SolidRaw) -> SolidRaw {
    var w = w0;
    if (a.wear > 0.0) {
        let q = p + vec3f(solid_own(a.seed, 34) * 40.0, 0.0, 0.0);
        let rub = a.wear * solid_ss(-0.35, 0.55, solid_fbm(vec3f(q.x * 3.0, q.y * 8.0, q.z * 8.0)));
        w.c = mix(w.c, vec3f(0.40, 0.31, 0.215), 0.16 * rub);
        w.c *= 1.0 - 0.35 * a.wear * solid_ss(0.0025, 0.0, solid_edge_near(a, p));
        w.r = mix(w.r, 0.64, rub);
    }
    return w;
}

fn solid_floorboard(a: SolidAt, p: vec3f) -> SolidRaw {
    let s = a.seed;
    var kind = solid_pine();
    kind.ring = mix(0.0015, 0.0042, solid_own(s, 60));
    kind.knots = mix(0.3, 2.6, solid_own(s, 61) * solid_own(s, 61));
    let w = solid_wood(kind, s, a.half_.z, a.px, p);
    if (a.face != SOLID_FINISHED) { return solid_worked(a, p, w); }
    let q = p + vec3f(solid_own(s, 62), solid_own(s, 63), 0.0) * 40.0;
    let aged = a.tint * mix(0.70, 1.30, solid_own(s, 65)) * mix(vec3f(1.10, 1.0, 0.84), vec3f(0.93, 1.0, 1.12), solid_own(s, 64));
    var c = pow(max(w.c, vec3f(0.0)), vec3f(1.12)) * aged;
    c = mix(c, vec3f(1.12, 1.0, 0.82) * dot(c, vec3f(0.30, 0.60, 0.10)), 0.42 * solid_own(s, 66) * solid_own(s, 66));
    let water = solid_ss(0.58, 0.86, solid_fbm(vec3f(q.x * 5.0, q.y * 17.0, 1.5)) + 0.12 * solid_noise(vec3f(q.x * 60.0, q.y * 300.0, 1.5)) + 0.5 * (solid_own(s, 67) - 0.62));
    c = mix(c, vec3f(0.055, 0.043, 0.032), 0.60 * water);
    let path = solid_fbm(vec3f(q.x * 2.4, q.y * 9.0, 4.5));
    let rub = solid_ss(-0.25, 0.75, path + 1.1 * a.wear - 0.25);
    c = mix(c, mix(c, vec3f(0.36, 0.27, 0.185), 0.35) * 1.04, rub);
    var r = mix(0.36, 0.68, rub);
    var h = w.h + 0.00003 * solid_noise(vec3f(q.x * 30.0, q.y * 160.0, 0.5)) * solid_keep(0.006, a.px);

    let s1 = solid_ss(0.030, 0.0, abs(solid_noise(vec3f(q.x * 5.0 + q.y * 40.0, q.y * 330.0, 2.5)))) * solid_ss(0.10, 0.45, solid_noise(vec3f(q.x * 9.0, q.y * 30.0, 6.5)));
    let s2 = solid_ss(0.030, 0.0, abs(solid_noise(vec3f((q.x + 1.7 * q.y) * 260.0, (q.y - 0.6 * q.x) * 6.0, 8.5)))) * solid_ss(0.28, 0.55, solid_noise(vec3f(q.x * 11.0, q.y * 11.0, 3.5)));
    let scratch = max(s1, s2) * solid_keep(0.0008, a.px);
    c = mix(c, c * 1.35 + vec3f(0.05, 0.04, 0.028), 0.70 * scratch * (1.0 - water));
    h -= 0.00004 * scratch;
    let dent = solid_ss(0.62, 0.95, solid_noise(vec3f(q.x * 55.0, q.y * 75.0, 7.5)));
    h -= 0.00045 * dent;
    c *= 1.0 - 0.12 * dent;
    let split = solid_ss(0.020, 0.004, abs(solid_noise(vec3f(q.x * 1.9, q.y * 62.0, 5.5)))) * solid_ss(0.35, 0.60, solid_noise(vec3f(q.x * 3.1, q.y * 14.0, 9.5))) * solid_keep(0.0016, a.px);
    c = mix(c, vec3f(0.020, 0.015, 0.011), 0.85 * split);
    h -= 0.0006 * split;

    let u = p.x + a.half_.x - 0.020;
    let joist = floor(u / 0.4064 + 0.5);
    let j = solid_three(solid_hash(i32(joist), select(1, -1, p.y < 0.0), i32(s)));
    let dx = u - joist * 0.4064 - (j.x - 0.5) * 0.010;
    let dy = abs(p.y) - max(a.half_.y - 0.020, 0.0) - (j.y - 0.5) * 0.008;
    let bleed = exp(-(dx * dx * 0.05 + dy * dy) / (0.0042 * 0.0042));
    let nail = solid_ss(0.0026, 0.0021, max(abs(dx), abs(dy) * 1.6));
    c *= 1.0 - 0.62 * bleed;
    c = mix(c, vec3f(0.060, 0.045, 0.036), nail);
    h -= 0.0005 * nail;
    r = mix(r, 0.6, nail);

    let e = solid_edge_near(a, p) + 0.0012 * solid_noise(vec3f(q.x * 35.0, q.y * 35.0, 2.5));
    let round_ = solid_ss(0.005, 0.0, e);
    h -= 0.0011 * round_ * round_;
    let cup = p.y / max(a.half_.y, 1e-4);
    h += 0.0005 * (solid_own(s, 68) - 0.25) * cup * cup;
    c = mix(c, vec3f(0.028, 0.021, 0.015), 0.80 * solid_ss(0.0026, 0.0, e));
    r = mix(r, 0.85, solid_ss(0.003, 0.0, e));
    return SolidRaw(c, r, h);
}

fn solid_is_metal(m: u32) -> bool { return m >= SOLID_BRUSHED_STEEL && m <= SOLID_MILL_STEEL; }
fn solid_plain(a: SolidAt, p: vec3f) -> SolidRaw {
    let bare = a.face != SOLID_FINISHED;
    switch a.matter {
        case 0u, 1u, 2u, 3u: {
            var kind = solid_pine();
            if (a.matter == SOLID_OAK) { kind = solid_oak(); }
            if (a.matter == SOLID_MAPLE) { kind = solid_maple(); }
            let w = solid_wood(kind, a.seed, a.half_.z, a.px, p);
            if (bare || a.matter == SOLID_PINE) { return solid_worked(a, p, w); }
            if (a.matter == SOLID_OAK) { return solid_scuffed(a, p, solid_varnish(w, 0.34, 0.55)); }
            if (a.matter == SOLID_MAPLE) { return solid_scuffed(a, p, solid_varnish(w, 0.30, 0.8)); }
            return solid_brushed(a, p);
        }
        case 4u: { return solid_siding(a, p); }
        case 5u: { return solid_osb(a, p); }
        case 6u: { return solid_drywall(a, p); }
        case 7u: { return solid_brick(a, p); }
        case 8u: { return solid_mortar(a, p); }
        case 9u: { return solid_concrete(a, p); }
        case 10u: { return solid_shingle(a, p); }
        case 11u: { return solid_tile(a, p); }
        case 12u: { return solid_batt(a, p); }
        case 13u: { return solid_carpet(a, p); }
        case 14u: { return solid_linen(a, p); }
        case 15u: { return solid_leather(a, p); }
        case 16u: { return solid_granite(a, p); }
        case 17u: { return solid_quartz(a, p); }
        case 18u: { return solid_porcelain(a, p); }
        case 19u, 20u, 21u, 22u: { return solid_metal(a, p); }
        case 23u: { return solid_felt(a, p); }
        case 24u: { return solid_housewrap(a, p); }
        case 25u: { return solid_stone(a, p); }
        default: { return solid_floorboard(a, p); }
    }
}

fn solid_weather(a: SolidAt, p: vec3f, w0: SolidRaw) -> SolidRaw {
    var w = w0;
    let m = a.matter;
    if (a.burn > 0.0) {
        let at = p + vec3f(solid_own(a.seed, 51) * 30.0, 0.0, 0.0);
        let b = clamp(a.burn * 1.25 + 0.28 * solid_fbm(at * 11.0) * min(a.burn * 6.0, 1.0), 0.0, 1.0);
        if (m <= SOLID_PAINTED_WOOD || m == SOLID_OSB || m == SOLID_FLOORBOARD) {
            w.c = mix(w.c, w.c * 0.55, solid_ss(0.05, 0.3, b));
            w.c = mix(w.c, vec3f(0.075, 0.034, 0.016), solid_ss(0.15, 0.45, b) * 0.85);
            let q = at * vec3f(62.0, 120.0, 120.0);
            let g = solid_grains(q + vec3f(solid_noise(q * 0.9), solid_noise(q * 0.9 + vec3f(9.0, 0.0, 0.0)), 0.0) * 0.3);
            let split = solid_ss(0.13, 0.0, g.x);
            let char_ = solid_ss(0.45, 0.75, b);
            w.c = mix(w.c, mix(vec3f(0.017, 0.016, 0.017) * (0.8 + 0.6 * g.y), vec3f(0.004), split), char_);
            w.c = mix(w.c, vec3f(0.30, 0.29, 0.28), solid_ss(0.94, 1.0, b) * solid_ss(0.2, 0.7, solid_noise(at * 70.0)) * 0.35);
            w.h += char_ * (0.0016 * solid_ss(0.0, 0.35, g.x) - 0.0010);
            w.r = mix(w.r, 0.55, char_ * (1.0 - split));
        } else if (m == SOLID_BRICK || m == SOLID_MORTAR || m == SOLID_CONCRETE || m == SOLID_TILE
            || m == SOLID_GRANITE || m == SOLID_QUARTZ || m == SOLID_PORCELAIN || m == SOLID_STONE) {
            w.c = mix(w.c, vec3f(0.018, 0.017, 0.016), solid_ss(0.1, 0.8, b) * 0.88);
            w.r = mix(w.r, 0.95, solid_ss(0.1, 0.5, b));
        } else if (m == SOLID_DRYWALL || m == SOLID_BATT) {
            let gone = solid_ss(0.42, 0.55, b);
            w.c = mix(w.c, vec3f(0.090, 0.045, 0.020), solid_ss(0.08, 0.38, b));
            w.c = mix(w.c, vec3f(0.012, 0.011, 0.011), solid_ss(0.30, 0.44, b));
            let soot = 0.8 + 0.3 * solid_noise(at * 9.0);
            var craze = 0.0;
            var under = vec3f(0.045, 0.035, 0.034) * soot;
            if (m == SOLID_DRYWALL) {
                craze = solid_ss(0.030, 0.0, solid_grains(at * 32.0 + vec3f(0.4 * solid_noise(at * 60.0), 0.0, 0.0)).x);
                under = vec3f(0.40, 0.385, 0.37) * ((1.0 - 0.45 * craze) * soot);
            }
            w.c = mix(w.c, under, gone);
            w.h -= gone * (0.00035 + 0.0003 * craze);
            w.r = mix(w.r, 0.95, gone);
        } else if (solid_is_metal(m)) {
            w.c = mix(w.c, w.c * vec3f(0.95, 0.68, 0.32), solid_ss(0.10, 0.28, b) * 0.6);
            w.c = mix(w.c, w.c * vec3f(0.34, 0.44, 0.78), solid_ss(0.28, 0.46, b) * 0.7);
            w.c = mix(w.c, vec3f(0.040, 0.036, 0.034), solid_ss(0.45, 0.80, b));
            w.r = mix(w.r, 0.85, solid_ss(0.35, 0.80, b));
        } else if (m == SOLID_CARPET || m == SOLID_LINEN || m == SOLID_LEATHER || m == SOLID_FELT || m == SOLID_HOUSEWRAP) {
            let crust = solid_ss(0.40, 0.70, b);
            let lump = solid_fbm(at * 85.0);
            w.c = mix(w.c, w.c * 0.5, solid_ss(0.04, 0.22, b));
            w.c = mix(w.c, min(w.c, vec3f(0.055, 0.028, 0.014)), solid_ss(0.14, 0.40, b) * 0.85);
            w.c = mix(w.c, vec3f(0.013, 0.012, 0.012) * (1.0 + 0.5 * lump), crust);
            w.h += crust * 0.0010 * lump;
            w.r = mix(w.r, 0.70, crust);
        } else {
            let tar = m == SOLID_SHINGLE;
            w.c = mix(w.c, vec3f(0.045, 0.030, 0.022), solid_ss(0.1, 0.45, b));
            w.c = mix(w.c, select(vec3f(0.13, 0.125, 0.12), vec3f(0.012, 0.011, 0.011), tar), solid_ss(0.45, 0.8, b));
            w.r = mix(w.r, select(0.95, 0.45, tar), solid_ss(0.4, 0.8, b));
        }
    }
    if (a.wet > 0.0) {
        var drinks = 0.8;
        let sealed = a.face == SOLID_FINISHED && m >= SOLID_OAK && m <= SOLID_FIBRE_CEMENT;
        if (sealed) { drinks = 0.15; }
        if (m == SOLID_TILE || m == SOLID_PORCELAIN || m == SOLID_HOUSEWRAP || solid_is_metal(m)) { drinks = 0.0; }
        if ((m == SOLID_GRANITE || m == SOLID_QUARTZ) && a.face == SOLID_FINISHED) { drinks = 0.15; }
        if (m == SOLID_FELT) { drinks = 0.3; }
        if (m == SOLID_STONE) { drinks = 1.0; }
        if (m == SOLID_SHINGLE) { drinks = 0.5; }
        if (m >= SOLID_DRYWALL && m <= SOLID_CONCRETE) { drinks = 1.0; }
        w.c = mix(w.c, pow(max(w.c, vec3f(0.0)), vec3f(1.25)) * 0.72, drinks * min(a.wet, 1.0));
        w.r = mix(w.r, min(w.r, 0.25), solid_ss(0.6, 1.0, a.wet) * 0.8);
    }
    return w;
}

// Colour, roughness and height without the normal: a third of the cost of solid_look.
fn solid_raw(a: SolidAt, p: vec3f) -> SolidRaw { return solid_weather(a, p, solid_plain(a, p)); }

fn solid_metalness(a: SolidAt) -> f32 {
    if (!solid_is_metal(a.matter)) { return 0.0; }
    var rusty = 0.0;
    if (a.matter == SOLID_MILL_STEEL && a.face == SOLID_FINISHED) { rusty = solid_rust(a, a.p); }
    return (1.0 - rusty) * (1.0 - solid_ss(0.35, 0.65, a.burn));
}

fn solid_look(a: SolidAt) -> SolidLook {
    let w = solid_raw(a, a.p);
    let e = max(a.px, 0.00012);
    let t = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(a.n.x) < 0.8);
    let u = normalize(t - a.n * dot(t, a.n));
    let v = cross(a.n, u);
    let hu = (solid_raw(a, a.p + u * e).h - w.h) / e;
    let hv = (solid_raw(a, a.p + v * e).h - w.h) / e;
    return SolidLook(clamp(w.c, vec3f(0.003), vec3f(0.92)), normalize(a.n - u * hu - v * hv), clamp(w.r, 0.04, 1.0), w.h, solid_metalness(a));
}
