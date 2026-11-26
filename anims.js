/* anims.js - every exercise animation. Coordinates: y up, floor = 0, figure faces +x. */
(function () {
  'use strict';
  var D = Rig.DIM, def = Rig.define, RAD = Math.PI / 180;
  function S_(hip, t) { return [hip[0] + Math.sin(t * RAD) * D.torso, hip[1] + Math.cos(t * RAD) * D.torso]; }
  function rot(toe, phi) { var r = phi * RAD; return { A: [toe[0] - D.foot * Math.cos(r), toe[1] + D.foot * Math.sin(r)], f: 90 - phi }; }
  function rotp(p, c, deg) { var r = deg * RAD, x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * Math.cos(r) - y * Math.sin(r), c[1] + x * Math.sin(r) + y * Math.cos(r)]; }
  var SQ = [-1.1, -.15, 2.2, 2.25];

  /* ---------- LOWER LEG ---------- */
  def('calf_raise', {
    cam: [-.9, -.15, 2.1, 2.3], dur: 1000, hold: 350,
    base: { ground: 'toe', floor: .14, anchor: 'toe', ax: .05, a: [12, 150], hold: [{ k: 'barbell', at: 'sh', dx: -.02, dy: .05, r: .1 }],
      p: [{ k: 'rect', x: -.18, y: -.03, w: .8, h: .17 }] },
    poses: [{ f: 104 }, { f: 36 }]
  });

  (function () {
    var T = [.64, .04];
    function sc(phi) { var r = rot(T, phi); return { ikL: [r.A[0], r.A[1]], f: r.f, hold: [{ k: 'pad', at: 'knee', dy: .075, r: .065 }] }; }
    var base = { hip: [0, .5], t: -6, a: [14, 22], cam: 0,
      p: [{ k: 'rect', x: -.34, y: .39, w: .5, h: .06 }, { k: 'line', x1: -.05, y1: .39, x2: -.05, y2: 0, w: .05, c: '#333' },
        { k: 'pad', x1: -.1, y1: .55, x2: -.19, y2: 1.2, w: .07 }, { k: 'rect', x: .5, y: -.03, w: .4, h: .07 },
        { k: 'line', x1: .58, y1: 1.12, x2: .5, y2: .6, w: .03, c: '#444' }] };
    def('seated_calf', { cam: [-.9, -.12, 2.2, 1.7], dur: 1000, hold: 350, base: base, poses: [sc(0), sc(42)] });
  })();

  def('wall_tibialis', {
    cam: [-1, -.15, 2, 2.3], dur: 900, hold: 350,
    base: { ground: 'ankle', anchor: 'ankle', ax: .2, t: -11, l: [11, 0], a: [-6, 10],
      p: [{ k: 'wall', x: -.2, s: -1 }] },
    poses: [{ f: 90 }, { f: 128 }]
  });

  (function () {
    function lt(f) { return { f: f, hold: [{ k: 'hang', at: 'toe', len: .2, r: .085 }] }; }
    def('loaded_tibialis', {
      cam: [-1.1, -.15, 2.4, 1.6], dur: 1000, hold: 350,
      base: { hip: [-.55, .44], t: -4, ikL: [.36, .03], a: [-20, 8],
        p: [{ k: 'rect', x: -.95, y: .36, w: .8, h: .06 }, { k: 'line', x1: -.85, y1: .36, x2: -.85, y2: 0, w: .05, c: '#333' }, { k: 'line', x1: -.25, y1: .36, x2: -.25, y2: 0, w: .05, c: '#333' }] },
      poses: [lt(140), lt(205)]
    });
  })();

  /* top-down foot closeups ------------------------------------ */
  function footShape(c, ang, s) {
    // a foot seen from above, toes pointing +y, ankle at c
    var pts = [[-.05, -.05], [.06, -.05], [.075, .15], [.07, .3], [.04, .42], [-.02, .46], [-.07, .44], [-.09, .3], [-.075, .1]];
    return pts.map(function (q) { return rotp([c[0] + q[0] * (s || 1) * 1.6, c[1] + q[1] * (s || 1) * 1.6], c, ang); });
  }
  (function () {
    function ev(a) {
      var c = [-.1, .15], f = footShape(c, -a), toe = rotp([c[0], c[1] + .75], c, -a);
      return { p: [
        { k: 'line', x1: c[0], y1: -.35, x2: c[0], y2: c[1] + .02, w: .16, c: '#3a3a3a', lc: '#3a3a3a' },
        { k: 'poly', pts: f, close: 1, c: '#ff7a00', w: .024, fill: '#2a1500' },
        { k: 'circle', x: c[0], y: c[1] + .02, r: .08, c: '#3a3a3a', fill: '#3a3a3a', lc: '#ff7a00' },
        { k: 'line', x1: toe[0] + .0, y1: toe[1] - .08, x2: .95, y2: .55, w: .02, c: '#ffb15c' },
        { k: 'circle', x: .95, y: .55, r: .05, c: '#555', fill: '#555', lc: '#aaa' },
        { k: 'poly', pts: [[.2, .86], [.42, .86], [.36, .92], [.42, .86], [.36, .80]], c: '#fff', w: .014 },
        { k: 'text', x: .4, y: -.3, s: 'TOP VIEW', size: .08 }
      ] };
    }
    def('eversion', { view: 'props', nofloor: 1, cam: [-.8, -.4, 2, 1.6], dur: 1100, hold: 350, base: {}, poses: [ev(0), ev(30)] });
  })();

  (function () {
    function tr(a) {
      var L = [-.3, .0], Rr = [.3, .0], o = [];
      [[L, a, -1], [Rr, -a, 1]].forEach(function (q) {
        var c = q[0], ang = q[1], sgn = q[2];
        o.push({ k: 'poly', pts: footShape(c, ang), close: 1, c: '#ff7a00', w: .024, fill: '#2a1500' });
        o.push({ k: 'circle', x: c[0], y: c[1] + .03, r: .12, c: '#3a3a3a', fill: '#4a4a4a', lc: '#ffb15c' });
        var tip = rotp([c[0], c[1] + .12], c, ang * 1.0);
        o.push({ k: 'line', x1: c[0], y1: c[1] + .03, x2: tip[0], y2: tip[1] + .03, w: .03, c: '#ffb15c' });
      });
      o.push({ k: 'text', x: 0, y: -.22, s: 'TOP VIEW', size: .08 });
      return { p: o };
    }
    // feet turn together: in (toes toward each other) / out
    def('tibial_rotation', { view: 'props', nofloor: 1, cam: [-1, -.3, 2, 1.7], dur: 1200, hold: 300, base: {}, poses: [tr(-24), tr(24)], thumb: 1 });
  })();

  (function () {
    function sf(h, bx) {
      var s = [[0, .03], [.1, .03], [.22, h * .6], [.34, h], [.46, h * .65], [bx, .03], [bx + .14, .03], [bx + .28, .03]];
      var top = [[.04, .62], [.1, .34], [.3, .22 + h * .7], [.52, .12 + h * .4], [bx + .24, .06]];
      return { p: [
        { k: 'poly', pts: s, c: '#ff7a00', w: .045 },
        { k: 'poly', pts: top, c: '#b35400', w: .03 },
        { k: 'poly', pts: [[0, .03], [-.03, .22], [.04, .62], [.04, 1.0]], c: '#b35400', w: .03 },
        { k: 'poly', pts: [[bx - .02, -.14], [bx - .2, -.14], [bx - .15, -.1], [bx - .2, -.14], [bx - .15, -.18]], c: '#ffffff', w: .014 }
      ] };
    }
    def('short_foot', { view: 'props', cam: [-.25, -.25, 1.5, 1.45], dur: 1100, hold: 450, base: {}, poses: [sf(.06, .62), sf(.2, .5)] });
  })();

  (function () {
    function ty(big) {
      // top view of a foot: 5 toes. big toe = idx 0 (left side). overlays show the lifted toes
      var xs = [-.22, -.09, .02, .12, .21], ys = [.62, .7, .68, .64, .58], rs = [.07, .045, .04, .037, .033];
      var o = [{ k: 'poly', pts: [[-.3, .0], [.3, .0], [.34, .3], [.3, .55], [-.3, .55], [-.34, .3]], close: 1, c: '#555', w: .02, fill: '#1e1e1e' }];
      xs.forEach(function (x, i) { o.push({ k: 'circle', x: x, y: ys[i], r: rs[i], c: '#444', fill: '#3a3a3a', lc: '#666' }); });
      xs.forEach(function (x, i) {
        var lifted = i === 0 ? big : 1 - big;
        o.push({ k: 'circle', x: x, y: ys[i] + .02 * lifted, r: .001 + (rs[i] + .018) * lifted, c: '#ff7a00', fill: '#ff7a00', lc: '#ffb15c' });
        o.push({ k: 'poly', pts: [[x, .88], [x, .99 * 1], [x - .03, .95], [x, .99], [x + .03, .95]], c: lifted ? '#fff' : 'none', w: lifted * .014 + .0005 });
      });
      o.push({ k: 'text', x: 0, y: -.14, s: 'TOP VIEW', size: .06 });
      return { p: o };
    }
    def('toe_yoga', { view: 'props', nofloor: 1, cam: [-.6, -.22, 1.2, 1.32], dur: 800, hold: 700, base: {}, poses: [ty(1), ty(0)] });
  })();

  /* ---------- LEGS ---------- */
  (function () {
    var base = { ikL: [0, 0], f: 90, a: [25, 150], hold: [{ k: 'barbell', at: 'sh', dx: -.02, dy: .05, r: .12 }] };
    def('squat', { cam: [-1.05, -.15, 2.2, 2.25], dur: 1200, hold: 350, base: base,
      poses: [{ hip: [-.04, .87], t: 7 }, { hip: [-.4, .42], t: 52 }] });
  })();

  (function () {
    var base = { f: 90, a: [10, 100], eb: -1 };
    function pose(hip, t, ay, ankle, f, arms) { return { hip: hip, t: t, ikL: ankle, f: f, a: arms }; }
    def('jump_squat', { cam: [-1.1, -.15, 2.2, 2.7], dur: 380, hold: 120, mode: 'loop', base: { f: 90 },
      poses: [
        { hip: [-.02, .87], t: 4, ikL: [0, 0], f: 90, a: [20, 30], d: 700, rest: 250 },
        { hip: [-.36, .5], t: 40, ikL: [0, 0], f: 90, a: [-45, 12], d: 600, rest: 120 },
        { hip: [-.02, 1.5], t: 2, ikL: [.02, .52], f: 48, a: [165, 6], d: 260, rest: 80 },
        { hip: [-.36, .5], t: 40, ikL: [0, 0], f: 90, a: [-45, 12], d: 260, rest: 120 }
      ] });
  })();

  (function () {
    var base = { ikL: [0, 0], f: 90, a: [0, 0], hold: [{ k: 'dumbbell', at: 'wrist', r: .07 }] };
    def('rdl', { cam: [-1.1, -.15, 2.2, 2.25], dur: 1400, hold: 350, base: base,
      poses: [{ hip: [-.02, .87], t: 3 }, { hip: [-.36, .73], t: 80 }] });
  })();

  /* leg press: reclined seat, sled on rails at 45 degrees */
  (function () {
    var hip = [0, .36], t = -52, SH = S_(hip, t), c45 = Math.SQRT1_2;
    function lp(s) {
      var ank = [hip[0] + .28 + c45 * s, hip[1] + .3 + c45 * s];
      var pc = [ank[0] + c45 * .06, ank[1] + c45 * .06];
      return { ikL: ank, f: -135, p: [
        { k: 'line', x1: .12, y1: .12, x2: 1.6, y2: 1.6, w: .03, c: '#3d3d3d' },
        { k: 'plateline', x1: pc[0] + c45 * .34, y1: pc[1] - c45 * .34, x2: pc[0] - c45 * .34, y2: pc[1] + c45 * .34, w: .06, c: '#5a5a5a' },
        { k: 'pad', x1: hip[0] + .02, y1: hip[1] - .1, x2: SH[0] - .08, y2: SH[1] - .02, w: .09, c: '#3a3a3a' },
        { k: 'line', x1: hip[0] + .05, y1: hip[1] - .13, x2: hip[0] + .05, y2: 0, w: .05, c: '#333' },
        { k: 'line', x1: hip[0] - .02, y1: hip[1] - .13, x2: SH[0] - .55, y2: 0, w: .04, c: '#333' }
      ] };
    }
    def('leg_press', { cam: [-1.0, -.08, 2.1, 1.75], dur: 1400, hold: 300,
      base: { hip: hip, t: t, a: [18, 40], kb: 1 },
      poses: [lp(.08), lp(.4)] });
  })();

  (function () {
    function le(k) { return { l: [88, k], hold: [{ k: 'pad', at: 'ankle', dx: .035, dy: .0, r: .05 }] }; }
    def('leg_extension', { cam: [-1, -.1, 2.2, 1.7], dur: 1100, hold: 400,
      base: { hip: [0, .52], t: -8, a: [14, 55], f: 90,
        p: [{ k: 'rect', x: -.36, y: .43, w: .6, h: .05 }, { k: 'line', x1: -.02, y1: .43, x2: -.02, y2: 0, w: .05, c: '#333' },
          { k: 'pad', x1: -.12, y1: .55, x2: -.2, y2: 1.3, w: .07 }] },
      poses: [le(92), le(3)] });
  })();

  (function () {
    var bench = [{ k: 'rect', x: -1.25, y: .4, w: .62, h: .06 }, { k: 'line', x1: -1.15, y1: .4, x2: -1.15, y2: 0, w: .05, c: '#333' }, { k: 'line', x1: -.75, y1: .4, x2: -.75, y2: 0, w: .05, c: '#333' }];
    var base = { ikL: [0, 0], ikL2: [-.86, .5], f: 90, f2: -88, a: [0, 0], hold: [{ k: 'dumbbell', at: 'wrist', r: .065 }], p: bench };
    def('bulgarian', { cam: [-1.45, -.15, 2.6, 2.25], dur: 1300, hold: 350, base: base,
      poses: [{ hip: [-.16, .83], t: 6 }, { hip: [-.2, .5], t: 14 }] });
  })();

  (function () {
    var tt = [-.62, 0], r = rot(tt, 55);
    def('back_lunge', { cam: [-1.2, -.15, 2.4, 2.25], dur: 1200, hold: 350,
      base: { f: 90, a: [4, 14] },
      poses: [
        { hip: [0, .87], t: 2, ikL: [0, 0], ikL2: [-.02, 0], f2: 90 },
        { hip: [-.34, .54], t: 4, ikL: [0, 0], ikL2: [r.A[0], r.A[1]], f2: r.f }
      ] });
  })();

  (function () {
    var HP = [0, .3];
    function lc(k) { var th = 90, sh = th - k; return { l: [90, k], f: sh - 90, hold: [{ k: 'pad', at: 'ankle', dx: -.02, dy: .06, r: .05 }] }; }
    def('leg_curl', { cam: [-1.1, -.1, 2.4, 1.6], dur: 1000, hold: 350,
      base: { hip: HP, t: -90, face: -1, a: [-75, 6], ground: 'all',
        p: [{ k: 'pad', x1: -.8, y1: .2, x2: .35, y2: .2, w: .1 }, { k: 'line', x1: -.5, y1: .15, x2: -.5, y2: 0, w: .05, c: '#333' }, { k: 'line', x1: .25, y1: .15, x2: .25, y2: 0, w: .05, c: '#333' }] },
      poses: [lc(0), lc(-95)] });
  })();

  /* ---------- UPPER BODY ---------- */
  def('band_tricep', {
    cam: [-1.05, -.15, 2.1, 2.45], dur: 1000, hold: 300, armsTop: 1,
    base: { ground: 'feet', ax: -.1, t: -2, f: 90,
      p: [{ k: 'line', x1: .0, y1: 0, x2: .0, y2: 0, w: .001 }, { k: 'tie', x: .02, y: .0, to: 'wrists', c: '#ffb15c', w: .016 }],
      hold: [{ k: 'handle', at: 'wrists' }] },
    poses: [{ a: [168, 158] }, { a: [170, 6] }]
  });

  (function () {
    function cp(b) {
      return { a: [-3, b], hold: [{ k: 'handle', at: 'wrists' }],
        p: [{ k: 'circle', x: .05, y: 2.2, r: .06 }, { k: 'line', x1: .05, y1: 2.26, x2: .05, y2: 2.5, w: .06, c: '#333' },
          { k: 'tie', x: .05, y: 2.2, to: 'wrist', c: '#cfcfcf', w: .014 }] };
    }
    def('cable_pushdown', { cam: [-1.0, -.15, 2.1, 2.6], dur: 900, hold: 350,
      base: { ground: 'feet', ax: -.1, t: 8, f: 90, l: [2, 0] },
      poses: [cp(100), cp(3)] });
  })();

  (function () {
    var hip = [0, .5], t = -6, SH = S_(hip, t);
    function dp(h) { var tg = [SH[0] + .02, SH[1] + h]; return { ikA: tg, ikA2: tg, hold: [{ k: 'dumbbell', at: 'wrist', r: .06 }] }; }
    def('seated_press', { cam: [-1, -.1, 2, 2.15], dur: 1200, hold: 300,
      base: { hip: hip, t: t, ikL: [.44, .02], f: 90, eb: -1,
        p: [{ k: 'rect', x: -.36, y: .4, w: .56, h: .06 }, { k: 'line', x1: -.05, y1: .4, x2: -.05, y2: 0, w: .05, c: '#333' },
          { k: 'pad', x1: -.12, y1: .52, x2: -.22, y2: 1.4, w: .08 }] },
      poses: [dp(.2), dp(.5)] });
  })();

  /* lateral raises are shown from the front */
  (function () {
    function db(a, b) { return { a: [a, b], a2: [a, b], hold: [{ k: 'dumbbell', at: 'wrist' }, { k: 'dumbbell', at: 'wrist2' }] }; }
    def('db_lateral', { view: 'front', cam: [-1.2, -.15, 2.4, 2.25], dur: 1000, hold: 350,
      base: { ground: 'feet', l: [2, 0] },
      poses: [db(9, 2), db(86, -8)] });
  })();
  (function () {
    function cl(a) {
      return { a: [a, a > 40 ? -6 : 2], a2: [7, 4],
        hold: [{ k: 'handle', at: 'wrist' }],
        p: [{ k: 'circle', x: -.62, y: .12, r: .05 }, { k: 'tie', x: -.62, y: .12, to: 'wrist', c: '#cfcfcf', w: .014 }, { k: 'line', x1: -.62, y1: .06, x2: -.62, y2: -.03, w: .08, c: '#333' }] };
    }
    def('cable_lateral', { view: 'front', cam: [-1.2, -.15, 2.4, 2.25], dur: 1000, hold: 350,
      base: { ground: 'feet', l: [2, 0] },
      poses: [cl(9), cl(85)] });
  })();
  (function () {
    function cl(a) {
      return { a: [a, a > 40 ? -6 : 2], a2: [7, 4], hold: [{ k: 'handle', at: 'wrist' }],
        p: [{ k: 'rect', x: -.28, y: .42, w: .56, h: .06 }, { k: 'line', x1: 0, y1: .42, x2: 0, y2: 0, w: .06, c: '#333' },
          { k: 'circle', x: -.62, y: .12, r: .05 }, { k: 'tie', x: -.62, y: .12, to: 'wrist', c: '#cfcfcf', w: .014 }, { k: 'line', x1: -.62, y1: .06, x2: -.62, y2: -.03, w: .08, c: '#333' }] };
    }
    def('seated_cable_lateral', { view: 'front', cam: [-1.2, -.15, 2.4, 2.25], dur: 1000, hold: 350,
      base: { hip: [0, .53], l: [14, 14], ths: .2, a2: [7, 4] },
      poses: [cl(9), cl(85)] });
  })();

  /* ---------- CORE ---------- */
  (function () {
    function su(t, arm) { return { t: t, a: [arm, 4] }; }
    def('sit_up', { cam: [-1.1, -.15, 2.4, 1.9], dur: 1200, hold: 300,
      base: { hip: [-.05, .09], ikL: [.5, .0], f: 90, ground: 'all',
        p: [{ k: 'rect', x: -1.2, y: -.03, w: 1.9, h: .03, c: '#3a3a3a' }] },
      poses: [su(-88, 178), su(30, 80)] });
  })();

  (function () {
    var sl = Math.tan(20 * RAD);
    function by(x) { return .15 + sl * (x + .95); }
    function bs(t, arm) { return { t: t, a: [arm, 4] }; }
    def('bench_sit_up', { cam: [-1.2, -.15, 2.5, 2.1], dur: 1300, hold: 300,
      base: { hip: [-.08, by(-.08) + .05], ikL: [.38, by(.38) + .24], f: 90, face: 1,
        p: [{ k: 'plateline', x1: -.95, y1: .15, x2: .6, y2: by(.6), w: .08, c: '#3a3a3a' },
          { k: 'line', x1: -.8, y1: .15, x2: -.8, y2: 0, w: .05, c: '#333' }, { k: 'line', x1: .5, y1: by(.5), x2: .5, y2: 0, w: .05, c: '#333' },
          { k: 'circle', x: .48, y: by(.48) + .16, r: .05, z: 1 }, { k: 'circle', x: .55, y: by(.55) + .08, r: .05, z: 1 }] },
      poses: [bs(-108, 178), bs(28, 85)] });
  })();

  (function () {
    function h(l, t) { return { l: [l, 0], t: t, f: 90 + l, hip: [0, 1.04 + .0 * l], ikA: [.02, 2.12], ikA2: [.02, 2.12] }; }
    def('hanging_leg_raise', { cam: [-1.1, -.12, 2.2, 2.5], dur: 1200, hold: 300,
      base: { eb: -1,
        p: [{ k: 'circle', x: .02, y: 2.14, r: .03, fill: '#d0d0d0' }, { k: 'line', x1: .02, y1: 2.14, x2: .55, y2: 2.14, w: .02, c: '#555' }, { k: 'line', x1: .55, y1: 2.15, x2: .55, y2: 0, w: .05, c: '#333' }] },
      poses: [h(3, -2), { l: [88, 0], t: -16, f: 178, hip: [.02, 1.06], ikA: [.02, 2.12], ikA2: [.02, 2.12] }] });
  })();

  (function () {
    // top-down view: shoulders rotate, ball swings side to side
    function rt(phi) {
      var S0 = [0, .08], o = [];
      function R(q) { return rotp([S0[0] + q[0], S0[1] + q[1]], S0, phi); }
      var sl = R([-.24, 0]), sr = R([.24, 0]), B = R([0, .4]), hd = R([0, .02]);
      o.push({ k: 'line', x1: -.1, y1: -.2, x2: -.1, y2: .75, w: .06, c: '#8c4300', lc: '#8c4300' });
      o.push({ k: 'line', x1: .1, y1: -.2, x2: .1, y2: .75, w: .06, c: '#8c4300', lc: '#8c4300' });
      o.push({ k: 'line', x1: -.16, y1: -.2, x2: .16, y2: -.2, w: .08, c: '#ff7a00', lc: '#ff7a00' });
      o.push({ k: 'line', x1: 0, y1: -.2, x2: S0[0], y2: S0[1], w: .08, c: '#ff7a00', lc: '#ff7a00' });
      o.push({ k: 'line', x1: sl[0], y1: sl[1], x2: sr[0], y2: sr[1], w: .08, c: '#ff7a00', lc: '#ff7a00' });
      o.push({ k: 'line', x1: sl[0], y1: sl[1], x2: B[0], y2: B[1], w: .05, c: '#ff7a00', lc: '#ff7a00' });
      o.push({ k: 'line', x1: sr[0], y1: sr[1], x2: B[0], y2: B[1], w: .05, c: '#ff7a00', lc: '#ff7a00' });
      o.push({ k: 'circle', x: hd[0], y: hd[1], r: .1, c: '#ff7a00', fill: '#ff7a00', lc: '#ff7a00' });
      o.push({ k: 'circle', x: B[0], y: B[1], r: .1, c: '#2f2f2f', fill: '#2f2f2f', lc: '#ffb15c', sw: .018 });
      o.push({ k: 'text', x: 0, y: -.42, s: 'TOP VIEW', size: .08 });
      return { p: o };
    }
    def('russian_twist', { view: 'props', nofloor: 1, mode: 'loop', cam: [-.9, -.55, 1.8, 1.5], dur: 700, hold: 200, thumb: 0,
      base: {}, poses: [rt(-52), rt(0), rt(52), rt(0)] });
  })();

  (function () {
    var G = .03, shd = [-.52, .3];
    function sb(t, ankY) { return { sh: shd, t: t, ikL: [.9, G], ikL2: [.9, G], f: 90, a: [0, 90], a2: [178, 0], ground: 'all' }; }
    def('side_bridge', { cam: [-1.05, -.12, 2.35, 1.2], dur: 1200, hold: 450, nose: false,
      base: { p: [{ k: 'rect', x: -1.3, y: -.03, w: 2.7, h: .03, c: '#3a3a3a' }] },
      poses: [sb(-61), sb(-78.5)] });
  })();

  /* ---------- LOWER-LEG MOBILITY ---------- */
  (function () {
    var W = .34;
    function kw(hip) { return { hip: hip, ikL: [0, 0], ikL2: [-.62, 0], f: 90, f2: 90, a: [8, 40], t: 2 }; }
    def('knee_to_wall', { cam: [-1.2, -.15, 2.2, 2.25], dur: 1400, hold: 450,
      base: { p: [{ k: 'wall', x: W + .06, s: 1 }, { k: 'line', x1: -.1, y1: .02, x2: .5, y2: .02, w: .001, c: '#000' }] },
      poses: [kw([-.2, .8]), kw([.0, .62])] });
  })();

  (function () {
    var step = [{ k: 'rect', x: -.2, y: -.03, w: .7, h: .23 }];
    function ps(hy, hx, fx, fy) { return { hip: [hx, hy], ikL: [0, .2], ikL2: [fx, fy], f: 90, f2: 90, t: 2, a: [20, 30], p: step }; }
    def('patrick_step', { cam: [-1.1, -.15, 2.2, 2.4], dur: 1500, hold: 450,
      base: {},
      poses: [ps(1.08, -.02, -.1, .21), ps(.9, -.08, -.1, .0)] });
  })();

  (function () {
    var post = { k: 'rect', x: .56, y: -.03, w: .06, h: 1.7, c: '#2c2c2c' };
    function as(hip, t) { var sh = S_(hip, t); return { hip: hip, t: t, ikL: [0, 0], ikL2: [-.82, .08], f: 90, f2: 40, ikA: [.5, 1.05], ikA2: [.5, 1.05], eb: -1, p: [post] }; }
    def('atg_split', { cam: [-1.3, -.15, 2.4, 2.25], dur: 1500, hold: 450,
      base: {},
      poses: [as([-.22, .86], 4), as([-.06, .46], 12)] });
  })();
})();
