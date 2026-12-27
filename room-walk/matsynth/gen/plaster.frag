#version 300 es

precision highp float;
precision highp int;

struct SolidRaw {
    vec3 c;
    float r;
    float h;
};
struct SolidAt {
    vec3 p;
    vec3 n;
    vec3 half_;
    vec3 tint;
    uint matter;
    uint seed;
    uint face;
    float px;
    float burn;
    float wet;
    float wear;
};
struct SolidLook {
    vec3 albedo;
    vec3 normal;
    float rough;
    float height;
    float metal;
};
struct SolidWood {
    vec3 early;
    vec3 late;
    vec3 knot;
    float ring;
    float band;
    float fall;
    float pores;
    float rays;
    float knots;
};
struct RwIn {
    vec3 p;
    vec3 n;
    vec3 l;
    vec3 v;
    vec2 uv;
    float mask;
    float on;
    vec3 room;
};
const uint SOLID_PINE = 0u;
const uint SOLID_OAK = 1u;
const uint SOLID_MAPLE = 2u;
const uint SOLID_PAINTED_WOOD = 3u;
const uint SOLID_FIBRE_CEMENT = 4u;
const uint SOLID_OSB = 5u;
const uint SOLID_DRYWALL = 6u;
const uint SOLID_BRICK = 7u;
const uint SOLID_MORTAR = 8u;
const uint SOLID_CONCRETE = 9u;
const uint SOLID_SHINGLE = 10u;
const uint SOLID_TILE = 11u;
const uint SOLID_BATT = 12u;
const uint SOLID_CARPET = 13u;
const uint SOLID_LINEN = 14u;
const uint SOLID_LEATHER = 15u;
const uint SOLID_GRANITE = 16u;
const uint SOLID_QUARTZ = 17u;
const uint SOLID_PORCELAIN = 18u;
const uint SOLID_BRUSHED_STEEL = 19u;
const uint SOLID_CHROME = 20u;
const uint SOLID_ALUMINIUM = 21u;
const uint SOLID_MILL_STEEL = 22u;
const uint SOLID_FELT = 23u;
const uint SOLID_HOUSEWRAP = 24u;
const uint SOLID_STONE = 25u;
const uint SOLID_FLOORBOARD = 26u;
const uint SOLID_FINISHED = 0u;
const uint SOLID_SAWN = 1u;
const uint SOLID_BROKEN = 2u;
const uint RW_MATTER = 8u;
const vec3 RW_TINT = vec3(1.0, 1.0, 1.0);
const float RW_STRENGTH = 1.0;

uniform highp sampler2D _group_0_binding_0_fs;

smooth in vec3 _vs2fs_location0;
smooth in vec3 _vs2fs_location1;
smooth in vec3 _vs2fs_location2;
smooth in vec3 _vs2fs_location3;
smooth in vec2 _vs2fs_location4;
smooth in float _vs2fs_location5;
smooth in float _vs2fs_location6;
smooth in vec3 _vs2fs_location7;
layout(location = 0) out vec4 _fs2p_location0;

float solid_ss(float a_1, float b, float x) {
    float t_1 = clamp(((x - a_1) / (b - a_1)), 0.0, 1.0);
    return ((t_1 * t_1) * (3.0 - (2.0 * t_1)));
}

uint solid_hash(int x_1, int y, int z) {
    uint h = 0u;
    h = (((uint(x_1) * 2376512323u) + (uint(y) * 3625334849u)) + (uint(z) * 3407524639u));
    uint _e15 = h;
    uint _e16 = h;
    h = (_e15 ^ (_e16 >> 15u));
    uint _e20 = h;
    h = (_e20 * 739982445u);
    uint _e23 = h;
    uint _e24 = h;
    h = (_e23 ^ (_e24 >> 12u));
    uint _e28 = h;
    h = (_e28 * 695872825u);
    uint _e31 = h;
    uint _e32 = h;
    return (_e31 ^ (_e32 >> 15u));
}

float solid_unit(uint h_1) {
    return (float((h_1 >> 8u)) / 16777216.0);
}

float solid_own(uint seed, int k) {
    uint _e4 = solid_hash(int(seed), k, 4177);
    float _e5 = solid_unit(_e4);
    return _e5;
}

vec3 solid_three(uint h_2) {
    return (vec3(float((h_2 & 1023u)), float(((h_2 >> 10u) & 1023u)), float(((h_2 >> 20u) & 1023u))) / vec3(1023.0));
}

float solid_corner(ivec3 c_1, ivec3 o, vec3 f) {
    ivec3 q = (c_1 + o);
    uint _e7 = solid_hash(q.x, q.y, q.z);
    vec3 _e8 = solid_three(_e7);
    return (2.8 * dot((_e8 - vec3(0.5)), (f - vec3(o))));
}

float solid_noise(vec3 p) {
    vec3 i_1 = floor(p);
    vec3 f_1 = (p - i_1);
    vec3 u = (((f_1 * f_1) * f_1) * ((f_1 * ((f_1 * 6.0) - vec3(15.0))) + vec3(10.0)));
    ivec3 c_15 = ivec3(i_1);
    float _e20 = solid_corner(c_15, ivec3(0, 0, 0), f_1);
    float _e25 = solid_corner(c_15, ivec3(1, 0, 0), f_1);
    float _e32 = solid_corner(c_15, ivec3(0, 1, 0), f_1);
    float _e37 = solid_corner(c_15, ivec3(1, 1, 0), f_1);
    float a_34 = mix(mix(_e20, _e25, u.x), mix(_e32, _e37, u.x), u.y);
    float _e46 = solid_corner(c_15, ivec3(0, 0, 1), f_1);
    float _e51 = solid_corner(c_15, ivec3(1, 0, 1), f_1);
    float _e58 = solid_corner(c_15, ivec3(0, 1, 1), f_1);
    float _e63 = solid_corner(c_15, ivec3(1, 1, 1), f_1);
    float b_2 = mix(mix(_e46, _e51, u.x), mix(_e58, _e63, u.x), u.y);
    return mix(a_34, b_2, u.z);
}

float solid_fbm(vec3 p_1) {
    float _e1 = solid_noise(p_1);
    float _e9 = solid_noise(((p_1 * 2.03) + vec3(17.3, 5.1, 9.7)));
    float _e20 = solid_noise(((p_1 * 4.11) + vec3(3.7, 41.3, 23.9)));
    return ((_e1 + (0.5 * _e9)) + (0.25 * _e20));
}

float solid_keep(float w, float px) {
    float _e7 = solid_ss(1.0, 3.0, (w / max(px, 1e-6)));
    return _e7;
}

vec4 solid_grains(vec3 p_2) {
    float a_2 = 9.0;
    float b_1 = 9.0;
    uint id = 0u;
    int k_1 = 0;
    vec3 i_2 = floor(p_2);
    vec3 f_2 = (p_2 - i_2);
    ivec3 c_16 = ivec3(i_2);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e51 = k_1;
            k_1 = (_e51 + 1);
        }
        loop_init = false;
        int _e12 = k_1;
        if ((_e12 < 27)) {
        } else {
            break;
        }
        {
            int _e15 = k_1;
            int _e18 = k_1;
            int _e20 = (_e18 / 3);
            int _e23 = k_1;
            ivec3 o_1 = (ivec3((_e15 - 3 * (_e15 / 3)), (_e20 - 3 * (_e20 / 3)), (_e23 / 9)) - ivec3(1));
            uint _e39 = solid_hash((c_16.x + o_1.x), (c_16.y + o_1.y), (c_16.z + o_1.z));
            vec3 _e41 = solid_three(_e39);
            vec3 q_1 = ((vec3(o_1) + _e41) - f_2);
            float d = dot(q_1, q_1);
            float _e45 = a_2;
            if ((d < _e45)) {
                float _e47 = a_2;
                b_1 = _e47;
                a_2 = d;
                id = _e39;
            } else {
                float _e48 = b_1;
                if ((d < _e48)) {
                    b_1 = d;
                }
            }
        }
    }
    float _e53 = b_1;
    float _e55 = a_2;
    uint _e58 = id;
    uint _e61 = id;
    vec3 _e65 = solid_three(((_e58 * 2654435761u) ^ (_e61 >> 13u)));
    return vec4((sqrt(_e53) - sqrt(_e55)), _e65);
}

SolidWood solid_pine() {
    return SolidWood(vec3(0.62, 0.41, 0.205), vec3(0.4, 0.195, 0.07), vec3(0.135, 0.055, 0.02), 0.0034, 0.62, 0.03, 0.0, 0.0, 2.6);
}

SolidWood solid_oak() {
    return SolidWood(vec3(0.33, 0.185, 0.082), vec3(0.46, 0.275, 0.135), vec3(0.12, 0.055, 0.024), 0.0026, 0.55, 0.1, 1.0, 1.0, 0.25);
}

SolidWood solid_maple() {
    return SolidWood(vec3(0.6, 0.42, 0.26), vec3(0.5, 0.32, 0.175), vec3(0.22, 0.11, 0.05), 0.003, 0.3, 0.04, 0.12, 0.35, 0.15);
}

SolidRaw solid_wood(SolidWood w_1, uint s, float thick, float px_1, vec3 p_3) {
    float r = 0.0;
    float knot = 0.0;
    float knot_ring = 0.0;
    int k_2 = -1;
    float t = 0.0;
    float late = 0.0;
    vec3 c_2 = vec3(0.0);
    float h_3 = 0.0;
    float _e6 = solid_own(s, 1);
    float _e8 = solid_own(s, 2);
    float _e10 = solid_own(s, 3);
    vec3 off = (vec3(_e6, _e8, _e10) * 90.0);
    float _e15 = solid_own(s, 4);
    float away = (mix(0.015, 0.13, _e15) + thick);
    float _e21 = solid_own(s, 5);
    float turn = ((_e21 - 0.5) * 2.4);
    float x_2 = p_3.x;
    float _e34 = solid_noise(vec3(((x_2 * 1.7) + off.x), off.y, 0.5));
    float bow = (0.006 * _e34);
    float _e42 = solid_own(s, 6);
    float y_1 = (((p_3.y - (away * sin(turn))) - (((_e42 - 0.5) * 0.05) * x_2)) - bow);
    float _e55 = solid_own(s, 7);
    float z_1 = (((p_3.z + (away * cos(turn))) - (((_e55 - 0.5) * 0.07) * x_2)) - (0.7 * bow));
    r = max(sqrt(((y_1 * y_1) + (z_1 * z_1))), 1e-5);
    float _e72 = r;
    float cy = (y_1 / _e72);
    float _e74 = r;
    float cz = (z_1 / _e74);
    float gap = (1.0 / w_1.knots);
    int kx = int(floor(((x_2 + off.z) / gap)));
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e183 = k_2;
            k_2 = (_e183 + 1);
        }
        loop_init_1 = false;
        int _e90 = k_2;
        if ((_e90 <= 1)) {
        } else {
            break;
        }
        {
            int _e93 = k_2;
            uint _e97 = solid_hash((kx + _e93), int(s), 91);
            vec3 _e98 = solid_three(_e97);
            int _e99 = k_2;
            float at = (((float((kx + _e99)) * gap) + (gap * _e98.x)) - off.z);
            vec2 dir = vec2(cos((_e98.y * 6.2831855)), sin((_e98.y * 6.2831855)));
            float along = ((y_1 * dir.x) + (z_1 * dir.y));
            if ((along <= 0.0)) {
                continue;
            }
            float size = (mix(0.004, 0.012, _e98.z) * min((along / 0.06), 1.3));
            float side = ((y_1 * dir.y) - (z_1 * dir.x));
            float dx = ((x_2 - at) - (0.35 * along));
            float _e150 = solid_noise(vec3((dx * 90.0), (side * 90.0), (float(_e97) * 1e-8)));
            float wob = (1.0 + (0.22 * _e150));
            float d_1 = (sqrt((((dx * dx) * 0.55) + (side * side))) * wob);
            float e = (d_1 / (1.9 * size));
            float _e165 = r;
            r = (_e165 + ((1.9 * size) * exp((-(e) * e))));
            float _e177 = solid_ss((size * 1.08), (size * 0.9), d_1);
            float _e178 = knot;
            if ((_e177 > _e178)) {
                knot = _e177;
                knot_ring = (d_1 / 0.0011);
            }
        }
    }
    float _e196 = solid_noise(vec3(((x_2 * 2.2) + off.x), ((cy * 2.0) + off.y), (cz * 2.0)));
    float _e210 = solid_noise(vec3(((x_2 * 9.0) + off.y), (cy * 7.0), ((cz * 7.0) + off.z)));
    float wave = ((_e196 * 1.1) + (_e210 * 0.22));
    float _e214 = r;
    t = ((_e214 / w_1.ring) + wave);
    float _e219 = t;
    float _e220 = t;
    float _e226 = solid_noise(vec3((_e220 * 0.23), off.z, 3.5));
    t = (_e219 + (0.9 * _e226));
    float _e230 = t;
    float year = floor(_e230);
    float _e232 = t;
    float f_3 = (_e232 - year);
    uint _e237 = solid_hash(int(year), int(s), 17);
    float _e238 = solid_unit(_e237);
    float _e249 = solid_ss((1.0 - (w_1.band * mix(0.7, 1.25, _e238))), (1.0 - w_1.fall), f_3);
    float _e254 = solid_ss(1.0, (1.0 - w_1.fall), f_3);
    late = (_e249 * _e254);
    float _e260 = late;
    float _e262 = solid_keep(w_1.ring, px_1);
    late = (mix((w_1.band * 0.42), _e260, _e262) * mix(0.65, 1.0, _e238));
    float _e270 = late;
    c_2 = mix(w_1.early, w_1.late, _e270);
    float _e273 = late;
    h_3 = (_e273 * 2e-5);
    float _e290 = solid_noise(vec3(((x_2 * 9.0) + off.x), ((p_3.y * 1500.0) + off.y), (p_3.z * 1500.0)));
    float _e292 = solid_keep(0.0007, px_1);
    float _e307 = solid_noise(vec3(((x_2 * 4.0) + off.z), (p_3.y * 420.0), ((p_3.z * 420.0) + off.x)));
    float _e311 = solid_keep(0.0024, px_1);
    float fibre = ((_e290 * _e292) + ((0.8 * _e307) * _e311));
    float _e327 = solid_noise(vec3(((x_2 * 1.6) + off.y), ((p_3.y * 130.0) + off.z), (p_3.z * 130.0)));
    vec3 _e328 = c_2;
    c_2 = (_e328 * ((1.0 + (0.085 * fibre)) + (0.055 * _e327)));
    float _e337 = h_3;
    h_3 = (_e337 + (6e-6 * fibre));
    float _e342 = r;
    float around = (atan(cy, cz) * max(_e342, 0.02));
    if ((w_1.pores > 0.0)) {
        float _e351 = solid_ss(0.42, 0.1, f_3);
        float row = ((w_1.pores > 0.5) ? _e351 : 1.0);
        float _e358 = solid_keep(0.0005, px_1);
        float _e365 = r;
        float _e371 = solid_noise(vec3(((x_2 * 62.0) + off.y), (_e365 * 2600.0), (around * 2600.0)));
        float _e372 = solid_ss(0.16, 0.46, _e371);
        float tube = ((_e372 * row) * w_1.pores);
        vec3 _e376 = c_2;
        c_2 = (_e376 * (1.0 - (0.52 * mix(((0.22 * row) * w_1.pores), tube, _e358))));
        float _e393 = r;
        float _e399 = solid_noise(vec3(((x_2 * 34.0) + off.z), (_e393 * 900.0), (around * 900.0)));
        float _e400 = solid_ss(0.05, 0.5, _e399);
        float _e405 = solid_keep(0.0011, px_1);
        float tick = (((_e400 * row) * w_1.pores) * _e405);
        vec3 _e407 = c_2;
        c_2 = (_e407 * (1.0 - (0.26 * tick)));
        float _e413 = h_3;
        h_3 = (_e413 - ((5e-5 * tube) * _e358));
    }
    if ((w_1.rays > 0.0)) {
        float _e427 = r;
        float _e433 = solid_noise(vec3(((x_2 * 40.0) + off.x), (_e427 * 95.0), (around * 1500.0)));
        float _e434 = solid_ss(0.38, 0.6, _e433);
        float _e438 = solid_keep(0.0007, px_1);
        float fleck = ((_e434 * w_1.rays) * _e438);
        vec3 _e440 = c_2;
        c_2 = mix(_e440, ((w_1.late + vec3(0.05, 0.05, 0.04)) * 1.05), (0.42 * fleck));
    }
    vec3 _e452 = c_2;
    float _e454 = solid_own(s, 8);
    float _e472 = solid_noise(vec3(((x_2 * 3.0) + off.z), (p_3.y * 14.0), (p_3.z * 14.0)));
    c_2 = (_e452 * ((1.0 + (0.24 * (_e454 - 0.5))) + (0.07 * _e472)));
    float _e478 = c_2.z;
    float _e480 = solid_own(s, 9);
    c_2.z = (_e478 * (1.0 + (0.16 * (_e480 - 0.5))));
    float _e488 = knot;
    if ((_e488 > 0.0)) {
        float _e491 = knot_ring;
        float _e496 = solid_noise((p_3 * 160.0));
        float rings = (0.5 + (0.5 * sin(((_e491 * 3.1415927) + (2.0 * _e496)))));
        vec3 _e505 = c_2;
        float _e515 = knot;
        c_2 = mix(_e505, mix(w_1.knot, ((w_1.knot + w_1.late) * 0.62), (rings * 0.55)), (_e515 * 0.92));
        vec3 _e519 = c_2;
        float _e520 = knot;
        float _e523 = knot;
        c_2 = (_e519 * (1.0 - (((0.45 * _e520) * (1.0 - _e523)) * 4.0)));
        float _e532 = h_3;
        float _e533 = knot;
        h_3 = (_e532 + (_e533 * 3e-5));
    }
    vec3 _e537 = c_2;
    float _e538 = late;
    float _e543 = h_3;
    return SolidRaw(_e537, (0.62 - (0.06 * _e538)), _e543);
}

