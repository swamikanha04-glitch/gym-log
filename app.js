'use strict';
// Gym Log - sirf mera data record karta hai aur dikhata hai. Koi suggestion nahi.
(function () {
  var KEY = 'gymlog.v1';
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var VIEWS = [
    ['today', 'Aaj'], ['body', 'Body weight'], ['progress', 'Progress'], ['stalled', 'Ruka hua'],
    ['records', 'Records'], ['routine', 'Routine'], ['history', 'History'], ['backup', 'Backup']
  ];

  // ---------- chhote helpers ----------
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDate(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function todayStr() { return ymd(new Date()); }
  function addDays(s, n) { var d = parseDate(s); d.setDate(d.getDate() + n); return ymd(d); }
  function diffDays(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 864e5); }
  function weekStart(s) { return addDays(s, -((parseDate(s).getDay() + 6) % 7)); } // Monday
  function fmtDate(s) { var d = parseDate(s); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) {
    if (v === '' || v == null) return null;
    var n = Number(String(v).replace(',', '.'));
    return isFinite(n) && n >= 0 ? n : null;
  }
  function r2(n) { return Math.round(n * 100) / 100; }
  function kg(n) { return r2(n) + ' kg'; }
  function slug(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise'; }

  // ---------- default routine ----------
  function buildDefault() {
    var exercises = {};
    function X(name, o) {
      o = o || {};
      var id = o.id || slug(name);
      exercises[id] = name;
      return { id: id, sets: o.sets || 3, reps: o.reps || [15, 12, 10], opt: !!o.opt, hint: o.hint || '' };
    }
    function legs() {
      return [X('Leg extension'), X('Leg press'), X('Calves'), X('Romanian deadlift'), X('Dumbbell sumo squat')];
    }
    function rear() { return X('Rear delt (face pull / reverse pec deck)', { reps: [16, 14, 12] }); }
    var routine = {
      0: { title: 'Rest', items: [], extras: [] },
      1: {
        title: 'Push', extras: ['Abs'], items: [
          X('Bench press'), X('Incline dumbbell press'),
          X('Butterfly', { reps: [12, 12, 12], hint: 'Teeno set same weight' }),
          rear(), X('Side delt'), X('Dumbbell shoulder press'), X('Skull crusher'), X('Cable pushdown')]
      },
      2: {
        title: 'Pull', extras: ['Forearms'], items: [
          X('Lat pulldown wide grip'), X('Lat pulldown normal grip'), X('Lat pulldown close grip'),
          X('Seated cable row (close grip)'), X('Bent-over row'), X('Single-arm cable curl'), X('EZ bar curl')]
      },
      3: { title: 'Legs', extras: ['Abs'], items: legs() },
      4: {
        title: 'Chest + Back', extras: ['Forearms'], items: [
          X('Incline barbell press'), X('Dumbbell chest press'), X('Decline barbell press'),
          X('', { id: 'opt-chest', opt: true }),
          X('Lat pulldown close grip'), X('Seated cable row (wide grip)'), X('T-bar row'),
          X('', { id: 'opt-back', opt: true })]
      },
      5: {
        title: 'Biceps + Triceps', extras: ['Forearms'], items: [
          X('Single-arm cable curl'), X('EZ bar curl'), X('Rope pushdown'), X('Cable pushdown')]
      },
      6: { title: 'Legs + Shoulders', extras: ['Abs'], items: legs().concat([rear(), X('Side delt'), X('Dumbbell shoulder press')]) }
    };
    return { v: 1, settings: { start: null, target: null, lastBackup: null, friSatSwapped: true }, exercises: exercises, routine: routine, logs: {}, body: {} };
  }

  // ---------- save / load ----------
  var memoryOnly = false;
  // Ek hi baar: pehle se saved routine mein Friday (legs) aur Saturday (arms) aapas mein badlo. Logs ko haath nahi lagta.
  function swapFriSat(s) {
    if (s.settings.friSatSwapped) return;
    function has(day, id) { return (s.routine[day].items || []).some(function (x) { return x.id === id; }); }
    var legsOnFri = has(5, 'leg-press') || has(5, 'leg-extension');
    var armsOnSat = has(6, 'ez-bar-curl') || has(6, 'single-arm-cable-curl');
    if (legsOnFri && armsOnSat) { var t = s.routine[5]; s.routine[5] = s.routine[6]; s.routine[6] = t; }
    s.settings.friSatSwapped = true;
  }
  function normalize(s) {
    var d = buildDefault();
    s = s && typeof s === 'object' ? s : {};
    s.v = 1;
    s.settings = Object.assign({ start: null, target: null, lastBackup: null }, s.settings || {});
    s.exercises = s.exercises || d.exercises;
    s.routine = s.routine || d.routine;
    for (var i = 0; i < 7; i++) if (!s.routine[i]) s.routine[i] = { title: DAY_NAMES[i], items: [], extras: [] };
    swapFriSat(s);
    s.logs = s.logs || {};
    s.body = s.body || {};
    return s;
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (e) { memoryOnly = true; }
    return buildDefault();
  }
  var state = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { memoryOnly = true; toast('Save nahi ho paya! Browser storage band hai.'); }
  }

  if (!memoryOnly && localStorage.getItem(KEY)) save(); // badla hua routine turant save

  // ---------- exercise history ----------
  function exName(id) {
    var n = state.exercises[id];
    return n ? n : 'Optional exercise (naam bharo)';
  }
  function isValid(s) { return s && s.r > 0; }
  function validSets(raw) { return (raw || []).filter(isValid); }
  function setVol(s) { return (s.w || 0) * s.r; }
  // Ek exercise ki poori history, purani se nayi. raw = set array jaisa save hua.
  function history(id) {
    var out = [];
    Object.keys(state.logs).sort().forEach(function (date) {
      var e = state.logs[date].ex && state.logs[date].ex[id];
      if (e && validSets(e.sets).length) out.push({ date: date, raw: e.sets });
    });
    return out;
  }
  function allExerciseIds() {
    var ids = {};
    Object.keys(state.logs).forEach(function (d) { Object.keys(state.logs[d].ex || {}).forEach(function (id) { ids[id] = 1; }); });
    return Object.keys(ids).filter(function (id) { return history(id).length; });
  }
  function topWeight(entry) { return Math.max.apply(null, validSets(entry.raw).map(function (s) { return s.w || 0; })); }
  function bestWeight(h) { return Math.max.apply(null, h.map(topWeight)); }
  function bestSet(h) {
    var best = null;
    h.forEach(function (e) {
      validSets(e.raw).forEach(function (s) {
        if (!best || setVol(s) > setVol(best) || (setVol(s) === setVol(best) && (s.w || 0) > (best.w || 0))) best = s;
      });
    });
    return best;
  }
  function lastTime(id, date, i) {
    var h = history(id);
    for (var k = h.length - 1; k >= 0; k--) {
      if (h[k].date < date) {
        var s = h[k].raw[i];
        return isValid(s) ? { w: s.w, r: s.r, date: h[k].date } : { none: true, date: h[k].date };
      }
    }
    return null;
  }
  function dayStats(date) {
    var l = state.logs[date], sets = 0, vol = 0;
    if (l && l.ex) Object.keys(l.ex).forEach(function (id) {
      validSets(l.ex[id].sets).forEach(function (s) { sets++; vol += setVol(s); });
    });
    return { sets: sets, volume: vol };
  }
  function weekStats(ws) {
    var workouts = 0, vol = 0;
    for (var i = 0; i < 7; i++) {
      var st = dayStats(addDays(ws, i));
      if (st.sets) workouts++;
      vol += st.volume;
    }
    return { workouts: workouts, volume: vol };
  }
  // YouTube search link: "<naam> proper form". Naam badlo to link bhi naye naam se banta hai.
  function videoBtn(name) {
    if (!name) return '';
    return '<a class="btn small" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=' +
      encodeURIComponent(name + ' proper form') + '">Video dekho</a>';
  }
  // ---------- mobility ----------
  var UNITS = { sec: 'seconds', min: 'minutes', reps: 'reps' };
  function mobOf(r) { if (!r.mob) r.mob = { on: false, items: [] }; return r.mob; }
  function mobEntry(date, id) { var l = state.logs[date]; return l && l.mob && l.mob[id]; }
  function mobDone(en) { return en && (en.done || en.val > 0); }
  function mobHistory(id) {
    var out = [];
    Object.keys(state.logs).sort().forEach(function (d) { var en = mobEntry(d, id); if (mobDone(en)) out.push({ date: d, en: en }); });
    return out;
  }
  function mobAllIds() {
    var ids = {};
    Object.keys(state.logs).forEach(function (d) { Object.keys(state.logs[d].mob || {}).forEach(function (id) { if (mobDone(state.logs[d].mob[id])) ids[id] = 1; }); });
    return Object.keys(ids);
  }
  function mobText(en) { return (en.val > 0 ? r2(en.val) + ' ' + (UNITS[en.unit] || '') : 'tick kiya'); }
  function dayMobCount(d) { var m = (state.logs[d] || {}).mob || {}; return Object.keys(m).filter(function (id) { return mobDone(m[id]); }).length; }
  function setText(s) { return (s.w != null ? kg(s.w) : '0 kg') + ' x ' + s.r; }

  // ---------- UI state ----------
  var ui = { view: 'today', date: todayStr(), day: null, rday: new Date().getDay(), openDetails: {} };
  var main = document.getElementById('main');
  var navEl = document.getElementById('nav');
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2500);
  }
  function backupLine() {
    var any = Object.keys(state.logs).length || Object.keys(state.body).length;
    var lb = state.settings.lastBackup;
    if (!any) return '';
    if (!lb) return '<div class="banner">Abhi tak koi backup nahi liya. Backup tab mein "Backup download" dabao.</div>';
    var d = diffDays(lb, todayStr());
    if (d >= 7) return '<div class="banner">Pichhla backup ' + d + ' din pehle (' + fmtDate(lb) + ') liya tha. Backup tab mein naya le sakte ho.</div>';
    return '';
  }

  // ---------- screens ----------
  function render() {
    var v = (location.hash || '#today').slice(1);
    if (!VIEWS.some(function (x) { return x[0] === v; })) v = 'today';
    ui.view = v;
    navEl.innerHTML = VIEWS.map(function (x) { return '<a href="#' + x[0] + '" class="' + (x[0] === v ? 'on' : '') + '">' + x[1] + '</a>'; }).join('');
    var on = navEl.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    document.getElementById('sub').textContent = '';
    if (state.settings.start == null || state.settings.target == null) { main.innerHTML = viewSetup(); return; }
    var fn = { today: viewToday, body: viewBody, progress: viewProgress, stalled: viewStalled, records: viewRecords, routine: viewRoutine, history: viewHistory, backup: viewBackup }[v];
    main.innerHTML = (memoryOnly ? '<div class="banner">Browser storage band hai, data save nahi hoga.</div>' : '') + fn();
  }

  function viewSetup() {
    return '<h2>Pehli baar: shuruaat</h2>' +
      '<p class="muted">Ye dono numbers sirf is phone/browser mein save hote hain. Kahin upload nahi hote. Baad mein Backup tab mein badal sakte ho.</p>' +
      '<div class="card"><label for="s-start">Start body weight (kg)</label>' +
      '<input id="s-start" type="text" inputmode="decimal" autocomplete="off">' +
      '<label for="s-target">Target body weight (kg)</label>' +
      '<input id="s-target" type="text" inputmode="decimal" autocomplete="off">' +
      '<p class="row"><button class="primary" data-act="setup">Save karo</button></p></div>';
  }

  // ----- Aaj -----
  function viewToday() {
    var date = ui.date;
    var dow = ui.day !== null ? ui.day : parseDate(date).getDay();
    var r = state.routine[dow];
    var log = (state.logs[date] || {}).ex || {};
    var items = r.items.slice();
    Object.keys(log).forEach(function (id) {
      if (!items.some(function (i) { return i.id === id; }) && (validSets(log[id].sets).length || log[id].note)) {
        items.push({ id: id, sets: 0, reps: [], opt: false, hint: '', old: true });
      }
    });
    var h = backupLine();
    h += '<div class="card"><div class="row"><div><label for="t-date">Date</label><input id="t-date" type="date" data-k="date" value="' + date + '"></div>' +
      '<div><label for="t-day">Kaun sa routine</label><select id="t-day" data-k="day">' +
      '<option value="auto"' + (ui.day === null ? ' selected' : '') + '>Is date ka din (' + DAY_NAMES[parseDate(date).getDay()] + ')</option>' +
      WEEK_ORDER.map(function (d) { return '<option value="' + d + '"' + (ui.day === d ? ' selected' : '') + '>' + DAY_NAMES[d] + ' - ' + esc(state.routine[d].title) + '</option>'; }).join('') +
      '</select></div></div>' +
      (date !== todayStr() ? '<p class="row"><button class="small" data-act="gotoday">Aaj par wapas</button></p>' : '') + '</div>';
    h += '<h2>' + DAY_NAMES[dow] + ' - ' + esc(r.title) + '</h2>';
    h += '<p class="muted">' + fmtDate(date) + '</p>';

    if (dow === 1 && state.body[date] == null) {
      h += '<div class="card"><h3>Aaj ka body weight</h3><div class="row"><input id="bw-quick" type="text" inputmode="decimal" placeholder="kg" aria-label="Body weight kg">' +
        '<button class="primary fix" data-act="bwquick">Save</button></div></div>';
    } else if (dow === 1) {
      h += '<p class="muted">Body weight is date ka: ' + kg(state.body[date]) + '</p>';
    }

    if (!items.length) h += '<div class="card"><p>Is din ke routine mein koi exercise nahi (rest day). Upar se doosra routine chun sakte ho.</p></div>';

    items.forEach(function (it) {
      var e = log[it.id] || { sets: [], note: '' };
      var count = Math.max(it.sets, (e.sets || []).length);
      h += '<section class="card" data-card="' + esc(it.id) + '"><h3>' + esc(exName(it.id)) +
        (it.opt ? '<span class="badge">Optional</span>' : '') + '</h3>';
      if (!state.exercises[it.id]) h += '<input type="text" data-k="exname" data-ex="' + esc(it.id) + '" placeholder="Exercise ka naam likho" aria-label="Exercise ka naam">';
      var plan = it.reps.slice(0, it.sets).join(', ');
      h += '<p class="muted">' + (it.old ? 'Is din ke routine mein nahi hai, par log hua tha.' : 'Plan: ' + it.sets + ' set' + (plan ? ', reps ' + plan : '')) +
        (it.hint ? ' (' + esc(it.hint) + ')' : '') + (it.opt ? ' - skip kar sakte ho' : '') + '</p>';
      for (var i = 0; i < count; i++) {
        var s = (e.sets || [])[i] || {};
        var lt = lastTime(it.id, date, i);
        var ltxt = !lt ? 'Pichhli baar: abhi koi record nahi' : lt.none ? 'Pichhli baar (' + fmtDate(lt.date) + '): is set ka record nahi' : 'Pichhli baar: ' + setText(lt) + ' (' + fmtDate(lt.date) + ')';
        h += '<div class="set"><div class="inputs"><span class="sn">Set ' + (i + 1) + '</span>' +
          '<input type="text" inputmode="decimal" placeholder="kg" aria-label="Set ' + (i + 1) + ' weight kg" data-k="w" data-ex="' + esc(it.id) + '" data-i="' + i + '" value="' + (s.w != null ? s.w : '') + '">' +
          '<span>x</span>' +
          '<input type="text" inputmode="numeric" placeholder="' + (it.reps[i] || 'reps') + '" aria-label="Set ' + (i + 1) + ' reps" data-k="r" data-ex="' + esc(it.id) + '" data-i="' + i + '" value="' + (s.r != null ? s.r : '') + '"></div>' +
          '<div class="last"><span>' + ltxt + '</span>' +
          '<button class="small fix" data-act="same" data-ex="' + esc(it.id) + '" data-i="' + i + '"' + (lt && !lt.none ? '' : ' disabled') + '>Same as last time</button></div></div>';
      }
      h += '<p class="row"><button class="small" data-act="addset" data-ex="' + esc(it.id) + '">+ Ek set aur</button>' + videoBtn(state.exercises[it.id]) + '</p>';
      h += '<textarea data-k="note" data-ex="' + esc(it.id) + '" placeholder="Notes" aria-label="Notes">' + esc(e.note || '') + '</textarea></section>';
    });

    var mob = mobOf(r), mlog = (state.logs[date] || {}).mob || {};
    var mitems = mob.on ? mob.items.slice() : [];
    Object.keys(mlog).forEach(function (id) {
      if (mobDone(mlog[id]) && !mitems.some(function (m) { return m.id === id; })) mitems.push({ id: id, mode: mlog[id].unit || 'reps', old: true });
    });
    if (mob.on || mitems.length) {
      h += '<div class="card"><h3>Mobility</h3>';
      if (!mitems.length) h += '<p class="empty">Abhi koi mobility exercise nahi. Routine screen mein apni exercise jodo.</p>';
      mitems.forEach(function (m) {
        var en = mlog[m.id] || {}, unit = en.unit || m.mode;
        var lm = null, hh = mobHistory(m.id);
        for (var q = hh.length - 1; q >= 0; q--) if (hh[q].date < date) { lm = hh[q]; break; }
        h += '<div class="set"><label class="check"><input type="checkbox" data-k="mobtick" data-ex="' + esc(m.id) + '" data-unit="' + m.mode + '"' + (en.done ? ' checked' : '') + '> ' + esc(exName(m.id)) + '</label>' +
          '<div class="inputs" style="grid-template-columns:1fr 70px"><input type="text" inputmode="decimal" placeholder="' + UNITS[unit] + ' (optional)" aria-label="' + esc(exName(m.id)) + ' ' + UNITS[unit] + '" data-k="mobval" data-ex="' + esc(m.id) + '" data-unit="' + m.mode + '" value="' + (en.val != null ? en.val : '') + '"><span class="muted">' + (unit === 'reps' ? 'reps' : unit) + '</span></div>' +
          '<div class="last"><span>' + (lm ? 'Pichhli baar: ' + mobText(lm.en) + ' (' + fmtDate(lm.date) + ')' : 'Pichhli baar: abhi koi record nahi') + '</span>' + videoBtn(state.exercises[m.id]) + '</div></div>';
      });
      h += '</div>';
    }

    if (r.extras.length) {
      var ex = (state.logs[date] || {}).extras || {};
      h += '<div class="card"><h3>Extra</h3>' + r.extras.map(function (n) {
        return '<label class="check"><input type="checkbox" data-k="extra" data-name="' + esc(n) + '"' + (ex[n] ? ' checked' : '') + '> ' + esc(n) + '</label>';
      }).join('') + '</div>';
    }

    var st = dayStats(date), done = (state.logs[date] || {}).done;
    h += '<div class="card"><p id="live"><b>' + st.sets + '</b> set, volume <b>' + r2(st.volume) + ' kg</b></p>' +
      (done ? '<p class="muted">Workout done ho chuka: ' + done.sets + ' set, volume ' + r2(done.volume) + ' kg</p>' : '') +
      '<button class="primary" style="width:100%" data-act="done">Workout done</button></div>';
    return h;
  }

  function ensureLog(date) {
    if (!state.logs[date]) state.logs[date] = { ex: {}, extras: {}, done: null };
    var l = state.logs[date];
    l.ex = l.ex || {}; l.extras = l.extras || {};
    return l;
  }
  function ensureEx(l, id) {
    if (!l.ex[id]) l.ex[id] = { sets: [], note: '' };
    return l.ex[id];
  }
  function ensureMob(date, id, unit) {
    var l = ensureLog(date); l.mob = l.mob || {};
    if (!l.mob[id]) l.mob[id] = { done: false, val: null, unit: unit };
    return l.mob[id];
  }
  function updateLive() {
    var el = document.getElementById('live'); if (!el) return;
    var st = dayStats(ui.date);
    el.innerHTML = '<b>' + st.sets + '</b> set, volume <b>' + r2(st.volume) + ' kg</b>';
  }

  // ----- Body weight -----
  function viewBody() {
    var dates = Object.keys(state.body).sort();
    var pts = dates.map(function (d) { return { t: diffDays('2000-01-01', d), y: state.body[d], label: fmtDate(d) }; });
    var h = '<h2>Body weight</h2><div class="card"><div class="row"><div><label for="bw-date">Date</label><input id="bw-date" type="date" value="' + todayStr() + '"></div>' +
      '<div><label for="bw-kg">Weight (kg)</label><input id="bw-kg" type="text" inputmode="decimal"></div></div>' +
      '<p class="row"><button class="primary" data-act="savebw">Save</button></p>' +
      '<p class="muted">Us date ki entry pehle se ho to badal jaati hai.</p></div>';
    var s = state.settings;
    h += '<div class="card"><div class="stat"><span>Start weight</span><b>' + kg(s.start) + '</b></div>' +
      '<div class="stat"><span>Target weight</span><b>' + kg(s.target) + '</b></div>';
    if (dates.length) {
      var last = state.body[dates[dates.length - 1]], ch = r2(last - s.start);
      h += '<div class="stat"><span>Abhi (' + fmtDate(dates[dates.length - 1]) + ')</span><b>' + kg(last) + '</b></div>' +
        '<div class="stat"><span>Start se change</span><b>' + (ch > 0 ? '+' : '') + ch + ' kg</b></div>' +
        '<div class="stat"><span>Target tak baaki</span><b>' + (Math.abs(last - s.target) < 0.005 ? 'Target par' : kg(Math.abs(last - s.target))) + '</b></div>';
    } else h += '<p class="empty">Abhi koi body weight entry nahi.</p>';
    h += '</div><div class="card"><h3>Chart</h3>' + lineChart(pts, { target: s.target }) + '</div>';
    if (dates.length) {
      h += '<div class="card"><h3>Saari entries</h3>' + dates.slice().reverse().map(function (d) {
        return '<div class="stat"><span>' + fmtDate(d) + '</span><span><b>' + kg(state.body[d]) + '</b> <button class="small" data-act="delbw" data-d="' + d + '" aria-label="Entry hatao ' + fmtDate(d) + '">Hatao</button></span></div>';
      }).join('') + '</div>';
    }
    return h;
  }

  // ----- Progress -----
  function viewProgress() {
    var ws = weekStart(todayStr()), tw = weekStats(ws), lw = weekStats(addDays(ws, -7));
    var h = '<h2>Progress</h2><div class="card"><h3>Hafta (Monday se Sunday)</h3>' +
      '<div class="stat"><span></span><b>Is hafte | Pichhle hafte</b></div>' +
      '<div class="stat"><span>Workout (din)</span><b>' + tw.workouts + ' | ' + lw.workouts + '</b></div>' +
      '<div class="stat"><span>Total volume</span><b>' + r2(tw.volume) + ' | ' + r2(lw.volume) + ' kg</b></div></div>';
    var ids = allExerciseIds().sort(function (a, b) { return exName(a).localeCompare(exName(b)); });
    var mids = mobAllIds().sort(function (a, b) { return exName(a).localeCompare(exName(b)); });
    if (mids.length) {
      h += '<div class="card"><h3>Mobility</h3>' + mids.map(function (id) {
        var hh = mobHistory(id), lastE = hh[hh.length - 1];
        return '<div class="stat"><span>' + esc(exName(id)) + '</span><b>' + hh.length + ' din | aakhri: ' + fmtDate(lastE.date) + ' (' + mobText(lastE.en) + ')</b></div>';
      }).join('') + '</div>';
    }
    if (!ids.length) return h + '<p class="empty">Abhi koi workout log nahi hai, isliye charts khali hain.</p>';
    h += '<h3>Har exercise</h3>';
    ids.forEach(function (id) {
      var hist = history(id), bs = bestSet(hist), weeks = {};
      hist.forEach(function (e) { var w = weekStart(e.date); weeks[w] = Math.max(weeks[w] || 0, topWeight(e)); });
      var pts = Object.keys(weeks).sort().map(function (w) { return { t: diffDays('2000-01-01', w), y: weeks[w], label: fmtDate(w) }; });
      h += '<details class="card" data-id="' + esc(id) + '"' + (ui.openDetails[id] ? ' open' : '') + '><summary>' + esc(exName(id)) +
        '<span>Best weight ' + kg(bestWeight(hist)) + ' | Best set ' + setText(bs) + '</span></summary>' +
        '<p class="muted">Har hafte ka top set weight (hafte ki shuruaat ki date)</p>' + lineChart(pts, {}) + '<p>' + videoBtn(state.exercises[id]) + '</p></details>';
    });
    return h;
  }

  // ----- Ruka hua -----
  function stalledList() {
    var today = todayStr(), out = [];
    allExerciseIds().forEach(function (id) {
      var hist = history(id);
      if (hist.length < 2) return;
      var M = bestWeight(hist);
      if (!(M > 0)) return;
      var first = hist.filter(function (e) { return topWeight(e) === M; })[0].date;
      var days = diffDays(first, today);
      if (days >= 28) out.push({ id: id, top: M, since: first, days: days, last: hist[hist.length - 1].date });
    });
    return out.sort(function (a, b) { return b.days - a.days; });
  }
  function viewStalled() {
    var list = stalledList();
    var h = '<h2>Ruka hua</h2><p class="muted">Jin exercise ka top weight 4 hafte ya zyada se nahi badha.</p>';
    if (!list.length) return h + '<p class="empty">Abhi koi exercise is list mein nahi hai.</p>';
    return h + list.map(function (s) {
      return '<div class="card"><h3>' + esc(exName(s.id)) + '</h3>' +
        '<div class="stat"><span>Top weight</span><b>' + kg(s.top) + '</b></div>' +
        '<div class="stat"><span>Is weight par pehli baar</span><b>' + fmtDate(s.since) + '</b></div>' +
        '<div class="stat"><span>Kitne hafte se</span><b>' + Math.floor(s.days / 7) + ' hafte</b></div>' +
        '<div class="stat"><span>Aakhri log</span><b>' + fmtDate(s.last) + '</b></div></div>';
    }).join('');
  }

  // ----- Records -----
  function viewRecords() {
    var recs = [];
    allExerciseIds().forEach(function (id) {
      var pw = null, pv = null;
      history(id).forEach(function (e) {
        var vs = validSets(e.raw), dw = topWeight(e), best = bestSet([e]);
        if (pw !== null && dw > pw) recs.push({ date: e.date, id: id, text: 'Naya max weight: ' + kg(dw) + ' (pehle ' + kg(pw) + ')' });
        if (pv !== null && setVol(best) > pv && best.w > 0) recs.push({ date: e.date, id: id, text: 'Naya best set: ' + setText(best) + ' (pehle ' + r2(pv) + ' kg volume)' });
        pw = pw === null ? dw : Math.max(pw, dw);
        pv = pv === null ? setVol(best) : Math.max(pv, setVol(best));
      });
    });
    recs.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var h = '<h2>Records</h2><p class="muted">Kisi exercise ka pehla log record nahi ginta, wo shuruaati number hai.</p>';
    if (!recs.length) return h + '<p class="empty">Abhi koi record nahi.</p>';
    return h + recs.map(function (r) {
      return '<div class="card"><h3>' + esc(exName(r.id)) + '</h3><p>' + esc(r.text) + '</p><p class="muted">' + fmtDate(r.date) + '</p></div>';
    }).join('');
  }

  // ----- Routine -----
  function viewRoutine() {
    var d = ui.rday, r = state.routine[d];
    var h = '<h2>Routine</h2><div class="tabs">' + WEEK_ORDER.map(function (x) {
      return '<button class="' + (x === d ? 'on' : '') + '" data-act="rtab" data-d="' + x + '">' + DAY_NAMES[x].slice(0, 3) + '</button>';
    }).join('') + '</div>';
    h += '<p class="muted">Exercise hatane ya naam badalne se purane logs nahi jaate. Naam badlo to wo exercise har din ke routine mein naye naam se dikhegi.</p>';
    h += '<div class="card"><label for="r-title">' + DAY_NAMES[d] + ' ka naam</label><input id="r-title" type="text" data-r="title" value="' + esc(r.title) + '">' +
      '<label for="r-extras">Extra (comma se alag, jaise Abs, Forearms)</label><input id="r-extras" type="text" data-r="extras" value="' + esc(r.extras.join(', ')) + '"></div>';
    r.items.forEach(function (it, idx) {
      h += '<div class="card" data-idx="' + idx + '"><div class="row"><span>' + videoBtn(state.exercises[it.id]) + '</span></div><label for="n' + idx + '">Exercise ka naam</label>' +
        '<input id="n' + idx + '" type="text" data-r="name" placeholder="Naam likho" value="' + esc(state.exercises[it.id] || '') + '">' +
        '<div class="row"><div><label for="s' + idx + '">Sets</label><input id="s' + idx + '" type="text" inputmode="numeric" data-r="sets" value="' + it.sets + '"></div>' +
        '<div><label for="p' + idx + '">Planned reps (comma se)</label><input id="p' + idx + '" type="text" data-r="reps" value="' + esc(it.reps.slice(0, it.sets).join(', ')) + '"></div></div>' +
        '<label for="h' + idx + '">Chhota note (optional)</label><input id="h' + idx + '" type="text" data-r="hint" value="' + esc(it.hint) + '">' +
        '<label class="check"><input type="checkbox" data-r="opt"' + (it.opt ? ' checked' : '') + '> Optional (skip karna missed nahi ginta)</label>' +
        '<div class="row"><button class="small" data-act="rup" data-idx="' + idx + '"' + (idx === 0 ? ' disabled' : '') + '>Upar</button>' +
        '<button class="small" data-act="rdown" data-idx="' + idx + '"' + (idx === r.items.length - 1 ? ' disabled' : '') + '>Neeche</button>' +
        '<button class="small danger" data-act="rdel" data-idx="' + idx + '">Routine se hatao</button></div></div>';
    });
    var mob = mobOf(r);
    h += '<div class="card"><h3>Mobility</h3><label class="check"><input type="checkbox" data-r="mobon"' + (mob.on ? ' checked' : '') + '> Is din mobility chalu rakho</label>';
    mob.items.forEach(function (m, mi) {
      h += '<div class="card" data-midx="' + mi + '"><div class="row"><span>' + videoBtn(state.exercises[m.id]) + '</span></div>' +
        '<label for="mn' + mi + '">Mobility exercise ka naam</label><input id="mn' + mi + '" type="text" data-r="mname" value="' + esc(state.exercises[m.id] || '') + '">' +
        '<label for="mm' + mi + '">Kaise log karoge</label><select id="mm' + mi + '" data-r="mmode">' +
        Object.keys(UNITS).map(function (u) { return '<option value="' + u + '"' + (m.mode === u ? ' selected' : '') + '>' + UNITS[u] + '</option>'; }).join('') + '</select>' +
        '<p class="row"><button class="small danger" data-act="mdel" data-idx="' + mi + '">Mobility se hatao</button></p></div>';
    });
    h += '<label for="m-add">Nayi mobility exercise ka naam</label><input id="m-add" type="text" autocomplete="off">' +
      '<label for="m-mode">Kaise log karoge</label><select id="m-mode">' + Object.keys(UNITS).map(function (u) { return '<option value="' + u + '">' + UNITS[u] + '</option>'; }).join('') + '</select>' +
      '<p class="row"><button data-act="madd">Mobility jodo</button></p></div>';
    h += '<div class="card"><h3>Exercise jodo</h3><label for="r-add">Naam (purana naam likhoge to purani history judegi)</label>' +
      '<input id="r-add" type="text" list="ex-names" autocomplete="off"><datalist id="ex-names">' +
      Object.keys(state.exercises).filter(function (id) { return state.exercises[id]; }).map(function (id) { return '<option value="' + esc(state.exercises[id]) + '">'; }).join('') +
      '</datalist><p class="row"><button class="primary" data-act="radd">Jodo</button></p></div>';
    return h;
  }

  function onRoutineChange(t) {
    var r = state.routine[ui.rday], f = t.dataset.r;
    if (f === 'title') { r.title = t.value.trim() || DAY_NAMES[ui.rday]; save(); return; }
    if (f === 'extras') { r.extras = t.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); save(); return; }
    if (f === 'mobon') { mobOf(r).on = t.checked; save(); render(); return; }
    var mc = t.closest('[data-midx]');
    if (mc) {
      var m = mobOf(r).items[+mc.dataset.midx];
      if (f === 'mname') state.exercises[m.id] = t.value.trim() || state.exercises[m.id];
      else if (f === 'mmode') m.mode = t.value;
      save(); render(); return;
    }
    var card = t.closest('[data-idx]'); if (!card) return;
    var it = r.items[+card.dataset.idx];
    if (f === 'name') state.exercises[it.id] = t.value.trim();
    else if (f === 'sets') { var n = Math.round(num(t.value) || 0); it.sets = Math.min(Math.max(n, 1), 12); }
    else if (f === 'reps') it.reps = t.value.split(/[,\s]+/).map(num).filter(function (x) { return x != null; });
    else if (f === 'hint') it.hint = t.value.trim();
    else if (f === 'opt') it.opt = t.checked;
    save(); render();
  }

  // ----- History -----
  function viewHistory() {
    var dates = Object.keys(state.logs).filter(function (d) {
      var l = state.logs[d];
      return dayStats(d).sets || dayMobCount(d) || Object.keys(l.extras || {}).some(function (k) { return l.extras[k]; }) ||
        Object.keys(l.ex || {}).some(function (id) { return l.ex[id].note; });
    }).sort().reverse();
    var h = '<h2>History</h2><p class="muted">Kisi din par dabao, wo din Aaj screen mein khulega aur wahin edit kar sakte ho.</p>';
    if (!dates.length) return h + '<p class="empty">Abhi koi workout log nahi hai.</p>';
    return h + dates.map(function (d) {
      var st = dayStats(d), dow = parseDate(d).getDay();
      return '<button class="list-btn" data-act="openday" data-d="' + d + '">' + fmtDate(d) + ' - ' + DAY_NAMES[dow] +
        '<small>' + st.sets + ' set, volume ' + r2(st.volume) + ' kg' + (dayMobCount(d) ? ' | Mobility: ' + dayMobCount(d) : '') + (state.logs[d].done ? ' | Workout done' : '') + '</small></button>';
    }).join('');
  }

  // ----- Backup -----
  function viewBackup() {
    var lb = state.settings.lastBackup;
    return '<h2>Backup aur Settings</h2>' + backupLine() +
      '<div class="card"><h3>Backup</h3><p class="muted">Aakhri backup: ' + (lb ? fmtDate(lb) : 'abhi tak nahi') + '</p>' +
      '<p class="muted">Data sirf is browser mein hai. Browser data saaf karoge ya phone badloge to backup ke bina data jayega.</p>' +
      '<p><button class="primary" style="width:100%" data-act="export">Backup download</button></p>' +
      '<label for="imp">Backup se wapas laao (JSON file chuno)</label><input id="imp" type="file" accept=".json,application/json" data-k="import"></div>' +
      '<div class="card"><h3>Body weight settings</h3>' +
      '<label for="st-start">Start body weight (kg)</label><input id="st-start" type="text" inputmode="decimal" value="' + state.settings.start + '">' +
      '<label for="st-target">Target body weight (kg)</label><input id="st-target" type="text" inputmode="decimal" value="' + state.settings.target + '">' +
      '<p><button data-act="savesettings">Settings save karo</button></p></div>';
  }

  function doExport() {
    state.settings.lastBackup = todayStr(); save();
    var payload = { app: 'gym-log', version: 1, exported: new Date().toISOString(), data: state };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gym-log-backup-' + todayStr() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast('Backup download ho gaya.'); render();
  }
  function doImport(file) {
    if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      var p;
      try { p = JSON.parse(rd.result); } catch (e) { toast('Ye file sahi backup nahi hai.'); return; }
      var d = p && p.app === 'gym-log' ? p.data : null;
      if (!d || typeof d.logs !== 'object' || typeof d.routine !== 'object' || typeof d.exercises !== 'object') { toast('Ye file Gym Log ka backup nahi lagti.'); return; }
      if (!confirm('Dhyan do: ye abhi ka saara data hata kar backup ka data daal dega. Pakka wapas laana hai?')) return;
      state = normalize(d); save(); render(); toast('Backup wapas aa gaya.');
    };
    rd.readAsText(file);
  }

  // ---------- events ----------
  var actions = {
    setup: function () {
      var a = num(document.getElementById('s-start').value), b = num(document.getElementById('s-target').value);
      if (!(a > 0) || !(b > 0)) { toast('Dono jagah sahi kg likho.'); return; }
      state.settings.start = a; state.settings.target = b; save(); render();
    },
    savesettings: function () {
      var a = num(document.getElementById('st-start').value), b = num(document.getElementById('st-target').value);
      if (!(a > 0) || !(b > 0)) { toast('Dono jagah sahi kg likho.'); return; }
      state.settings.start = a; state.settings.target = b; save(); toast('Settings save ho gayi.'); render();
    },
    gotoday: function () { ui.date = todayStr(); ui.day = null; render(); },
    same: function (b) {
      var id = b.dataset.ex, i = +b.dataset.i, lt = lastTime(id, ui.date, i);
      if (!lt || lt.none) return;
      var e = ensureEx(ensureLog(ui.date), id);
      while (e.sets.length <= i) e.sets.push({ w: null, r: null });
      e.sets[i] = { w: lt.w, r: lt.r };
      save(); render();
    },
    addset: function (b) {
      var e = ensureEx(ensureLog(ui.date), b.dataset.ex);
      var it = state.routine[ui.day !== null ? ui.day : parseDate(ui.date).getDay()].items.filter(function (x) { return x.id === b.dataset.ex; })[0];
      var n = Math.max(it ? it.sets : 0, e.sets.length);
      while (e.sets.length < n + 1) e.sets.push({ w: null, r: null });
      save(); render();
    },
    done: function () {
      var st = dayStats(ui.date);
      if (!st.sets) { toast('Pehle kam se kam ek set (reps ke saath) likho.'); return; }
      ensureLog(ui.date).done = { sets: st.sets, volume: st.volume, at: Date.now() };
      save(); render(); toast('Workout done: ' + st.sets + ' set, volume ' + r2(st.volume) + ' kg');
    },
    bwquick: function () {
      var v = num(document.getElementById('bw-quick').value);
      if (!(v > 0)) { toast('Sahi kg likho.'); return; }
      state.body[ui.date] = v; save(); render(); toast('Body weight save ho gaya.');
    },
    savebw: function () {
      var d = document.getElementById('bw-date').value, v = num(document.getElementById('bw-kg').value);
      if (!d || !(v > 0)) { toast('Date aur sahi kg likho.'); return; }
      state.body[d] = v; save(); render(); toast('Save ho gaya.');
    },
    delbw: function (b) {
      if (!confirm('Ye body weight entry hatani hai? (' + fmtDate(b.dataset.d) + ')')) return;
      delete state.body[b.dataset.d]; save(); render();
    },
    rtab: function (b) { ui.rday = +b.dataset.d; render(); },
    rup: function (b) { moveItem(+b.dataset.idx, -1); },
    rdown: function (b) { moveItem(+b.dataset.idx, 1); },
    rdel: function (b) {
      var r = state.routine[ui.rday], it = r.items[+b.dataset.idx];
      if (!confirm('"' + exName(it.id) + '" is din ke routine se hatani hai? Purane logs safe rahenge.')) return;
      r.items.splice(+b.dataset.idx, 1); save(); render();
    },
    radd: function () {
      var name = document.getElementById('r-add').value.trim();
      if (!name) { toast('Pehle naam likho.'); return; }
      var id = Object.keys(state.exercises).filter(function (k) { return (state.exercises[k] || '').toLowerCase() === name.toLowerCase(); })[0];
      if (!id) {
        id = slug(name); var base = id, n = 2;
        while (id in state.exercises) id = base + '-' + (n++);
        state.exercises[id] = name;
      }
      state.routine[ui.rday].items.push({ id: id, sets: 3, reps: [15, 12, 10], opt: false, hint: '' });
      save(); render();
    },
    mdel: function (b) {
      var m = mobOf(state.routine[ui.rday]);
      if (!confirm('Is mobility exercise ko is din se hatana hai? Purana record safe rahega.')) return;
      m.items.splice(+b.dataset.idx, 1); save(); render();
    },
    madd: function () {
      var name = document.getElementById('m-add').value.trim(), mode = document.getElementById('m-mode').value;
      if (!name) { toast('Pehle naam likho.'); return; }
      var id = Object.keys(state.exercises).filter(function (k) { return k.indexOf('mob-') === 0 && (state.exercises[k] || '').toLowerCase() === name.toLowerCase(); })[0];
      if (!id) {
        var base = 'mob-' + slug(name), n = 2; id = base;
        while (id in state.exercises) id = base + '-' + (n++);
        state.exercises[id] = name;
      }
      var m = mobOf(state.routine[ui.rday]);
      if (m.items.some(function (x) { return x.id === id; })) { toast('Ye pehle se jodi hui hai.'); return; }
      m.items.push({ id: id, mode: mode }); m.on = true; save(); render();
    },
    openday: function (b) { ui.date = b.dataset.d; ui.day = null; location.hash = '#today'; },
    export: doExport
  };
  function moveItem(i, dir) {
    var items = state.routine[ui.rday].items, j = i + dir;
    if (j < 0 || j >= items.length) return;
    var t = items[i]; items[i] = items[j]; items[j] = t; save(); render();
  }

  main.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (b && !b.disabled && actions[b.dataset.act]) actions[b.dataset.act](b);
  });
  // Typing: sirf data save karo, poora screen dobara mat banao (cursor na hile).
  main.addEventListener('input', function (e) {
    var t = e.target, k = t.dataset.k;
    if (ui.view !== 'today' || !k || k === 'date' || k === 'day' || k === 'extra' || k === 'mobtick') return;
    if (k === 'mobval') { var me = ensureMob(ui.date, t.dataset.ex, t.dataset.unit); me.val = num(t.value); me.unit = t.dataset.unit; save(); return; }
    if (k === 'exname') { state.exercises[t.dataset.ex] = t.value.trim(); save(); return; }
    var e2 = ensureEx(ensureLog(ui.date), t.dataset.ex);
    if (k === 'note') e2.note = t.value;
    else {
      var i = +t.dataset.i;
      while (e2.sets.length <= i) e2.sets.push({ w: null, r: null });
      e2.sets[i][k] = num(t.value);
    }
    save(); updateLive();
  });
  main.addEventListener('change', function (e) {
    var t = e.target, k = t.dataset.k;
    if (t.dataset.r !== undefined && ui.view === 'routine') { onRoutineChange(t); return; }
    if (k === 'date') { if (t.value) { ui.date = t.value; render(); } }
    else if (k === 'day') { ui.day = t.value === 'auto' ? null : +t.value; render(); }
    else if (k === 'mobtick') { var mt = ensureMob(ui.date, t.dataset.ex, t.dataset.unit); mt.done = t.checked; mt.unit = t.dataset.unit; save(); }
    else if (k === 'extra') { ensureLog(ui.date).extras[t.dataset.name] = t.checked; save(); }
    else if (k === 'import') { doImport(t.files[0]); t.value = ''; }
    else if (k === 'exname') render();
  });
  main.addEventListener('toggle', function (e) {
    var d = e.target; if (d.tagName === 'DETAILS' && d.dataset.id) ui.openDetails[d.dataset.id] = d.open;
  }, true);
  window.addEventListener('hashchange', render);

  render();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
})();
