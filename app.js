/* app.js - My Workouts (offline PWA). No dependencies. */
(function () {
  'use strict';
  var DAYS = [['mon', 'Monday', 'MON'], ['tue', 'Tuesday', 'TUE'], ['wed', 'Wednesday', 'WED'], ['thu', 'Thursday', 'THU'], ['fri', 'Friday', 'FRI'], ['sat', 'Saturday', 'SAT'], ['sun', 'Sunday', 'SUN']];
  var view = document.getElementById('view'), tabsIn = document.querySelector('#tabs .in');
  var restEl = document.getElementById('rest'), sheetRoot = document.getElementById('sheetroot'), sheetEl = sheetRoot.querySelector('.sheet'), toastEl = document.getElementById('toast');
  var S = null, EXMAP = {}, player = null;

  /* ---------- icons ---------- */
  function ic(p, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '>' + p + '</svg>'; }
  var I = {
    workouts: ic('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
    library: ic('<circle cx="12" cy="4.6" r="2"/><path d="M12 8v6M12 14l-3.2 6.4M12 14l3.2 6.4M7.5 10.2L12 8l4.5 2.2"/>'),
    history: ic('<path d="M5 20V11M12 20V4M19 20v-6"/>'),
    settings: ic('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'),
    back: ic('<path d="M15 5l-7 7 7 7"/>'),
    plus: ic('<path d="M12 5v14M5 12h14"/>'),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    grip: ic('<path d="M5 8h14M5 12h14M5 16h14"/>')
  };
  var PLACEHOLDER = '<svg viewBox="0 0 24 24" fill="none" stroke="#ff7a00" stroke-width="1.6" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>';

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dkey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayDay() { return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()]; }
  function pdate(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmtDate(k) { return pdate(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function fmtShort(k) { return pdate(k).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function num(x) { var v = parseFloat(String(x).replace(',', '.')); return isNaN(v) ? '' : String(Math.round(v * 100) / 100); }
  function unit() { return S.settings.unit; }
  function dayInfo(id) { return DAYS.filter(function (d) { return d[0] === id; })[0]; }
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1800); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }

  /* ---------- storage ---------- */
  var DBN = 'gymapp-db', STORE = 'kv', KEY = 'state';
  function dbOpen() { return new Promise(function (res, rej) { if (!window.indexedDB) return rej(); var r = indexedDB.open(DBN, 1); r.onupgradeneeded = function () { r.result.createObjectStore(STORE); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  function dbGet() {
    return dbOpen().then(function (db) { return new Promise(function (res, rej) { var q = db.transaction(STORE).objectStore(STORE).get(KEY); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); })
      .catch(function () { try { return JSON.parse(localStorage.getItem('gymapp-state') || 'null'); } catch (e) { return null; } });
  }
  function dbSet(v) {
    return dbOpen().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, KEY); t.oncomplete = res; t.onerror = function () { rej(t.error); }; }); })
      .catch(function () { try { localStorage.setItem('gymapp-state', JSON.stringify(v)); } catch (e) { } });
  }
  var saveT = null;
  function save(now) { clearTimeout(saveT); if (now) return dbSet(S); saveT = setTimeout(function () { dbSet(S); }, 250); }
  window.addEventListener('pagehide', function () { save(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(true); });

  function seedDays() {
    var days = {};
    DAYS.forEach(function (d) {
      var p = window.DEFAULT_PLAN[d[0]], items = p.items.slice();
      if (p.lower) items = items.concat(window.LOWER_LEG_BLOCK);
      if (p.mob) items = items.concat(window.MOBILITY_BLOCK);
      days[d[0]] = { sub: p.sub, items: items.map(function (r) { return { id: uid(), ex: r[0], sets: r[1], target: r[2] }; }) };
    });
    return days;
  }
  function fresh() { return { v: 2, days: seedDays(), logs: {}, custom: [], notes: {}, settings: { unit: 'kg', rest: 90, autoRest: true, sound: true } }; }
  function rebuild() { EXMAP = {}; window.EX.concat(S.custom).forEach(function (e) { EXMAP[e.id] = e; }); }
  function allEx() { return window.EX.concat(S.custom); }
  function normalise() {
    var f = fresh();
    S.days = S.days || f.days; S.logs = S.logs || {}; S.custom = S.custom || []; S.notes = S.notes || {};
    S.settings = Object.assign({}, f.settings, S.settings || {});
    DAYS.forEach(function (d) { if (!S.days[d[0]]) S.days[d[0]] = { sub: '', items: [] }; });
    if (!S.v || S.v < 2) {
      ['tue', 'thu', 'sat', 'sun'].forEach(function (id) {
        var D = S.days[id], have = {};
        D.items.forEach(function (i) { have[i.ex] = 1; });
        window.MOBILITY_BLOCK.forEach(function (r) { if (!have[r[0]]) D.items.push({ id: uid(), ex: r[0], sets: r[1], target: r[2] }); });
        if (id === 'sun' && !D.sub) D.sub = window.DEFAULT_PLAN.sun.sub;
      });
      S.v = 2;
    }
    var t = dkey();
    Object.keys(S.logs).forEach(function (id) { S.logs[id] = S.logs[id].filter(function (e) { return hasData(e) || e.d === t; }); });
    rebuild();
  }

  /* ---------- logs ---------- */
  function hasData(e) { return e.sets.some(function (s) { return s.ok || s.w !== '' || s.r !== ''; }); }
  function hist(id) { return (S.logs[id] || []).filter(hasData); }
  function lastBefore(id, k) { var h = hist(id).filter(function (e) { return e.d < k; }); return h[h.length - 1] || null; }
  function todayEntry(id, n) {
    var k = dkey(), a = S.logs[id] || (S.logs[id] = []), e = a.filter(function (x) { return x.d === k; })[0];
    if (!e) { e = { d: k, sets: [] }; a.push(e); a.sort(function (x, y) { return x.d < y.d ? -1 : 1; }); }
    while (e.sets.length < n) e.sets.push({ w: '', r: '', ok: false });
    return e;
  }
  function used(e) { return e.sets.filter(function (s) { return s.ok || s.w !== '' || s.r !== ''; }); }
  function setStr(s, type) {
    if (type === 'time') return num(s.r) + 's';
    var w = num(s.w), r = num(s.r);
    if (type === 'bw') return (parseFloat(w) > 0 ? '+' + w + '×' : '') + r;
    return w !== '' ? w + '×' + r : r;
  }
  function entryStr(e, type) { return used(e).map(function (s) { return setStr(s, type); }).join(', '); }
  function topSet(e, ex) {
    var u = used(e), best = null, type = ex.type;
    u.forEach(function (s) {
      var v = type === 'time' ? (parseFloat(s.r) || 0) : (parseFloat(s.w) || 0) * 1000 + (parseFloat(s.r) || 0);
      if (!best || v > best.v) best = { v: v, s: s };
    });
    if (!best) return '';
    var s = best.s;
    if (type === 'time') return num(s.r) + ' s';
    if (type === 'bw' && !(parseFloat(s.w) > 0)) return num(s.r) + ' reps';
    return num(s.w) + ' ' + unit() + ' × ' + num(s.r);
  }
  function itemProgress(it) {
    var k = dkey(), e = (S.logs[it.ex] || []).filter(function (x) { return x.d === k; })[0];
    if (!e) return { ok: 0, of: it.sets };
    return { ok: e.sets.filter(function (s) { return s.ok; }).length, of: it.sets };
  }
  function dayProgress(did) {
    var items = S.days[did].items, done = 0;
    items.forEach(function (it) { var p = itemProgress(it); if (p.ok >= p.of && p.of > 0) done++; });
    return { done: done, total: items.length };
  }
  function chartMode(id) {
    var ex = EXMAP[id];
    if (ex.type === 'time') return { label: 'Longest hold (s)', unit: 's' };
    if (ex.type === 'weight') return { label: 'Top weight (' + unit() + ')', unit: unit() };
    var any = hist(id).some(function (e) { return e.sets.some(function (s) { return parseFloat(s.w) > 0; }); });
    return any ? { label: 'Top added weight (' + unit() + ')', unit: unit(), w: true } : { label: 'Best set (reps)', unit: 'reps' };
  }
  function metric(e, ex, mode) {
    var best = 0;
    used(e).forEach(function (s) {
      var v = ex.type === 'time' ? (parseFloat(s.r) || 0) : (ex.type === 'weight' || mode.w) ? (parseFloat(s.w) || 0) : (parseFloat(s.r) || 0);
      if (v > best) best = v;
    });
    return best;
  }

  /* ---------- small view helpers ---------- */
  function thumb(ex) { return '<div class="thumb">' + (ex.anim && window.Rig.anims[ex.anim] ? Rig.thumb(ex.anim) : PLACEHOLDER) + '</div>'; }
  function topbar(o) {
    o = o || {};
    return '<div class="top">' + (o.back ? '<a class="iconbtn" href="' + o.back + '" aria-label="Back">' + I.back + '</a>' : '') +
      '<div class="ttl">' + esc(o.title || '') + '</div>' + (o.right || (o.back ? '<span style="width:40px"></span>' : '')) + '</div>';
  }
  function openSheet(html, bind) { sheetEl.innerHTML = html; sheetRoot.classList.add('show'); if (bind) bind(); }
  function closeSheet() { sheetRoot.classList.remove('show'); sheetEl.innerHTML = ''; }
  sheetRoot.querySelector('.back').addEventListener('click', function () { var f = closeSheet.after; closeSheet(); if (f) { closeSheet.after = null; f(); } });

  /* ---------- rest timer ---------- */
  var rest = { end: 0, total: 0, iv: null }, AC = null;
  function unlockAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { } }
  function beep() {
    if (!S.settings.sound) return;
    try {
      unlockAudio();
      [0, .28, .56].forEach(function (t, i) {
        var o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + t;
        o.frequency.value = i === 2 ? 1180 : 820; o.connect(g); g.connect(AC.destination);
        g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(.35, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + .2);
        o.start(n); o.stop(n + .22);
      });
    } catch (e) { }
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { }
  }
  function fmtT(s) { return Math.floor(s / 60) + ':' + pad(s % 60); }
  function restTick() {
    var left = Math.max(0, Math.ceil((rest.end - Date.now()) / 1000));
    $('.t', restEl).textContent = left > 0 ? fmtT(left) : 'GO!';
    $('.bar', restEl).style.width = (rest.total ? Math.min(100, (1 - left / rest.total) * 100) : 100) + '%';
    if (left <= 0 && !restEl.classList.contains('done')) {
      restEl.classList.add('done'); clearInterval(rest.iv); beep();
      setTimeout(function () { if (restEl.classList.contains('done')) hideRest(); }, 3500);
    }
  }
  function startRest(sec) { rest.total = sec; rest.end = Date.now() + sec * 1000; restEl.classList.remove('done'); restEl.classList.add('show'); document.body.classList.add('resting'); document.body.style.paddingBottom = 'calc(var(--tab) + env(safe-area-inset-bottom) + 96px)'; clearInterval(rest.iv); rest.iv = setInterval(restTick, 250); restTick(); }
  function hideRest() { clearInterval(rest.iv); restEl.classList.remove('show', 'done'); document.body.classList.remove('resting'); document.body.style.paddingBottom = ''; }
  restEl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var r = b.dataset.r;
    if (r === 'skip') return hideRest();
    rest.end += (+r) * 1000; rest.total = Math.max(1, rest.total + (+r)); restEl.classList.remove('done'); clearInterval(rest.iv); rest.iv = setInterval(restTick, 250); restTick();
  });

  /* ---------- router ---------- */
  var editMode = false, exTab = 'log', libQ = '', libG = 'All', pickSel = [], form = null, scrollMap = {}, curHash = '', post = null;
  function parse() {
    var h = location.hash.replace(/^#/, '') || '/workouts', qi = h.indexOf('?');
    return { p: (qi < 0 ? h : h.slice(0, qi)).split('/').filter(Boolean), q: new URLSearchParams(qi < 0 ? '' : h.slice(qi + 1)), h: h };
  }
  function renderTabs(on) {
    var T = [['workouts', 'Workouts', I.workouts], ['library', 'Exercises', I.library], ['history', 'History', I.history], ['settings', 'Settings', I.settings]];
    tabsIn.innerHTML = T.map(function (t) { return '<a href="#/' + t[0] + '" class="' + (t[0] === on ? 'on' : '') + '">' + t[2] + '<span>' + t[1] + '</span></a>'; }).join('');
  }
  function render() {
    if (player) { player.destroy(); player = null; }
    var r = parse(), html = '', tab = 'workouts'; post = null;
    var root = r.p[0] || 'workouts';
    if (root === 'workouts') html = vWorkouts();
    else if (root === 'day') { html = vDay(r.p[1]); }
    else if (root === 'ex') { html = vEx(r.p[1], r.q); tab = r.q.get('day') ? 'workouts' : (r.q.get('from') === 'history' ? 'history' : 'library'); }
    else if (root === 'library') { html = vLibrary(); tab = 'library'; }
    else if (root === 'pick') { html = vPick(r.p[1]); }
    else if (root === 'new') { html = vForm(null); tab = 'library'; }
    else if (root === 'editex') { html = vForm(r.p[1]); tab = 'library'; }
    else if (root === 'history') { html = vHistory(); tab = 'history'; }
    else if (root === 'settings') { html = vSettings(); tab = 'settings'; }
    else html = vWorkouts();
    view.innerHTML = html; renderTabs(tab);
    if (post) post();
  }
  window.addEventListener('scroll', function () { scrollMap[curHash] = window.scrollY; }, { passive: true });
  function go() {
    var r = parse(); editMode = false; closeSheet();
    if (!/^\/(pick|new|editex)/.test('/' + r.p.join('/'))) pickSel = [];
    if (r.p[0] === 'ex') { exTab = r.q.get('tab') || (r.q.get('day') ? 'log' : 'how'); }
    if (r.p[0] === 'library') { libQ = ''; libG = 'All'; }
    if (r.p[0] === 'pick') { libQ = ''; libG = 'All'; }
    render();
    curHash = r.h;
    window.scrollTo(0, scrollMap[r.h] || 0);
  }
  window.addEventListener('hashchange', go);

  /* ---------- views: workouts ---------- */
  function vWorkouts() {
    var td = todayDay();
    var h = '<div class="top"></div><h1 class="big">My <span>Workouts</span></h1><p class="sub">Tap a day to open its exercises.</p>';
    DAYS.forEach(function (d) {
      var D = S.days[d[0]], n = D.items.length, sets = D.items.reduce(function (a, i) { return a + (+i.sets || 0); }, 0);
      var p = dayProgress(d[0]), isT = d[0] === td;
      h += '<a class="daycard' + (isT ? ' today' : '') + '" href="#/day/' + d[0] + '"><div class="badge">' + d[2] + '</div><div class="dc-main"><div class="dc-title">' + d[1] +
        (isT ? '<span class="pill">TODAY</span>' : '') + '</div><div class="dc-sub">' + esc(D.sub || 'Tap to add exercises') + '</div><div class="dc-meta">' + n + ' exercise' + (n === 1 ? '' : 's') + ' · ' + sets + ' sets' +
        (p.done ? ' · <span style="color:#ff7a00">' + p.done + '/' + n + ' done</span>' : '') + '</div></div><div class="chev">›</div>' +
        (n && p.done ? '<div class="dc-bar" style="width:' + Math.round(100 * p.done / n) + '%"></div>' : '') + '</a>';
    });
    return h;
  }

  /* ---------- views: day ---------- */
  function rowHtml(it, edit, did) {
    var ex = EXMAP[it.ex], last = lastBefore(it.ex, dkey()), p = itemProgress(it);
    var meta = '<b>' + it.sets + ' × ' + esc(it.target) + '</b>' + (last ? ' · Last ' + esc(topSet(last, ex)) : '');
    var right;
    if (edit) right = '<div class="handle" data-drag aria-label="Drag to reorder">' + I.grip.replace('<svg ', '<svg width="22" height="22" ') + '</div>';
    else right = p.ok >= p.of && p.of > 0 ? '<div class="ck done">✓</div>' : (p.ok ? '<div class="ck part">' + p.ok + '/' + p.of + '</div>' : '<div class="chev">›</div>');
    return '<div class="exrow" data-id="' + it.id + '" data-ex="' + it.ex + '">' + (edit ? '<button class="minus" data-del aria-label="Remove">−</button>' : '') + thumb(ex) +
      '<div class="exinfo"><div class="exname">' + esc(ex.name) + '</div><div class="exmeta">' + meta + '</div></div>' + right + '</div>';
  }
  function vDay(did) {
    var di = dayInfo(did); if (!di) { location.hash = '#/workouts'; return ''; }
    var D = S.days[did], isT = did === todayDay(), p = dayProgress(did), sets = D.items.reduce(function (a, i) { return a + (+i.sets || 0); }, 0);
    var h = topbar({ back: '#/workouts', title: di[1], right: '<button class="pillbtn' + (editMode ? ' on' : '') + '" id="editbtn">' + (editMode ? 'Done' : 'Edit') + '</button>' });
    h += '<h1 class="big">' + di[1] + '</h1><p class="sub" id="subline">' + (D.sub ? esc(D.sub) : 'Add a title') + ' <span style="color:#ff7a00;cursor:pointer">✎</span></p>';
    h += '<div class="stats"><div class="stat"><b>' + D.items.length + '</b><span>Exercises</span></div><div class="stat"><b>' + sets + '</b><span>Sets</span></div>' +
      (isT ? '<div class="stat"><b>' + p.done + '/' + D.items.length + '</b><span>Done today</span></div>' : '') + '</div>';
    if (!D.items.length) h += '<div class="empty">No exercises yet.<br>Tap the button below to add some.</div>';
    h += '<div class="exlist' + (editMode ? ' editing' : '') + '" id="exlist">' + D.items.map(function (it) { return rowHtml(it, editMode, did); }).join('') + '</div>';
    if (editMode) h += '<p class="note">Drag the ≡ handle to reorder. Tap an exercise to change sets, reps, or move it to another day.</p>';
    h += '<div style="height:12px"></div><a class="btn" href="#/pick/' + did + '">' + I.plus.replace('<svg ', '<svg width="20" height="20" ') + ' Add exercise</a>';
    post = function () {
      $('#editbtn').onclick = function () { editMode = !editMode; render(); };
      $('#subline').onclick = function () { renameSheet(did); };
      var list = $('#exlist');
      list.addEventListener('click', function (e) {
        var row = e.target.closest('.exrow'); if (!row) return;
        var id = row.dataset.id;
        if (e.target.closest('[data-del]')) {
          var items = S.days[did].items, i = items.findIndex(function (x) { return x.id === id; }), it = items[i];
          items.splice(i, 1); save(); render(); toast('Removed ' + EXMAP[it.ex].name); return;
        }
        if (e.target.closest('[data-drag]')) return;
        if (editMode) itemSheet(did, id); else location.hash = '#/ex/' + row.dataset.ex + '?day=' + did + '&i=' + id;
      });
      if (editMode) bindDrag(did);
    };
    return h;
  }
  function renameSheet(did) {
    var D = S.days[did];
    openSheet('<h3>' + dayInfo(did)[1] + '</h3><p class="sub">A short title for this workout (optional).</p><input class="field" id="subin" maxlength="40" placeholder="e.g. Legs & Calves" value="' + esc(D.sub) + '"><div style="height:14px"></div><button class="btn" id="subsave">Save</button>', function () {
      $('#subsave').onclick = function () { D.sub = $('#subin').value.trim(); save(); closeSheet(); render(); };
      $('#subin').onkeydown = function (e) { if (e.key === 'Enter') $('#subsave').click(); };
    });
  }
  function itemSheet(did, id) {
    var items = S.days[did].items, it = items.filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var ex = EXMAP[it.ex];
    function chips(kind) { return '<div class="daychips">' + DAYS.map(function (d) { return '<button data-' + kind + '="' + d[0] + '"' + (kind === 'mv' && d[0] === did ? ' disabled' : '') + '>' + d[2] + '</button>'; }).join('') + '</div>'; }
    openSheet('<h3>' + esc(ex.name) + '</h3><p class="sub">in ' + dayInfo(did)[1] + '</p>' +
      '<label class="lbl">Sets</label><div class="stepper"><button id="sm">−</button><b id="sv">' + it.sets + '</b><button id="sp">+</button></div>' +
      '<label class="lbl">Reps / target</label><input class="field" id="tg" maxlength="14" value="' + esc(it.target) + '" placeholder="e.g. 10 or 30s/side">' +
      '<label class="lbl">Move to</label>' + chips('mv') + '<label class="lbl">Copy to</label>' + chips('cp') +
      '<div style="height:18px"></div><div class="row2"><button class="btn danger small" id="rm">Remove</button><button class="btn small" id="ok">Done</button></div>', function () {
        $('#sm').onclick = function () { it.sets = Math.max(1, it.sets - 1); $('#sv').textContent = it.sets; save(); };
        $('#sp').onclick = function () { it.sets = Math.min(20, it.sets + 1); $('#sv').textContent = it.sets; save(); };
        $('#tg').oninput = function () { it.target = this.value.trim() || '10'; save(); };
        $$('[data-mv]').forEach(function (b) { b.onclick = function () { var to = b.dataset.mv; items.splice(items.indexOf(it), 1); S.days[to].items.push(it); save(); closeSheet(); render(); toast('Moved to ' + dayInfo(to)[1]); }; });
        $$('[data-cp]').forEach(function (b) { b.onclick = function () { var to = b.dataset.cp; S.days[to].items.push({ id: uid(), ex: it.ex, sets: it.sets, target: it.target }); save(); toast('Copied to ' + dayInfo(to)[1]); }; });
        $('#rm').onclick = function () { items.splice(items.indexOf(it), 1); save(); closeSheet(); render(); };
        $('#ok').onclick = function () { closeSheet(); render(); };
        closeSheet.after = render;
      });
  }
  function bindDrag(did) {
    var list = $('#exlist');
    list.addEventListener('pointerdown', function (e) {
      var h = e.target.closest('[data-drag]'); if (!h) return;
      e.preventDefault();
      var row = h.closest('.exrow'), rows = $$('.exrow', list), from = rows.indexOf(row), n = rows.length;
      var pitch = n > 1 ? rows[1].offsetTop - rows[0].offsetTop : 88, startY = e.clientY, startScroll = window.scrollY, to = from, lastY = startY, iv = null;
      row.classList.add('dragging'); try { h.setPointerCapture(e.pointerId); } catch (_) { }
      function update() {
        var dy = lastY - startY + (window.scrollY - startScroll);
        dy = Math.max(-from * pitch, Math.min((n - 1 - from) * pitch, dy));
        row.style.transform = 'translateY(' + dy + 'px)';
        var t = Math.max(0, Math.min(n - 1, Math.round(from + dy / pitch)));
        if (t !== to) {
          to = t;
          rows.forEach(function (r, j) { if (r === row) return; var s = 0; if (from < to && j > from && j <= to) s = -pitch; else if (from > to && j < from && j >= to) s = pitch; r.style.transform = s ? 'translateY(' + s + 'px)' : ''; });
        }
      }
      function mv(ev) {
        lastY = ev.clientY; update(); clearInterval(iv); var vh = window.innerHeight;
        if (lastY < 110) iv = setInterval(function () { window.scrollBy(0, -10); update(); }, 16);
        else if (lastY > vh - 120) iv = setInterval(function () { window.scrollBy(0, 10); update(); }, 16);
      }
      function up() {
        clearInterval(iv); h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        if (to !== from) { var items = S.days[did].items, it = items.splice(from, 1)[0]; items.splice(to, 0, it); save(); }
        render();
      }
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  }

  /* ---------- views: exercise page ---------- */
  function vEx(id, q) {
    var ex = EXMAP[id]; if (!ex) { location.hash = '#/library'; return ''; }
    var day = q.get('day'), itemId = q.get('i'), item = null;
    if (day && S.days[day]) item = S.days[day].items.filter(function (x) { return x.id === itemId; })[0] || S.days[day].items.filter(function (x) { return x.ex === id; })[0] || null;
    var back = day ? '#/day/' + day : (q.get('from') === 'history' ? '#/history' : '#/library');
    var h = topbar({ back: back, title: ex.name });
    h += '<div class="animcard"><div id="animsvg" style="position:absolute;inset:0"></div><div class="animctl"><button id="spd">1×</button><button id="pp">❚❚</button></div></div>';
    h += '<div class="exhead"><h1>' + esc(ex.name) + '</h1>' + (ex.alias ? '<div class="alias">' + esc(ex.alias) + '</div>' : '') +
      '<div class="chips"><span class="chip">' + esc(ex.group) + '</span>' + (ex.equip ? '<span class="chip gray">' + esc(ex.equip) + '</span>' : '') + '</div></div>';
    h += '<div class="seg" id="seg"><button data-t="log">Log</button><button data-t="how">How to</button><button data-t="hist">History</button></div><div id="tabbody"></div>';
    post = function () {
      if (ex.anim) {
        player = Rig.player($('#animsvg'), ex.anim);
        var speeds = [1, .5, 2], si = 0, paused = false;
        $('#pp').onclick = function () { paused = player.toggle(); this.textContent = paused ? '▶' : '❚❚'; };
        $('#spd').onclick = function () { si = (si + 1) % speeds.length; player.setSpeed(speeds[si]); this.textContent = speeds[si] + '×'; };
      } else { $('#animsvg').innerHTML = '<div style="height:100%;display:grid;place-items:center"><div style="width:90px">' + PLACEHOLDER + '</div></div>'; $('.animctl').style.display = 'none'; }
      function showTab(t) {
        exTab = t; $$('#seg button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === t); });
        var body = $('#tabbody'); if (t === 'log') { body.innerHTML = tabLog(ex, item); bindLog(ex, item); } else if (t === 'how') { body.innerHTML = tabHow(ex); bindHow(ex); } else { body.innerHTML = tabHist(ex); }
      }
      $$('#seg button').forEach(function (b) { b.onclick = function () { showTab(b.dataset.t); }; });
      showTab(exTab);
    };
    return h;
  }
  function tabLog(ex, item) {
    var n = item ? item.sets : 3, e = todayEntry(ex.id, n), prev = lastBefore(ex.id, dkey()), time = ex.type === 'time';
    var meta = '';
    if (item) meta += 'Plan <b class="or">' + item.sets + ' × ' + esc(item.target) + '</b>';
    if (prev) meta += (meta ? '<br>' : '') + 'Last time (' + fmtShort(prev.d) + '): <b>' + esc(entryStr(prev, ex.type)) + '</b>';
    if (!meta) meta = 'Log your sets here. Tap the circle when a set is done.';
    var u = unit().toUpperCase();
    var h = '<div class="logmeta">' + meta + '</div>';
    h += '<div class="sethead' + (time ? ' t' : '') + '"><span>SET</span>' + (time ? '' : '<span>' + (ex.type === 'bw' ? '+' + u + ' (OPT.)' : u) + '</span>') + '<span>' + (time ? 'SECONDS' : 'REPS') + '</span><span></span></div>';
    h += '<div id="sets">' + e.sets.map(function (s, i) { return setRow(ex, e, prev, i); }).join('') + '</div>';
    h += '<div class="row2" style="margin-top:6px"><button class="btn ghost small" id="addset">+ Add set</button><button class="btn ghost small" id="rmset">− Remove</button></div>';
    h += '<div class="autorest"><span>Auto rest timer (' + (S.settings.rest ? S.settings.rest + 's' : 'off') + ')</span><button class="switch' + (S.settings.autoRest ? ' on' : '') + '" id="arsw" aria-label="Auto rest"></button></div>';
    return h;
  }
  function placeholderFor(prev, i, key) { if (!prev || !prev.sets.length) return ''; var s = prev.sets[i] || prev.sets[prev.sets.length - 1]; return s[key] !== '' ? num(s[key]) : ''; }
  function setRow(ex, e, prev, i) {
    var s = e.sets[i], time = ex.type === 'time';
    var pw = placeholderFor(prev, i, 'w'), pr = placeholderFor(prev, i, 'r');
    function cell(key, v, ph, mode) { return '<div class="cell"><button data-st="' + key + ':-1">−</button><input data-k="' + key + '" inputmode="' + mode + '" autocomplete="off" value="' + esc(v) + '" placeholder="' + esc(ph) + '"><button data-st="' + key + ':1">+</button></div>'; }
    return '<div class="setrow' + (time ? ' t' : '') + (s.ok ? ' ok' : '') + '" data-i="' + i + '"><div class="sn">' + (i + 1) + '</div>' + (time ? '' : cell('w', s.w, pw, 'decimal')) + cell('r', s.r, pr, 'numeric') + '<button class="tick" aria-label="Done">✓</button></div>';
  }
  function bindLog(ex, item) {
    var n = item ? item.sets : 3, e = todayEntry(ex.id, n), prev = lastBefore(ex.id, dkey());
    var box = $('#sets');
    function row(el) { return +el.closest('.setrow').dataset.i; }
    box.addEventListener('input', function (ev) { var inp = ev.target.closest('input'); if (!inp) return; e.sets[row(inp)][inp.dataset.k] = inp.value.replace(',', '.'); save(); });
    box.addEventListener('click', function (ev) {
      var st = ev.target.closest('[data-st]'), tk = ev.target.closest('.tick');
      if (st) {
        var i = row(st), p = st.dataset.st.split(':'), key = p[0], d = +p[1], s = e.sets[i];
        var step = key === 'w' ? (unit() === 'kg' ? 2.5 : 5) : (ex.type === 'time' ? 5 : 1);
        var base = parseFloat(s[key]); if (isNaN(base)) base = parseFloat(placeholderFor(prev, i, key)) || (i > 0 && parseFloat(e.sets[i - 1][key])) || 0;
        var v = Math.max(0, Math.round((base + d * step) * 100) / 100); s[key] = String(v);
        $('input[data-k="' + key + '"]', st.closest('.setrow')).value = s[key]; save();
      } else if (tk) {
        unlockAudio();
        var i2 = row(tk), s2 = e.sets[i2], r = tk.closest('.setrow');
        s2.ok = !s2.ok;
        if (s2.ok) {
          ['w', 'r'].forEach(function (k) {
            if (ex.type === 'time' && k === 'w') return;
            if (s2[k] === '') { var v2 = placeholderFor(prev, i2, k) || (i2 > 0 ? e.sets[i2 - 1][k] : ''); if (v2 !== '') { s2[k] = v2; $('input[data-k="' + k + '"]', r).value = v2; } }
          });
          if (S.settings.autoRest && S.settings.rest > 0) startRest(S.settings.rest);
          var nxt = box.children[i2 + 1]; if (nxt) setTimeout(function () { nxt.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
        }
        r.classList.toggle('ok', s2.ok); save();
      }
    });
    $('#addset').onclick = function () { var last = e.sets[e.sets.length - 1]; e.sets.push({ w: '', r: '', ok: false }); save(); $('#tabbody').innerHTML = tabLog(ex, item); bindLog(ex, item); };
    $('#rmset').onclick = function () { if (e.sets.length > 1) { e.sets.pop(); save(); $('#tabbody').innerHTML = tabLog(ex, item); bindLog(ex, item); } };
    $('#arsw').onclick = function () { S.settings.autoRest = !S.settings.autoRest; this.classList.toggle('on', S.settings.autoRest); save(); };
  }
  function tabHow(ex) {
    var h = '';
    if (ex.muscles) h += '<div class="sec-title" style="margin-top:4px">Works</div><div class="chips"><span class="chip">' + esc(ex.muscles) + '</span></div>';
    h += '<div class="sec-title">How to do it</div><ol class="steps">' + (ex.steps || []).map(function (s) { return '<li><div>' + esc(s) + '</div></li>'; }).join('') + '</ol>';
    if (ex.tips && ex.tips.length) h += '<div class="sec-title">Key points</div><ul class="bul">' + ex.tips.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
    if (ex.mistakes && ex.mistakes.length) h += '<div class="sec-title">Common mistakes</div><ul class="bul bad">' + ex.mistakes.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
    h += '<div class="sec-title">My notes</div><textarea class="notes" id="notes" placeholder="Seat setting, band colour, variation, cues that work for you…">' + esc(S.notes[ex.id] || '') + '</textarea>';
    if (ex.custom) h += '<div style="height:16px"></div><div class="row2"><a class="btn ghost small" href="#/editex/' + ex.id + '">Edit exercise</a><button class="btn danger small" id="delex">Delete</button></div>';
    return h;
  }
  function bindHow(ex) {
    $('#notes').oninput = function () { S.notes[ex.id] = this.value; save(); };
    var d = $('#delex'); if (d) d.onclick = function () {
      if (!confirm('Delete "' + ex.name + '" and remove it from your workouts? Your logged history for it is also deleted.')) return;
      S.custom = S.custom.filter(function (x) { return x.id !== ex.id; }); delete S.logs[ex.id]; delete S.notes[ex.id];
      DAYS.forEach(function (dd) { S.days[dd[0]].items = S.days[dd[0]].items.filter(function (i) { return i.ex !== ex.id; }); });
      rebuild(); save(); location.hash = '#/library';
    };
  }
  function chartSvg(pts, mode) {
    var W = 340, H = 150, L = 46, B = 24, T = 14, Rr = 12, vals = pts.map(function (p) { return p.v; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (hi === lo) { hi += 1; lo = Math.max(0, lo - 1); }
    var pad = (hi - lo) * .12; lo = Math.max(0, lo - pad); hi += pad;
    function X(i) { return L + (pts.length === 1 ? (W - L - Rr) / 2 : i * (W - L - Rr) / (pts.length - 1)); }
    function Y(v) { return T + (1 - (v - lo) / (hi - lo)) * (H - T - B); }
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join(' ');
    var area = line + ' L' + X(pts.length - 1).toFixed(1) + ' ' + (H - B) + ' L' + X(0).toFixed(1) + ' ' + (H - B) + ' Z';
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a00" stop-opacity=".35"/><stop offset="1" stop-color="#ff7a00" stop-opacity="0"/></linearGradient></defs>';
    [0, .5, 1].forEach(function (f) { var y = T + f * (H - T - B), v = hi - f * (hi - lo); s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y + '" y2="' + y + '" stroke="#262626"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end" fill="#777" font-size="11">' + (hi - lo > 12 ? Math.round(v) : Math.round(v * 10) / 10) + '</text>'; });
    if (pts.length > 1) s += '<path d="' + area + '" fill="url(#g)"/><path d="' + line + '" fill="none" stroke="#ff7a00" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    pts.forEach(function (p, i) { s += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="3.5" fill="#ff7a00"/>'; });
    s += '<text x="' + L + '" y="' + (H - 6) + '" fill="#777" font-size="11">' + fmtShort(pts[0].d) + '</text>';
    if (pts.length > 1) s += '<text x="' + (W - Rr) + '" y="' + (H - 6) + '" text-anchor="end" fill="#777" font-size="11">' + fmtShort(pts[pts.length - 1].d) + '</text>';
    return s + '</svg>';
  }
  function tabHist(ex) {
    var hs = hist(ex.id);
    if (!hs.length) return '<div class="empty">No history yet.<br>Log a set on the Log tab and it will show up here.</div>';
    var mode = chartMode(ex.id), pts = hs.map(function (e) { return { d: e.d, v: metric(e, ex, mode) }; });
    var best = 0, e1 = 0, vol = 0, tot = 0;
    hs.forEach(function (e) {
      var v = 0;
      used(e).forEach(function (s) {
        var w = parseFloat(s.w) || 0, r = parseFloat(s.r) || 0;
        if (ex.type === 'weight') { if (w * 1000 + r > best) best = w * 1000 + r; e1 = Math.max(e1, w * (1 + r / 30)); v += w * r; }
        else if (ex.type === 'time') { best = Math.max(best, r); v += r; } else { best = Math.max(best, w > 0 ? w * 1000 + r : r); v += r; }
      });
      vol = Math.max(vol, v);
    });
    var bestStr = '';
    var bestE = hs.slice().sort(function (a, b) { return metric(b, ex, mode) - metric(a, ex, mode); })[0]; bestStr = topSet(bestE, ex).replace(' ' + unit() + ' × ', '×');
    var cards;
    if (ex.type === 'weight') cards = [[bestStr || '-', 'Best (' + unit() + '×reps)'], [Math.round(e1 * 10) / 10 || '-', 'Est. 1RM'], [hs.length, 'Sessions']];
    else if (ex.type === 'time') cards = [[bestStr || '-', 'Longest'], [num(vol) + ' s', 'Best total'], [hs.length, 'Sessions']];
    else cards = [[bestStr || '-', 'Best set'], [num(vol), 'Most reps'], [hs.length, 'Sessions']];
    var h = '<div class="prs">' + cards.map(function (c) { return '<div class="pr"><b>' + esc(c[0]) + '</b><span>' + c[1] + '</span></div>'; }).join('') + '</div>';
    h += '<div class="chart"><p class="cap">' + esc(mode.label) + '</p>' + chartSvg(pts, mode) + '</div>';
    h += '<div class="sec-title" style="margin-top:6px">Sessions</div>';
    h += hs.slice().reverse().map(function (e) { return '<div class="sess"><div class="d">' + fmtDate(e.d) + '</div><div class="s">' + esc(entryStr(e, ex.type)) + '</div></div>'; }).join('');
    return h;
  }

  /* ---------- views: library / picker ---------- */
  function groupsList() { var g = []; allEx().forEach(function (e) { if (g.indexOf(e.group) < 0) g.push(e.group); }); return ['All'].concat(g); }
  function filtered() {
    var q = libQ.trim().toLowerCase();
    return allEx().filter(function (e) { return (libG === 'All' || e.group === libG) && (!q || (e.name + ' ' + (e.alias || '') + ' ' + e.group + ' ' + (e.muscles || '') + ' ' + (e.equip || '')).toLowerCase().indexOf(q) >= 0); });
  }
  function libTop() {
    return '<div class="search">' + I.search + '<input id="q" type="search" placeholder="Search exercises" value="' + esc(libQ) + '" autocomplete="off"></div><div class="fchips" id="fch">' +
      groupsList().map(function (g) { return '<button class="fchip' + (g === libG ? ' on' : '') + '" data-g="' + esc(g) + '">' + esc(g) + '</button>'; }).join('') + '</div>';
  }
  function bindLibTop(redraw) {
    $('#q').oninput = function () { libQ = this.value; redraw(); };
    $$('#fch .fchip').forEach(function (b) { b.onclick = function () { libG = b.dataset.g; $$('#fch .fchip').forEach(function (x) { x.classList.toggle('on', x === b); }); redraw(); }; });
  }
  function vLibrary() {
    var h = '<div class="top"><span style="flex:1"></span><a class="iconbtn" href="#/new" aria-label="New exercise">' + I.plus + '</a></div><h1 class="big">Exer<span>cises</span></h1><p class="sub">' + allEx().length + ' exercises with animations.</p>' + libTop() + '<div id="liblist"></div>';
    post = function () {
      function draw() {
        var l = filtered();
        $('#liblist').innerHTML = l.length ? l.map(function (e) { return '<a class="exrow" href="#/ex/' + e.id + '?from=library">' + thumb(e) + '<div class="exinfo"><div class="exname">' + esc(e.name) + '</div><div class="exmeta">' + esc(e.group) + (e.equip ? ' · ' + esc(e.equip) : '') + '</div></div><div class="chev">›</div></a>'; }).join('') : '<div class="empty">Nothing found.</div>';
      }
      draw(); bindLibTop(draw);
    };
    return h;
  }
  function vPick(did) {
    var di = dayInfo(did); if (!di) { location.hash = '#/workouts'; return ''; }
    var inDay = S.days[did].items.map(function (i) { return i.ex; });
    var h = topbar({ back: '#/day/' + did, title: 'Add to ' + di[1] }) + libTop() + '<div id="liblist"></div><div style="height:70px"></div><div class="pickbar"><button class="btn" id="addbtn">Add</button></div>';
    post = function () {
      function bar() { var b = $('#addbtn'); b.textContent = pickSel.length ? 'Add ' + pickSel.length + ' exercise' + (pickSel.length > 1 ? 's' : '') : 'Select exercises'; b.style.opacity = pickSel.length ? 1 : .45; }
      function draw() {
        var l = filtered();
        $('#liblist').innerHTML = l.length ? l.map(function (e) {
          var dis = inDay.indexOf(e.id) >= 0, sel = pickSel.indexOf(e.id) >= 0;
          return '<div class="exrow pickrow' + (sel ? ' sel' : '') + (dis ? ' dis' : '') + '" data-id="' + e.id + '">' + thumb(e) + '<div class="exinfo"><div class="exname">' + esc(e.name) + '</div><div class="exmeta">' + (dis ? 'Already in this workout' : esc(e.group)) + '</div></div><div class="ck' + (sel ? ' done' : '') + '">' + (sel ? '✓' : '') + '</div></div>';
        }).join('') : '<div class="empty">Nothing found.<br><a href="#/new" style="color:#ff7a00">Create a new exercise</a></div>';
        $$('.pickrow', $('#liblist')).forEach(function (r) {
          r.onclick = function () { if (r.classList.contains('dis')) return; var id = r.dataset.id, i = pickSel.indexOf(id); if (i < 0) pickSel.push(id); else pickSel.splice(i, 1); draw(); bar(); };
        });
      }
      draw(); bar(); bindLibTop(draw);
      $('#addbtn').onclick = function () {
        if (!pickSel.length) return;
        pickSel.forEach(function (id) { var ex = EXMAP[id]; S.days[did].items.push({ id: uid(), ex: id, sets: 3, target: ex.type === 'time' ? '30s' : '10' }); });
        var n = pickSel.length; pickSel = []; save(); toast(n + ' added'); location.hash = '#/day/' + did;
      };
    };
    return h;
  }

  /* ---------- views: custom exercise form ---------- */
  function vForm(id) {
    var ex = id ? EXMAP[id] : null;
    if (id && (!ex || !ex.custom)) { location.hash = '#/library'; return ''; }
    if (!form || form.id !== (id || null)) form = ex ? { id: id, name: ex.name, group: ex.group, type: ex.type, anim: ex.anim || '', equip: ex.equip || '', steps: (ex.steps || []).join('\n'), tips: (ex.tips || []).join('\n') } : { id: null, name: '', group: 'Legs', type: 'weight', anim: '', equip: '', steps: '', tips: '' };
    var groups = ['Arms', 'Shoulders', 'Chest', 'Back', 'Legs', 'Calves', 'Jumps', 'Core', 'Lower leg', 'Mobility', 'Other'];
    allEx().forEach(function (e) { if (groups.indexOf(e.group) < 0) groups.push(e.group); });
    var h = topbar({ back: id ? '#/ex/' + id + '?from=library' : '#/library', title: id ? 'Edit exercise' : 'New exercise' });
    h += '<label class="lbl" style="margin-top:4px">Name</label><input class="field" id="f-name" maxlength="60" value="' + esc(form.name) + '" placeholder="e.g. Incline dumbbell press">';
    h += '<label class="lbl">Group</label><select class="field" id="f-group">' + groups.map(function (g) { return '<option' + (g === form.group ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select>';
    h += '<label class="lbl">How you log it</label><select class="field" id="f-type"><option value="weight"' + (form.type === 'weight' ? ' selected' : '') + '>Weight × reps</option><option value="bw"' + (form.type === 'bw' ? ' selected' : '') + '>Bodyweight reps (weight optional)</option><option value="time"' + (form.type === 'time' ? ' selected' : '') + '>Time / hold (seconds)</option></select>';
    h += '<label class="lbl">Equipment (optional)</label><input class="field" id="f-equip" maxlength="60" value="' + esc(form.equip) + '">';
    h += '<label class="lbl">Animation</label><div class="animgrid" id="f-anim"><button data-a="" class="' + (form.anim === '' ? 'on' : '') + '" aria-label="None">' + PLACEHOLDER + '</button>' +
      Object.keys(Rig.anims).map(function (k) { return '<button data-a="' + k + '" class="' + (form.anim === k ? 'on' : '') + '" aria-label="' + k + '">' + Rig.thumb(k) + '</button>'; }).join('') + '</div>';
    h += '<label class="lbl">How to do it (one step per line)</label><textarea class="notes" id="f-steps">' + esc(form.steps) + '</textarea>';
    h += '<label class="lbl">Key points (one per line)</label><textarea class="notes" id="f-tips">' + esc(form.tips) + '</textarea>';
    h += '<div style="height:18px"></div><button class="btn" id="f-save">Save exercise</button>';
    post = function () {
      $$('#f-anim button').forEach(function (b) { b.onclick = function () { form.anim = b.dataset.a; $$('#f-anim button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      $('#f-save').onclick = function () {
        form.name = $('#f-name').value.trim(); form.group = $('#f-group').value; form.type = $('#f-type').value; form.equip = $('#f-equip').value.trim();
        form.steps = $('#f-steps').value; form.tips = $('#f-tips').value;
        if (!form.name) { toast('Please enter a name'); return; }
        function lines(t) { return t.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
        var obj = { id: form.id || 'c-' + uid(), name: form.name, group: form.group, type: form.type, anim: form.anim || null, equip: form.equip, steps: lines(form.steps), tips: lines(form.tips), mistakes: [], custom: true };
        if (form.id) S.custom = S.custom.map(function (x) { return x.id === form.id ? Object.assign({}, x, obj) : x; }); else S.custom.push(obj);
        rebuild(); save(); form = null; toast('Saved'); location.hash = '#/ex/' + obj.id + '?from=library&tab=how';
      };
    };
    return h;
  }

  /* ---------- views: history ---------- */
  function vHistory() {
    var rows = [], weekAgo = dkey(new Date(Date.now() - 6 * 864e5)), days = {}, wsets = 0;
    Object.keys(S.logs).forEach(function (id) { if (!EXMAP[id]) return; hist(id).forEach(function (e) { rows.push({ d: e.d, id: id, e: e }); if (e.d >= weekAgo) { days[e.d] = 1; wsets += used(e).length; } }); });
    rows.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    var h = '<div class="top"></div><h1 class="big"><span>History</span></h1><p class="sub">Everything you have logged.</p>';
    h += '<div class="stats"><div class="stat"><b>' + Object.keys(days).length + '</b><span>Days this week</span></div><div class="stat"><b>' + wsets + '</b><span>Sets this week</span></div></div>';
    if (!rows.length) return h + '<div class="empty">Nothing logged yet.<br>Open a workout, tap an exercise and log your first set.</div>';
    var cur = '';
    rows.forEach(function (r) {
      if (r.d !== cur) { cur = r.d; h += '<div class="dategroup">' + (r.d === dkey() ? 'Today · ' : '') + fmtDate(r.d) + '</div>'; }
      var ex = EXMAP[r.id];
      h += '<a class="hrow" href="#/ex/' + r.id + '?from=history&tab=hist">' + thumb(ex) + '<div class="exinfo"><div class="exname">' + esc(ex.name) + '</div><div class="exmeta">' + esc(entryStr(r.e, ex.type)) + '</div></div><div class="chev">›</div></a>';
    });
    return h;
  }

  /* ---------- views: settings ---------- */
  function vSettings() {
    var s = S.settings;
    function mini(name, opts, cur) { return '<div class="mini" data-mini="' + name + '">' + opts.map(function (o) { return '<button data-v="' + o[0] + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    var h = '<div class="top"></div><h1 class="big"><span>Settings</span></h1><p class="sub">&nbsp;</p>';
    h += '<div class="card"><div class="set-row"><div class="l">Weight unit<small>Only changes the label - old entries are not converted.</small></div>' + mini('unit', [['kg', 'kg'], ['lb', 'lb']], s.unit) + '</div>' +
      '<div class="set-row"><div class="l">Rest timer<small>Starts when you tick a set.</small></div>' + mini('rest', [[0, 'Off'], [60, '60s'], [90, '90s'], [120, '2m'], [180, '3m']], s.rest) + '</div>' +
      '<div class="set-row"><div class="l">Auto-start rest</div><button class="switch' + (s.autoRest ? ' on' : '') + '" id="sw-auto"></button></div>' +
      '<div class="set-row"><div class="l">Sound &amp; vibration<small>Plays when rest is over (if your phone allows it).</small></div><button class="switch' + (s.sound ? ' on' : '') + '" id="sw-sound"></button></div></div>';
    h += '<div class="sec-title">Backup</div><div class="card" style="padding:14px"><p class="note" style="margin:0 0 12px">Your data lives only on this phone. Export a backup now and then (send it to yourself on Telegram or save it to Files).</p><div class="row2"><button class="btn small" id="exp">Export</button><button class="btn ghost small" id="imp">Import</button></div><input type="file" id="impf" accept="application/json,.json" style="display:none"></div>';
    h += '<div class="sec-title">Reset</div><div class="card" style="padding:14px"><div class="row2"><button class="btn danger small" id="rst-plan">Restore my plan</button><button class="btn danger small" id="rst-log">Clear history</button></div></div>';
    h += '<p class="note" style="text-align:center;margin-top:24px">My Workouts · works offline · ' + Object.keys(Rig.anims).length + ' animations</p>';
    post = function () {
      $$('[data-mini]').forEach(function (m) { $$('button', m).forEach(function (b) { b.onclick = function () { var v = b.dataset.v; S.settings[m.dataset.mini] = m.dataset.mini === 'unit' ? v : +v; save(); render(); }; }); });
      $('#sw-auto').onclick = function () { s.autoRest = !s.autoRest; save(); this.classList.toggle('on', s.autoRest); };
      $('#sw-sound').onclick = function () { s.sound = !s.sound; save(); this.classList.toggle('on', s.sound); if (s.sound) { unlockAudio(); beep(); } };
      $('#exp').onclick = exportData;
      $('#imp').onclick = function () { $('#impf').click(); };
      $('#impf').onchange = function () {
        var f = this.files[0]; if (!f) return; var r = new FileReader();
        r.onload = function () {
          try { var d = JSON.parse(r.result); if (!d || !d.days || !d.logs) throw 0; if (!confirm('Replace everything on this phone with this backup?')) return; S = d; normalise(); save(true); toast('Backup restored'); render(); }
          catch (e) { toast('That is not a valid backup file'); }
        };
        r.readAsText(f);
      };
      $('#rst-plan').onclick = function () { if (confirm('Put all seven workouts back to the plan you originally gave me? Your logged history stays.')) { S.days = seedDays(); save(); toast('Plan restored'); } };
      $('#rst-log').onclick = function () { if (confirm('Delete ALL logged sets and weights? This cannot be undone.')) { S.logs = {}; save(); toast('History cleared'); } };
    };
    return h;
  }
  function exportData() {
    var name = 'workouts-backup-' + dkey() + '.json', blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    try {
      var f = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: name }).catch(function () { }); return; }
    } catch (e) { }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('Backup downloaded');
  }

  /* ---------- start ---------- */
  dbGet().then(function (d) {
    S = d && d.days ? d : fresh(); normalise(); save(true);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
    go();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
  });
})();