SolidRaw solid_worked(SolidAt a_3, vec3 p_4, SolidRaw w0_) {
    SolidRaw w_2 = SolidRaw(vec3(0.0), 0.0, 0.0);
    w_2 = w0_;
    float end = abs(a_3.n.x);
    if ((a_3.face == SOLID_SAWN)) {
        float run = ((end > 0.7) ? (p_4.y + ((p_4.z * p_4.z) * 0.8)) : (p_4.x + ((p_4.y * p_4.y) * 0.9)));
        float _e31 = solid_own(a_3.seed, 21);
        float _e36 = solid_noise(vec3((run * 420.0), (_e31 * 50.0), 0.5));
        float _e41 = solid_own(a_3.seed, 22);
        float _e46 = solid_noise(vec3((run * 1100.0), 9.5, (_e41 * 50.0)));
        float mark = (_e36 + (0.5 * _e46));
        float _e51 = w_2.h;
        float _e56 = solid_keep(0.0024, a_3.px);
        w_2.h = (_e51 + ((5e-5 * mark) * _e56));
        vec3 _e60 = w_2.c;
        float _e67 = solid_ss(0.5, 0.9, end);
        w_2.c = (_e60 * ((0.93 + (0.05 * mark)) * mix(1.0, 0.72, _e67)));
        w_2.r = 0.86;
    } else {
        if ((a_3.face == SOLID_BROKEN)) {
            float _e80 = solid_own(a_3.seed, 23);
            float o_2 = (_e80 * 40.0);
            float _e97 = solid_noise(vec3(o_2, (p_4.y * 300.0), (p_4.z * 300.0)));
            vec4 _e105 = solid_grains(vec3(((p_4.x * 7.0) + o_2), ((p_4.y * 260.0) + (0.8 * _e97)), (p_4.z * 330.0)));
            vec4 _e117 = solid_grains(vec3(((p_4.x * 16.0) + o_2), (p_4.y * 520.0), (p_4.z * 700.0)));
            float _e129 = solid_noise(vec3((p_4.x * 14.0), ((p_4.y * 95.0) + o_2), (p_4.z * 95.0)));
            float _e131 = w_2.h;
            float _e142 = solid_ss(0.0, 0.25, _e105.x);
            float _e153 = solid_ss(0.0, 0.2, _e117.x);
            float _e158 = solid_keep(0.002, a_3.px);
            w_2.h = (_e131 + ((((0.003 * _e129) + ((0.0017 * (_e105.y - 0.5)) * _e142)) + ((0.0011 * (_e117.y - 0.5)) * _e153)) * _e158));
            float _e180 = solid_ss(0.0, 0.14, _e105.x);
            float shade = ((((1.0 + (0.28 * _e129)) + (0.3 * (_e105.y - 0.5))) + (0.22 * (_e117.y - 0.5))) * mix(0.84, 1.0, _e180));
            vec3 _e187 = w_2.c;
            w_2.c = (mix(_e187, vec3(0.62, 0.45, 0.26), 0.25) * shade);
            w_2.r = 0.93;
        }
    }
    SolidRaw _e197 = w_2;
    return _e197;
}

SolidRaw solid_varnish(SolidRaw w_3, float rough, float fill) {
    return SolidRaw((pow(max(w_3.c, vec3(0.0)), vec3(1.12)) * 1.02), rough, (w_3.h * (1.0 - fill)));
}

SolidRaw solid_paint(SolidAt a_4, vec3 p_5, float under, bool brush) {
    float h_4 = 0.0;
    float w_4 = 0.0;
    float _e6 = solid_own(a_4.seed, 31);
    float o_3 = (_e6 * 40.0);
    if (brush) {
        float _e22 = solid_noise(vec3(((p_5.x * 7.0) + o_3), (p_5.y * 900.0), (p_5.z * 900.0)));
        float _e34 = solid_noise(vec3((p_5.x * 3.0), ((p_5.y * 2100.0) + o_3), (p_5.z * 2100.0)));
        h_4 = (1e-5 * (_e22 + (0.6 * _e34)));
        w_4 = 0.0011;
    } else {
        float _e50 = solid_noise(vec3(((p_5.x * 520.0) + o_3), (p_5.y * 520.0), 1.5));
        float _e60 = solid_noise(vec3((p_5.x * 1150.0), ((p_5.y * 1150.0) + o_3), 7.5));
        h_4 = (4.5e-5 * (_e50 + (0.6 * _e60)));
        w_4 = 0.0019;
    }
    float _e78 = solid_fbm(vec3(((p_5.x * 3.0) + o_3), (p_5.y * 3.0), (p_5.z * 3.0)));
    float dirt = (0.5 * _e78);
    float _e91 = h_4;
    float _e92 = w_4;
    float _e94 = solid_keep(_e92, a_4.px);
    return SolidRaw((a_4.tint * (1.0 + (0.035 * dirt))), (0.42 + (0.05 * dirt)), ((_e91 * _e94) + under));
}

SolidRaw solid_osb(SolidAt a_5, vec3 p_6) {
    vec3 c_3 = vec3(0.42, 0.26, 0.135);
    float h_5 = -0.0006;
    float top = -1.0;
    int layer = 0;
    int k_3 = 0;
    bool local = false;
    bool local_1 = false;
    vec3 base = vec3(0.0);
    float _e4 = solid_own(a_5.seed, 1);
    float _e7 = solid_own(a_5.seed, 2);
    vec2 o_4 = (vec2(_e4, _e7) * 60.0);
    float flat_ = abs(a_5.n.z);
    float _e30 = solid_ss(0.0, 0.004, (a_5.half_.z - abs(p_6.z)));
    int ply = int(floor((p_6.z / 0.0007)));
    ivec2 q0_ = ivec2(floor(((p_6.xy + o_4) / vec2(0.065, 0.032))));
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            int _e304 = layer;
            layer = (_e304 + 1);
        }
        loop_init_2 = false;
        int _e46 = layer;
        if ((_e46 < 6)) {
        } else {
            break;
        }
        {
            k_3 = 0;
            bool loop_init_3 = true;
            while(true) {
                if (!loop_init_3) {
                    int _e301 = k_3;
                    k_3 = (_e301 + 1);
                }
                loop_init_3 = false;
                int _e51 = k_3;
                if ((_e51 < 9)) {
                } else {
                    break;
                }
                {
                    int _e54 = layer;
                    int _e58 = layer;
                    int l = ((flat_ > 0.5) ? _e58 : (_e54 + (ply * 6)));
                    int _e62 = k_3;
                    int _e65 = k_3;
                    ivec2 g = ((q0_ + ivec2((_e62 - 3 * (_e62 / 3)), (_e65 / 3))) - ivec2(1));
                    int _e78 = int(a_5.seed);
                    uint _e82 = solid_hash(g.x, g.y, ((l * 131) + (_e78 - 977 * (_e78 / 977))));
                    vec3 _e83 = solid_three(_e82);
                    vec3 _e89 = solid_three(((_e82 * 2654435761u) ^ (_e82 >> 11u)));
                    float turn_1 = ((_e83.z - 0.5) * mix(1.1, 3.1, _e30));
                    vec2 d_2 = ((p_6.xy + o_4) - ((vec2(g) + _e83.xy) * vec2(0.065, 0.032)));
                    float sn = sin(turn_1);
                    float cs = cos(turn_1);
                    float u_1 = ((d_2.x * cs) + (d_2.y * sn));
                    float v = ((d_2.y * cs) - (d_2.x * sn));
                    float lu = mix(0.022, 0.056, _e89.x);
                    float lv = mix(0.0016, 0.0115, (_e89.y * _e89.y));
                    int _e130 = layer;
                    float over = (_e89.z + (float(_e130) * 0.35));
                    float _e135 = top;
                    if (!((over <= _e135))) {
                        local = (abs(u_1) > (lu + 0.006));
                    } else {
                        local = true;
                    }
                    bool _e145 = local;
                    if (!(_e145)) {
                        local_1 = (abs(v) > (lv + 0.002));
                    } else {
                        local_1 = true;
                    }
                    bool _e154 = local_1;
                    if (_e154) {
                        continue;
                    }
                    float _e164 = solid_noise(vec3((v * 130.0), (float(l) * 7.7), (_e89.z * 30.0)));
                    float _e174 = solid_noise(vec3((v * 900.0), 4.5, (_e89.z * 30.0)));
                    float ragged = ((0.0045 * _e164) + (0.0012 * _e174));
                    float _e190 = solid_noise(vec3((u_1 * 45.0), 3.3, (_e89.x * 50.0)));
                    float edge = min(((lu - abs(u_1)) + ragged), ((lv - abs(v)) + (0.0012 * _e190)));
                    if ((edge > 0.0)) {
                        top = over;
                        float _e207 = solid_noise(vec3(((u_1 * 14.0) + (_e83.x * 50.0)), (v * 900.0), 0.5));
                        float _e210 = solid_keep(0.0011, a_5.px);
                        float _e220 = solid_noise(vec3((u_1 * 6.0), (v * 260.0), (_e89.y * 40.0)));
                        float grain = ((_e207 * _e210) + (0.9 * _e220));
                        float kind_2 = ((_e89.x * 0.55) + (_e83.y * 0.45));
                        float _e241 = solid_ss(0.35, 0.65, kind_2);
                        base = mix(vec3(0.66, 0.46, 0.255), vec3(0.52, 0.285, 0.145), _e241);
                        vec3 _e244 = base;
                        float _e251 = solid_ss(0.84, 0.92, kind_2);
                        base = mix(_e244, vec3(0.27, 0.125, 0.065), _e251);
                        float _e265 = solid_noise(vec3(((u_1 * 22.0) + (_e83.x * 90.0)), (v * 75.0), (_e89.z * 60.0)));
                        vec3 _e266 = base;
                        float _e281 = solid_ss(0.0, 0.001, edge);
                        c_3 = (_e266 * ((((1.0 + (0.1 * grain)) + (0.22 * _e265)) * mix(0.86, 1.1, _e83.z)) * mix(0.84, 1.0, _e281)));
                        float _e296 = solid_ss(0.0, 0.001, edge);
                        h_5 = (((-0.00045 + (0.00014 * over)) + (3e-5 * grain)) + (8e-5 * _e296));
                    }
                }
            }
        }
    }
    float _e319 = solid_noise(vec3((p_6.x * 90.0), (p_6.y * 90.0), 2.5));
    float _e336 = solid_noise(vec3((p_6.x * 60.0), (p_6.y * 60.0), 9.5));
    vec4 _e342 = solid_grains(vec3((((p_6.x * 150.0) + o_4.x) + (0.8 * _e319)), (((p_6.y * 620.0) + o_4.y) + (2.0 * _e336)), 0.5));
    float _e355 = solid_noise(vec3(((p_6.x * 23.0) + o_4.y), (p_6.y * 34.0), 5.5));
    float _e356 = solid_ss(-0.15, 0.55, _e355);
    float _e360 = solid_ss(0.02, 0.25, _e342.x);
    float _e363 = solid_keep(0.0016, a_5.px);
    float bit = ((_e360 * _e363) * _e356);
    vec3 _e366 = c_3;
    float _e376 = solid_ss(0.8, 0.9, _e342.y);
    c_3 = mix(_e366, vec3(0.13, 0.075, 0.042), ((0.55 * bit) * _e376));
    vec3 _e379 = c_3;
    float _e389 = solid_ss(0.6, 0.8, _e342.z);
    c_3 = mix(_e379, vec3(0.62, 0.43, 0.235), ((0.45 * bit) * _e389));
    if ((flat_ < 0.5)) {
        float _e404 = solid_noise(vec3((p_6.x * 60.0), (p_6.y * 60.0), (p_6.z * 1900.0)));
        vec3 _e405 = c_3;
        return SolidRaw((_e405 * (0.72 + (0.34 * _e404))), 0.9, (0.00012 * _e404));
    }
    if ((a_5.face == SOLID_BROKEN)) {
        float _e423 = solid_noise((p_6 * vec3(130.0, 300.0, 700.0)));
        vec3 _e424 = c_3;
        float _e430 = h_5;
        return SolidRaw((_e424 * (1.05 + (0.2 * _e423))), 0.95, (_e430 + (0.0012 * _e423)));
    }
    vec3 _e436 = c_3;
    float _e437 = h_5;
    return SolidRaw(_e436, 0.58, _e437);
}

