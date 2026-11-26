/* rig.js - tiny stick-figure animation engine (no dependencies).
   World units are metres-ish: y is UP, the ground is y=0, figure faces +x (side view).
   Angles are degrees. Limb angles are measured from "straight down", positive = toward +x (forward / outward).
   Torso angle t is measured from "straight up", positive = leaning toward +x.
*/
(function (root) {
  'use strict';
  var R = Math.PI / 180;
  var DIM = { torso: .56, neck: .075, head: .105, ua: .27, fa: .26, th: .45, sh: .44, foot: .19, shw: .17, hipw: .09 };
  var DEF = {
    t: 0, h: 0, head: [0, 0], arch: 0, face: 1,
    hip: null, sh: null,
    a: [0, 0], a2: null, ikA: null, ikA2: null, eb: -1,
    l: [0, 0], l2: null, ikL: null, ikL2: null, kb: 1,
    f: 90, f2: null,
    ground: 'feet', floor: 0, lift: 0, anchor: 'toe', ax: 0,
    ths: 1, shs: 1, shws: 1, hold: [], p: []
  };
  var COL = { on: '#ff7a00', dim: '#8c4300', prop: '#262626', propLine: '#5a5a5a', floor: '#2b2b2b', plate: '#3a3a3a', plateLine: '#b5b5b5', hi: '#ffb15c' };
  var A = {};            // registry of animations
  var FLOOR_Y = -0.03;   // where the floor line is drawn

  function f3(n) { return Math.round(n * 1000) / 1000; }
  function P2(p) { return f3(p[0]) + ' ' + f3(-p[1]); }
  function dir(a, sg) { return [sg * Math.sin(a * R), -Math.cos(a * R)]; }   // from-down angle -> unit vector
  function pt(p, v, l) { return [p[0] + v[0] * l, p[1] + v[1] * l]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }

  /* two-bone IK. side=+1 -> joint on the counter-clockwise side of S->T */
  function ik2(S, T, l1, l2, side) {
    var dx = T[0] - S[0], dy = T[1] - S[1], d = Math.sqrt(dx * dx + dy * dy);
    var mx = l1 + l2 - 1e-4, mn = Math.abs(l1 - l2) + 1e-4;
    var dd = Math.min(Math.max(d, mn), mx);
    var base = Math.atan2(dy, dx);
    var c = (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd);
    var ang = Math.acos(Math.max(-1, Math.min(1, c)));
    var ja = base + side * ang;
    return [[S[0] + l1 * Math.cos(ja), S[1] + l1 * Math.sin(ja)], [S[0] + dd * Math.cos(base), S[1] + dd * Math.sin(base)]];
  }

  /* ---------- pose solver ---------- */
  function solve(P, view) {
    var front = view === 'front';
    var tr = P.t * R, u = [Math.sin(tr), Math.cos(tr)], fr = [Math.cos(tr), -Math.sin(tr)];
    var shO = [u[0] * DIM.torso, u[1] * DIM.torso];
    var hw = DIM.hipw, sw = DIM.shw * P.shws;
    var hipRel = front ? [[hw, 0], [-hw, 0]] : [[0, 0], [0, 0]];
    var shRel = front ? [[shO[0] + fr[0] * sw, shO[1] + fr[1] * sw], [shO[0] - fr[0] * sw, shO[1] - fr[1] * sw]] : [shO, shO];
    function sg(i) { return front ? (i ? -1 : 1) : 1; }

    // which limbs use IK?
    var armIK = [P.ikA, P.ikA2 || (P.a2 ? null : P.ikA)];
    var legIK = [P.ikL, P.ikL2 || (P.l2 ? null : P.ikL)];
    var armA = [P.a, P.a2 || P.a], legA = [P.l, P.l2 || P.l], ft = [P.f, P.f2 == null ? P.f : P.f2];

    // FK (relative to hip origin)
    var arms = [], legs = [], i;
    for (i = 0; i < 2; i++) {
      var S = shRel[i], th = armA[i][0], b = armA[i][1];
      var E = pt(S, dir(th, sg(i)), DIM.ua), W = pt(E, dir(th + b, sg(i)), DIM.fa);
      arms.push({ S: S, E: E, W: W });
      var H = hipRel[i], lt = legA[i][0], k = legA[i][1];
      var K = pt(H, dir(lt, sg(i)), DIM.th * P.ths), An = pt(K, dir(lt - k, sg(i)), DIM.sh * P.shs);
      legs.push({ H: H, K: K, A: An });
    }
    function addFoot(L, i) {
      var v = front ? [sg(i) * 0.08, 0] : dir(ft[i], 1);
      var l = front ? 1 : DIM.foot;
      L.T = pt(L.A, v, l);
      L.Hl = pt(L.A, v, front ? -0.0 : -0.045);
    }
    legs.forEach(addFoot);

    // placement
    var off;
    if (P.hip) off = P.hip;
    else if (P.sh) off = [P.sh[0] - shRel[0][0] - (front ? -shRel[0][0] : 0), P.sh[1] - shO[1]], off = [P.sh[0] - shO[0], P.sh[1] - shO[1]];
    else {
      var pts = [];
      var gm = P.ground;
      [0, 1].forEach(function (j) {
        if (legIK[j]) return;
        if (gm === 'toe') pts.push(legs[j].T);
        else if (gm === 'ankle') pts.push(legs[j].A);
        else { pts.push(legs[j].T); pts.push(legs[j].A); }
        if (gm === 'all') { pts.push(legs[j].K); pts.push(arms[j].E); pts.push(arms[j].W); }
      });
      if (gm === 'all') { pts.push([0, 0]); pts.push(shO); }
      var minY = Infinity; pts.forEach(function (q) { if (q[1] < minY) minY = q[1]; });
      if (!isFinite(minY)) minY = 0;
      var anc = { toe: legs[0].T, ankle: legs[0].A, hip: [0, 0], shoulder: shO, wrist: arms[0].W, knee: legs[0].K, head: pt(shO, u, 0.18) }[P.anchor] || legs[0].T;
      off = [P.ax - anc[0], P.floor - minY + P.lift + (gm === 'all' ? 0.04 : 0)];
    }
    function T(p) { return [p[0] + off[0], p[1] + off[1]]; }
    var out = { front: front, hip: T([0, 0]), sh: T(shO), u: u, fr: fr, off: off, arms: [], legs: [], P: P };
    out.hipJ = [T(hipRel[0]), T(hipRel[1])];
    out.shJ = [T(shRel[0]), T(shRel[1])];
    for (i = 0; i < 2; i++) {
      var a = arms[i], l = legs[i];
      var Sa = out.shJ[i], Ha = out.hipJ[i];
      if (armIK[i]) {
        var r = ik2(Sa, armIK[i], DIM.ua, DIM.fa, P.eb);
        out.arms.push({ S: Sa, E: r[0], W: r[1] });
      } else out.arms.push({ S: Sa, E: T(a.E), W: T(a.W) });
      if (legIK[i]) {
        var r2 = ik2(Ha, legIK[i], DIM.th * P.ths, DIM.sh * P.shs, P.kb);
        var An2 = r2[1], v = front ? [sg(i) * 0.08, 0] : dir(ft[i], 1);
        out.legs.push({ H: Ha, K: r2[0], A: An2, T: pt(An2, v, front ? 1 : DIM.foot), Hl: pt(An2, v, front ? 0 : -0.045) });
      } else out.legs.push({ H: Ha, K: T(l.K), A: T(l.A), T: T(l.T), Hl: T(l.Hl) });
    }
    var hc = pt(out.sh, [Math.sin((P.t + P.h) * R), Math.cos((P.t + P.h) * R)], DIM.neck + DIM.head);
    out.head = [hc[0] + P.head[0], hc[1] + P.head[1]];
    return out;
  }

  /* ---------- drawing ---------- */
  function seg(a, b, w, c) { return '<line x1="' + f3(a[0]) + '" y1="' + f3(-a[1]) + '" x2="' + f3(b[0]) + '" y2="' + f3(-b[1]) + '" stroke="' + c + '" stroke-width="' + w + '"/>'; }
  function poly(pts, w, c) { return '<polyline points="' + pts.map(P2).join(' ') + '" stroke="' + c + '" stroke-width="' + w + '" fill="none"/>'; }
  function circ(p, r, fill, stroke, sw) { return '<circle cx="' + f3(p[0]) + '" cy="' + f3(-p[1]) + '" r="' + r + '" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || .015) + '"' : '') + '/>'; }

  function named(S, name) {
    var m = {
      wrist: S.arms[0].W, wrist2: S.arms[1].W, elbow: S.arms[0].E, elbow2: S.arms[1].E,
      ankle: S.legs[0].A, ankle2: S.legs[1].A, toe: S.legs[0].T, toe2: S.legs[1].T, knee: S.legs[0].K, knee2: S.legs[1].K,
      hip: S.hip, sh: S.sh, head: S.head,
      wrists: [(S.arms[0].W[0] + S.arms[1].W[0]) / 2, (S.arms[0].W[1] + S.arms[1].W[1]) / 2]
    };
    return m[name] || S.hip;
  }

  function drawProp(o, S, front) {
    var c = o.c || COL.prop, lc = o.lc || COL.propLine;
    switch (o.k) {
      case 'rect': return '<rect x="' + f3(o.x) + '" y="' + f3(-(o.y + o.h)) + '" width="' + f3(o.w) + '" height="' + f3(o.h) + '" rx="' + (o.r || 0.012) + '" fill="' + c + '" stroke="' + lc + '" stroke-width="' + (o.sw || .012) + '"/>';
      case 'line': return seg([o.x1, o.y1], [o.x2, o.y2], o.w || .02, o.c || lc) .replace('/>', ' stroke-linecap="' + (o.cap || 'round') + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>');
      case 'circle': return circ([o.x, o.y], o.r, o.fill || c, o.lc || lc, o.sw || .014);
      case 'poly': {
        var d = 'M' + o.pts.map(P2).join(' L');
        if (o.close) d += ' Z';
        return '<path d="' + d + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.c || COL.on) + '" stroke-width="' + (o.w || .02) + '" stroke-linejoin="round" stroke-linecap="round"/>';
      }
      case 'tie': {
        var to = named(S, o.to || 'wrist');
        return '<line x1="' + f3(o.x) + '" y1="' + f3(-o.y) + '" x2="' + f3(to[0] + (o.dx || 0)) + '" y2="' + f3(-(to[1] + (o.dy || 0))) + '" stroke="' + (o.c || '#bdbdbd') + '" stroke-width="' + (o.w || .014) + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + ' stroke-linecap="round"/>';
      }
      case 'wall': {
        var s = o.s || -1, x0 = o.x, x1 = o.x + s * 0.5;
        return '<rect x="' + f3(Math.min(x0, x1)) + '" y="-2.6" width="0.5" height="2.65" fill="#141414"/>' + seg([o.x, -0.03], [o.x, 2.6], .018, '#666');
      }
      case 'text': return '<text x="' + f3(o.x) + '" y="' + f3(-o.y) + '" font-size="' + (o.size || .09) + '" fill="' + (o.c || '#8a8a8a') + '" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif" font-weight="700" letter-spacing=".01" stroke="none">' + (o.s || '') + '</text>';
      case 'pad': // padded cushion drawn between two points
        return seg([o.x1, o.y1], [o.x2, o.y2], o.w || .09, o.c || '#3a3a3a');
      case 'plateline': return seg([o.x1, o.y1], [o.x2, o.y2], o.w || .05, o.c || '#4a4a4a');
    }
    return '';
  }

  function drawHold(h, S, front) {
    var p = named(S, h.at || 'wrist'); p = [p[0] + (h.dx || 0), p[1] + (h.dy || 0)];
    switch (h.k) {
      case 'barbell':
        if (front) {
          var w0 = S.arms[0].W, w1 = S.arms[1].W, x0 = Math.min(w0[0], w1[0]) - .35, x1 = Math.max(w0[0], w1[0]) + .35;
          return seg([x0, p[1]], [x1, p[1]], .025, '#c9c9c9') + seg([x0 + .06, p[1] - .13], [x0 + .06, p[1] + .13], .05, '#555') + seg([x1 - .06, p[1] - .13], [x1 - .06, p[1] + .13], .05, '#555');
        }
        return circ(p, h.r || .13, COL.plate, COL.plateLine, .016) + circ(p, .03, '#d0d0d0');
      case 'dumbbell':
        if (front) return '<rect x="' + f3(p[0] - .075) + '" y="' + f3(-p[1] - .03) + '" width=".15" height=".06" rx=".02" fill="#9a9a9a" stroke="#ddd" stroke-width=".008"/>';
        return circ(p, h.r || .062, COL.plate, COL.plateLine, .014);
      case 'handle': return circ(p, .028, '#d0d0d0');
      case 'ball': return circ(p, h.r || .09, '#2f2f2f', COL.hi, .016);
      case 'pad': return circ(p, h.r || .05, '#3c3c3c', '#8a8a8a', .012);
      case 'plate': return circ(p, h.r || .1, COL.plate, COL.plateLine, .016) + circ(p, .02, '#d0d0d0');
      case 'hang': { var q = [p[0], p[1] - (h.len || .25)]; return seg(p, q, .012, '#cfcfcf') + circ(q, h.r || .09, COL.plate, COL.plateLine, .016) + circ(q, .018, '#d0d0d0'); }
    }
    return '';
  }

  function render(P, anim) {
    var view = anim.view || 'side', S = solve(P, view), front = S.front, o = [];
    var cOn = COL.on, cOff = front ? COL.on : COL.dim;
    // floor
    var cam = anim.cam || [-1.1, -.15, 2.2, 2.25];
    if (!anim.nofloor) o.push(seg([cam[0] - 1, FLOOR_Y], [cam[0] + cam[2] + 1, FLOOR_Y], .014, COL.floor));
    var props = P.p || [];
    props.forEach(function (q) { if (!q.z) o.push(drawProp(q, S, front)); });
    if (anim.view === 'props') {
      props.forEach(function (q) { if (q.z) o.push(drawProp(q, S, front)); });
      return o.join('');
    }
    var W = .052;
    function leg(L, c) { return poly([L.H, L.K, L.A], W, c) + poly([L.Hl, L.T], .046, c); }
    function arm(Ar, c) { return poly([Ar.S, Ar.E, Ar.W], .046, c); }
    if (!front) { o.push(leg(S.legs[1], cOff)); o.push(arm(S.arms[1], cOff)); }
    // torso
    var ctl = [(S.hip[0] + S.sh[0]) / 2 + S.fr[0] * P.arch, (S.hip[1] + S.sh[1]) / 2 + S.fr[1] * P.arch];
    if (Math.abs(P.arch) > 1e-3) o.push('<path d="M' + P2(S.hip) + ' Q' + P2(ctl) + ' ' + P2(S.sh) + '" stroke="' + cOn + '" stroke-width=".08" fill="none"/>');
    else o.push(seg(S.hip, S.sh, .08, cOn));
    if (front) {
      o.push(seg(S.shJ[0], S.shJ[1], .06, cOn));
      o.push(seg(S.hipJ[0], S.hipJ[1], .07, cOn));
      o.push(leg(S.legs[1], cOn)); o.push(leg(S.legs[0], cOn));
      o.push(arm(S.arms[1], cOn)); o.push(arm(S.arms[0], cOn));
    } else { o.push(leg(S.legs[0], cOn)); if (!anim.armsTop) o.push(arm(S.arms[0], cOn)); }
    o.push(seg(S.sh, S.head, .05, cOn));
    o.push(circ(S.head, DIM.head, cOn));
    if (!front && anim.armsTop) { o.push(arm(S.arms[1], cOff)); o.push(arm(S.arms[0], cOn)); }
    if (!front && anim.nose !== false) {
      var ex = [S.head[0] + S.fr[0] * .055 * P.face + S.u[0] * .02, S.head[1] + S.fr[1] * .055 * P.face + S.u[1] * .02];
      o.push(circ(ex, .016, '#000'));
    }
    (P.hold || []).forEach(function (h) { o.push(drawHold(h, S, front)); });
    props.forEach(function (q) { if (q.z) o.push(drawProp(q, S, front)); });
    return o.join('');
  }

  function wrap(inner, anim, cls) {
    var cam = anim.cam || [-1.1, -.15, 2.2, 2.25];
    return '<svg xmlns="http://www.w3.org/2000/svg" class="' + (cls || 'rig') + '" viewBox="' + f3(cam[0]) + ' ' + f3(-(cam[1] + cam[3])) + ' ' + f3(cam[2]) + ' ' + f3(cam[3]) + '" stroke-linecap="round" stroke-linejoin="round" preserveAspectRatio="xMidYMid meet">' + inner + '</svg>';
  }

  /* ---------- timeline ---------- */
  function merge(base, pose) {
    var o = {}, k;
    for (k in DEF) o[k] = DEF[k];
    for (k in base) o[k] = base[k];
    for (k in pose) o[k] = pose[k];
    return o;
  }
  function lerp(a, b, t) {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return t < .5 ? a : b;
      var r = []; for (var i = 0; i < a.length; i++) r.push(lerp(a[i], b[i], t)); return r;
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      var o = {}; for (var k in a) o[k] = (k in b) ? lerp(a[k], b[k], t) : a[k]; return o;
    }
    if (a == null || b == null) return t < .5 ? a : b;
    return a;
  }
  function compile(anim) {
    var keys = anim.poses.map(function (p) { return merge(anim.base || {}, p); });
    var n = keys.length, seq = [], i;
    if (anim.mode === 'loop') { for (i = 0; i < n; i++) seq.push(i); }
    else { for (i = 0; i < n; i++) seq.push(i); for (i = n - 2; i >= 1; i--) seq.push(i); }
    var segs = [], total = 0;
    for (i = 0; i < seq.length; i++) {
      var from = seq[i], to = seq[(i + 1) % seq.length];
      var tp = anim.poses[to];
      var d = tp.d || anim.dur || 1000, hold = tp.rest != null ? tp.rest : (anim.hold == null ? 300 : anim.hold);
      segs.push({ from: from, to: to, d: d, hold: hold, t0: total });
      total += d + hold;
    }
    return { anim: anim, keys: keys, segs: segs, total: total };
  }
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function poseAt(c, ms) {
    ms = ((ms % c.total) + c.total) % c.total;
    for (var i = 0; i < c.segs.length; i++) {
      var s = c.segs[i];
      if (ms < s.t0 + s.d + s.hold) {
        var local = ms - s.t0;
        if (local >= s.d) return c.keys[s.to];
        return lerp(c.keys[s.from], c.keys[s.to], ease(local / s.d));
      }
    }
    return c.keys[0];
  }

  var cache = {};
  function get(key) {
    if (!A[key]) return null;
    if (!cache[key]) cache[key] = compile(A[key]);
    return cache[key];
  }
  function svgAt(key, ms, cls) { var c = get(key); if (!c) return ''; return wrap(render(poseAt(c, ms), c.anim), c.anim, cls); }
  function figBounds(c) {
    if (c.anim.view === 'props') return null;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    function add(p, r) { r = r || 0; if (p[0] - r < x0) x0 = p[0] - r; if (p[0] + r > x1) x1 = p[0] + r; if (p[1] - r < y0) y0 = p[1] - r; if (p[1] + r > y1) y1 = p[1] + r; }
    c.keys.forEach(function (P) {
      var S = solve(P, c.anim.view || 'side');
      add(S.hip, .05); add(S.sh, .05); add(S.head, .12);
      S.arms.forEach(function (a) { add(a.E, .03); add(a.W, .06); });
      S.legs.forEach(function (l) { add(l.K, .03); add(l.A, .03); add(l.T, .03); });
      (P.hold || []).forEach(function (h) { if (h.k === 'barbell' || h.k === 'ball') add(named(S, h.at || 'wrist'), .13); });
    });
    return [x0, y0, x1, y1];
  }
  function thumb(key, cls) {
    var c = get(key); if (!c) return '';
    var idx = c.anim.thumb != null ? c.anim.thumb : Math.min(1, c.keys.length - 1), a = c.anim;
    var b = figBounds(c);
    if (b) {
      var w = b[2] - b[0], h = b[3] - b[1], s = Math.max(w, h) + .3, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
      a = Object.assign({}, c.anim, { cam: [cx - s / 2, cy - s / 2, s, s] });
    }
    return wrap(render(c.keys[idx], a), a, cls || 'rig');
  }
  function poseSvg(key, idx) { var c = get(key); return wrap(render(c.keys[idx], c.anim), c.anim); }

  function player(el, key, opts) {
    var c = get(key), raf = 0, start = performance.now(), paused = false, pausedAt = 0, speed = (opts && opts.speed) || 1, last = -1;
    if (!c) { el.innerHTML = ''; return { destroy: function () { }, toggle: function () { }, setSpeed: function () { } }; }
    function frame(now) {
      if (!el.isConnected) return;
      if (!paused) {
        var ms = (now - start) * speed;
        var fr = Math.floor(ms / 16);
        if (fr !== last) { last = fr; el.innerHTML = wrap(render(poseAt(c, ms), c.anim), c.anim); }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return {
      toggle: function () { paused = !paused; if (paused) pausedAt = performance.now(); else start += performance.now() - pausedAt; return paused; },
      setSpeed: function (s) { var now = performance.now(), ms = (now - start) * speed; speed = s; start = now - ms / speed; },
      destroy: function () { cancelAnimationFrame(raf); }
    };
  }

  root.Rig = {
    DIM: DIM, COL: COL, define: function (k, a) { A[k] = a; delete cache[k]; }, anims: A, get: get,
    svgAt: svgAt, thumb: thumb, poseSvg: poseSvg, player: player, solve: solve, render: render, wrap: wrap, ik2: ik2, poseAt: poseAt, compile: compile
  };
  if (typeof module !== 'undefined') module.exports = root.Rig;
})(typeof window !== 'undefined' ? window : globalThis);
