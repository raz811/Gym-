/* anims2.js - mobility / posture / pelvic-control animations */
(function () {
  'use strict';
  var D = Rig.DIM, def = Rig.define, RAD = Math.PI / 180;
  var OR = '#ff7a00', DM = '#a24f00', HI = '#ffb15c';
  function rotp(p, c, deg) { var r = deg * RAD, x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * Math.cos(r) - y * Math.sin(r), c[1] + x * Math.sin(r) + y * Math.cos(r)]; }
  function pl(pts, w, c) { return { k: 'poly', pts: pts, c: c || OR, w: w || .06 }; }
  function dot(p, r, fill, lc) { return { k: 'circle', x: p[0], y: p[1], r: r, c: fill || OR, fill: fill || OR, lc: lc || fill || OR }; }
  function cap(s, x, y, size) { return { k: 'text', x: x, y: y, s: s, size: size || .075 }; }
  function arrowUp(x, y0, y1) { return { k: 'poly', pts: [[x, y0], [x, y1], [x - .035, y1 - .045], [x, y1], [x + .035, y1 - .045]], c: '#fff', w: .015 }; }

  /* ================= TOP-VIEW 90/90 ================= */
  function body(sy, sx, lean) {
    // pelvis, spine, shoulders and head seen from above (facing up the screen)
    var sc = [sx || 0, sy];
    return [pl([[-.15, 0], [.15, 0]], .085), pl([[0, 0], sc], .08),
      pl([rotp([-.24, sy], sc, lean || 0), rotp([.24, sy], sc, lean || 0)], .08), dot([sc[0], sy + .02], .1)];
  }
  function legs(front, liftBack) {
    var Lg, Rg;
    if (front === 'L') { Lg = [[-.1, 0], [-.16, .5], [-.66, .5]]; Rg = [[.1, 0], [.6, 0], [.6, -.5]]; }
    else { Rg = [[.1, 0], [.16, .5], [.66, .5]]; Lg = [[-.1, 0], [-.6, 0], [-.6, -.5]]; }
    return { Lg: Lg, Rg: Rg };
  }
  function nn(front, o) {
    o = o || {}; var g = legs(front), out = [];
    out.push(pl(g.Lg, .06, DM)); out.push(pl(g.Rg, .06, DM));
    [g.Lg, g.Rg].forEach(function (L) { out.push(dot(L[2], .05, OR)); out.push(dot(L[1], .035, DM)); });
    out = out.concat(body(o.sy == null ? .14 : o.sy, o.sx, o.lean));
    return out;
  }
  var CAM9 = [-1, -.72, 2, 1.7];
  def('hip_switch', { view: 'props', nofloor: 1, cam: CAM9, dur: 1200, hold: 250, thumb: 0, base: {},
    poses: [{ p: nn('L', { lean: -8 }).concat([cap('TOP VIEW', 0, -.62, .07)]) }, { p: nn('R', { lean: 8 }).concat([cap('TOP VIEW', 0, -.62, .07)]) }] });
  def('hip_9090_stretch', { view: 'props', nofloor: 1, cam: CAM9, dur: 1500, hold: 700, thumb: 1, base: {},
    poses: [{ p: nn('L', { sy: .14 }).concat([cap('TOP VIEW', 0, -.62, .07)]) }, { p: nn('L', { sy: .46, sx: -.07, lean: -6 }).concat([cap('TOP VIEW', 0, -.62, .07)]) }] });
  (function () {
    function lo(h) {
      var g = legs('L'), out = [pl(g.Lg, .06, DM), pl(g.Rg, .06, DM), dot(g.Lg[2], .05, OR), dot(g.Rg[1], .035, DM)];
      out.push(dot(g.Rg[2], .05 + .035 * h, h > .5 ? HI : OR, '#fff'));
      out = out.concat(body(.14, 0, 0));
      out.push(arrowUp(.82, -.55, -.55 + .35 * h + .001)); out.push(cap('TOP VIEW', 0, -.62, .07));
      return { p: out };
    }
    def('hip_liftoff', { view: 'props', nofloor: 1, cam: CAM9, dur: 900, hold: 700, thumb: 1, base: {}, poses: [lo(0), lo(1)] });
  })();

  /* ================= FROG STRETCH (top view) ================= */
  (function () {
    function fr(py) {
      var Sh = [0, .72], out = [], kx = .5, ky = .0;
      out.push(pl([[-kx, ky], [-kx, ky - .42]], .06, DM)); out.push(pl([[kx, ky], [kx, ky - .42]], .06, DM));
      out.push(dot([-kx, ky - .42], .05, OR)); out.push(dot([kx, ky - .42], .05, OR));
      out.push(pl([[-.12, py], [-kx, ky]], .07)); out.push(pl([[.12, py], [kx, ky]], .07));
      out.push(pl([[-.14, py], [.14, py]], .085)); out.push(pl([[0, py], Sh], .08));
      out.push(pl([[-.26, .72], [.26, .72]], .08));
      out.push(pl([[-.26, .72], [-.3, .98]], .05)); out.push(pl([[.26, .72], [.3, .98]], .05));
      out.push(dot([0, .78], .1)); out.push(cap('TOP VIEW', 0, -.68, .07));
      out.push(pl([[.9, py + .2], [.9, py - .12], [.865, py - .07], [.9, py - .12], [.935, py - .07]], .014, '#fff'));
      return { p: out };
    }
    def('frog_stretch', { view: 'props', nofloor: 1, cam: [-1.05, -.8, 2.1, 1.95], dur: 1700, hold: 700, thumb: 1, base: {}, poses: [fr(.16), fr(-.14)] });
  })();

  /* ================= QUADRUPED HIP CARs ================= */
  (function () {
    var HIP = [0, .47];
    function car(th, k, ths) { return { l: [th, k], ths: ths || 1, f: th - k + 100 }; }
    def('quad_car', { cam: [-1.0, -.12, 2.2, 1.3], dur: 800, hold: 100, mode: 'loop',
      base: { hip: HIP, t: 90, head: [0, -.03], ikA: [.58, 0], ikL2: [-.46, .03], f2: 90, hold: [{ k: 'pad', at: 'knee', dy: 0, r: 0.001 }] },
      poses: [car(72, 105), car(2, 90, .4), car(-95, 78), car(-35, 98, .85)] });
  })();

  /* ================= HALF-KNEELING HIP FLEXOR ================= */
  (function () {
    function hk(hip, t, arms) {
      return { hip: hip, t: t, ikL: [0, 0], f: 90, l2: [-62, 70], f2: -90, a: arms, a2: arms };
    }
    // rear leg built with IK-free FK; compute knee on floor: thigh back-down, shin along floor
    function hkp(hip, t, arms) {
      // rear thigh angle chosen so that the knee lands on the floor
      var dx = -.44, th = Math.atan2(dx, 1) / RAD; // placeholder, refined below
      var kneeY = .03, h = hip[1] - kneeY, c = Math.min(.449, h), a = Math.acos(c / .45) / RAD; // from vertical
      var thR = -a; var thAbs = thR; var kk = thAbs + 90; // shin horizontal backward => theta_s = -90 -> k = thAbs + 90
      return { hip: hip, t: t, ikL: [0, 0], f: 90, l2: [thAbs, kk], f2: -90, a: arms, a2: arms };
    }
    def('hip_flexor_stretch', { cam: [-1.2, -.15, 2.2, 2.2], dur: 1500, hold: 900,
      base: { p: [{ k: 'rect', x: -1.0, y: -.03, w: .8, h: .03, c: '#3a3a3a' }, cap('TUCK PELVIS, SHIFT FORWARD', 0, -.1, .07)] },
      poses: [hkp([-.42, .53], 2, [10, 40]), hkp([-.2, .5], -5, [150, 20])] });
  })();

  /* ================= COUCH STRETCH ================= */
  (function () {
    function cs(hip, t) {
      var kneeY = .03, hh = hip[1] - kneeY, a = Math.acos(Math.min(.449, hh) / .45) / RAD, thR = -a;
      return { hip: hip, t: t, ikL: [.36, 0], f: 90, l2: [thR, thR + 180], f2: 180, a: [20, 70], a2: [20, 70] };
    }
    def('couch_stretch', { cam: [-1.15, -.15, 2.2, 2.2], dur: 1600, hold: 900,
      base: { p: [{ k: 'wall', x: -.66, s: -1 }, { k: 'rect', x: -.9, y: -.03, w: .55, h: .03, c: '#3a3a3a' }] },
      poses: [cs([-.18, .36], 6), cs([-.09, .3], 0)] });
  })();

  /* ================= SEATED STRAIGHT-LEG LIFT-OFF ================= */
  (function () {
    function sl(lift) { return { l: [90 + lift, 0], f: 170 + lift }; }
    def('seated_leg_lift', { cam: [-1.0, -.15, 2.3, 1.7], dur: 800, hold: 700,
      base: { hip: [-.05, .07], t: -10, a: [-38, 4], ikL2: [.4, 0], f2: 90,
        p: [{ k: 'rect', x: -1.0, y: -.03, w: 2.2, h: .03, c: '#2e2e2e' }] },
      poses: [sl(0), sl(24)] });
  })();

  /* ================= SUPINE POSTERIOR PELVIC TILT ================= */
  (function () {
    function pt(arch, label) {
      return { arch: arch, p: [cap(label, .05, -.26, .08), { k: 'poly', pts: [[-.2, .02], [-.2, .02]], c: OR, w: .001 }] };
    }
    def('pelvic_tilt', { cam: [-1.0, -.38, 2.0, 1.15], dur: 1300, hold: 800,
      base: { hip: [0, .08], t: -90, ikL: [.5, 0], f: 90, a: [88, 0], ground: 'all' },
      poses: [pt(.13, 'LOWER BACK ARCHED'), pt(0, 'BACK FLAT ON FLOOR')] });
  })();

  /* ================= DEAD BUG ================= */
  (function () {
    function db(armBack, legOut) {
      return { hip: [0, .09], t: -90, a: [180, 0], a2: [180 + 90 * armBack, 0], l: [180 - 84 * legOut, 90 * (1 - legOut)], f: 180 + 6 * legOut, l2: [180, 90], f2: 180 };
    }
    def('dead_bug', { cam: [-1.1, -.15, 2.3, 1.65], dur: 1200, hold: 450,
      base: { p: [{ k: 'rect', x: -1.2, y: -.03, w: 2.4, h: .03, c: '#2e2e2e' }] },
      poses: [db(0, 0), db(1, 1)] });
  })();

  /* ================= GLUTE BRIDGE ================= */
  (function () {
    var SH = [-.52, .07];
    function gb(t) { return { sh: SH, t: t, ikL: [.45, 0], f: 90, a: [88, 0] }; }
    def('glute_bridge', { cam: [-1.1, -.15, 2.2, 1.45], dur: 1200, hold: 600,
      base: { p: [{ k: 'rect', x: -1.2, y: -.03, w: 2.4, h: .03, c: '#2e2e2e' }] },
      poses: [gb(-93), gb(-128)] });
  })();

  /* ================= BIRD DOG ================= */
  (function () {
    function bd(e) {
      // e: 0 = all fours, 1 = far arm + near leg extended
      return { hip: [0, .47], t: 90, head: [0, -.03], ikA: [.58, 0], a2: [90 * e, 0], l: [-90 * e, 90 * (1 - e)], f: -90 * e + 90, ikL2: [-.46, .03], f2: 90 };
    }
    def('bird_dog', { cam: [-1.15, -.12, 2.4, 1.35], dur: 1200, hold: 600,
      base: { p: [{ k: 'rect', x: -1.2, y: -.03, w: 2.4, h: .03, c: '#2e2e2e' }] },
      poses: [bd(0), bd(1)] });
  })();

  /* ================= OPEN BOOK (top view) ================= */
  (function () {
    function ob(ang) {
      var S = [0, .56], hand = rotp([.52, .56], S, ang), mid = rotp([.26, .56], S, ang * .5);
      var out = [
        pl([[0, 0], [.4, 0], [.4, -.44]], .06, DM), dot([.4, -.44], .05, DM),   // stacked bent knees
        pl([[0, 0], S], .085),                                                   // spine
        pl([S, [.52, .56]], .05, DM), dot([.52, .56], .045, DM),                 // bottom arm stays on floor
        pl([S, hand], .05), dot(hand, .05, HI),                                  // top arm sweeps open
        dot([0, .74], .1)
      ];
      // arc guide
      var arc = []; for (var a = 0; a <= 180; a += 20) arc.push(rotp([.52, .56], S, a));
      out.unshift({ k: 'poly', pts: arc, c: '#3a3a3a', w: .012 });
      out.push(cap('TOP VIEW', 0, -.62, .07));
      return { p: out };
    }
    def('open_book', { view: 'props', nofloor: 1, cam: [-1, -.72, 2, 1.8], dur: 1700, hold: 700, thumb: 1, base: {}, poses: [ob(0), ob(165)] });
  })();

  /* ================= DOORWAY PEC STRETCH (front view) ================= */
  (function () {
    function dw(r) {
      return { a: [90, 90], a2: [90, 90], p: [
        { k: 'rect', x: -.5, y: -.03, w: .08, h: 2.2, c: '#262626' }, { k: 'rect', x: .42, y: -.03, w: .08, h: 2.2, c: '#262626' },
        { k: 'circle', x: 0, y: 1.2, r: .035 + .05 * r, c: HI, fill: 'none', lc: HI, sw: .02, z: 1 }, { k: 'circle', x: 0, y: 1.2, r: .02, c: HI, fill: HI, lc: HI, z: 1 },
        cap('LEAN FORWARD THROUGH THE DOOR', 0, -.12, .075)] };
    }
    def('doorway_pec', { view: 'front', cam: [-1.15, -.2, 2.3, 2.35], dur: 1200, hold: 600, thumb: 1,
      base: { ground: 'feet', l: [3, 0] }, poses: [dw(0), dw(1)] });
  })();

  /* ================= WALL SLIDES (front view) ================= */
  (function () {
    function ws(a, b) { return { a: [a, b], a2: [a, b] }; }
    def('wall_slide', { view: 'front', cam: [-1.1, -.15, 2.2, 2.3], dur: 1400, hold: 500, thumb: 1,
      base: { ground: 'feet', l: [3, 0], p: [{ k: 'rect', x: -1.6, y: -.03, w: 3.2, h: 3, c: '#0d0d0d', lc: '#0d0d0d' }, { k: 'line', x1: -1.6, y1: 1.35, x2: 1.6, y2: 1.35, w: .006, c: '#1b1b1b' }] },
      poses: [ws(48, 118), ws(150, 18)] });
  })();
})();