SolidRaw solid_drywall(SolidAt a_6, vec3 p_7) {
    bool local_2 = false;
    SolidRaw w_5 = SolidRaw(vec3(0.0), 0.0, 0.0);
    vec3 c_4 = vec3(0.0);
    float h_6 = 0.0;
    float deep = (a_6.half_.z - abs(p_7.z));
    float _e9 = solid_own(a_6.seed, 1);
    float o_5 = (_e9 * 40.0);
    if ((abs(a_6.n.z) > 0.7)) {
        local_2 = (a_6.face == SOLID_FINISHED);
    } else {
        local_2 = false;
    }
    bool _e23 = local_2;
    if (_e23) {
        if ((p_7.z > 0.0)) {
            float _e38 = solid_noise(vec3(((p_7.x * 210.0) + o_5), (p_7.y * 210.0), 2.5));
            float _e48 = solid_noise(vec3((p_7.x * 470.0), ((p_7.y * 470.0) + o_5), 5.5));
            float _e52 = solid_ss(-0.1, 0.45, (_e38 + (0.45 * _e48)));
            float _e57 = solid_keep(0.004, a_6.px);
            SolidRaw _e60 = solid_paint(a_6, p_7, ((0.0001 * _e52) * _e57), false);
            w_5 = _e60;
            w_5.r = 0.6;
            SolidRaw _e64 = w_5;
            return _e64;
        }
        float _e74 = solid_noise(vec3((p_7.x * 300.0), ((p_7.y * 1400.0) + o_5), 4.5));
        float _e84 = solid_noise(vec3(((p_7.x * 900.0) + o_5), (p_7.y * 700.0), 8.5));
        float f_4 = (_e74 + _e84);
        float _e94 = solid_keep(0.0012, a_6.px);
        return SolidRaw((vec3(0.33, 0.27, 0.205) * (1.0 + ((0.1 * f_4) * _e94))), 0.93, (1.2e-5 * f_4));
    }
    vec4 _e109 = solid_grains(((p_7 * 640.0) + vec3(o_5, 0.0, 0.0)));
    float _e113 = solid_ss(0.42, 0.72, _e109.x);
    float _e122 = solid_keep(0.0016, a_6.px);
    float hole = ((_e113 * min((_e109.y * 1.6), 1.0)) * _e122);
    float _e130 = solid_fbm(((p_7 * 190.0) + vec3(o_5, 0.0, 0.0)));
    float _e138 = solid_noise((p_7 * vec3(60.0, 1300.0, 1300.0)));
    float _e139 = solid_ss(0.55, 0.62, _e138);
    c_4 = (vec3(0.74, 0.73, 0.7) * ((1.0 - (0.3 * hole)) * (1.0 + (0.05 * _e130))));
    vec3 _e155 = c_4;
    c_4 = mix(_e155, vec3(0.8), (0.3 * _e139));
    h_6 = (-0.00025 * hole);
    if ((a_6.face == SOLID_BROKEN)) {
        float _e167 = h_6;
        h_6 = (_e167 + (0.0013 * _e130));
    }
    float _e173 = solid_ss(0.00046, 0.00038, deep);
    vec3 pc = ((p_7.z > 0.0) ? vec3(0.62, 0.6, 0.54) : vec3(0.33, 0.27, 0.205));
    vec3 _e186 = c_4;
    float _e189 = solid_noise((p_7 * 1500.0));
    c_4 = mix(_e186, (pc * (0.92 + (0.15 * _e189))), _e173);
    vec3 _e196 = c_4;
    float _e197 = h_6;
    return SolidRaw(_e196, 0.95, (_e197 + (0.0003 * _e173)));
}

float solid_edge_near(SolidAt a_7, vec3 p_8) {
    vec3 e_1 = mix(vec3(9.0), (a_7.half_ - abs(p_8)), lessThan(abs(a_7.n), vec3(0.7)));
    return min(e_1.x, min(e_1.y, e_1.z));
}

SolidRaw solid_brick(SolidAt a_8, vec3 p_9) {
    vec3 clay = vec3(0.0);
    vec3 c_5 = vec3(0.0);
    float h_7 = 0.0;
    float r_1 = 0.9;
    uint s_2 = a_8.seed;
    float _e4 = solid_own(s_2, 1);
    float _e6 = solid_own(s_2, 2);
    float _e8 = solid_own(s_2, 3);
    vec3 q_2 = (p_9 + (vec3(_e4, _e6, _e8) * 50.0));
    float _e15 = solid_own(s_2, 4);
    clay = (a_8.tint * mix(1.28, 0.72, _e15));
    vec3 _e21 = clay;
    float _e29 = solid_own(s_2, 5);
    float _e30 = solid_ss(0.82, 1.0, _e29);
    clay = mix(_e21, vec3(0.06, 0.03, 0.028), (_e30 * 0.7));
    vec3 _e34 = clay;
    float _e44 = solid_own(s_2, 8);
    clay = (_e34 * mix(vec3(0.88, 0.82, 1.05), vec3(1.2, 1.48, 1.3), _e44));
    float _e49 = solid_fbm((q_2 * 26.0));
    vec4 _e52 = solid_grains((q_2 * 520.0));
    float _e57 = solid_noise((q_2 * 700.0));
    float _e65 = solid_noise(((q_2 * 700.0) + vec3(7.0, 0.0, 0.0)));
    vec4 _e71 = solid_grains(((q_2 * 330.0) + (vec3(_e57, _e65, 0.0) * 0.5)));
    float _e74 = solid_keep(0.0019, a_8.px);
    vec3 _e75 = clay;
    c_5 = (_e75 * ((1.0 + (0.24 * _e49)) + ((0.26 * (_e52.y - 0.5)) * _e74)));
    vec3 _e89 = c_5;
    float _e97 = solid_ss(0.95, 0.97, _e71.y);
    float _e101 = solid_ss(0.05, 0.4, _e71.x);
    c_5 = mix(_e89, vec3(0.045, 0.026, 0.024), ((_e97 * _e101) * 0.6));
    vec3 _e106 = c_5;
    float _e114 = solid_ss(0.982, 0.99, _e71.z);
    float _e118 = solid_ss(0.08, 0.4, _e71.x);
    c_5 = mix(_e106, vec3(0.4, 0.29, 0.21), ((_e114 * _e118) * 0.45));
    h_7 = ((0.0001 * (_e52.x - 0.35)) * _e74);
    if ((a_8.face == SOLID_FINISHED)) {
        float _e140 = solid_noise((q_2 * vec3(190.0, 60.0, 60.0)));
        float _e148 = solid_noise((q_2 * vec3(60.0, 260.0, 260.0)));
        float drag = ((_e140 * 0.6) + _e148);
        float _e157 = solid_noise((q_2 * vec3(24.0, 95.0, 95.0)));
        float _e158 = solid_ss(0.34, 0.5, _e157);
        float _e163 = solid_noise((q_2 * 14.0));
        float _e164 = solid_ss(-0.1, 0.4, _e163);
        float crease = (_e158 * _e164);
        float _e173 = solid_noise((q_2 * vec3(11.0, 17.0, 17.0)));
        float _e175 = solid_own(s_2, 6);
        float _e181 = solid_ss(0.05, 0.75, (_e173 + (0.5 * (_e175 - 0.3))));
        vec3 _e182 = c_5;
        c_5 = mix(_e182, (vec3(0.085, 0.04, 0.036) * (1.0 + (0.4 * _e49))), (0.62 * _e181));
        vec3 _e195 = c_5;
        c_5 = (_e195 * ((1.0 + (0.1 * drag)) * (1.0 - (0.45 * crease))));
        float _e208 = solid_edge_near(a_8, p_9);
        float _e212 = solid_ss(0.012, 0.0, (_e208 + (0.007 * _e49)));
        float _e217 = solid_noise((q_2 * 60.0));
        float _e218 = solid_ss(0.1, 0.5, _e217);
        float _e221 = solid_own(s_2, 7);
        float bloom = ((_e212 * _e218) * _e221);
        vec3 _e223 = c_5;
        c_5 = mix(_e223, vec3(0.46, 0.41, 0.36), (0.4 * bloom));
        float _e236 = solid_fbm((q_2 * vec3(70.0, 110.0, 110.0)));
        vec3 _e237 = c_5;
        c_5 = (_e237 * (1.0 + (0.1 * _e236)));
        float _e243 = h_7;
        float _e250 = solid_keep(0.004, a_8.px);
        h_7 = (_e243 + ((((0.0004 * _e236) + ((0.00016 * drag) * _e250)) - (0.0009 * crease)) + (0.0005 * _e49)));
        r_1 = 0.86;
    } else {
        if ((a_8.face == SOLID_SAWN)) {
            vec3 _e264 = c_5;
            c_5 = (_e264 * 1.06);
        } else {
            vec4 _e269 = solid_grains((q_2 * 75.0));
            vec3 _e270 = c_5;
            c_5 = (_e270 * (1.22 * (0.88 + (0.24 * _e269.y))));
            float _e279 = h_7;
            float _e290 = solid_ss(0.0, 0.25, _e269.x);
            h_7 = (_e279 + (((0.002 * _e49) + ((0.003 * (_e269.y - 0.5)) * _e290)) + (0.0005 * (_e71.x - 0.3))));
            r_1 = 0.96;
        }
    }
    vec3 _e301 = c_5;
    float _e302 = r_1;
    float _e303 = h_7;
    return SolidRaw(_e301, _e302, _e303);
}

SolidRaw solid_mortar(SolidAt a_9, vec3 p_10) {
    vec3 c_6 = vec3(0.0);
    float _e4 = solid_own(a_9.seed, 1);
    float _e9 = solid_own(a_9.seed, 2);
    vec3 q_3 = (p_10 + vec3((_e4 * 50.0), (_e9 * 50.0), 0.0));
    vec4 _e17 = solid_grains((q_3 * 1150.0));
    float _e20 = solid_fbm((q_3 * 45.0));
    float _e23 = solid_keep(0.0012, a_9.px);
    float _e34 = solid_own(a_9.seed, 3);
    c_6 = (mix(vec3(0.235, 0.22, 0.195), vec3(0.31, 0.285, 0.24), _e34) * (1.0 + (0.13 * _e20)));
    float _e53 = solid_ss(0.72, 0.8, _e17.y);
    vec3 g_1 = mix(vec3(0.4, 0.33, 0.24), vec3(0.1, 0.085, 0.07), _e53);
    vec3 _e55 = c_6;
    float _e59 = solid_ss(0.05, 0.35, _e17.x);
    float _e65 = solid_ss(0.35, 0.6, _e17.z);
    c_6 = mix(_e55, g_1, (((0.3 * _e59) * _e65) * _e23));
    vec3 _e69 = c_6;
    return SolidRaw(_e69, 0.95, (((0.00014 * (_e17.x - 0.3)) * _e23) + (((a_9.face == SOLID_BROKEN) ? 0.0016 : 0.0003) * _e20)));
}

SolidRaw solid_concrete(SolidAt a_10, vec3 p_11) {
    vec3 c_7 = vec3(0.0);
    float h_8 = 0.0;
    float _e4 = solid_own(a_10.seed, 1);
    float _e7 = solid_own(a_10.seed, 2);
    float _e10 = solid_own(a_10.seed, 3);
    vec3 q_4 = (p_11 + (vec3(_e4, _e7, _e10) * 50.0));
    float _e17 = solid_fbm((q_4 * 3.1));
    float _e20 = solid_fbm((q_4 * 19.0));
    float _e23 = solid_fbm((q_4 * 130.0));
    float _e26 = solid_keep(0.005, a_10.px);
    float fine = (_e23 * _e26);
    vec4 _e30 = solid_grains((q_4 * 700.0));
    float _e33 = solid_keep(0.0014, a_10.px);
    float _e44 = solid_own(a_10.seed, 4);
    c_7 = (mix(vec3(0.285, 0.27, 0.24), vec3(0.33, 0.305, 0.262), _e44) * ((((1.0 + (0.14 * _e17)) + (0.15 * _e20)) + (0.13 * fine)) + ((0.14 * (_e30.y - 0.5)) * _e33)));
    if ((a_10.face == SOLID_FINISHED)) {
        h_8 = (((4e-5 * (_e30.x - 0.3)) * _e33) + (0.00025 * _e17));
        if ((a_10.n.z > 0.7)) {
            float _e89 = solid_noise(vec3((q_4.y * 3.0), 1.5, 0.5));
            float x_3 = (q_4.x + (0.004 * _e89));
            float _e100 = solid_noise(vec3((x_3 * 330.0), (q_4.y * 2.6), 2.5));
            float _e108 = solid_noise(vec3((x_3 * 720.0), (q_4.y * 5.0), 6.5));
            float g_2 = (_e100 + (0.7 * _e108));
            float _e121 = solid_noise(vec3((x_3 * 9.0), (q_4.y * 1.3), 8.5));
            float _e122 = solid_ss(-0.4, 0.4, _e121);
            float press = (0.55 + (0.45 * _e122));
            float _e129 = solid_keep(0.003, a_10.px);
            float _e130 = h_8;
            h_8 = (_e130 + (((0.00034 * g_2) * press) * _e129));
            vec3 _e136 = c_7;
            c_7 = (_e136 * (1.0 + (((0.11 * g_2) * press) * _e129)));
        }
        float _e148 = solid_noise((q_4 * 260.0));
        float _e149 = solid_ss(0.6, 0.7, _e148);
        float _e154 = solid_noise((q_4 * 13.0));
        float _e155 = solid_ss(0.0, 0.3, _e154);
        float _e159 = solid_keep(0.004, a_10.px);
        float pit = ((_e149 * _e155) * _e159);
        vec3 _e161 = c_7;
        float _e167 = h_8;
        return SolidRaw((_e161 * (1.0 - (0.45 * pit))), 0.88, (_e167 - (0.0007 * pit)));
    }
    float _e175 = solid_noise((q_4 * 120.0));
    float _e183 = solid_noise(((q_4 * 120.0) + vec3(31.0, 0.0, 0.0)));
    float _e191 = solid_noise(((q_4 * 120.0) + vec3(0.0, 57.0, 0.0)));
    vec3 bend = vec3(_e175, _e183, _e191);
    vec4 _e198 = solid_grains(((q_4 * 82.0) + (bend * 0.3)));
    float least = mix(0.12, 0.62, (_e198.w * _e198.w));
    float _e208 = solid_ss(least, (least + 0.07), _e198.x);
    float _e212 = solid_ss(0.3, 0.32, _e198.y);
    float stone = (_e208 * _e212);
    vec3 sc = (mix(vec3(0.17, 0.165, 0.155), vec3(0.36, 0.3, 0.23), _e198.z) * ((0.9 + (0.35 * (_e198.w - 0.5))) + (0.12 * _e20)));
    vec3 _e235 = c_7;
    c_7 = mix(_e235, sc, stone);
    if ((a_10.face == SOLID_SAWN)) {
        vec3 _e240 = c_7;
        return SolidRaw(_e240, mix(0.8, 0.5, stone), (-5e-5 * (1.0 - stone)));
    }
    float out_ = ((_e198.z > 0.5) ? 1.0 : -1.0);
    vec3 _e255 = c_7;
    float _e266 = solid_ss(least, (least + 0.4), _e198.x);
    return SolidRaw((_e255 * 1.08), 0.95, ((0.0022 * _e20) + (((0.0032 * out_) * stone) * _e266)));
}

