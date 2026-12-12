// Lap Planet world skin: Wild West (1870s frontier)
export default function build(T, api) {
  const Q = api.quality || 1;
  const LOWQ = Q >= 3;
  const group = new T.Group();
  group.name = 'wild-west';
  const geos = [], mats = [], texs = [];
  const H = api.height, FREE = api.isFree;
  const LM = api.landmarks || {};
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  };
  const fbm = (x, z) => 0.5 * vnoise(x, z) + 0.25 * vnoise(x * 2.07 + 3.1, z * 2.07 - 1.7) + 0.125 * vnoise(x * 4.3 - 2.3, z * 4.3 + 5.9);
  const wrapA = (a) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  const rnd = api.rng(18700);
  const urnd = api.rng(4242);
  const K = 0.0045;
  const KA = K * 1.35;
  const KH = 0.0088;

  // ---------------------------------------------------------------- mesh builder
  const _v = new T.Vector3(), _cu = new T.Vector3(), _n = new T.Vector3(), _nl = new T.Vector3();
  const _ta = new T.Vector3(), _tb = new T.Vector3();
  const _M = new T.Matrix4(), _NI = new T.Matrix4(), _NL = new T.Matrix4();
  const tu = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const tw = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  class MB {
    constructor(k) { this.p = []; this.n = []; this.c = []; this.base = new T.Matrix4(); if (k) this.base.makeScale(k, k, k); this.o = [0, 0, 0]; }
    put(t, m, paint, jit) {
      _M.multiplyMatrices(this.base, m);
      _NI.copy(_M).invert().transpose();
      _NL.copy(m).invert().transpose();
      const flip = _M.determinant() < 0;
      const P = t.pos, N = t.nor, o = this.o, fn = typeof paint === 'function';
      for (let i = 0; i < P.length; i += 9) {
        _cu.set((P[i] + P[i + 3] + P[i + 6]) / 3, (P[i + 1] + P[i + 4] + P[i + 7]) / 3, (P[i + 2] + P[i + 5] + P[i + 8]) / 3).applyMatrix4(m);
        for (let k = 0; k < 3; k++) {
          const j = i + 3 * k;
          _v.set(P[j], P[j + 1], P[j + 2]);
          if (jit) {
            const a = _v.x * 53.1 + _v.y * 17.7, b = _v.z * 41.3 - _v.y * 23.9;
            _v.x += (hash(a, b) - 0.5) * jit; _v.y += (hash(b, a) - 0.5) * jit; _v.z += (hash(a + 3.3, b - 7.1) - 0.5) * jit;
          }
          tu[k].copy(_v).applyMatrix4(m);
          tw[k].copy(_v).applyMatrix4(_M);
        }
        let fnx = 0, fny = 0, fnz = 0, lnx = 0, lny = 0, lnz = 0;
        if (t.flat) {
          _ta.subVectors(tw[1], tw[0]); _tb.subVectors(tw[2], tw[0]); _ta.cross(_tb).normalize();
          fnx = _ta.x; fny = _ta.y; fnz = _ta.z;
          _ta.subVectors(tu[1], tu[0]); _tb.subVectors(tu[2], tu[0]); _ta.cross(_tb).normalize();
          lnx = _ta.x; lny = _ta.y; lnz = _ta.z;
        }
        for (let kk = 0; kk < 3; kk++) {
          const k = flip ? (3 - kk) % 3 : kk;
          const j = i + 3 * k;
          if (t.flat) { _n.set(fnx, fny, fnz); _nl.set(lnx, lny, lnz); if (flip) { _n.negate(); _nl.negate(); } }
          else { _n.set(N[j], N[j + 1], N[j + 2]).transformDirection(_NI); _nl.set(N[j], N[j + 1], N[j + 2]).transformDirection(_NL); }
          if (fn) paint(o, tu[k], _cu, _n, tw[k], _nl); else { o[0] = paint[0]; o[1] = paint[1]; o[2] = paint[2]; }
          const w = tw[k];
          this.p.push(w.x, w.y, w.z); this.n.push(_n.x, _n.y, _n.z);
          this.c.push(o[0] > 1 ? 1 : o[0], o[1] > 1 ? 1 : o[1], o[2] > 1 ? 1 : o[2]);
        }
      }
    }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3));
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.n), 3));
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.c), 3));
      g.computeBoundingSphere();
      geos.push(g);
      return g;
    }
  }
  const tplCache = new Map();
  function tpl(geo, flat) {
    let g = geo;
    if (g.index) { g = geo.toNonIndexed(); geo.dispose(); }
    const pos = Float32Array.from(g.attributes.position.array);
    const nor = g.attributes.normal ? Float32Array.from(g.attributes.normal.array) : new Float32Array(pos.length);
    g.dispose();
    return { pos, nor, flat: !!flat };
  }
  function joinT(a, b) {
    const pos = new Float32Array(a.pos.length + b.pos.length); pos.set(a.pos); pos.set(b.pos, a.pos.length);
    const nor = new Float32Array(a.nor.length + b.nor.length); nor.set(a.nor); nor.set(b.nor, a.nor.length);
    return { pos, nor, flat: a.flat };
  }
  function ctpl(key, make, flat) { let t = tplCache.get(key); if (!t) { t = tpl(make(), flat); tplCache.set(key, t); } return t; }
  const tBox = () => ctpl('box', () => new T.BoxGeometry(1, 1, 1), true);
  const tPlane = (s) => ctpl('pl' + s, () => new T.PlaneGeometry(1, 1, s, 1), true);
  const tSph = (w, h, flat) => ctpl('s' + w + ',' + h + ',' + !!flat, () => new T.SphereGeometry(1, w, h), flat);
  const tCyl = (rt, rb, rad, open, flat, hs) => ctpl('c' + rt + ',' + rb + ',' + rad + ',' + !!open + ',' + !!flat + ',' + (hs || 1), () => new T.CylinderGeometry(rt, rb, 1, rad, hs || 1, !!open), flat);
  const tIco = (d) => ctpl('i' + d, () => new T.IcosahedronGeometry(1, d), true);
  const tOct = () => ctpl('oct', () => new T.OctahedronGeometry(1, 0), true);
  const tDod = () => ctpl('dod', () => new T.DodecahedronGeometry(1, 0), true);
  const tTor = (rad, tub, arc) => ctpl('t' + rad + ',' + tub + ',' + (arc || 1), () => new T.TorusGeometry(1, 0.12, rad, tub, TAU * (arc || 1)), false);
  const tRing = (a, b, s) => ctpl('r' + a + ',' + b + ',' + s, () => (a > 0 ? new T.RingGeometry(a, b, s, 1) : new T.CircleGeometry(b, s)), true);
  const tCone = (rad, open) => ctpl('cone' + rad + ',' + !!open, () => new T.ConeGeometry(1, 1, rad, 1, !!open), true);
  const tPrism = () => ctpl('prism', () => { const g = new T.CylinderGeometry(1, 1, 1, 3, 1); g.rotateX(-PI / 2); return g; }, true);

  const _mm = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _d = new T.Vector3(), _e = new T.Euler();
  const UPV = new T.Vector3(0, 1, 0), DOWNV = new T.Vector3(0, -1, 0), ZV = new T.Vector3(0, 0, 1);
  function mTRS(x, y, z, rx, ry, rz, sx, sy, sz) { _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return _mm.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); }
  function limb(B, a, b, ra, rb, rad, paint, flat, open) {
    _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _d.length(); _d.multiplyScalar(1 / len);
    _q.setFromUnitVectors(UPV, _d);
    _mm.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, len, 1));
    B.put(tCyl(rb, ra, rad, open, flat), _mm, paint);
  }
  function ell(B, c, s, w, h, paint, flat, rx, ry, rz) { B.put(tSph(w, h, flat), mTRS(c[0], c[1], c[2], rx || 0, ry || 0, rz || 0, s[0], s[1], s[2]), paint); }
  function bx(B, x, y, z, sx, sy, sz, paint, ry, rx, rz) { B.put(tBox(), mTRS(x, y, z, rx || 0, ry || 0, rz || 0, sx, sy, sz), paint); }
  function cy(B, x, y, z, r, h, rad, paint, rx, rz) { B.put(tCyl(1, 1, rad, false, true), mTRS(x, y, z, rx || 0, 0, rz || 0, r, h, r), paint); }

  // paints
  function pc(c, ao, y0, fv) {
    return (o, u, cu, n) => {
      let k = 0.86 + 0.14 * n.y;
      if (ao) k *= 0.62 + 0.38 * smooth(y0 || 0, (y0 || 0) + ao, u.y);
      if (fv) k *= 1 - fv + 2 * fv * hash(cu.x * 913.1 + cu.y * 37.7, cu.z * 771.3 - cu.y * 51.1);
      o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    };
  }
  function plank(c, ao, w) {
    const pw = w || 0.0011;
    return (o, u, cu, n) => {
      const idx = Math.floor((cu.x + cu.z) / pw + 4000);
      const v = 0.84 + 0.24 * hash(idx * 1.37, 9.1);
      const k = (0.88 + 0.12 * n.y) * v * (0.6 + 0.4 * smooth(0, ao || 0.004, u.y));
      o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    };
  }
  const col = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

  // ---------------------------------------------------------------- materials
  const matV = new T.MeshLambertMaterial({ vertexColors: true });
  const matV2 = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const matFlame = new T.MeshBasicMaterial({ vertexColors: true });
  const matLine = new T.LineBasicMaterial({ vertexColors: true });
  const matString = new T.LineBasicMaterial({ color: 0xe8dcc0 });
  mats.push(matV, matV2, matFlame, matLine, matString);

  // ---------------------------------------------------------------- ground grid (south-central plains)
  const GX0 = -0.172, GZ0 = 0.018, GS = 0.002, GW = 152, GH = 94;
  const gH = new Float32Array(GW * GH), gF = new Uint8Array(GW * GH), gB = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = GX0 + i * GS, z = GZ0 + j * GS, k = j * GW + i;
    gH[k] = H(x, z); gF[k] = FREE(x, z) ? 1 : 0;
  }
  const inGrid = (x, z) => x > GX0 + GS && x < GX0 + (GW - 2) * GS && z > GZ0 + GS && z < GZ0 + (GH - 2) * GS;
  function hAt(x, z) {
    if (!inGrid(x, z)) return H(x, z);
    const fx = (x - GX0) / GS, fz = (z - GZ0) / GS, i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * GW + i;
    return (gH[k] * (1 - a) + gH[k + 1] * a) * (1 - b) + (gH[k + GW] * (1 - a) + gH[k + GW + 1] * a) * b;
  }
  const cellOf = (x, z) => { const i = Math.round((x - GX0) / GS), j = Math.round((z - GZ0) / GS); return (i < 0 || j < 0 || i >= GW || j >= GH) ? -1 : j * GW + i; };
  function stampCircle(x, z, r) {
    const i0 = Math.floor((x - r - GX0) / GS), i1 = Math.ceil((x + r - GX0) / GS), j0 = Math.floor((z - r - GZ0) / GS), j1 = Math.ceil((z + r - GZ0) / GS);
    for (let j = Math.max(0, j0); j <= Math.min(GH - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) {
      const cx = GX0 + i * GS, cz = GZ0 + j * GS; if ((cx - x) * (cx - x) + (cz - z) * (cz - z) <= r * r) gB[j * GW + i] = 1;
    }
  }
  function stampRect(x, z, yaw, x0, x1, z0, z1, m) {
    const c = Math.cos(yaw), s = Math.sin(yaw), R = Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) * 1.5 + m;
    const i0 = Math.floor((x - R - GX0) / GS), i1 = Math.ceil((x + R - GX0) / GS), j0 = Math.floor((z - R - GZ0) / GS), j1 = Math.ceil((z + R - GZ0) / GS);
    for (let j = Math.max(0, j0); j <= Math.min(GH - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(GW - 1, i1); i++) {
      const dx = GX0 + i * GS - x, dz = GZ0 + j * GS - z;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (lx >= x0 - m && lx <= x1 + m && lz >= z0 - m && lz <= z1 + m) gB[j * GW + i] = 1;
    }
  }
  // rotation by yaw maps local (lx,lz) to world (lx*c + lz*s, -lx*s + lz*c)
  const toW = (x, z, yaw, lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  function rectFree(x, z, yaw, x0, x1, z0, z1) {
    for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) {
      const p = toW(x, z, yaw, lerp(x0, x1, a / 4), lerp(z0, z1, b / 4));
      if (!FREE(p[0], p[1])) return false;
    }
    return true;
  }
  function minH(x, z, r) { let m = H(x, z); for (let a = 0; a < 8; a++) m = Math.min(m, H(x + Math.cos(a * PI / 4) * r, z + Math.sin(a * PI / 4) * r)); return m; }
  function minHRect(x, z, yaw, x0, x1, z0, z1) { let m = 9; for (let a = 0; a <= 3; a++) for (let b = 0; b <= 3; b++) { const p = toW(x, z, yaw, lerp(x0, x1, a / 3), lerp(z0, z1, b / 3)); m = Math.min(m, H(p[0], p[1])); } return m; }
  function findFree(x, z, r) {
    if (FREE(x, z) && (!r || [0, 1, 2, 3, 4, 5].every((a) => FREE(x + Math.cos(a * 1.047) * r, z + Math.sin(a * 1.047) * r)))) return [x, z];
    for (let ring = 1; ring < 8; ring++) for (let a = 0; a < 12; a++) {
      const px = x + Math.cos(a * PI / 6) * ring * 0.0015, pz = z + Math.sin(a * PI / 6) * ring * 0.0015;
      if (FREE(px, pz) && (!r || [0, 1, 2, 3, 4, 5].every((b) => FREE(px + Math.cos(b * 1.047) * r, pz + Math.sin(b * 1.047) * r)))) return [px, pz];
    }
    return null;
  }

  // ---------------------------------------------------------------- layout: main street
  const SP0 = [-0.140, 0.108], SD = [0.768, 0.640], SN = [0.640, -0.768], S0 = -0.0025;
  const st = (t, n) => [SP0[0] + SD[0] * t + SN[0] * (S0 + n), SP0[1] + SD[1] * t + SN[1] * (S0 + n)];
  const streetT = (x, z) => (x - SP0[0]) * SD[0] + (z - SP0[1]) * SD[1];
  const streetN = (x, z) => (x - SP0[0]) * SN[0] + (z - SP0[1]) * SN[1] - S0;
  const yawFront = Math.atan2(-SN[0], -SN[1]); // local +Z faces the street, local +X runs along the street
  const yawAlong = Math.atan2(SD[0], SD[1]);
  const FRONT_N = 0.0088;
  const blds = [];
  const buildingPlan = [
    { type: 'store', t: 0.0565, W: 0.0124, D: 0.0106 },
    { type: 'saloon', t: 0.0735, W: 0.0152, D: 0.0122 },
  ];
  for (const b of buildingPlan) {
    let placed = null;
    for (let fn = 0.016; fn >= 0.0085 && !placed; fn -= 0.0005) {
      const p = st(b.t, fn);
      if (rectFree(p[0], p[1], yawFront, -b.W / 2 - 0.0006, b.W / 2 + 0.0006, -b.D - 0.0004, 0.0040)) placed = p;
    }
    if (!placed) continue;
    const p = placed;
    const y0 = minHRect(p[0], p[1], yawFront, -b.W / 2, b.W / 2, -b.D, 0.004) - 0.0002;
    blds.push({ type: b.type, x: p[0], z: p[1], y: y0, W: b.W, D: b.D, yaw: yawFront, t: b.t });
    stampRect(p[0], p[1], yawFront, -b.W / 2 - 0.0006, b.W / 2 + 0.0006, -b.D - 0.0004, 0.0040, 0.001);
  }
  const props = []; // {type,x,z,yaw,...}
  function addProp(type, t, n, yaw, rad, extra) {
    const p0 = st(t, n);
    const p = findFree(p0[0], p0[1], rad);
    if (!p) return null;
    const o = Object.assign({ type, x: p[0], z: p[1], yaw, rad, y: minH(p[0], p[1], rad) - 0.0002 }, extra || {});
    props.push(o); stampCircle(o.x, o.z, rad + 0.0014); return o;
  }
  addProp('tower', 0.0435, 0.0125, yawAlong + 0.3, 0.0036);
  addProp('windmill', 0.0315, 0.0135, yawAlong, 0.0030);
  {
    const wg = addProp('wagon', 0.0895, 0.0045, yawAlong + 0.25, 0.0040);
    if (wg) stampRect(wg.x, wg.z, wg.yaw, -0.0026, 0.0026, -0.0046, 0.0096, 0.0012);
  }
  for (const p of props) {
    if (p.type === 'windmill') { const tp = toW(p.x, p.z, p.yaw, 0.0042, 0.0004); stampCircle(tp[0], tp[1], 0.0038); stampCircle(p.x, p.z, 0.0056); }
    if (p.type === 'tower') stampCircle(p.x, p.z, 0.006);
  }
  // hitching rail and trough in front of the store
  const store = blds.find((b) => b.type === 'store');
  const saloon = blds.find((b) => b.type === 'saloon');
  const hitched = [];
  if (store) {
    const rp = toW(store.x, store.z, store.yaw, -0.0015, 0.0050);
    props.push({ type: 'rail', x: rp[0], z: rp[1], yaw: store.yaw, y: H(rp[0], rp[1]) - 0.0002, len: 0.0085 });
    stampRect(rp[0], rp[1], store.yaw, -0.0045, 0.0045, -0.0005, 0.0005, 0.0008);
    const hp = toW(store.x, store.z, store.yaw, -0.0036, 0.0050 + 0.0036);
    if (FREE(hp[0], hp[1])) { hitched.push({ x: hp[0], z: hp[1], h: wrapA(store.yaw + PI - 0.25) }); stampCircle(hp[0], hp[1], 0.0042); }
  }
  if (saloon) {
    const tp = toW(saloon.x, saloon.z, saloon.yaw, -0.0045, 0.0052);
    props.push({ type: 'trough', x: tp[0], z: tp[1], yaw: saloon.yaw, y: H(tp[0], tp[1]) - 0.0002 });
    stampRect(tp[0], tp[1], saloon.yaw, -0.0026, 0.0026, -0.0009, 0.0009, 0.001);
    const bp = toW(saloon.x, saloon.z, saloon.yaw, 0.0062, 0.0052);
    props.push({ type: 'barrels', x: bp[0], z: bp[1], yaw: saloon.yaw, y: H(bp[0], bp[1]) - 0.0002 });
    stampCircle(bp[0], bp[1], 0.0022);
  }

  // ---------------------------------------------------------------- layout: plains camp, archery range, riding lane
  const camp = { x: 0.037, z: 0.170 };
  const tipis = [];
  for (const [tx, tz, s] of [[0.026, 0.1605, 1.0], [0.0385, 0.1585, 1.08], [0.051, 0.1615, 0.96], [0.0595, 0.170, 0.9]]) {
    const p = findFree(tx, tz, 0.0048 * s);
    if (!p) continue;
    if (tipis.some((q) => Math.hypot(q.x - p[0], q.z - p[1]) < 0.0105)) continue;
    const yaw = Math.atan2(camp.x - p[0], camp.z - p[1]) + (rnd() - 0.5) * 0.4;
    tipis.push({ x: p[0], z: p[1], s, yaw, y: minH(p[0], p[1], 0.0046 * s) - 0.0004 });
    stampCircle(p[0], p[1], 0.0048 * s + 0.0012);
  }
  const fireP = findFree(camp.x, camp.z + 0.001, 0.003) || [camp.x, camp.z];
  const fire = { x: fireP[0], z: fireP[1], y: H(fireP[0], fireP[1]) };
  stampCircle(fire.x, fire.z, 0.0045);
  const rackP = findFree(0.0175, 0.1715, 0.002);
  if (rackP) stampCircle(rackP[0], rackP[1], 0.0032);
  // archery range (east pocket): archers on the west, straw targets on the east
  const targets = [];
  function addTarget(x, z, nx, nz, two) {
    const p = findFree(x, z, 0.0026);
    if (!p) return null;
    const y = H(p[0], p[1]);
    const tg = { x: p[0], z: p[1], y, nx, nz, two: !!two, cy: y + 0.0049, r: 0.0042, faces: [] };
    const off = two ? 0.0009 : 0.0009;
    tg.faces.push({ c: new T.Vector3(p[0] + nx * off, tg.cy, p[1] + nz * off), n: new T.Vector3(nx, 0, nz) });
    if (two) tg.faces.push({ c: new T.Vector3(p[0] - nx * off, tg.cy, p[1] - nz * off), n: new T.Vector3(-nx, 0, -nz) });
    targets.push(tg); stampCircle(p[0], p[1], 0.0036);
    return tg;
  }
  const footSpots = [];
  {
    const lanes = [[0.0785, 0.1488, 0.1040, 0.1478], [0.0800, 0.1556, 0.1045, 0.1562]];
    for (const [ax, az, tx, tz] of lanes) {
      const nx = ax - tx, nz = az - tz, l = Math.hypot(nx, nz);
      const tg = addTarget(tx, tz, nx / l, nz / l, false);
      const ap = findFree(ax, az, 0.0012);
      if (tg && ap) { footSpots.push({ x: ap[0], z: ap[1], tg }); stampCircle(ap[0], ap[1], 0.003); }
    }
  }
  // mounted lane: an oval around a two-sided target in the long southern meadow
  const OV = { cx: -0.0020, cz: 0.0780, hl: 0.0215, r: 0.0094 };
  const mountTarget = addTarget(OV.cx, OV.cz, 1, 0, true);
  if (mountTarget) { OV.cx = mountTarget.x; OV.cz = mountTarget.z; }
  const ovLen = 4 * OV.hl + TAU * OV.r;
  function ovalAt(s, out) {
    s = ((s % ovLen) + ovLen) % ovLen;
    const L = 2 * OV.hl, A = PI * OV.r;
    if (s < L) { out.x = OV.cx + OV.r; out.z = OV.cz + OV.hl - s; out.h = PI; return out; }
    s -= L;
    if (s < A) { const a = s / OV.r; out.x = OV.cx + OV.r * Math.cos(a); out.z = OV.cz - OV.hl - OV.r * Math.sin(a); out.h = PI - a; return out; }
    s -= A;
    if (s < L) { out.x = OV.cx - OV.r; out.z = OV.cz - OV.hl + s; out.h = 0; return out; }
    s -= L;
    const a = s / OV.r; out.x = OV.cx - OV.r * Math.cos(a); out.z = OV.cz + OV.hl + OV.r * Math.sin(a); out.h = -a;
    return out;
  }
  const ovalShots = [OV.hl, 2 * OV.hl + PI * OV.r + OV.hl];
  const reserved = []; // [x,z,r] areas where only low plants may stand
  for (const fs of footSpots) {
    const t = fs.tg;
    for (let u = 0; u <= 1.0001; u += 0.125) reserved.push([lerp(fs.x, t.x, u), lerp(fs.z, t.z, u), 0.0042]);
  }
  for (let s = 0; s < ovLen; s += 0.004) { const o = ovalAt(s, {}); reserved.push([o.x, o.z, 0.006]); }
  for (const tp of tipis) reserved.push([tp.x, tp.z, 0.0065]);
  reserved.push([fire.x, fire.z, 0.006]);
  for (const b of blds) { const c = toW(b.x, b.z, b.yaw, 0, -b.D / 2 + 0.002); reserved.push([c[0], c[1], Math.max(b.W, b.D) * 0.75]); }
  for (const p of props) reserved.push([p.x, p.z, (p.rad || 0.003) + 0.002]);
  const isReserved = (x, z) => reserved.some((r) => (x - r[0]) * (x - r[0]) + (z - r[1]) * (z - r[1]) < r[2] * r[2]);

  // ---------------------------------------------------------------- plants on the tree spots
  const PB = new MB();
  const spots = api.treeSpots || [];
  {
    // templates (unit height)
    const trunkG = new T.CylinderGeometry(0.072, 0.08, 0.9, 8, 1, true);
    const domeG = new T.SphereGeometry(0.074, 8, 2, 0, TAU, 0, PI / 2);
    const rib = (g, yOff, ys) => {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z);
        const idx = ((Math.round(a / (TAU / 8)) % 2) + 2) % 2;
        const f = idx ? 0.8 : 1;
        p.setXYZ(i, x * f, p.getY(i) * ys + yOff, z * f);
      }
    };
    rib(trunkG, 0.45, 1); rib(domeG, 0.9, 1.15);
    const sagTrunk = joinT(tpl(trunkG, true), tpl(domeG, true));
    const armCurve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.13, 0.005, 0), new T.Vector3(0.2, 0.07, 0), new T.Vector3(0.215, 0.2, 0), new T.Vector3(0.22, 0.36, 0)]);
    const armG = new T.TubeGeometry(armCurve, 3, 0.052, 4, false);
    const capG = new T.SphereGeometry(0.052, 4, 1, 0, TAU, 0, PI / 2); capG.translate(0.22, 0.36, 0);
    const sagArm = joinT(tpl(armG, true), tpl(capG, true));
    const cacG = [0.33, 0.50, 0.29], cacL = [0.44, 0.58, 0.34];
    const sagPaint = (o, u, cu, n) => {
      const rr = hash(cu.x * 3e3, cu.z * 3e3 + cu.y * 1e3);
      const c = rr > 0.5 ? cacL : cacG;
      const k = (0.84 + 0.16 * n.y) * (0.66 + 0.34 * smooth(0, 0.002, u.y - PB._gy));
      o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    };
    const cottonCand = [];
    const lake = LM.lake || [0.095, 0.06, 0.0636], crater = LM.crater || [-0.075, 0.06], river = LM.river || [];
    const nearWater = (x, z) => {
      if (Math.hypot(x - lake[0], z - lake[1]) < lake[2] + 0.028) return true;
      if (Math.hypot(x - crater[0], z - crater[1]) < 0.085) return true;
      for (let i = 0; i + 1 < river.length; i++) {
        const a = river[i], b = river[i + 1], dx = b[0] - a[0], dz = b[1] - a[1];
        const tt = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
        if (Math.hypot(x - a[0] - dx * tt, z - a[1] - dz * tt) < 0.02) return true;
      }
      return false;
    };
    spots.forEach((s, i) => { if (s[2] < 0.024 && nearWater(s[0], s[1]) && !isReserved(s[0], s[1])) cottonCand.push(i); });
    const cotton = new Set();
    for (const i of cottonCand) {
      if (cotton.size >= (LOWQ ? 4 : 7)) break;
      const s = spots[i];
      if ([...cotton].every((j) => Math.hypot(spots[j][0] - s[0], spots[j][1] - s[1]) > 0.02)) cotton.add(i);
    }
    const put = (t, x, y, z, rx, ry, rz, sx, sy, sz, paint, jit) => PB.put(t, mTRS(x, y, z, rx, ry, rz, sx, sy, sz), paint, jit);
    spots.forEach((s, i) => {
      const [x, z, y0, kind, sc, rot, rr] = s;
      const y = y0 - 0.0004;
      PB._gy = y;
      PB.base.identity();
      stampCircle(x, z, 0.0028);
      if (isReserved(x, z)) {
        // low sage tuft only
        const sz = 0.0011 * (0.8 + 0.4 * rr);
        put(tIco(0), x, y + sz * 0.4, z, 0, rot, 0, sz * 1.2, sz * 0.75, sz * 1.1, pc([0.5, 0.56, 0.38], 0.0012, y, 0.12), 0.3);
        return;
      }
      if (cotton.has(i)) {
        const hT = 0.022 * (0.85 + 0.3 * rr);
        PB.base.makeTranslation(x, y, z);
        const bark = pc([0.56, 0.52, 0.46], 0.004, 0, 0.1);
        limb(PB, [0, 0, 0], [0.0004, hT * 0.5, 0.0002], 0.0011, 0.0008, 6, bark, true);
        limb(PB, [0.0003, hT * 0.4, 0], [0.003, hT * 0.72, 0.001], 0.0006, 0.0003, 4, bark, true);
        limb(PB, [0.0003, hT * 0.45, 0], [-0.0025, hT * 0.7, -0.0015], 0.0006, 0.0003, 4, bark, true);
        const leafA = [0.40, 0.58, 0.24], leafB = [0.62, 0.62, 0.26];
        const blobs = [[0, 0.8, 0, 0.0058], [0.0034, 0.7, 0.0012, 0.0044], [-0.0032, 0.68, -0.0016, 0.0046], [0.0006, 0.62, -0.0036, 0.004], [-0.0008, 0.64, 0.0034, 0.0038], [0.0016, 0.9, -0.0012, 0.0036], [-0.0018, 0.86, 0.0014, 0.0034]];
        for (const [bx_, by, bz, br] of blobs) {
          const c = hash(bx_ * 1e4 + x * 1e3, bz * 1e4 + i) > 0.75 ? leafB : leafA;
          PB.put(tIco(0), mTRS(bx_, hT * by, bz, 0, rot + by * 3, 0, br, br * 0.85, br), (o, u, cu, n) => {
            const k = (0.7 + 0.3 * n.y) * (0.85 + 0.25 * hash(cu.x * 4e3, cu.z * 4e3 + cu.y * 2e3));
            o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
          }, 0.22);
        }
        return;
      }
      if (kind === 0) {
        if (rr < 0.72) {
          const Hs = 0.0168 * sc * (0.9 + 0.2 * hash(i, 3));
          PB.base.makeTranslation(x, y, z);
          PB.put(sagTrunk, mTRS(0, 0, 0, 0, rot, 0, Hs, Hs, Hs), sagPaint);
          const na = LOWQ ? Math.min(1, Math.floor(rr * 4)) : (rr < 0.12 ? 0 : rr < 0.36 ? 1 : rr < 0.64 ? 2 : 3);
          for (let a = 0; a < na; a++) {
            const ang = rot + a * (TAU / Math.max(2, na)) + hash(i, a) * 0.8;
            const ay = (0.34 + 0.22 * hash(a, i)) * Hs, as = (0.75 + 0.35 * hash(i + a, 7)) * Hs;
            PB.put(sagArm, mTRS(0, ay, 0, 0, ang, 0, as, as, as), sagPaint);
          }
          if (rr > 0.6 && !LOWQ) put(tOct(), 0, Hs * 1.0, 0, 0, 0, 0, 0.0007, 0.0004, 0.0007, pc([0.96, 0.94, 0.86]));
        } else {
          PB.base.makeTranslation(x, y, z);
          const n = 1 + Math.floor(hash(i, 5) * 3);
          for (let b = 0; b < n; b++) {
            const a = rot + b * 2.2, d = b ? 0.0022 : 0, r = 0.0016 * sc * (b ? 0.7 : 1);
            const px = Math.cos(a) * d, pz = Math.sin(a) * d;
            PB.put(tSph(6, 3, true), mTRS(px, r * 0.9, pz, 0, a, 0, r, r * 1.25, r), pc([0.42, 0.5, 0.26], 0.0016, 0, 0.12));
            put(tOct(), px, r * 2.15, pz, 0, 0, 0, r * 0.32, r * 0.22, r * 0.32, pc(hash(i, b) > 0.5 ? [0.95, 0.72, 0.2] : [0.86, 0.26, 0.2]));
          }
        }
      } else if (kind === 1) {
        // dry juniper
        const hT = 0.0115 * sc;
        PB.base.makeTranslation(x, y, z);
        const lean = (hash(i, 1) - 0.5) * 0.25;
        limb(PB, [0, 0, 0], [lean * hT, hT * 0.5, 0], 0.0007 * sc, 0.00045 * sc, 4, pc([0.43, 0.34, 0.27], 0.003, 0, 0.1), true, true);
        const dry = rr > 0.8;
        const fol = dry ? [0.56, 0.5, 0.34] : (rr > 0.45 ? [0.36, 0.45, 0.33] : [0.42, 0.5, 0.36]);
        const fp = (o, u, cu, n) => { const k = (0.66 + 0.34 * n.y) * (0.86 + 0.24 * hash(cu.x * 5e3, cu.z * 5e3 + cu.y * 3e3)); o[0] = fol[0] * k; o[1] = fol[1] * k; o[2] = fol[2] * k; };
        PB.put(tIco(0), mTRS(lean * hT * 1.1, hT * 0.68, 0, 0, rot, 0, hT * 0.36, hT * 0.3, hT * 0.33), fp, 0.35);
        if (!LOWQ && hash(i, 8) > 0.45) PB.put(tOct(), mTRS(-hT * 0.16, hT * 0.46, hT * 0.1, 0.3, rot, 0, hT * 0.24, hT * 0.18, hT * 0.22), fp, 0.3);
      } else if (kind === 2) {
        PB.base.makeTranslation(x, y, z);
        if (rr < 0.5) {
          // prickly pear
          const pad = pc([0.44, 0.57, 0.3], 0.0025, 0, 0.12);
          const np = LOWQ ? 3 : 4;
          const ps = 0.0019 * sc;
          for (let p = 0; p < np; p++) {
            const a = rot + p * 2.4, lvl = p < 2 ? 0 : 1;
            const d = lvl ? ps * 0.7 : ps * 0.5;
            const px = Math.cos(a) * d, pz = Math.sin(a) * d, py = lvl ? ps * 1.9 : ps * 0.85;
            PB.put(tOct(), mTRS(px, py, pz, (hash(i, p) - 0.5) * 0.5, a, (hash(p, i) - 0.5) * 0.6, ps * 0.85, ps, ps * 0.26), pad);
            if (lvl && hash(i, p + 9) > 0.4) put(tOct(), px, py + ps, pz, 0, 0, 0, ps * 0.18, ps * 0.22, ps * 0.18, pc([0.78, 0.2, 0.42]));
          }
        } else {
          const sg = hash(i, 11) > 0.5 ? [0.56, 0.62, 0.48] : [0.62, 0.64, 0.5];
          const sage = (o, u, cu, n) => { const k = (0.66 + 0.34 * n.y) * (0.8 + 0.35 * hash(cu.x * 7e3, cu.z * 7e3 + cu.y * 5e3)) * (0.7 + 0.3 * smooth(0, 0.0012, u.y)); o[0] = sg[0] * k; o[1] = sg[1] * k; o[2] = sg[2] * k; };
          const ss = 0.0016 * sc;
          PB.put(tIco(0), mTRS(0, ss * 0.75, 0, 0, rot, 0, ss, ss * 0.8, ss * 0.9), sage, 0.4);
          PB.put(tIco(0), mTRS(ss * 0.9, ss * 0.55, ss * 0.35, 0, rot + 1, 0, ss * 0.7, ss * 0.6, ss * 0.7), sage, 0.4);
          if (!LOWQ) PB.put(tOct(), mTRS(-ss * 0.7, ss * 0.5, -ss * 0.45, 0, rot + 2, 0, ss * 0.6, ss * 0.55, ss * 0.6), sage, 0.3);
        }
      } else {
        // joshua-tree-like yucca
        const hT = 0.0135 * sc;
        PB.base.makeTranslation(x, y, z);
        const tk = pc([0.47, 0.41, 0.33], 0.003, 0, 0.12);
        limb(PB, [0, 0, 0], [0, hT * 0.55, 0], 0.0009 * sc, 0.0007 * sc, 4, tk, true, true);
        const ends = [[0, hT * 0.62, 0]];
        const nb = LOWQ ? 1 : 2;
        for (let b = 0; b < nb; b++) {
          const a = rot + b * 2.6 + hash(i, b);
          const e = [Math.cos(a) * hT * 0.28, hT * (0.82 + 0.14 * hash(b, i)), Math.sin(a) * hT * 0.28];
          limb(PB, [0, hT * 0.5, 0], e, 0.0006 * sc, 0.0004 * sc, 3, tk, true, true);
          ends.push(e);
        }
        if (nb === 2) ends.shift();
        const leaf = pc([0.42, 0.52, 0.3], 0, 0, 0.15);
        for (const e of ends) PB.put(tOct(), mTRS(e[0], e[1] + hT * 0.06, e[2], 0.3, rot, 0.2, hT * 0.16, hT * 0.2, hT * 0.16), leaf, 0.4);
      }
    });
    trunkG.dispose(); domeG.dispose(); armG.dispose(); capG.dispose();
  }
  const plantMesh = new T.Mesh(PB.geo(), matV);
  plantMesh.name = 'ww-plants';
  group.add(plantMesh);

  // ---------------------------------------------------------------- town, camp and range (one static mesh)
  const SB = new MB();
  const C = {
    wood: [0.56, 0.45, 0.34], woodD: [0.40, 0.31, 0.23], grey: [0.60, 0.57, 0.52], trim: [0.88, 0.82, 0.66],
    saloon: [0.58, 0.22, 0.17], store: [0.36, 0.52, 0.5], barn: [0.6, 0.23, 0.16], roof: [0.36, 0.30, 0.27],
    tin: [0.55, 0.55, 0.56], glass: [0.12, 0.15, 0.18], dark: [0.12, 0.09, 0.08], stone: [0.55, 0.5, 0.46],
    hay: [0.86, 0.72, 0.38], canvas: [0.92, 0.89, 0.8], iron: [0.2, 0.19, 0.19], water: [0.3, 0.45, 0.48],
  };
  const P = {};
  for (const k in C) P[k] = pc(C[k], 0.004, 0, 0.04);
  const roofPaint = (wallC) => (o, u, cu, n, w, nl) => {
    const c = Math.abs(nl.z) > 0.85 ? wallC : C.roof;
    const k = (0.86 + 0.14 * n.y) * (Math.abs(nl.z) > 0.85 ? 1 : 0.9 + 0.2 * hash(Math.floor(cu.z * 1500), Math.floor(cu.y * 3000)));
    o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
  };
  const pl = (B, x, y, z, w, h, ry, segs, paint) => B.put(tPlane(segs), mTRS(x, y, z, 0, ry, 0, w, h, 1), paint);
  function walls(B, W, D, h, fh, paint, front) {
    const sw = Math.max(2, Math.round(W / 0.0011)), sd = Math.max(2, Math.round(D / 0.0011));
    if (front) pl(B, 0, fh + h / 2, 0, W, h, 0, sw, paint);
    pl(B, 0, fh + h / 2, -D, W, h, PI, sw, paint);
    pl(B, -W / 2, fh + h / 2, -D / 2, D, h, -PI / 2, sd, paint);
    pl(B, W / 2, fh + h / 2, -D / 2, D, h, PI / 2, sd, paint);
  }
  function gable(B, y, D, W, rise, paint, zc) {
    B.put(tPrism(), mTRS(0, y + rise / 3, zc === undefined ? -D / 2 : zc, 0, 0, 0, W / 1.732, rise / 1.5, D), paint);
  }
  function windowAt(B, x, y, z, w, h) {
    bx(B, x, y, z, w + 0.0005, h + 0.0005, 0.0002, P.trim);
    bx(B, x, y, z + 0.0001, w, h, 0.0002, P.glass);
    bx(B, x, y, z + 0.00022, 0.00018, h, 0.0001, P.trim);
    bx(B, x, y, z + 0.00022, w, 0.00018, 0.0001, P.trim);
  }
  const smokeSrc = [];
  function buildStore(B, b) {
    const W = b.W, D = b.D, fh = 0.0008, h = 0.0095, ff = 0.0146;
    bx(B, 0, -0.0016, -D / 2 + 0.0002, W + 0.0004, 0.0048, D + 0.0006, P.stone);
    walls(B, W, D, h, fh, plank(C.grey, 0.006), false);
    gable(B, fh + h, D + 0.0006, W + 0.0008, 0.0032, roofPaint(C.grey));
    bx(B, 0, fh + ff / 2, 0.00035, W + 0.0006, ff, 0.0007, plank(C.store, 0.006));
    bx(B, 0, fh + ff + 0.0002, 0.0005, W + 0.0014, 0.0005, 0.0012, P.trim);
    bx(B, 0, fh + ff - 0.0026, 0.00078, W * 0.84, 0.0033, 0.00016, P.dark);
    bx(B, 0, fh + ff - 0.0026, 0.0009, W * 0.8, 0.0028, 0.00016, P.trim);
    bx(B, 0, fh + 0.0036, 0.00075, 0.003, 0.0072, 0.0002, P.trim);
    bx(B, 0, fh + 0.0034, 0.00085, 0.0025, 0.0067, 0.0002, P.woodD);
    for (const sx of [-1, 1]) windowAt(B, sx * W * 0.3, fh + 0.0044, 0.00085, 0.0032, 0.0036);
    bx(B, 0, fh + 0.0002, 0.0024, W + 0.0012, 0.0005, 0.0040, plank(C.wood, 0.002));
    for (const xx of [-W / 2 - 0.0002, -W / 6, W / 6, W / 2 + 0.0002]) bx(B, xx, fh + 0.0042, 0.0041, 0.00045, 0.0078, 0.00045, P.wood);
    bx(B, 0, fh + 0.0083, 0.0024, W + 0.0016, 0.0004, 0.0048, P.tin, 0, 0.12);
    // goods on the porch
    cy(B, -W * 0.36, fh + 0.0016, 0.0022, 0.0008, 0.0024, 8, (o, u, cu, n) => { const band = Math.abs(u.y - (fh + 0.0016)) > 0.0008; const c = band ? C.iron : C.woodD; const k = 0.86 + 0.14 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; });
    bx(B, W * 0.38, fh + 0.0011, 0.002, 0.0018, 0.0016, 0.0016, P.wood, 0.3);
    bx(B, W * 0.38, fh + 0.0025, 0.002, 0.0013, 0.0012, 0.0013, P.wood, -0.2);
    cy(B, W * 0.25, fh + h + 0.0028, -D * 0.72, 0.0003, 0.0058, 6, P.iron);
    smokeSrc.push([b, W * 0.25, fh + h + 0.006, -D * 0.72]);
  }
  function buildSaloon(B, b) {
    const W = b.W, D = b.D, fh = 0.0008, h = 0.0158, ff = 0.0196;
    bx(B, 0, -0.0016, -D / 2 + 0.0002, W + 0.0004, 0.0048, D + 0.0006, P.stone);
    walls(B, W, D, h, fh, plank(C.saloon, 0.006), false);
    gable(B, fh + h, D + 0.0006, W + 0.0006, 0.0022, roofPaint(C.saloon));
    bx(B, 0, fh + ff / 2, 0.00035, W + 0.0006, ff, 0.0007, plank(C.saloon, 0.006));
    bx(B, 0, fh + ff + 0.0011, 0.00035, W * 0.5, 0.0022, 0.0007, plank(C.saloon, 0.006));
    bx(B, 0, fh + ff + 0.0023, 0.0005, W * 0.56, 0.0004, 0.0011, P.trim);
    bx(B, 0, fh + ff + 0.0001, 0.0005, W + 0.0014, 0.0004, 0.0011, P.trim);
    bx(B, 0, fh + 0.0163, 0.00078, W * 0.88, 0.0036, 0.00016, P.dark);
    bx(B, 0, fh + 0.0163, 0.0009, W * 0.84, 0.0031, 0.00016, P.trim);
    // ground floor
    bx(B, 0, fh + 0.0036, 0.00075, 0.0036, 0.0074, 0.0002, P.trim);
    bx(B, 0, fh + 0.0034, 0.00085, 0.0031, 0.0068, 0.0002, P.dark);
    for (const sx of [-1, 1]) bx(B, sx * 0.00082, fh + 0.0036, 0.0013 + 0.0002, 0.0015, 0.0028, 0.00018, P.trim, sx * 0.45);
    for (const sx of [-1, 1]) windowAt(B, sx * W * 0.31, fh + 0.0044, 0.00085, 0.0038, 0.0040);
    for (const xx of [-W * 0.31, 0, W * 0.31]) windowAt(B, xx, fh + 0.0124, 0.00085, 0.0023, 0.0033);
    // balcony
    const by = fh + 0.0088;
    bx(B, 0, by, 0.0022, W + 0.0010, 0.0005, 0.0042, plank(C.wood, 0.002));
    for (const xx of [-W / 2 - 0.0002, -W / 6, W / 6, W / 2 + 0.0002]) bx(B, xx, by / 2, 0.0040, 0.0005, by, 0.0005, P.wood);
    bx(B, 0, by + 0.0029, 0.0041, W + 0.0008, 0.0003, 0.0003, P.trim);
    for (const sx of [-1, 1]) bx(B, sx * (W / 2 + 0.0002), by + 0.0029, 0.0022, 0.0003, 0.0003, 0.0038, P.trim);
    const nb = LOWQ ? 6 : 13;
    for (let i = 0; i <= nb; i++) bx(B, -W / 2 + (i / nb) * W, by + 0.0015, 0.0041, 0.00022, 0.0027, 0.00022, P.trim);
    bx(B, 0, fh + 0.0002, 0.0024, W + 0.0012, 0.0005, 0.0040, plank(C.wood, 0.002));
    cy(B, -W * 0.3, fh + h + 0.0024, -D * 0.78, 0.0004, 0.0052, 6, P.iron);
  }
  function buildTower(B) {
    const H0 = 0.0108, r = 0.0026;
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4, cx = Math.cos(a), cz = Math.sin(a);
      limb(B, [cx * r * 1.25, -0.002, cz * r * 1.25], [cx * r * 0.88, H0 + 0.0004, cz * r * 0.88], 0.00028, 0.00024, 4, P.woodD, true);
    }
    for (const yy of [0.003, 0.0072]) {
      const rr = r * lerp(1.22, 0.9, yy / H0);
      for (let i = 0; i < 4; i++) {
        const a0 = i * PI / 2 + PI / 4, a1 = a0 + PI / 2;
        limb(B, [Math.cos(a0) * rr, yy, Math.sin(a0) * rr], [Math.cos(a1) * rr, yy, Math.sin(a1) * rr], 0.00012, 0.00012, 3, P.woodD, true);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a0 = i * PI / 2 + PI / 4, a1 = a0 + PI / 2, r0 = r * 1.2, r1 = r * 0.92;
      limb(B, [Math.cos(a0) * r0, 0.0005, Math.sin(a0) * r0], [Math.cos(a1) * r1, 0.0068, Math.sin(a1) * r1], 0.0001, 0.0001, 3, P.woodD, true);
    }
    bx(B, 0, H0 + 0.0003, 0, r * 2.4, 0.0005, r * 2.4, P.woodD);
    B.put(tCyl(1, 1, 14, false, true), mTRS(0, H0 + 0.0032, 0, 0, 0, 0, 0.0038, 0.0054, 0.0038), (o, u, cu, n) => {
      const st_ = Math.floor((Math.atan2(cu.x, cu.z) + PI) / (TAU / 14));
      const hoop = Math.abs(u.y - (H0 + 0.0014)) < 0.00025 || Math.abs(u.y - (H0 + 0.005)) < 0.00025;
      const c = hoop ? C.iron : C.wood;
      const k = (0.86 + 0.14 * n.y) * (hoop ? 1 : 0.88 + 0.2 * hash(st_, 4));
      o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    });
    B.put(tCyl(0.05, 1, 14, false, true), mTRS(0, H0 + 0.0069, 0, 0, 0, 0, 0.0043, 0.0022, 0.0043), P.roof);
    limb(B, [0.0036, H0 + 0.0012, 0], [0.0052, H0 - 0.0012, 0], 0.00022, 0.00018, 4, P.iron, true);
  }
  function buildWindmill(B) {
    const Ht = 0.0168, r0 = 0.0024, r1 = 0.0005;
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4, cx = Math.cos(a), cz = Math.sin(a);
      limb(B, [cx * r0, -0.002, cz * r0], [cx * r1, Ht, cz * r1], 0.00016, 0.00012, 3, P.grey, true);
    }
    for (const yy of [0.004, 0.0085, 0.0128]) {
      const rr = lerp(r0, r1, (yy + 0.002) / (Ht + 0.002));
      for (let i = 0; i < 4; i++) {
        const a0 = i * PI / 2 + PI / 4, a1 = a0 + PI / 2;
        limb(B, [Math.cos(a0) * rr, yy, Math.sin(a0) * rr], [Math.cos(a1) * rr, yy, Math.sin(a1) * rr], 0.00008, 0.00008, 3, P.grey, true);
      }
    }
    bx(B, 0, Ht + 0.0003, 0, 0.0016, 0.0004, 0.0016, P.woodD);
    bx(B, 0, Ht + 0.0009, 0.0002, 0.0008, 0.0009, 0.0018, P.iron);
    limb(B, [0, Ht + 0.0009, -0.0004], [0, Ht + 0.0011, -0.0036], 0.0001, 0.0001, 3, P.iron, true);
    bx(B, 0, Ht + 0.0013, -0.0042, 0.0001, 0.0018, 0.0026, pc([0.82, 0.8, 0.76], 0, 0, 0));
    // stock tank and trough
    B.put(tCyl(1, 1, 12, false, true), mTRS(0.0042, 0.0004, 0.0004, 0, 0, 0, 0.0024, 0.0014, 0.0024), (o, u, cu, n) => { const top = n.y > 0.9; const c = top ? C.water : C.tin; const k = 0.86 + 0.14 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; });
    limb(B, [0, 0.0016, 0], [0.003, 0.0012, 0.0004], 0.00012, 0.00012, 3, P.iron, true);
  }
  function buildWagon(B) {
    const wheel = (x, z, r) => {
      B.put(tTor(3, 12), mTRS(x, r, z, 0, PI / 2, 0, r, r, r * 1.6), pc([0.32, 0.24, 0.18]));
      for (let s = 0; s < 6; s++) bx(B, x, r, z, 0.00012, r * 1.9, 0.00012, P.woodD, PI / 2, s * PI / 6);
      cy(B, x, r, z, r * 0.2, 0.0005, 6, P.iron, 0, PI / 2);
    };
    const bw = 0.0034, bl = 0.0076;
    for (const sx of [-1, 1]) { wheel(sx * (bw / 2 + 0.0004), -bl * 0.32, 0.0018); wheel(sx * (bw / 2 + 0.0004), bl * 0.32, 0.0014); }
    bx(B, 0, 0.0026, 0, bw, 0.0014, bl, plank(C.wood, 0, 0.0006));
    bx(B, 0, 0.0019, 0, bw * 0.9, 0.0002, bl * 0.96, P.woodD);
    const bonnet = (o, u, cu, n) => { const band = Math.abs(((cu.z / 0.0016) % 1 + 1) % 1 - 0.5) < 0.06; const c = band ? [0.82, 0.78, 0.68] : C.canvas; const k = 0.8 + 0.2 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; };
    const g = () => { const gg = new T.CylinderGeometry(1, 1, 1, 9, 1, true, PI / 2, PI); gg.rotateX(PI / 2); return gg; };
    const tb = ctpl('bonnet', g, true);
    B.put(tb, mTRS(0, 0.0033, 0, 0, 0, 0, bw * 0.56, bw * 0.75, bl * 0.86), bonnet);
    B.put(tb, mTRS(0, 0.0033, 0, 0, 0, 0, -bw * 0.54, bw * 0.73, bl * 0.86), pc([0.7, 0.66, 0.58]));
    limb(B, [0, 0.0018, bl / 2], [0, 0.0004, bl / 2 + 0.0055], 0.00018, 0.00014, 4, P.woodD, true);
    bx(B, 0, 0.0005, bl / 2 + 0.0052, 0.0026, 0.0002, 0.0002, P.woodD);
    cy(B, bw / 2 + 0.0004, 0.0028, 0.0002, 0.0006, 0.0014, 8, P.woodD);
  }
  function buildRail(B, len) {
    for (const sx of [-1, 1]) bx(B, sx * len / 2, 0.0016, 0, 0.0005, 0.0040, 0.0005, P.woodD);
    bx(B, 0, 0.0033, 0, len + 0.0006, 0.0004, 0.0004, P.wood);
  }
  function buildTrough(B) {
    bx(B, 0, 0.0007, 0, 0.0048, 0.0014, 0.0016, plank(C.woodD, 0.002, 0.0008));
    bx(B, 0, 0.00142, 0, 0.0042, 0.0001, 0.001, pc(C.water));
  }
  function buildBarrels(B) {
    const bp = (o, u, cu, n) => { const band = Math.abs(u.y - 0.0013) > 0.0008; const c = band ? C.iron : C.woodD; const k = 0.86 + 0.14 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; };
    cy(B, 0, 0.0013, 0, 0.0008, 0.0024, 8, bp);
    cy(B, 0.0015, 0.0013, -0.0008, 0.0008, 0.0024, 8, bp);
    bx(B, -0.0012, 0.0008, -0.0011, 0.0016, 0.0016, 0.0016, P.wood, 0.4);
  }
  const _bm = new T.Matrix4();
  for (const b of blds) {
    SB.base.copy(mTRS(b.x, b.y, b.z, 0, b.yaw, 0, 1, 1, 1));
    _bm.copy(SB.base);
    b.M = _bm.clone();
    if (b.type === 'store') buildStore(SB, b); else buildSaloon(SB, b);
  }
  let windmill = null;
  for (const p of props) {
    SB.base.copy(mTRS(p.x, p.y, p.z, 0, p.yaw, 0, 1, 1, 1));
    if (p.type === 'tower') buildTower(SB);
    else if (p.type === 'windmill') { buildWindmill(SB); windmill = p; }
    else if (p.type === 'wagon') buildWagon(SB);
    else if (p.type === 'rail') buildRail(SB, p.len);
    else if (p.type === 'trough') buildTrough(SB);
    else if (p.type === 'barrels') buildBarrels(SB);
  }
  // western saddles waiting on the hitched horses are part of the horses; plains camp
  const hide = [0.86, 0.78, 0.62];
  const tipiPal = [
    { b1: [0.55, 0.2, 0.15], tri: [0.2, 0.28, 0.45], top: [0.22, 0.17, 0.14] },
    { b1: [0.2, 0.27, 0.42], tri: [0.62, 0.42, 0.18], top: [0.2, 0.16, 0.13] },
    { b1: [0.25, 0.38, 0.28], tri: [0.58, 0.2, 0.16], top: [0.22, 0.17, 0.14] },
    { b1: [0.5, 0.3, 0.16], tri: [0.18, 0.18, 0.2], top: [0.2, 0.16, 0.13] },
  ];
  tipis.forEach((tp, ti) => {
    const pal = tipiPal[ti % tipiPal.length];
    SB.base.copy(mTRS(tp.x, tp.y, tp.z, 0, tp.yaw, 0, tp.s, tp.s, tp.s));
    const rB = 0.0047, hT = 0.0128;
    SB.put(tCyl(0.07, 1, 12, true, true, 5), mTRS(0, hT / 2, 0, 0, 0, 0, rB, hT, rB), (o, u, cu, n) => {
      const hf = cu.y / hT, ang = Math.atan2(cu.x, cu.z);
      const seg = Math.floor((ang + PI) / (TAU / 12));
      let c = hide;
      if (hf < 0.1) c = pal.b1;
      else if (hf > 0.19 && hf < 0.3) c = seg % 2 ? pal.tri : pal.b1;
      else if (hf > 0.5 && hf < 0.58 && seg % 3 === 0) c = pal.tri;
      else if (hf > 0.78) c = pal.top;
      if (Math.abs(ang) < 0.3 && hf < 0.34) c = [0.16, 0.12, 0.1];
      const k = (0.84 + 0.16 * n.y) * (0.72 + 0.28 * smooth(0, 0.25, hf)) * (0.95 + 0.08 * hash(seg, Math.floor(hf * 5)));
      o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    });
    const np = LOWQ ? 5 : 8;
    for (let i = 0; i < np; i++) {
      const a = i * TAU / np + 0.2;
      const b0 = [Math.sin(a) * rB * 0.92, 0, Math.cos(a) * rB * 0.92], ap = [0, hT * 0.96, 0];
      const e = [b0[0] + (ap[0] - b0[0]) * 1.24, b0[1] + (ap[1] - b0[1]) * 1.24, b0[2] + (ap[2] - b0[2]) * 1.24];
      limb(SB, [b0[0] * 0.8 + ap[0] * 0.2, hT * 0.2, b0[2] * 0.8 + ap[2] * 0.2], e, 0.00011, 0.00008, 3, pc([0.5, 0.4, 0.3]), true);
    }
    for (const sx of [-1, 1]) bx(SB, sx * 0.0011, hT * 0.86, 0.0007, 0.0016, 0.0024, 0.0001, pc(hide), sx * 0.5, -0.25, sx * 0.2);
  });
  // campfire, logs, drying rack, parfleche
  SB.base.makeTranslation(fire.x, fire.y - 0.0002, fire.z);
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9; SB.put(tDod(), mTRS(Math.cos(a) * 0.0016, 0.0002, Math.sin(a) * 0.0016, a, a, 0, 0.00048, 0.00034, 0.00048), pc([0.5, 0.46, 0.42], 0, 0, 0.15)); }
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.4; limb(SB, [Math.cos(a) * 0.0013, 0.0001, Math.sin(a) * 0.0013], [-Math.cos(a) * 0.0002, 0.0011, -Math.sin(a) * 0.0002], 0.0002, 0.00016, 5, (o, u, cu, n) => { const c = u.y > 0.0006 ? [0.16, 0.12, 0.1] : [0.42, 0.3, 0.2]; const k = 0.86 + 0.14 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; }, true); }
  for (const [a, d] of [[0.6, 0.0045], [2.6, 0.0046]]) {
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, tx = -Math.sin(a) * 0.0022, tz = Math.cos(a) * 0.0022;
    if (FREE(fire.x + cx, fire.z + cz)) limb(SB, [cx - tx, 0.0004, cz - tz], [cx + tx, 0.0004, cz + tz], 0.00042, 0.00038, 6, pc([0.45, 0.35, 0.26], 0, 0, 0.1), true);
  }
  if (rackP) {
    SB.base.makeTranslation(rackP[0], H(rackP[0], rackP[1]) - 0.0002, rackP[1]);
    const wd = pc([0.48, 0.38, 0.28]);
    for (const sx of [-1, 1]) limb(SB, [sx * 0.0024, -0.001, 0], [sx * 0.0024, 0.0052, 0], 0.00016, 0.00013, 4, wd, true);
    limb(SB, [-0.0027, 0.005, 0], [0.0027, 0.005, 0], 0.00012, 0.00012, 4, wd, true);
    bx(SB, -0.0011, 0.0036, 0, 0.0018, 0.0026, 0.0001, pc([0.8, 0.68, 0.5], 0, 0, 0.05), 0, 0, 0.05);
    bx(SB, 0.0012, 0.0038, 0, 0.0016, 0.0022, 0.0001, pc([0.72, 0.5, 0.36], 0, 0, 0.05), 0.2, 0, -0.04);
  }
  if (tipis.length) {
    const tp = tipis[0];
    const p = toW(tp.x, tp.z, tp.yaw, 0.0028, 0.0058);
    if (FREE(p[0], p[1])) {
      SB.base.copy(mTRS(p[0], H(p[0], p[1]), p[1], 0, tp.yaw + 0.4, 0, 1, 1, 1));
      const parf = (o, u, cu, n) => { const c = Math.abs(cu.x) < 0.0003 ? [0.55, 0.2, 0.15] : Math.abs(cu.x) < 0.0006 ? [0.2, 0.3, 0.5] : [0.88, 0.8, 0.62]; const k = 0.86 + 0.14 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; };
      bx(SB, 0, 0.0005, 0, 0.0022, 0.001, 0.0014, parf);
      bx(SB, 0.0003, 0.0014, 0.0001, 0.002, 0.0008, 0.0013, parf, 0.3);
    }
  }
  // straw targets
  const rings = [[0, 0.0011, [0.78, 0.16, 0.12]], [0.0011, 0.0021, [0.9, 0.86, 0.74]], [0.0021, 0.003, [0.2, 0.28, 0.45]], [0.003, 0.0038, [0.9, 0.86, 0.74]]];
  for (const tg of targets) {
    const yaw = Math.atan2(tg.nx, tg.nz);
    SB.base.copy(mTRS(tg.x, tg.y - 0.0002, tg.z, 0, yaw, 0, 1, 1, 1));
    const fy = tg.cy - tg.y + 0.0002;
    SB.put(tCyl(1, 1, 14, false, true), mTRS(0, fy, 0, PI / 2, 0, 0, tg.r, 0.0018, tg.r), pc(C.hay, 0, 0, 0.18));
    const faceZs = tg.two ? [0.00092, -0.00092] : [0.00092];
    for (const fz of faceZs) for (const [a, b, c] of rings) SB.put(tRing(a, b, 14), mTRS(0, fy, fz, 0, fz > 0 ? 0 : PI, 0, 1, 1, 1), pc(c));
    if (tg.two) { for (const sx of [-1, 1]) limb(SB, [sx * 0.0036, -0.001, 0], [sx * 0.0036, fy + 0.0032, 0], 0.00022, 0.00018, 4, pc(C.woodD), true); limb(SB, [-0.0040, fy + 0.0030, 0], [0.0040, fy + 0.0030, 0], 0.00016, 0.00016, 4, pc(C.woodD), true); }
    else for (const [lx, lz] of [[-0.0026, -0.0012], [0.0026, -0.0012], [0, -0.0034]]) limb(SB, [lx, -0.001, lz], [lx * 0.4, fy + 0.002, lz * 0.2 - 0.0012], 0.0002, 0.00016, 4, pc(C.woodD), true);
  }
  // shooting line stones
  for (const fs of footSpots) {
    SB.base.makeTranslation(fs.x, H(fs.x, fs.z) - 0.0002, fs.z);
    for (let i = -1; i <= 1; i += 2) SB.put(tDod(), mTRS(0.0016, 0.0002, i * 0.0022, 0, i, 0, 0.0005, 0.0003, 0.0005), pc([0.62, 0.58, 0.52]));
  }
  const staticMesh = new T.Mesh(SB.geo(), matV);
  staticMesh.name = 'ww-town-camp';
  group.add(staticMesh);

  // ---------------------------------------------------------------- shop signs (text, when a canvas is available)
  try {
    let cv = null;
    if (api.makeCanvas) { try { cv = api.makeCanvas(256, 128); } catch (e) { cv = null; } }
    if (!cv && typeof document !== 'undefined' && document.createElement) { cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; }
    const ctx = cv && cv.getContext ? cv.getContext('2d') : null;
    if (ctx && (store || saloon)) {
      ctx.fillStyle = '#e4d6b4'; ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#3a2418'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 44px Georgia, serif'; ctx.fillText('SALOON', 128, 32);
      ctx.fillStyle = '#23403c'; ctx.font = 'bold 30px Georgia, serif'; ctx.fillText('GENERAL STORE', 128, 96);
      ctx.fillStyle = '#7a1e16'; ctx.fillRect(0, 62, 256, 4);
      const tex = new T.CanvasTexture(cv); texs.push(tex);
      const pos = [], uv = [], nor = [];
      const quad = (b, w, h, y, z, v0, v1) => {
        const pts = [[-w / 2, y - h / 2], [w / 2, y - h / 2], [w / 2, y + h / 2], [-w / 2, y + h / 2]];
        const uvs = [[0.02, v0], [0.98, v0], [0.98, v1], [0.02, v1]];
        for (const idx of [0, 1, 2, 0, 2, 3]) {
          _v.set(pts[idx][0], pts[idx][1], z).applyMatrix4(b.M);
          pos.push(_v.x, _v.y, _v.z); uv.push(uvs[idx][0], uvs[idx][1]);
          _n.set(0, 0, 1).transformDirection(b.M); nor.push(_n.x, _n.y, _n.z);
        }
      };
      if (saloon) quad(saloon, saloon.W * 0.8, 0.0027, 0.0008 + 0.0163, 0.00102, 0.52, 0.98);
      if (store) quad(store, store.W * 0.76, 0.0024, 0.0008 + 0.0146 - 0.0026, 0.00102, 0.02, 0.48);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
      geos.push(g);
      const m = new T.MeshLambertMaterial({ map: tex }); mats.push(m);
      const sm = new T.Mesh(g, m); sm.name = 'ww-signs'; group.add(sm);
    }
  } catch (e) { /* signs are optional */ }

  // ---------------------------------------------------------------- windmill wheel
  let wheel = null;
  if (windmill) {
    const WB = new MB();
    const nbl = LOWQ ? 10 : 16;
    for (let i = 0; i < nbl; i++) {
      const a = i * TAU / nbl;
      WB.put(tBox(), mTRS(Math.cos(a) * 0.00225, Math.sin(a) * 0.00225, 0, 0, 0.45, a, 0.0021, 0.00075, 0.00007), pc([0.84, 0.82, 0.78]));
    }
    WB.put(tTor(3, 24), mTRS(0, 0, 0, 0, 0, 0, 0.0033, 0.0033, 0.0006), pc([0.5, 0.48, 0.46]));
    WB.put(tTor(3, 16), mTRS(0, 0, 0, 0, 0, 0, 0.0012, 0.0012, 0.0006), pc([0.5, 0.48, 0.46]));
    WB.put(tCyl(1, 1, 6, false, true), mTRS(0, 0, 0, PI / 2, 0, 0, 0.0003, 0.0006, 0.0003), pc(C.iron));
    wheel = new T.Mesh(WB.geo(), matV2);
    wheel.name = 'ww-windmill-wheel';
    wheel.rotation.order = 'YXZ';
    const hp = toW(windmill.x, windmill.z, windmill.yaw, 0, 0.0014);
    wheel.position.set(hp[0], windmill.y + 0.0168 + 0.0009, hp[1]);
    wheel.rotation.y = windmill.yaw;
    group.add(wheel);
  }

  // ---------------------------------------------------------------- campfire flame
  const FB = new MB();
  const flameP = (o, u) => { const f = clamp(u.y / 0.0034, 0, 1); o[0] = 1; o[1] = lerp(0.88, 0.32, f); o[2] = lerp(0.45, 0.04, f); };
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3; FB.put(tCone(5, false), mTRS(Math.cos(a) * 0.0004, 0.0015 - i * 0.0002, Math.sin(a) * 0.0004, (i - 1) * 0.15, 0, (i - 1) * 0.2, 0.0007, 0.003 - i * 0.0004, 0.0007), flameP); }
  FB.put(tCone(5, false), mTRS(0, 0.0012, 0, 0, 0.6, 0, 0.0005, 0.0022, 0.0005), (o) => { o[0] = 1; o[1] = 0.95; o[2] = 0.7; });
  const flame = new T.Mesh(FB.geo(), matFlame);
  flame.name = 'ww-flame';
  flame.position.set(fire.x, fire.y, fire.z);
  group.add(flame);
  smokeSrc.push([null, fire.x, fire.y + 0.004, fire.z]);

  // ---------------------------------------------------------------- horse parts
  const coat = (o, u, cu, n) => { const k = (0.74 + 0.26 * smooth(-0.7, 0.8, n.y)); o[0] = o[1] = o[2] = k; };
  const maneC = [0.15, 0.11, 0.09];
  const darkP = pc(maneC);
  const hoofP = pc([0.22, 0.2, 0.18]);
  function horseBodyGeo() {
    const B = new MB(K);
    ell(B, [0, 1.17, 0], [0.30, 0.33, 0.62], 9, 6, coat);
    ell(B, [0, 1.22, -0.5], [0.31, 0.35, 0.40], 8, 5, coat);
    ell(B, [0, 1.21, 0.5], [0.27, 0.34, 0.36], 8, 5, coat);
    ell(B, [0, 1.36, 0.36], [0.15, 0.18, 0.3], 7, 5, coat);
    return B.geo();
  }
  function horseHeadGeo() {
    const B = new MB(K);
    limb(B, [0, -0.08, -0.06], [0, 0.52, 0.42], 0.27, 0.15, 8, coat);
    ell(B, [0, 0.56, 0.47], [0.11, 0.14, 0.15], 7, 5, coat);
    limb(B, [0, 0.62, 0.5], [0, 0.26, 0.8], 0.125, 0.08, 7, (o, u, cu, n) => { const f = smooth(0.4, 0.3, u.y); const k = 0.74 + 0.26 * smooth(-0.7, 0.8, n.y); o[0] = o[1] = o[2] = k * (1 - 0.45 * f); });
    ell(B, [0, 0.26, 0.8], [0.085, 0.08, 0.09], 6, 4, pc([0.36, 0.33, 0.32]));
    for (const sx of [-1, 1]) limb(B, [sx * 0.055, 0.66, 0.46], [sx * 0.08, 0.80, 0.42], 0.035, 0.008, 4, coat, true);
    // mane along the top of the neck
    B.put(tBox(), mTRS(0, 0.22 + 0.625 * 0.17, 0.18 - 0.78 * 0.17, 0.675, 0, 0, 0.05, 0.7, 0.09), darkP);
    B.put(tBox(), mTRS(0, 0.64, 0.56, 0.5, 0, 0, 0.06, 0.1, 0.05), darkP);
    return B.geo();
  }
  function legUpperGeo() {
    const B = new MB(K);
    limb(B, [0, 0.03, 0], [0, -0.55, 0], 0.1, 0.06, 6, coat, false, true);
    ell(B, [0, -0.53, 0.0], [0.065, 0.075, 0.07], 5, 3, coat);
    return B.geo();
  }
  function legLowerGeo() {
    const B = new MB(K);
    const lowP = (o, u, cu, n) => { const k = (0.74 + 0.26 * smooth(-0.7, 0.8, n.y)) * 0.82; o[0] = o[1] = o[2] = k; };
    limb(B, [0, 0.01, 0], [0, -0.43, 0.01], 0.052, 0.045, 5, lowP, false, true);
    limb(B, [0, -0.43, 0.01], [0, -0.47, 0.04], 0.05, 0.045, 5, lowP, false, true);
    limb(B, [0, -0.46, 0.04], [0, -0.52, 0.055], 0.055, 0.07, 6, hoofP, true);
    return B.geo();
  }
  function tailGeo() {
    const B = new MB(K);
    limb(B, [0, 0, 0], [0, -0.16, -0.12], 0.06, 0.05, 5, coat);
    B.put(tCyl(0.04, 0.095, 6, false, false), (() => { _d.set(0, -0.7, -0.12).normalize(); _q.setFromUnitVectors(DOWNV, _d); return _mm.compose(_p.set(0, -0.48, -0.19), _q, _s.set(0.65, 0.74, 1)); })(), (o, u, cu, n) => { const k = 0.8 + 0.2 * n.y; o[0] = maneC[0] * k * 1.2; o[1] = maneC[1] * k * 1.2; o[2] = maneC[2] * k * 1.2; });
    return B.geo();
  }
  const HIPS = [[0.15, 1.02, 0.52], [-0.15, 1.02, 0.52], [0.16, 1.05, -0.55], [-0.16, 1.05, -0.55]];
  const WALKO = [0.25, 0.75, 0.0, 0.5], CANTO = [0.33, 0.62, 0.0, 0.33];

  // ---------------------------------------------------------------- riders
  function hatTpl(style) {
    const key = 'hat' + style;
    const pts = style === 1
      ? [[0.12, -0.02], [0.3, -0.03], [0.38, 0.02], [0.4, 0.07], [0.36, 0.035], [0.3, 0.015], [0.13, 0.02], [0.12, 0.13], [0.09, 0.24], [0.05, 0.265], [0.0, 0.27]]
      : [[0.11, -0.008], [0.22, -0.012], [0.27, 0.025], [0.28, 0.05], [0.24, 0.026], [0.12, 0.028], [0.118, 0.11], [0.11, 0.175], [0.075, 0.19], [0.035, 0.168], [0.0, 0.17]];
    return ctpl(key, () => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), 10), false);
  }
  const blanketPaint = (a, b) => (o, u, cu, n) => { const s = Math.floor((cu.z + 1) * 9) % 3; const c = s === 0 ? a : s === 1 ? b : [0.88, 0.84, 0.74]; const k = 0.82 + 0.18 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; };
  function cowboyGeo(cfg) {
    const B = new MB(K);
    const L = pc(cfg.leather), D = pc(cfg.pants), S = pc(cfg.skin), V = pc(cfg.vest), SH = pc(cfg.shirt), BT = pc(cfg.boots), BD = pc(cfg.band), DK = pc([0.12, 0.1, 0.09]), GL = pc(cfg.glove), HR = pc(cfg.hair);
    ell(B, [0, 1.47, -0.03], [0.34, 0.07, 0.42], 10, 4, blanketPaint(cfg.blanket[0], cfg.blanket[1]));
    ell(B, [0, 1.535, -0.05], [0.2, 0.06, 0.3], 8, 4, L);
    ell(B, [0, 1.6, -0.31], [0.18, 0.09, 0.05], 8, 3, L);
    limb(B, [0, 1.5, 0.2], [0, 1.66, 0.24], 0.045, 0.03, 6, L);
    ell(B, [0, 1.67, 0.245], [0.05, 0.02, 0.05], 6, 2, L);
    for (const s of [1, -1]) {
      bx(B, s * 0.305, 1.3, 0.02, 0.025, 0.36, 0.22, L);
      bx(B, s * 0.31, 0.97, 0.15, 0.07, 0.04, 0.12, DK);
    }
    if (!cfg.lasso) B.put(tTor(4, 10), mTRS(0.15, 1.5, 0.2, 0, PI / 2, 0, 0.09, 0.09, 0.12), pc([0.72, 0.62, 0.42]));
    for (const s of [1, -1]) {
      limb(B, [s * 0.1, 1.63, -0.04], [s * 0.27, 1.42, 0.18], 0.08, 0.07, 6, D);
      ell(B, [s * 0.27, 1.42, 0.18], [0.075, 0.075, 0.075], 6, 4, D);
      limb(B, [s * 0.27, 1.42, 0.18], [s * 0.305, 1.12, 0.12], 0.066, 0.058, 6, D);
      limb(B, [s * 0.305, 1.17, 0.13], [s * 0.31, 0.99, 0.12], 0.066, 0.06, 6, BT);
      bx(B, s * 0.31, 0.975, 0.17, 0.085, 0.06, 0.2, BT);
    }
    ell(B, [0, 1.64, -0.07], [0.17, 0.11, 0.14], 8, 5, D);
    limb(B, [0, 1.67, -0.07], [0, 1.73, -0.07], 0.158, 0.158, 10, DK);
    bx(B, 0, 1.70, 0.085, 0.06, 0.04, 0.02, pc([0.85, 0.72, 0.36]));
    ell(B, [0, 1.9, -0.06], [0.165, 0.24, 0.12], 9, 6, SH);
    ell(B, [0, 1.87, -0.065], [0.175, 0.2, 0.128], 9, 6, V);
    ell(B, [0, 2.05, -0.06], [0.215, 0.075, 0.115], 8, 4, SH);
    for (const s of [1, -1]) {
      if (cfg.lasso && s === -1) {
        limb(B, [-0.21, 2.04, -0.06], [-0.3, 2.28, -0.02], 0.055, 0.05, 6, SH);
        limb(B, [-0.3, 2.28, -0.02], [-0.22, 2.52, 0.0], 0.05, 0.042, 6, SH);
        ell(B, [-0.21, 2.56, 0.0], [0.045, 0.05, 0.05], 6, 4, GL);
      } else {
        limb(B, [s * 0.21, 2.04, -0.06], [s * 0.25, 1.82, 0.05], 0.055, 0.05, 6, SH);
        limb(B, [s * 0.25, 1.82, 0.05], [s * 0.1, 1.74, 0.25], 0.05, 0.042, 6, SH);
        ell(B, [s * 0.09, 1.73, 0.28], [0.045, 0.05, 0.05], 6, 4, GL);
      }
    }
    if (cfg.lasso) B.put(tTor(4, 10), mTRS(0.09, 1.74, 0.28, 0, PI / 2, 0.4, 0.08, 0.08, 0.1), pc([0.72, 0.62, 0.42]));
    limb(B, [0, 2.08, -0.06], [0, 2.2, -0.05], 0.055, 0.052, 6, S);
    limb(B, [0, 2.1, -0.06], [0, 2.16, -0.055], 0.072, 0.07, 8, BD);
    limb(B, [0, 2.13, 0.03], [0, 2.02, 0.065], 0.065, 0.004, 3, BD, true);
    ell(B, [0, 2.3, -0.04], [0.105, 0.125, 0.115], 8, 6, S);
    ell(B, [0, 2.28, 0.075], [0.025, 0.035, 0.03], 4, 3, S);
    for (const s of [1, -1]) ell(B, [s * 0.105, 2.3, -0.045], [0.02, 0.04, 0.03], 4, 3, S);
    ell(B, [0, 2.33, -0.075], [0.108, 0.1, 0.1], 7, 4, HR);
    if (cfg.moustache) bx(B, 0, 2.245, 0.086, 0.07, 0.018, 0.02, HR);
    const hc = cfg.hat, hb = cfg.hatBand;
    B.put(hatTpl(cfg.hatStyle), mTRS(0, 2.37, -0.04, -0.07, 0, 0, 1, 1, 1), (o, u, cu, n) => {
      const band = u.y > 2.395 && u.y < 2.43 && Math.hypot(u.x, u.z + 0.04) < 0.14;
      const c = band ? hb : hc; const k = 0.8 + 0.2 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    });
    return B.geo();
  }
  const beadP = (a, b) => (o, u, cu, n) => { const s = Math.floor(cu.x * 60 + 100) % 2; const c = s ? a : b; const k = 0.86 + 0.14 * n.y; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; };
  function nativeUpper(B, cfg, y0, z0) {
    // torso, head, hair and quiver; y0 = hip height of the figure, z0 = forward offset
    const S = pc(cfg.skin), SH = pc(cfg.shirt), HR = pc([0.07, 0.06, 0.06]), BEAD = beadP([0.2, 0.36, 0.62], [0.9, 0.88, 0.82]);
    ell(B, [0, y0 + 0.26, z0], [0.165, 0.25, 0.12], 9, 6, SH);
    limb(B, [0, y0 + 0.02, z0], [0, y0 + 0.07, z0], 0.16, 0.16, 10, pc(cfg.sash));
    // fringe along the shirt hem and a beaded strip across the shoulders
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; bx(B, Math.sin(a) * 0.16, y0 + 0.03, z0 + Math.cos(a) * 0.12, 0.022, 0.08, 0.008, pc([cfg.shirt[0] * 0.85, cfg.shirt[1] * 0.85, cfg.shirt[2] * 0.85]), a); }
    ell(B, [0, y0 + 0.43, z0], [0.215, 0.075, 0.115], 8, 4, SH);
    bx(B, 0, y0 + 0.43, z0 + 0.1, 0.3, 0.035, 0.03, BEAD);
    limb(B, [0, y0 + 0.45, z0], [0, y0 + 0.57, z0 + 0.01], 0.055, 0.052, 6, S);
    ell(B, [0, y0 + 0.66, z0 + 0.01], [0.105, 0.125, 0.115], 8, 6, S);
    ell(B, [0, y0 + 0.64, z0 + 0.12], [0.025, 0.035, 0.03], 4, 3, S);
    for (const s of [1, -1]) ell(B, [s * 0.105, y0 + 0.66, z0 + 0.005], [0.02, 0.04, 0.03], 4, 3, S);
    ell(B, [0, y0 + 0.705, z0 - 0.02], [0.115, 0.1, 0.12], 8, 4, HR);
    if (cfg.braids) {
      for (const s of [1, -1]) {
        limb(B, [s * 0.1, y0 + 0.64, z0 + 0.02], [s * 0.11, y0 + 0.36, z0 + 0.07], 0.028, 0.024, 4, HR);
        limb(B, [s * 0.11, y0 + 0.4, z0 + 0.065], [s * 0.112, y0 + 0.33, z0 + 0.075], 0.031, 0.029, 4, pc(cfg.wrap));
      }
      bx(B, 0, y0 + 0.62, z0 - 0.1, 0.18, 0.12, 0.04, HR);
    } else {
      bx(B, 0, y0 + 0.52, z0 - 0.1, 0.19, 0.3, 0.05, HR, 0, -0.08);
      B.put(tBox(), mTRS(0.02, y0 + 0.8, z0 - 0.12, -0.35, 0, 0.25, 0.02, 0.17, 0.045), (o, u) => { const top = u.y > y0 + 0.85; const c = top ? [0.2, 0.17, 0.15] : [0.94, 0.92, 0.88]; o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; });
    }
    // quiver across the back, mouth by the right shoulder
    limb(B, [0.13, y0 + 0.08, z0 - 0.17], [-0.13, y0 + 0.6, z0 - 0.16], 0.06, 0.065, 6, pc(cfg.quiver));
    for (let i = 0; i < 3; i++) limb(B, [-0.12 + i * 0.03, y0 + 0.6, z0 - 0.16], [-0.15 + i * 0.03, y0 + 0.73, z0 - 0.16 + i * 0.01], 0.022, 0.006, 3, pc([0.9, 0.88, 0.84]), true);
  }
  function nativeRiderGeo(cfg) {
    const B = new MB(K);
    ell(B, [0, 1.48, -0.05], [0.35, 0.06, 0.38], 10, 4, blanketPaint([0.6, 0.18, 0.13], [0.14, 0.14, 0.16]));
    const LG = pc(cfg.legs), MC = beadP([0.55, 0.42, 0.3], [0.2, 0.36, 0.62]);
    for (const s of [1, -1]) {
      limb(B, [s * 0.1, 1.6, -0.06], [s * 0.28, 1.42, 0.16], 0.08, 0.07, 6, LG);
      ell(B, [s * 0.28, 1.42, 0.16], [0.075, 0.075, 0.075], 6, 4, LG);
      limb(B, [s * 0.28, 1.42, 0.16], [s * 0.31, 1.08, 0.04], 0.066, 0.056, 6, LG);
      for (let i = 0; i < 3; i++) bx(B, s * 0.35, 1.35 - i * 0.1, 0.12 - i * 0.03, 0.012, 0.09, 0.02, pc([cfg.legs[0] * 0.8, cfg.legs[1] * 0.8, cfg.legs[2] * 0.8]));
      ell(B, [s * 0.31, 1.04, 0.08], [0.06, 0.05, 0.12], 6, 4, MC);
    }
    ell(B, [0, 1.62, -0.07], [0.17, 0.1, 0.14], 8, 5, LG);
    nativeUpper(B, cfg, 1.62, -0.06);
    return B.geo();
  }
  function nativeStandGeo(cfg) {
    const B = new MB(K);
    const LG = pc(cfg.legs), MC = beadP([0.55, 0.42, 0.3], [0.2, 0.36, 0.62]);
    for (const s of [1, -1]) {
      limb(B, [s * 0.1, 0.95, 0], [s * 0.13, 0.5, 0.01], 0.08, 0.065, 6, LG);
      limb(B, [s * 0.13, 0.5, 0.01], [s * 0.14, 0.08, -0.01], 0.062, 0.05, 6, LG);
      for (let i = 0; i < 3; i++) bx(B, s * 0.19, 0.42 - i * 0.12, 0.0, 0.012, 0.1, 0.02, pc([cfg.legs[0] * 0.8, cfg.legs[1] * 0.8, cfg.legs[2] * 0.8]));
      ell(B, [s * 0.14, 0.05, 0.04], [0.065, 0.05, 0.13], 6, 4, MC);
    }
    ell(B, [0, 0.98, 0], [0.17, 0.1, 0.13], 8, 5, LG);
    bx(B, 0, 0.8, 0.13, 0.18, 0.32, 0.02, pc(cfg.cloth));
    bx(B, 0, 0.8, -0.13, 0.18, 0.32, 0.02, pc(cfg.cloth));
    nativeUpper(B, cfg, 0.98, 0);
    return B.geo();
  }
  function armUGeo() {
    const B = new MB(K);
    limb(B, [0, 0.02, 0], [0, -0.31, 0], 0.058, 0.048, 6, pc([0.83, 0.73, 0.55]));
    bx(B, 0.045, -0.16, -0.03, 0.012, 0.26, 0.03, pc([0.62, 0.48, 0.32]));
    return B.geo();
  }
  function armFGeo() {
    const B = new MB(K);
    limb(B, [0, 0.01, 0], [0, -0.25, 0], 0.047, 0.04, 6, pc([0.83, 0.73, 0.55]));
    limb(B, [0, -0.2, 0], [0, -0.245, 0], 0.046, 0.046, 6, beadP([0.2, 0.36, 0.62], [0.9, 0.88, 0.82]));
    ell(B, [0, -0.29, 0], [0.04, 0.055, 0.035], 5, 4, pc([0.62, 0.42, 0.3]));
    return B.geo();
  }
  function bowGeo() {
    const B = new MB(K);
    const curve = new T.CatmullRomCurve3([[0, -0.6, -0.12], [0, -0.46, -0.05], [0, -0.22, -0.005], [0, 0, 0], [0, 0.22, -0.005], [0, 0.46, -0.05], [0, 0.6, -0.12]].map((p) => new T.Vector3(p[0], p[1], p[2])));
    const tg = new T.TubeGeometry(curve, 10, 0.017, 3, false);
    B.put(tpl(tg, true), new T.Matrix4(), pc([0.55, 0.36, 0.2], 0, 0, 0.1));
    limb(B, [0, -0.07, 0], [0, 0.07, 0], 0.024, 0.024, 5, pc([0.6, 0.18, 0.13]), true);
    return B.geo();
  }
  function arrowGeo() {
    const B = new MB(KA);
    limb(B, [0, 0, -0.38], [0, 0, 0.34], 0.012, 0.012, 3, pc([0.78, 0.64, 0.42]), true);
    limb(B, [0, 0, 0.33], [0, 0, 0.42], 0.026, 0.002, 3, pc([0.32, 0.3, 0.3]), true);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3;
      B.put(tBox(), mTRS(Math.cos(a) * 0.022, Math.sin(a) * 0.022, -0.3, 0, 0, a, 0.036, 0.004, 0.13), pc(i === 0 ? [0.72, 0.18, 0.13] : [0.92, 0.9, 0.86]));
    }
    return B.geo();
  }

  // ---------------------------------------------------------------- cattle parts (longhorns)
  const hideP = (o, u, cu, n) => {
    const pt = fbm(cu.x * 9 + 2, cu.z * 7 + cu.y * 5) > 0.55 ? 1 : 0.72;
    const k = (0.74 + 0.26 * smooth(-0.7, 0.8, n.y)) * pt;
    o[0] = o[1] = o[2] = k;
  };
  function cowBodyGeo() {
    const B = new MB(K);
    ell(B, [0, 1.0, 0], [0.32, 0.33, 0.68], 9, 6, hideP);
    ell(B, [0, 1.1, 0.42], [0.29, 0.31, 0.32], 7, 5, hideP);
    ell(B, [0, 1.04, -0.5], [0.29, 0.3, 0.3], 7, 5, hideP);
    limb(B, [0, 1.2, -0.78], [0, 0.6, -0.86], 0.03, 0.022, 4, hideP);
    ell(B, [0, 0.56, -0.86], [0.05, 0.09, 0.05], 4, 3, pc([0.18, 0.14, 0.12]));
    return B.geo();
  }
  function cowHeadGeo() {
    const B = new MB(K);
    limb(B, [0, -0.04, -0.06], [0, 0.04, 0.3], 0.22, 0.15, 7, hideP);
    limb(B, [0, 0.1, 0.3], [0, -0.22, 0.6], 0.13, 0.1, 7, hideP);
    ell(B, [0, -0.23, 0.61], [0.1, 0.08, 0.08], 6, 4, pc([0.4, 0.33, 0.32]));
    for (const s of [1, -1]) {
      ell(B, [s * 0.14, 0.06, 0.32], [0.08, 0.03, 0.045], 5, 3, hideP, false, 0, 0, s * 0.2);
      const horn = pc([0.88, 0.84, 0.72]);
      const tip = pc([0.3, 0.26, 0.22]);
      limb(B, [s * 0.06, 0.16, 0.36], [s * 0.36, 0.17, 0.4], 0.045, 0.035, 5, horn);
      limb(B, [s * 0.36, 0.17, 0.4], [s * 0.62, 0.26, 0.45], 0.035, 0.024, 5, horn);
      limb(B, [s * 0.62, 0.26, 0.45], [s * 0.74, 0.42, 0.5], 0.024, 0.006, 4, tip);
    }
    return B.geo();
  }
  function cowLegGeo() {
    const B = new MB(K);
    limb(B, [0, 0.03, 0], [0, -0.78, 0], 0.09, 0.05, 6, hideP);
    limb(B, [0, -0.76, 0.01], [0, -0.84, 0.03], 0.05, 0.06, 5, hoofP, true);
    return B.geo();
  }
  const COWHIPS = [[0.17, 0.84, 0.48], [-0.17, 0.84, 0.48], [0.17, 0.86, -0.5], [-0.17, 0.86, -0.5]];

  // ---------------------------------------------------------------- region masks for walkers
  const gC = new Uint8Array(GW * GH);
  {
    const rc = 1;
    for (let j = rc; j < GH - rc; j++) for (let i = rc; i < GW - rc; i++) {
      let ok = 1;
      for (let dj = -rc; dj <= rc && ok; dj++) for (let di = -rc; di <= rc; di++) {
        if (di * di + dj * dj > 2.1) continue;
        const k = (j + dj) * GW + i + di;
        if (!gF[k] || gB[k]) { ok = 0; break; }
      }
      gC[j * GW + i] = ok;
    }
  }
  function region(sx, sz, pred) {
    const mask = new Uint8Array(GW * GH);
    let k0 = cellOf(sx, sz);
    if (k0 < 0) return { mask, cells: [] };
    if (!gC[k0]) {
      let best = -1, bd = 1e9;
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i; if (!gC[k]) continue; const d = (GX0 + i * GS - sx) ** 2 + (GZ0 + j * GS - sz) ** 2; if (d < bd) { bd = d; best = k; } }
      if (best < 0 || bd > 0.012 * 0.012) return { mask, cells: [] };
      k0 = best;
    }
    const stack = [k0]; mask[k0] = 2;
    while (stack.length) {
      const k = stack.pop(), i = k % GW, j = (k / GW) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
        const kk = jj * GW + ii; if (mask[kk] || !gC[kk]) continue; mask[kk] = 2; stack.push(kk);
      }
    }
    const cells = [];
    for (let k = 0; k < mask.length; k++) {
      if (!mask[k]) continue;
      const x = GX0 + (k % GW) * GS, z = GZ0 + ((k / GW) | 0) * GS;
      if (pred && !pred(x, z)) { mask[k] = 0; continue; }
      mask[k] = 1;
    }
    // keep the largest connected piece
    const lab = new Int32Array(GW * GH); let best = 0, bestN = 0, nl = 0;
    for (let k = 0; k < mask.length; k++) {
      if (mask[k] !== 1 || lab[k]) continue;
      nl++; let n = 0; const st2 = [k]; lab[k] = nl;
      while (st2.length) {
        const c = st2.pop(); n++; const i = c % GW, j = (c / GW) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GW || jj >= GH) continue;
          const kk = jj * GW + ii; if (mask[kk] !== 1 || lab[kk]) continue; lab[kk] = nl; st2.push(kk);
        }
      }
      if (n > bestN) { bestN = n; best = nl; }
    }
    for (let k = 0; k < mask.length; k++) if (mask[k] === 1) { if (lab[k] === best) cells.push(k); else mask[k] = 0; }
    return { mask, cells };
  }
  const regTown = region(-0.118, 0.122);
  const regPasture = region(-0.13, 0.114, (x, z) => streetT(x, z) < 0.034 && streetN(x, z) > -0.012 && streetN(x, z) < 0.019);
  const regStreet = region(-0.104, 0.133, (x, z) => streetT(x, z) > 0.014);
  const regCamp = region(0.03, 0.176, (x, z) => Math.hypot(x - fire.x, z - fire.z) > 0.0065);
  const cellXZ = (k) => [GX0 + (k % GW) * GS, GZ0 + ((k / GW) | 0) * GS];
  const okAt = (mask, x, z) => { const k = cellOf(x, z); return k >= 0 && mask[k] === 1 && FREE(x, z); };
  function lineClear(mask, x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 0.0012));
    for (let i = 1; i <= n; i++) { const k = cellOf(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (k < 0 || mask[k] !== 1) return false; }
    return true;
  }

  // ---------------------------------------------------------------- characters
  const tints = { bay: [0.58, 0.35, 0.21], chestnut: [0.7, 0.4, 0.22], palomino: [0.9, 0.74, 0.48], dun: [0.76, 0.63, 0.45], grey: [0.86, 0.85, 0.83], black: [0.24, 0.21, 0.2], buck: [0.82, 0.64, 0.4], paint: [0.9, 0.86, 0.8] };
  const horses = [];
  const walkers = [];
  function newWalker(o) {
    const w = Object.assign({ v: 0, vt: 0, tx: null, tz: null, wait: 0.5 + urnd() * 2, p: urnd(), amp: 0, gait: 0, headA: 0, headT: 0, headY: 0, seed: urnd() * 100, grazing: false, M: new T.Matrix4(), fails: 0 }, o);
    walkers.push(w); return w;
  }
  function spawnIn(reg, avoid, minSep) {
    for (let tries = 0; tries < 200; tries++) {
      const k = reg.cells[(rnd() * reg.cells.length) | 0];
      if (k === undefined) return null;
      const [x, z] = cellXZ(k);
      if (!FREE(x, z)) continue;
      if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < minSep)) continue;
      return [x, z];
    }
    return null;
  }
  const townFolk = [];
  // cowboys
  const cowboyCfg = [
    { vest: [0.42, 0.28, 0.18], shirt: [0.4, 0.52, 0.72], hat: [0.72, 0.6, 0.42], hatBand: [0.3, 0.2, 0.14], band: [0.74, 0.16, 0.12], pants: [0.26, 0.33, 0.5], skin: [0.88, 0.68, 0.54], boots: [0.36, 0.24, 0.16], glove: [0.62, 0.46, 0.3], hair: [0.36, 0.24, 0.14], leather: [0.5, 0.33, 0.2], blanket: [[0.66, 0.2, 0.14], [0.2, 0.26, 0.4]], hatStyle: 0, tint: 'bay', moustache: false },
    { vest: [0.16, 0.15, 0.15], shirt: [0.88, 0.86, 0.8], hat: [0.14, 0.13, 0.13], hatBand: [0.6, 0.5, 0.32], band: [0.22, 0.32, 0.62], pants: [0.42, 0.32, 0.22], skin: [0.42, 0.28, 0.2], boots: [0.2, 0.14, 0.1], glove: [0.5, 0.36, 0.24], hair: [0.08, 0.07, 0.07], leather: [0.36, 0.22, 0.13], blanket: [[0.2, 0.34, 0.3], [0.7, 0.6, 0.4]], hatStyle: 0, tint: 'grey', moustache: false },
    { vest: [0.48, 0.47, 0.44], shirt: [0.68, 0.24, 0.18], hat: [0.48, 0.34, 0.22], hatBand: [0.82, 0.68, 0.36], band: [0.88, 0.68, 0.22], pants: [0.6, 0.52, 0.38], skin: [0.72, 0.52, 0.38], boots: [0.32, 0.2, 0.13], glove: [0.55, 0.4, 0.26], hair: [0.1, 0.08, 0.07], leather: [0.44, 0.27, 0.16], blanket: [[0.7, 0.5, 0.18], [0.5, 0.16, 0.12]], hatStyle: 1, tint: 'palomino', moustache: true, lasso: true },
    { vest: [0.3, 0.38, 0.28], shirt: [0.9, 0.84, 0.68], hat: [0.56, 0.54, 0.5], hatBand: [0.2, 0.18, 0.16], band: [0.72, 0.18, 0.14], pants: [0.24, 0.3, 0.46], skin: [0.92, 0.74, 0.62], boots: [0.4, 0.27, 0.17], glove: [0.6, 0.44, 0.3], hair: [0.62, 0.42, 0.22], leather: [0.52, 0.34, 0.2], blanket: [[0.24, 0.3, 0.5], [0.8, 0.7, 0.46]], hatStyle: 0, tint: 'chestnut', moustache: true },
  ];
  const cowboys = [];
  cowboyCfg.forEach((cfg, i) => {
    const reg = cfg.lasso ? regTown : (regStreet.cells.length > 40 ? regStreet : regTown);
    const pos = spawnIn(reg, walkers.concat(hitched), 0.011);
    if (!pos) return;
    const w = newWalker({ x: pos[0], z: pos[1], h: urnd() * TAU, kind: 'horse', reg, tint: tints[cfg.tint], speed: 0.006, walk: 0.0058, lope: cfg.lasso ? 0.0085 : 0.0135, turn: 2.4, acc: 1.6, arrive: 0.004, minD: 0.007, maxD: cfg.lasso ? 0.03 : 0.07, sep: 0.0078, ridden: true, lasso: !!cfg.lasso });
    horses.push(w);
    const mesh = new T.Mesh(cowboyGeo(cfg), matV);
    mesh.name = 'ww-cowboy-' + i; mesh.matrixAutoUpdate = false;
    group.add(mesh);
    cowboys.push({ w, mesh });
  });
  // hitched horses at the store rail (saddled)
  const hitchW = [];
  hitched.forEach((hp, i) => {
    const w = newWalker({ x: hp.x, z: hp.z, h: hp.h, kind: 'horse', reg: null, tint: i ? tints.black : tints.dun, fixed: true, sep: 0.0074 });
    horses.push(w); hitchW.push(w);
  });
  const hitchSaddles = [];
  if (hitchW.length) {
    const g = (() => {
      const B = new MB(K);
      ell(B, [0, 1.47, -0.03], [0.34, 0.07, 0.42], 10, 4, blanketPaint([0.24, 0.3, 0.5], [0.7, 0.24, 0.16]));
      ell(B, [0, 1.535, -0.05], [0.2, 0.06, 0.3], 8, 4, pc([0.5, 0.33, 0.2]));
      ell(B, [0, 1.6, -0.31], [0.18, 0.09, 0.05], 8, 3, pc([0.5, 0.33, 0.2]));
      limb(B, [0, 1.5, 0.2], [0, 1.66, 0.24], 0.045, 0.03, 6, pc([0.5, 0.33, 0.2]));
      for (const s of [1, -1]) { bx(B, s * 0.305, 1.3, 0.02, 0.025, 0.36, 0.22, pc([0.5, 0.33, 0.2])); bx(B, s * 0.31, 0.97, 0.15, 0.07, 0.04, 0.12, pc([0.12, 0.1, 0.09])); }
      B.put(tTor(4, 10), mTRS(0.15, 1.5, 0.2, 0, PI / 2, 0, 0.09, 0.09, 0.12), pc([0.72, 0.62, 0.42]));
      return B.geo();
    })();
    const im = new T.InstancedMesh(g, matV, hitchW.length);
    im.name = 'ww-saddles'; im.frustumCulled = false;
    group.add(im); hitchSaddles.push(im);
  }
  // plains camp horses (grazing)
  const campHorses = [];
  for (let i = 0; i < (LOWQ ? 1 : 2); i++) {
    const pos = spawnIn(regCamp, walkers, 0.014);
    if (!pos) continue;
    const w = newWalker({ x: pos[0], z: pos[1], h: urnd() * TAU, kind: 'horse', reg: regCamp, tint: i ? tints.paint : tints.buck, speed: 0.004, walk: 0.004, lope: 0.004, turn: 1.6, acc: 1.2, arrive: 0.003, minD: 0.004, maxD: 0.02, sep: 0.0078, grazer: true });
    horses.push(w); campHorses.push(w);
  }
  // mounted archer on the oval lane
  const nativeCfgs = [
    { shirt: [0.84, 0.74, 0.56], legs: [0.66, 0.52, 0.36], skin: [0.6, 0.41, 0.3], sash: [0.18, 0.24, 0.46], quiver: [0.5, 0.36, 0.24], braids: false, cloth: [0.18, 0.24, 0.46], wrap: [0.6, 0.18, 0.13] },
    { shirt: [0.82, 0.72, 0.55], legs: [0.64, 0.5, 0.35], skin: [0.62, 0.43, 0.31], sash: [0.6, 0.18, 0.13], quiver: [0.44, 0.32, 0.22], braids: true, cloth: [0.55, 0.18, 0.13], wrap: [0.6, 0.18, 0.13] },
    { shirt: [0.6, 0.2, 0.16], legs: [0.68, 0.54, 0.38], skin: [0.58, 0.39, 0.28], sash: [0.2, 0.3, 0.5], quiver: [0.55, 0.4, 0.26], braids: true, cloth: [0.2, 0.3, 0.5], wrap: [0.88, 0.84, 0.76] },
  ];
  const archers = [];
  let mountW = null;
  if (mountTarget) {
    const o = ovalAt(0, {});
    mountW = newWalker({ x: o.x, z: o.z, h: o.h, kind: 'horse', reg: null, tint: tints.grey, path: true, s: 0, speed: 0.0125, sep: 0 });
    horses.push(mountW);
    const mesh = new T.Mesh(nativeRiderGeo(nativeCfgs[0]), matV);
    mesh.name = 'ww-rider-archer'; mesh.matrixAutoUpdate = false; group.add(mesh);
    archers.push({ mode: 'mount', w: mountW, mesh, M: mountW.M, SL: [0.21, 2.06, -0.06], SR: [-0.21, 2.06, -0.06], quiver: [-0.14, 2.24, -0.2], restDir: [0.35, -0.8, 0.45], tg: mountTarget });
  }
  footSpots.forEach((fs, i) => {
    const cfg = nativeCfgs[1 + (i % 2)];
    const mesh = new T.Mesh(nativeStandGeo(cfg), matV);
    mesh.name = 'ww-archer-' + i; mesh.matrixAutoUpdate = false; group.add(mesh);
    const ang = Math.atan2(fs.tg.x - fs.x, fs.tg.z - fs.z);
    const yaw = ang - PI / 2; // target on the archer's left
    const M = new T.Matrix4().copy(mTRS(fs.x, H(fs.x, fs.z), fs.z, 0, yaw, 0, 1, 1, 1));
    mesh.matrix.copy(M); mesh.matrixWorldNeedsUpdate = true;
    archers.push({ mode: 'foot', mesh, M, SL: [0.2, 1.4, 0], SR: [-0.2, 1.4, 0], quiver: [-0.12, 1.6, -0.17], restDir: [0.35, -0.85, 0.35], tg: fs.tg, phase: i * 2.1 + 0.6, period: 4.8 + i * 0.5 });
  });
  // cattle
  const cattle = [];
  const cowTints = [[0.66, 0.34, 0.2], [0.86, 0.74, 0.56], [0.4, 0.26, 0.18], [0.74, 0.5, 0.32], [0.3, 0.27, 0.26], [0.9, 0.84, 0.74]];
  for (let i = 0; i < (LOWQ ? 4 : 5); i++) {
    const pos = spawnIn(regPasture, walkers.concat(hitched), 0.0074);
    if (!pos) continue;
    cattle.push(newWalker({ x: pos[0], z: pos[1], h: urnd() * TAU, kind: 'cow', reg: regPasture, tint: cowTints[i], speed: 0.0028, walk: 0.0028, lope: 0.0028, turn: 1.4, acc: 1.0, arrive: 0.003, minD: 0.004, maxD: 0.016, sep: 0.0072, grazer: true }));
  }

  // instanced meshes
  const NHo = horses.length, NCo = cattle.length;
  const mkIM = (g, n, name, mat) => { const m = new T.InstancedMesh(g, mat || matV, Math.max(1, n)); m.name = name; m.frustumCulled = false; m.count = n; group.add(m); return m; };
  const imHB = mkIM(horseBodyGeo(), NHo, 'ww-horse-body');
  const imHH = mkIM(horseHeadGeo(), NHo, 'ww-horse-head');
  const imHU = mkIM(legUpperGeo(), NHo * 4, 'ww-horse-leg-u');
  const imHL = mkIM(legLowerGeo(), NHo * 4, 'ww-horse-leg-l');
  const imHT = mkIM(tailGeo(), NHo, 'ww-horse-tail');
  const _c3 = new T.Color();
  horses.forEach((w, i) => {
    _c3.setRGB(w.tint[0], w.tint[1], w.tint[2]);
    imHB.setColorAt(i, _c3); imHH.setColorAt(i, _c3); imHT.setColorAt(i, _c3);
    for (let l = 0; l < 4; l++) { imHU.setColorAt(i * 4 + l, _c3); imHL.setColorAt(i * 4 + l, _c3); }
  });
  const imCB = mkIM(cowBodyGeo(), NCo, 'ww-cow-body');
  const imCH = mkIM(cowHeadGeo(), NCo, 'ww-cow-head');
  const imCL = mkIM(cowLegGeo(), NCo * 4, 'ww-cow-legs');
  cattle.forEach((w, i) => { _c3.setRGB(w.tint[0], w.tint[1], w.tint[2]); imCB.setColorAt(i, _c3); imCH.setColorAt(i, _c3); for (let l = 0; l < 4; l++) imCL.setColorAt(i * 4 + l, _c3); });
  const NA = archers.length;
  const imAU = NA ? mkIM(armUGeo(), NA * 2, 'ww-arm-upper') : null;
  const imAF = NA ? mkIM(armFGeo(), NA * 2, 'ww-arm-fore') : null;
  const imBow = NA ? mkIM(bowGeo(), NA, 'ww-bows') : null;
  const ARROWS_PER = 3;
  const imArrow = NA ? mkIM(arrowGeo(), NA * ARROWS_PER, 'ww-arrows') : null;
  let strings = null;
  if (NA) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(NA * 4 * 3), 3));
    geos.push(g);
    strings = new T.LineSegments(g, matString); strings.name = 'ww-bowstrings'; strings.frustumCulled = false; group.add(strings);
  }
  // lasso
  let lasso = null;
  const lassoCB = cowboys.find((c) => c.w.lasso);
  if (lassoCB) {
    const LB = new MB();
    LB.put(tTor(3, 22), mTRS(0, 0, 0, PI / 2, 0, 0, 0.0042, 0.0042, 0.0022), pc([0.8, 0.7, 0.5]));
    limb(LB, [0, 0, 0], [0.0042, 0, 0], 0.00009, 0.00009, 3, pc([0.8, 0.7, 0.5]), true);
    LB.put(tSph(4, 3, true), mTRS(0.0042, 0, 0, 0, 0, 0, 0.00025, 0.00025, 0.00025), pc([0.7, 0.6, 0.42]));
    lasso = new T.Mesh(LB.geo(), matV); lasso.name = 'ww-lasso'; lasso.matrixAutoUpdate = false; group.add(lasso);
  }
  // hawks
  const hawks = [];
  const nHawk = LOWQ ? 1 : 2;
  const hawkLoops = [[-0.035, 0.1, 0.06, 0.125, 0.23], [0.055, 0.12, 0.045, 0.105, -0.3]];
  for (let i = 0; i < nHawk; i++) { const l = hawkLoops[i]; hawks.push({ cx: l[0], cz: l[1], r: l[2], y: l[3], w: l[4], a: i * 2.1, flap: 0, nextFlap: 2 + i * 3 }); }
  const hawkBody = (() => {
    const B = new MB(KH);
    const back = [0.42, 0.3, 0.2], belly = [0.88, 0.82, 0.7];
    const bp = (o, u, cu, n) => { const f = smooth(-0.4, 0.4, n.y); o[0] = lerp(belly[0], back[0], f); o[1] = lerp(belly[1], back[1], f); o[2] = lerp(belly[2], back[2], f); };
    ell(B, [0, 0, 0], [0.1, 0.09, 0.27], 7, 5, bp);
    ell(B, [0, 0.03, 0.25], [0.07, 0.07, 0.08], 6, 4, bp);
    limb(B, [0, 0.03, 0.31], [0, 0.0, 0.36], 0.02, 0.005, 4, pc([0.86, 0.72, 0.3]), true);
    B.put(tBox(), mTRS(0, 0, -0.34, 0, 0, 0, 0.2, 0.015, 0.22), pc([0.72, 0.36, 0.2]));
    return B.geo();
  })();
  const hawkWing = (() => {
    const sh = new T.Shape();
    sh.moveTo(0, 0.13); sh.lineTo(0.3, 0.15); sh.lineTo(0.52, 0.08); sh.lineTo(0.62, 0.0); sh.lineTo(0.56, -0.05); sh.lineTo(0.58, -0.09); sh.lineTo(0.5, -0.1); sh.lineTo(0.5, -0.14); sh.lineTo(0.3, -0.15); sh.lineTo(0, -0.12); sh.lineTo(0, 0.13);
    const g = new T.ShapeGeometry(sh); g.rotateX(-PI / 2);
    const B = new MB(KH);
    B.put(tpl(g, true), new T.Matrix4(), (o, u) => { const f = smooth(0.4, 0.62, u.x); o[0] = lerp(0.46, 0.18, f); o[1] = lerp(0.33, 0.14, f); o[2] = lerp(0.22, 0.12, f); });
    return B.geo();
  })();
  const imHkB = nHawk ? mkIM(hawkBody, nHawk, 'ww-hawk-body') : null;
  const imHkW = nHawk ? mkIM(hawkWing, nHawk * 2, 'ww-hawk-wings', matV2) : null;
  // smoke and dust puffs
  const NPUFF = LOWQ ? 8 : 22;
  const puffs = [];
  for (let i = 0; i < NPUFF; i++) puffs.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 0 });
  const imPuff = mkIM((() => { const B = new MB(); B.put(tIco(0), new T.Matrix4(), (o, u, cu, n) => { const k = 0.78 + 0.22 * n.y; o[0] = o[1] = o[2] = k; }); return B.geo(); })(), NPUFF, 'ww-puffs');
  let puffNext = 0;
  function spawnPuff(x, y, z, size, life, vy, c) {
    let p = null;
    for (let i = 0; i < NPUFF; i++) { const q = puffs[(puffNext + i) % NPUFF]; if (!q.on) { p = q; puffNext = (puffNext + i + 1) % NPUFF; break; } }
    if (!p) { p = puffs[puffNext]; puffNext = (puffNext + 1) % NPUFF; }
    p.on = true; p.x = x; p.y = y; p.z = z; p.vx = 0.0012 * (urnd() - 0.3); p.vz = 0.001 * (urnd() - 0.5); p.vy = vy; p.age = 0; p.life = life; p.size = size;
    _c3.setRGB(c[0], c[1], c[2]); imPuff.setColorAt(puffs.indexOf(p), _c3); imPuff.instanceColor.needsUpdate = true;
  }
  // tumbleweed
  let tumble = null;
  if (!LOWQ) {
    const pos = [], cl = [];
    const tr = api.rng(77);
    const pts = [];
    for (let i = 0; i < 70; i++) { const u = tr() * 2 - 1, a = tr() * TAU, r = 0.55 + 0.45 * Math.sqrt(tr()), s = Math.sqrt(1 - u * u); pts.push([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r]); }
    for (let i = 0; i < pts.length; i++) for (let k = 0; k < 2; k++) {
      const j = (i + 1 + Math.floor(tr() * 9)) % pts.length;
      const a = pts[i], b = pts[j];
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      const c0 = 0.62 + tr() * 0.2;
      cl.push(c0, c0 * 0.82, c0 * 0.58, c0 * 0.9, c0 * 0.74, c0 * 0.52);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(cl), 3));
    geos.push(g);
    const mesh = new T.LineSegments(g, matLine); mesh.name = 'ww-tumbleweed'; mesh.visible = false;
    group.add(mesh);
    // pick the longest clear lane down the town meadow
    let best = null;
    const R_ = 0.0026;
    for (const nOff of [-0.004, -0.002, 0, 0.002, 0.004, -0.006]) {
      let t0 = null, bestRun = null;
      for (let t = -0.012; t <= 0.1; t += 0.001) {
        const p = st(t, nOff), k = cellOf(p[0], p[1]);
        const ok = k >= 0 && gF[k] && !gB[k] && FREE(p[0], p[1]) && FREE(p[0] + SN[0] * R_, p[1] + SN[1] * R_) && FREE(p[0] - SN[0] * R_, p[1] - SN[1] * R_);
        if (ok && t0 === null) t0 = t;
        if ((!ok || t > 0.0995) && t0 !== null) { const run = [t0, ok ? t : t - 0.001]; if (!bestRun || run[1] - run[0] > bestRun[1] - bestRun[0]) bestRun = run; t0 = null; }
      }
      if (bestRun && (!best || bestRun[1] - bestRun[0] > best.t1 - best.t0)) best = { n: nOff, t0: bestRun[0] + 0.003, t1: bestRun[1] - 0.003 };
    }
    if (best && best.t1 - best.t0 > 0.03) tumble = { mesh, lane: best, on: false, wait: 4, t: 0, v: 0, ang: 0, x: 0, z: 0, R: R_ };
  }

  // ---------------------------------------------------------------- update helpers
  const M0 = new T.Matrix4(), M1 = new T.Matrix4(), M2 = new T.Matrix4(), ML = new T.Matrix4();
  const _e2 = new T.Euler();
  const ZERO = new T.Matrix4().makeScale(0, 0, 0);
  function rotM(out, rx, ry, rz, px, py, pz) { _e2.set(rx, ry, rz, 'YXZ'); out.makeRotationFromEuler(_e2); const e = out.elements; e[12] = px; e[13] = py; e[14] = pz; return out; }
  function pickTarget(w) {
    const cells = w.reg.cells; if (!cells.length) return false;
    for (let tries = 0; tries < 10; tries++) {
      const k = cells[(urnd() * cells.length) | 0];
      const tx = GX0 + (k % GW) * GS, tz = GZ0 + ((k / GW) | 0) * GS;
      const d = Math.hypot(tx - w.x, tz - w.z);
      if (d < w.minD || d > w.maxD) continue;
      if (w.avoid && ((tx - w.x) * (w.avoid.x - w.x) + (tz - w.z) * (w.avoid.z - w.z)) > 0.34 * d * Math.hypot(w.avoid.x - w.x, w.avoid.z - w.z)) continue;
      if (!lineClear(w.reg.mask, w.x, w.z, tx, tz)) continue;
      let bad = false;
      for (const o of walkers) { if (o === w || o.reg !== w.reg && !o.fixed) continue; if (o.tx !== null && Math.hypot(o.tx - tx, o.tz - tz) < w.sep * 1.2) { bad = true; break; } if (Math.hypot(o.x - tx, o.z - tz) < w.sep * 1.2) { bad = true; break; } }
      if (bad) continue;
      w.tx = tx; w.tz = tz; w.avoid = null;
      if (!w.grazer) w.speed = urnd() < 0.55 ? w.lope : w.walk;
      return true;
    }
    return false;
  }
  function blockedBy(w, nx, nz) {
    for (const o of walkers) {
      if (o === w || o.path) continue;
      const sep = (w.sep + (o.sep || w.sep)) * 0.5;
      const dn = (o.x - nx) * (o.x - nx) + (o.z - nz) * (o.z - nz);
      if (dn < sep * sep) { const dc = (o.x - w.x) * (o.x - w.x) + (o.z - w.z) * (o.z - w.z); if (dn < dc) return o; }
    }
    return null;
  }
  function inBldZone(x, z) {
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i], dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (lx > -b.W / 2 - 0.0012 && lx < b.W / 2 + 0.0012 && lz > -b.D - 0.0012 && lz < 0.0058) return true;
    }
    return false;
  }
  function stepWalker(w, dt) {
    if (w.fixed || w.path) return;
    if (w.wait > 0) { w.wait -= dt; w.vt = 0; }
    else if (w.tx === null) { if (!pickTarget(w)) { w.avoid = null; w.wait = 0.25 + urnd() * 0.5; } else w.grazing = false; }
    else {
      const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz);
      if (d < w.arrive) {
        w.tx = null; w.vt = 0;
        if (w.grazer) { w.wait = 3 + urnd() * 7; w.grazing = urnd() < 0.85; }
        else w.wait = urnd() < 0.3 ? 1.5 + urnd() * 3 : 0.1 + urnd() * 0.6;
      } else {
        const want = Math.atan2(dx, dz), dh = wrapA(want - w.h), mt = w.turn * dt;
        w.h = wrapA(w.h + clamp(dh, -mt, mt));
        const align = clamp(1 - Math.abs(dh) / 0.55, 0, 1);
        w.vt = w.speed * align * clamp(d / 0.012, 0.35, 1);
      }
    }
    w.v += (w.vt - w.v) * Math.min(1, dt * w.acc);
    if (w.v > 1e-6) {
      const nx = w.x + Math.sin(w.h) * w.v * dt, nz = w.z + Math.cos(w.h) * w.v * dt;
      const nk = w.kind === 'horse' ? cellOf(nx + Math.sin(w.h) * 0.0047, nz + Math.cos(w.h) * 0.0047) : -2;
      const okm = okAt(w.reg.mask, nx, nz) && (nk === -2 || (nk >= 0 && !gB[nk] && gF[nk] && !inBldZone(nx + Math.sin(w.h) * 0.0049, nz + Math.cos(w.h) * 0.0049))), bb = okm && blockedBy(w, nx, nz);
      if (okm && !bb) { w.x = nx; w.z = nz; }
      else { if (!okm) { w.avoid = w.avoidP || (w.avoidP = { x: 0, z: 0 }); w.avoid.x = w.x + Math.sin(w.h) * 0.005; w.avoid.z = w.z + Math.cos(w.h) * 0.005; } else w.avoid = bb; w.v = 0; w.vt = 0; w.tx = null; w.wait = 0.2 + urnd() * 0.6; }
    }
  }
  function gaitOf(w, dt, stride0, stride1) {
    const g = clamp((w.v - 0.0062) / 0.005, 0, 1);
    w.gait += (g - w.gait) * Math.min(1, dt * 3);
    const stride = lerp(stride0, stride1, w.gait);
    w.p = (w.p + dt * w.v / stride) % 1;
    const ampT = lerp(0.34, 0.56, w.gait) * clamp(w.v / 0.0016, 0, 1);
    w.amp += (ampT - w.amp) * Math.min(1, dt * 5);
  }
  function poseHorse(i, w, t, dt) {
    const g = w.gait, amp = w.amp, ph = w.p * TAU;
    const gy = hAt(w.x, w.z);
    const fx = Math.sin(w.h) * 0.004, fz = Math.cos(w.h) * 0.004;
    const pitchS = Math.atan2(hAt(w.x - fx, w.z - fz) - hAt(w.x + fx, w.z + fz), 0.008) * 0.85;
    const rock = g * amp * 0.12 * Math.sin(ph + 1.2);
    const bob = K * amp * (0.03 * (1 - g) * Math.cos(2 * ph) + 0.09 * g * Math.sin(ph)) - K * 0.02 * amp;
    rotM(M0, pitchS + rock, w.h, 0, w.x, gy + bob, w.z);
    w.M.copy(M0);
    imHB.setMatrixAt(i, M0);
    for (let L = 0; L < 4; L++) {
      const th = ph + lerp(WALKO[L], CANTO[L], g) * TAU;
      const a = amp * Math.sin(th), lift = Math.max(0, Math.cos(th));
      const hp = HIPS[L];
      rotM(ML, -a, 0, 0, hp[0] * K, hp[1] * K, hp[2] * K); M1.multiplyMatrices(M0, ML);
      imHU.setMatrixAt(i * 4 + L, M1);
      rotM(ML, lift * amp * (1.6 + 0.5 * g) + (w.fixed && L === 3 ? 0.35 : 0), 0, 0, 0, -0.55 * K, 0); M2.multiplyMatrices(M1, ML);
      imHL.setMatrixAt(i * 4 + L, M2);
    }
    const tgt = w.grazing ? 1.0 + 0.05 * Math.sin(t * 5 + w.seed) : (w.fixed ? 0.25 + 0.2 * Math.max(0, Math.sin(t * 0.3 + w.seed)) : 0.02);
    w.headA += (tgt - w.headA) * Math.min(1, dt * 1.6);
    const hb = amp * (0.07 * (1 - g) * Math.sin(2 * ph + 0.5) + 0.12 * g * Math.sin(ph + 2.4));
    const hy = (w.grazing ? 0.25 * Math.sin(t * 0.4 + w.seed) : 0) + (w.fixed ? 0.15 * Math.sin(t * 0.23 + w.seed) : 0);
    rotM(ML, w.headA + hb, hy, 0, 0, 1.3 * K, 0.55 * K); M1.multiplyMatrices(M0, ML);
    imHH.setMatrixAt(i, M1);
    const sw = Math.sin(t * 1.7 + w.seed * 7) * (0.22 - 0.12 * g) + (Math.sin(t * 0.37 + w.seed) > 0.7 ? 0.25 * Math.sin(t * 9) : 0);
    rotM(ML, -0.12 - 0.7 * g * amp, 0, sw, 0, 1.33 * K, -0.88 * K); M1.multiplyMatrices(M0, ML);
    imHT.setMatrixAt(i, M1);
  }
  function poseCow(i, w, t, dt) {
    const amp = w.amp, ph = w.p * TAU;
    const gy = hAt(w.x, w.z);
    const fx = Math.sin(w.h) * 0.004, fz = Math.cos(w.h) * 0.004;
    const pitchS = Math.atan2(hAt(w.x - fx, w.z - fz) - hAt(w.x + fx, w.z + fz), 0.008) * 0.85;
    rotM(M0, pitchS, w.h, 0.02 * amp * Math.sin(ph * 2), w.x, gy - K * 0.02 + K * 0.015 * amp * Math.cos(2 * ph), w.z);
    imCB.setMatrixAt(i, M0);
    for (let L = 0; L < 4; L++) {
      const a = amp * 0.85 * Math.sin(ph + WALKO[L] * TAU);
      const hp = COWHIPS[L];
      rotM(ML, -a, 0, 0, hp[0] * K, hp[1] * K, hp[2] * K); M1.multiplyMatrices(M0, ML);
      imCL.setMatrixAt(i * 4 + L, M1);
    }
    const tgt = w.grazing ? 0.95 : 0.05 + 0.1 * Math.sin(t * 0.5 + w.seed);
    w.headA += (tgt - w.headA) * Math.min(1, dt * 1.3);
    const chew = w.grazing ? 0.04 * Math.sin(t * 6 + w.seed) : 0;
    rotM(ML, w.headA + chew + amp * 0.06 * Math.sin(2 * ph), 0.2 * Math.sin(t * 0.3 + w.seed), 0, 0, 1.05 * K, 0.72 * K); M1.multiplyMatrices(M0, ML);
    imCH.setMatrixAt(i, M1);
  }

  // archery
  const arrows = [];
  for (let i = 0; i < NA * ARROWS_PER; i++) arrows.push({ st: 0, c0: new T.Vector3(), c1: new T.Vector3(), dir: new T.Vector3(), pos: new T.Vector3(), h: 0, t0: 0, T: 1, fade: 0, aim: new T.Vector3(), hit: new T.Vector3() });
  const ARROW_HALF = 0.4 * KA, PEN = 0.0005;
  const _S = new T.Vector3(), _SR = new T.Vector3(), _bh = new T.Vector3(), _dh = new T.Vector3(), _aim = new T.Vector3(), _rd = new T.Vector3(), _bd = new T.Vector3(), _tmp = new T.Vector3(), _tmp2 = new T.Vector3(), _pole = new T.Vector3(), _E = new T.Vector3(), _hand = new T.Vector3(), _perp = new T.Vector3(), _ad = new T.Vector3(), _bx = new T.Vector3(), _by = new T.Vector3(), _q2 = new T.Quaternion(), _one = new T.Vector3(1, 1, 1);
  const ARM_A = 0.33 * K, ARM_B = 0.29 * K;
  const lp = (out, ar, p) => out.set(p[0] * K, p[1] * K, p[2] * K).applyMatrix4(ar.M);
  function segMat(out, A, B) { _tmp.subVectors(B, A).normalize(); _q2.setFromUnitVectors(DOWNV, _tmp); out.makeRotationFromQuaternion(_q2); out.setPosition(A); }
  function solveArm(S, Ht, pole, iu) {
    _tmp2.subVectors(Ht, S); let d = _tmp2.length();
    const maxd = (ARM_A + ARM_B) * 0.998;
    if (d > maxd) { _tmp2.multiplyScalar(maxd / d); d = maxd; }
    if (d < 1e-7) { _tmp2.set(0, -1e-4, 0); d = 1e-4; }
    _ad.copy(_tmp2).multiplyScalar(1 / d);
    const x = (ARM_A * ARM_A - ARM_B * ARM_B + d * d) / (2 * d), y = Math.sqrt(Math.max(0, ARM_A * ARM_A - x * x));
    _perp.copy(pole).addScaledVector(_ad, -pole.dot(_ad));
    if (_perp.lengthSq() < 1e-12) _perp.set(0, -1, 0); _perp.normalize();
    _E.copy(S).addScaledVector(_ad, x).addScaledVector(_perp, y);
    _hand.copy(S).add(_tmp2);
    segMat(M1, S, _E); imAU.setMatrixAt(iu, M1);
    segMat(M1, _E, _hand); imAF.setMatrixAt(iu, M1);
    return _hand;
  }
  const aimPointFor = (ar, out) => {
    // choose a face that looks toward the archer, with a small random offset on it
    const tg = ar.tg; let f = tg.faces[0];
    if (tg.faces.length > 1) { const fp = ar.mode === 'mount' ? ar.w : null; const px = fp ? fp.x : 0, pz = fp ? fp.z : 0; f = tg.faces.reduce((b, ff) => ((px - ff.c.x) * ff.n.x + (pz - ff.c.z) * ff.n.z > (px - b.c.x) * b.n.x + (pz - b.c.z) * b.n.z ? ff : b), tg.faces[0]); }
    const rr = tg.r * 0.55 * Math.sqrt(urnd()), a = urnd() * TAU;
    const sx = -f.n.z, sz = f.n.x;
    out.set(f.c.x + sx * Math.cos(a) * rr, f.c.y + Math.sin(a) * rr, f.c.z + sz * Math.cos(a) * rr);
    return f;
  };
  const dbg = { landings: [], n: 0 };
  for (let i = 0; i < 64; i++) dbg.landings.push(new Float32Array(6));
  function launchDir(out, from, to) { const d = from.distanceTo(to); out.subVectors(to, from); out.y += 4 * 0.12 * d; return out.normalize(); }
  const ARCH_REL = 2.7, NOCK_T = 0.45;
  function updateArcher(ia, ar, tau, t) {
    // tau: time within the shooting cycle (release at ARCH_REL); tau < 0 or >= 4.6 means at rest
    lp(_S, ar, ar.SL); lp(_SR, ar, ar.SR);
    const base = ia * ARROWS_PER;
    if (ar.prevTau === undefined) ar.prevTau = -1;
    if (ar.prevTau < NOCK_T && tau >= NOCK_T && tau < ARCH_REL) {
      ar.cur = ((ar.cur === undefined ? -1 : ar.cur) + 1) % ARROWS_PER;
      const A = arrows[base + ar.cur]; A.st = 1;
      ar.face = aimPointFor(ar, ar.aimPt || (ar.aimPt = new T.Vector3()));
    }
    const holding = ar.cur !== undefined && arrows[base + ar.cur].st === 1;
    if (holding) launchDir(_aim, _S, ar.aimPt); else _aim.set(ar.tg.x - _S.x, 0, ar.tg.z - _S.z).normalize();
    _rd.set(ar.restDir[0], ar.restDir[1], ar.restDir[2]).transformDirection(ar.M);
    const raise = (tau < 0 || tau >= 4.6) ? 0 : smooth(0.6, 1.25, tau) * (1 - 0.8 * smooth(3.0, 3.9, tau));
    _bd.copy(_rd).lerp(_aim, raise).normalize();
    _bh.copy(_S).addScaledVector(_bd, (ARM_A + ARM_B) * 0.97);
    // draw hand
    lp(_tmp, ar, ar.restHand || (ar.restHand = [ar.SR[0] - 0.02, ar.SR[1] - 0.56, ar.SR[2] + 0.1]));
    const restX = _tmp.x, restY = _tmp.y, restZ = _tmp.z;
    lp(_tmp, ar, ar.quiver); const qx = _tmp.x, qy = _tmp.y, qz = _tmp.z;
    const nx = _bh.x - _bd.x * 0.12 * K, ny = _bh.y - _bd.y * 0.12 * K, nz = _bh.z - _bd.z * 0.12 * K;
    const ax = _bh.x - _bd.x * 0.62 * K, ay = _bh.y - _bd.y * 0.62 * K + 0.02 * K, az = _bh.z - _bd.z * 0.62 * K;
    let f;
    if (tau < 0 || tau >= 4.6) _dh.set(restX, restY, restZ);
    else if (tau < 0.5) { f = smooth(0, 0.5, tau); _dh.set(lerp(restX, qx, f), lerp(restY, qy, f), lerp(restZ, qz, f)); }
    else if (tau < 1.05) { f = smooth(0.5, 1.05, tau); _dh.set(lerp(qx, nx, f), lerp(qy, ny, f), lerp(qz, nz, f)); }
    else if (tau < 1.25) _dh.set(nx, ny, nz);
    else if (tau < 2.25) { f = smooth(1.25, 2.25, tau); _dh.set(lerp(nx, ax, f), lerp(ny, ay, f), lerp(nz, az, f)); }
    else if (tau < ARCH_REL) _dh.set(ax, ay + Math.sin(t * 31) * 0.003 * K, az);
    else if (tau < 3.0) { f = smooth(ARCH_REL, 2.85, tau); _dh.set(ax - _bd.x * 0.08 * K * f, ay + 0.04 * K * f, az - _bd.z * 0.08 * K * f); }
    else { f = smooth(3.0, 3.9, tau); _dh.set(lerp(ax - _bd.x * 0.08 * K, restX, f), lerp(ay + 0.04 * K, restY, f), lerp(az - _bd.z * 0.08 * K, restZ, f)); }
    // arms
    _pole.set(0, -1, 0); _tmp.copy(_bd).multiplyScalar(-0.2); _pole.add(_tmp);
    const bowHand = solveArm(_S, _bh, _pole, ia * 2); _bh.copy(bowHand);
    _pole.copy(_bd).multiplyScalar(-1); _pole.y += 0.6;
    const drawHand = solveArm(_SR, _dh, _pole, ia * 2 + 1); _dh.copy(drawHand);
    // bow
    _by.set(0, 1, 0).addScaledVector(_bd, -_bd.y).normalize();
    _bx.crossVectors(_by, _bd).normalize();
    _by.applyAxisAngle(_bd, 0.12);
    _bx.crossVectors(_by, _bd).normalize();
    M2.makeBasis(_bx, _by, _bd).setPosition(_bh);
    imBow.setMatrixAt(ia, M2);
    // string
    const sa = strings.geometry.attributes.position.array, so = ia * 12;
    _tmp.set(0, 0.6 * K, -0.12 * K).applyMatrix4(M2); sa[so] = _tmp.x; sa[so + 1] = _tmp.y; sa[so + 2] = _tmp.z;
    const drawn = tau >= 1.05 && tau < ARCH_REL && holding;
    if (drawn) _tmp.copy(_dh); else _tmp.set(0, 0, -0.12 * K).applyMatrix4(M2);
    sa[so + 3] = _tmp.x; sa[so + 4] = _tmp.y; sa[so + 5] = _tmp.z; sa[so + 6] = _tmp.x; sa[so + 7] = _tmp.y; sa[so + 8] = _tmp.z;
    _tmp.set(0, -0.6 * K, -0.12 * K).applyMatrix4(M2); sa[so + 9] = _tmp.x; sa[so + 10] = _tmp.y; sa[so + 11] = _tmp.z;
    // the arrow in hand
    if (holding) {
      const A = arrows[base + ar.cur];
      if (tau >= 1.05) A.dir.subVectors(_bh, _dh).normalize(); else A.dir.copy(_bd);
      A.pos.copy(_dh).addScaledVector(A.dir, ARROW_HALF);
      if (ar.prevTau < ARCH_REL && tau >= ARCH_REL) {
        A.st = 2; A.t0 = t; A.c0.copy(A.pos);
        const d = A.c0.distanceTo(ar.aimPt);
        A.h = Math.max(0.0008, 0.12 * d); A.T = 0.25 + d * 9;
        _tmp.subVectors(ar.aimPt, A.c0); _tmp.y -= 4 * A.h; _tmp.normalize();
        A.c1.copy(ar.aimPt).addScaledVector(_tmp, -(ARROW_HALF - PEN));
        A.hit.copy(ar.aimPt);
        const old = arrows[base + (ar.cur + 1) % ARROWS_PER];
        if (old.st === 3) { old.st = 4; old.fade = 0; }
      }
    }
    ar.prevTau = tau;
  }
  function updateArrows(t, dt) {
    for (let i = 0; i < arrows.length; i++) {
      const A = arrows[i];
      if (A.st === 0) { imArrow.setMatrixAt(i, ZERO); continue; }
      let sc = 1;
      if (A.st === 2) {
        const u = clamp((t - A.t0) / A.T, 0, 1);
        A.pos.lerpVectors(A.c0, A.c1, u); A.pos.y += 4 * A.h * u * (1 - u);
        A.dir.subVectors(A.c1, A.c0); A.dir.y += 4 * A.h * (1 - 2 * u); A.dir.normalize();
        if (u >= 1) { A.st = 3; A.pos.copy(A.c1); const L6 = dbg.landings[dbg.n % dbg.landings.length]; dbg.n++; L6[0] = A.hit.x; L6[1] = A.hit.y; L6[2] = A.hit.z; L6[3] = A.c1.x + A.dir.x * ARROW_HALF; L6[4] = A.c1.y + A.dir.y * ARROW_HALF; L6[5] = A.c1.z + A.dir.z * ARROW_HALF; }
      } else if (A.st === 4) {
        A.fade += dt; sc = 1 - smooth(0, 0.35, A.fade);
        if (A.fade > 0.35) { A.st = 0; imArrow.setMatrixAt(i, ZERO); continue; }
      }
      _q2.setFromUnitVectors(ZV, A.dir);
      M1.compose(A.pos, _q2, _tmp.set(sc, sc, sc));
      imArrow.setMatrixAt(i, M1);
    }
  }

  // ---------------------------------------------------------------- update
  const ov = { x: 0, z: 0, h: 0 };
  let dustT = 0, smokeT = 0;
  function update(dt, t) {
    if (!(dt > 0)) dt = 1 / 72;
    if (dt > 0.1) dt = 0.1;
    // walkers
    for (const w of walkers) stepWalker(w, dt);
    if (mountW) {
      mountW.s = (mountW.s + mountW.speed * dt) % ovLen;
      ovalAt(mountW.s, ov);
      mountW.x = ov.x; mountW.z = ov.z;
      mountW.h += wrapA(ov.h - mountW.h) * Math.min(1, dt * 12);
      mountW.v = mountW.speed;
    }
    for (let i = 0; i < horses.length; i++) {
      const w = horses[i];
      if (w.fixed) { w.amp *= 0.9; } else gaitOf(w, dt, 0.0078, 0.0132);
      poseHorse(i, w, t, dt);
    }
    for (let i = 0; i < cattle.length; i++) { const w = cattle[i]; gaitOf(w, dt, 0.0058, 0.0058); poseCow(i, w, t, dt); }
    imHB.instanceMatrix.needsUpdate = imHH.instanceMatrix.needsUpdate = imHU.instanceMatrix.needsUpdate = imHL.instanceMatrix.needsUpdate = imHT.instanceMatrix.needsUpdate = true;
    if (NCo) imCB.instanceMatrix.needsUpdate = imCH.instanceMatrix.needsUpdate = imCL.instanceMatrix.needsUpdate = true;
    for (const cb of cowboys) { cb.mesh.matrix.copy(cb.w.M); cb.mesh.matrixWorldNeedsUpdate = true; }
    for (let i = 0; i < hitchW.length; i++) hitchSaddles[0].setMatrixAt(i, hitchW[i].M);
    if (hitchSaddles.length) hitchSaddles[0].instanceMatrix.needsUpdate = true;
    if (lasso && lassoCB) {
      ML.copy(lassoCB.w.M);
      rotM(M1, 0.22 + 0.06 * Math.sin(t * 2.3), t * 13, 0.1 * Math.sin(t * 1.7), -0.21 * K, 2.6 * K, 0.0);
      lasso.matrix.multiplyMatrices(ML, M1); lasso.matrixWorldNeedsUpdate = true;
    }
    // archers
    for (let ia = 0; ia < archers.length; ia++) {
      const ar = archers[ia];
      let tau;
      if (ar.mode === 'foot') tau = ((t + ar.phase) % ar.period);
      else {
        ar.mesh.matrix.copy(ar.w.M); ar.mesh.matrixWorldNeedsUpdate = true;
        tau = -1;
        for (let k = 0; k < ovalShots.length; k++) {
          let ds = mountW.s - ovalShots[k];
          if (ds > ovLen / 2) ds -= ovLen; if (ds < -ovLen / 2) ds += ovLen;
          const rel = ARCH_REL + ds / mountW.speed;
          if (rel >= 0 && rel < 4.6) { if (ar.win !== k) { ar.win = k; ar.prevTau = -1; } tau = rel; }
        }
      }
      updateArcher(ia, ar, tau, t);
    }
    if (NA) { updateArrows(t, dt); imArrow.instanceMatrix.needsUpdate = imAU.instanceMatrix.needsUpdate = imAF.instanceMatrix.needsUpdate = imBow.instanceMatrix.needsUpdate = true; strings.geometry.attributes.position.needsUpdate = true; }
    // windmill, flame, smoke, dust
    if (wheel) wheel.rotation.z -= dt * (2.2 + 1.2 * Math.sin(t * 0.21) + 0.6 * Math.sin(t * 0.77));
    const fl = 0.85 + 0.12 * Math.sin(t * 13.1) + 0.08 * Math.sin(t * 23.7 + 1) + 0.06 * Math.sin(t * 7.3);
    flame.scale.set(1 + 0.08 * Math.sin(t * 9.1), fl, 1 + 0.08 * Math.sin(t * 11.3));
    flame.rotation.y = t * 0.9;
    smokeT -= dt;
    if (smokeT <= 0) {
      smokeT = 0.42;
      for (const s of smokeSrc) {
        if (s[0]) { _tmp.set(s[1], s[2], s[3]).applyMatrix4(s[0].M); spawnPuff(_tmp.x, _tmp.y, _tmp.z, 0.0007, 2.6, 0.0034, [0.78, 0.77, 0.75]); }
        else spawnPuff(s[1], s[2], s[3], 0.0008, 2.8, 0.0038, [0.86, 0.84, 0.8]);
      }
    }
    dustT -= dt;
    if (dustT <= 0 && !LOWQ) {
      dustT = 0.16;
      for (const w of horses) if (w.gait > 0.5 && w.v > 0.008) { const bx_ = w.x - Math.sin(w.h) * 0.004, bz = w.z - Math.cos(w.h) * 0.004; if (urnd() < 0.5) spawnPuff(bx_, hAt(bx_, bz) + 0.0006, bz, 0.0012, 1.1, 0.0012, [0.86, 0.74, 0.56]); }
    }
    for (let i = 0; i < NPUFF; i++) {
      const p = puffs[i];
      if (!p.on) { imPuff.setMatrixAt(i, ZERO); continue; }
      p.age += dt;
      if (p.age >= p.life) { p.on = false; imPuff.setMatrixAt(i, ZERO); continue; }
      p.x += (p.vx + 0.0008) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const f = p.age / p.life, s = p.size * (0.4 + 1.6 * f) * Math.pow(Math.sin(PI * Math.min(1, f * 1.1)), 0.6);
      rotM(M1, p.age, p.age * 0.7, 0, p.x, p.y, p.z); M1.scale(_tmp.set(s, s * 0.85, s));
      imPuff.setMatrixAt(i, M1);
    }
    imPuff.instanceMatrix.needsUpdate = true;
    // hawks
    for (let i = 0; i < hawks.length; i++) {
      const hk = hawks[i];
      hk.a += hk.w * dt * 0.9;
      const x = hk.cx + Math.cos(hk.a) * hk.r, z = hk.cz + Math.sin(hk.a) * hk.r;
      const y = hk.y + 0.008 * Math.sin(hk.a * 2 + i);
      const vx = -Math.sin(hk.a) * hk.w, vz = Math.cos(hk.a) * hk.w;
      const yaw = Math.atan2(vx, vz);
      hk.nextFlap -= dt;
      if (hk.nextFlap <= 0) { hk.flap = 1.6; hk.nextFlap = 5 + urnd() * 6; }
      hk.flap = Math.max(0, hk.flap - dt);
      const flapA = hk.flap > 0 ? 0.55 * Math.sin((1.6 - hk.flap) * 14) : 0.08 * Math.sin(t * 1.3 + i);
      const bank = hk.w > 0 ? -0.38 : 0.38;
      rotM(M0, 0.04, yaw, bank, x, y, z);
      imHkB.setMatrixAt(i, M0);
      rotM(ML, 0, 0, 0.1 + flapA, 0.05 * KH, 0.02 * KH, 0.02 * KH); M1.multiplyMatrices(M0, ML); imHkW.setMatrixAt(i * 2, M1);
      rotM(ML, 0, 0, -0.1 - flapA, -0.05 * KH, 0.02 * KH, 0.02 * KH); M1.multiplyMatrices(M0, ML); M1.scale(_tmp.set(-1, 1, 1)); imHkW.setMatrixAt(i * 2 + 1, M1);
    }
    if (hawks.length) imHkB.instanceMatrix.needsUpdate = imHkW.instanceMatrix.needsUpdate = true;
    // tumbleweed
    if (tumble) {
      const tw_ = tumble;
      if (!tw_.on) {
        tw_.wait -= dt;
        if (tw_.wait <= 0) { tw_.on = true; tw_.t = tw_.lane.t0; tw_.v = 0.009 + urnd() * 0.006; tw_.mesh.visible = true; tw_.q = tw_.q || new T.Quaternion(); }
      }
      if (tw_.on) {
        const gust = 0.7 + 0.5 * Math.max(0, Math.sin(t * 1.3));
        const step = tw_.v * gust * dt;
        tw_.t += step;
        const nn_ = S0 + tw_.lane.n, px_ = SP0[0] + SD[0] * tw_.t + SN[0] * nn_, pz_ = SP0[1] + SD[1] * tw_.t + SN[1] * nn_;
        const hop = Math.abs(Math.sin(tw_.t * 900)) * 0.0012;
        const fIn = smooth(tw_.lane.t0, tw_.lane.t0 + 0.006, tw_.t), fOut = smooth(tw_.lane.t1, tw_.lane.t1 - 0.006, tw_.t);
        const sc = tw_.R * Math.min(fIn, fOut);
        _tmp.set(SD[1], 0, -SD[0]);
        _q2.setFromAxisAngle(_tmp, step / tw_.R); tw_.q.premultiply(_q2);
        tw_.mesh.position.set(px_, hAt(px_, pz_) + sc + hop, pz_);
        tw_.mesh.quaternion.copy(tw_.q);
        tw_.mesh.scale.set(sc + 1e-6, sc + 1e-6, sc + 1e-6);
        tw_.x = px_; tw_.z = pz_;
        if (tw_.t >= tw_.lane.t1) { tw_.on = false; tw_.mesh.visible = false; tw_.wait = 6 + urnd() * 9; }
      }
    }
  }

  // ---------------------------------------------------------------- terrain colours
  const OCH = [0.82, 0.62, 0.4], SAGE = [0.62, 0.61, 0.44], SAND = [0.9, 0.81, 0.62], RED = [0.74, 0.42, 0.27], DRK = [0.5, 0.25, 0.17], DIRT = [0.66, 0.5, 0.35];
  const vol = LM.volcano || [0.1, -0.05], mtn = LM.mountain || [-0.075, -0.07];
  const tc = [0, 0, 0];
  function terrain(r, g, b, x, z, h) {
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const m = clamp(0.84 + 0.4 * (lum - 0.42), 0.78, 1.1);
    const n1 = fbm(x * 38 + 3.1, z * 38 - 1.7), n2 = vnoise(x * 160 + 7.7, z * 160 - 3.3);
    const sg = smooth(0.48, 0.72, n1) * 0.8;
    let cr = lerp(OCH[0], SAGE[0], sg), cg = lerp(OCH[1], SAGE[1], sg), cb = lerp(OCH[2], SAGE[2], sg);
    const dv = Math.min(Math.hypot(x - vol[0], z - vol[1]), Math.hypot(x - mtn[0], z - mtn[1]));
    const hr = Math.max(smooth(0.03, 0.085, h + (n1 - 0.5) * 0.02), smooth(0.1, 0.05, dv) * 0.85 * smooth(0.012, 0.03, h));
    if (hr > 0) {
      const strata = 0.88 + 0.14 * Math.sin(h * 240 + n1 * 2.5) + 0.05 * Math.sin(h * 610);
      const dk = smooth(0.09, 0.2, h);
      const rr = lerp(RED[0], DRK[0], dk) * strata, rg = lerp(RED[1], DRK[1], dk) * strata, rb = lerp(RED[2], DRK[2], dk) * strata;
      cr = lerp(cr, rr, hr); cg = lerp(cg, rg, hr); cb = lerp(cb, rb, hr);
    }
    const sd = smooth(0.0115, 0.0065, h);
    cr = lerp(cr, SAND[0], sd); cg = lerp(cg, SAND[1], sd); cb = lerp(cb, SAND[2], sd);
    // main street dirt and wheel ruts
    const tt = streetT(x, z), nn = streetN(x, z);
    if (tt > -0.01 && tt < 0.1) {
      const w = smooth(0.0072, 0.0035, Math.abs(nn)) * smooth(-0.01, 0.004, tt) * smooth(0.1, 0.088, tt);
      const rut = 1 - 0.12 * smooth(0.0009, 0.0002, Math.abs(Math.abs(nn) - 0.0018)) * w;
      cr = lerp(cr, DIRT[0], w * 0.85) * rut; cg = lerp(cg, DIRT[1], w * 0.85) * rut; cb = lerp(cb, DIRT[2], w * 0.85) * rut;
    }
    // trampled ground at the camp and the range
    const dc = Math.hypot(x - camp.x, z - camp.z);
    const tr = Math.max(smooth(0.02, 0.008, dc), mountTarget ? smooth(0.016, 0.009, Math.abs(x - OV.cx)) * smooth(0.04, 0.03, Math.abs(z - OV.cz)) * 0.6 : 0);
    if (tr > 0) { cr = lerp(cr, 0.8, tr * 0.5); cg = lerp(cg, 0.68, tr * 0.5); cb = lerp(cb, 0.5, tr * 0.5); }
    const k = m * (0.93 + 0.14 * n2);
    tc[0] = clamp(cr * k, 0, 1); tc[1] = clamp(cg * k, 0, 1); tc[2] = clamp(cb * k, 0, 1);
    return [tc[0], tc[1], tc[2]];
  }

  update(1 / 72, 0);

  function dispose() {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    group.traverse((o) => { if (o.isInstancedMesh && o.dispose) o.dispose(); });
    if (group.parent) group.parent.remove(group);
  }

  return {
    group,
    update,
    terrain,
    water: 0x4f8577,
    sky: { top: 0x3d7fd1, horizon: 0xf1cfa0 },
    light: { sun: 0xffdcae, intensity: 1.2 },
    hideDefault: { forest: true, rocks: false, grass: true },
    title: 'Wild West',
    blurb: 'Saddle up. The frontier is on your table.',
    dispose,
    _dbg: { walkers, cattle, horses, archers, arrows, targets, blds, props, tipis, fire, tumble, hawks, dbg, footSpots, OV, ovalAt, ovLen, regTown, regPasture, regCamp, regStreet, GX0, GZ0, GS, GW, GH, gB, gC },
  };
}
