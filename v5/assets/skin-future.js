// Lap Planet world skin: Future City (the island in the year 2300)
export default function build(T, api) {
  const Q = api.quality || 1, LOW = Q >= 3;
  const H = api.height, FREE = api.isFree, LM = api.landmarks || {};
  const rand = api.rng(2300);
  const PI = Math.PI, TAU = PI * 2;
  const group = new T.Group();
  group.name = 'future-city';
  const geos = [], mats = [], texs = [];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const hx = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  const wrapA = (a) => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
  const fract = (v) => v - Math.floor(v);
  const hash2 = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

  const VOL = LM.volcano || [0.1, -0.05];
  const LAKE = LM.lake || [0.095, 0.06, 0.0636];
  const CRATER = LM.crater || [-0.075, 0.06];
  const RIVER = LM.river || [];

  // ---------- palette ----------
  const PEARL = [0.9, 0.93, 0.96], PEARL_T = [0.97, 0.98, 1.0], GRAPH = [0.24, 0.26, 0.31], GRAPH_D = [0.15, 0.16, 0.2];
  const SILVER = [0.74, 0.78, 0.84], GLASS = [0.36, 0.62, 0.74];
  const GL = [hx(0x46f3ff), hx(0x72ffc6), hx(0xff70d6), hx(0xffc95a), hx(0xa990ff)];
  const CANOPY = [hx(0x6dffc0), hx(0x58eaff), hx(0x9dff6a), hx(0x48ffa8), hx(0xff8fe0), hx(0xb49cff)];

  // ---------- geometry helpers ----------
  const _v = new T.Vector3(), _n = new T.Vector3(), _nm = new T.Matrix4(), _m = new T.Matrix4(), _m2 = new T.Matrix4();
  const _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  const LD = new T.Vector3(0.42, 0.82, 0.38).normalize();

  function proto(geo, dropBottom) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    let minY = Infinity;
    for (let i = 1; i < P.length; i += 3) if (P[i] < minY) minY = P[i];
    const p = [], n = [];
    for (let i = 0; i < P.length; i += 9) {
      if (dropBottom && N[i + 1] < -0.9 && N[i + 4] < -0.9 && N[i + 7] < -0.9 && P[i + 1] < minY + 1e-6) continue;
      for (let k = 0; k < 9; k++) { p.push(P[i + k]); n.push(N[i + k]); }
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return { p: new Float32Array(p), n: new Float32Array(n) };
  }
  const Acc = () => ({ p: [], n: [], c: [] });
  function flatten(acc, st) {
    const p = acc.p, n = acc.n;
    for (let i = st; i < p.length; i += 9) {
      const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2];
      const bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 9; k += 3) { n[i + k] = nx; n[i + k + 1] = ny; n[i + k + 2] = nz; }
    }
  }
  function bake(acc, st, k) {
    const n = acc.n, c = acc.c;
    for (let i = st; i < n.length; i += 3) {
      const d = Math.max(0, n[i] * LD.x + n[i + 1] * LD.y + n[i + 2] * LD.z);
      const f = 1 - k + k * (0.5 + 0.5 * d + 0.12 * Math.max(0, n[i + 1]));
      c[i] = Math.min(1, c[i] * f); c[i + 1] = Math.min(1, c[i + 1] * f); c[i + 2] = Math.min(1, c[i + 2] * f);
    }
  }
  // col: [r,g,b] or fn(lx,ly,lz,wy,ny)
  function put(acc, pr, m, col, flat, bk) {
    _nm.copy(m).invert().transpose();
    const P = pr.p, N = pr.n, st = acc.p.length, fn = typeof col === 'function';
    for (let i = 0; i < P.length; i += 3) {
      const lx = P[i], ly = P[i + 1], lz = P[i + 2];
      _v.set(lx, ly, lz).applyMatrix4(m);
      _n.set(N[i], N[i + 1], N[i + 2]).transformDirection(_nm);
      acc.p.push(_v.x, _v.y, _v.z);
      acc.n.push(_n.x, _n.y, _n.z);
      if (fn) { const c = col(lx, ly, lz, _v.y, _n.y); acc.c.push(c[0], c[1], c[2]); }
      else acc.c.push(col[0], col[1], col[2]);
    }
    if (flat) flatten(acc, st);
    if (bk) bake(acc, st, bk);
  }
  function tri(acc, a, b, c, ca, cb, cc) {
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    acc.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    acc.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    acc.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
  }
  // quad a,b,c,d counter-clockwise seen from the front
  function quad(acc, a, b, c, d, ca, cb, cc, cd, dbl) {
    tri(acc, a, b, c, ca, cb, cc); tri(acc, a, c, d, ca, cc, cd);
    if (dbl) { tri(acc, a, c, b, ca, cc, cb); tri(acc, a, d, c, ca, cd, cc); }
  }
  function finish(acc) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(acc.p), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(acc.n), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(acc.c), 3));
    g.computeBoundingSphere();
    geos.push(g);
    return g;
  }
  function M(px, py, pz, ry, sx, sy, sz, rx, rz) {
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    return _m.compose(_p.set(px, py, pz), _q.setFromEuler(_e), _s.set(sx, sy, sz));
  }
  const lam = (o) => { const m = new T.MeshLambertMaterial(Object.assign({ vertexColors: true }, o || {})); mats.push(m); return m; };
  const bas = (o) => { const m = new T.MeshBasicMaterial(Object.assign({ vertexColors: true }, o || {})); mats.push(m); return m; };
  const aoF = (wy, gy, r) => 0.55 + 0.45 * sstep(gy - 0.0008, gy + (r || 0.006), wy);

  // ---------- prototypes ----------
  const PR = {};
  { const g = new T.CylinderGeometry(1, 1, 1, 6, 1); g.translate(0, 0.5, 0); PR.hex = proto(g, true); }
  { const g = new T.CylinderGeometry(0.7, 1, 1, 6, 1); g.translate(0, 0.5, 0); PR.hexT = proto(g, true); }
  { const g = new T.CylinderGeometry(0.12, 1, 1, 4, 1); g.translate(0, 0.5, 0); PR.obel = proto(g, true); }
  { const g = new T.ConeGeometry(1, 1, 6, 1, true); g.translate(0, 0.5, 0); PR.cone6 = proto(g); }
  { const g = new T.OctahedronGeometry(1, 0); PR.oct = proto(g); }
  { const g = new T.IcosahedronGeometry(1, 0); PR.ico = proto(g); }
  { const g = new T.CylinderGeometry(1, 1, 1, 8, 1, true); PR.ring8 = proto(g); }
  { const g = new T.CylinderGeometry(0.45, 1, 1, 5, 1, true); g.translate(0, 0.5, 0); PR.trunk = proto(g); }
  { const g = new T.CylinderGeometry(1, 1, 1, 8, 1, true); g.translate(0, -0.5, 0); PR.skirt = proto(g); }
  { const g = new T.SphereGeometry(1, 8, 3, 0, TAU, 0, PI / 2); PR.dome = proto(g); }
  { const g = new T.LatheGeometry([new T.Vector2(0.25, -0.4), new T.Vector2(1, 0), new T.Vector2(0.25, 0.35)], 8); PR.saucer = proto(g); }
  { const g = new T.LatheGeometry([new T.Vector2(0.12, -0.12), new T.Vector2(1, 0), new T.Vector2(0.62, 0.36), new T.Vector2(0.06, 0.52)], 6); PR.umb = proto(g); }
  { const g = new T.SphereGeometry(1, 10, 7); PR.sph = proto(g); }
  { const g = new T.SphereGeometry(1, 7, 5); PR.sphS = proto(g); }
  { const g = new T.BoxGeometry(1, 1, 1); PR.box = proto(g); }
  { const g = new T.CylinderGeometry(1, 1, 1, 7, 1); PR.cyl7 = proto(g); }
  { const g = new T.CapsuleGeometry(1, 1.2, 2, 7); PR.caps = proto(g); }
  { const g = new T.CircleGeometry(1, 10); PR.disc = proto(g); }
  {
    const g = new T.LatheGeometry([new T.Vector2(0.001, -0.52), new T.Vector2(0.2, -0.5), new T.Vector2(0.42, -0.36), new T.Vector2(0.56, -0.12),
      new T.Vector2(0.6, 0.12), new T.Vector2(0.5, 0.33), new T.Vector2(0.3, 0.47), new T.Vector2(0.001, 0.5)], 10);
    g.rotateX(PI / 2); PR.pod = proto(g);
  }
  {
    const g = new T.LatheGeometry([new T.Vector2(0.001, -0.5), new T.Vector2(0.18, -0.44), new T.Vector2(0.34, -0.25), new T.Vector2(0.42, 0.0),
      new T.Vector2(0.44, 0.18), new T.Vector2(0.36, 0.34), new T.Vector2(0.2, 0.46), new T.Vector2(0.001, 0.5)], 10);
    g.rotateX(PI / 2); PR.whale = proto(g);
  }
  { const g = new T.SphereGeometry(1, 8, 4, 0, TAU, 0, PI / 2); PR.canopy = proto(g); }

  // ---------- obstacle grid (keeps walkers out of buildings) ----------
  const OB = new Map(), CELL = 0.016;
  const okey = (cx, cz) => (cx + 64) * 512 + (cz + 64);
  function obAdd(x, z, r) {
    const k = okey(Math.floor(x / CELL), Math.floor(z / CELL));
    let a = OB.get(k); if (!a) { a = []; OB.set(k, a); }
    a.push(x, z, r);
  }
  function blocked(x, z, clr) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = OB.get(okey(cx + i, cz + j)); if (!a) continue;
      for (let k = 0; k < a.length; k += 3) {
        const dx = x - a[k], dz = z - a[k + 1], rr = a[k + 2] + clr;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
    }
    return false;
  }
  const walkable = (x, z, clr) => FREE(x, z) && !blocked(x, z, clr);

  // ---------- city on the tree spots ----------
  const city = Acc(), glow = Acc();
  const spots = api.treeSpots || [];
  const turb = []; // turbine rotors: x,y,z,radius,height,angle,speed
  function sinkAt(x, z, y, r) {
    let d = 0;
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.4; d = Math.max(d, y - H(x + Math.cos(a) * r, z + Math.sin(a) * r)); }
    return clamp(d, 0, 0.012) + 0.0012;
  }
  function vstrip(acc, x, z, y0, y1, r0, r1, ang, w, col0, col1) {
    const dx = Math.sin(ang), dz = Math.cos(ang), tx = dz, tz = -dx;
    const a = [x + dx * r0 - tx * w, y0, z + dz * r0 - tz * w], b = [x + dx * r0 + tx * w, y0, z + dz * r0 + tz * w];
    const c = [x + dx * r1 + tx * w * 0.8, y1, z + dz * r1 + tz * w * 0.8], d = [x + dx * r1 - tx * w * 0.8, y1, z + dz * r1 - tz * w * 0.8];
    quad(acc, b, a, d, c, col0, col0, col1, col1);
  }
  const gCol = (x, z, rr) => GL[Math.floor(hash2(Math.floor(x * 30), Math.floor(z * 30)) * 2.2 + rr * 2.9) % GL.length];

  function tower(x, y, z, sc, rot, rr, sink) {
    const v = rr < 0.42 ? 0 : rr < 0.74 ? 1 : 2;
    const r1 = fract(rr * 13.7), r2 = fract(rr * 71.3), gc = gCol(x, z, r2);
    if (v === 0) {
      const Ht = Math.min(0.025, (0.012 + 0.013 * r1) * sc * 1.1), rw = (0.0014 + 0.0007 * r2) * sc;
      put(city, PR.hex, M(x, y - sink, z, rot, rw * 1.6, 0.0022 * sc + sink, rw * 1.6), (lx, ly, lz, wy) => mul3(GRAPH, aoF(wy, y, 0.003)), true);
      const sh = Ht * 0.86;
      put(city, PR.hexT, M(x, y - sink, z, rot, rw, sh + sink, rw), (lx, ly, lz, wy) => mul3(mix3(PEARL, PEARL_T, ly), aoF(wy, y)), true);
      put(city, PR.hex, M(x, y + sh - 0.0012 * sc, z, rot, rw * 0.78, 0.0012 * sc, rw * 0.78), GRAPH, true);
      const nh = Math.min(0.0295 - sh, Ht * 0.16 + 0.002);
      put(city, PR.cone6, M(x, y + sh, z, rot, rw * 0.42, nh, rw * 0.42), SILVER, true);
      const ya = y + 0.0024 * sc, yb = y + sh - 0.0016 * sc, ta = (ya - y + sink) / (sh + sink), tb = (yb - y + sink) / (sh + sink);
      for (let k = 0; k < 2; k++) {
        const ang = rot + (k * 3 + 0.5) * PI / 3;
        vstrip(glow, x, z, ya, yb, 0.866 * rw * (1 - 0.3 * ta) + 0.00005, 0.866 * rw * (1 - 0.3 * tb) + 0.00005, ang, rw * 0.16, mul3(gc, 0.55), gc);
      }
      put(glow, PR.oct, M(x, y + sh + nh, z, 0, rw * 0.32, rw * 0.5, rw * 0.32), gc, false, 0.3);
      obAdd(x, z, rw * 1.55);
    } else if (v === 1) {
      const Ht = Math.min(0.026, (0.013 + 0.012 * r1) * sc * 1.05), rc = 0.0008 * sc;
      put(city, PR.hex, M(x, y - sink, z, rot, rc * 2.2, 0.0016 * sc + sink, rc * 2.2), (lx, ly, lz, wy) => mul3(GRAPH, aoF(wy, y, 0.002)), true);
      put(city, PR.hex, M(x, y - sink, z, rot, rc, Ht + sink, rc), (lx, ly, lz, wy) => mul3(PEARL, aoF(wy, y)), false);
      const nS = Ht > 0.018 ? 2 : 1;
      for (let k = 0; k < nS; k++) {
        const sy = y + Ht * (k ? 0.92 : 0.6), sr = (k ? 0.0021 : 0.003) * sc * (0.85 + 0.3 * r2), st = sr * 0.5;
        put(city, PR.saucer, M(x, sy, z, rot, sr, st, sr), (lx, ly) => (ly < 0 ? mix3(GRAPH_D, GRAPH, ly + 1) : mix3(PEARL, PEARL_T, ly * 2)), true);
        put(glow, PR.ring8, M(x, sy, z, rot, sr * 1.02, sr * 0.09, sr * 1.02), gc, false, 0.25);
      }
      put(glow, PR.oct, M(x, y + Ht + 0.0006 * sc, z, 0, rc * 0.9, rc * 1.6, rc * 0.9), gc, false, 0.3);
      obAdd(x, z, rc * 2.1);
    } else {
      const Ht = Math.min(0.028, (0.015 + 0.012 * r1) * sc), rb = 0.0022 * sc * (0.9 + 0.3 * r2);
      put(city, PR.obel, M(x, y - sink, z, rot, rb, Ht + sink, rb), (lx, ly, lz, wy) => mul3(mix3(GRAPH_D, [0.42, 0.45, 0.55], ly), aoF(wy, y)), true);
      const ya = y + 0.001, yb = y + Ht * 0.86, ta = (ya - y + sink) / (Ht + sink), tb = (yb - y + sink) / (Ht + sink);
      for (let k = 0; k < 4; k++) {
        const ang = rot + PI / 4 + k * PI / 2;
        vstrip(glow, x, z, ya, yb, 0.7071 * rb * (1 - 0.88 * ta) + 0.00005, 0.7071 * rb * (1 - 0.88 * tb) + 0.00005, ang, rb * 0.09, mul3(gc, 0.5), gc);
      }
      put(glow, PR.oct, M(x, y + Ht + 0.0006, z, 0, 0.0005 * sc, 0.0009 * sc, 0.0005 * sc), gc, false, 0.3);
      obAdd(x, z, rb * 0.85);
    }
  }
  function bioTree(x, y, z, sc, rot, rr, sink) {
    const r1 = fract(rr * 17.3), r2 = fract(rr * 53.9), r3 = fract(rr * 91.1);
    const th = (0.0058 + 0.0045 * r1) * sc, lean = (r2 - 0.5) * 0.3;
    put(city, PR.trunk, M(x, y - sink, z, rot, 0.00055 * sc, th + sink, 0.00055 * sc, lean), (lx, ly, lz, wy) => mul3(mix3(SILVER, PEARL_T, ly), aoF(wy, y, 0.004)), false);
    _v.set(0, th + sink, 0).applyEuler(_e.set(lean, rot, 0, 'YXZ'));
    const tx = x + _v.x, ty = y - sink + _v.y, tz = z + _v.z;
    const ci = Math.floor(hash2(Math.floor(x * 22 + 3), Math.floor(z * 22 - 1)) * 4 + r3 * 1.6) % 4;
    const cc = r3 > 0.93 ? CANOPY[4 + (r1 > 0.5 ? 1 : 0)] : CANOPY[ci];
    const deep = mul3(cc, 0.55);
    if (r3 < 0.38) {
      const s = (0.0036 + 0.0012 * r2) * sc;
      put(glow, PR.umb, M(tx, ty - s * 0.05, tz, rot, s, s * 0.72, s), (lx, ly) => (ly < -0.05 ? mix3(cc, PEARL_T, 0.25) : mix3(deep, cc, clamp(1.2 - ly * 1.3, 0, 1))), true, 0.55);
    } else if (r3 < 0.8) {
      const s = (0.0026 + 0.0009 * r2) * sc;
      put(glow, PR.ico, M(tx, ty + s * 0.55, tz, rot, s, s * 0.88, s), (lx, ly) => mix3(deep, cc, 0.45 + 0.55 * (ly * 0.5 + 0.5)), true, 0.6);
    } else {
      const s = (0.0021 + 0.0006 * r2) * sc;
      put(glow, PR.ico, M(tx, ty + s * 0.5, tz, rot, s, s * 0.9, s), (lx, ly) => mix3(deep, cc, 0.4 + 0.6 * (ly * 0.5 + 0.5)), true, 0.6);
      put(glow, PR.ico, M(tx + s * 0.3, ty + s * 1.55, tz - s * 0.2, rot + 1, s * 0.72, s * 0.66, s * 0.72), (lx, ly) => mix3(deep, cc, 0.5 + 0.5 * (ly * 0.5 + 0.5)), true, 0.6);
    }
    obAdd(x, z, 0.0016 * sc);
  }
  function dome(x, y, z, sc, rot, rr, sink) {
    const r1 = fract(rr * 23.1), r2 = fract(rr * 37.7);
    const r = (0.003 + 0.0022 * r1) * sc, gc = gCol(x + 0.3, z, r2);
    if (sink > 0.0019) put(city, PR.skirt, M(x, y + 0.0002, z, rot, r * 1.005, sink + 0.0004, r * 1.005), (lx, ly, lz, wy) => mul3([0.62, 0.66, 0.72], aoF(wy, y, 0.004)), false);
    put(city, PR.dome, M(x, y, z, rot, r, r * 0.82, r), (lx, ly, lz, wy) => (ly > 0.84 ? GLASS : mul3(mix3(PEARL, PEARL_T, ly), aoF(wy, y, 0.0025))), true);
    put(glow, PR.ring8, M(x, y + r * 0.16, z, rot, r * 1.012, r * 0.1, r * 1.012), gc, false, 0.2);
    obAdd(x, z, r);
  }
  function energy(x, y, z, sc, rot, rr, sink) {
    const r1 = fract(rr * 29.3), r2 = fract(rr * 61.7);
    if (r1 < 0.55) {
      const Hm = Math.min(0.026, (0.012 + 0.007 * r2) * sc), rh = 0.0062 * sc, rad = 0.0021 * sc;
      put(city, PR.hex, M(x, y - sink, z, rot, 0.0012 * sc, 0.0014 * sc + sink, 0.0012 * sc), (lx, ly, lz, wy) => mul3(GRAPH, aoF(wy, y, 0.002)), true);
      put(city, PR.trunk, M(x, y - sink, z, rot, 0.0005 * sc, Hm + sink, 0.0005 * sc), (lx, ly, lz, wy) => mul3(PEARL, aoF(wy, y)), false);
      put(glow, PR.oct, M(x, y + Hm + 0.0005, z, 0, 0.00045 * sc, 0.0008 * sc, 0.00045 * sc), GL[1], false, 0.3);
      turb.push(x, y + Hm - rh * 0.5 - 0.0008 * sc, z, rad, rh, rand() * TAU, 1.2 + rand() * 1.4);
      obAdd(x, z, 0.0012 * sc);
    } else {
      const Hm = (0.007 + 0.005 * r2) * sc, ty = y + Hm;
      put(city, PR.trunk, M(x, y - sink, z, rot, 0.0006 * sc, Hm + sink, 0.0006 * sc), (lx, ly, lz, wy) => mul3(SILVER, aoF(wy, y)), false);
      const pw = 0.0016 * sc, pl = 0.0036 * sc, tilt = 0.6;
      const cIn = [0.1, 0.2, 0.46], cOut = [0.22, 0.42, 0.78];
      for (let k = 0; k < 3; k++) {
        const a = rot + k * TAU / 3, dx = Math.sin(a), dz = Math.cos(a), tx = dz, tz = -dx;
        const h0 = ty - 0.0003, ox = dx * pl * Math.cos(tilt), oy = pl * Math.sin(tilt), oz = dz * pl * Math.cos(tilt);
        const A = [x - tx * pw * 0.4, h0, z - tz * pw * 0.4], B = [x + tx * pw * 0.4, h0, z + tz * pw * 0.4];
        const C = [x + ox + tx * pw, h0 + oy, z + oz + tz * pw], D = [x + ox - tx * pw, h0 + oy, z + oz - tz * pw];
        quad(city, A, B, C, D, cIn, cIn, cOut, cOut, true);
      }
      put(glow, PR.oct, M(x, ty + 0.0007 * sc, z, 0, 0.0004 * sc, 0.0007 * sc, 0.0004 * sc), GL[3], false, 0.3);
      obAdd(x, z, 0.0009 * sc);
    }
  }
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i], x = s[0], z = s[1], y = s[2], kind = s[3] | 0, sc = s[4] || 1, rot = s[5] || 0, rr = s[6] == null ? 0.5 : s[6];
    const sink = sinkAt(x, z, y, 0.0022 * sc);
    if (kind === 0) tower(x, y, z, sc, rot, rr, sink);
    else if (kind === 1) bioTree(x, y, z, sc, rot, rr, sink);
    else if (kind === 2) dome(x, y, z, sc, rot, rr, sink);
    else energy(x, y, z, sc, rot, rr, sink);
  }

  // ---------- free-land finder ----------
  function findSpot(cx, cz, rmax, clr, tries, flatTol) {
    for (let k = 0; k < tries; k++) {
      const a = rand() * TAU, d = Math.sqrt(rand()) * rmax, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!walkable(x, z, clr)) continue;
      if (flatTol) {
        const h = H(x, z); let ok = true;
        for (let j = 0; j < 4; j++) { const b = j * PI / 2; if (Math.abs(H(x + Math.cos(b) * clr, z + Math.sin(b) * clr) - h) > flatTol || !FREE(x + Math.cos(b) * clr, z + Math.sin(b) * clr)) { ok = false; break; } }
        if (!ok) continue;
      }
      return [x, z];
    }
    return null;
  }

  // ---------- holographic billboards ----------
  const bbAcc = Acc();
  let bbTex = null;
  {
    const W = 64, D = new Uint8Array(W * W * 4);
    const px = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= W) return; const i = (y * W + x) * 4; D[i] = r; D[i + 1] = g; D[i + 2] = b; D[i + 3] = 255; };
    const disc = (cx, cy, rad, r, g, b) => { for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) px(x, y, r, g, b); };
    for (let q = 0; q < 4; q++) {
      const ox = (q & 1) * 32, oy = (q >> 1) * 32;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const t = y / 31, scan = (y & 1) ? 0.86 : 1;
        px(ox + x, oy + y, (20 + 60 * t) * scan, (40 + 30 * (1 - t)) * scan, (110 + 90 * t) * scan);
      }
      if ((q & 1) === 0) {
        const open = q >> 1;
        for (let y = 6; y < 25; y++) for (let x = 6; x < 26; x++) {
          const ex = Math.max(Math.abs(x - 15.5) - 6, 0), ey = Math.max(Math.abs(y - 15.5) - 5, 0);
          if (ex * ex + ey * ey < 16 && ex * ex + ey * ey > 7) px(ox + x, oy + y, 120, 240, 255);
        }
        if (open) { disc(ox + 12, oy + 18, 2.4, 140, 255, 255); disc(ox + 20, oy + 18, 2.4, 140, 255, 255); }
        else for (let x = -2; x <= 2; x++) { px(ox + 12 + x, oy + 18, 140, 255, 255); px(ox + 20 + x, oy + 18, 140, 255, 255); }
        for (let x = -4; x <= 4; x++) { const y = Math.round(12 - 2.2 * Math.cos(x / 4 * 1.3)); px(ox + 16 + x, oy + y, 255, 140, 220); px(ox + 16 + x, oy + y - 1, 255, 140, 220); }
        for (let y = 25; y < 29; y++) px(ox + 16, oy + y, 200, 230, 255);
        disc(ox + 16, oy + 29, 1.6, 255, 210, 90);
      } else {
        const tw = q >> 1;
        disc(ox + 16, oy + 16, 7, 90, 230, 160);
        disc(ox + 14, oy + 18, 2.5, 150, 255, 200);
        for (let a = 0; a < 120; a++) {
          const t = a / 120 * TAU, x = 16 + 12 * Math.cos(t), y = 16 + (tw ? 3.4 : 2.6) * Math.sin(t) + (tw ? 1 : -1) * 0.25 * Math.cos(t) * 4;
          if (Math.sin(t) < 0 || Math.hypot(x - 16, (y - 16) * 2.2) > 7.5) px(ox + Math.round(x), oy + Math.round(y), 255, 130, 220);
        }
        const st = tw ? [[4, 5], [27, 26], [6, 27], [25, 4]] : [[5, 26], [26, 6], [3, 14], [28, 17]];
        for (const s of st) { px(ox + s[0], oy + s[1], 255, 255, 210); px(ox + s[0] + 1, oy + s[1], 255, 255, 210); px(ox + s[0], oy + s[1] + 1, 255, 255, 210); }
      }
    }
    bbTex = new T.DataTexture(D, W, W);
    bbTex.needsUpdate = true;
    if ('generateMipmaps' in bbTex) bbTex.generateMipmaps = true;
    bbTex.minFilter = 1008; bbTex.magFilter = 1006; // linear mipmap linear / linear
    texs.push(bbTex);
  }
  const bbUV = [];
  const bbSpots = [];
  {
    const seeds = [[-0.12, -0.12], [0.0, 0.085], [-0.155, 0.0], [0.05, -0.15]];
    for (const sd of seeds) {
      if (bbSpots.length >= 2) break;
      const f = findSpot(sd[0], sd[1], 0.05, 0.007, 200, 0.004);
      if (f) bbSpots.push(f);
    }
    bbSpots.forEach((f, i) => {
      const x = f[0], z = f[1], y = H(x, z);
      const ang = Math.atan2(x, z); // face outward
      const dx = Math.sin(ang), dz = Math.cos(ang), tx = dz, tz = -dx;
      const w = 0.0056, y0 = y + 0.008, y1 = y0 + 0.0105;
      for (const s of [-1, 1]) {
        put(city, PR.hex, M(x + tx * w * 0.8 * s, y - 0.002, z + tz * w * 0.8 * s, ang, 0.0005, y0 - y + 0.0025, 0.0005), (lx, ly, lz, wy) => mul3(GRAPH, aoF(wy, y, 0.003)), true);
      }
      put(city, PR.box, M(x, (y0 + y1) / 2, z, ang, w * 2 + 0.0012, y1 - y0 + 0.0012, 0.0006), GRAPH_D, true);
      put(city, PR.box, M(x, y - 0.001, z, ang, 0.006, 0.0024, 0.0034), GRAPH, true);
      const u0 = i ? 0.5 : 0, u1 = u0 + 0.5, e = 0.0004;
      for (const s of [1, -1]) {
        const ox = dx * e * s, oz = dz * e * s;
        const A = [x - tx * w * s + ox, y0, z - tz * w * s + oz], B = [x + tx * w * s + ox, y0, z + tz * w * s + oz];
        const C = [x + tx * w * s + ox, y1, z + tz * w * s + oz], Dd = [x - tx * w * s + ox, y1, z - tz * w * s + oz];
        const c1 = [1, 1, 1];
        tri(bbAcc, A, B, C, c1, c1, c1); tri(bbAcc, A, C, Dd, c1, c1, c1);
        bbUV.push(u0 + 0.008, 0.008, u1 - 0.008, 0.008, u1 - 0.008, 0.492, u0 + 0.008, 0.008, u1 - 0.008, 0.492, u0 + 0.008, 0.492);
      }
      obAdd(x, z, 0.009);
    });
  }

  // ---------- maglev skyway ring (floats just outside the ring road, over the shore) ----------
  const MAG_R = 0.229, MAG_Y = 0.052;
  {
    const N = 96, hw = 0.0021, th = 0.0011;
    for (let i = 0; i < N; i++) {
      const a0 = i / N * TAU, a1 = (i + 1) / N * TAU;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const P = (c, s, r, y) => [c * r, y, s * r];
      const ri = MAG_R - hw, ro = MAG_R + hw, yt = MAG_Y, yb = MAG_Y - th;
      const top = PEARL, side = [0.62, 0.66, 0.74], bot = GRAPH_D;
      quad(city, P(c0, s0, ri, yt), P(c0, s0, ro, yt), P(c1, s1, ro, yt), P(c1, s1, ri, yt), top, top, top, top);
      quad(city, P(c0, s0, ro, yt), P(c0, s0, ro, yb), P(c1, s1, ro, yb), P(c1, s1, ro, yt), side, side, side, side);
      quad(city, P(c1, s1, ri, yt), P(c1, s1, ri, yb), P(c0, s0, ri, yb), P(c0, s0, ri, yt), side, side, side, side);
      const gc = GL[0];
      quad(glow, P(c1, s1, ri + 0.0006, yb - 0.00005), P(c1, s1, ro - 0.0006, yb - 0.00005), P(c0, s0, ro - 0.0006, yb - 0.00005), P(c0, s0, ri + 0.0006, yb - 0.00005), gc, gc, gc, gc);
      quad(city, P(c1, s1, ri, yb), P(c1, s1, ri + 0.0006, yb), P(c0, s0, ri + 0.0006, yb), P(c0, s0, ri, yb), bot, bot, bot, bot);
      quad(city, P(c1, s1, ro - 0.0006, yb), P(c1, s1, ro, yb), P(c0, s0, ro, yb), P(c0, s0, ro - 0.0006, yb), bot, bot, bot, bot);
      const gm = GL[2];
      quad(glow, P(c0, s0, ri + 0.0002, yt + 0.00005), P(c0, s0, ri + 0.0005, yt + 0.00005), P(c1, s1, ri + 0.0005, yt + 0.00005), P(c1, s1, ri + 0.0002, yt + 0.00005), gm, gm, gm, gm);
      quad(glow, P(c0, s0, ro - 0.0005, yt + 0.00005), P(c0, s0, ro - 0.0002, yt + 0.00005), P(c1, s1, ro - 0.0002, yt + 0.00005), P(c1, s1, ro - 0.0005, yt + 0.00005), gm, gm, gm, gm);
    }
    for (let k = 0; k < 12; k++) {
      const a = (k + 0.5) / 12 * TAU, x = Math.cos(a) * MAG_R, z = Math.sin(a) * MAG_R;
      put(city, PR.cyl7, M(x, MAG_Y - th - 0.0012, z, -a, 0.0022, 0.0022, 0.0022), (lx, ly) => mix3(GRAPH_D, GRAPH, ly + 0.5), true);
      put(glow, PR.disc, M(x, MAG_Y - th - 0.00235, z, 0, 0.0018, 0.0018, 0.0018, PI / 2), GL[0]);
    }
  }

  // ---------- static meshes ----------
  const cityMesh = new T.Mesh(finish(city), lam());
  const glowMesh = new T.Mesh(finish(glow), bas());
  cityMesh.name = 'fc-city'; glowMesh.name = 'fc-glow';
  group.add(cityMesh, glowMesh);
  let bbMesh = null;
  if (bbAcc.p.length) {
    const g = finish(bbAcc);
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(bbUV), 2));
    const m = new T.MeshBasicMaterial({ map: bbTex, side: T.FrontSide });
    mats.push(m);
    bbMesh = new T.Mesh(g, m);
    bbMesh.name = 'fc-billboards';
    group.add(bbMesh);
  }

  // ---------- instanced helpers ----------
  const _c = new T.Color();
  function inst(acc, mat, count, name) {
    const im = new T.InstancedMesh(finish(acc), mat, Math.max(1, count));
    im.count = count;
    im.frustumCulled = false;
    im.name = name;
    group.add(im);
    return im;
  }
  const setCol = (im, i, c) => im.setColorAt(i, _c.setRGB(c[0], c[1], c[2]));

  // turbine rotors
  let rotorIM = null;
  if (turb.length) {
    const a = Acc(), w = [0.92, 0.95, 0.99], tip = [0.55, 0.95, 1.0];
    for (let b = 0; b < 3; b++) for (let j = 0; j < 5; j++) {
      const t0 = j / 5, t1 = (j + 1) / 5, aa = b * TAU / 3, tw = TAU / 3 * 0.85;
      const a0 = aa + t0 * tw, a1 = aa + t1 * tw, y0 = t0 - 0.5, y1 = t1 - 0.5;
      const bow0 = 0.75 + 0.25 * Math.sin(t0 * PI), bow1 = 0.75 + 0.25 * Math.sin(t1 * PI);
      const p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
      quad(a, p(a0, bow0 * 0.62, y0), p(a0, bow0, y0), p(a1, bow1, y1), p(a1, bow1 * 0.62, y1), w, tip, tip, w, true);
    }
    rotorIM = inst(a, lam({ side: T.DoubleSide }), turb.length / 7, 'fc-turbines');
  }

  // ---------- limbs (shared by every walker) ----------
  const limbAcc = Acc();
  { const g = new T.CylinderGeometry(0.78, 1, 1, 6, 1); g.translate(0, -0.5, 0); const pr = proto(g); put(limbAcc, pr, M(0, 0, 0, 0, 1, 1, 1), (lx, ly) => mix3([0.55, 0.57, 0.62], [1, 1, 1], ly + 1), true); }

  // ---------- android ----------
  const NA = LOW ? 6 : 10, ND = LOW ? 2 : 4, NM = LOW ? 1 : 2, NDR = LOW ? 3 : 6;
  const AND = { Lt: 0.0029, Ls: 0.0028, hip: 0.0059, hx: 0.00082, sh: 0.0089, sx: 0.00185, arm: 0.0041 };
  const andBody = Acc(), andGlow = Acc();
  {
    const W = [0.95, 0.96, 0.98];
    put(andBody, PR.box, M(0, 0.0062, 0, 0, 0.0022, 0.0009, 0.0013), GRAPH, true);
    put(andBody, PR.caps, M(0, 0.0081, 0, 0, 0.00125, 0.00105, 0.00092), (lx, ly) => (ly < -0.9 ? GRAPH : mix3(mul3(W, 0.82), W, sstep(-1.2, 0.8, ly))), false);
    put(andBody, PR.cyl7, M(0, 0.0098, 0, 0, 0.00035, 0.0009, 0.00035), GRAPH);
    put(andBody, PR.sph, M(0, 0.0112, 0, 0, 0.00128, 0.00135, 0.00125), (lx, ly) => mix3(mul3(W, 0.8), W, ly * 0.5 + 0.5), false);
    for (const s of [-1, 1]) put(andBody, PR.ico, M(s * AND.sx, AND.sh, 0, 0, 0.0005, 0.0005, 0.0005), GRAPH_D, true);
    { const g = new T.SphereGeometry(0.00136, 8, 2, PI * 0.12, PI * 0.76, PI * 0.36, PI * 0.22); put(andGlow, proto(g), M(0, 0.0112, 0, 0, 1, 1, 1), [1, 1, 1], false, 0.3); }
    put(andGlow, PR.oct, M(0, 0.0085, 0.00098, 0, 0.00035, 0.00035, 0.0002), [1, 1, 1], false, 0.2);
  }
  // ---------- robot dog ----------
  const DOG = { L: 0.003, hip: 0.0031, fx: 0.00082, fz: 0.0021 };
  const dogBody = Acc(), dogGlow = Acc();
  {
    const Y = [1.0, 0.78, 0.22];
    put(dogBody, PR.caps, M(0, 0.0039, 0, 0, 0.00115, 0.0019, 0.00095, PI / 2), (lx, ly, lz) => (lz < -0.25 ? Y : lz > 0.6 ? GRAPH_D : GRAPH), false);
    put(dogBody, PR.box, M(0, 0.0052, 0.0033, 0, 0.0017, 0.0015, 0.0019), (lx, ly) => mix3(GRAPH, [0.5, 0.52, 0.58], ly + 0.5), true);
    put(dogBody, PR.box, M(0, 0.0047, 0.0044, 0, 0.0011, 0.0008, 0.0012), GRAPH_D, true);
    for (const s of [-1, 1]) put(dogBody, PR.cone6, M(s * 0.0006, 0.0059, 0.0031, 0, 0.00035, 0.0011, 0.00025, -0.15, s * 0.35), Y, true);
    put(dogBody, PR.trunk, M(0, 0.0043, -0.0028, 0, 0.0002, 0.0026, 0.0002, -0.75), GRAPH, false);
    put(dogGlow, PR.box, M(0, 0.0054, 0.00425, 0, 0.0013, 0.00035, 0.0002), [1, 1, 1]);
    put(dogGlow, PR.oct, M(0, 0.0059, -0.0045, 0, 0.0004, 0.0004, 0.0004), [1, 1, 1], false, 0.3);
    for (let k = 0; k < 3; k++) put(dogGlow, PR.box, M(0, 0.00505, -0.0008 + k * 0.0009, 0, 0.0004, 0.0002, 0.0004), [1, 1, 1]);
  }
  // ---------- friendly mech walker ----------
  const MECH = { Lt: 0.0074, Ls: 0.0074, hip: 0.0157, hx: 0.0042, sx: 0.0098, sh: 0.0262, arm: 0.0085 };
  const mechBody = Acc(), mechGlow = Acc();
  {
    const O = [1.0, 0.58, 0.24], W = [0.97, 0.97, 0.95];
    put(mechBody, PR.box, M(0, 0.0165, 0, 0, 0.0115, 0.0034, 0.0068), GRAPH, true);
    put(mechBody, PR.sph, M(0, 0.0255, 0, 0, 0.0092, 0.0084, 0.0086), (lx, ly) => (ly < -0.25 ? mix3(mul3(O, 0.75), O, ly + 1) : mix3(mul3(W, 0.85), W, ly)), false);
    put(mechBody, PR.trunk, M(0.0035, 0.032, -0.002, 0, 0.00035, 0.0068, 0.00035, -0.2, -0.25), GRAPH, false);
    for (const s of [-1, 1]) put(mechBody, PR.sphS, M(s * 0.0093, 0.0262, 0, 0, 0.0022, 0.0022, 0.0022), GRAPH, false);
    put(mechBody, PR.box, M(0, 0.0272, 0.0078, 0, 0.0108, 0.0052, 0.0018), GRAPH_D, true);
    for (const s of [-1, 1]) put(mechGlow, PR.disc, M(s * 0.0027, 0.0275, 0.00875, 0, 0.0017, 0.0019, 1), [1, 1, 1]);
    put(mechGlow, PR.box, M(0, 0.0258, 0.0087, 0, 0.0032, 0.0004, 0.0002), [1, 0.55, 0.85]);
    put(mechGlow, PR.oct, M(0.0049, 0.0385, -0.0033, 0, 0.0008, 0.0008, 0.0008), [1, 1, 1], false, 0.3);
    put(mechGlow, PR.box, M(0, 0.0185, 0.0035, 0, 0.007, 0.0006, 0.0002), [1, 1, 1]);
  }
  // ---------- delivery drone ----------
  const droneBody = Acc(), droneGlow = Acc();
  {
    const W = [0.94, 0.95, 0.98];
    put(droneBody, PR.cyl7, M(0, 0, 0, 0, 0.0015, 0.0007, 0.0015), (lx, ly) => (ly > 0 ? W : GRAPH), true);
    for (const a of [PI / 4, -PI / 4]) put(droneBody, PR.box, M(0, 0.0001, 0, a, 0.00045, 0.0003, 0.0058), GRAPH, true);
    for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; put(droneBody, PR.cyl7, M(Math.sin(a) * 0.0027, 0.00035, Math.cos(a) * 0.0027, 0, 0.00038, 0.0006, 0.00038), GRAPH_D, true); }
    put(droneBody, PR.box, M(0, -0.0018, 0, 0.3, 0.0018, 0.0016, 0.0018), (lx, ly) => (Math.abs(lx) < 0.1 ? [0.3, 0.85, 0.95] : mix3([0.72, 0.5, 0.3], [0.92, 0.7, 0.44], ly + 0.5)), true);
    put(droneBody, PR.box, M(0, -0.0006, 0, 0, 0.00015, 0.0009, 0.00015), GRAPH_D);
    put(droneGlow, PR.disc, M(0, -0.00037, 0, 0, 0.0009, 0.0009, 0.0009, PI / 2), [0.4, 0.95, 1]);
    const nav = [[1, 0.25, 0.35], [0.3, 1, 0.5], [0.3, 1, 0.5], [1, 0.25, 0.35]];
    for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; put(droneGlow, PR.oct, M(Math.sin(a) * 0.0027, -0.0001, Math.cos(a) * 0.0027, 0, 0.00028, 0.00028, 0.00028), nav[k]); }
  }
  const rotorAcc = Acc();
  put(rotorAcc, PR.box, M(0, 0, 0, 0, 0.0026, 0.00008, 0.00034), [0.82, 0.86, 0.92], true);
  put(rotorAcc, PR.box, M(0, 0, 0, PI / 2, 0.0026, 0.00008, 0.00034), [0.82, 0.86, 0.92], true);

  // ---------- hover car ----------
  const carBody = Acc(), carGlow = Acc();
  {
    put(carBody, PR.pod, M(0, 0, 0, 0, 0.0047, 0.0026, 0.0105), (lx, ly) => mix3([0.6, 0.62, 0.68], [1, 1, 1], sstep(-0.5, 0.35, ly)), false);
    put(carBody, PR.canopy, M(0, 0.0008, 0.0009, 0, 0.0016, 0.0012, 0.0029), (lx, ly) => mix3([0.06, 0.1, 0.18], [0.3, 0.5, 0.7], ly * ly), false);
    for (const s of [-1, 1]) put(carBody, PR.box, M(s * 0.0027, -0.0002, -0.0028, s * 0.35, 0.0016, 0.00025, 0.0026), GRAPH, true);
    put(carBody, PR.box, M(0, 0.0011, -0.0042, 0, 0.0002, 0.0012, 0.0016, 0.4), GRAPH, true);
    put(carGlow, PR.box, M(0, 0.0001, -0.0049, 0, 0.0032, 0.00045, 0.0004), [1, 0.18, 0.42]);
    put(carGlow, PR.disc, M(0, -0.0017, 0, 0, 0.0018, 0.0042, 1, PI / 2), [0.35, 0.95, 1]);
    put(carGlow, PR.box, M(0, 0.0001, 0.0049, 0, 0.0016, 0.0003, 0.0003), [1, 1, 0.92]);
  }
  // ---------- maglev pod ----------
  const podBody = Acc(), podGlow = Acc();
  {
    put(podBody, PR.pod, M(0, 0, 0, 0, 0.0034, 0.0028, 0.0118), (lx, ly) => (ly < -0.3 ? [0.35, 0.38, 0.45] : mix3([0.85, 0.88, 0.93], [1, 1, 1], ly)), false);
    for (const s of [-1, 1]) put(podGlow, PR.box, M(s * 0.00172, 0.0003, 0, 0, 0.0001, 0.0006, 0.0074), [0.55, 0.95, 1]);
    put(podGlow, PR.box, M(0, -0.00135, 0, 0, 0.0016, 0.0001, 0.008), [1, 0.45, 0.9]);
  }

  // ---------- walkers ----------
  const walkers = [];
  // navigation grid: connected patches of open, gently sloped free land
  const GC = 0.004, GN = 108, G0 = -0.216;
  const cellOf = (x, z) => { const i = Math.floor((x - G0) / GC), j = Math.floor((z - G0) / GC); return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i; };
  function buildNav(clr, base) {
    const ok = new Uint8Array(GN * GN), hh = new Float32Array(GN * GN), comp = new Int32Array(GN * GN).fill(-1);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const c = j * GN + i;
      if (base && !base.ok[c]) continue;
      const x = G0 + (i + 0.5) * GC, z = G0 + (j + 0.5) * GC;
      if (x * x + z * z > 0.0441) continue;
      if (!walkable(x, z, clr)) continue;
      ok[c] = 1; hh[c] = base ? base.hh[c] : H(x, z);
    }
    const comps = [], q = new Int32Array(GN * GN);
    for (let c0 = 0; c0 < GN * GN; c0++) {
      if (!ok[c0] || comp[c0] >= 0) continue;
      const id = comps.length, list = [];
      let qh = 0, qt = 0; q[qt++] = c0; comp[c0] = id;
      while (qh < qt) {
        const c = q[qh++]; list.push(c);
        const i = c % GN, j = (c - i) / GN;
        for (let k = 0; k < 4; k++) {
          const ii = i + (k === 0 ? 1 : k === 1 ? -1 : 0), jj = j + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (ii < 0 || jj < 0 || ii >= GN || jj >= GN) continue;
          const n = jj * GN + ii;
          if (!ok[n] || comp[n] >= 0 || Math.abs(hh[n] - hh[c]) > GC * 0.9) continue;
          comp[n] = id; q[qt++] = n;
        }
      }
      comps.push(list);
    }
    const big = comps.map((l, i) => i).filter((i) => comps[i].length >= 40).sort((a, b) => comps[b].length - comps[a].length);
    return { ok, hh, comp, comps, big };
  }
  const navS = buildNav(0.001, null);
  const navM = buildNav(0.0045, navS);
  const cellXZ = (c, o) => { const i = c % GN, j = (c - i) / GN; o[0] = G0 + (i + 0.5) * GC; o[1] = G0 + (j + 0.5) * GC; return o; };
  const _cx = [0, 0];
  function addWalker(kind, clr, spd, sep, rmin, rmax, turn, legL, amp) {
    const nav = kind === 2 ? navM : navS;
    if (!nav.big.length) return null;
    let tot = 0; for (const b of nav.big) tot += nav.comps[b].length;
    for (let k = 0; k < 300; k++) {
      let r = rand() * tot, ci = nav.big[0];
      for (const b of nav.big) { r -= nav.comps[b].length; if (r <= 0) { ci = b; break; } }
      const list = nav.comps[ci], c = list[Math.floor(rand() * list.length)];
      cellXZ(c, _cx);
      const fx = _cx[0], fz = _cx[1];
      if (!walkable(fx, fz, clr)) continue;
      let close = false;
      for (const o of walkers) if (Math.hypot(o.x - fx, o.z - fz) < (o.sep + sep) * 1.5) close = true;
      if (close && k < 250) continue;
      const w = { kind, nav, comp: ci, x: fx, z: fz, y: H(fx, fz), yaw: rand() * TAU, tx: fx, tz: fz, spd, v: 0, ph: rand() * TAU, clr, sep, rmin, rmax, turn, wait: rand() * 1.5, need: true, legL, amp, phk: TAU / (4 * legL * Math.sin(amp)), fr: k & 3, stuck: 0, cool: 0 };
      walkers.push(w);
      return w;
    }
    return null;
  }
  for (let i = 0; i < NA; i++) addWalker(0, 0.0007, 0.0055 + rand() * 0.002, 0.0035, 0.015, 0.05, 2.6, AND.Lt + AND.Ls, 0.42);
  for (let i = 0; i < ND; i++) addWalker(1, 0.001, 0.0085 + rand() * 0.002, 0.005, 0.015, 0.05, 3.2, DOG.L, 0.5);
  for (let i = 0; i < NM; i++) addWalker(2, 0.0045, 0.0032, 0.016, 0.02, 0.05, 0.9, MECH.Lt + MECH.Ls, 0.3);
  const andW = walkers.filter((w) => w.kind === 0), dogW = walkers.filter((w) => w.kind === 1), mechW = walkers.filter((w) => w.kind === 2);

  const andIM = inst(andBody, lam(), andW.length, 'fc-androids');
  const andGIM = inst(andGlow, bas(), andW.length, 'fc-android-glow');
  const dogIM = inst(dogBody, lam(), dogW.length, 'fc-dogs');
  const dogGIM = inst(dogGlow, bas(), dogW.length, 'fc-dog-glow');
  const mechIM = inst(mechBody, lam(), mechW.length, 'fc-mechs');
  const mechGIM = inst(mechGlow, bas(), mechW.length, 'fc-mech-glow');
  const NLIMB = andW.length * 6 + dogW.length * 4 + mechW.length * 8;
  const limbIM = inst(limbAcc, lam(), NLIMB, 'fc-limbs');
  {
    const tints = [[1, 1, 1], [0.8, 0.9, 1], [0.86, 0.84, 1], [0.84, 1, 0.92]];
    const vis = [GL[0], GL[2], GL[3], GL[1]];
    let li = 0;
    andW.forEach((w, i) => {
      setCol(andIM, i, tints[i % 4]); setCol(andGIM, i, vis[(i * 3) % 4]);
      w.li = li;
      for (let k = 0; k < 6; k++) setCol(limbIM, li++, k < 4 ? [0.9, 0.92, 0.96] : tints[i % 4]);
    });
    dogW.forEach((w, i) => { setCol(dogIM, i, [1, 1, 1]); setCol(dogGIM, i, i & 1 ? GL[2] : GL[0]); w.li = li; for (let k = 0; k < 4; k++) setCol(limbIM, li++, [0.36, 0.38, 0.44]); });
    mechW.forEach((w, i) => {
      setCol(mechIM, i, i ? [0.82, 0.95, 1] : [1, 1, 1]); setCol(mechGIM, i, i ? GL[1] : GL[0]); w.li = li;
      for (let k = 0; k < 8; k++) setCol(limbIM, li++, k < 4 ? [0.62, 0.64, 0.7] : k < 6 ? [0.3, 0.32, 0.38] : [1, 0.62, 0.3]);
    });
  }

  // ---------- drones ----------
  const drones = [];
  for (let i = 0; i < NDR; i++) {
    const f = findSpot(-0.08 + (i % 3) * 0.06, -0.1 + Math.floor(i / 3) * 0.12, 0.08, 0, 40, 0) || [-0.1, -0.1];
    const y = H(f[0], f[1]) + 0.025;
    drones.push({ x: f[0], z: f[1], y, tx: f[0], tz: f[1], yaw: rand() * TAU, v: 0, hold: rand() * 2, rot: rand() * TAU, pitch: 0, roll: 0, need: true, alt: 0.022 + rand() * 0.01, g0: y - 0.025, g1: y - 0.025 });
  }
  const droneIM = inst(droneBody, lam(), drones.length, 'fc-drones');
  const droneGIM = inst(droneGlow, bas(), drones.length, 'fc-drone-glow');
  const rotIM = inst(rotorAcc, lam(), drones.length * 4, 'fc-drone-rotors');
  drones.forEach((d, i) => setCol(droneIM, i, i % 3 === 1 ? [0.85, 0.95, 1] : [1, 1, 1]));

  // ---------- hover car lanes ----------
  const lanes = [];
  function makeLane(fx, base, n, dir, speed, cars) {
    const N = 360, px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
    const req = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = dir > 0 ? i / N : 1 - i / N, p = fx(u); px[i] = p[0]; pz[i] = p[1];
      let m = -1;
      for (let k = 0; k < 9; k++) {
        const a = k * TAU / 8, r = k ? 0.011 : 0;
        m = Math.max(m, H(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r));
      }
      req[i] = Math.max(base, m + 0.017);
    }
    const dil = new Float32Array(N), R1 = 18;
    for (let i = 0; i < N; i++) { let m = 0; for (let k = -R1; k <= R1; k++) m = Math.max(m, req[(i + k + N) % N]); dil[i] = m; }
    let cur = dil;
    for (let pass = 0; pass < 2; pass++) {
      const out = new Float32Array(N), R2 = 9;
      for (let i = 0; i < N; i++) { let s = 0; for (let k = -R2; k <= R2; k++) s += cur[(i + k + N) % N]; out[i] = s / (2 * R2 + 1); }
      cur = out;
    }
    for (let i = 0; i < N; i++) py[i] = cur[i];
    const qx = new Float32Array(N), qy = new Float32Array(N), qz = new Float32Array(N), qw = new Float32Array(N);
    let len = 0;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, k = (i - 1 + N) % N;
      const dx = px[j] - px[k], dz = pz[j] - pz[k], dy = py[j] - py[k], dl = Math.hypot(dx, dz);
      len += Math.hypot(px[(i + 1) % N] - px[i], pz[(i + 1) % N] - pz[i]);
      const yaw = Math.atan2(dx, dz);
      const j2 = (i + 2) % N, k2 = (i - 2 + N) % N;
      const y1 = Math.atan2(px[j2] - px[i], pz[j2] - pz[i]), y0 = Math.atan2(px[i] - px[k2], pz[i] - pz[k2]);
      const kap = wrapA(y1 - y0) / (dl + 1e-9);
      const roll = clamp(-kap * 0.022, -0.55, 0.55), pitch = clamp(-Math.atan2(dy, dl) * 0.8, -0.3, 0.3);
      _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
      qx[i] = _q.x; qy[i] = _q.y; qz[i] = _q.z; qw[i] = _q.w;
    }
    for (let i = 1; i < N; i++) { const d = qx[i] * qx[i - 1] + qy[i] * qy[i - 1] + qz[i] * qz[i - 1] + qw[i] * qw[i - 1]; if (d < 0) { qx[i] = -qx[i]; qy[i] = -qy[i]; qz[i] = -qz[i]; qw[i] = -qw[i]; } }
    const lane = { N, px, py, pz, qx, qy, qz, qw, dir, rate: speed / (len / N), cars: [] };
    for (let c = 0; c < cars; c++) lane.cars.push((c / cars) * N + rand() * N / cars * 0.4);
    lanes.push(lane);
    return lane;
  }
  makeLane((u) => { const a = u * TAU, r = 0.247 + 0.006 * Math.sin(3 * a + 1); return [Math.cos(a) * r, Math.sin(a) * r]; }, 0.03, 0, 1, 0.05, LOW ? 3 : 4);
  makeLane((u) => { const a = u * TAU; return [-0.166 + Math.cos(a) * 0.032, 0.012 + Math.sin(a) * 0.1]; }, 0.072, 0, -1, 0.034, LOW ? 1 : 2);
  makeLane((u) => { const a = u * TAU; return [0.128 + Math.cos(a) * 0.064, 0.1 + Math.sin(a) * 0.074]; }, 0.088, 0, 1, 0.04, LOW ? 1 : 2);
  makeLane((u) => { const a = u * TAU; return [-0.04 + Math.cos(a) * 0.115 + 0.012 * Math.sin(2 * a), 0.115 + Math.sin(a) * 0.05]; }, 0.118, 0, -1, 0.045, LOW ? 1 : 2);
  makeLane((u) => { const a = u * TAU; return [LAKE[0] + Math.cos(a) * 0.044, LAKE[1] + Math.sin(a) * 0.044]; }, 0.04, 0, -1, 0.03, LOW ? 1 : 2);
  const carList = [];
  lanes.forEach((L, li) => L.cars.forEach((s, ci) => carList.push({ L, s })));
  const carIM = inst(carBody, lam(), carList.length, 'fc-cars');
  const carGIM = inst(carGlow, bas(), carList.length, 'fc-car-glow');
  {
    const tints = [[1, 1, 1], [1, 0.86, 0.6], [0.7, 0.92, 1], [1, 0.72, 0.85], [0.75, 1, 0.82], [0.88, 0.8, 1]];
    carList.forEach((c, i) => setCol(carIM, i, tints[i % tints.length]));
  }
  // maglev train
  const NPOD = 3;
  const podIM = inst(podBody, lam(), NPOD, 'fc-maglev');
  const podGIM = inst(podGlow, bas(), NPOD, 'fc-maglev-glow');

  // ---------- holo whale and floating garden (extras) ----------
  let whale = null, whaleTail = null, garden = null, gardenBase = 0, whalePath = null;
  if (!LOW) {
    const wa = Acc(), ta = Acc();
    const holo = (ly, lz) => { const band = 0.5 + 0.5 * Math.cos(lz * 38); return mix3([0.25, 0.55, 1.0], [0.55, 0.95, 1.0], 0.35 + 0.4 * band + 0.25 * sstep(-0.3, 0.4, ly)); };
    put(wa, PR.whale, M(0, 0, 0, 0, 0.0115, 0.0085, 0.032), (lx, ly, lz) => holo(ly, lz), false, 0.45);
    for (const s of [-1, 1]) put(wa, PR.ico, M(s * 0.005, -0.0021, 0.0045, 0, 0.0042, 0.0005, 0.0018, 0, -s * 0.45), [0.45, 0.8, 1], true, 0.4);
    put(wa, PR.ico, M(0, 0.0036, -0.004, 0, 0.0004, 0.0018, 0.0022, -0.5), [0.5, 0.85, 1], true, 0.4);
    for (const s of [-1, 1]) put(wa, PR.disc, M(s * 0.0042, 0.0005, 0.0112, s * PI / 2, 0.0006, 0.0006, 1), [1, 1, 1]);
    for (const s of [-1, 1]) {
      const A = [0, 0, 0.0007], B = [s * 0.0085, 0.0003, -0.0045], C = [s * 0.0036, 0, -0.0028], Dd = [0, 0, -0.0012];
      const c0 = [0.55, 0.9, 1], c1 = [0.95, 0.6, 1];
      quad(ta, A, B, C, Dd, c0, c1, c1, c0, true);
    }
    put(ta, PR.box, M(0, 0, 0.002, 0, 0.0016, 0.0009, 0.004), [0.4, 0.75, 1], true, 0.4);
    whale = new T.Mesh(finish(wa), bas());
    whaleTail = new T.Mesh(finish(ta), bas({ side: T.DoubleSide }));
    whaleTail.position.set(0, 0, -0.0155);
    whale.add(whaleTail);
    whale.name = 'fc-holo-whale';
    group.add(whale);
    // whale loop: auto-lifted so it never dips toward the terrain
    const N = 240, wx = new Float32Array(N), wy = new Float32Array(N), wz = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, c = Math.cos(-0.5), s = Math.sin(-0.5), ex = Math.cos(a) * 0.13, ez = Math.sin(a) * 0.065;
      wx[i] = 0.01 + ex * c - ez * s; wz[i] = 0.1 + ex * s + ez * c;
      let m = 0; for (let k = 0; k < 9; k++) { const b = k * TAU / 8, r = k ? 0.02 : 0; m = Math.max(m, H(wx[i] + Math.cos(b) * r, wz[i] + Math.sin(b) * r)); }
      wy[i] = Math.max(0.168, m + 0.05);
    }
    const sm = new Float32Array(N);
    for (let i = 0; i < N; i++) { let m = 0; for (let k = -20; k <= 20; k++) m = Math.max(m, wy[(i + k + N) % N]); sm[i] = m; }
    for (let i = 0; i < N; i++) { let s = 0; for (let k = -12; k <= 12; k++) s += sm[(i + k + N) % N]; wy[i] = s / 25; }
    whalePath = { N, wx, wy, wz, s: 0 };

    const ga = Acc(), gg = Acc();
    let f = null;
    for (let k = 0; k < 400 && !f; k++) { const c = findSpot(-0.04, -0.17, 0.035, 0.004, 1, 0); if (c && H(c[0], c[1]) < 0.06) f = c; }
    f = f || [-0.04, -0.17];
    put(ga, PR.cone6, M(0, 0, 0, 0, 0.0125, 0.0165, 0.0125, PI), (lx, ly) => mix3([0.2, 0.2, 0.25], [0.42, 0.4, 0.44], 1 - ly), true);
    put(ga, PR.cyl7, M(0, 0.0006, 0, 0, 0.0128, 0.0014, 0.0128), (lx, ly) => (ly > 0.3 ? [0.32, 0.72, 0.42] : [0.4, 0.36, 0.34]), true);
    put(ga, PR.trunk, M(0.003, 0.001, -0.002, 0, 0.0006, 0.008, 0.0006), (lx, ly) => mix3(SILVER, PEARL_T, ly), false);
    put(gg, PR.umb, M(0.003, 0.0088, -0.002, 0, 0.0052, 0.0036, 0.0052), (lx, ly) => (ly < -0.05 ? [0.8, 1, 0.9] : mix3([0.2, 0.55, 0.35], CANOPY[0], clamp(1.2 - ly * 1.3, 0, 1))), true, 0.55);
    put(ga, PR.dome, M(-0.0055, 0.0011, 0.003, 0, 0.0034, 0.0028, 0.0034), (lx, ly) => (ly > 0.84 ? GLASS : PEARL), true);
    put(gg, PR.ring8, M(0, -0.0035, 0, 0, 0.0098, 0.0009, 0.0098), GL[0], false, 0.2);
    put(gg, PR.oct, M(0, -0.0168, 0, 0, 0.0012, 0.0016, 0.0012), GL[2], false, 0.2);
    put(gg, PR.ring8, M(-0.0055, 0.0015, 0.003, 0, 0.00345, 0.0003, 0.00345), GL[3], false, 0.2);
    garden = new T.Group();
    garden.name = 'fc-sky-garden';
    garden.add(new T.Mesh(finish(ga), lam()), new T.Mesh(finish(gg), bas()));
    gardenBase = H(f[0], f[1]) + 0.06;
    garden.position.set(f[0], gardenBase, f[1]);
    group.add(garden);
  }

  // ---------- rising light motes ----------
  let motes = null, mPos = null, mVel = null;
  const NP = LOW ? 0 : 160;
  if (NP) {
    const S = 16, D = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5) / 7.5, a = Math.max(0, 1 - d), i = (y * S + x) * 4;
      D[i] = D[i + 1] = D[i + 2] = 255; D[i + 3] = Math.round(255 * a * a);
    }
    const tex = new T.DataTexture(D, S, S); tex.needsUpdate = true; tex.magFilter = 1006; tex.minFilter = 1006; tex.generateMipmaps = false; texs.push(tex);
    mPos = new Float32Array(NP * 3); mVel = new Float32Array(NP * 4);
    const col = new Float32Array(NP * 3);
    for (let i = 0; i < NP; i++) {
      spawnMote(i, true);
      const c = GL[i % 4]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(mPos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.boundingSphere = null; geos.push(g);
    const m = new T.PointsMaterial({ size: 0.0035, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
    mats.push(m);
    motes = new T.Points(g, m);
    motes.frustumCulled = false;
    motes.name = 'fc-motes';
    group.add(motes);
  }
  function spawnMote(i, first) {
    let x = 0, z = 0, h = 0;
    for (let k = 0; k < 12; k++) {
      const a = rand() * TAU, r = Math.sqrt(rand()) * 0.2;
      x = Math.cos(a) * r; z = Math.sin(a) * r; h = H(x, z);
      if (h > 0.006) break;
    }
    mPos[i * 3] = x; mPos[i * 3 + 1] = Math.max(h, 0) + (first ? rand() * 0.07 : 0.002); mPos[i * 3 + 2] = z;
    mVel[i * 4] = 0.004 + rand() * 0.006; mVel[i * 4 + 1] = Math.max(h, 0) + 0.06 + rand() * 0.04; mVel[i * 4 + 2] = rand() * TAU; mVel[i * 4 + 3] = 0.6 + rand();
  }

  // ---------- animation ----------
  const Bm = new T.Matrix4(), Lm = new T.Matrix4(), Wm = new T.Matrix4(), qa = new T.Quaternion(), qb = new T.Quaternion();
  const V0 = new T.Vector3(), V1 = new T.Vector3(), S1 = new T.Vector3(1, 1, 1);
  function body(w, bob, roll, pitch) {
    _e.set(pitch || 0, w.yaw, roll || 0, 'YXZ');
    Bm.compose(V0.set(w.x, w.y + bob, w.z), qa.setFromEuler(_e), S1);
  }
  function limb(idx, px, py, pz, ax, az, sx, sy, sz) {
    _e.set(ax, 0, az, 'XYZ');
    Lm.compose(V1.set(px, py, pz), qb.setFromEuler(_e), _s.set(sx, sy, sz));
    Wm.multiplyMatrices(Bm, Lm);
    limbIM.setMatrixAt(idx, Wm);
  }
  let segBudget = 0;
  function segOK(x0, z0, x1, z1, clr) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(d / 0.0045));
    segBudget -= n;
    let hp = H(x0, z0);
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t);
      if (!walkable(x, z, clr)) return false;
      const h = H(x, z);
      if (Math.abs(h - hp) > d / n * 1.1) return false;
      hp = h;
    }
    return true;
  }
  function retarget(w) {
    const nav = w.nav;
    for (let k = 0; k < 10; k++) {
      if (segBudget <= 0) return;
      const a = k < 6 ? w.yaw + (rand() - 0.5) * PI * 1.4 : rand() * TAU;
      const d = w.rmin + rand() * (w.rmax - w.rmin);
      const c = cellOf(w.x + Math.sin(a) * d, w.z + Math.cos(a) * d);
      if (c < 0 || nav.comp[c] !== w.comp) continue;
      cellXZ(c, _cx);
      const tx = _cx[0] + (rand() - 0.5) * GC * 0.6, tz = _cx[1] + (rand() - 0.5) * GC * 0.6;
      if (segOK(w.x, w.z, tx, tz, w.clr)) { w.tx = tx; w.tz = tz; w.need = false; w.stuck = 0; return; }
    }
    const c0 = cellOf(w.x, w.z);
    if (c0 >= 0) {
      const i0 = c0 % GN, j0 = (c0 - i0) / GN;
      for (let k = 0; k < 10; k++) {
        if (segBudget <= 0) return;
        const ii = i0 + Math.floor(rand() * 7) - 3, jj = j0 + Math.floor(rand() * 7) - 3;
        if (ii < 0 || jj < 0 || ii >= GN || jj >= GN) continue;
        const c = jj * GN + ii;
        if (!nav.ok[c]) continue;
        cellXZ(c, _cx);
        if (segOK(w.x, w.z, _cx[0], _cx[1], w.clr)) { w.tx = _cx[0]; w.tz = _cx[1]; w.need = false; w.stuck = 0; if (nav.comp[c] >= 0) w.comp = nav.comp[c]; return; }
      }
    }
    w.tx = w.x; w.tz = w.z; w.cool = 0.2 + rand() * 0.3; w.yaw = wrapA(w.yaw + 0.9);
  }
  let frame = 0;
  function stepWalker(w, dt, budget) {
    if (w.cool > 0) w.cool -= dt;
    if (w.need && w.cool <= 0 && budget.n > 0) { budget.n--; retarget(w); }
    if (w.wait > 0) { w.wait -= dt; w.v = Math.max(0, w.v - dt * w.spd * 4); return; }
    const dx = w.tx - w.x, dz = w.tz - w.z, dist = Math.hypot(dx, dz);
    if (dist < 0.004) { w.need = true; if (rand() < 0.35) w.wait = 0.5 + rand() * 2.0; w.v *= 0.6; return; }
    let sx = 0, sz = 0;
    for (let i = 0; i < walkers.length; i++) {
      const o = walkers[i]; if (o === w) continue;
      const ex = w.x - o.x, ez = w.z - o.z, d2 = ex * ex + ez * ez, rr = w.sep + o.sep;
      if (d2 < rr * rr && d2 > 1e-12) { const d = Math.sqrt(d2), f = (rr - d) / rr; sx += ex / d * f; sz += ez / d * f; }
    }
    const want = Math.atan2(dx / dist + sx * 2, dz / dist + sz * 2);
    const dy = wrapA(want - w.yaw), mt = w.turn * dt;
    w.yaw = wrapA(w.yaw + clamp(dy, -mt, mt));
    const vt = w.spd * (0.2 + 0.8 * Math.max(0, Math.cos(dy)));
    w.v += (vt - w.v) * Math.min(1, dt * 3);
    const sy = Math.sin(w.yaw), cy = Math.cos(w.yaw);
    const nx = w.x + sy * w.v * dt, nz = w.z + cy * w.v * dt;
    let ok = walkable(nx, nz, w.clr);
    if (ok && ((frame + w.fr) & 3) === 0) ok = walkable(w.x + sy * w.clr * 2.5, w.z + cy * w.clr * 2.5, w.clr * 0.5);
    if (ok) { w.x = nx; w.z = nz; if (((frame + w.fr) & 1) === 0) w.y = H(nx, nz); }
    else { w.v *= 0.5; w.stuck += dt; if (w.stuck > 0.25) { w.need = true; w.stuck = 0; } }
    w.ph += w.v * dt * w.phk;
  }
  function poseAndroid(w, i) {
    const a = clamp(w.v / w.spd, 0, 1), s = Math.sin(w.ph), c = Math.cos(w.ph);
    const sw = 0.42 * a * s, bob = a * 0.00016 * Math.cos(2 * w.ph);
    body(w, bob, 0, 0.04 * a);
    andIM.setMatrixAt(i, Bm); andGIM.setMatrixAt(i, Bm);
    let li = w.li;
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1, th = k ? -sw : sw, bend = 0.75 * a * Math.max(0, k ? c : -c);
      const kx = side * AND.hx, ky = AND.hip - AND.Lt * Math.cos(th), kz = -AND.Lt * Math.sin(th);
      limb(li++, kx, AND.hip, 0, th, 0, 0.00052, AND.Lt, 0.00058);
      limb(li++, kx, ky, kz, th + bend, 0, 0.00044, AND.Ls, 0.0005);
    }
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1, ar = (k ? sw : -sw) * 0.85 - 0.05;
      limb(li++, side * AND.sx, AND.sh, 0, ar, side * 0.1, 0.0004, AND.arm, 0.00042);
    }
  }
  function poseDog(w, i) {
    const a = clamp(w.v / w.spd, 0, 1), s = Math.sin(w.ph);
    const sw = 0.5 * a * s;
    body(w, a * 0.00018 * Math.abs(Math.cos(w.ph)), 0, 0);
    dogIM.setMatrixAt(i, Bm); dogGIM.setMatrixAt(i, Bm);
    let li = w.li;
    for (let k = 0; k < 4; k++) {
      const sx = (k & 1) ? 1 : -1, sz = (k & 2) ? 1 : -1, ph = ((k & 1) ^ ((k & 2) >> 1)) ? sw : -sw;
      limb(li++, sx * DOG.fx, DOG.hip, sz * DOG.fz, ph + (sz > 0 ? -0.05 : 0.08), 0, 0.00034, DOG.L + 0.0001, 0.0004);
    }
  }
  const ank = [0, 0, 0, 0, 0, 0];
  function poseMech(w, i) {
    const a = clamp(w.v / w.spd, 0, 1), s = Math.sin(w.ph), c = Math.cos(w.ph);
    const sw = 0.3 * a * s, bob = a * 0.0006 * Math.cos(2 * w.ph), roll = a * 0.05 * s;
    body(w, bob, roll, 0);
    mechIM.setMatrixAt(i, Bm); mechGIM.setMatrixAt(i, Bm);
    let li = w.li;
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1, th = k ? -sw : sw, bend = 0.6 * a * Math.max(0, k ? c : -c);
      const kx = side * MECH.hx, ky = MECH.hip - MECH.Lt * Math.cos(th), kz = -MECH.Lt * Math.sin(th);
      limb(li++, kx, MECH.hip, 0, th, 0, 0.0021, MECH.Lt, 0.0024);
      limb(li++, kx, ky, kz, th + bend, 0, 0.0018, MECH.Ls, 0.002);
      ank[k * 3] = kx; ank[k * 3 + 1] = ky - MECH.Ls * Math.cos(th + bend); ank[k * 3 + 2] = kz - MECH.Ls * Math.sin(th + bend);
    }
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1, ar = (k ? sw : -sw) * 0.7;
      limb(li++, side * MECH.sx, MECH.sh, 0, ar, side * 0.18, 0.0014, MECH.arm, 0.0016);
    }
    for (let k = 0; k < 2; k++) limb(li++, ank[k * 3], Math.max(0.0007, ank[k * 3 + 1] + 0.0002), ank[k * 3 + 2] - 0.0024, -PI / 2, 0, 0.0021, 0.0068, 0.0008);
  }
  const budget = { n: 1 };
  function droneTarget(d) {
    for (let k = 0; k < 10; k++) {
      const a = rand() * TAU, r = Math.sqrt(rand()) * 0.19, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = H(x, z);
      if (h < 0.006 || h > 0.12) continue;
      if (Math.hypot(x - VOL[0], z - VOL[1]) < 0.07) continue;
      if (garden && Math.hypot(x - garden.position.x, z - garden.position.z) < 0.035) continue;
      d.tx = x; d.tz = z; d.need = false; return;
    }
  }
  function stepDrone(d, i, dt, t) {
    if (d.need) droneTarget(d);
    const dx = d.tx - d.x, dz = d.tz - d.z, dist = Math.hypot(dx, dz);
    let tv = 0;
    if (d.hold > 0) d.hold -= dt;
    else if (dist < 0.003) { d.hold = 1.5 + rand() * 2.5; d.need = true; }
    else {
      tv = Math.min(0.016, dist * 1.2);
      const want = Math.atan2(dx, dz), dy = wrapA(want - d.yaw);
      d.yaw = wrapA(d.yaw + clamp(dy, -1.8 * dt, 1.8 * dt));
      if (Math.abs(dy) > 0.6) tv *= 0.3;
    }
    d.v += (tv - d.v) * Math.min(1, dt * 2);
    const sy = Math.sin(d.yaw), cy = Math.cos(d.yaw);
    d.x += sy * d.v * dt; d.z += cy * d.v * dt;
    d.g0 = H(d.x, d.z);
    if ((frame + i) % 3 === 0) d.g1 = H(d.x + sy * 0.012, d.z + cy * 0.012);
    const g0 = d.g0, g1 = d.g1;
    const want = Math.max(g0, g1, 0) + (d.hold > 0 ? d.alt * 0.7 : d.alt);
    d.y += (want - d.y) * Math.min(1, dt * 1.5);
    if (d.y < Math.max(g0, 0) + 0.009) d.y = Math.max(g0, 0) + 0.009;
    d.pitch += (d.v * 14 - d.pitch) * Math.min(1, dt * 3);
    _e.set(d.pitch, d.yaw, 0.03 * Math.sin(t * 1.3 + i), 'YXZ');
    Bm.compose(V0.set(d.x, d.y + 0.0006 * Math.sin(t * 2.1 + i * 1.7), d.z), qa.setFromEuler(_e), S1);
    droneIM.setMatrixAt(i, Bm); droneGIM.setMatrixAt(i, Bm);
    d.rot += dt * 22;
    for (let k = 0; k < 4; k++) {
      const a = PI / 4 + k * PI / 2;
      _e.set(0, d.rot * (k & 1 ? 1 : -1) + k, 0, 'XYZ');
      Lm.compose(V1.set(Math.sin(a) * 0.0027, 0.00072, Math.cos(a) * 0.0027), qb.setFromEuler(_e), S1);
      Wm.multiplyMatrices(Bm, Lm);
      rotIM.setMatrixAt(i * 4 + k, Wm);
    }
  }
  function placeOnLane(L, s, im, gim, idx) {
    const N = L.N; let j0 = Math.floor(s) % N; if (j0 < 0) j0 += N;
    const f = s - Math.floor(s), j1 = (j0 + 1) % N;
    V0.set(lerp(L.px[j0], L.px[j1], f), lerp(L.py[j0], L.py[j1], f), lerp(L.pz[j0], L.pz[j1], f));
    qa.set(L.qx[j0], L.qy[j0], L.qz[j0], L.qw[j0]); qb.set(L.qx[j1], L.qy[j1], L.qz[j1], L.qw[j1]);
    if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
    qa.slerp(qb, f);
    Bm.compose(V0, qa, S1);
    im.setMatrixAt(idx, Bm); gim.setMatrixAt(idx, Bm);
  }
  let magA = 0, bbT = 0;
  const _mdbg = { walkers, drones, lanes, carList, MAG_R, MAG_Y, whalePath };
  function update(dt, t) {
    dt = Math.min(dt || 0, 0.1);
    frame++;
    budget.n = 1; segBudget = 60;
    const nw = walkers.length;
    for (let i = 0; i < nw; i++) stepWalker(walkers[(i + frame) % nw], dt, budget);
    for (let i = 0; i < andW.length; i++) poseAndroid(andW[i], i);
    for (let i = 0; i < dogW.length; i++) poseDog(dogW[i], i);
    for (let i = 0; i < mechW.length; i++) poseMech(mechW[i], i);
    for (let i = 0; i < drones.length; i++) stepDrone(drones[i], i, dt, t);
    for (let i = 0; i < carList.length; i++) {
      const c = carList[i], L = c.L;
      c.s += L.rate * dt; if (c.s >= L.N) c.s -= L.N;
      placeOnLane(L, c.s, carIM, carGIM, i);
    }
    magA += dt * 0.22;
    for (let k = 0; k < NPOD; k++) {
      const a = magA - k * 0.0545;
      _e.set(0, -a, 0.05, 'YXZ');
      Bm.compose(V0.set(Math.cos(a) * MAG_R, MAG_Y + 0.0026 + 0.00015 * Math.sin(t * 3 + k), Math.sin(a) * MAG_R), qa.setFromEuler(_e), S1);
      podIM.setMatrixAt(k, Bm); podGIM.setMatrixAt(k, Bm);
    }
    if (rotorIM) {
      for (let k = 0, j = 0; k < turb.length; k += 7, j++) {
        turb[k + 5] += turb[k + 6] * dt;
        _e.set(0, turb[k + 5], 0, 'XYZ');
        Bm.compose(V0.set(turb[k], turb[k + 1], turb[k + 2]), qa.setFromEuler(_e), _s.set(turb[k + 3], turb[k + 4], turb[k + 3]));
        rotorIM.setMatrixAt(j, Bm);
      }
      rotorIM.instanceMatrix.needsUpdate = true;
    }
    if (whale) {
      const P = whalePath; P.s = (P.s + dt * 3.2) % P.N;
      const i0 = Math.floor(P.s), i1 = (i0 + 1) % P.N, i2 = (i0 + 4) % P.N, f = P.s - i0;
      const x = lerp(P.wx[i0], P.wx[i1], f), z = lerp(P.wz[i0], P.wz[i1], f), y = lerp(P.wy[i0], P.wy[i1], f);
      whale.position.set(x, y + 0.003 * Math.sin(t * 0.8), z);
      whale.rotation.set(-0.07 * Math.cos(t * 0.8), Math.atan2(P.wx[i2] - x, P.wz[i2] - z), 0.06, 'YXZ');
      whaleTail.rotation.set(0.32 * Math.sin(t * 1.6), 0, 0);
    }
    if (garden) {
      garden.rotation.y += dt * 0.12;
      garden.position.y = gardenBase + 0.0025 * Math.sin(t * 0.7);
    }
    if (motes) {
      for (let i = 0; i < NP; i++) {
        const j = i * 3, k = i * 4;
        mPos[j + 1] += mVel[k] * dt;
        mPos[j] += Math.sin(t * mVel[k + 3] + mVel[k + 2]) * 0.0016 * dt;
        mPos[j + 2] += Math.cos(t * mVel[k + 3] * 0.8 + mVel[k + 2]) * 0.0016 * dt;
        if (mPos[j + 1] > mVel[k + 1]) spawnMote(i, false);
      }
      motes.geometry.attributes.position.needsUpdate = true;
    }
    if (bbTex) {
      bbT += dt;
      const blink = (bbT % 3.4) > 3.15;
      bbTex.offset.y = blink ? 0 : 0.5;
    }
    andIM.instanceMatrix.needsUpdate = true; andGIM.instanceMatrix.needsUpdate = true;
    dogIM.instanceMatrix.needsUpdate = true; dogGIM.instanceMatrix.needsUpdate = true;
    mechIM.instanceMatrix.needsUpdate = true; mechGIM.instanceMatrix.needsUpdate = true;
    limbIM.instanceMatrix.needsUpdate = true;
    droneIM.instanceMatrix.needsUpdate = true; droneGIM.instanceMatrix.needsUpdate = true; rotIM.instanceMatrix.needsUpdate = true;
    carIM.instanceMatrix.needsUpdate = true; carGIM.instanceMatrix.needsUpdate = true;
    podIM.instanceMatrix.needsUpdate = true; podGIM.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);

  // ---------- ground recolour ----------
  function riverDist(x, z) {
    let d = 9;
    for (let i = 0; i + 1 < RIVER.length; i++) {
      const a = RIVER[i], b = RIVER[i + 1], ex = b[0] - a[0], ez = b[1] - a[1];
      const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1);
      d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t));
    }
    return d;
  }
  function vnoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function terrain(r, g, b, x, z, h) {
    if (h < 0.004) {
      const dpt = clamp((0.004 - h) / 0.02, 0, 1);
      return [0.1 - 0.05 * dpt, 0.5 - 0.2 * dpt, 0.52 - 0.12 * dpt];
    }
    const e = 0.0035;
    const sl = (Math.abs(H(x + e, z) - h) + Math.abs(H(x, z + e) - h)) / e;
    const flat = sstep(0.95, 0.3, sl);
    const tile = hash2(Math.floor(x / 0.012), Math.floor(z / 0.012));
    const tn = 0.4 + 0.07 * tile;
    let c = [tn * 0.88, tn * 0.94, tn * 1.06];
    const gx = Math.abs(fract(x / 0.012) - 0.5) * 0.012, gz = Math.abs(fract(z / 0.012) - 0.5) * 0.012;
    const ld = 0.006 - Math.max(gx, gz);
    const line = sstep(0.0016, 0.0003, ld) * flat;
    c[0] += 0.02 * line; c[1] += 0.15 * line; c[2] += 0.17 * line;
    let rock = mix3([0.3, 0.32, 0.38], [0.48, 0.5, 0.57], sstep(0.04, 0.18, h));
    const vn = vnoise(x * 70 + 3.1, z * 70 - 1.7) * 0.65 + vnoise(x * 190, z * 190) * 0.35;
    const moss = sstep(0.5, 0.62, vn) * sstep(0.17, 0.09, h);
    rock = mix3(rock, [0.3 + 0.05 * vn, 0.54 + 0.06 * vn, 0.4], moss * 0.85);
    const cl = Math.abs(fract(h / 0.016) - 0.5) * 0.016;
    const contour = sstep(0.0012, 0.0003, 0.008 - cl) * (1 - flat) * sstep(0.02, 0.04, h);
    rock = [rock[0] + 0.04 * contour, rock[1] + 0.16 * contour, rock[2] + 0.2 * contour];
    c = mix3(rock, c, flat);
    const near = Math.min(Math.hypot(x - LAKE[0], z - LAKE[1]) - LAKE[2], Math.hypot(x - CRATER[0], z - CRATER[1]) - 0.055, riverDist(x, z) - 0.004);
    const rad = Math.hypot(x, z);
    let park = Math.max(sstep(0.032, 0.008, near), sstep(0.018, 0.01, h) * sstep(0.15, 0.19, rad) * 0.8);
    park *= sstep(0.1, 0.06, h);
    const n1 = hash2(Math.floor(x / 0.006) + 7, Math.floor(z / 0.006) - 3);
    const green = [0.26 + 0.06 * n1, 0.58 + 0.08 * n1, 0.36];
    c = mix3(c, green, park);
    const shore = sstep(0.0085, 0.0045, h) * (1 - park * 0.5);
    c = mix3(c, [0.66, 0.7, 0.74], shore);
    const dv = Math.hypot(x - VOL[0], z - VOL[1]);
    const bas = sstep(0.085, 0.05, dv);
    const vc = Math.abs(fract(h / 0.02) - 0.5) * 0.02, vline = sstep(0.0011, 0.0003, 0.01 - vc) * sstep(0.04, 0.07, h);
    const warm = sstep(0.19, 0.235, h);
    const bc = [0.15 + 0.03 * n1 + 0.1 * vline + 0.22 * warm, 0.15 + 0.02 * n1 + 0.04 * vline + 0.06 * warm, 0.2 + 0.03 * n1 + 0.2 * vline + 0.12 * warm];
    c = mix3(c, bc, bas);
    return [clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1)];
  }

  function dispose() {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    for (const o of [andIM, andGIM, dogIM, dogGIM, mechIM, mechGIM, limbIM, droneIM, droneGIM, rotIM, carIM, carGIM, podIM, podGIM, rotorIM]) if (o && o.dispose) o.dispose();
    if (group.parent) group.parent.remove(group);
  }

  return {
    group,
    update,
    terrain,
    water: 0x26d6c8,
    sky: { top: 0x0c1a4d, horizon: 0x8b6be0 },
    light: { sun: 0xeef4ff, intensity: 1.0 },
    hideDefault: { forest: true, rocks: true, grass: true },
    title: 'Future City',
    blurb: 'Year 2300. The robots say hi.',
    dispose,
    debug: _mdbg,
  };
}
