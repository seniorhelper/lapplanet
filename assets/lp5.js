// Lap Planet 5.0: world skins, world lock, flick games and tour beacon.
const SKINS = [
  { id: "classic", name: "Classic" },
  { id: "prehistoric", name: "Dino Age" },
  { id: "oldwest", name: "Wild West" },
  { id: "future", name: "Future City" },
];
const TINT = {
  prehistoric: { pines: 0x2c5a2a, puffs: 0x4f7f2a, rocks: 0x4a4440 },
  oldwest: { pines: 0x5d6b45, puffs: 0x8f9460, rocks: 0xa0563a },
  future: { pines: 0x22c4b4, puffs: 0x8fe8ff, rocks: 0x5a6270 },
};

export default function init(c) {
  const T = c.T;
  const st = c.settings;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const UP = V(0, 1, 0);
  const tmpA = V(), tmpB = V(), tmpC = V(), head = V(), boardP = V(), fwd = V(), right = V();

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function say(m, s) {
    try { c.say(m, s); } catch {}
  }
  function sfx(n, a) {
    try { const f = c.sfx[n] || c.sfx.chime; f && f(a); } catch {}
  }
  function getHead(out) {
    c.camera.getWorldPosition(out);
    return out;
  }
  // forward on the floor plane, from the player toward the board
  function frame() {
    getHead(head);
    c.board.getWorldPosition(boardP);
    fwd.copy(boardP).sub(head);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) c.camera.getWorldDirection(fwd), (fwd.y = 0);
    fwd.normalize();
    right.set(-fwd.z, 0, fwd.x);
  }

  const gTmp = V();
  // world height of the land under a world point (table level outside the island)
  function groundY(p) {
    try {
      c.isle.worldToLocal(gTmp.copy(p));
      if (Math.hypot(gTmp.x, gTmp.z) >= c.islandR) return boardP.y;
      const h = c.height(gTmp.x, gTmp.z);
      gTmp.y = h > 0 ? h : 0;
      return Math.max(boardP.y, c.isle.localToWorld(gTmp).y);
    } catch {
      return boardP.y;
    }
  }
  function uiOk() {
    try { return c.uiOk ? !!c.uiOk() : c.state === "play"; } catch { return c.state === "play"; }
  }
  const worldLabel = () => ["World", (SKINS.find((s) => s.id === skin.id) || SKINS[0]).name];

  // ---------------- skins ----------------
  const skin = { id: "classic", obj: null, busy: false, saved: null };
  function saveDefaults() {
    if (skin.saved) return skin.saved;
    const s = {};
    try {
      const col = c.terrain.geometry.attributes.color;
      s.terrain = col.array.slice();
    } catch {}
    try {
      const tr = c.trees();
      s.pines = tr.pines.instanceColor ? tr.pines.instanceColor.array.slice() : null;
      s.puffs = tr.puffs.instanceColor ? tr.puffs.instanceColor.array.slice() : null;
    } catch {}
    try {
      const r = c.rocks();
      s.rocks = r && r.instanceColor ? r.instanceColor.array.slice() : null;
    } catch {}
    try {
      s.bg = c.background.getHex();
    } catch {}
    s.grass = null;
    try {
      for (const ch of c.isle.children)
        if (ch.isInstancedMesh && ch.geometry && ch.geometry.parameters && ch.geometry.parameters.radius === 0.0016 && ch.geometry.type === "ConeGeometry") s.grass = ch;
    } catch {}
    skin.saved = s;
    return s;
  }
  function tintInst(mesh, orig, hex, k) {
    if (!mesh || !mesh.instanceColor || !orig) return;
    const a = mesh.instanceColor.array, col = new T.Color(hex);
    for (let i = 0; i < a.length; i += 3) {
      a[i] = orig[i] * (1 - k) + col.r * k;
      a[i + 1] = orig[i + 1] * (1 - k) + col.g * k;
      a[i + 2] = orig[i + 2] * (1 - k) + col.b * k;
    }
    mesh.instanceColor.needsUpdate = true;
  }
  function restoreInst(mesh, orig) {
    if (!mesh || !mesh.instanceColor || !orig) return;
    mesh.instanceColor.array.set(orig);
    mesh.instanceColor.needsUpdate = true;
  }
  function restoreDefaults() {
    const s = saveDefaults();
    try { c.forest.visible = true; } catch {}
    try { s.grass && (s.grass.visible = true); } catch {}
    try {
      if (s.terrain) {
        const col = c.terrain.geometry.attributes.color;
        col.array.set(s.terrain);
        col.needsUpdate = true;
      }
    } catch {}
    try {
      const tr = c.trees();
      restoreInst(tr.pines, s.pines);
      restoreInst(tr.puffs, s.puffs);
    } catch {}
    try { restoreInst(c.rocks(), s.rocks); } catch {}
    try { s.bg != null && c.background.setHex(s.bg); } catch {}
  }
  function disposeSkin() {
    const o = skin.obj;
    skin.obj = null;
    if (!o) return;
    try { o.group.parent && o.group.parent.remove(o.group); } catch {}
    try { o.dispose && o.dispose(); } catch {}
  }
  async function setSkin(id, quiet) {
    if (skin.busy) return;
    const def = SKINS.find((s) => s.id === id) || SKINS[0];
    skin.busy = true;
    try {
      saveDefaults();
      disposeSkin();
      restoreDefaults();
      skin.id = "classic";
      if (def.id !== "classic") {
        quiet || say("Building " + def.name + "...", 2);
        const mod = await import("./skin-" + def.id + ".js?v=" + c.version);
        const api = {
          height: c.height,
          isLand: (x, z) => Math.hypot(x, z) < c.islandR && c.height(x, z) >= 0.004,
          isFree: c.isFree,
          treeSpots: c.treeSpots,
          landmarks: c.landmarks,
          R: 0.212,
          rng,
          quality: Math.max(1, Math.min(3, c.quality || 1)),
        };
        const o = mod.default(T, api);
        skin.obj = o;
        skin.id = def.id;
        o.group.name = "skin-" + def.id;
        c.isle.add(o.group);
        const hide = o.hideDefault || {};
        if (hide.forest !== false) c.forest.visible = false;
        if (hide.grass && skin.saved.grass) skin.saved.grass.visible = false;
        // ground
        if (typeof o.terrain === "function" && skin.saved.terrain) {
          const g = c.terrain.geometry, col = g.attributes.color, pos = g.attributes.position;
          const src = skin.saved.terrain, a = col.array;
          for (let i = 0; i < col.count; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            let out;
            try { out = o.terrain(src[i * 3], src[i * 3 + 1], src[i * 3 + 2], x, z, y); } catch { out = null; }
            if (out && isFinite(out[0] + out[1] + out[2])) (a[i * 3] = out[0]), (a[i * 3 + 1] = out[1]), (a[i * 3 + 2] = out[2]);
          }
          col.needsUpdate = true;
        }
        // keep the trees and rocks you can pick up, dressed for the era
        const tn = TINT[def.id];
        if (tn) {
          try {
            const tr = c.trees();
            tintInst(tr.pines, skin.saved.pines, tn.pines, 0.6);
            tintInst(tr.puffs, skin.saved.puffs, tn.puffs, 0.6);
          } catch {}
          try { tintInst(c.rocks(), skin.saved.rocks, tn.rocks, 0.55); } catch {}
        }
        try {
          if (o.sky && c.wantsSky()) c.background.setHex(o.sky.horizon);
        } catch {}
        quiet || (say(o.title + ". " + (o.blurb || ""), 4), sfx("win"));
      } else quiet || (say("Classic world", 2), sfx("press"));
      st.skin = skin.id;
      c.save();
    } catch (e) {
      c.warn(e);
      disposeSkin();
      restoreDefaults();
      skin.id = "classic";
      quiet || say("That world could not load. Back to Classic.", 3);
    }
    skin.busy = false;
    worldBtn && worldBtn.setLabel(worldLabel());
  }
  function nextSkin() {
    if (skin.busy) return;
    const i = SKINS.findIndex((s) => s.id === skin.id);
    setSkin(SKINS[(i + 1) % SKINS.length].id);
  }

  // ---------------- control bar ----------------
  const bar = new T.Group();
  bar.name = "lp5-bar";
  c.scene.add(bar);
  const BW = 0.1, BH = 0.046, GAP = 0.008;
  const LOCK_ON = { bg: "#ffd400", fg: "#2b2100", border: "#7a5a00", icon: "lock", iconPos: "top" };
  const LOCK_OFF = { bg: "#ffffff", fg: "#0d3b23", border: "#2ee88a", icon: "unlock", iconPos: "top" };
  const lockBtn = c.makeButton("Lock world", BW, BH, () => {
    const on = !c.lockState().lock;
    c.setLock(on);
    syncLock();
    sfx(on ? "collect" : "press", 3);
    say(on ? "World locked. It will not move, grow, shrink or turn." : "World unlocked. You can move it and change its size again.", 3);
  }, { ...LOCK_OFF, textK: 0.3 });
  const worldBtn = c.makeButton(["World", "Classic"], BW, BH, () => nextSkin(), { bg: "#c9ffbf", fg: "#06321c", border: "#0b6b3a", textK: 0.36 });
  const kickBtn = c.makeButton("Field Goal", BW, BH, () => (fg.on ? fg.stop(true) : (sc.on && sc.stop(true), fg.start())), { bg: "#ffb86b", fg: "#3a1d00", border: "#8a4a00", textK: 0.34 });
  const catchBtn = c.makeButton("Star Catch", BW, BH, () => (sc.on ? sc.stop(true) : (fg.on && fg.stop(true), sc.start())), { bg: "#bff1ff", fg: "#08324a", border: "#1b6f99", textK: 0.34 });
  const grid = [lockBtn, worldBtn, kickBtn, catchBtn];
  grid.forEach((b, i) => {
    b.group.position.set((i % 2 ? 1 : -1) * (BW / 2 + GAP / 2), i < 2 ? BH / 2 + GAP / 2 : -BH / 2 - GAP / 2, 0);
    bar.add(b.group);
    c.addButton(b);
  });
  let lockShown = null;
  function syncLock() {
    const on = !!c.lockState().lock;
    if (on !== lockShown) {
      lockShown = on;
      lockBtn.setLabel(on ? "LOCKED" : "Lock world", on ? LOCK_ON : LOCK_OFF);
    }
  }
  const barT = V();
  let barReady = false;
  function placeBar(dt) {
    frame();
    const ks = c.ks;
    // beside the table on the side away from the command deck, just outside the MOVE ball
    // and raised above it, so the buttons never cover the island or the ball
    const side = st.deckSide === "right" ? -1 : 1;
    barT.copy(boardP).addScaledVector(fwd, -(0.3 * ks + 0.02)).addScaledVector(right, side * (0.33 * ks + 0.13));
    barT.y = Math.max(boardP.y + 0.085 * ks + 0.09, head.y - 0.5);
    if (!barReady || bar.position.distanceToSquared(barT) > 0.25) bar.position.copy(barT), (barReady = true);
    else bar.position.lerp(barT, Math.min(1, dt * 4));
    bar.lookAt(head);
    const fl = c.lockState().flash || 0;
    if (fl > 0) c.lockState().flash = Math.max(0, fl - dt * 2);
    lockBtn.group.scale.setScalar(1 + 0.18 * Math.sin(Math.min(1, fl) * Math.PI));
  }

  // ---------------- tour beacon ----------------
  const beacon = new T.Group();
  {
    const m = new T.MeshBasicMaterial({ color: 0xffd400 });
    const cone = new T.Mesh(new T.ConeGeometry(0.008, 0.02, 16), m);
    cone.rotation.x = Math.PI;
    beacon.add(cone);
    const ring = new T.Mesh(new T.TorusGeometry(0.011, 0.0018, 8, 32), new T.MeshBasicMaterial({ color: 0xffffff }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.016;
    beacon.add(ring);
    beacon.userData.ring = ring;
  }
  beacon.visible = false;
  c.scene.add(beacon);
  let beaconT = 0;
  function updateBeacon(dt) {
    const h = c.hint;
    let show = !!(h && h.group && h.group.visible && h.anchor && h.anchor.isVector3 && c.state === "play");
    if (show) {
      // two-hand size steps have no single spot to point at
      try {
        const s = c.tourStep && c.tourStep();
        if (s && (s.grow || s.id === "grow" || s.id === "shrink")) show = false;
      } catch {}
    }
    beacon.visible = show;
    if (!show) return;
    beaconT += dt;
    c.isle.localToWorld(tmpB.copy(h.anchor));
    beacon.position.copy(tmpB);
    const bs = Math.max(1, Math.min(2.2, c.ks * 1.2));
    beacon.scale.setScalar(bs);
    beacon.position.y += (0.03 + 0.006 * Math.sin(beaconT * 5)) * bs;
    beacon.rotation.y += dt * 2;
    const r = beacon.userData.ring;
    r.scale.setScalar(1 + 0.25 * Math.sin(beaconT * 5));
  }

  // ---------------- shared bits for the games ----------------
  const fx = [];
  const fxMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(new T.TorusGeometry(0.02, 0.0025, 6, 24), fxMat.clone());
    m.visible = false;
    c.scene.add(m);
    fx.push({ m, t: 0 });
  }
  function pop(p, col) {
    const f = fx.find((q) => !q.m.visible) || fx[0];
    f.m.position.copy(p);
    f.m.material.color.setHex(col);
    f.m.material.opacity = 1;
    f.m.scale.setScalar(0.4);
    f.m.lookAt(head);
    f.m.visible = true;
    f.t = 0;
  }
  function updateFx(dt) {
    for (const f of fx) {
      if (!f.m.visible) continue;
      f.t += dt;
      f.m.scale.setScalar(0.4 + f.t * 4);
      f.m.material.opacity = Math.max(0, 1 - f.t * 2.2);
      if (f.t > 0.45) f.m.visible = false;
    }
  }
  const tips = [V(), V()], tipPrev = [V(), V()], tipVel = [V(), V()], tipOk = [false, false], tipAge = [0, 0], tipLost = [0, 0];
  function readTips(dt) {
    for (let h = 0; h < 2; h++) {
      const p = c.joint(h, "index-finger-tip", tips[h]);
      if (!p) {
        // ride out a few dropped tracking frames before forgetting the motion
        tipLost[h] += dt;
        tipAge[h] += dt;
        if (tipLost[h] > 0.12) (tipOk[h] = false), tipVel[h].set(0, 0, 0);
        continue;
      }
      tipLost[h] = 0;
      if (!tipOk[h]) {
        tipVel[h].set(0, 0, 0);
        tipPrev[h].copy(tips[h]);
        tipAge[h] = 0;
        tipOk[h] = true;
        continue;
      }
      tipAge[h] += dt;
      if (tips[h].distanceToSquared(tipPrev[h]) > 1e-12) {
        // hand poses can arrive slower than frames: measure over the real time between changes
        tmpC.copy(tips[h]).sub(tipPrev[h]).divideScalar(Math.max(tipAge[h], 0.004));
        tipVel[h].lerp(tmpC, 0.6);
        tipPrev[h].copy(tips[h]);
        tipAge[h] = 0;
      } else if (tipAge[h] > 0.1) tipVel[h].set(0, 0, 0);
    }
  }

  // ---------------- Field Goal: flick your finger to kick ----------------
  const fg = { on: false, kicks: 0, made: 0, dist: 0.3, gap: 0.13, wind: 0, state: "idle", t: 0, pos: V(), vel: V(), tee: V(), goal: V(), f: V(), r: V(), prevAlong: -1, scored: false };
  const fgGroup = new T.Group();
  fgGroup.visible = false;
  c.scene.add(fgGroup);
  const ball = new T.Group();
  {
    const body = new T.Mesh(new T.SphereGeometry(0.009, 18, 12), new T.MeshLambertMaterial({ color: 0x7a3f1d }));
    body.scale.set(1, 1, 1.65);
    ball.add(body);
    const lace = new T.Mesh(new T.BoxGeometry(0.0016, 0.0012, 0.008), new T.MeshBasicMaterial({ color: 0xffffff }));
    lace.position.y = 0.0089;
    ball.add(lace);
    for (const z of [-0.011, 0.011]) {
      const band = new T.Mesh(new T.TorusGeometry(0.0062, 0.0008, 4, 16), new T.MeshBasicMaterial({ color: 0xf2efe6 }));
      band.position.z = z;
      ball.add(band);
    }
  }
  const tee = new T.Mesh(new T.CylinderGeometry(0.004, 0.009, 0.008, 12), new T.MeshLambertMaterial({ color: 0xff7a1a }));
  const posts = new T.Group();
  {
    const y = new T.MeshLambertMaterial({ color: 0xffd21a, emissive: 0x3a2a00 });
    const base = new T.Mesh(new T.CylinderGeometry(0.0025, 0.0025, 0.06, 8), y);
    base.position.y = 0.03;
    posts.add(base);
    const bar2 = new T.Mesh(new T.CylinderGeometry(0.0022, 0.0022, 1, 8), y);
    bar2.rotation.z = Math.PI / 2;
    bar2.position.y = 0.06;
    posts.add(bar2);
    posts.userData.bar = bar2;
    const ups = [];
    for (const s of [-1, 1]) {
      const u = new T.Mesh(new T.CylinderGeometry(0.0022, 0.0022, 0.16, 8), y);
      u.position.set(s * 0.5, 0.06 + 0.08, 0);
      posts.add(u);
      ups.push(u);
    }
    posts.userData.ups = ups;
    const flag = new T.Mesh(new T.ConeGeometry(0.006, 0.02, 4), new T.MeshBasicMaterial({ color: 0xff3b3b }));
    flag.rotation.z = -Math.PI / 2;
    flag.position.set(0, 0.235, 0);
    posts.add(flag);
    posts.userData.flag = flag;
  }
  const arrow = new T.Mesh(new T.RingGeometry(0.014, 0.018, 32), new T.MeshBasicMaterial({ color: 0x2ee88a, transparent: true, opacity: 0.8, side: 2, depthWrite: false }));
  fgGroup.add(ball, tee, posts, arrow);
  function fgLayout() {
    posts.userData.bar.scale.y = fg.gap;
    posts.userData.ups[0].position.x = -fg.gap / 2;
    posts.userData.ups[1].position.x = fg.gap / 2;
    fg.goal.copy(fg.tee).addScaledVector(fg.f, fg.dist);
    // stand the posts on the land under them, never sunk into a hill, but close to tee height
    fg.goal.y = Math.max(fg.tee.y - 0.012, Math.min(groundY(fg.goal) + 0.004, fg.tee.y + 0.03));
    posts.position.copy(fg.goal);
    posts.lookAt(tmpA.copy(fg.goal).sub(fg.f));
    posts.userData.flag.rotation.z = fg.wind >= 0 ? -Math.PI / 2 : Math.PI / 2;
    posts.userData.flag.visible = Math.abs(fg.wind) > 0.01;
  }
  function fgReady() {
    fg.state = "ready";
    fg.t = 0;
    ball.position.copy(fg.tee).add(tmpA.set(0, 0.012, 0));
    ball.quaternion.identity();
    ball.lookAt(tmpA.copy(ball.position).add(fg.f));
    ball.rotateX(-0.35);
    arrow.visible = true;
  }
  fg.start = () => {
    if (c.busy()) { say("Close the game or menu that is open first, then try Field Goal.", 3); return; }
    frame();
    // tee just in front of you, on your side of the island
    const D = Math.hypot(boardP.x - head.x, boardP.z - head.z);
    const reach = Math.max(0.2, Math.min(0.3, D - c.c2 * c.ks - 0.05));
    fg.tee.copy(head).addScaledVector(fwd, reach).addScaledVector(right, -0.05);
    fg.tee.y = head.y;
    // aim the kick along the lowest ground so hills and the volcano are not in the way
    let bestA = 0, bestC = 1e9;
    for (let i = 0; i < 7; i++) {
      const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.3;
      const ca = Math.cos(a), sa = Math.sin(a);
      tmpB.copy(fwd).multiplyScalar(ca).addScaledVector(right, sa);
      let top = -1e9;
      for (let d = 0.1; d <= 0.76; d += 0.06) top = Math.max(top, groundY(tmpC.copy(fg.tee).addScaledVector(tmpB, d)));
      const cost = top + Math.abs(a) * 0.03;
      if (cost < bestC) (bestC = cost), (bestA = a);
    }
    fg.f.copy(fwd).multiplyScalar(Math.cos(bestA)).addScaledVector(right, Math.sin(bestA)).normalize();
    fg.r.set(-fg.f.z, 0, fg.f.x);
    fg.tee.y = Math.min(Math.max(boardP.y + 0.04, head.y - 0.42, groundY(fg.tee) + 0.03), Math.max(boardP.y + 0.04, head.y - 0.2));
    tee.position.copy(fg.tee).add(tmpA.set(0, 0.004, 0));
    fg.on = true;
    fg.kicks = 0;
    fg.made = 0;
    fg.dist = 0.3;
    fg.gap = 0.13;
    fg.wind = 0;
    fgLayout();
    fgReady();
    fgGroup.visible = true;
    kickBtn.setLabel("Stop kicking");
    say("Field Goal! Flick your finger at the football. 5 kicks.", 4);
    sfx("press");
  };
  fg.stop = (manual) => {
    fg.on = false;
    fgGroup.visible = false;
    kickBtn.setLabel("Field Goal");
    if (manual) say("Field Goal: " + fg.made + " of " + fg.kicks, 2.5);
  };
  function fgEnd(text, good) {
    fg.state = "done";
    fg.t = 0;
    fg.kicks++;
    if (good) {
      fg.made++;
      sfx("collect", Math.min(7, 2 + fg.made));
      pop(tmpB.copy(fg.goal).add(tmpA.set(0, 0.1, 0)), 0xffd21a);
      fg.dist = Math.min(0.75, fg.dist + 0.07);
      fg.gap = Math.max(0.075, fg.gap - 0.01);
      fg.wind = fg.made >= 2 ? (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.08 * fg.made) : 0;
    } else sfx("thud");
    const left = 5 - fg.kicks;
    say(text + (left > 0 ? "   " + fg.made + " of " + fg.kicks + (fg.wind ? (fg.wind > 0 ? "   Wind: right" : "   Wind: left") : "") : ""), 2);
  }
  function fgUpdate(dt) {
    readTips(dt);
    arrow.position.copy(ball.position);
    arrow.lookAt(head);
    arrow.material.opacity = fg.state === "ready" ? 0.45 + 0.35 * Math.sin(performance.now() / 200) : 0;
    if (fg.state === "ready") {
      for (let h = 0; h < 2; h++) {
        if (!tipOk[h]) continue;
        const d = tips[h].distanceTo(ball.position);
        const v = tipVel[h];
        const along = v.dot(fg.f);
        if (d < 0.045 && along > 0.3 && v.length() > 0.45) {
          const s = Math.min(2.2, Math.max(0.45, along * 1.35));
          const lat = v.dot(fg.r) * 0.8;
          const vy = 0.55 * s + Math.max(0, v.y) * 0.4;
          fg.vel.copy(fg.f).multiplyScalar(s).addScaledVector(fg.r, lat);
          fg.vel.y = vy;
          fg.pos.copy(ball.position);
          fg.prevAlong = tmpA.copy(fg.pos).sub(fg.goal).dot(fg.f);
          fg.scored = false;
          fg.state = "fly";
          fg.t = 0;
          arrow.visible = false;
          sfx("hop");
          break;
        }
      }
    } else if (fg.state === "fly") {
      fg.t += dt;
      fg.vel.y -= 1.6 * dt;
      fg.vel.addScaledVector(fg.r, fg.wind * dt);
      fg.pos.addScaledVector(fg.vel, dt);
      ball.position.copy(fg.pos);
      ball.rotateX(dt * 14);
      const rel = tmpA.copy(fg.pos).sub(fg.goal);
      const along = rel.dot(fg.f);
      if (!fg.scored && fg.prevAlong < 0 && along >= 0) {
        fg.scored = true;
        const lat = rel.dot(fg.r), hgt = rel.y;
        if (Math.abs(lat) < fg.gap / 2 && hgt > 0.06) { fgEnd("It's good!", true); return; }
        if (Math.abs(lat) < fg.gap / 2) { fgEnd("Under the bar. Flick up a little.", false); return; }
        fgEnd(lat > 0 ? "Wide right." : "Wide left.", false);
        return;
      }
      fg.prevAlong = along;
      if (fg.pos.y < fg.tee.y - 0.05 || fg.t > 3) fgEnd(along < 0 ? "Short! Flick harder." : "No good.", false);
    } else if (fg.state === "done") {
      fg.t += dt;
      if (fg.state === "done" && fg.t > 1.1) {
        if (fg.kicks >= 5) {
          const best = Math.max(st.fgBest || 0, fg.made);
          const isNew = fg.made > (st.fgBest || 0);
          st.fgBest = best;
          c.save();
          say("Field Goal: " + fg.made + " of 5" + (isNew ? "   NEW BEST!" : "   (best " + best + ")"), 4);
          isNew && fg.made > 0 && sfx("win");
          fg.stop(false);
          return;
        }
        fgLayout();
        fgReady();
      }
    }
  }

  // ---------------- Star Catch: hold your palm up ----------------
  const sc = { on: false, t: 0, score: 0, spawnT: 0, n: 0, center: V(), floor: 0, top: 0 };
  const stars = [];
  const starGeo = new T.OctahedronGeometry(0.009, 0);
  for (let i = 0; i < 10; i++) {
    const m = new T.Mesh(starGeo, new T.MeshBasicMaterial({ color: 0xffe14d }));
    m.visible = false;
    c.scene.add(m);
    stars.push({ m, v: 0.1, gold: false, ph: 0 });
  }
  const palm = [V(), V()], palmOk = [false, false];
  const jw = V(), ji = V(), jp = V(), jm = V(), nrm = V();
  function readPalms() {
    for (let h = 0; h < 2; h++) {
      palmOk[h] = false;
      if (!c.joint(h, "wrist", jw) || !c.joint(h, "index-finger-metacarpal", ji) || !c.joint(h, "pinky-finger-metacarpal", jp) || !c.joint(h, "middle-finger-metacarpal", jm)) continue;
      tmpA.copy(ji).sub(jw);
      tmpB.copy(jp).sub(jw);
      nrm.crossVectors(tmpA, tmpB).normalize();
      const hd = c.handedness(h);
      if (hd === "left") nrm.negate();
      const up = hd ? nrm.y : Math.abs(nrm.y);
      if (up > 0.6) {
        palm[h].copy(jw).add(jm).multiplyScalar(0.5);
        palm[h].y += 0.012;
        palmOk[h] = true;
      }
    }
  }
  sc.start = () => {
    if (c.busy()) { say("Close the game or menu that is open first, then try Star Catch.", 3); return; }
    frame();
    sc.center.copy(head).addScaledVector(fwd, 0.33);
    sc.floor = Math.max(boardP.y, head.y - 0.6);
    sc.top = head.y + 0.12;
    sc.on = true;
    sc.t = 0;
    sc.score = 0;
    sc.spawnT = 0.5;
    sc.n = 0;
    stars.forEach((s) => (s.m.visible = false));
    catchBtn.setLabel("Stop catching");
    say("Star Catch! Hold a hand flat, palm up, and catch the falling stars.", 4);
    sfx("press");
  };
  sc.stop = (manual) => {
    sc.on = false;
    stars.forEach((s) => (s.m.visible = false));
    catchBtn.setLabel("Star Catch");
    if (manual) say("Star Catch: " + sc.score, 2.5);
  };
  function scUpdate(dt) {
    sc.t += dt;
    readPalms();
    sc.spawnT -= dt;
    if (sc.t < 40 && sc.spawnT <= 0) {
      sc.spawnT = Math.max(0.7, 1.5 - sc.t * 0.02);
      const s = stars.find((q) => !q.m.visible);
      if (s) {
        sc.n++;
        s.gold = sc.n % 6 === 0;
        s.m.material.color.setHex(s.gold ? 0xff9d00 : 0xffe14d);
        s.m.scale.setScalar(s.gold ? 1.5 : 1);
        const a = Math.random() * Math.PI * 2, r = Math.random() * 0.16;
        s.m.position.set(sc.center.x + Math.cos(a) * r, sc.top, sc.center.z + Math.sin(a) * r * 0.7);
        s.v = 0.09 + Math.random() * 0.05 + sc.t * 0.0015;
        s.ph = Math.random() * 6;
        s.m.visible = true;
      }
    }
    for (const s of stars) {
      if (!s.m.visible) continue;
      s.ph += dt;
      s.m.position.y -= s.v * dt;
      s.m.position.x += Math.sin(s.ph * 1.7) * 0.012 * dt;
      s.m.rotation.y += dt * 3;
      for (let h = 0; h < 2; h++) {
        if (palmOk[h] && palm[h].distanceTo(s.m.position) < 0.06) {
          s.m.visible = false;
          sc.score += s.gold ? 3 : 1;
          pop(s.m.position, s.gold ? 0xff9d00 : 0xffe14d);
          sfx("collect", Math.min(7, 1 + (sc.score % 7)));
          break;
        }
      }
      if (s.m.visible && s.m.position.y < sc.floor) s.m.visible = false;
    }
    if (sc.t >= 40 && !stars.some((s) => s.m.visible)) {
      const isNew = sc.score > (st.catchBest || 0);
      st.catchBest = Math.max(st.catchBest || 0, sc.score);
      c.save();
      say("Star Catch: " + sc.score + " stars" + (isNew ? "   NEW BEST!" : "   (best " + st.catchBest + ")"), 4);
      isNew && sc.score > 0 && sfx("win");
      sc.stop(false);
    }
  }

  // ---------------- keyboard (desktop preview) ----------------
  try {
    addEventListener("keydown", (e) => {
      if (e.target && /input|textarea/i.test(e.target.tagName || "")) return;
      if (e.key === "l" || e.key === "L") lockBtn.click();
      else if (e.key === "k" || e.key === "K") worldBtn.click();
    });
  } catch {}

  // ---------------- start ----------------
  let qs;
  try { qs = new URLSearchParams(location.search); } catch { qs = new URLSearchParams(""); }
  const want = qs.get("skin") || st.skin || "classic";
  if (want !== "classic") setSkin(want === "dino" ? "prehistoric" : want === "west" ? "oldwest" : want, true);
  let shownNews = !!st.v5seen, newsT = 0;
  let last = performance.now();

  globalThis.__lp5 = {
    version: "5.0",
    setSkin,
    skin: () => skin.id,
    fieldGoal: fg,
    starCatch: sc,
    tick(dt) {
      const now = performance.now();
      if (!(dt > 0) || dt > 0.25) dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const play = c.state === "play";
      const ui = play && uiOk();
      bar.visible = ui;
      if (ui) {
        syncLock();
        placeBar(dt);
        if (!shownNews && c.presenting) {
          // wait for a quiet moment so the first lesson is never talked over
          newsT = c.busy() || fg.on || sc.on ? 0 : newsT + dt;
          if (newsT > 8) {
            shownNews = true;
            st.v5seen = true;
            c.save();
            say("New! Pick a world, LOCK your world, and play two hand games. Poke the buttons beside your world.", 6);
          }
        }
      } else {
        barReady = false;
        if (play) frame();
        fg.on && fg.stop(false);
        sc.on && sc.stop(false);
      }
      updateBeacon(dt);
      updateFx(dt);
      if (fg.on) fgUpdate(dt);
      if (sc.on) scUpdate(dt);
      const o = skin.obj;
      if (o && o.update && c.isle.visible) {
        try { o.update(dt, now / 1000); } catch (e) { c.warn(e); }
      }
    },
  };
}
