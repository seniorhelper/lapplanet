export default function build(T, api) {
  const Q = api.quality || 1;
  const rnd = api.rng(66017);
  const group = new T.Group();
  group.name = 'dino-age';
  const V3 = T.Vector3;
  const PI = Math.PI, TAU = PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const hex = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
  const hash3 = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
  const hash2 = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); };
  const vnoise = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  };

  const geos = [], mats = [];
  const keepG = (g) => { geos.push(g); return g; };
  const keepM = (m) => { mats.push(m); return m; };

  // ---------------- geometry helpers ----------------
  function merge(pieces) {
    let total = 0;
    const prepped = [];
    for (const pc of pieces) {
      const g = pc.g;
      if (!g.attributes.normal) g.computeVertexNormals();
      const local = g.index ? g.toNonIndexed() : g.clone();
      const world = local.clone();
      if (pc.m) world.applyMatrix4(pc.m);
      prepped.push([local, world, pc.c]);
      total += world.attributes.position.count;
      g.dispose();
    }
    const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3);
    let o = 0;
    for (const [local, world, col] of prepped) {
      const p = world.attributes.position.array, n = world.attributes.normal.array, lp = local.attributes.position.array;
      const cnt = p.length / 3;
      for (let i = 0; i < cnt; i++) {
        const k = i * 3;
        P[o + k] = p[k]; P[o + k + 1] = p[k + 1]; P[o + k + 2] = p[k + 2];
        N[o + k] = n[k]; N[o + k + 1] = n[k + 1]; N[o + k + 2] = n[k + 2];
        const c = typeof col === 'function' ? col(p[k], p[k + 1], p[k + 2], n[k], n[k + 1], n[k + 2], lp[k], lp[k + 1], lp[k + 2]) : col;
        C[o + k] = c[0]; C[o + k + 1] = c[1]; C[o + k + 2] = c[2];
      }
      o += cnt * 3;
      local.dispose(); world.dispose();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    g.computeBoundingSphere();
    return g;
  }
  const _mt = new T.Matrix4(), _qt = new T.Quaternion(), _et = new T.Euler(), _pt = new V3(), _st = new V3();
  function M(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    return new T.Matrix4().compose(_pt.set(x, y, z), _qt.setFromEuler(_et.set(rx, ry, rz, 'YXZ')), _st.set(sx, sy, sz));
  }
  function shift(g, x, y, z) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { p[i] -= x; p[i + 1] -= y; p[i + 2] -= z; }
    g.attributes.position.needsUpdate = true;
    g.computeBoundingSphere();
    return g;
  }
  const _up = new V3(0, 1, 0), _dir = new V3();
  function MD(bx, by, bz, dx, dy, dz, len, sxz = 1) {
    _dir.set(dx, dy, dz).normalize();
    const q = new T.Quaternion().setFromUnitVectors(_up, _dir);
    return new T.Matrix4().compose(new V3(bx + _dir.x * len * 0.5, by + _dir.y * len * 0.5, bz + _dir.z * len * 0.5), q, new V3(sxz, 1, sxz));
  }
  const RG = (x, y, z, w, hu, hd) => ({ p: [x, y, z], w, hu, hd: hd === undefined ? hu : hd });
  const _a = new V3(), _b = new V3(), _t = new V3(), _u = new V3(), _s = new V3(), _side = new V3();
  function loft(rings, rad, side, capS = true, capE = true) {
    const n = rings.length, pos = [], idx = [];
    _side.set(side ? side[0] : 1, side ? side[1] : 0, side ? side[2] : 0);
    const tans = [];
    for (let i = 0; i < n; i++) {
      const r = rings[i], a = rings[Math.max(0, i - 1)].p, b = rings[Math.min(n - 1, i + 1)].p;
      _t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      tans.push(_t.clone());
      _u.crossVectors(_t, _side).normalize();
      _s.crossVectors(_u, _t).normalize();
      for (let j = 0; j < rad; j++) {
        const ang = (j / rad) * TAU, c = Math.cos(ang), si = Math.sin(ang);
        const hh = si > 0 ? r.hu : r.hd;
        pos.push(r.p[0] + _s.x * r.w * c + _u.x * hh * si, r.p[1] + _s.y * r.w * c + _u.y * hh * si, r.p[2] + _s.z * r.w * c + _u.z * hh * si);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < rad; j++) {
      const a = i * rad + j, b = i * rad + ((j + 1) % rad), c = (i + 1) * rad + j, d = (i + 1) * rad + ((j + 1) % rad);
      idx.push(a, b, c, b, d, c);
    }
    if (capS) {
      const r = rings[0], t = tans[0], e = Math.min(r.w, r.hu) * 0.45, ci = pos.length / 3;
      pos.push(r.p[0] - t.x * e, r.p[1] - t.y * e, r.p[2] - t.z * e);
      for (let j = 0; j < rad; j++) idx.push(ci, (j + 1) % rad, j);
    }
    if (capE) {
      const r = rings[n - 1], t = tans[n - 1], e = Math.min(r.w, r.hu) * 0.45, ci = pos.length / 3, b0 = (n - 1) * rad;
      pos.push(r.p[0] + t.x * e, r.p[1] + t.y * e, r.p[2] + t.z * e);
      for (let j = 0; j < rad; j++) idx.push(ci, b0 + j, b0 + ((j + 1) % rad));
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function roundNormals(g, cx = 0, cy = 0, cz = 0, upBias = 0) {
    const p = g.attributes.position.array, nn = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      let x = p[i] - cx, y = p[i + 1] - cy + upBias, z = p[i + 2] - cz; const l = Math.hypot(x, y, z) || 1;
      nn[i] = x / l; nn[i + 1] = y / l; nn[i + 2] = z / l;
    }
    g.setAttribute('normal', new T.BufferAttribute(nn, 3));
    return g;
  }
  function ico(r) { return roundNormals(new T.IcosahedronGeometry(r, 0)); }
  // flat leaf strip along a profile [[r, y, w], ...] at heading ang; soft upward normals
  function frond(ang, prof, droopSide = 0) {
    const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx;
    const pts = prof.map(([r, y, w]) => [dx * r, y, dz * r, w]);
    const tri = [];
    const push = (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const ny = uz * vx - ux * vz;
      if (ny < 0) tri.push(a, c, b); else tri.push(a, b, c);
    };
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1];
      const La = [A[0] + px * A[3], A[1] - droopSide * A[3], A[2] + pz * A[3]], Ra = [A[0] - px * A[3], A[1] - droopSide * A[3], A[2] - pz * A[3]];
      if (B[3] <= 0) { push(La, Ra, [B[0], B[1], B[2]]); continue; }
      const Lb = [B[0] + px * B[3], B[1] - droopSide * B[3], B[2] + pz * B[3]], Rb = [B[0] - px * B[3], B[1] - droopSide * B[3], B[2] - pz * B[3]];
      if (A[3] <= 0) { push([A[0], A[1], A[2]], Lb, Rb); continue; }
      push(La, Ra, Lb); push(Ra, Rb, Lb);
    }
    const P = new Float32Array(tri.length * 3);
    tri.forEach((v, i) => { P[i * 3] = v[0]; P[i * 3 + 1] = v[1]; P[i * 3 + 2] = v[2]; });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.computeVertexNormals();
    const n = g.attributes.normal.array;
    for (let i = 0; i < n.length; i += 3) {
      let x = n[i] * 0.55, y = n[i + 1] * 0.55 + 0.75, z = n[i + 2] * 0.55; const l = Math.hypot(x, y, z);
      n[i] = x / l; n[i + 1] = y / l; n[i + 2] = z / l;
    }
    return g;
  }

  // ---------------- materials ----------------
  const matBody = keepM(new T.MeshLambertMaterial({ vertexColors: true }));
  const matLeaf = keepM(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));

  // ---------------- plants ----------------
  const bark = hex(0x5b4a39), barkDark = hex(0x2e251c);
  const pine = hex(0x2c4a2a), pineTip = hex(0x4f6e3a), pineDark = hex(0x18291a);
  function plantAraucaria() {
    const parts = [];
    parts.push({ g: new T.CylinderGeometry(0.02, 0.04, 0.84, 6, 1, true), m: M(0, 0.42, 0), c: (x, y) => mix3(barkDark, bark, sstep(0, 0.35, y)) });
    const tiers = [[0.66, 0.25, 0.09], [0.75, 0.27, 0.1], [0.84, 0.22, 0.09], [0.92, 0.14, 0.08], [0.985, 0.06, 0.06]];
    tiers.forEach(([y, r, h], i) => {
      parts.push({ g: new T.ConeGeometry(r, h, 8, 1, true), m: M(0, y, 0, 0, i * 0.7, 0),
        c: (px, py, pz, nx, ny, nz, lx, ly) => { const t = (ly / h) + 0.5; return mix3(pineDark, mix3(pine, pineTip, 1 - t), sstep(-0.2, 0.6, ny) * 0.8 + 0.2); } });
    });
    return merge(parts);
  }
  const cyTrunk = hex(0x6a5236), cyTrunk2 = hex(0x3e3022), frondBase = hex(0x8a9a3c), frondTip = hex(0x2f5a22);
  function plantCycad() {
    const parts = [];
    parts.push({ g: new T.CylinderGeometry(0.13, 0.16, 0.36, 7, 1, true), m: M(0, 0.18, 0),
      c: (x, y, z) => { const a = Math.atan2(z, x); const d = 0.5 + 0.5 * Math.sin(a * 7 + y * 40); return mix3(cyTrunk2, cyTrunk, 0.35 + 0.65 * d * sstep(0, 0.2, y)); } });
    const nf = 9;
    for (let i = 0; i < nf; i++) {
      const ang = (i / nf) * TAU + (i % 2) * 0.2, up = i % 2 ? 0.08 : 0;
      parts.push({ g: frond(ang, [[0.04, 0.35, 0.025], [0.3, 0.62 + up, 0.085], [0.52, 0.7 + up, 0.06], [0.68, 0.58 + up, 0]]),
        c: (x, y, z) => { const r = Math.hypot(x, z); return mix3(frondBase, frondTip, sstep(0.05, 0.45, r)); } });
    }
    parts.push({ g: new T.ConeGeometry(0.09, 0.14, 5, 1, true), m: M(0, 0.42, 0), c: hex(0x8f6a32) });
    return merge(parts);
  }
  const tfTrunk = hex(0x4a3526), tfTrunk2 = hex(0x2a1f17), tfLeaf = hex(0x3f7a2c), tfLeaf2 = hex(0x86a83c);
  function plantTreeFern() {
    const parts = [];
    parts.push({ g: new T.CylinderGeometry(0.035, 0.055, 0.72, 5, 1, true), m: M(0, 0.36, 0),
      c: (x, y) => mix3(tfTrunk2, tfTrunk, sstep(0, 0.5, y) * (0.75 + 0.25 * Math.sin(y * 60))) });
    const nf = 9;
    for (let i = 0; i < nf; i++) {
      const ang = (i / nf) * TAU + 0.3 * Math.sin(i * 2.3);
      parts.push({ g: frond(ang, [[0.01, 0.72, 0.015], [0.17, 0.83, 0.075], [0.33, 0.79, 0.06], [0.44, 0.64, 0]]),
        c: (x, y, z) => { const r = Math.hypot(x, z); return mix3(tfLeaf2, tfLeaf, sstep(0.02, 0.2, r)); } });
    }
    return merge(parts);
  }
  const gkLeaf = hex(0x6f9a32), gkLeaf2 = hex(0x9fb848), gkDark = hex(0x34521e);
  function plantGinkgo() {
    const parts = [];
    parts.push({ g: new T.CylinderGeometry(0.03, 0.05, 0.56, 5, 1, true), m: M(0, 0.28, 0), c: (x, y) => mix3(barkDark, hex(0x6b5a48), sstep(0, 0.3, y)) });
    const blob = (x, y, z, r, sy) => {
      const g = roundNormals(new T.IcosahedronGeometry(1, 0), 0, -0.25, 0);
      parts.push({ g, m: M(x, y, z, 0.3, x * 3, 0, r, r * sy, r),
        c: (px, py, pz, nx, ny) => mix3(gkDark, mix3(gkLeaf, gkLeaf2, hash3(px * 9, py * 9, pz * 9) * 0.6), sstep(-0.7, 0.5, ny)) });
    };
    blob(0, 0.66, 0, 0.25, 0.85);
    blob(0.07, 0.84, 0.04, 0.17, 0.9);
    return merge(parts);
  }
  const fernA = hex(0x4c8a34), fernB = hex(0x8fae44), fernD = hex(0x2a4a1e);
  function groundFern() {
    const parts = [];
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * TAU + 0.25 * Math.sin(i * 3.1);
      parts.push({ g: frond(ang, [[0, 0.02, 0.0], [0.5, 0.42, 0.13], [1, 0.16, 0]]),
        c: (x, y, z) => { const r = Math.hypot(x, z); return mix3(fernD, mix3(fernA, fernB, sstep(0.3, 0.9, r)), sstep(0, 0.35, r)); } });
    }
    return merge(parts);
  }

  const plantDefs = [
    { g: plantCycad(), H: 0.0085 },
    { g: plantAraucaria(), H: 0.026 },
    { g: plantTreeFern(), H: 0.015 },
    { g: plantGinkgo(), H: 0.02 },
  ];
  const spots = api.treeSpots || [];
  const byKind = [[], [], [], []];
  for (const s of spots) byKind[(s[3] | 0) & 3].push(s);
  const _c = new T.Color();
  const mStatic = new T.Matrix4(), qS = new T.Quaternion(), eS = new T.Euler(), pS = new V3(), sS = new V3();
  plantDefs.forEach((pd, k) => {
    const list = byKind[k];
    if (!list.length) { pd.g.dispose(); return; }
    const im = new T.InstancedMesh(keepG(pd.g), matLeaf, list.length);
    list.forEach((s, i) => {
      const [x, z, y, , sc, ry, r] = s;
      const h = pd.H * sc * (0.85 + 0.3 * r);
      eS.set((r - 0.5) * 0.08, ry, (hash2(x * 300, z * 300) - 0.5) * 0.08, 'YXZ');
      mStatic.compose(pS.set(x, y - 0.0004, z), qS.setFromEuler(eS), sS.set(h, h, h));
      im.setMatrixAt(i, mStatic);
      const v = 0.86 + 0.24 * r, hue = (hash2(z * 91, x * 37) - 0.5) * 0.12;
      im.setColorAt(i, _c.setRGB(v * (1 + hue), v, v * (1 - hue * 0.5)));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    im.name = 'plants' + k;
    group.add(im);
  });

  // ---------------- motion grid ----------------
  const G = 0.0025, GO = -0.222, GN = Math.ceil(0.444 / G);
  const D = new Float32Array(GN * GN), TD = new Float32Array(GN * GN).fill(1);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) D[j * GN + i] = api.isFree(GO + (i + 0.5) * G, GO + (j + 0.5) * G) ? 1e9 : 0;
  function chamfer() {
    const S2 = Math.SQRT2;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const k = j * GN + i; let v = D[k]; if (!v) continue;
      if (i > 0) v = Math.min(v, D[k - 1] + 1);
      if (j > 0) { v = Math.min(v, D[k - GN] + 1); if (i > 0) v = Math.min(v, D[k - GN - 1] + S2); if (i < GN - 1) v = Math.min(v, D[k - GN + 1] + S2); }
      D[k] = v;
    }
    for (let j = GN - 1; j >= 0; j--) for (let i = GN - 1; i >= 0; i--) {
      const k = j * GN + i; let v = D[k]; if (!v) continue;
      if (i < GN - 1) v = Math.min(v, D[k + 1] + 1);
      if (j < GN - 1) { v = Math.min(v, D[k + GN] + 1); if (i < GN - 1) v = Math.min(v, D[k + GN + 1] + S2); if (i > 0) v = Math.min(v, D[k + GN - 1] + S2); }
      D[k] = v;
    }
  }
  for (const s of spots) {
    const ci = Math.floor((s[0] - GO) / G), cj = Math.floor((s[1] - GO) / G);
    for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) {
      const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
      const d = Math.hypot(GO + (i + 0.5) * G - s[0], GO + (j + 0.5) * G - s[1]);
      const k = j * GN + i; if (d < TD[k]) TD[k] = d;
    }
  }
  // nests: static props on free land, blocked for walkers
  const nests = [];
  chamfer();
  const cellD = (x, z) => {
    const i = Math.floor((x - GO) / G), j = Math.floor((z - GO) / G);
    if (i < 0 || j < 0 || i >= GN || j >= GN) return 0;
    return D[j * GN + i] * G;
  };
  for (let tries = 0; tries < 400 && nests.length < 2; tries++) {
    const x = (rnd() * 2 - 1) * 0.17, z = (rnd() * 2 - 1) * 0.17;
    if (cellD(x, z) < 0.012 || TD[Math.floor((z - GO) / G) * GN + Math.floor((x - GO) / G)] < 0.008) continue;
    let ok = true;
    for (let a = 0; a < 8; a++) if (!api.isFree(x + Math.cos(a) * 0.008, z + Math.sin(a) * 0.008)) ok = false;
    for (const n of nests) if (Math.hypot(n[0] - x, n[1] - z) < 0.06) ok = false;
    if (ok) nests.push([x, z, api.height(x, z)]);
  }
  for (const n of nests) {
    const ci = Math.floor((n[0] - GO) / G), cj = Math.floor((n[1] - GO) / G);
    for (let dj = -5; dj <= 5; dj++) for (let di = -5; di <= 5; di++) {
      const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= GN || j >= GN) continue;
      if (Math.hypot(di, dj) * G < 0.011) D[j * GN + i] = 0;
    }
  }
  for (let k = 0; k < D.length; k++) if (D[k]) D[k] = 1e9;
  chamfer();
  for (let k = 0; k < D.length; k++) D[k] *= G;

  if (nests.length) {
    const parts = [];
    const twig = hex(0x6b5638), twigD = hex(0x3b2e1e), egg = hex(0xe6dcc4), eggSpot = hex(0x8c7a5e);
    for (const [x, z, y] of nests) {
      parts.push({ g: new T.TorusGeometry(0.0058, 0.0019, 4, 11), m: M(x, y + 0.0006, z, PI / 2, 0, 0, 1, 1, 0.75),
        c: (px, py, pz) => mix3(twigD, twig, hash3(px * 3000, py * 3000, pz * 3000)) });
      parts.push({ g: new T.CircleGeometry(0.0055, 8), m: M(x, y + 0.0004, z, -PI / 2, 0, 0), c: twigD });
      for (let e = 0; e < 4; e++) {
        const a = e * 1.6 + x * 50, r = e === 3 ? 0 : 0.0022;
        const g = new T.SphereGeometry(1, 7, 5);
        parts.push({ g, m: M(x + Math.cos(a) * r, y + 0.0019, z + Math.sin(a) * r, 0.4 * Math.cos(a), a, 0.4 * Math.sin(a), 0.0014, 0.0019, 0.0014),
          c: (px, py, pz) => mix3(egg, eggSpot, sstep(0.75, 0.95, hash3(px * 9000, py * 9000, pz * 9000)) * 0.7) });
      }
    }
    const nm = new T.Mesh(keepG(merge(parts)), matBody);
    nm.name = 'nests';
    group.add(nm);
  }

  // ---------------- dinosaurs ----------------
  function shader(o) {
    return (x, y, z, nx, ny, nz) => {
      let c = mix3(o.belly, o.flank, sstep(-0.75, 0.05, ny));
      c = mix3(c, o.back, sstep(0.2, 0.9, ny));
      let k = 1;
      if (o.stripe) {
        const st = Math.max(0, Math.sin(z * o.stripe[0] + Math.sin(x * 4 + y * 2) * 0.6));
        k *= 1 - o.stripe[1] * st * st * sstep(-0.2, 0.6, ny);
      }
      if (o.spots) { const h = hash3(Math.floor(x * o.spots[0]), Math.floor(y * o.spots[0]), Math.floor(z * o.spots[0])); k *= 1 - o.spots[1] * sstep(0.6, 0.95, h) * sstep(-0.3, 0.4, ny); }
      k *= 0.94 + 0.12 * hash3(x * 7.3, y * 7.3, z * 7.3);
      if (o.aoH) k *= mix(o.aoMin || 0.6, 1, sstep(0, o.aoH, y));
      return [c[0] * k, c[1] * k, c[2] * k];
    };
  }
  const tint = (fn, col, amt) => (...a) => mix3(fn(...a), col, amt);
  const eyePieces = (x, y, z, r, iris = 0x9a6a1c) => {
    const out = [];
    for (const sx of [1, -1]) {
      out.push({ g: ico(r), m: M(sx * x, y, z), c: (px, py, pz, nx, ny, nz) => (Math.abs(nx) > 0.55 ? hex(iris) : hex(0x1a120c)) });
      out.push({ g: roundNormals(new T.OctahedronGeometry(r * 0.42, 0)), m: M(sx * (x + r * 0.78), y + r * 0.06, z + r * 0.12), c: hex(0x050302) });
    }
    return out;
  };
  const mirrorRings = (rings, sx) => rings.map((r) => ({ p: [r.p[0] * sx, r.p[1], r.p[2]], w: r.w, hu: r.hu, hd: r.hd }));

  // quadruped pillar leg in local frame (origin at hip), length L, base width w
  function pillarLeg(L, w, front, sh, rad = 7) {
    const k = front ? -1 : 1;
    const rings = [
      RG(0, 0.12 * L, 0, w * 1.15, w * 1.35),
      RG(0, -0.12 * L, 0.03 * L * k, w, w * 1.2),
      RG(0, -0.45 * L, 0.08 * L * k, w * 0.72, w * 0.8),
      RG(0, -0.8 * L, -0.02 * L * k, w * 0.58, w * 0.62),
      RG(0, -0.95 * L, 0.03 * L, w * 0.72, w * 0.8),
      RG(0, -L, 0.05 * L, w * 0.8, w * 0.85),
    ];
    return merge([{ g: loft(rings, rad, [1, 0, 0], false, true), c: sh }]);
  }

  const species = [];
  // -------- Tyrannosaurus --------
  {
    const sh = shader({ back: hex(0x33301f), flank: hex(0x75593a), belly: hex(0xd2b88e), stripe: [3.2, 0.38], spots: [3, 0.1], aoH: 2.4, aoMin: 0.55 });
    const torso = loft([
      RG(0, 4.15, -1.9, 0.5, 0.5, 0.55), RG(0, 4.25, -0.8, 0.85, 0.72, 0.85), RG(0, 4.15, 0.5, 1.05, 0.78, 1.25),
      RG(0, 3.95, 1.6, 1.0, 0.75, 1.35), RG(0, 3.9, 2.5, 0.82, 0.66, 1.05), RG(0, 4.05, 3.2, 0.66, 0.6, 0.76), RG(0, 4.3, 3.75, 0.58, 0.56, 0.62),
    ], 11, null, true, false);
    const arm = (sx) => ({ g: loft(mirrorRings([RG(0.6, 3.3, 2.6, 0.13, 0.14), RG(0.7, 3.0, 2.85, 0.09, 0.09), RG(0.68, 2.95, 3.15, 0.06, 0.05), RG(0.64, 3.0, 3.3, 0.03, 0.03)], sx), 5), c: sh });
    const body = merge([{ g: torso, c: sh }, arm(1), arm(-1)]);
    const headPivot = [0, 4.3, 3.7], jawPivot = [0, 4.35, 4.95];
    const headSh = (x, y, z, nx, ny, nz) => {
      const c = sh(x, y, z, nx, ny, nz);
      if (z > 4.9) { if (ny < -0.6) return hex(0x2a1a16); if (ny < -0.32) return mix3(c, hex(0xe6dcc2), 0.8); }
      if (z > 4.9 && ny > 0.4 && Math.abs(nx) < 0.5) return mul3(c, 0.85);
      return c;
    };
    const head = merge([
      { g: loft([RG(0, 4.3, 3.55, 0.6, 0.58, 0.68), RG(0, 4.55, 4.2, 0.58, 0.58, 0.64), RG(0, 4.7, 4.85, 0.68, 0.72, 0.48),
        RG(0, 4.68, 5.45, 0.64, 0.7, 0.32), RG(0, 4.56, 6.0, 0.5, 0.56, 0.24), RG(0, 4.44, 6.42, 0.4, 0.46, 0.2), RG(0, 4.34, 6.72, 0.3, 0.33, 0.16)], 10, null, false, true), c: headSh },
      { g: loft([RG(0.3, 5.05, 5.0, 0.16, 0.1), RG(0.28, 5.0, 5.45, 0.13, 0.08)], 5), c: sh },
      { g: loft([RG(-0.3, 5.05, 5.0, 0.16, 0.1), RG(-0.28, 5.0, 5.45, 0.13, 0.08)], 5), c: sh },
      ...eyePieces(0.44, 4.88, 5.2, 0.13, 0xb07a1c),
    ]);
    shift(head, ...headPivot);
    const jaw = merge([{ g: loft([RG(0, 4.3, 4.85, 0.56, 0.16, 0.46), RG(0, 4.24, 5.6, 0.5, 0.15, 0.4), RG(0, 4.18, 6.2, 0.38, 0.13, 0.28), RG(0, 4.14, 6.62, 0.26, 0.1, 0.17)], 9),
      c: (x, y, z, nx, ny, nz) => (ny > 0.6 ? hex(0x4a2420) : ny > 0.3 ? hex(0xe2d8bf) : sh(x, y, z, nx, ny, nz)) }]);
    shift(jaw, ...jawPivot);
    const tailPivot = [0, 4.15, -1.5];
    const tail = merge([{ g: loft([RG(0, 4.15, -1.3, 0.55, 0.52, 0.6), RG(0, 4.05, -2.6, 0.45, 0.42, 0.48), RG(0, 3.8, -4.0, 0.3, 0.3, 0.32), RG(0, 3.5, -5.2, 0.17, 0.17, 0.18), RG(0, 3.3, -6.1, 0.06, 0.06)], 9, null, false, true), c: sh }]);
    shift(tail, ...tailPivot);
    const hip = [0.82, 3.95, 0.25], knee = [0, -1.85, 0.7];
    const thigh = merge([{ g: loft([RG(0, 0.4, -0.1, 0.55, 0.95, 0.95), RG(0, -0.3, 0.15, 0.6, 0.9, 0.85), RG(0, -1.1, 0.5, 0.42, 0.5, 0.45), RG(0, -1.85, 0.72, 0.26, 0.3, 0.3)], 8, null, false, true), c: sh }]);
    const shin = merge([
      { g: loft([RG(0, 0.1, 0.02, 0.24, 0.26), RG(0, -0.8, -0.35, 0.2, 0.2), RG(0, -1.45, -0.7, 0.15, 0.15), RG(0, -1.85, -0.35, 0.17, 0.16), RG(0, -1.92, 0.25, 0.26, 0.1, 0.06), RG(0, -1.93, 0.62, 0.2, 0.07, 0.05)], 7, null, true, true), c: sh },
      { g: new T.ConeGeometry(0.06, 0.25, 4), m: M(0.16, -1.92, 0.75, PI / 2, 0, 0), c: hex(0x2a2218) },
      { g: new T.ConeGeometry(0.06, 0.25, 4), m: M(-0.16, -1.92, 0.75, PI / 2, 0, 0), c: hex(0x2a2218) },
    ]);
    species.push({
      key: 'trex', n: 2, s: 0.0048, sv: 0.05, margin: 0.0075, foot: [1.3, 2.9, 1.9], tdMin: 0.004, cap: [3.8, 5.2, 1.2], speed: 0.016, stride: 4.6,
      turn: 0.7, rmin: 0.03, rmax: 0.1, idle: [2, 6], bob: 0.06,
      tint: [hex(0xffffff), hex(0xe8dcc8), hex(0xd6e0cc)],
      body, head, headPivot, jaw, jawPivot, tail, tailPivot,
      legs: [{ hip: [hip[0], hip[1], hip[2]], off: 0 }, { hip: [-hip[0], hip[1], hip[2]], off: PI }],
      thigh, shin, knee, legAmp: 0.42, kneeBend: 0.75, thighBase: -0.1, shinBase: 0.08,
      headAnim: 'pred', roar: true, tailAmp: 0.12, legLift: 0,
    });
  }
  // -------- Triceratops --------
  {
    const sh = shader({ back: hex(0x4b4a36), flank: hex(0x76704f), belly: hex(0xb9aa86), spots: [2.2, 0.18], aoH: 1.6, aoMin: 0.55 });
    const body = merge([{ g: loft([
      RG(0, 1.95, -2.1, 0.75, 0.62, 0.62), RG(0, 2.2, -1.0, 1.15, 0.9, 0.95), RG(0, 2.15, 0.3, 1.25, 0.9, 1.1),
      RG(0, 1.98, 1.5, 1.1, 0.78, 1.0), RG(0, 1.82, 2.3, 0.82, 0.62, 0.75), RG(0, 1.78, 2.85, 0.6, 0.55, 0.6)], 11, null, true, false), c: sh }]);
    const headPivot = [0, 1.8, 2.7];
    const horn = (bx, by, bz, dx, dy, dz, len, r) => ({ g: new T.ConeGeometry(r, len, 6), m: MD(bx, by, bz, dx, dy, dz, len),
      c: (px, py, pz, nx, ny, nz, lx, ly) => mix3(hex(0xe2d6b8), hex(0x2e261c), sstep(-0.2, 0.5, ly / len)) });
    const frillC = hex(0x6a6448), frillRim = hex(0x8f5a36), frillDark = hex(0x3a3122);
    const head = merge([
      { g: loft([RG(0, 1.92, 2.5, 0.64, 0.7, 0.62), RG(0, 1.86, 3.1, 0.66, 0.7, 0.66), RG(0, 1.6, 3.68, 0.52, 0.66, 0.58), RG(0, 1.3, 4.1, 0.36, 0.52, 0.46), RG(0, 1.08, 4.4, 0.2, 0.32, 0.3), RG(0, 0.92, 4.55, 0.09, 0.14, 0.16)], 9, null, false, true),
        c: (x, y, z, nx, ny, nz) => (z > 4.2 ? hex(0x2b2720) : sh(x, y, z, nx, ny, nz)) },
      { g: new T.CylinderGeometry(1, 1, 0.14, 14, 1, false), m: M(0, 2.78, 2.43, 0.87, 0, 0, 1.0, 1, 0.9),
        c: (px, py, pz, nx, ny, nz, lx, ly, lz) => {
          const r = Math.hypot(lx, lz), a = Math.atan2(lz, lx);
          let c = mix3(frillC, frillRim, sstep(0.6, 0.93, r));
          c = mix3(c, frillDark, sstep(0.94, 1.0, r) * (0.5 + 0.5 * Math.sin(a * 16)));
          c = mix3(c, frillDark, 0.3 * sstep(0.25, 0.55, r) * sstep(0.75, 0.55, r));
          return ly < 0 ? mul3(c, 0.75) : c; } },
      horn(0.28, 2.25, 3.3, 0.14, 0.42, 0.9, 1.2, 0.12), horn(-0.28, 2.25, 3.3, -0.14, 0.42, 0.9, 1.2, 0.12),
      horn(0, 1.78, 3.95, 0, 0.8, 0.6, 0.42, 0.1),
      ...eyePieces(0.5, 1.86, 3.32, 0.1, 0x7a5a20),
    ]);
    shift(head, ...headPivot);
    const tailPivot = [0, 1.95, -1.95];
    const tail = merge([{ g: loft([RG(0, 1.95, -1.8, 0.6, 0.58, 0.6), RG(0, 1.75, -3.0, 0.42, 0.4), RG(0, 1.35, -4.2, 0.22, 0.22), RG(0, 1.05, -5.0, 0.07, 0.07)], 8, null, false, true), c: sh }]);
    shift(tail, ...tailPivot);
    const legF = pillarLeg(1.62, 0.38, true, sh), legH = pillarLeg(1.98, 0.44, false, sh);
    species.push({
      key: 'trike', n: Q > 2 ? 2 : 3, s: 0.0031, sv: 0.08, margin: 0.0062, foot: [1.25, 2.65, 1.9], tdMin: 0.003, cap: [3.2, 4.3, 1.3], speed: 0.01, stride: 3.0,
      turn: 0.9, rmin: 0.02, rmax: 0.07, idle: [2, 7], bob: 0.03, herd: true,
      tint: [hex(0xffffff), hex(0xf0e6cc), hex(0xd8dccb), hex(0xe9ddd0)],
      body, head, headPivot, tail, tailPivot,
      quadLegs: [legF, legH],
      legs: [{ hip: [0.82, 1.62, 1.75], off: PI / 2, g: 0 }, { hip: [-0.82, 1.62, 1.75], off: 1.5 * PI, g: 0 }, { hip: [0.86, 1.98, -0.9], off: 0, g: 1 }, { hip: [-0.86, 1.98, -0.9], off: PI, g: 1 }],
      legAmp: 0.32, headAnim: 'graze', tailAmp: 0.1,
    });
  }
  // -------- Brachiosaurus --------
  {
    const sh = shader({ back: hex(0x4e5649), flank: hex(0x7c8270), belly: hex(0xb3ae98), stripe: [1.4, 0.12], aoH: 4, aoMin: 0.6 });
    const body = merge([{ g: loft([
      RG(0, 4.7, -3.1, 0.95, 0.85, 0.85), RG(0, 5.2, -1.6, 1.5, 1.2, 1.35), RG(0, 5.65, 0.4, 1.7, 1.3, 1.7),
      RG(0, 6.2, 2.2, 1.5, 1.2, 1.6), RG(0, 6.7, 3.3, 1.05, 0.95, 1.1), RG(0, 7.15, 3.95, 0.82, 0.8, 0.8)], 11, null, true, false), c: sh }]);
    const headPivot = [0, 7.0, 3.8];
    const head = merge([
      { g: loft([RG(0, 7.0, 3.75, 0.82, 0.82, 0.9), RG(0, 7.7, 4.35, 0.72, 0.75), RG(0, 9.0, 5.0, 0.56, 0.6), RG(0, 10.4, 5.6, 0.46, 0.48), RG(0, 11.6, 6.1, 0.39, 0.42),
        RG(0, 12.4, 6.55, 0.37, 0.4), RG(0, 12.75, 7.0, 0.42, 0.48, 0.38), RG(0, 12.85, 7.5, 0.4, 0.55, 0.33), RG(0, 12.62, 8.05, 0.3, 0.32, 0.27), RG(0, 12.45, 8.45, 0.2, 0.2, 0.17)], 9, [1, 0, 0], false, true),
        c: (x, y, z, nx, ny, nz) => { const c = sh(x, y, z, nx, ny, nz); return z > 7.8 && ny < -0.2 ? mul3(c, 0.7) : c; } },
      ...eyePieces(0.36, 12.95, 7.35, 0.11, 0x6a5a28),
    ]);
    shift(head, ...headPivot);
    const tailPivot = [0, 4.75, -2.9];
    const tail = merge([{ g: loft([RG(0, 4.75, -2.7, 0.85, 0.8), RG(0, 4.25, -5.0, 0.6, 0.58), RG(0, 3.35, -7.5, 0.35, 0.34), RG(0, 2.45, -9.5, 0.16, 0.16), RG(0, 1.95, -10.8, 0.05, 0.05)], 8, null, false, true), c: sh }]);
    shift(tail, ...tailPivot);
    const legF = pillarLeg(5.7, 0.62, true, sh, 8), legH = pillarLeg(4.75, 0.7, false, sh, 8);
    species.push({
      key: 'brachio', n: 2, s: 0.0027, sv: 0.05, margin: 0.0075, foot: [1.9, 4.3, 3.2], tdMin: 0.0045, cap: [5.5, 4.8, 1.8], speed: 0.0065, stride: 4.2,
      turn: 0.35, rmin: 0.02, rmax: 0.07, idle: [3, 9], bob: 0.05,
      tint: [hex(0xffffff), hex(0xe4e8d8)],
      body, head, headPivot, tail, tailPivot,
      quadLegs: [legF, legH],
      legs: [{ hip: [1.25, 5.7, 2.45], off: PI / 2, g: 0 }, { hip: [-1.25, 5.7, 2.45], off: 1.5 * PI, g: 0 }, { hip: [1.15, 4.75, -1.6], off: 0, g: 1 }, { hip: [-1.15, 4.75, -1.6], off: PI, g: 1 }],
      legAmp: 0.24, headAnim: 'browse', tailAmp: 0.08,
    });
  }
  // -------- Stegosaurus --------
  {
    const sh = shader({ back: hex(0x48492c), flank: hex(0x75713f), belly: hex(0xbcae82), spots: [2.6, 0.16], aoH: 1.8, aoMin: 0.55 });
    const bodyRings = [RG(0, 2.35, -2.3, 0.65, 0.58, 0.58), RG(0, 2.85, -1.0, 1.0, 0.85, 0.9), RG(0, 2.72, 0.3, 1.02, 0.8, 1.0),
      RG(0, 2.2, 1.4, 0.85, 0.65, 0.8), RG(0, 1.72, 2.2, 0.56, 0.46, 0.52), RG(0, 1.48, 2.75, 0.4, 0.36, 0.38)];
    const topAt = (z) => {
      for (let i = 0; i < bodyRings.length - 1; i++) {
        const a = bodyRings[i], b = bodyRings[i + 1];
        if (z >= a.p[2] && z <= b.p[2]) { const t = (z - a.p[2]) / (b.p[2] - a.p[2]); return mix(a.p[1] + a.hu, b.p[1] + b.hu, t); }
      }
      return bodyRings[0].p[1] + bodyRings[0].hu;
    };
    const plateC = (px, py, pz, nx, ny, nz, lx, ly) => mix3(hex(0x7a7040), mix3(hex(0xa8532c), hex(0x5a2618), sstep(0.8, 1, ly)), sstep(0.15, 0.7, ly));
    const plShape = new T.Shape();
    [[-0.5, 0], [-0.58, 0.42], [-0.3, 0.85], [0, 1], [0.28, 0.88], [0.56, 0.45], [0.46, 0]].forEach(([u, v], i) => (i ? plShape.lineTo(u, v) : plShape.moveTo(u, v)));
    const plate = (z, h, side, y0) => {
      const g = new T.ExtrudeGeometry(plShape, { depth: 1, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -0.5);
      return { g, m: M(side * 0.13, y0, z, 0, PI / 2, side * 0.1, h * 0.95, h, 0.08), c: plateC };
    };
    const pz = [2.1, 1.55, 0.95, 0.35, -0.25, -0.85, -1.45, -2.0], ph = [0.4, 0.6, 0.8, 1.0, 1.15, 1.18, 1.05, 0.88];
    const bp = [{ g: loft(bodyRings, 10, null, true, false), c: sh }];
    pz.forEach((z, i) => bp.push(plate(z + (i % 2) * 0.25, ph[i], i % 2 ? 1 : -1, topAt(z) - 0.12)));
    const body = merge(bp);
    const headPivot = [0, 1.45, 2.6];
    const head = merge([
      { g: loft([RG(0, 1.45, 2.55, 0.36, 0.36), RG(0, 1.2, 3.1, 0.27, 0.28), RG(0, 1.08, 3.45, 0.25, 0.27, 0.22), RG(0, 0.96, 3.78, 0.16, 0.17, 0.13), RG(0, 0.9, 3.98, 0.08, 0.08, 0.07)], 8, null, false, true),
        c: (x, y, z, nx, ny, nz) => (z > 3.8 ? hex(0x2d2a1f) : sh(x, y, z, nx, ny, nz)) },
      ...eyePieces(0.23, 1.22, 3.38, 0.07, 0x6e5420),
    ]);
    shift(head, ...headPivot);
    const tailPivot = [0, 2.35, -2.15];
    const spike = (sx, z, y, up) => ({ g: new T.ConeGeometry(0.09, 1.0, 5), m: MD(sx * 0.1, y, z, sx * 0.6, up, -0.62, 1.0),
      c: (px, py, pz, nx, ny, nz, lx, ly) => mix3(hex(0xd9ccaa), hex(0x3a3024), sstep(-0.2, 0.45, ly)) });
    const tp = [{ g: loft([RG(0, 2.38, -2.0, 0.55, 0.5), RG(0, 2.22, -3.0, 0.4, 0.38), RG(0, 1.92, -4.2, 0.24, 0.24), RG(0, 1.68, -5.3, 0.13, 0.13), RG(0, 1.6, -5.85, 0.05, 0.05)], 8, null, false, true), c: sh },
      plate(-2.6, 0.72, 1, 2.62), plate(-3.15, 0.52, -1, 2.45), plate(-3.7, 0.34, 1, 2.2),
      spike(1, -4.95, 1.72, 0.5), spike(-1, -4.95, 1.72, 0.5), spike(1, -5.4, 1.67, 0.32), spike(-1, -5.4, 1.67, 0.32)];
    const tail = merge(tp);
    shift(tail, ...tailPivot);
    const legF = pillarLeg(1.5, 0.27, true, sh), legH = pillarLeg(2.6, 0.38, false, sh);
    species.push({
      key: 'steg', zonePick: [1, 2], n: Q > 2 ? 1 : 2, s: 0.0031, sv: 0.07, margin: 0.006, foot: [1.2, 2.2, 2.1], tdMin: 0.003, cap: [3.8, 3.6, 1.2], speed: 0.0085, stride: 2.9,
      turn: 0.8, rmin: 0.02, rmax: 0.07, idle: [3, 8], bob: 0.03,
      tint: [hex(0xffffff), hex(0xece4c8), hex(0xdde2c8)],
      body, head, headPivot, tail, tailPivot,
      quadLegs: [legF, legH],
      legs: [{ hip: [0.62, 1.5, 1.45], off: PI / 2, g: 0 }, { hip: [-0.62, 1.5, 1.45], off: 1.5 * PI, g: 0 }, { hip: [0.74, 2.6, -0.95], off: 0, g: 1 }, { hip: [-0.74, 2.6, -0.95], off: PI, g: 1 }],
      legAmp: 0.3, headAnim: 'graze', tailAmp: 0.14,
    });
  }
  // -------- Raptors (feathered) --------
  {
    const sh0 = shader({ back: hex(0x3a281c), flank: hex(0x8a6440), belly: hex(0xd8c8a2), stripe: [9, 0.35], aoH: 0.9, aoMin: 0.6 });
    const body = merge([
      { g: loft([RG(0, 1.3, -0.5, 0.2, 0.2, 0.22), RG(0, 1.34, 0, 0.26, 0.24, 0.3), RG(0, 1.3, 0.45, 0.26, 0.22, 0.32), RG(0, 1.33, 0.82, 0.2, 0.18, 0.24), RG(0, 1.43, 1.02, 0.13, 0.13, 0.14)], 8, null, true, false), c: sh0 },
      ...[1, -1].map((sx) => ({ g: loft(mirrorRings([RG(0.16, 1.22, 0.72, 0.05, 0.07, 0.1), RG(0.21, 1.1, 0.85, 0.04, 0.07, 0.12), RG(0.2, 1.08, 1.0, 0.03, 0.05, 0.08), RG(0.18, 1.1, 1.1, 0.015, 0.02, 0.03)], sx), 5),
        c: (x, y, z, nx, ny, nz) => mix3(hex(0x3a2818), hex(0xc8ae84), sstep(-0.2, -0.7, ny) * 0.7) })),
    ]);
    const headPivot = [0, 1.42, 1.0];
    const head = merge([
      { g: loft([RG(0, 1.43, 0.98, 0.12, 0.13), RG(0, 1.6, 1.18, 0.1, 0.11), RG(0, 1.73, 1.32, 0.1, 0.11), RG(0, 1.78, 1.45, 0.12, 0.12, 0.11), RG(0, 1.77, 1.64, 0.1, 0.1, 0.09), RG(0, 1.72, 1.82, 0.065, 0.07, 0.06), RG(0, 1.69, 1.94, 0.035, 0.035)], 7, null, false, true),
        c: (x, y, z, nx, ny, nz) => { const c = sh0(x, y, z, nx, ny, nz); if (z > 1.55 && ny < -0.35 && ny > -0.8) return mix3(c, hex(0xe8e0cc), 0.6); return z < 1.35 && ny > 0.3 ? mix3(c, hex(0x6a2a18), 0.5) : c; } },
      ...eyePieces(0.095, 1.81, 1.52, 0.038, 0xc9a028),
    ]);
    shift(head, ...headPivot);
    const tailPivot = [0, 1.32, -0.45];
    const tail = merge([{ g: loft([RG(0, 1.32, -0.4, 0.18, 0.18), RG(0, 1.34, -1.0, 0.13, 0.12), RG(0, 1.33, -1.6, 0.13, 0.07), RG(0, 1.31, -2.1, 0.12, 0.05), RG(0, 1.3, -2.45, 0.05, 0.03)], 7, null, false, true),
      c: (x, y, z, nx, ny, nz) => { const c = sh0(x, y, z, nx, ny, nz); return z < -1.0 ? mul3(c, 0.62 + 0.38 * sstep(-0.3, 0.3, Math.sin(z * 11))) : c; } }]);
    shift(tail, ...tailPivot);
    const hip = [0.2, 1.24, 0.1], knee = [0, -0.5, 0.2];
    const thigh = merge([{ g: loft([RG(0, 0.1, -0.05, 0.14, 0.2, 0.2), RG(0, -0.2, 0.1, 0.13, 0.17), RG(0, -0.5, 0.21, 0.07, 0.08)], 6, null, false, true), c: sh0 }]);
    const shin = merge([
      { g: loft([RG(0, 0.03, 0.0, 0.07, 0.08), RG(0, -0.4, -0.18, 0.05, 0.05), RG(0, -0.68, -0.08, 0.045, 0.045), RG(0, -0.73, 0.1, 0.06, 0.035, 0.025), RG(0, -0.74, 0.25, 0.045, 0.025, 0.02)], 6, null, true, true),
        c: (x, y, z, nx, ny, nz) => mix3(hex(0x3a3024), hex(0x6a5a40), sstep(-0.7, -0.4, y)) },
      { g: new T.ConeGeometry(0.03, 0.14, 4), m: M(0.05, -0.62, 0.05, -0.6, 0, 0), c: hex(0x1e1712) },
    ]);
    species.push({
      key: 'raptor', n: Q > 2 ? 4 : 5, s: 0.0041, sv: 0.08, margin: 0.0048, foot: [0.35, 1.0, 0.7], tdMin: 0.0025, cap: [1.6, 1.8, 0.35], speed: 0.026, stride: 2.0,
      turn: 2.4, rmin: 0.02, rmax: 0.1, idle: [1, 4], bob: 0.05, pack: true, dash: 0.045,
      tint: [hex(0xffffff), hex(0xf2d8c0), hex(0xd8d0c4), hex(0xe8e0c8), hex(0xc8b8a4), hex(0xf6e6d0)],
      body, head, headPivot, tail, tailPivot,
      legs: [{ hip: [hip[0], hip[1], hip[2]], off: 0 }, { hip: [-hip[0], hip[1], hip[2]], off: PI }],
      thigh, shin, knee, legAmp: 0.55, kneeBend: 0.95, thighBase: -0.15, shinBase: 0.1,
      headAnim: 'alert', tailAmp: 0.08,
    });
  }

  // instanced meshes per part
  const IM = (g, count, mat, name) => {
    const im = new T.InstancedMesh(keepG(g), mat || matBody, count);
    im.frustumCulled = false;
    im.name = name;
    group.add(im);
    return im;
  };
  const freeOk = (c, x, z, open) => {
    const sp = c.sp, i = Math.floor((x - GO) / G), j = Math.floor((z - GO) / G);
    if (i < 0 || j < 0 || i >= GN || j >= GN) return false;
    const k = j * GN + i;
    return D[k] >= sp.margin && (!open || TD[k] >= sp.tdMin) && sp.lab[k] === c.zone.id;
  };
  const all = [];
  for (const sp of species) {
    const legN = sp.legs.length;
    sp.mBody = IM(sp.body, sp.n, null, sp.key + '-body');
    sp.mHead = IM(sp.head, sp.n, null, sp.key + '-head');
    sp.mTail = IM(sp.tail, sp.n, null, sp.key + '-tail');
    if (sp.jaw) sp.mJaw = IM(sp.jaw, sp.n, null, sp.key + '-jaw');
    if (sp.thigh) { sp.mThigh = IM(sp.thigh, sp.n * legN, null, sp.key + '-thigh'); sp.mShin = IM(sp.shin, sp.n * legN, null, sp.key + '-shin'); }
    if (sp.quadLegs) {
      sp.mLegs = sp.quadLegs.map((g, gi) => IM(g, sp.n * 2, null, sp.key + '-leg' + gi));
    }
    sp.capU = sp.cap.map((v) => v * sp.s);
    sp.list = [];
    // largest connected walkable region for this species, and its target cells
    const lab = new Int32Array(GN * GN).fill(-1), sizes = [];
    const walk = (k) => D[k] >= sp.margin && (!sp.openPath || TD[k] >= sp.tdMin);
    const stack = [];
    for (let k0 = 0; k0 < GN * GN; k0++) {
      if (lab[k0] >= 0 || !walk(k0)) continue;
      const id = sizes.length; let n = 0;
      lab[k0] = id; stack.push(k0);
      while (stack.length) {
        const k = stack.pop(); n++;
        const i = k % GN, j = (k / GN) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GN || jj >= GN) continue;
          const kk = jj * GN + ii; if (lab[kk] < 0 && walk(kk)) { lab[kk] = id; stack.push(kk); }
        }
      }
      sizes.push(n);
    }
    const rank = sizes.map((n, i) => i).sort((a, b) => sizes[b] - sizes[a]).slice(0, 3);
    sp.zones = rank.map((id) => {
      const cells = [];
      for (let k = 0; k < GN * GN; k++) if (lab[k] === id && TD[k] >= sp.tdMin) cells.push(GO + ((k % GN) + 0.5) * G, GO + (((k / GN) | 0) + 0.5) * G);
      return { id, cells: new Float32Array(cells) };
    });
    sp.lab = lab;
  }
  // spawn, biggest first
  const FP = [1, 1, -1, 1, 1, -1, -1, -1, 0.5, 0.66, -0.5, 0.66, 0.5, -0.66, -0.5, -0.66, 1, 0, -1, 0, 1, 0.66, -1, 0.66, 1, -0.66, -1, -0.66], FPN = FP.length;
  const capDist = (ax, az, ay, bx, bz, by, sa, sb) => segSeg(
    ax - Math.sin(ay) * sa.capU[0], az - Math.cos(ay) * sa.capU[0], ax + Math.sin(ay) * sa.capU[1], az + Math.cos(ay) * sa.capU[1],
    bx - Math.sin(by) * sb.capU[0], bz - Math.cos(by) * sb.capU[0], bx + Math.sin(by) * sb.capU[1], bz + Math.cos(by) * sb.capU[1]) - sa.capU[2] - sb.capU[2];
  function ptSeg(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
    const t = l > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
    return Math.hypot(px - ax - dx * t, pz - az - dz * t);
  }
  function segSeg(ax, az, bx, bz, cx, cz, dx, dz) {
    const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
    const d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
    if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
    return Math.min(ptSeg(ax, az, cx, cz, dx, dz), ptSeg(bx, bz, cx, cz, dx, dz), ptSeg(cx, cz, ax, az, bx, bz), ptSeg(dx, dz, ax, az, bx, bz));
  }
  const order = species.slice().sort((a, b) => b.capU[0] + b.capU[1] - a.capU[0] - a.capU[1]);
  for (const sp of order) {
    let leader = null;
    for (let i = 0; i < sp.n; i++) {
      let placed = null;
      const sc = sp.s * (1 + (rnd() - 0.5) * 2 * sp.sv);
      const zone = sp.zones[Math.min(sp.zones.length - 1, sp.zonePick ? sp.zonePick[i % sp.zonePick.length] : 0)];
      const pc = { sp, sc, zone };
      for (let tries = 0; tries < 2000 && !placed; tries++) {
        let x, z;
        if (!zone.cells.length) break;
        if (leader && tries < 600) { x = leader.x + (rnd() - 0.5) * 0.08; z = leader.z + (rnd() - 0.5) * 0.08; }
        else { const ci = ((rnd() * zone.cells.length) >> 1) << 1; x = zone.cells[ci] + (rnd() - 0.5) * G; z = zone.cells[ci + 1] + (rnd() - 0.5) * G; }
        const yaw = rnd() * TAU;
        if (!freeOk(pc, x, z, true)) continue;
        const fx = x + Math.sin(yaw) * sp.capU[1], fz = z + Math.cos(yaw) * sp.capU[1], bx = x - Math.sin(yaw) * sp.capU[0], bz = z - Math.cos(yaw) * sp.capU[0];
        if (!api.isLand(fx, fz) || !api.isLand(bx, bz) || !footOk(pc, x, z, yaw)) continue;
        let clear = true;
        for (const o of all) if (capDist(x, z, yaw, o.x, o.z, o.yaw, sp, o.sp) < 0.006) { clear = false; break; }
        if (clear) placed = { x, z, yaw };
      }
      if (!placed) continue;
      const c = {
        sp, idx: sp.list.length, x: placed.x, z: placed.z, yaw: placed.yaw, y: api.height(placed.x, placed.z), pitch: 0, spd: 0,
        tx: placed.x, tz: placed.z, mode: 0, timer: 0.5 + rnd() * 3, phase: rnd() * TAU, sc,
        look: 0, lookT: 0, graze: 0, grazeT: rnd() < 0.5 ? 1 : 0, roar: 0, roarT: 0, k: rnd() * 100, fast: 0, hp: 0,
        leader: leader && leader.zone === zone ? leader : null, blockT: 0, zone,
      };
      if (!leader && (sp.pack || sp.herd)) leader = c;
      sp.list.push(c);
      all.push(c);
    }
  }
  for (const sp of species) {
    const legN = sp.legs.length;
    sp.list.forEach((c, i) => {
      const col = sp.tint[i % sp.tint.length];
      const v = 0.95 + 0.1 * rnd();
      _c.setRGB(col[0] * v, col[1] * v, col[2] * v);
      for (const m of [sp.mBody, sp.mHead, sp.mTail, sp.mJaw]) if (m) m.setColorAt(i, _c);
      for (let l = 0; l < legN; l++) {
        if (sp.mThigh) { sp.mThigh.setColorAt(i * legN + l, _c); sp.mShin.setColorAt(i * legN + l, _c); }
      }
      if (sp.mLegs) for (const m of sp.mLegs) { m.setColorAt(i * 2, _c); m.setColorAt(i * 2 + 1, _c); }
    });
    const cnt = sp.list.length;
    for (const m of [sp.mBody, sp.mHead, sp.mTail, sp.mJaw]) if (m) m.count = cnt;
    if (sp.mThigh) { sp.mThigh.count = cnt * legN; sp.mShin.count = cnt * legN; }
    if (sp.mLegs) for (const m of sp.mLegs) m.count = cnt * 2;
    group.traverse((o) => { if (o.isInstancedMesh && o.instanceColor) o.instanceColor.needsUpdate = true; });
  }

  // ---------------- pterosaurs ----------------
  const pteros = [];
  {
    const s = 0.0052;
    const bodyC = hex(0xd8d2c4), backC = hex(0x6e6252), crest = hex(0xa8452a), beak = hex(0xc49a48);
    const sh = shader({ back: backC, flank: hex(0xb8ae9c), belly: bodyC });
    const body = merge([
      { g: loft([RG(0, 0, -0.55, 0.1, 0.1), RG(0, 0, -0.2, 0.2, 0.2, 0.22), RG(0, 0.02, 0.25, 0.22, 0.2, 0.22), RG(0, 0.05, 0.55, 0.13, 0.13), RG(0, 0.1, 0.8, 0.1, 0.1)], 7), c: sh },
      { g: loft([RG(0, 0.12, 0.78, 0.11, 0.12, 0.1), RG(0, 0.16, 0.98, 0.12, 0.14, 0.1), RG(0, 0.12, 1.3, 0.07, 0.07, 0.06), RG(0, 0.07, 1.75, 0.035, 0.035), RG(0, 0.05, 2.0, 0.012, 0.012)], 6, null, true, true),
        c: (x, y, z, nx, ny, nz) => (z > 1.12 ? mix3(beak, hex(0x5a4020), sstep(1.6, 2.0, z)) : sh(x, y, z, nx, ny, nz)) },
      { g: loft([RG(0, 0.22, 0.95, 0.03, 0.08), RG(0, 0.42, 0.55, 0.025, 0.07), RG(0, 0.6, 0.2, 0.012, 0.02)], 4, null, true, true), c: crest },
      ...eyePieces(0.1, 0.2, 1.02, 0.035, 0x2a1a0c),
    ]);
    const memb = hex(0x8c6a4c), membEdge = hex(0x4a3628), arm = hex(0x5a4a3c);
    const wp = [[0.18, 0.3], [1.3, 0.48], [2.2, 0.36], [3.6, -0.35], [2.4, -0.55], [1.3, -0.75], [0.18, -0.45]];
    const pos = [];
    const cx = 1.1, cz = -0.1;
    for (let i = 0; i < wp.length; i++) {
      const a = wp[i], b = wp[(i + 1) % wp.length];
      pos.push(cx, 0, cz, a[0], 0.02 * a[0], a[1], b[0], 0.02 * b[0], b[1]);
    }
    const wg = new T.BufferGeometry();
    wg.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    wg.computeVertexNormals();
    const wing = merge([{ g: wg, c: (x, y, z) => {
      const lead = sstep(0.12, 0.0, Math.abs(z - (x < 2.2 ? mix(0.3, 0.48, Math.min(x, 1.3) / 1.3) - (x > 1.3 ? (x - 1.3) * 0.13 : 0) : 0.36 - (x - 2.2) * 0.5)));
      return mix3(mix3(memb, membEdge, sstep(1.5, 3.4, x) * 0.6 + sstep(-0.2, -0.6, z) * 0.3), arm, lead * 0.8);
    } }]);
    const shoulder = [0.16, 0.06, 0.3];
    shift(wing, 0, 0, 0);
    const n = Q > 2 ? 2 : Q > 1 ? 3 : 4;
    const mB = IM(body, n, null, 'ptero-body');
    const mW = IM(wing, n * 2, matLeaf, 'ptero-wing');
    for (let i = 0; i < n; i++) {
      let loop = null;
      for (let tries = 0; tries < 300 && !loop; tries++) {
        const ca = rnd() * TAU, cr = rnd() * 0.07, r0 = 0.05 + rnd() * 0.07, y0 = 0.085 + rnd() * 0.07 + i * 0.012;
        const L = { cx: Math.cos(ca) * cr, cz: Math.sin(ca) * cr, r: r0, y: y0, dir: rnd() < 0.5 ? 1 : -1, w: 0.12 + rnd() * 0.25, k: rnd() * TAU };
        let ok = true;
        for (let a = 0; a < 48 && ok; a++) {
          const th = (a / 48) * TAU, rr = L.r * (1 + 0.15 * Math.sin(2 * th + L.k));
          const x = L.cx + Math.cos(th) * rr, z = L.cz + Math.sin(th) * rr;
          if (Math.hypot(x, z) > 0.2) ok = false;
          else if (api.height(x, z) + 0.035 > L.y - 0.012) ok = false;
        }
        if (ok) loop = L;
      }
      if (!loop) loop = { cx: -0.08, cz: -0.12, r: 0.04, y: 0.17, dir: 1, w: 0.2, k: 0 };
      pteros.push({ L: loop, th: rnd() * TAU, sc: s * (0.9 + rnd() * 0.2), flap: 0, fph: rnd() * TAU, roll: 0, pyaw: 0, x: 0, y: 0, z: 0 });
      const v = 0.92 + rnd() * 0.12;
      mB.setColorAt(i, _c.setRGB(v, v * 0.98, v * 0.95));
      mW.setColorAt(i * 2, _c); mW.setColorAt(i * 2 + 1, _c);
    }
    mB.instanceColor.needsUpdate = true; mW.instanceColor.needsUpdate = true;
    var ptero = { mB, mW, shoulder };
  }

  // ---------------- ground ferns ----------------
  {
    const fern = groundFern();
    const want = Q > 2 ? 220 : Q > 1 ? 380 : 520;
    const list = [];
    const fr = api.rng(4242);
    for (let i = 0; i < spots.length * 3 && list.length < want * 0.72; i++) {
      const s = spots[i % spots.length];
      const a = fr() * TAU, d = 0.003 + fr() * 0.008, x = s[0] + Math.cos(a) * d, z = s[1] + Math.sin(a) * d;
      if (fr() < 0.35 || !api.isFree(x, z)) continue;
      list.push([x, z]);
    }
    for (let i = 0; i < 6000 && list.length < want; i++) {
      const x = (fr() * 2 - 1) * 0.2, z = (fr() * 2 - 1) * 0.2;
      if (!api.isFree(x, z)) continue;
      const h = api.height(x, z);
      if (h > 0.07 || fr() > 0.55 * sstep(0.07, 0.02, h)) continue;
      list.push([x, z]);
    }
    if (list.length) {
      const im = new T.InstancedMesh(keepG(fern), matLeaf, list.length);
      list.forEach(([x, z], i) => {
        const r = fr(), sz = 0.0028 + 0.0032 * r;
        eS.set((fr() - 0.5) * 0.2, fr() * TAU, (fr() - 0.5) * 0.2, 'YXZ');
        mStatic.compose(pS.set(x, api.height(x, z) - 0.0002, z), qS.setFromEuler(eS), sS.set(sz, sz * (0.8 + 0.4 * fr()), sz));
        im.setMatrixAt(i, mStatic);
        const v = 0.8 + 0.35 * fr();
        im.setColorAt(i, _c.setRGB(v * (0.95 + 0.1 * r), v, v * 0.9));
      });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.name = 'ferns';
      group.add(im);
    }
  }

  // ---------------- lake glints ----------------
  let glint = null;
  if (Q < 3) {
    const n = Q > 1 ? 24 : 48;
    const lk = api.landmarks.lake;
    const base = new Float32Array(n * 4), P = new Float32Array(n * 3), Cc = new Float32Array(n * 3);
    const gr = api.rng(777);
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0;
      for (let t = 0; t < 30; t++) {
        const a = gr() * TAU, r = lk[2] * (0.75 + gr() * 0.5);
        x = lk[0] + Math.cos(a) * r; z = lk[1] + Math.sin(a) * r;
        if (Math.hypot(x, z) < 0.2) break;
      }
      const y = Math.max(api.height(x, z), 0.004) + 0.004 + gr() * 0.012;
      base[i * 4] = x; base[i * 4 + 1] = y; base[i * 4 + 2] = z; base[i * 4 + 3] = gr() * TAU;
      const fly = i % 4 === 0;
      const c = fly ? hex(0x7ad8d0) : hex(0xf2e29a);
      Cc[i * 3] = c[0]; Cc[i * 3 + 1] = c[1]; Cc[i * 3 + 2] = c[2];
    }
    const g = keepG(new T.BufferGeometry());
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('color', new T.BufferAttribute(Cc, 3));
    const m = keepM(new T.PointsMaterial({ size: 0.0016, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }));
    const pts = new T.Points(g, m);
    pts.frustumCulled = false;
    pts.name = 'glints';
    group.add(pts);
    glint = { base, P, g, n };
  }

  // ---------------- motion ----------------
  const _W = new T.Matrix4(), _L = new T.Matrix4(), _H = new T.Matrix4(), _O = new T.Matrix4(), _K = new T.Matrix4();
  const _q = new T.Quaternion(), _e = new T.Euler(), _p = new V3(), _sc = new V3(), ONE = new V3(1, 1, 1);
  const wrap = (a) => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
  const localM = (out, x, y, z, rx, ry, rz) => out.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), ONE);

  function footOk(c, x, z, yaw, kk = 1) {
    const sp = c.sp, f = sp.foot, s = c.sc * kk;
    const i = Math.floor((x - GO) / G), j = Math.floor((z - GO) / G);
    if (D[j * GN + i] >= Math.hypot(f[0], Math.max(f[1], f[2])) * s + 0.0045) return true;
    const sx = Math.sin(yaw), cz = Math.cos(yaw), lx = cz * f[0] * s, lz = -sx * f[0] * s;
    const fx = sx * f[1] * s, fz = cz * f[1] * s, bx = -sx * f[2] * s, bz = -cz * f[2] * s;
    for (let q = 0; q < FPN; q += 2) {
      const u = FP[q], w = FP[q + 1], ax = w > 0 ? fx * w : -bx * w, az = w > 0 ? fz * w : -bz * w;
      if (!api.isFree(x + ax + lx * u, z + az + lz * u)) return false;
    }
    return true;
  }
  function segOk(c, x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 0.0025));
    for (let k = 1; k <= n; k++) { const t = k / n; if (!freeOk(c, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, c.sp.openPath)) return false; }
    return true;
  }
  function pathClear(c, tx, tz) {
    const sp = c.sp, yaw = Math.atan2(tx - c.x, tz - c.z);
    for (const o of all) {
      if (o === c) continue;
      if (Math.abs(o.x - c.x) < 0.12 && Math.abs(o.z - c.z) < 0.12 && capDist(c.x, c.z, c.yaw, o.x, o.z, o.yaw, sp, o.sp) < 0.0025) {
        const vx = tx - c.x, vz = tz - c.z, ox = o.x - c.x, oz = o.z - c.z;
        if (vx * ox + vz * oz > 0.3 * Math.hypot(vx, vz) * Math.hypot(ox, oz)) return false;
      }
      if (capDist(tx, tz, yaw, o.x, o.z, o.yaw, sp, o.sp) < 0.0015) return false;
      if (o.mode === 1 && Math.hypot(o.tx - tx, o.tz - tz) < 0.3 * (sp.capU[0] + sp.capU[1] + o.sp.capU[0] + o.sp.capU[1]) + 0.003) return false;
    }
    return true;
  }
  function pickTarget(c) {
    const sp = c.sp;
    for (let a = 0; a < 6; a++) {
      let tx, tz;
      const L = c.leader, shrink = 1 - a * 0.13;
      if (L && rnd() < 0.8) {
        let bx = L.mode === 1 ? L.tx : L.x, bz = L.mode === 1 ? L.tz : L.z;
        const dl = Math.hypot(bx - c.x, bz - c.z);
        if (dl > sp.rmax) { const k = (sp.rmax * shrink) / dl; bx = c.x + (bx - c.x) * k; bz = c.z + (bz - c.z) * k; }
        const ang = rnd() * TAU, r = (0.008 + rnd() * 0.025) * shrink;
        tx = bx + Math.sin(ang) * r; tz = bz + Math.cos(ang) * r;
      } else {
        let found = false;
        for (let b = 0; b < 12 && !found; b++) {
          const cl = c.zone.cells, ci = ((rnd() * cl.length) >> 1) << 1;
          tx = cl[ci] + (rnd() - 0.5) * G; tz = cl[ci + 1] + (rnd() - 0.5) * G;
          const d = Math.hypot(tx - c.x, tz - c.z), lim = sp.rmin + (sp.rmax - sp.rmin) * (rnd() < 0.6 ? 0.45 : 1) * shrink;
          if (d >= sp.rmin * shrink && d <= lim) found = true;
        }
        if (!found) continue;
      }
      if (Math.hypot(tx - c.x, tz - c.z) < 0.008) continue;
      if (!freeOk(c, tx, tz, true) || !segOk(c, c.x, c.z, tx, tz) || !footOk(c, tx, tz, Math.atan2(tx - c.x, tz - c.z)) || !pathClear(c, tx, tz)) continue;
      c.tx = tx; c.tz = tz; c.mode = 1;
      c.fast = sp.dash && rnd() < 0.3 ? 1 : 0;
      return true;
    }
    return false;
  }
  function blocked(c, nx, nz, nyaw, thr) {
    for (const o of all) {
      if (o === c) continue;
      if (Math.abs(o.x - c.x) > 0.1 || Math.abs(o.z - c.z) > 0.1) continue;
      const dn = capDist(nx, nz, nyaw, o.x, o.z, o.yaw, c.sp, o.sp);
      if (dn < thr) { const d0 = capDist(c.x, c.z, c.yaw, o.x, o.z, o.yaw, c.sp, o.sp); if (dn < d0 - 1e-7) return true; }
    }
    return false;
  }

  let frame = 0, pickBudget = 2;
  const SIDE = [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5];
  function stepCreature(c, dt, t) {
    const sp = c.sp;
    let targetSpd = 0, dyaw = 0;
    if (c.mode === 1) {
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
      if (d < 0.004) { c.mode = 0; c.timer = sp.idle[0] + rnd() * (sp.idle[1] - sp.idle[0]); c.grazeT = sp.headAnim === 'pred' ? 0 : rnd() < 0.7 ? 1 : 0; if (sp.roar && rnd() < 0.35) c.roarT = 2.2; }
      else {
        let want = Math.atan2(dx, dz);
        const hx = Math.sin(c.yaw), hz = Math.cos(c.yaw), reach = sp.capU[1] + 0.02;
        let steer = 0;
        for (const o of all) {
          if (o === c) continue;
          const rx = o.x - c.x, rz = o.z - c.z;
          if (Math.abs(rx) > 0.09 || Math.abs(rz) > 0.09) continue;
          const fwd = rx * hx + rz * hz;
          if (fwd <= 0) continue;
          const cd = capDist(c.x + hx * 0.01, c.z + hz * 0.01, c.yaw, o.x, o.z, o.yaw, sp, o.sp);
          if (cd > 0.006 || fwd > reach + o.sp.capU[1] + o.sp.capU[0]) continue;
          const side = hx * rz - hz * rx;
          steer += (side > 0 ? -1 : 1) * (1 - cd / 0.006);
        }
        want += clamp(steer, -1.2, 1.2);
        const err = wrap(want - c.yaw);
        dyaw = clamp(err, -sp.turn * dt, sp.turn * dt);
        const ce = Math.max(0, Math.cos(err));
        targetSpd = Math.abs(err) > 0.7 ? 0 : (c.fast ? sp.dash : sp.speed) * ce * ce * Math.min(1, d / 0.012 + 0.25);
      }
    } else {
      c.timer -= dt;
      if (c.timer > 0.2 && ((frame + c.idx) & 15) === 0) for (const o of all) if (o !== c && Math.abs(o.x - c.x) < 0.08 && Math.abs(o.z - c.z) < 0.08 && capDist(c.x, c.z, c.yaw, o.x, o.z, o.yaw, sp, o.sp) < 0) { c.timer = 0; break; }
      if (c.timer <= 0 && pickBudget > 0) { pickBudget--; if (!pickTarget(c)) c.timer = 0.3 + rnd() * 0.6; }
    }
    c.spd += (targetSpd - c.spd) * Math.min(1, dt * (targetSpd < c.spd ? 5 : 2.5));
    if (dyaw !== 0 && !blocked(c, c.x, c.z, c.yaw + dyaw, 0.0002) && footOk(c, c.x, c.z, c.yaw + dyaw, c.spd < sp.speed * 0.3 ? 0.85 : 1)) c.yaw += dyaw;
    let moved = false;
    if (c.spd > 1e-6) {
      for (let k = 0; k < SIDE.length && !moved; k++) {
        const hy = c.yaw + SIDE[k], st = c.spd * dt * (k ? 0.8 : 1);
        const nx = c.x + Math.sin(hy) * st, nz = c.z + Math.cos(hy) * st;
        if (freeOk(c, nx, nz) && footOk(c, nx, nz, c.yaw) && !blocked(c, nx, nz, c.yaw, 0.0009)) {
          c.x = nx; c.z = nz; moved = true;
          if (k && !blocked(c, c.x, c.z, c.yaw + SIDE[k] * 0.04, 0.0002) && footOk(c, c.x, c.z, c.yaw + SIDE[k] * 0.04)) c.yaw += SIDE[k] * 0.04;
        }
      }
    }
    if (!moved && c.mode === 1) {
      c.spd *= 0.4;
      { c.blockT += dt; if (c.blockT > 1.6) { c.mode = 0; c.timer = 0.3 + rnd() * 0.8; c.blockT = 0; } }
    }
    if (c.mode === 1 && c.spd > sp.speed * 0.4) c.blockT = Math.max(0, c.blockT - dt);
    c.phase += (c.spd / (sp.stride * c.sc)) * dt * TAU;
    // ground follow (staggered pitch sampling)
    const h = api.height(c.x, c.z);
    c.y += (h - c.y) * Math.min(1, dt * 10);
    if (((frame + c.idx) & 1) === 0) {
      const L = (sp.capU[0] + sp.capU[1]) * 0.4, sx = Math.sin(c.yaw) * L, sz = Math.cos(c.yaw) * L;
      const hf = api.height(c.x + sx, c.z + sz), hb = api.height(c.x - sx, c.z - sz);
      c.ptT = clamp(Math.atan2(hb - hf, 2 * L) * 0.6, -0.25, 0.25);
    }
    c.pitch += ((c.ptT || 0) - c.pitch) * Math.min(1, dt * 3);
    // behaviour layers
    c.graze += ((c.mode === 0 ? c.grazeT : 0) - c.graze) * Math.min(1, dt * 1.5);
    if (c.roarT > 0) c.roarT -= dt;
    c.roar += ((c.roarT > 0 && c.roarT < 1.9 ? 1 : 0) - c.roar) * Math.min(1, dt * 4);
    c.lookT -= dt;
    if (c.lookT <= 0) { c.lookT = 1 + rnd() * 3; c.lookA = (rnd() - 0.5) * (c.mode === 0 ? 1.0 : 0.3); }
    c.look += ((c.lookA || 0) - c.look) * Math.min(1, dt * (sp.headAnim === 'alert' ? 4 : 1.2));
  }

  function poseCreature(c, t) {
    const sp = c.sp, i = c.idx, gait = clamp(c.spd / sp.speed, 0, 1.6), ph = c.phase;
    const bob = sp.bob * Math.abs(Math.sin(ph)) * Math.min(1, gait) * c.sc;
    _e.set(c.pitch, c.yaw, 0, 'YXZ');
    _W.compose(_p.set(c.x, c.y + bob - 0.0002, c.z), _q.setFromEuler(_e), _sc.set(c.sc, c.sc, c.sc));
    sp.mBody.setMatrixAt(i, _W);
    // head
    let hp = 0, hy = c.look;
    const breath = Math.sin(t * 1.3 + c.k) * 0.02;
    if (sp.headAnim === 'graze') hp = c.graze * (0.55 + 0.08 * Math.sin(t * 2.1 + c.k)) + 0.05 * Math.sin(ph * 2) * gait + breath;
    else if (sp.headAnim === 'browse') { hp = -0.12 * c.graze + 0.05 * Math.sin(t * 0.4 + c.k) + 0.03 * Math.sin(ph * 2) * gait; hy = c.look * 0.7 + 0.12 * Math.sin(t * 0.25 + c.k); }
    else if (sp.headAnim === 'pred') hp = -0.45 * c.roar + 0.06 * Math.sin(ph * 2) * gait + breath;
    else hp = 0.08 * Math.sin(ph * 2) * gait + breath + 0.1 * Math.sin(t * 0.9 + c.k) * (1 - Math.min(1, gait));
    localM(_L, sp.headPivot[0], sp.headPivot[1], sp.headPivot[2], hp, hy, 0);
    _H.multiplyMatrices(_W, _L);
    sp.mHead.setMatrixAt(i, _H);
    if (sp.mJaw) {
      const jo = 0.42 * c.roar * (0.85 + 0.15 * Math.sin(t * 9));
      localM(_L, sp.jawPivot[0] - sp.headPivot[0], sp.jawPivot[1] - sp.headPivot[1], sp.jawPivot[2] - sp.headPivot[2], jo, 0, 0);
      _O.multiplyMatrices(_H, _L);
      sp.mJaw.setMatrixAt(i, _O);
    }
    // tail
    const sway = sp.tailAmp * Math.sin(ph + 0.6) * Math.min(1, gait) + 0.07 * Math.sin(t * 0.7 + c.k);
    localM(_L, sp.tailPivot[0], sp.tailPivot[1], sp.tailPivot[2], 0.03 * Math.sin(t * 0.5 + c.k) - 0.05 * c.roar, sway, 0);
    _O.multiplyMatrices(_W, _L);
    sp.mTail.setMatrixAt(i, _O);
    // legs
    const g1 = Math.min(1, gait);
    const legN = sp.legs.length;
    for (let l = 0; l < legN; l++) {
      const L = sp.legs[l], a = ph + L.off;
      if (sp.mThigh) {
        const th = sp.thighBase * g1 - sp.legAmp * Math.sin(a) * g1;
        localM(_L, L.hip[0], L.hip[1], L.hip[2], th, 0, 0);
        _O.multiplyMatrices(_W, _L);
        sp.mThigh.setMatrixAt(i * legN + l, _O);
        const sb = sp.shinBase + sp.kneeBend * Math.max(0, Math.cos(a)) * g1 - th * 0.6;
        localM(_L, sp.knee[0], sp.knee[1], sp.knee[2], sb, 0, 0);
        _K.multiplyMatrices(_O, _L);
        sp.mShin.setMatrixAt(i * legN + l, _K);
      } else {
        const sw = -sp.legAmp * Math.sin(a) * g1;
        localM(_L, L.hip[0], L.hip[1], L.hip[2], sw, 0, 0);
        _O.multiplyMatrices(_W, _L);
        sp.mLegs[L.g].setMatrixAt(i * 2 + (l & 1), _O);
      }
    }
  }

  function updateFlyers(dt, t) {
    const mB = ptero.mB, mW = ptero.mW, sh = ptero.shoulder;
    for (let i = 0; i < pteros.length; i++) {
      const f = pteros[i], L = f.L;
      const rr = L.r * (1 + 0.15 * Math.sin(2 * f.th + L.k));
      const v = 0.028;
      f.th += (L.dir * v / rr) * dt;
      const x = L.cx + Math.cos(f.th) * rr, z = L.cz + Math.sin(f.th) * rr;
      const vyN = Math.cos(f.th * 1 + L.k);
      const y = L.y + 0.008 * Math.sin(f.th + L.k);
      const yaw = Math.atan2(x - f.x, z - f.z);
      const okPrev = f.x !== 0 || f.z !== 0;
      const dy = okPrev ? wrap(yaw - f.pyaw) : 0;
      f.roll += (clamp(-dy / Math.max(dt, 1e-3) * 0.9, -0.6, 0.6) - f.roll) * Math.min(1, dt * 2);
      f.pyaw = okPrev ? yaw : f.pyaw;
      f.x = x; f.y = y; f.z = z;
      const climb = vyN > 0.35 ? 1 : 0;
      f.flap += (climb - f.flap) * Math.min(1, dt * 1.5);
      f.fph += dt * TAU * (0.9 + 0.5 * f.flap);
      const wa = 0.1 + 0.05 * Math.sin(t * 0.8 + i) + f.flap * 0.55 * Math.sin(f.fph);
      _e.set(-0.06 * L.dir * 0 - 0.12 * vyN * f.flap, f.pyaw, f.roll, 'YXZ');
      _W.compose(_p.set(x, y, z), _q.setFromEuler(_e), _sc.set(f.sc, f.sc, f.sc));
      mB.setMatrixAt(i, _W);
      localM(_L, sh[0], sh[1], sh[2], 0, 0, wa);
      _O.multiplyMatrices(_W, _L);
      mW.setMatrixAt(i * 2, _O);
      localM(_L, -sh[0], sh[1], sh[2], 0, 0, PI - wa);
      _O.multiplyMatrices(_W, _L);
      mW.setMatrixAt(i * 2 + 1, _O);
    }
    mB.instanceMatrix.needsUpdate = true;
    mW.instanceMatrix.needsUpdate = true;
  }

  function update(dt, t) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    frame++;
    pickBudget = 2;
    for (let i = 0; i < all.length; i++) stepCreature(all[i], dt, t);
    for (let a = 0; a < all.length; a++) {
      const A = all[a];
      for (let b = a + 1; b < all.length; b++) {
        const B = all[b];
        if (Math.abs(A.x - B.x) > 0.09 || Math.abs(A.z - B.z) > 0.09) continue;
        if (capDist(A.x, A.z, A.yaw, B.x, B.z, B.yaw, A.sp, B.sp) >= 0.0005) continue;
        let vx = B.x - A.x, vz = B.z - A.z; const l = Math.hypot(vx, vz) || 1;
        vx = (vx / l) * 0.008 * dt; vz = (vz / l) * 0.008 * dt;
        if (freeOk(A, A.x - vx, A.z - vz) && footOk(A, A.x - vx, A.z - vz, A.yaw)) { A.x -= vx; A.z -= vz; }
        if (freeOk(B, B.x + vx, B.z + vz) && footOk(B, B.x + vx, B.z + vz, B.yaw)) { B.x += vx; B.z += vz; }
      }
    }
    for (let i = 0; i < all.length; i++) poseCreature(all[i], t);
    for (const sp of species) {
      for (const m of [sp.mBody, sp.mHead, sp.mTail, sp.mJaw, sp.mThigh, sp.mShin]) if (m) m.instanceMatrix.needsUpdate = true;
      if (sp.mLegs) for (const m of sp.mLegs) m.instanceMatrix.needsUpdate = true;
    }
    updateFlyers(dt, t);
    if (glint) {
      const { base, P, n } = glint;
      for (let i = 0; i < n; i++) {
        const k = base[i * 4 + 3], fly = i % 4 === 0;
        const sp = fly ? 1.7 : 0.35, r = fly ? 0.006 : 0.003;
        P[i * 3] = base[i * 4] + r * Math.sin(t * sp + k) + (fly ? 0.002 * Math.sin(t * 7.3 + k) : 0);
        P[i * 3 + 1] = base[i * 4 + 1] + 0.002 * Math.sin(t * sp * 1.3 + k * 2);
        P[i * 3 + 2] = base[i * 4 + 2] + r * Math.cos(t * sp * 0.8 + k);
      }
      glint.g.attributes.position.needsUpdate = true;
    }
  }
  update(0.016, 0);

  // ---------------- terrain / atmosphere ----------------
  const vol = api.landmarks.volcano;
  const deep = hex(0x2f5a26), lush = hex(0x467a2e), moss = hex(0x6b7a3a), olive = hex(0x7a7444), basalt = hex(0x3a3028), ash = hex(0x221d1a), sand = hex(0xc8b27e), silt = hex(0x5a5a3a);
  function terrain(r, g, b, x, z, h) {
    const lumIn = 0.3 * r + 0.59 * g + 0.11 * b;
    const n1 = vnoise(x * 70 + 3.1, z * 70 - 1.7), n2 = vnoise(x * 190 - 5, z * 190 + 2);
    const dv = Math.hypot(x - vol[0], z - vol[1]);
    const volc = sstep(0.115, 0.04, dv);
    const high = sstep(0.09, 0.17, h);
    let c;
    if (h < 0.004) c = mix3(silt, [r, g, b], 0.4);
    else {
      c = mix3(deep, lush, n1 * 0.8);
      c = mix3(c, moss, sstep(0.025, 0.06, h) * (0.6 + 0.4 * n2));
      c = mix3(c, olive, sstep(0.05, 0.1, h) * 0.8);
      const vegIn = g > r * 1.03 && g > b * 1.08;
      if (!vegIn) c = mix3([r, g, b], mix3(c, [r, g, b], 0.5), 0.45);
      const beach = sstep(0.0125, 0.0075, h) * (1 - volc);
      c = mix3(c, vegIn ? sand : mix3(sand, [r, g, b], 0.5), beach);
      const lava = r > 0.45 && r > g * 1.8;
      const dark = Math.max(volc, high * 0.85) * (lava ? 0.15 : 1);
      c = mix3(c, mix3(basalt, ash, sstep(0.3, 0.9, n2 * 0.6 + volc * 0.6)), dark);
    }
    const lumC = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] + 1e-4;
    const k = Math.pow(clamp(lumIn / lumC, 0.65, 1.5), 0.35) * (0.93 + 0.14 * n2);
    return [clamp(c[0] * k, 0, 1), clamp(c[1] * k, 0, 1), clamp(c[2] * k, 0, 1)];
  }

  function dispose() {
    group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    if (group.parent) group.parent.remove(group);
  }

  return {
    group,
    update,
    terrain,
    water: 0x3e6e52,
    sky: { top: 0x86a8b6, horizon: 0xe6cfa2 },
    light: { sun: 0xffecd0, intensity: 1.0 },
    hideDefault: { forest: true, rocks: false, grass: true },
    title: 'Dino Age',
    blurb: 'Sixty-six million years ago. Watch your step.',
    dispose,
  };
}