SolidRaw solid_shingle(SolidAt a_11, vec3 p_12) {
    bool local_3 = false;
    bool local_4 = false;
    bool local_5 = false;
    vec3 c_8 = vec3(0.0);
    float _e4 = solid_own(a_11.seed, 1);
    float o_6 = (_e4 * 50.0);
    float deep_1 = (a_11.half_.z - p_12.z);
    if (!((a_11.n.z < 0.5))) {
        local_3 = (a_11.face != SOLID_FINISHED);
    } else {
        local_3 = true;
    }
    bool _e22 = local_3;
    if (_e22) {
        local_4 = (deep_1 > 0.0011);
    } else {
        local_4 = false;
    }
    bool _e28 = local_4;
    if (!(_e28)) {
        local_5 = (a_11.n.z < -0.5);
    } else {
        local_5 = true;
    }
    bool _e37 = local_5;
    if (_e37) {
        float _e51 = solid_noise(vec3(((p_12.x * 90.0) + o_6), (p_12.y * 1700.0), (p_12.z * 1700.0)));
        float _e52 = solid_ss(0.35, 0.5, _e51);
        float _e59 = solid_fbm(((p_12 + vec3(o_6, 0.0, 0.0)) * 160.0));
        return SolidRaw(mix((vec3(0.016, 0.015, 0.014) * (1.0 + (0.3 * _e59))), vec3(0.12, 0.115, 0.105), (0.35 * _e52)), 0.62, (0.0004 * _e59));
    }
    vec3 q_5 = vec3(((p_12.x * 690.0) + o_6), (p_12.y * 690.0), 0.5);
    vec4 _e89 = solid_grains(q_5);
    float _e92 = solid_keep(0.0014, a_11.px);
    vec3 t_2 = a_11.tint;
    float _e105 = solid_noise(vec3(((p_12.x * 7.0) + o_6), (p_12.y * 5.0), 3.5));
    float _e108 = solid_own(a_11.seed, 2);
    float _e114 = solid_ss(-0.45, 0.45, (_e105 + (1.3 * (_e108 - 0.5))));
    vec3 warm = (t_2 * vec3(1.75, 1.45, 1.12));
    vec3 pale = ((t_2 * 2.1) + vec3(0.03));
    vec3 dark = (t_2 * 0.34);
    float w1_ = mix(0.16, 0.44, _e114);
    float w2_ = (mix(0.1, 0.22, (1.0 - _e114)) * 0.6);
    float _e146 = solid_ss(((1.0 - w1_) - 0.01), ((1.0 - w1_) + 0.01), _e89.y);
    c_8 = mix(t_2, warm, _e146);
    vec3 _e149 = c_8;
    float _e159 = solid_ss(((1.0 - w2_) - 0.01), ((1.0 - w2_) + 0.01), _e89.y);
    c_8 = mix(_e149, pale, _e159);
    vec3 _e161 = c_8;
    float _e165 = solid_ss(0.29, 0.31, _e89.y);
    c_8 = mix(dark, _e161, _e165);
    vec3 _e167 = c_8;
    c_8 = (_e167 * (0.75 + (0.5 * _e89.z)));
    vec3 _e178 = c_8;
    c_8 = mix(mix(mix(mix(t_2, warm, w1_), pale, w2_), dark, 0.3), _e178, _e92);
    vec3 _e180 = c_8;
    float _e184 = solid_ss(0.1, 0.0, _e89.x);
    c_8 = (_e180 * (1.0 - mix(0.1, (0.72 * _e184), _e92)));
    vec3 f_5 = ((q_5 - floor(q_5)) - vec3(0.5));
    float _e200 = solid_ss(0.0, 0.45, _e89.x);
    float h_11 = (_e92 * ((0.00055 * _e200) + (0.00022 * (((_e89.z - 0.5) * f_5.x) + ((_e89.w - 0.5) * f_5.y)))));
    float _e229 = solid_noise(vec3((p_12.x * 40.0), ((p_12.y * 40.0) + o_6), 9.5));
    float _e230 = solid_ss(0.42, 0.7, _e229);
    vec3 _e231 = c_8;
    return SolidRaw(mix(_e231, vec3(0.03, 0.028, 0.026), (0.35 * _e230)), 0.93, h_11);
}

SolidRaw solid_tile(SolidAt a_12, vec3 p_13) {
    bool local_6 = false;
    bool local_7 = false;
    float _e4 = solid_own(a_12.seed, 1);
    float o_7 = (_e4 * 50.0);
    float skin = (a_12.half_.z - p_13.z);
    if (!((a_12.n.z > 0.5))) {
        local_6 = (skin < 0.0007);
    } else {
        local_6 = true;
    }
    bool _e21 = local_6;
    if (_e21) {
        local_7 = (a_12.face == SOLID_FINISHED);
    } else {
        local_7 = false;
    }
    bool _e28 = local_7;
    if (_e28) {
        float _e38 = solid_fbm(vec3(((p_13.x * 28.0) + o_7), (p_13.y * 28.0), 1.5));
        float _e52 = solid_ss(0.0018, 0.0, min((a_12.half_.x - abs(p_13.x)), (a_12.half_.y - abs(p_13.y))));
        float _e64 = solid_own(a_12.seed, 2);
        vec3 c_17 = (a_12.tint * (((1.0 + (0.018 * _e38)) * mix(1.0, 0.9, _e52)) * (1.0 + (0.05 * (_e64 - 0.5)))));
        float _e84 = solid_noise(vec3((p_13.x * 900.0), ((p_13.y * 900.0) + o_7), 6.5));
        float _e85 = solid_ss(0.8, 0.86, _e84);
        return SolidRaw((c_17 * (1.0 - (0.25 * _e85))), (0.09 + (0.02 * abs(_e38))), ((3.5e-5 * _e38) - ((0.0009 * _e52) * _e52)));
    }
    vec4 _e109 = solid_grains(((p_13 + vec3(o_7, 0.0, 0.0)) * 1500.0));
    float _e116 = solid_fbm(((p_13 + vec3(o_7, 0.0, 0.0)) * 150.0));
    float _e119 = solid_ss(0.00075, 0.0006, skin);
    float _e135 = solid_keep(0.0007, a_12.px);
    vec3 c_18 = mix((vec3(0.55, 0.4, 0.29) * ((1.0 + (0.1 * _e116)) + ((0.14 * (_e109.y - 0.5)) * _e135))), a_12.tint, _e119);
    return SolidRaw(c_18, mix(0.93, 0.15, _e119), (((a_12.face == SOLID_BROKEN) ? (0.0009 * _e116) : 0.0) * (1.0 - _e119)));
}

SolidRaw solid_batt(SolidAt a_13, vec3 p_14) {
    bool local_8 = false;
    float _e4 = solid_own(a_13.seed, 1);
    float o_8 = (_e4 * 50.0);
    if ((a_13.n.z > 0.7)) {
        local_8 = (a_13.face == SOLID_FINISHED);
    } else {
        local_8 = false;
    }
    bool _e17 = local_8;
    if (_e17) {
        float _e27 = solid_noise(vec3(((p_14.x * 1300.0) + o_8), (p_14.y * 260.0), 1.5));
        float _e37 = solid_noise(vec3((p_14.x * 420.0), ((p_14.y * 900.0) + o_8), 4.5));
        float f_6 = (_e27 + _e37);
        float _e48 = solid_fbm(vec3(((p_14.x * 14.0) + o_8), (p_14.y * 14.0), 2.5));
        return SolidRaw((vec3(0.33, 0.205, 0.105) * ((1.0 + (0.09 * f_6)) + (0.1 * _e48))), 0.8, ((0.0012 * _e48) + (2e-5 * f_6)));
    }
    vec3 q_6 = (p_14 + vec3(o_8, 0.0, 0.0));
    float _e74 = solid_noise((q_6 * 70.0));
    float _e82 = solid_noise(((q_6 * 70.0) + vec3(31.0, 0.0, 0.0)));
    float _e90 = solid_noise(((q_6 * 70.0) + vec3(0.0, 57.0, 0.0)));
    vec3 curl = vec3(_e74, _e82, _e90);
    vec3 w_9 = (q_6 + (curl * 0.006));
    float _e100 = solid_fbm((w_9 * vec3(36.0, 36.0, 90.0)));
    float _e106 = solid_noise((w_9 * vec3(420.0, 420.0, 700.0)));
    float t1_ = (1.0 - min(abs((_e106 * 4.0)), 1.0));
    float _e119 = solid_noise((w_9 * vec3(1100.0, 1100.0, 1500.0)));
    float t2_ = (1.0 - min(abs((_e119 * 4.0)), 1.0));
    float _e131 = solid_keep(0.0016, a_13.px);
    float _e137 = solid_keep(0.0007, a_13.px);
    float thread = (((0.6 * t1_) * _e131) + ((0.5 * t2_) * _e137));
    float lit = clamp(((0.74 + (0.34 * _e100)) + (0.3 * thread)), 0.25, 1.25);
    vec3 c_19 = (a_13.tint * pow(vec3(lit), vec3(0.55, 1.35, 1.2)));
    return SolidRaw(mix(c_19, vec3(0.86, 0.72, 0.72), (0.28 * thread)), 1.0, ((0.0035 * _e100) + (0.0006 * thread)));
}

SolidRaw solid_siding(SolidAt a_14, vec3 p_15) {
    bool local_9 = false;
    SolidWood plate = SolidWood(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    SolidRaw w_6 = SolidRaw(vec3(0.0), 0.0, 0.0);
    if (!((a_14.face != SOLID_FINISHED))) {
        local_9 = (a_14.n.z < 0.5);
    } else {
        local_9 = true;
    }
    bool _e13 = local_9;
    if (_e13) {
        float _e19 = solid_noise((p_15 * vec3(50.0, 50.0, 2600.0)));
        float _e22 = solid_fbm((p_15 * 230.0));
        return SolidRaw((vec3(0.3, 0.29, 0.265) * ((1.0 + (0.1 * _e19)) + (0.1 * _e22))), 0.94, ((a_14.face == SOLID_BROKEN) ? ((0.0008 * _e22) + (0.0004 * _e19)) : 0.0));
    }
    SolidWood _e47 = solid_oak();
    plate = _e47;
    plate.ring = 0.0075;
    plate.band = 0.8;
    plate.fall = 0.35;
    plate.pores = 0.0;
    plate.rays = 0.0;
    plate.knots = 0.5;
    float _e69 = solid_noise(vec3((p_15.x * 11.0), (p_15.y * 420.0), 4.5));
    SolidWood _e70 = plate;
    uint _e71 = a_14.seed;
    SolidRaw _e86 = solid_wood(_e70, ((_e71 - 7u * (_e71 / 7u)) + 3u), 0.004, a_14.px, vec3((p_15.x * 0.9), (p_15.y * 0.45), 0.0));
    float _e98 = solid_keep(0.0024, a_14.px);
    float g_3 = ((((_e86.h / 2e-5) - 0.4) * 0.00022) + ((7e-5 * _e69) * _e98));
    SolidRaw _e102 = solid_paint(a_14, p_15, g_3, true);
    w_6 = _e102;
    float _e112 = solid_own(a_14.seed, 41);
    float _e116 = solid_fbm(vec3((p_15.x * 22.0), (p_15.y * 3.0), (_e112 * 30.0)));
    vec3 _e119 = w_6.c;
    float _e126 = solid_ss(6e-5, -6e-5, g_3);
    float _e131 = solid_ss(0.0, 0.8, _e116);
    w_6.c = mix(_e119, vec3(0.2, 0.185, 0.155), min(((0.07 * _e126) + (0.05 * _e131)), 0.2));
    w_6.r = 0.58;
    SolidRaw _e140 = w_6;
    return _e140;
}

vec3 solid_o3_(uint s_1) {
    float _e2 = solid_own(s_1, 1);
    float _e4 = solid_own(s_1, 2);
    float _e6 = solid_own(s_1, 3);
    return (vec3(_e2, _e4, _e6) * 50.0);
}

SolidRaw solid_carpet(SolidAt a_15, vec3 p_16) {
    float _e4 = solid_own(a_15.seed, 1);
    float o_9 = (_e4 * 50.0);
    float up = (p_16.z + a_15.half_.z);
    if ((up < 0.0018)) {
        float _e22 = solid_noise(vec3(((p_16.x * 900.0) + o_9), (p_16.y * 160.0), 1.5));
        float _e32 = solid_noise(vec3((p_16.x * 160.0), ((p_16.y * 900.0) + o_9), 4.5));
        float w_10 = (_e22 + _e32);
        return SolidRaw((vec3(0.34, 0.27, 0.175) * (1.0 + (0.16 * w_10))), 0.95, (0.0001 * w_10));
    }
    float _e56 = solid_noise(vec3(((p_16.x * 9.0) + o_9), (p_16.y * 9.0), 2.5));
    float _e66 = solid_noise(vec3((p_16.x * 9.0), ((p_16.y * 9.0) + o_9), 7.5));
    vec2 sway = vec2(_e56, _e66);
    float lean = (0.35 * (up - 0.0018));
    float _e74 = solid_keep(0.0009, a_15.px);
    float _e86 = solid_noise(vec3((p_16.x * 1300.0), ((p_16.y * 1300.0) + o_9), (p_16.z * 300.0)));
    float _e100 = solid_noise(vec3(((p_16.x * 1300.0) + o_9), (p_16.y * 1300.0), ((p_16.z * 300.0) + 7.5)));
    vec2 fuzz = (vec2(_e86, _e100) * _e74);
    vec4 _e126 = solid_grains(vec3(((((p_16.x + (sway.x * lean)) * 330.0) + o_9) + (0.3 * fuzz.x)), (((p_16.y + (sway.y * lean)) * 330.0) + (0.3 * fuzz.y)), 0.5));
    float _e129 = solid_keep(0.0042, a_15.px);
    float _e133 = solid_ss(-0.12, 0.62, _e126.x);
    float sn_1 = sin((_e126.z * 6.2831855));
    float cs_1 = cos((_e126.z * 6.2831855));
    float u_2 = ((p_16.x * cs_1) + (p_16.y * sn_1));
    float v_1 = ((p_16.y * cs_1) - (p_16.x * sn_1));
    float _e168 = solid_noise(vec3(((u_2 * 420.0) + (_e126.w * 40.0)), ((v_1 * 2600.0) + (p_16.z * 500.0)), (_e126.y * 9.0)));
    float twist = (_e168 * _e74);
    float shade_1 = mix(0.61, ((mix(0.34, 1.0, _e133) * (0.84 + (0.32 * _e126.y))) * (1.0 + (0.42 * twist))), _e129);
    float _e198 = solid_noise(vec3((p_16.x * 31.0), ((p_16.y * 31.0) + o_9), 3.5));
    float _e202 = solid_ss(-0.3, 0.3, (sway.x + (0.4 * _e198)));
    float brushed = ((1.0 + (0.1 * _e202)) - 0.05);
    float warm_1 = (1.0 + ((0.1 * (_e126.w - 0.5)) * _e129));
    return SolidRaw((((a_15.tint * shade_1) * brushed) * vec3(warm_1, 1.0, (1.0 / warm_1))), 1.0, ((a_15.n.z > 0.5) ? (((0.0012 * _e133) * _e129) + (0.00016 * twist)) : ((0.0004 * _e133) * _e129)));
}

SolidRaw solid_linen(SolidAt a_16, vec3 p_17) {
    float _e4 = solid_own(a_16.seed, 1);
    float o_10 = (_e4 * 50.0);
    float _e18 = solid_noise(vec3((p_17.y * 60.0), ((p_17.x * 130.0) + o_10), 1.5));
    float x_4 = (p_17.x + (0.00035 * _e18));
    float _e32 = solid_noise(vec3(((p_17.x * 60.0) + o_10), (p_17.y * 130.0), 6.5));
    float y_2 = (p_17.y + (0.00035 * _e32));
    int i_3 = int(floor((x_4 / 0.00062)));
    int j = int(floor((y_2 / 0.00062)));
    float u_3 = (((x_4 / 0.00062) - floor((x_4 / 0.00062))) - 0.5);
    float v_2 = (((y_2 / 0.00062) - floor((y_2 / 0.00062))) - 0.5);
    bool over_1 = (((i_3 + j) & 1) == 0);
    int s_3 = int(a_16.seed);
    uint _e62 = solid_hash(i_3, s_3, 61);
    float _e63 = solid_unit(_e62);
    uint _e65 = solid_hash(j, s_3, 67);
    float _e66 = solid_unit(_e65);
    float _e74 = solid_noise(vec3((_e63 * 50.0), (p_17.y * 45.0), 2.5));
    float fat_i = (0.4 + (0.09 * _e74));
    float _e86 = solid_noise(vec3((_e66 * 50.0), (p_17.x * 45.0), 8.5));
    float fat_j = (0.4 + (0.09 * _e86));
    float across = (over_1 ? u_3 : v_2);
    float along_1 = (over_1 ? v_2 : u_3);
    float fat = (over_1 ? fat_i : fat_j);
    float yarn = (over_1 ? _e63 : _e66);
    float round_ = (1.0 - ((across / fat) * (across / fat)));
    float _e102 = solid_ss(-0.05, 0.1, round_);
    float up_1 = (sqrt(max(round_, 0.0)) * (1.0 - ((1.6 * along_1) * along_1)));
    float _e128 = solid_noise(vec3(((across * 9.0) + (yarn * 70.0)), ((along_1 * 1.5) + (float((i_3 + (3 * j))) * 1.7)), 0.5));
    float _e131 = solid_keep(0.0013, a_16.px);
    float fine_1 = ((mix(0.3, 1.0, _e102) * mix(0.8, 1.06, max(up_1, 0.0))) * (1.0 + ((0.1 * _e128) * _e102)));
    float _e156 = solid_keep(0.0011, a_16.px);
    float _e169 = solid_noise(vec3(((p_17.x * 210.0) + o_10), (p_17.y * 6.0), 3.5));
    float _e182 = solid_noise(vec3((p_17.x * 6.0), ((p_17.y * 210.0) + o_10), 5.5));
    float bands = (((1.0 + ((0.13 * ((_e63 - 0.5) + (_e66 - 0.5))) * _e156)) + (0.03 * _e169)) + (0.03 * _e182));
    float _e195 = solid_noise(vec3(((p_17.x * 11.0) + o_10), (p_17.y * 11.0), 9.5));
    return SolidRaw(((a_16.tint * mix(0.86, fine_1, _e131)) * bands), 0.92, ((((0.00011 * up_1) * _e102) * _e131) + (0.0005 * _e195)));
}

SolidRaw solid_leather(SolidAt a_17, vec3 p_18) {
    bool local_10 = false;
    vec3 c_9 = vec3(0.0);
    float _e4 = solid_own(a_17.seed, 1);
    float o_11 = (_e4 * 50.0);
    if (!((a_17.face != SOLID_FINISHED))) {
        local_10 = (a_17.n.z < 0.5);
    } else {
        local_10 = true;
    }
    bool _e18 = local_10;
    if (_e18) {
        float _e30 = solid_noise(vec3(((p_18.x * 700.0) + o_11), (p_18.y * 260.0), (p_18.z * 1900.0)));
        float _e42 = solid_noise(vec3((p_18.x * 300.0), ((p_18.y * 1100.0) + o_11), (p_18.z * 2600.0)));
        float f_7 = (_e30 + (0.6 * _e42));
        return SolidRaw((mix(a_17.tint, vec3(0.5, 0.35, 0.22), 0.55) * (1.0 + (0.14 * f_7))), 0.98, (0.00025 * f_7));
    }
    float _e71 = solid_noise(vec3(((p_18.x * 40.0) + o_11), (p_18.y * 40.0), 1.5));
    float _e81 = solid_noise(vec3((p_18.x * 40.0), ((p_18.y * 40.0) + o_11), 5.5));
    vec2 d_3 = vec2(_e71, _e81);
    vec4 _e100 = solid_grains(vec3((((p_18.x * 620.0) + (2.2 * d_3.x)) + o_11), ((p_18.y * 980.0) + (2.2 * d_3.y)), 0.5));
    vec4 _e114 = solid_grains(vec3(((p_18.x * 1500.0) + (1.5 * d_3.y)), ((p_18.y * 1900.0) + o_11), 2.5));
    float _e117 = solid_keep(0.0014, a_17.px);
    float _e121 = solid_ss(0.13, 0.0, _e100.x);
    float _e125 = solid_ss(0.12, 0.0, _e114.x);
    float _e128 = solid_keep(0.0007, a_17.px);
    float fine_2 = (_e125 * _e128);
    float _e139 = solid_fbm(vec3(((p_18.x * 13.0) + o_11), (p_18.y * 13.0), 3.5));
    float _e151 = solid_fbm(vec3((p_18.x * 8.0), ((p_18.y * 8.0) + o_11), 8.5));
    float _e152 = solid_ss(0.15, 0.9, _e151);
    float shade_2 = (((1.0 + (0.2 * _e139)) - mix(0.075, ((0.34 * _e121) + (0.1 * fine_2)), _e117)) + ((0.1 * (_e100.y - 0.5)) * _e117));
    c_9 = mix((a_17.tint * shade_2), (vec3(0.42, 0.24, 0.135) * shade_2), ((0.35 * _e152) * (1.0 - (_e121 * _e117))));
    float _e198 = solid_noise(vec3(((p_18.x * 26.0) + o_11), (p_18.y * 7.0), 2.5));
    float _e200 = solid_ss(0.01, 0.0, abs(_e198));
    float _e212 = solid_noise(vec3((p_18.x * 19.0), ((p_18.y * 19.0) + o_11), 6.5));
    float _e213 = solid_ss(0.45, 0.65, _e212);
    float line = (_e200 * _e213);
    vec3 _e215 = c_9;
    c_9 = mix(_e215, vec3(0.46, 0.29, 0.18), ((0.22 * line) * _e117));
    vec3 _e224 = c_9;
    return SolidRaw(_e224, ((0.48 + (0.1 * _e152)) + (0.08 * _e121)), ((((-0.0001 * _e121) * _e117) - (2.2e-5 * fine_2)) + (0.0006 * _e139)));
}

SolidRaw solid_granite(SolidAt a_18, vec3 p_19) {
    vec3 c_10 = vec3(0.0);
    vec3 _e3 = solid_o3_(a_18.seed);
    vec3 q_7 = (p_19 + _e3);
    float _e7 = solid_noise((q_7 * 230.0));
    float _e15 = solid_noise(((q_7 * 230.0) + vec3(31.0, 0.0, 0.0)));
    float _e23 = solid_noise(((q_7 * 230.0) + vec3(0.0, 57.0, 0.0)));
    vec3 bend_1 = vec3(_e7, _e15, _e23);
    vec4 _e30 = solid_grains(((q_7 * 175.0) + (bend_1 * 0.55)));
    vec4 _e36 = solid_grains(((q_7 * 430.0) + (bend_1 * 0.7)));
    float _e39 = solid_keep(0.0055, a_18.px);
    float _e42 = solid_keep(0.0023, a_18.px);
    float _e45 = solid_noise((q_7 * 90.0));
    float _e62 = solid_noise(vec3(((q_7.x * 900.0) + (_e30.z * 30.0)), ((q_7.y + q_7.z) * 160.0), (_e30.w * 9.0)));
    float _e65 = solid_keep(0.0014, a_18.px);
    float cleave = (_e62 * _e65);
    vec3 cream = vec3(0.6, 0.53, 0.46);
    vec3 grey = vec3(0.235, 0.225, 0.215);
    vec3 feld = (mix(a_18.tint, cream, ((0.65 * _e30.z) + (0.12 * _e45))) * (((0.88 + (0.14 * _e45)) + ((0.16 * (_e36.z - 0.5)) * _e42)) + (0.07 * cleave)));
    float _e110 = solid_ss(0.68, 0.76, _e30.y);
    float _e114 = solid_ss(0.0, 0.05, _e30.x);
    c_10 = mix(feld, (grey * ((0.8 + (0.4 * _e30.w)) + (0.12 * cleave))), (_e110 * _e114));
    float _e120 = solid_noise((q_7 * 62.0));
    float _e124 = solid_ss(0.22, 0.0, _e30.x);
    float chain = (_e120 + (0.35 * _e124));
    float _e134 = solid_ss(0.8, 0.86, (_e36.y + (0.4 * chain)));
    float _e138 = solid_ss(0.0, 0.1, _e36.x);
    float mica = (_e134 * _e138);
    vec3 _e140 = c_10;
    c_10 = mix(_e140, (vec3(0.026, 0.025, 0.026) * (0.6 + (1.2 * _e36.w))), (mica * 0.94));
    vec3 far = mix(mix(mix(a_18.tint, cream, 0.325), grey, 0.25), vec3(0.031, 0.03, 0.031), 0.2);
    vec3 _e167 = c_10;
    c_10 = mix((far * 0.92), _e167, _e39);
    if ((a_18.face == SOLID_FINISHED)) {
        vec3 _e172 = c_10;
        return SolidRaw(_e172, mix(0.07, 0.2, mica), ((-3e-6 * mica) * _e42));
    }
    if ((a_18.face == SOLID_SAWN)) {
        vec3 _e183 = c_10;
        float _e198 = solid_noise(vec3((q_7.x * 700.0), 3.5, 0.5));
        return SolidRaw(mix((_e183 * 0.9), vec3(0.36, 0.34, 0.32), 0.22), 0.62, (2e-5 * _e198));
    }
    float _e209 = solid_ss(0.0, 0.25, _e30.x);
    float _e219 = solid_ss(0.0, 0.25, _e36.x);
    float step_ = ((((_e30.y - 0.5) * _e209) * 0.0024) + (((_e36.z - 0.5) * _e219) * 0.0009));
    vec3 _e224 = c_10;
    float _e233 = solid_fbm((q_7 * 32.0));
    return SolidRaw(mix(_e224, vec3(0.42, 0.39, 0.36), 0.24), 0.85, (step_ + (0.0018 * _e233)));
}

SolidRaw solid_quartz(SolidAt a_19, vec3 p_20) {
    vec3 c_11 = vec3(0.0);
    vec3 _e3 = solid_o3_(a_19.seed);
    vec3 q_8 = (p_20 + _e3);
    vec4 _e7 = solid_grains((q_8 * 640.0));
    float _e10 = solid_keep(0.0016, a_19.px);
    float _e14 = solid_ss(0.02, 0.3, _e7.x);
    float _e18 = solid_fbm((q_8 * 14.0));
    c_11 = (a_19.tint * ((1.0 + (0.035 * _e18)) + ((0.1 * (_e7.y - 0.5)) * _e10)));
    vec3 _e32 = c_11;
    float _e39 = solid_ss(0.955, 0.965, _e7.z);
    c_11 = mix(_e32, (a_19.tint * 0.42), (((_e39 * _e14) * _e10) * 0.75));
    vec3 _e45 = c_11;
    float _e52 = solid_ss(0.9, 0.92, _e7.w);
    c_11 = mix(_e45, (a_19.tint * 0.7), (((_e52 * _e14) * _e10) * 0.6));
    float _e62 = solid_noise((q_8 * 3.1));
    float _e65 = solid_noise((q_8 * 17.0));
    float _e70 = solid_ss(0.03, 0.0, abs((_e62 + (0.3 * _e65))));
    vec3 _e71 = c_11;
    c_11 = mix((_e71 * mix(0.975, 1.0, _e10)), (a_19.tint * 0.62), (0.22 * _e70));
    if ((a_19.face == SOLID_FINISHED)) {
        vec3 _e85 = c_11;
        return SolidRaw(_e85, 0.1, 0.0);
    }
    if ((a_19.face == SOLID_SAWN)) {
        vec3 _e92 = c_11;
        float _e101 = solid_noise(vec3((q_8.x * 700.0), 3.5, 0.5));
        return SolidRaw((_e92 * 0.96), 0.6, (2e-5 * _e101));
    }
    vec3 _e106 = c_11;
    float _e109 = solid_fbm((q_8 * 40.0));
    return SolidRaw(_e106, 0.72, ((0.0016 * _e109) + (((0.0005 * (_e7.y - 0.5)) * _e14) * _e10)));
}

SolidRaw solid_porcelain(SolidAt a_20, vec3 p_21) {
    float _e4 = solid_own(a_20.seed, 1);
    vec3 q_9 = (p_21 + vec3((_e4 * 50.0), 0.0, 0.0));
    if ((a_20.face == SOLID_FINISHED)) {
        float _e16 = solid_fbm((q_9 * 11.0));
        return SolidRaw((a_20.tint * (1.0 + (0.008 * _e16))), (0.055 + (0.01 * abs(_e16))), (5e-5 * _e16));
    }
    vec3 e_2 = (a_20.half_ - abs(p_21));
    float _e41 = solid_ss(0.001, 0.0008, min(e_2.z, min(e_2.y, e_2.x)));
    float _e44 = solid_noise((q_9 * 46.0));
    float _e47 = solid_fbm((q_9 * 900.0));
    float _e50 = solid_keep(0.0011, a_20.px);
    float sugar = (_e47 * _e50);
    float h_12 = ((a_20.face == SOLID_BROKEN) ? ((0.0022 * _e44) + (0.00014 * sin((_e44 * 34.0)))) : 0.0);
    return SolidRaw((mix(vec3(0.7, 0.68, 0.635), a_20.tint, _e41) * (1.0 + (0.04 * sugar))), mix(0.52, 0.06, _e41), ((h_12 + (3e-5 * sugar)) * (1.0 - (0.7 * _e41))));
}

float solid_rust(SolidAt a_21, vec3 p_22) {
    float _e4 = solid_own(a_21.seed, 1);
    float _e7 = solid_own(a_21.seed, 2);
    vec3 q_10 = (p_22 + (vec3(_e4, _e7, 0.0) * 50.0));
    float _e15 = solid_edge_near(a_21, p_22);
    float _e16 = solid_ss(0.01, 0.0, _e15);
    float _e21 = solid_fbm((q_10 * 15.0));
    float _e24 = solid_noise((q_10 * 160.0));
    float _e33 = solid_own(a_21.seed, 3);
    float _e39 = solid_ss(0.34, 0.72, (((_e21 + (0.35 * _e24)) + (0.3 * _e16)) + (0.5 * (_e33 - 0.5))));
    return _e39;
}

SolidRaw solid_metal(SolidAt a_22, vec3 p_23) {
    float _e4 = solid_own(a_22.seed, 1);
    float o_12 = (_e4 * 50.0);
    float _e18 = solid_fbm(vec3(((p_23.x * 7.0) + o_12), (p_23.y * 7.0), (p_23.z * 7.0)));
    if ((a_22.face != SOLID_FINISHED)) {
        vec3 c_20 = ((a_22.matter == SOLID_ALUMINIUM) ? vec3(0.86, 0.87, 0.88) : vec3(0.53, 0.52, 0.5));
        if ((a_22.face == SOLID_SAWN)) {
            float d_4 = ((p_23.x + p_23.y) + p_23.z);
            float _e46 = solid_noise(vec3((d_4 * 900.0), 1.5, o_12));
            float _e51 = solid_noise(vec3((d_4 * 2300.0), 4.5, o_12));
            float s_4 = (_e46 + (0.5 * _e51));
            float _e64 = solid_keep(0.0011, a_22.px);
            return SolidRaw((c_20 * (0.96 + (0.04 * s_4))), 0.34, ((1.6e-5 * s_4) * _e64));
        }
        vec4 _e74 = solid_grains(((p_23 + vec3(o_12, 0.0, 0.0)) * 900.0));
        float _e84 = solid_ss(0.0, 0.5, _e74.x);
        float _e95 = solid_keep(0.0011, a_22.px);
        return SolidRaw((c_20 * (0.55 + (0.3 * _e74.y))), 0.68, ((((0.00035 * _e84) + (0.0003 * (_e74.z - 0.5))) * _e95) + (0.0012 * _e18)));
    }
    switch(a_22.matter) {
        case 19u: {
            float _e105 = solid_keep(0.0006, a_22.px);
            float _e117 = solid_noise(vec3(((p_23.x * 7.0) + o_12), (p_23.y * 3600.0), (p_23.z * 3600.0)));
            float _e129 = solid_noise(vec3((p_23.x * 23.0), ((p_23.y * 7300.0) + o_12), (p_23.z * 7300.0)));
            float _e134 = solid_keep(0.0004, a_22.px);
            float s_5 = (_e117 + ((0.8 * _e129) * _e134));
            float _e148 = solid_noise(vec3((p_23.x * 2.5), ((p_23.y * 420.0) + o_12), (p_23.z * 420.0)));
            return SolidRaw((vec3(0.555, 0.545, 0.525) * ((1.0 + ((0.045 * s_5) * _e105)) + (0.025 * _e148))), (0.29 + (0.03 * _e18)), ((5e-6 * s_5) * _e105));
        }
        case 20u: {
            float _e176 = solid_ss(0.1, 0.9, _e18);
            return SolidRaw(vec3(0.55, 0.556, 0.554), (0.045 + (0.02 * _e176)), 0.0);
        }
        case 21u: {
            float _e194 = solid_noise(vec3(((p_23.x * 0.8) + o_12), (p_23.y * 900.0), (p_23.z * 900.0)));
            float _e215 = solid_keep(0.0014, a_22.px);
            return SolidRaw((vec3(0.84, 0.85, 0.86) * ((1.0 + (0.02 * _e194)) + (0.02 * _e18))), (0.36 + (0.04 * _e18)), ((6e-6 * _e194) * _e215));
        }
        default: {
            float _e218 = solid_rust(a_22, p_23);
            float _e225 = solid_fbm(((p_23 * 620.0) + vec3(o_12, 0.0, 0.0)));
            float _e228 = solid_keep(0.0016, a_22.px);
            float grit = (_e225 * _e228);
            float _e236 = solid_noise(((p_23 * 75.0) + vec3(0.0, o_12, 0.0)));
            vec3 scale = (vec3(0.15, 0.155, 0.17) * ((1.0 + (0.22 * _e18)) + (0.1 * _e236)));
            float _e259 = solid_ss(-0.4, 0.5, _e236);
            vec3 red = (mix(vec3(0.205, 0.075, 0.028), vec3(0.095, 0.036, 0.02), _e259) * (1.0 + (0.3 * grit)));
            return SolidRaw(mix(scale, red, _e218), mix((0.46 + (0.06 * _e18)), 0.95, _e218), ((_e218 * (8e-5 + (9e-5 * grit))) + (2e-5 * _e236)));
        }
    }
}

SolidRaw solid_felt(SolidAt a_23, vec3 p_24) {
    float _e4 = solid_own(a_23.seed, 1);
    float o_13 = (_e4 * 50.0);
    float _e18 = solid_noise(vec3(((p_24.x * 500.0) + o_13), (p_24.y * 1500.0), (p_24.z * 2200.0)));
    float _e30 = solid_noise(vec3((p_24.x * 1700.0), ((p_24.y * 420.0) + o_13), (p_24.z * 2200.0)));
    float f_8 = (_e18 + (0.7 * _e30));
    float _e36 = solid_keep(0.0011, a_23.px);
    float _e46 = solid_noise(vec3(((p_24.x * 5.0) + o_13), (p_24.y * 70.0), 2.5));
    float _e58 = solid_fbm(vec3((p_24.x * 6.0), ((p_24.y * 6.0) + o_13), 5.5));
    float _e59 = solid_ss(0.0, 0.9, _e58);
    vec3 c_21 = mix((vec3(0.021, 0.02, 0.019) * (1.0 + ((0.32 * f_8) * _e36))), vec3(0.1, 0.092, 0.08), (0.16 * _e59));
    return SolidRaw(c_21, 0.88, ((((3.5e-5 * f_8) * _e36) + (0.0003 * _e46)) + (((a_23.face == SOLID_BROKEN) ? 0.0006 : 0.0) * f_8)));
}

SolidRaw solid_housewrap(SolidAt a_24, vec3 p_25) {
    float _e4 = solid_own(a_24.seed, 1);
    float o_14 = (_e4 * 50.0);
    float _e17 = solid_noise(vec3(((p_25.x * 90.0) + o_14), (p_25.y * 90.0), 1.5));
    float _e27 = solid_noise(vec3((p_25.x * 90.0), ((p_25.y * 90.0) + o_14), 4.5));
    vec2 w_11 = (p_25.xy + (0.004 * vec2(_e17, _e27)));
    float _e41 = solid_noise(vec3(((w_11.x * 190.0) + o_14), (w_11.y * 190.0), 2.5));
    float t1_1 = (1.0 - min(abs((_e41 * 5.0)), 1.0));
    float _e58 = solid_noise(vec3((w_11.x * 520.0), ((w_11.y * 520.0) + o_14), 6.5));
    float t2_1 = (1.0 - min(abs((_e58 * 5.0)), 1.0));
    float _e70 = solid_keep(0.003, a_24.px);
    float _e76 = solid_keep(0.0012, a_24.px);
    float web = (((0.6 * t1_1) * _e70) + ((0.5 * t2_1) * _e76));
    float _e88 = solid_fbm(vec3(((p_25.x * 45.0) + o_14), (p_25.y * 45.0), 7.5));
    vec2 skew = vec2((p_25.x + (0.3 * p_25.y)), (p_25.y - (0.2 * p_25.x)));
    float _e109 = solid_noise(vec3(((skew.x * 2.0) + o_14), (skew.y * 17.0), 3.5));
    float f1_ = (1.0 - min(abs((_e109 * 5.0)), 1.0));
    float _e126 = solid_noise(vec3((skew.x * 13.0), ((skew.y * 1.7) + o_14), 5.5));
    float f2_ = (1.0 - min(abs((_e126 * 5.0)), 1.0));
    float fold = max(f1_, f2_);
    return SolidRaw((a_24.tint * ((0.95 + (0.05 * web)) + (0.025 * _e88))), 0.42, (((1.2e-5 * web) + ((0.0008 * fold) * fold)) + (((a_24.face == SOLID_BROKEN) ? 0.0006 : 0.0) * t1_1)));
}

SolidRaw solid_stone(SolidAt a_25, vec3 p_26) {
    vec3 c_12 = vec3(0.0);
    uint s_6 = a_25.seed;
    vec3 _e3 = solid_o3_(s_6);
    vec3 q_11 = (p_26 + _e3);
    float _e7 = solid_own(s_6, 5);
    float _e21 = solid_own(s_6, 4);
    vec3 base_1 = ((a_25.tint * mix(0.72, 1.28, _e7)) * mix(vec3(1.18, 1.0, 0.78), vec3(0.9, 1.0, 1.12), _e21));
    float _e27 = solid_noise((q_11 * 14.0));
    float _e32 = solid_own(s_6, 6);
    float lift = ((q_11.y + (0.006 * _e27)) + ((0.1 * (_e32 - 0.5)) * q_11.x));
    float _e49 = solid_noise(vec3((q_11.x * 4.0), (lift * 95.0), (q_11.z * 4.0)));
    float _e59 = solid_noise(vec3((q_11.x * 9.0), (lift * 260.0), (q_11.z * 9.0)));
    float bed = (_e49 + (0.5 * _e59));
    float _e65 = solid_fbm((q_11 * 21.0));
    vec4 _e68 = solid_grains((q_11 * 1050.0));
    float _e71 = solid_keep(0.001, a_25.px);
    c_12 = (base_1 * (((1.0 + (0.17 * bed)) + (0.2 * _e65)) + ((0.34 * (_e68.y - 0.5)) * _e71)));
    vec3 _e88 = c_12;
    float _e98 = solid_ss(0.25, 0.95, (_e65 + (0.5 * bed)));
    c_12 = mix(_e88, vec3(0.3, 0.155, 0.062), (0.34 * _e98));
    if ((a_25.face == SOLID_SAWN)) {
        vec3 _e105 = c_12;
        float _e114 = solid_noise(vec3((q_11.x * 600.0), 2.5, 0.5));
        return SolidRaw((_e105 * 1.05), 0.8, (3e-5 * _e114));
    }
    vec4 _e133 = solid_grains((vec3((q_11.x * 38.0), (lift * 80.0), (q_11.z * 38.0)) + (vec3(_e65, bed, 0.0) * 0.35)));
    float _e147 = solid_ss(0.0, 0.22, _e133.x);
    float _e159 = solid_fbm((q_11 * 260.0));
    float _e164 = solid_keep(0.003, a_25.px);
    float h_13 = (((((0.0042 * _e65) + (0.0011 * bed)) + ((0.0042 * (_e133.y - 0.5)) * _e147)) + ((0.00016 * (_e68.x - 0.3)) * _e71)) + ((0.00025 * _e159) * _e164));
    if ((a_25.face == SOLID_FINISHED)) {
        vec3 _e170 = c_12;
        float _e173 = solid_ss(0.0, -0.0045, h_13);
        c_12 = (_e170 * (1.0 - (0.22 * _e173)));
    }
    vec3 _e179 = c_12;
    return SolidRaw(_e179, 0.93, h_13);
}

SolidRaw solid_brushed(SolidAt a_26, vec3 p_27) {
    float h_9 = 0.0;
    vec3 c_13 = vec3(0.0);
    float r_2 = 0.0;
    float gone = 0.0;
    uint s_7 = a_26.seed;
    float _e4 = solid_own(s_7, 31);
    float _e6 = solid_own(s_7, 32);
    float _e8 = solid_own(s_7, 33);
    vec3 q_12 = (p_27 + (vec3(_e4, _e6, _e8) * 40.0));
    SolidWood _e13 = solid_pine();
    SolidRaw _e17 = solid_wood(_e13, s_7, a_26.half_.z, a_26.px, p_27);
    float _e29 = solid_noise(vec3((q_12.x * 6.0), 1.5, (q_12.z * 3.0)));
    float across_1 = ((q_12.y + q_12.z) + (0.0025 * _e29));
    float _e41 = solid_noise(vec3((q_12.x * 2.3), 5.5, 0.5));
    float lane = ((across_1 / 0.043) + (0.25 * _e41));
    float id_1 = floor(lane);
    float side_1 = abs(((lane - id_1) - 0.5));
    float _e62 = solid_noise(vec3(((q_12.x * 3.4) + (id_1 * 7.3)), (id_1 * 1.7), 2.5));
    float _e63 = solid_ss(-0.5, 0.5, _e62);
    float _e74 = solid_noise(vec3(((q_12.x * 6.0) + (id_1 * 3.1)), (across_1 * 780.0), 0.5));
    float _e77 = solid_keep(0.0013, a_26.px);
    float _e89 = solid_noise(vec3(((q_12.x * 2.5) + (id_1 * 5.7)), (across_1 * 330.0), 4.5));
    float _e94 = solid_keep(0.003, a_26.px);
    float bristle = ((_e74 * _e77) + ((0.7 * _e89) * _e94));
    float _e99 = solid_ss(0.44, 0.5, side_1);
    float _e102 = solid_keep(0.004, a_26.px);
    float lap = (_e99 * _e102);
    h_9 = ((((4.5e-5 * bristle) * (0.45 + (0.75 * _e63))) + (2.2e-5 * lap)) + (0.4 * _e17.h));
    float _e121 = solid_fbm((q_12 * 3.0));
    float cloud = (0.5 * _e121);
    c_13 = (a_26.tint * ((1.0 + (0.03 * cloud)) + (0.018 * bristle)));
    r_2 = ((0.36 + (0.05 * cloud)) + (0.04 * (1.0 - _e63)));
    if ((a_26.wear > 0.0)) {
        float _e147 = solid_edge_near(a_26, p_27);
        float _e150 = solid_fbm((q_12 * 70.0));
        float _e154 = solid_ss(0.035, 0.0, _e147);
        float film = ((a_26.wear * _e154) * (0.55 + (0.45 * cloud)));
        vec3 _e161 = c_13;
        c_13 = (_e161 * mix(vec3(1.0), vec3(0.8, 0.735, 0.63), film));
        float _e173 = solid_ss(-0.35, 1.0, _e150);
        float _e180 = solid_noise((q_12 * 9.0));
        float _e181 = solid_ss(-0.45, 0.6, _e180);
        gone = (_e147 - (a_26.wear * (0.0016 + ((0.012 * _e173) * _e181))));
        float _e190 = solid_noise((q_12 * 160.0));
        float _e198 = solid_noise(((q_12 * 160.0) + vec3(31.0, 0.0, 0.0)));
        vec3 bend_2 = vec3(_e190, _e198, 0.0);
        vec4 _e206 = solid_grains(((q_12 * 62.0) + (bend_2 * 0.35)));
        float _e213 = solid_ss(0.004, 0.03, _e147);
        float kept = ((_e206.y > (1.0 - ((0.2 * a_26.wear) * mix(1.0, 0.18, _e213)))) ? 0.0 : 1.0);
        float _e224 = gone;
        gone = min(_e224, ((((0.55 - (0.4 * _e206.z)) - _e206.x) * 0.016) + kept));
        float _e238 = gone;
        float _e239 = solid_ss(0.0009, 0.0005, _e238);
        float _e242 = gone;
        float _e243 = solid_ss(0.0002, -0.0002, _e242);
        vec3 _e244 = c_13;
        c_13 = mix(_e244, (vec3(0.6, 0.585, 0.54) * (1.0 + (0.08 * _e150))), _e239);
        vec3 _e255 = c_13;
        c_13 = mix(_e255, (_e17.c * vec3(0.66, 0.57, 0.46)), _e243);
        float _e263 = h_9;
        h_9 = (_e263 + (((-7e-5 * _e239) - (0.0001 * _e243)) + ((0.6 * _e17.h) * _e243)));
        float _e275 = r_2;
        r_2 = mix(mix((_e275 + (0.1 * a_26.wear)), 0.7, _e239), 0.66, _e243);
    }
    vec3 _e284 = c_13;
    float _e285 = r_2;
    float _e286 = h_9;
    return SolidRaw(_e284, _e285, _e286);
}

SolidRaw solid_scuffed(SolidAt a_27, vec3 p_28, SolidRaw w0_1) {
    SolidRaw w_7 = SolidRaw(vec3(0.0), 0.0, 0.0);
    w_7 = w0_1;
    if ((a_27.wear > 0.0)) {
        float _e9 = solid_own(a_27.seed, 34);
        vec3 q_13 = (p_28 + vec3((_e9 * 40.0), 0.0, 0.0));
        float _e29 = solid_fbm(vec3((q_13.x * 3.0), (q_13.y * 8.0), (q_13.z * 8.0)));
        float _e30 = solid_ss(-0.35, 0.55, _e29);
        float rub = (a_27.wear * _e30);
        vec3 _e34 = w_7.c;
        w_7.c = mix(_e34, vec3(0.4, 0.31, 0.215), (0.16 * rub));
        vec3 _e43 = w_7.c;
        float _e49 = solid_edge_near(a_27, p_28);
        float _e50 = solid_ss(0.0025, 0.0, _e49);
        w_7.c = (_e43 * (1.0 - ((0.35 * a_27.wear) * _e50)));
        float _e57 = w_7.r;
        w_7.r = mix(_e57, 0.64, rub);
    }
    SolidRaw _e60 = w_7;
    return _e60;
}

SolidRaw solid_floorboard(SolidAt a_28, vec3 p_29) {
    SolidWood kind = SolidWood(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    vec3 c_14 = vec3(0.0);
    float r_3 = 0.0;
    float h_10 = 0.0;
    uint s_8 = a_28.seed;
    SolidWood _e3 = solid_pine();
    kind = _e3;
    float _e7 = solid_own(s_8, 60);
    kind.ring = mix(0.0015, 0.0042, _e7);
    float _e13 = solid_own(s_8, 61);
    float _e15 = solid_own(s_8, 61);
    kind.knots = mix(0.3, 2.6, (_e13 * _e15));
    SolidWood _e20 = kind;
    SolidRaw _e24 = solid_wood(_e20, s_8, a_28.half_.z, a_28.px, p_29);
    if ((a_28.face != SOLID_FINISHED)) {
        SolidRaw _e28 = solid_worked(a_28, p_29, _e24);
        return _e28;
    }
    float _e30 = solid_own(s_8, 62);
    float _e32 = solid_own(s_8, 63);
    vec3 q_14 = (p_29 + (vec3(_e30, _e32, 0.0) * 40.0));
    float _e40 = solid_own(s_8, 65);
    float _e54 = solid_own(s_8, 64);
    vec3 aged = ((a_28.tint * mix(0.7, 1.3, _e40)) * mix(vec3(1.1, 1.0, 0.84), vec3(0.93, 1.0, 1.12), _e54));
    c_14 = (pow(max(_e24.c, vec3(0.0)), vec3(1.12)) * aged);
    vec3 _e66 = c_14;
    vec3 _e71 = c_14;
    float _e79 = solid_own(s_8, 66);
    float _e83 = solid_own(s_8, 66);
    c_14 = mix(_e66, (vec3(1.12, 1.0, 0.82) * dot(_e71, vec3(0.3, 0.6, 0.1))), ((0.42 * _e79) * _e83));
    float _e96 = solid_fbm(vec3((q_14.x * 5.0), (q_14.y * 17.0), 1.5));
    float _e105 = solid_noise(vec3((q_14.x * 60.0), (q_14.y * 300.0), 1.5));
    float _e110 = solid_own(s_8, 67);
    float _e116 = solid_ss(0.58, 0.86, ((_e96 + (0.12 * _e105)) + (0.5 * (_e110 - 0.62))));
    vec3 _e117 = c_14;
    c_14 = mix(_e117, vec3(0.055, 0.043, 0.032), (0.6 * _e116));
    float _e133 = solid_fbm(vec3((q_14.x * 2.4), (q_14.y * 9.0), 4.5));
    float _e142 = solid_ss(-0.25, 0.75, ((_e133 + (1.1 * a_28.wear)) - 0.25));
    vec3 _e143 = c_14;
    vec3 _e144 = c_14;
    c_14 = mix(_e143, (mix(_e144, vec3(0.36, 0.27, 0.185), 0.35) * 1.04), _e142);
    r_3 = mix(0.36, 0.68, _e142);
    float _e167 = solid_noise(vec3((q_14.x * 30.0), (q_14.y * 160.0), 0.5));
    float _e172 = solid_keep(0.006, a_28.px);
    h_10 = (_e24.h + ((3e-5 * _e167) * _e172));
    float _e190 = solid_noise(vec3(((q_14.x * 5.0) + (q_14.y * 40.0)), (q_14.y * 330.0), 2.5));
    float _e192 = solid_ss(0.03, 0.0, abs(_e190));
    float _e203 = solid_noise(vec3((q_14.x * 9.0), (q_14.y * 30.0), 6.5));
    float _e204 = solid_ss(0.1, 0.45, _e203);
    float s1_ = (_e192 * _e204);
    float _e224 = solid_noise(vec3(((q_14.x + (1.7 * q_14.y)) * 260.0), ((q_14.y - (0.6 * q_14.x)) * 6.0), 8.5));
    float _e226 = solid_ss(0.03, 0.0, abs(_e224));
    float _e237 = solid_noise(vec3((q_14.x * 11.0), (q_14.y * 11.0), 3.5));
    float _e238 = solid_ss(0.28, 0.55, _e237);
    float s2_ = (_e226 * _e238);
    float _e243 = solid_keep(0.0008, a_28.px);
    float scratch = (max(s1_, s2_) * _e243);
    vec3 _e245 = c_14;
    vec3 _e246 = c_14;
    c_14 = mix(_e245, ((_e246 * 1.35) + vec3(0.05, 0.04, 0.028)), ((0.7 * scratch) * (1.0 - _e116)));
    float _e260 = h_10;
    h_10 = (_e260 - (4e-5 * scratch));
    float _e274 = solid_noise(vec3((q_14.x * 55.0), (q_14.y * 75.0), 7.5));
    float _e275 = solid_ss(0.62, 0.95, _e274);
    float _e276 = h_10;
    h_10 = (_e276 - (0.00045 * _e275));
    vec3 _e280 = c_14;
    c_14 = (_e280 * (1.0 - (0.12 * _e275)));
    float _e296 = solid_noise(vec3((q_14.x * 1.9), (q_14.y * 62.0), 5.5));
    float _e298 = solid_ss(0.02, 0.004, abs(_e296));
    float _e309 = solid_noise(vec3((q_14.x * 3.1), (q_14.y * 14.0), 9.5));
    float _e310 = solid_ss(0.35, 0.6, _e309);
    float _e314 = solid_keep(0.0016, a_28.px);
    float split = ((_e298 * _e310) * _e314);
    vec3 _e316 = c_14;
    c_14 = mix(_e316, vec3(0.02, 0.015, 0.011), (0.85 * split));
    float _e324 = h_10;
    h_10 = (_e324 - (0.0006 * split));
    float u_4 = ((p_29.x + a_28.half_.x) - 0.02);
    float joist = floor(((u_4 / 0.4064) + 0.5));
    uint _e347 = solid_hash(int(joist), ((p_29.y < 0.0) ? -1 : 1), int(s_8));
    vec3 _e348 = solid_three(_e347);
    float dx_1 = ((u_4 - (joist * 0.4064)) - ((_e348.x - 0.5) * 0.01));
    float dy = ((abs(p_29.y) - max((a_28.half_.y - 0.02), 0.0)) - ((_e348.y - 0.5) * 0.008));
    float bleed = exp((-((((dx_1 * dx_1) * 0.05) + (dy * dy))) / 1.764e-5));
    float _e389 = solid_ss(0.0026, 0.0021, max(abs(dx_1), (abs(dy) * 1.6)));
    vec3 _e390 = c_14;
    c_14 = (_e390 * (1.0 - (0.62 * bleed)));
    vec3 _e396 = c_14;
    c_14 = mix(_e396, vec3(0.06, 0.045, 0.036), _e389);
    float _e402 = h_10;
    h_10 = (_e402 - (0.0005 * _e389));
    float _e406 = r_3;
    r_3 = mix(_e406, 0.6, _e389);
    float _e409 = solid_edge_near(a_28, p_29);
    float _e418 = solid_noise(vec3((q_14.x * 35.0), (q_14.y * 35.0), 2.5));
    float e_3 = (_e409 + (0.0012 * _e418));
    float _e424 = solid_ss(0.005, 0.0, e_3);
    float _e425 = h_10;
    h_10 = (_e425 - ((0.0011 * _e424) * _e424));
    float cup = (p_29.y / max(a_28.half_.y, 0.0001));
    float _e436 = h_10;
    float _e438 = solid_own(s_8, 68);
    h_10 = (_e436 + (((0.0005 * (_e438 - 0.25)) * cup) * cup));
    vec3 _e446 = c_14;
    float _e453 = solid_ss(0.0026, 0.0, e_3);
    c_14 = mix(_e446, vec3(0.028, 0.021, 0.015), (0.8 * _e453));
    float _e457 = r_3;
    float _e460 = solid_ss(0.003, 0.0, e_3);
    r_3 = mix(_e457, 0.85, _e460);
    vec3 _e463 = c_14;
    float _e464 = r_3;
    float _e465 = h_10;
    return SolidRaw(_e463, _e464, _e465);
}

bool solid_is_metal(uint m) {
    bool local_11 = false;
    if ((m >= SOLID_BRUSHED_STEEL)) {
        local_11 = (m <= SOLID_MILL_STEEL);
    } else {
        local_11 = false;
    }
    bool _e8 = local_11;
    return _e8;
}

SolidRaw solid_plain(SolidAt a_29, vec3 p_30) {
    SolidWood kind_1 = SolidWood(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    bool local_12 = false;
    bool bare = (a_29.face != SOLID_FINISHED);
    switch(a_29.matter) {
        case 0u:
        case 1u:
        case 2u:
        case 3u: {
            SolidWood _e6 = solid_pine();
            kind_1 = _e6;
            if ((a_29.matter == SOLID_OAK)) {
                SolidWood _e11 = solid_oak();
                kind_1 = _e11;
            }
            if ((a_29.matter == SOLID_MAPLE)) {
                SolidWood _e15 = solid_maple();
                kind_1 = _e15;
            }
            SolidWood _e16 = kind_1;
            SolidRaw _e21 = solid_wood(_e16, a_29.seed, a_29.half_.z, a_29.px, p_30);
            if (!(bare)) {
                local_12 = (a_29.matter == SOLID_PINE);
            } else {
                local_12 = true;
            }
            bool _e29 = local_12;
            if (_e29) {
                SolidRaw _e30 = solid_worked(a_29, p_30, _e21);
                return _e30;
            }
            if ((a_29.matter == SOLID_OAK)) {
                SolidRaw _e36 = solid_varnish(_e21, 0.34, 0.55);
                SolidRaw _e37 = solid_scuffed(a_29, p_30, _e36);
                return _e37;
            }
            if ((a_29.matter == SOLID_MAPLE)) {
                SolidRaw _e43 = solid_varnish(_e21, 0.3, 0.8);
                SolidRaw _e44 = solid_scuffed(a_29, p_30, _e43);
                return _e44;
            }
            SolidRaw _e45 = solid_brushed(a_29, p_30);
            return _e45;
        }
        case 4u: {
            SolidRaw _e46 = solid_siding(a_29, p_30);
            return _e46;
        }
        case 5u: {
            SolidRaw _e47 = solid_osb(a_29, p_30);
            return _e47;
        }
        case 6u: {
            SolidRaw _e48 = solid_drywall(a_29, p_30);
            return _e48;
        }
        case 7u: {
            SolidRaw _e49 = solid_brick(a_29, p_30);
            return _e49;
        }
        case 8u: {
            SolidRaw _e50 = solid_mortar(a_29, p_30);
            return _e50;
        }
        case 9u: {
            SolidRaw _e51 = solid_concrete(a_29, p_30);
            return _e51;
        }
        case 10u: {
            SolidRaw _e52 = solid_shingle(a_29, p_30);
            return _e52;
        }
        case 11u: {
            SolidRaw _e53 = solid_tile(a_29, p_30);
            return _e53;
        }
        case 12u: {
            SolidRaw _e54 = solid_batt(a_29, p_30);
            return _e54;
        }
        case 13u: {
            SolidRaw _e55 = solid_carpet(a_29, p_30);
            return _e55;
        }
        case 14u: {
            SolidRaw _e56 = solid_linen(a_29, p_30);
            return _e56;
        }
        case 15u: {
            SolidRaw _e57 = solid_leather(a_29, p_30);
            return _e57;
        }
        case 16u: {
            SolidRaw _e58 = solid_granite(a_29, p_30);
            return _e58;
        }
        case 17u: {
            SolidRaw _e59 = solid_quartz(a_29, p_30);
            return _e59;
        }
        case 18u: {
            SolidRaw _e60 = solid_porcelain(a_29, p_30);
            return _e60;
        }
        case 19u:
        case 20u:
        case 21u:
        case 22u: {
            SolidRaw _e61 = solid_metal(a_29, p_30);
            return _e61;
        }
        case 23u: {
            SolidRaw _e62 = solid_felt(a_29, p_30);
            return _e62;
        }
        case 24u: {
            SolidRaw _e63 = solid_housewrap(a_29, p_30);
            return _e63;
        }
        case 25u: {
            SolidRaw _e64 = solid_stone(a_29, p_30);
            return _e64;
        }
        default: {
            SolidRaw _e65 = solid_floorboard(a_29, p_30);
            return _e65;
        }
    }
}

SolidRaw solid_weather(SolidAt a_30, vec3 p_31, SolidRaw w0_2) {
    SolidRaw w_8 = SolidRaw(vec3(0.0), 0.0, 0.0);
    bool local_13 = false;
    bool local_14 = false;
    bool local_15 = false;
    bool local_16 = false;
    bool local_17 = false;
    bool local_18 = false;
    bool local_19 = false;
    bool local_20 = false;
    bool local_21 = false;
    bool local_22 = false;
    float craze = 0.0;
    vec3 under_1 = vec3(0.0);
    bool local_23 = false;
    bool local_24 = false;
    bool local_25 = false;
    bool local_26 = false;
    float drinks = 0.8;
    bool local_27 = false;
    bool local_28 = false;
    bool local_29 = false;
    bool local_30 = false;
    bool local_31 = false;
    bool local_32 = false;
    bool local_33 = false;
    bool local_34 = false;
    w_8 = w0_2;
    uint m_1 = a_30.matter;
    if ((a_30.burn > 0.0)) {
        float _e10 = solid_own(a_30.seed, 51);
        vec3 at_1 = (p_31 + vec3((_e10 * 30.0), 0.0, 0.0));
        float _e22 = solid_fbm((at_1 * 11.0));
        float b_3 = clamp(((a_30.burn * 1.25) + ((0.28 * _e22) * min((a_30.burn * 6.0), 1.0))), 0.0, 1.0);
        if (!((m_1 <= SOLID_PAINTED_WOOD))) {
            local_13 = (m_1 == SOLID_OSB);
        } else {
            local_13 = true;
        }
        bool _e43 = local_13;
        if (!(_e43)) {
            local_14 = (m_1 == SOLID_FLOORBOARD);
        } else {
            local_14 = true;
        }
        bool _e50 = local_14;
        if (_e50) {
            vec3 _e53 = w_8.c;
            vec3 _e55 = w_8.c;
            float _e60 = solid_ss(0.05, 0.3, b_3);
            w_8.c = mix(_e53, (_e55 * 0.55), _e60);
            vec3 _e64 = w_8.c;
            float _e71 = solid_ss(0.15, 0.45, b_3);
            w_8.c = mix(_e64, vec3(0.075, 0.034, 0.016), (_e71 * 0.85));
            vec3 q_15 = (at_1 * vec3(62.0, 120.0, 120.0));
            float _e82 = solid_noise((q_15 * 0.9));
            float _e90 = solid_noise(((q_15 * 0.9) + vec3(9.0, 0.0, 0.0)));
            vec4 _e96 = solid_grains((q_15 + (vec3(_e82, _e90, 0.0) * 0.3)));
            float _e100 = solid_ss(0.13, 0.0, _e96.x);
            float _e103 = solid_ss(0.45, 0.75, b_3);
            vec3 _e106 = w_8.c;
            w_8.c = mix(_e106, mix((vec3(0.017, 0.016, 0.017) * (0.8 + (0.6 * _e96.y))), vec3(0.004), _e100), _e103);
            vec3 _e123 = w_8.c;
            float _e130 = solid_ss(0.94, 1.0, b_3);
            float _e135 = solid_noise((at_1 * 70.0));
            float _e136 = solid_ss(0.2, 0.7, _e135);
            w_8.c = mix(_e123, vec3(0.3, 0.29, 0.28), ((_e130 * _e136) * 0.35));
            float _e142 = w_8.h;
            float _e146 = solid_ss(0.0, 0.35, _e96.x);
            w_8.h = (_e142 + (_e103 * ((0.0016 * _e146) - 0.001)));
            float _e155 = w_8.r;
            w_8.r = mix(_e155, 0.55, (_e103 * (1.0 - _e100)));
        } else {
            if (!((m_1 == SOLID_BRICK))) {
                local_15 = (m_1 == SOLID_MORTAR);
            } else {
                local_15 = true;
            }
            bool _e169 = local_15;
            if (!(_e169)) {
                local_16 = (m_1 == SOLID_CONCRETE);
            } else {
                local_16 = true;
            }
            bool _e176 = local_16;
            if (!(_e176)) {
                local_17 = (m_1 == SOLID_TILE);
            } else {
                local_17 = true;
            }
            bool _e183 = local_17;
            if (!(_e183)) {
                local_18 = (m_1 == SOLID_GRANITE);
            } else {
                local_18 = true;
            }
            bool _e190 = local_18;
            if (!(_e190)) {
                local_19 = (m_1 == SOLID_QUARTZ);
            } else {
                local_19 = true;
            }
            bool _e197 = local_19;
            if (!(_e197)) {
                local_20 = (m_1 == SOLID_PORCELAIN);
            } else {
                local_20 = true;
            }
            bool _e204 = local_20;
            if (!(_e204)) {
                local_21 = (m_1 == SOLID_STONE);
            } else {
                local_21 = true;
            }
            bool _e211 = local_21;
            if (_e211) {
                vec3 _e214 = w_8.c;
                float _e221 = solid_ss(0.1, 0.8, b_3);
                w_8.c = mix(_e214, vec3(0.018, 0.017, 0.016), (_e221 * 0.88));
                float _e227 = w_8.r;
                float _e230 = solid_ss(0.1, 0.5, b_3);
                w_8.r = mix(_e227, 0.95, _e230);
            } else {
                if (!((m_1 == SOLID_DRYWALL))) {
                    local_22 = (m_1 == SOLID_BATT);
                } else {
                    local_22 = true;
                }
                bool _e241 = local_22;
                if (_e241) {
                    float _e244 = solid_ss(0.42, 0.55, b_3);
                    vec3 _e247 = w_8.c;
                    float _e254 = solid_ss(0.08, 0.38, b_3);
                    w_8.c = mix(_e247, vec3(0.09, 0.045, 0.02), _e254);
                    vec3 _e258 = w_8.c;
                    float _e265 = solid_ss(0.3, 0.44, b_3);
                    w_8.c = mix(_e258, vec3(0.012, 0.011, 0.011), _e265);
                    float _e269 = solid_noise((at_1 * 9.0));
                    float soot = (0.8 + (0.3 * _e269));
                    under_1 = (vec3(0.045, 0.035, 0.034) * soot);
                    if ((m_1 == SOLID_DRYWALL)) {
                        float _e290 = solid_noise((at_1 * 60.0));
                        vec4 _e297 = solid_grains(((at_1 * 32.0) + vec3((0.4 * _e290), 0.0, 0.0)));
                        float _e299 = solid_ss(0.03, 0.0, _e297.x);
                        craze = _e299;
                        float _e304 = craze;
                        under_1 = (vec3(0.4, 0.385, 0.37) * ((1.0 - (0.45 * _e304)) * soot));
                    }
                    vec3 _e313 = w_8.c;
                    vec3 _e314 = under_1;
                    w_8.c = mix(_e313, _e314, _e244);
                    float _e317 = w_8.h;
                    float _e318 = craze;
                    w_8.h = (_e317 - (_e244 * (0.00035 + (0.0003 * _e318))));
                    float _e327 = w_8.r;
                    w_8.r = mix(_e327, 0.95, _e244);
                } else {
                    bool _e330 = solid_is_metal(m_1);
                    if (_e330) {
                        vec3 _e333 = w_8.c;
                        vec3 _e335 = w_8.c;
                        float _e343 = solid_ss(0.1, 0.28, b_3);
                        w_8.c = mix(_e333, (_e335 * vec3(0.95, 0.68, 0.32)), (_e343 * 0.6));
                        vec3 _e349 = w_8.c;
                        vec3 _e351 = w_8.c;
                        float _e359 = solid_ss(0.28, 0.46, b_3);
                        w_8.c = mix(_e349, (_e351 * vec3(0.34, 0.44, 0.78)), (_e359 * 0.7));
                        vec3 _e365 = w_8.c;
                        float _e372 = solid_ss(0.45, 0.8, b_3);
                        w_8.c = mix(_e365, vec3(0.04, 0.036, 0.034), _e372);
                        float _e376 = w_8.r;
                        float _e379 = solid_ss(0.35, 0.8, b_3);
                        w_8.r = mix(_e376, 0.85, _e379);
                    } else {
                        if (!((m_1 == SOLID_CARPET))) {
                            local_23 = (m_1 == SOLID_LINEN);
                        } else {
                            local_23 = true;
                        }
                        bool _e390 = local_23;
                        if (!(_e390)) {
                            local_24 = (m_1 == SOLID_LEATHER);
                        } else {
                            local_24 = true;
                        }
                        bool _e397 = local_24;
                        if (!(_e397)) {
                            local_25 = (m_1 == SOLID_FELT);
                        } else {
                            local_25 = true;
                        }
                        bool _e404 = local_25;
                        if (!(_e404)) {
                            local_26 = (m_1 == SOLID_HOUSEWRAP);
                        } else {
                            local_26 = true;
                        }
                        bool _e411 = local_26;
                        if (_e411) {
                            float _e414 = solid_ss(0.4, 0.7, b_3);
                            float _e417 = solid_fbm((at_1 * 85.0));
                            vec3 _e420 = w_8.c;
                            vec3 _e422 = w_8.c;
                            float _e427 = solid_ss(0.04, 0.22, b_3);
                            w_8.c = mix(_e420, (_e422 * 0.5), _e427);
                            vec3 _e431 = w_8.c;
                            vec3 _e433 = w_8.c;
                            float _e441 = solid_ss(0.14, 0.4, b_3);
                            w_8.c = mix(_e431, min(_e433, vec3(0.055, 0.028, 0.014)), (_e441 * 0.85));
                            vec3 _e447 = w_8.c;
                            w_8.c = mix(_e447, (vec3(0.013, 0.012, 0.012) * (1.0 + (0.5 * _e417))), _e414);
                            float _e459 = w_8.h;
                            w_8.h = (_e459 + ((_e414 * 0.001) * _e417));
                            float _e466 = w_8.r;
                            w_8.r = mix(_e466, 0.7, _e414);
                        } else {
                            bool tar = (m_1 == SOLID_SHINGLE);
                            vec3 _e473 = w_8.c;
                            float _e480 = solid_ss(0.1, 0.45, b_3);
                            w_8.c = mix(_e473, vec3(0.045, 0.03, 0.022), _e480);
                            vec3 _e484 = w_8.c;
                            float _e496 = solid_ss(0.45, 0.8, b_3);
                            w_8.c = mix(_e484, (tar ? vec3(0.012, 0.011, 0.011) : vec3(0.13, 0.125, 0.12)), _e496);
                            float _e500 = w_8.r;
                            float _e506 = solid_ss(0.4, 0.8, b_3);
                            w_8.r = mix(_e500, (tar ? 0.45 : 0.95), _e506);
                        }
                    }
                }
            }
        }
    }
    if ((a_30.wet > 0.0)) {
        if ((a_30.face == SOLID_FINISHED)) {
            local_27 = (m_1 >= SOLID_OAK);
        } else {
            local_27 = false;
        }
        bool _e521 = local_27;
        if (_e521) {
            local_28 = (m_1 <= SOLID_FIBRE_CEMENT);
        } else {
            local_28 = false;
        }
        bool sealed = local_28;
        if (sealed) {
            drinks = 0.15;
        }
        if (!((m_1 == SOLID_TILE))) {
            local_29 = (m_1 == SOLID_PORCELAIN);
        } else {
            local_29 = true;
        }
        bool _e537 = local_29;
        if (!(_e537)) {
            local_30 = (m_1 == SOLID_HOUSEWRAP);
        } else {
            local_30 = true;
        }
        bool _e544 = local_30;
        if (!(_e544)) {
            bool _e548 = solid_is_metal(m_1);
            local_31 = _e548;
        } else {
            local_31 = true;
        }
        bool _e550 = local_31;
        if (_e550) {
            drinks = 0.0;
        }
        if (!((m_1 == SOLID_GRANITE))) {
            local_32 = (m_1 == SOLID_QUARTZ);
        } else {
            local_32 = true;
        }
        bool _e560 = local_32;
        if (_e560) {
            local_33 = (a_30.face == SOLID_FINISHED);
        } else {
            local_33 = false;
        }
        bool _e567 = local_33;
        if (_e567) {
            drinks = 0.15;
        }
        if ((m_1 == SOLID_FELT)) {
            drinks = 0.3;
        }
        if ((m_1 == SOLID_STONE)) {
            drinks = 1.0;
        }
        if ((m_1 == SOLID_SHINGLE)) {
            drinks = 0.5;
        }
        if ((m_1 >= SOLID_DRYWALL)) {
            local_34 = (m_1 <= SOLID_CONCRETE);
        } else {
            local_34 = false;
        }
        bool _e585 = local_34;
        if (_e585) {
            drinks = 1.0;
        }
        vec3 _e589 = w_8.c;
        vec3 _e591 = w_8.c;
        float _e600 = drinks;
        w_8.c = mix(_e589, (pow(max(_e591, vec3(0.0)), vec3(1.25)) * 0.72), (_e600 * min(a_30.wet, 1.0)));
        float _e608 = w_8.r;
        float _e610 = w_8.r;
        float _e616 = solid_ss(0.6, 1.0, a_30.wet);
        w_8.r = mix(_e608, min(_e610, 0.25), (_e616 * 0.8));
    }
    SolidRaw _e620 = w_8;
    return _e620;
}

SolidRaw solid_raw(SolidAt a_31, vec3 p_32) {
    SolidRaw _e2 = solid_plain(a_31, p_32);
    SolidRaw _e3 = solid_weather(a_31, p_32, _e2);
    return _e3;
}

float solid_metalness(SolidAt a_32) {
    float rusty = 0.0;
    bool local_35 = false;
    bool _e2 = solid_is_metal(a_32.matter);
    if (!(_e2)) {
        return 0.0;
    }
    if ((a_32.matter == SOLID_MILL_STEEL)) {
        local_35 = (a_32.face == SOLID_FINISHED);
    } else {
        local_35 = false;
    }
    bool _e16 = local_35;
    if (_e16) {
        float _e18 = solid_rust(a_32, a_32.p);
        rusty = _e18;
    }
    float _e19 = rusty;
    float _e25 = solid_ss(0.35, 0.65, a_32.burn);
    return ((1.0 - _e19) * (1.0 - _e25));
}

SolidLook solid_look(SolidAt a_33) {
    SolidRaw _e2 = solid_raw(a_33, a_33.p);
    float e_4 = max(a_33.px, 0.00012);
    vec3 t_3 = ((abs(a_33.n.x) < 0.8) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0));
    vec3 u_5 = normalize((t_3 - (a_33.n * dot(t_3, a_33.n))));
    vec3 v_3 = cross(a_33.n, u_5);
    SolidRaw _e31 = solid_raw(a_33, (a_33.p + (u_5 * e_4)));
    float hu = ((_e31.h - _e2.h) / e_4);
    SolidRaw _e39 = solid_raw(a_33, (a_33.p + (v_3 * e_4)));
    float hv = ((_e39.h - _e2.h) / e_4);
    float _e61 = solid_metalness(a_33);
    return SolidLook(clamp(_e2.c, vec3(0.003), vec3(0.92)), normalize(((a_33.n - (u_5 * hu)) - (v_3 * hv))), clamp(_e2.r, 0.04, 1.0), _e2.h, _e61);
}

vec3 rw_srgb(vec3 c0_) {
    vec3 c_22 = clamp(c0_, vec3(0.0), vec3(1.0));
    return mix((c_22 * 12.92), ((1.055 * pow(c_22, vec3(0.41666666))) - vec3(0.055)), step(vec3(0.0031308), c_22));
}

void main() {
    RwIn i = RwIn(_vs2fs_location0, _vs2fs_location1, _vs2fs_location2, _vs2fs_location3, _vs2fs_location4, _vs2fs_location5, _vs2fs_location6, _vs2fs_location7);
    vec3 c = vec3(0.0);
    SolidAt a = SolidAt(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), 0u, 0u, 0u, 0.0, 0.0, 0.0, 0.0);
    vec4 photo = texture(_group_0_binding_0_fs, vec2(i.uv));
    vec3 _e6 = fwidth(i.p);
    float px_2 = max(length(_e6), 2e-5);
    c = photo.xyz;
    vec3 _e12 = c;
    float lum = dot(_e12, vec3(0.2126, 0.7152, 0.0722));
    float _e19 = c.z;
    float _e21 = c.x;
    float warm_2 = (_e19 / max(_e21, 0.001));
    float tone = ((smoothstep(0.3, 0.42, lum) * smoothstep(0.38, 0.5, warm_2)) * (1.0 - smoothstep(0.8, 0.92, warm_2)));
    float near = (1.0 - smoothstep(0.0008, 0.003, px_2));
    float edge_1 = min(min(abs((i.room.x + 0.05)), abs((i.room.x - 3.54))), min(abs((i.room.y - 0.02)), abs((i.room.y - 3.6))));
    float place = (((1.0 - smoothstep(0.09, 0.13, edge_1)) * smoothstep(1.85, 1.95, i.room.z)) * (1.0 - smoothstep(2.62, 2.68, i.room.z)));
    float w_12 = (((((i.mask * place) * tone) * near) * i.on) * RW_STRENGTH);
    if ((w_12 > 0.003)) {
        a.p = i.p;
        a.n = normalize(i.n);
        a.half_ = vec3(4.0, 4.0, 0.02);
        a.tint = RW_TINT;
        a.matter = RW_MATTER;
        a.seed = 7u;
        a.face = SOLID_FINISHED;
        a.px = px_2;
        a.burn = 0.0;
        a.wet = 0.0;
        a.wear = 0.0;
        SolidAt _e121 = a;
        SolidLook _e122 = solid_look(_e121);
        a.px = 0.03;
        SolidAt _e125 = a;
        SolidLook _e126 = solid_look(_e125);
        vec3 n = normalize(_e122.normal);
        vec3 l_1 = normalize(i.l);
        vec3 _e132 = a.n;
        float flat_diff = max(dot(_e132, l_1), 0.25);
        float shade_3 = (0.4 + (0.6 * clamp((max(dot(n, l_1), 0.0) / flat_diff), 0.0, 2.0)));
        float grain_1 = (dot(_e122.albedo, vec3(0.2126, 0.7152, 0.0722)) / max(dot(_e126.albedo, vec3(0.2126, 0.7152, 0.0722)), 0.01));
        vec3 _e162 = c;
        c = (_e162 * mix(1.0, clamp((grain_1 * shade_3), 0.3, 1.8), w_12));
    }
    vec3 _e170 = c;
    vec3 _e171 = rw_srgb(_e170);
    _fs2p_location0 = vec4(_e171, photo.w);
    return;
}

