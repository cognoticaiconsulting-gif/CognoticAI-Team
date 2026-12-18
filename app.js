/* Cognotic Team — app screens */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var root = document.getElementById('app');
  var S = { d: null, tab: 'home', sub: {}, busy: 0, adm: { month: null } };

  // ---------- helpers ----------
  function h(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function money(v, cur) {
    cur = cur || (S.d && S.d.entity.currency) || 'INR';
    try { return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(num(v)); } catch (e) { return cur + ' ' + num(v).toFixed(2); }
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function fd(s) { if (!s) return ''; var p = s.slice(0, 10).split('-'); return +p[2] + ' ' + MON[+p[1] - 1] + (p[0] !== (S.d ? S.d.today.slice(0, 4) : '') ? ' ' + p[0] : ''); }
  function fdw(s) { var d = new Date(s + 'T00:00:00'); return DAY[d.getDay()] + ', ' + fd(s); }
  function fm(m) { if (!m) return ''; var p = m.split('-'); return MON[+p[1] - 1] + ' ' + p[0]; }
  function hm(mins) { mins = Math.round(num(mins)); return Math.floor(mins / 60) + 'h ' + ('0' + mins % 60).slice(-2) + 'm'; }
  function initials(n) { return String(n || '?').replace(/\(.*?\)/g, '').replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
  function chip(st) { return '<span class="chip ' + String(st).replace(/\s/g, '') + '">' + h(st) + '</span>'; }
  function ent(code) { return '<span class="chip ent">' + h(code) + '</span>'; }
  function opts(list, sel) { return list.map(function (o) { var v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o; return '<option value="' + h(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + h(l) + '</option>'; }).join(''); }
  function entOpts(sel, withAll) { var l = S.d.settings.entities.map(function (e) { return { v: e.code, l: e.code + ' · ' + e.name }; }); if (withAll) l.unshift({ v: 'ALL', l: 'All entities' }); return opts(l, sel); }
  function empOpts(sel) { return opts([{ v: '', l: 'Choose employee…' }].concat(S.d.admin.employees.filter(function (e) { return e.status !== 'inactive'; }).map(function (e) { return { v: e.id, l: e.name + ' (' + e.id + ')' }; })), sel); }
  function projName(id) { var all = (S.d.admin && S.d.admin.allProjects) || S.d.projects; var p = all.filter(function (x) { return x.id === id; })[0]; return p ? p.name : 'Project'; }
  function leaveName(code) { var t = S.d.settings.leaveTypes.filter(function (x) { return x.code === code; })[0]; return t ? t.name : code; }
  function pctClass(p) { return p >= 100 ? 'good' : p >= 75 ? 'mid' : 'low'; }
  function pctColor(p) { return p >= 100 ? 'var(--ok)' : p >= 75 ? '#f0a020' : 'var(--bad)'; }
  function empty(t) { return '<div class="empty">' + h(t) + '</div>'; }
  function field(label, inner) { return '<div class="f"><label class="lbl">' + h(label) + '</label>' + inner + '</div>'; }
  function mapLink(lat, lng) { return lat ? '<a class="tiny" target="_blank" rel="noopener" href="https://maps.google.com/?q=' + encodeURIComponent(lat + ',' + lng) + '">📍 map</a>' : ''; }

  function toast(msg, err) {
    var old = document.querySelectorAll('.toast'); for (var i = 0; i < old.length; i++) old[i].remove();
    var t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, err ? 4200 : 2400);
  }
  function busy(on) {
    S.busy += on ? 1 : -1;
    var l = $('#loading');
    if (S.busy > 0 && !l) { l = document.createElement('div'); l.id = 'loading'; l.className = 'loading'; l.innerHTML = '<i></i>'; document.body.appendChild(l); }
    if (S.busy <= 0 && l) { S.busy = 0; l.remove(); }
  }

  function act(action, data, okMsg) {
    busy(true);
    return Api.call(action, data).then(function (d) {
      busy(false);
      if (d && d.me) { S.d = d; render(); }
      if (okMsg) toast(okMsg);
      return d;
    }, function (e) {
      busy(false);
      e._shown = true;
      if (e.auth && !Api.demo) { showLogin(e.message); return Promise.reject(e); }
      toast(e.message || 'Something went wrong', true);
      return Promise.reject(e);
    });
  }

  // ---------- icons ----------
  var IC = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>',
    time: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    leave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/></svg>',
    me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1.4-4.4A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.6-2-1-1 .8a3.6 3.6 0 0 1-1.7-1.7l.8-1-1-2L9 9.5Z" fill="currentColor" stroke="none"/></svg>',
    admin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>'
  };

  // ---------- login ----------
  function showLogin(err) {
    root.innerHTML = '<div class="login"><img class="logo" src="assets/logo-full.png" alt="Cognotic AI">' +
      '<h1>Team workspace</h1><p>Attendance, timesheets, leave, pay and performance in one place. Sign in with the Google account your admin registered.</p>' +
      '<div id="gbtn" class="gbtn"></div>' + (err ? '<div class="err">' + h(err) + '</div>' : '') +
      '<small>Your data stays in the company\'s private Google account.</small></div>';
    if (!(window.APP_CONFIG || {}).GOOGLE_CLIENT_ID) { $('#gbtn').innerHTML = '<div class="err">Google Client ID is missing in config.js.</div>'; return; }
    Api.renderButton($('#gbtn'));
  }

  // ---------- shell ----------
  function render() {
    var d = S.d; if (!d) return;
    var pend = d.admin ? d.admin.pending.leaves.length + d.admin.pending.timesheets.length + d.admin.pending.expenses.length : 0;
    var tabs = [['home', 'Home'], ['time', 'Time'], ['leave', 'Leave'], ['me', 'Me']];
    if (d.isAdmin) tabs.push(['admin', 'Admin']);
    var scrollY = window.scrollY, keepScroll = S._lastTab === S.tab; S._lastTab = S.tab;
    root.innerHTML =
      (Api.demo ? demoBar() : '') +
      '<header class="top"><img src="assets/mark.png" alt=""><div><div class="t1">' + h(d.settings.companyName) + '</div><div class="t2">' + h(d.entity.name) + ' · ' + h(d.me.id) + '</div></div><div class="sp"></div>' +
      '<div class="avatar" data-act="profile" title="' + h(d.me.name) + '">' + h(initials(d.me.name)) + '</div></header>' +
      '<main id="main">' + (VIEWS[S.tab] || VIEWS.home)() + '</main>' +
      '<button class="fab" data-act="help" aria-label="Helpline chat on WhatsApp">' + IC.chat + '<span>Help</span></button>' +
      '<nav class="nav">' + tabs.map(function (t) {
        return '<button data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' : '') + '">' + IC[t[0]] + '<span>' + t[1] + '</span>' + (t[0] === 'admin' && pend ? '<span class="badge">' + pend + '</span>' : '') + '</button>';
      }).join('') + '</nav>';
    if (keepScroll) window.scrollTo(0, scrollY); else window.scrollTo(0, 0);
    startTimer();
  }

  function demoBar() {
    return '<div class="demo-bar"><b>Demo</b> viewing as <select id="demoUser">' + opts(Demo.users.map(function (u) { return { v: u.email, l: u.label }; }), Api.demoUser()) + '</select>' +
      '<button data-act="outbox">Emails (' + Demo.outbox.length + ')</button><button data-act="demoReset">Reset</button></div>';
  }

  var timer = null;
  function startTimer() {
    clearInterval(timer);
    var el = $('#timer'); if (!el || !S.d.openSession) return;
    var p = S.d.openSession.in.split(' '), t = p[1].split(':');
    var start = new Date(p[0] + 'T00:00:00'); start.setHours(+t[0], +t[1], 0, 0);
    var tick = function () { var s = Math.max(0, Math.floor((Date.now() - start.getTime()) / 1000)); el.textContent = ('0' + Math.floor(s / 3600)).slice(-2) + ':' + ('0' + Math.floor(s % 3600 / 60)).slice(-2) + ':' + ('0' + s % 60).slice(-2); };
    tick(); timer = setInterval(tick, 1000);
  }

  function seg(key, items, def) {
    var cur = S.sub[key] || def;
    return '<div class="seg">' + items.map(function (i) { return '<button data-seg="' + key + '" data-v="' + i[0] + '" class="' + (cur === i[0] ? 'on' : '') + '">' + h(i[1]) + (i[2] ? '<span class="n">' + i[2] + '</span>' : '') + '</button>'; }).join('') + '</div>';
  }
  function cur(key, def) { return S.sub[key] || def; }

  // ---------- views ----------
  var VIEWS = {};

  VIEWS.home = function () {
    var d = S.d, hr = +d.now.slice(0, 2);
    var greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    var todayMins = d.attendance.filter(function (a) { return a.date === d.today && a.minutes; }).reduce(function (s, a) { return s + num(a.minutes); }, 0);
    var open = d.openSession;
    var holToday = d.holidays.filter(function (x) { return x.date === d.today; })[0];
    var leaveToday = d.leaves.filter(function (l) { return l.status === 'approved' && l.from <= d.today && l.to >= d.today; })[0];
    var html = '<div class="clock"><div class="hello">' + greet + ' · ' + fdw(d.today) + '</div><div class="name">' + h(d.me.name.split(' ')[0]) + '</div>';
    if (open) html += '<div class="timer" id="timer">00:00:00</div><div class="since">Clocked in at ' + h(open.in.slice(11)) + (todayMins ? ' · earlier today ' + hm(todayMins) : '') + '</div><button class="btn-clock out" data-act="clockOut">Clock out</button>';
    else html += '<div class="timer">' + (todayMins ? hm(todayMins) : '--:--') + '</div><div class="since">' + (holToday ? '🎉 Holiday: ' + h(holToday.name) : leaveToday ? 'You are on leave today' : todayMins ? 'Worked today' : 'Not clocked in yet') + '</div><button class="btn-clock in" data-act="clockIn">' + (todayMins ? 'Clock in again' : 'Clock in') + '</button>';
    html += '<div class="loc">📍 Your location is saved when you clock in and out.</div></div>';

    var cl = d.balances.filter(function (b) { return b.limited; });
    var openTasks = d.tasks.filter(function (t) { return t.status !== 'done'; });
    var pendingMine = d.timesheets.filter(function (t) { return t.status === 'pending'; }).length + d.leaves.filter(function (l) { return l.status === 'pending'; }).length + d.expenses.filter(function (x) { return x.status === 'pending'; }).length;
    var lastPerf = d.performance[0];
    html += '<div class="grid3">' +
      '<div class="stat click" data-go="leave"><div class="v">' + (cl.length ? cl.reduce(function (s, b) { return s + b.available; }, 0) : 0) + '</div><div class="l">Leave days left</div></div>' +
      '<div class="stat click" data-go="me:tasks"><div class="v">' + openTasks.length + '</div><div class="l">Open tasks</div></div>' +
      '<div class="stat click" data-go="me:perf"><div class="v">' + (lastPerf ? Math.round(num(lastPerf.achieved) / num(lastPerf.target) * 100) + '%' : '—') + '</div><div class="l">' + (lastPerf ? 'Target ' + fm(lastPerf.month).split(' ')[0] : 'Performance') + '</div></div></div>';
    var appliedIds = d.applications.filter(function (a) { return a.kind === 'apply' && a.status !== 'withdrawn'; }).map(function (a) { return a.jobId; });
    var newJobs = d.jobs.filter(function (j) { return appliedIds.indexOf(j.id) < 0; });
    if (newJobs.length) html += '<div class="home-jobs" data-go="me:jobs"><div class="grow"><div>' + newJobs.length + ' internal job opening' + (newJobs.length > 1 ? 's' : '') + '</div><div>' + h(newJobs[0].title) + (newJobs.length > 1 ? ' and more' : '') + ' · apply or refer a friend</div></div><span class="btn sm">View</span></div>';
    if (pendingMine) html += '<div class="card flat small" style="margin-top:12px">⏳ You have <b>' + pendingMine + '</b> item(s) waiting for approval.</div>';
    if (d.isAdmin) {
      var p = d.admin.pending, n = p.leaves.length + p.timesheets.length + p.expenses.length;
      var working = d.admin.today.filter(function (x) { return x.working; }).length;
      html += '<div class="card" style="margin-top:12px"><div class="row"><div class="grow"><div class="b">Admin today</div><div class="small muted">' + working + ' of ' + d.admin.today.length + ' working now · ' + n + ' waiting for approval</div></div><button class="btn sm" data-go="admin:' + (n ? 'approvals' : 'today') + '">Open</button></div></div>';
    }

    html += '<h3>Announcements</h3>';
    html += d.announcements.length ? d.announcements.slice(0, 5).map(function (a) {
      return '<div class="card"><div class="row"><div class="grow b">' + h(a.title) + '</div><span class="tiny muted">' + fd(a.createdAt) + '</span></div><div class="small" style="white-space:pre-wrap;margin-top:6px">' + h(a.body) + '</div><div class="tiny muted" style="margin-top:6px">— ' + h(a.by) + (a.entity !== 'ALL' ? ' · ' + h(a.entity) : '') + '</div></div>';
    }).join('') : '<div class="card">' + empty('No announcements yet.') + '</div>';

    html += '<h3>My tasks</h3><div class="card list">' + (openTasks.length ? openTasks.slice(0, 5).map(taskRow).join('') : empty('No open tasks. 🎯')) + '</div>';
    var up = d.holidays.filter(function (x) { return x.date >= d.today; }).slice(0, 2);
    if (up.length) html += '<h3>Upcoming holidays</h3><div class="card list">' + up.map(function (x) { return '<div class="item"><div class="grow">' + h(x.name) + '</div><div class="small muted">' + fdw(x.date) + '</div></div>'; }).join('') + '</div>';
    html += '<div class="brand-foot"><img src="assets/wordmark.png" alt="">' + h(d.settings.tagline || '') + '</div>';
    return html;
  };

  function taskRow(t) {
    var overdue = t.status !== 'done' && t.due && t.due < S.d.today;
    return '<div class="item"><input type="checkbox" style="width:20px;height:20px" data-act="taskDone" data-id="' + h(t.id) + '"' + (t.status === 'done' ? ' checked' : '') + '>' +
      '<div class="grow"><div class="' + (t.status === 'done' ? 'muted' : 'b') + '" style="' + (t.status === 'done' ? 'text-decoration:line-through' : '') + '">' + h(t.title) + '</div>' +
      '<div class="tiny muted">' + (t.due ? (overdue ? '<span style="color:var(--bad)">Overdue · ' + fd(t.due) + '</span>' : 'Due ' + fd(t.due)) : 'No due date') + (t.notes ? ' · ' + h(t.notes) : '') + '</div></div>' +
      (t.priority === 'high' ? chip('high') : '') + (t.status === 'in progress' ? chip('in progress') : '') + '</div>';
  }

  // ----- Time -----
  VIEWS.time = function () {
    var v = cur('time', 'att');
    var html = '<h2>Time</h2>' + seg('time', [['att', 'Attendance'], ['ts', 'Timesheets']], 'att');
    return html + (v === 'ts' ? timesheetView() : attendanceView());
  };

  function attendanceView() {
    var d = S.d, m = d.today.slice(0, 7);
    var monthRows = d.attendance.filter(function (a) { return a.date.slice(0, 7) === m; });
    var days = {}; monthRows.forEach(function (a) { days[a.date] = (days[a.date] || 0) + num(a.minutes); });
    var tot = Object.keys(days).reduce(function (s, k) { return s + days[k]; }, 0);
    var html = '<div class="grid3"><div class="stat"><div class="v">' + Object.keys(days).length + '</div><div class="l">Days this month</div></div>' +
      '<div class="stat"><div class="v">' + Math.round(tot / 60) + 'h</div><div class="l">Hours this month</div></div>' +
      '<div class="stat"><div class="v">' + (Object.keys(days).length ? hm(tot / Object.keys(days).length).replace(/ \d+m$/, '') : '—') + '</div><div class="l">Avg per day</div></div></div><h3>Last 60 days</h3>';
    var byDate = {}; d.attendance.forEach(function (a) { (byDate[a.date] = byDate[a.date] || []).push(a); });
    var keys = Object.keys(byDate).sort().reverse();
    html += '<div class="card list">' + (keys.length ? keys.map(function (k) {
      var s = byDate[k].sort(function (a, b) { return a.in < b.in ? -1 : 1; });
      var mins = s.reduce(function (t, a) { return t + num(a.minutes); }, 0);
      return '<div class="item"><div class="grow"><div class="b">' + fdw(k) + '</div><div class="small muted">' + s.map(function (a) { return a.in.slice(11) + ' – ' + (a.out ? a.out.slice(11) : '<b style="color:var(--ok)">now</b>') + (a.editedBy ? ' ✎' : ''); }).join(', ') + ' ' + mapLink(s[0].inLat, s[0].inLng) + '</div></div><div class="b">' + (mins ? hm(mins) : '') + '</div></div>';
    }).join('') : empty('No attendance yet. Clock in from Home.')) + '</div>';
    return html;
  }

  function timesheetView() {
    var d = S.d;
    if (!d.projects.length) return '<div class="card">' + empty('No projects yet. Ask your admin to add projects.') + '</div>';
    var html = '<div class="card"><form data-form="addTimesheet"><div class="grid2">' + field('Date', '<input type="date" name="date" value="' + d.today + '" max="' + d.today + '" required>') +
      field('Hours', '<input type="number" name="hours" step="0.25" min="0.25" max="24" placeholder="e.g. 7.5" required>') + '</div>' +
      field('Project', '<select name="projectId" required>' + opts(d.projects.map(function (p) { return { v: p.id, l: p.name + (p.client ? ' · ' + p.client : '') }; })) + '</select>') +
      field('What did you work on?', '<input type="text" name="note" maxlength="300" placeholder="Short note">') +
      '<button class="btn block">Add to timesheet</button></form></div>';
    var weekAgo = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    var wk = d.timesheets.filter(function (t) { return t.date >= weekAgo && t.status !== 'rejected'; }).reduce(function (s, t) { return s + num(t.hours); }, 0);
    html += '<h3>Recent entries · ' + wk + ' h in the last 7 days</h3><div class="card list">' + (d.timesheets.length ? d.timesheets.slice(0, 40).map(function (t) {
      return '<div class="item"><div class="grow"><div class="b ellipsis">' + h(projName(t.projectId)) + '</div><div class="tiny muted">' + fdw(t.date) + (t.note ? ' · ' + h(t.note) : '') + (t.comment ? ' · “' + h(t.comment) + '”' : '') + '</div></div>' +
        '<div class="right"><div class="b">' + num(t.hours) + ' h</div>' + chip(t.status) + '</div>' + (t.status === 'pending' ? '<button class="icon-btn" data-act="delTs" data-id="' + h(t.id) + '" title="Delete">✕</button>' : '') + '</div>';
    }).join('') : empty('No timesheet entries yet.')) + '</div>';
    return html;
  }

  // ----- Leave -----
  VIEWS.leave = function () {
    var d = S.d;
    var html = '<h2>Leave</h2><div class="grid2">' + d.balances.filter(function (b) { return b.limited; }).map(function (b) {
      var usedPct = b.allowance ? Math.min(100, (b.used + b.pending) / b.allowance * 100) : 0;
      return '<div class="bal"><div class="small muted">' + h(b.name) + '</div><div class="v">' + b.available + '<span class="small muted"> / ' + b.allowance + '</span></div><div class="tiny muted">' + b.used + ' used' + (b.pending ? ' · ' + b.pending + ' pending' : '') + '</div><div class="bar"><i style="width:' + usedPct + '%"></i></div></div>';
    }).join('') + '</div>';
    html += '<h3>Apply for leave</h3><div class="card"><form data-form="requestLeave">' +
      field('Type', '<select name="type">' + opts(d.settings.leaveTypes.map(function (t) { return { v: t.code, l: t.name + (t.paid === false ? ' (unpaid)' : '') }; })) + '</select>') +
      '<div class="grid2">' + field('From', '<input type="date" name="from" value="' + d.today + '" required>') + field('To', '<input type="date" name="to" value="' + d.today + '">') + '</div>' +
      field('Half day?', '<select name="half">' + opts([{ v: '', l: 'Full day(s)' }, { v: 'AM', l: 'Half day – morning' }, { v: 'PM', l: 'Half day – afternoon' }]) + '</select>') +
      field('Reason', '<input type="text" name="reason" maxlength="300" placeholder="Optional">') +
      '<div class="tiny muted" style="margin:-4px 2px 10px">Weekly offs and holidays are not counted.</div><button class="btn block">Send request</button></form></div>';
    html += '<h3>My requests</h3><div class="card list">' + (d.leaves.length ? d.leaves.slice(0, 30).map(function (l) {
      var canCancel = l.status === 'pending' || (l.status === 'approved' && l.from > d.today);
      return '<div class="item"><div class="grow"><div class="b">' + h(leaveName(l.type)) + ' · ' + num(l.days) + ' day' + (num(l.days) === 1 ? '' : 's') + '</div><div class="tiny muted">' + fd(l.from) + (l.to !== l.from ? ' – ' + fd(l.to) : '') + (l.half ? ' (' + l.half + ')' : '') + (l.reason ? ' · ' + h(l.reason) : '') + (l.comment ? ' · “' + h(l.comment) + '”' : '') + '</div></div>' + chip(l.status) +
        (canCancel ? '<button class="icon-btn" data-act="cancelLeave" data-id="' + h(l.id) + '" title="Cancel">✕</button>' : '') + '</div>';
    }).join('') : empty('No leave requests yet.')) + '</div>';
    html += '<h3>Holiday calendar ' + d.today.slice(0, 4) + '</h3><div class="card list">' + (d.holidays.length ? d.holidays.filter(function (x) { return x.date >= d.today.slice(0, 4); }).map(function (x) {
      return '<div class="item' + (x.date < d.today ? ' muted' : '') + '"><div class="grow">' + h(x.name) + (x.entity !== 'ALL' ? ' ' + ent(x.entity) : '') + '</div><div class="small">' + fdw(x.date) + '</div></div>';
    }).join('') : empty('No holidays added yet.')) + '</div>';
    return html;
  };

  // ----- Me -----
  VIEWS.me = function () {
    var d = S.d;
    var v = cur('me', 'pay');
    var html = '<div class="card row"><div class="avatar" style="width:48px;height:48px;font-size:17px">' + h(initials(d.me.name)) + '</div><div class="grow"><div class="b" style="font-size:17px">' + h(d.me.name) + '</div><div class="small muted">' + h(d.me.designation || 'Team member') + ' · ' + h(d.me.id) + '</div></div>' + ent(d.me.entity) + '</div>';
    html += seg('me', [['pay', 'Pay'], ['perf', 'Performance'], ['jobs', 'Jobs', d.jobs.length || ''], ['exp', 'Expenses'], ['docs', 'Documents'], ['tasks', 'Tasks'], ['profile', 'Profile']], 'pay');
    return html + ({ pay: payView, perf: perfView, jobs: jobsView, exp: expenseView, docs: docsView, tasks: myTasksView, profile: profileView }[v] || payView)();
  };

  function slipCard(p, open) {
    var hourly = p.payType === 'hourly';
    return '<div class="card slip"><div class="row"><div class="grow"><div class="b">' + fm(p.month) + '</div><div class="tiny muted">' + (hourly ? 'Hourly · ' + money(p.rate, p.currency) + '/h' : 'Monthly salary ' + money(p.salary, p.currency)) + '</div></div><div class="right"><div class="b" style="font-size:18px">' + money(p.net, p.currency) + '</div>' + chip(p.status) + '</div></div>' +
      (open ? '<div style="margin-top:10px">' +
        (hourly ? '<div class="line"><span>Approved hours</span><span>' + p.approvedHours + ' h</span></div>' : '<div class="line"><span>Working days</span><span>' + (p.eligibleDays !== p.workingDays ? p.eligibleDays + ' of ' : '') + p.workingDays + '</span></div>') +
        '<div class="line"><span>Days present</span><span>' + p.presentDays + '</span></div>' +
        '<div class="line"><span>Paid leave</span><span>' + p.paidLeaveDays + ' d</span></div>' +
        '<div class="line"><span>Gross</span><span>' + money(p.gross, p.currency) + '</span></div>' +
        (p.unpaidDays ? '<div class="line"><span>Unpaid leave (' + p.unpaidDays + ' d)</span><span style="color:var(--bad)">− ' + money(p.deduction, p.currency) + '</span></div>' : '') +
        (p.expenses ? '<div class="line"><span>Expense claims</span><span style="color:var(--ok)">+ ' + money(p.expenses, p.currency) + '</span></div>' : '') +
        '<div class="line tot"><span>Net pay</span><span>' + money(p.net, p.currency) + '</span></div>' + (p.paidOn ? '<div class="tiny muted">Paid on ' + fd(p.paidOn) + '</div>' : '<div class="tiny muted">Not paid yet' + (p.month === S.d.today.slice(0, 7) ? ' · month still running' : '') + '</div>') + '</div>' : '') + '</div>';
  }
  function payView() {
    var d = S.d;
    return d.payslips.length ? d.payslips.map(function (p, i) { return slipCard(p, i < 2); }).join('') + '<div class="tiny muted" style="padding:0 4px">Pay is worked out from your salary, approved leave, approved hours and approved expense claims.</div>' : '<div class="card">' + empty('No pay records yet.') + '</div>';
  }

  function perfBlock(rows, joinDate) {
    if (!rows.length) return '<div class="card">' + empty('No targets set yet.') + '</div>';
    var asc = rows.slice().sort(function (a, b) { return a.month < b.month ? -1 : 1; }).slice(-6);
    var avg = Math.round(rows.reduce(function (s, r) { return s + (num(r.target) ? num(r.achieved) / num(r.target) * 100 : 0); }, 0) / rows.length);
    var mx = Math.max.apply(null, asc.map(function (r) { return num(r.achieved) / num(r.target) * 100; }).concat([100]));
    var html = '<div class="card"><div class="row"><div class="grow"><div class="small muted">Average achievement</div><div class="pct ' + pctClass(avg) + '" style="font-size:26px">' + avg + '%</div></div><div class="right small muted">Joined<br><b style="color:var(--text)">' + (joinDate ? fd(joinDate) : '—') + '</b></div></div>' +
      '<div class="spark">' + asc.map(function (r) { var p = num(r.achieved) / num(r.target) * 100; return '<div class="' + (p >= 100 ? 'over' : p < 75 ? 'under' : '') + '" style="height:' + Math.max(4, p / mx * 100) + '%" title="' + Math.round(p) + '%"></div>'; }).join('') + '</div>' +
      '<div class="spark-l">' + asc.map(function (r) { return '<span>' + MON[+r.month.slice(5) - 1] + '</span>'; }).join('') + '</div></div>';
    html += rows.map(function (r) {
      var p = num(r.target) ? Math.round(num(r.achieved) / num(r.target) * 100) : 0;
      return '<div class="card"><div class="row"><div class="grow b">' + fm(r.month) + '</div><div class="pct ' + pctClass(p) + '">' + p + '%</div></div><div class="pbar"><i style="width:' + Math.min(100, p) + '%;background:' + pctColor(p) + '"></i></div>' +
        '<div class="small muted">Target <b style="color:var(--text)">' + num(r.target) + '</b> · Achieved <b style="color:var(--text)">' + num(r.achieved) + '</b></div>' + (r.remark ? '<div class="small" style="margin-top:6px">💬 ' + h(r.remark) + '</div>' : '') + '</div>';
    }).join('');
    return html;
  }
  function perfView() { return perfBlock(S.d.performance, S.d.me.joinDate); }

  // ----- internal jobs (staff) -----
  function jobMeta(j) {
    return [j.department, j.location, j.type, num(j.openings) > 1 ? j.openings + ' openings' : '', j.closes ? 'apply by ' + fd(j.closes) : ''].filter(Boolean).map(h).join(' · ');
  }
  function jobsView() {
    var d = S.d;
    var mineByJob = {}; d.applications.forEach(function (a) { if (a.kind === 'apply' && a.status !== 'withdrawn') mineByJob[a.jobId] = a; });
    var html = '<div class="tiny muted" style="margin:0 4px 10px">Open roles inside ' + h(d.settings.companyName) + '. Apply yourself or refer someone you know.</div>';
    html += d.jobs.length ? d.jobs.map(function (j) {
      var mine = mineByJob[j.id];
      return '<div class="card job"><div class="row top-al"><div class="grow b" style="font-size:16px">' + h(j.title) + '</div>' + ent(j.entity === 'ALL' ? 'All' : j.entity) + '</div><div class="meta">' + jobMeta(j) + '</div>' +
        (j.description ? '<div class="desc">' + h(j.description) + '</div>' : '') +
        '<div class="row">' + (mine ? '<span class="grow small">You applied · ' + chip(mine.status) + '</span>' : '<button class="btn sm" data-act="applyForm" data-id="' + h(j.id) + '">Apply</button><span class="grow"></span>') +
        '<button class="btn sm ghost" data-act="referForm" data-id="' + h(j.id) + '">Refer someone</button></div></div>';
    }).join('') : '<div class="card">' + empty('No internal openings right now.') + '</div>';
    html += '<h3>My applications & referrals</h3><div class="card list">' + (d.applications.length ? d.applications.map(function (a) {
      return '<div class="item"><div class="grow"><div class="b ellipsis">' + h(a.jobTitle) + '</div><div class="tiny muted">' + (a.kind === 'refer' ? 'Referred ' + h(a.candidateName) : 'Applied') + ' · ' + fd(a.createdAt) + (a.comment ? ' · “' + h(a.comment) + '”' : '') + '</div></div>' + chip(a.status) +
        (a.status === 'new' ? '<button class="icon-btn" data-act="withdrawApp" data-id="' + h(a.id) + '" title="Withdraw">✕</button>' : '') + '</div>';
    }).join('') : empty('Nothing yet.')) + '</div>';
    return html;
  }
  function jobById(id) { return S.d.jobs.concat((S.d.admin && S.d.admin.jobs) || []).filter(function (j) { return j.id === id; })[0]; }
  function applyForm(id) {
    var j = jobById(id); if (!j) return;
    sheet('Apply: ' + j.title, '<div class="card flat small">' + jobMeta(j) + '</div><form data-form="applyJob"><input type="hidden" name="jobId" value="' + h(id) + '">' +
      field('Why are you a good fit?', '<textarea name="note" maxlength="1000" placeholder="Your experience, skills, why you want this role"></textarea>') +
      field('CV (optional, PDF or Word)', '<input type="file" name="file" accept=".pdf,.doc,.docx,application/pdf">') + '<button class="btn block">Send application</button></form>');
  }
  function referForm(id) {
    var j = jobById(id); if (!j) return;
    sheet('Refer for ' + j.title, '<form data-form="referCandidate"><input type="hidden" name="jobId" value="' + h(id) + '">' +
      field('Candidate name', '<input type="text" name="name" required>') + '<div class="grid2">' + field('Email', '<input type="email" name="email">') + field('Phone', '<input type="tel" name="phone">') + '</div>' +
      field('How do you know them?', '<textarea name="note" maxlength="1000"></textarea>') + field('Their CV (optional)', '<input type="file" name="file" accept=".pdf,.doc,.docx,application/pdf">') +
      '<button class="btn block">Send referral</button></form>');
  }

  // ----- helpline (WhatsApp) -----
  function helpSheet() {
    var d = S.d, list = (d.settings.helplines || []).filter(function (x) { return x.number; });
    var msg = 'Hi, this is ' + d.me.name + ' (' + d.me.id + ', ' + d.entity.name + '). I need help with: ';
    var body = list.length ? '<div class="card list">' + list.map(function (x) {
      var url = 'https://wa.me/' + x.number + '?text=' + encodeURIComponent(msg);
      var pretty = '+' + x.number.replace(/^(\d{2})(\d{5})(\d+)$/, '$1 $2 $3');
      return '<div class="item"><a class="wa grow" ' + (Api.demo ? 'href="#" data-act="waDemo"' : 'href="' + h(url) + '" target="_blank" rel="noopener"') + '><span class="ic">' + IC.chat + '</span><span class="grow"><span class="b" style="display:block">' + h(x.name) + '</span><span class="tiny muted">' + h(pretty) + (x.hours ? ' · ' + h(x.hours) : '') + '</span></span><span class="btn sm green">Chat</span></a></div>';
    }).join('') + '</div><div class="tiny muted" style="padding:0 4px">Opens WhatsApp with your name and ID already typed. Add your question and send.' + (Api.demo ? ' (Demo numbers are samples.)' : '') + '</div>'
      : '<div class="card">' + empty('The helpline is not set up yet.') + (d.isAdmin ? '<button class="btn block" data-act="goHelpSetup">Set up helpline numbers</button>' : '') + '</div>';
    sheet('Helpline', body);
  }

  function expenseView() {
    var d = S.d;
    var html = '<div class="card"><form data-form="addExpense"><div class="grid2">' + field('Date', '<input type="date" name="date" value="' + d.today + '" max="' + d.today + '" required>') +
      field('Amount (' + d.entity.currency + ')', '<input type="number" name="amount" step="0.01" min="0" required>') + '</div>' +
      field('Category', '<select name="category">' + opts(d.settings.expenseCategories) + '</select>') + field('Note', '<input type="text" name="note" maxlength="300" placeholder="What was it for?">') +
      field('Receipt (photo or PDF, optional)', '<input type="file" name="file" accept="image/*,application/pdf">') + '<button class="btn block">Submit claim</button></form></div>';
    html += '<h3>My claims</h3><div class="card list">' + (d.expenses.length ? d.expenses.map(function (x) {
      return '<div class="item"><div class="grow"><div class="b">' + h(x.category) + ' · ' + money(x.amount) + '</div><div class="tiny muted">' + fd(x.date) + (x.note ? ' · ' + h(x.note) : '') + (x.comment ? ' · “' + h(x.comment) + '”' : '') + '</div>' +
        (x.fileId ? '<a class="tiny" href="#" data-act="file" data-id="' + h(x.fileId) + '">🧾 receipt</a>' : '') + '</div>' + chip(x.status) + (x.status === 'pending' ? '<button class="icon-btn" data-act="cancelExp" data-id="' + h(x.id) + '">✕</button>' : '') + '</div>';
    }).join('') : empty('No expense claims yet.')) + '</div>';
    return html;
  }

  function docsView(empId) {
    var d = S.d, list = empId ? d.admin.documents.filter(function (x) { return x.empId === empId; }) : d.documents;
    var html = '<div class="card"><form data-form="uploadDocument">' + (empId ? '<input type="hidden" name="empId" value="' + h(empId) + '">' : '') +
      field('Document type', '<select name="category">' + opts(d.settings.documentCategories) + '</select>') + field('File (max ' + (d.settings.maxUploadMB || 5) + ' MB)', '<input type="file" name="file" required>') +
      '<button class="btn block">Upload</button></form><div class="tiny muted" style="margin-top:8px">Files are stored privately in the company Google Drive. Only you and the admin can open them.</div></div>';
    html += '<div class="card list">' + (list.length ? list.map(function (x) {
      return '<div class="item"><div style="font-size:22px">' + (/pdf/.test(x.mime) ? '📄' : /image/.test(x.mime) ? '🖼️' : '📎') + '</div><div class="grow"><div class="b ellipsis">' + h(x.name) + '</div><div class="tiny muted">' + h(x.category) + ' · ' + fd(x.createdAt) + (x.size ? ' · ' + Math.max(1, Math.round(x.size / 1024)) + ' KB' : '') + '</div></div>' +
        '<button class="btn sm ghost" data-act="file" data-id="' + h(x.fileId) + '">Open</button><button class="icon-btn" data-act="delDoc" data-id="' + h(x.id) + '">✕</button></div>';
    }).join('') : empty('No documents uploaded.')) + '</div>';
    return html;
  }

  function myTasksView() {
    var t = S.d.tasks;
    return '<div class="card list">' + (t.length ? t.map(function (x) {
      return '<div class="item"><div class="grow"><div class="b">' + h(x.title) + '</div><div class="tiny muted">' + (x.due ? 'Due ' + fd(x.due) : 'No due date') + (x.notes ? ' · ' + h(x.notes) : '') + '</div></div>' +
        '<select data-act="taskStatus" data-id="' + h(x.id) + '" style="width:auto;min-height:36px;padding:6px 8px">' + opts([{ v: 'open', l: 'Open' }, { v: 'in progress', l: 'In progress' }, { v: 'done', l: 'Done' }], x.status) + '</select></div>';
    }).join('') : empty('No tasks assigned.')) + '</div>';
  }

  function profileView() {
    var d = S.d, e = d.me;
    var rows = [['Employee ID', e.id], ['Entity', d.entity.name], ['Email', e.email], ['Phone', e.phone || '—'], ['Designation', e.designation || '—'], ['Department', e.department || '—'], ['Joining date', e.joinDate ? fd(e.joinDate) : '—'], ['Role', e.role === 'admin' ? 'Admin' : 'Employee']];
    return '<div class="card list">' + rows.map(function (r) { return '<div class="item"><div class="grow muted small">' + r[0] + '</div><div class="b right">' + h(r[1]) + '</div></div>'; }).join('') + '</div>' +
      '<div class="card small"><b>Add to home screen</b><br><span class="muted">iPhone: Share → Add to Home Screen. Android: ⋮ menu → Install app / Add to Home screen.</span></div>' +
      (Api.demo ? '' : '<button class="btn line block" data-act="signOut">Sign out</button>') + '<div class="tiny muted" style="text-align:center;margin-top:12px">Version ' + h(d.version) + '</div>';
  }

  // ----- Admin -----
  VIEWS.admin = function () {
    var d = S.d, p = d.admin.pending, n = p.leaves.length + p.timesheets.length + p.expenses.length;
    if (!S.sub.admin) S.sub.admin = n ? 'approvals' : 'today';
    var v = S.sub.admin;
    var html = '<h2>Admin</h2>' + seg('admin', [['today', 'Today'], ['approvals', 'Approvals', n || ''], ['team', 'Team'], ['attendance', 'Attendance'], ['perf', 'Performance'], ['tasks', 'Tasks'], ['payroll', 'Payroll'], ['jobs', 'Jobs', d.admin.jobs.reduce(function (s, j) { return s + j.newApplicants; }, 0) || ''], ['reports', 'Reports'], ['posts', 'Announcements'], ['setup', 'Setup']], v);
    return html + (ADMIN[v] || ADMIN.today)();
  };
  var ADMIN = {};

  ADMIN.today = function () {
    var d = S.d, t = d.admin.today;
    var working = t.filter(function (x) { return x.working; }).length, done = t.filter(function (x) { return !x.working && x.minutes; }).length, leave = t.filter(function (x) { return x.onLeave; }).length;
    var html = '<div class="grid3"><div class="stat"><div class="v" style="color:var(--ok)">' + working + '</div><div class="l">Working now</div></div><div class="stat"><div class="v">' + done + '</div><div class="l">Finished</div></div><div class="stat"><div class="v" style="color:var(--blue)">' + leave + '</div><div class="l">On leave</div></div></div>';
    html += '<h3>' + fdw(d.today) + '</h3><div class="card list">' + (t.length ? t.map(function (x) {
      var st = x.working ? '<span class="chip working">working</span>' : x.onLeave ? '<span class="chip leave">on leave</span>' : x.minutes ? '<span class="chip done">done ' + hm(x.minutes) + '</span>' : '<span class="chip out">not in</span>';
      return '<div class="item"><span class="dot ' + (x.working ? 'g' : x.onLeave ? 'b' : 'o') + '"></span><div class="grow"><div class="b">' + h(x.name) + '</div><div class="tiny muted">' + h(x.empId) + (x.firstIn ? ' · in at ' + h(x.firstIn) : '') + ' ' + mapLink(x.lat, x.lng) + '</div></div>' + st + '</div>';
    }).join('') : empty('Add your team under Team.')) + '</div>';
    var up = d.admin.allLeaves.slice(0, 8);
    html += '<h3>Upcoming leave</h3><div class="card list">' + (up.length ? up.map(function (l) { return '<div class="item"><div class="grow"><div class="b">' + h(l.empName) + '</div><div class="tiny muted">' + h(leaveName(l.type)) + ' · ' + fd(l.from) + (l.to !== l.from ? ' – ' + fd(l.to) : '') + '</div></div><div class="small">' + num(l.days) + ' d</div></div>'; }).join('') : empty('No upcoming leave.')) + '</div>';
    return html;
  };

  ADMIN.approvals = function () {
    var p = S.d.admin.pending;
    var n = p.leaves.length + p.timesheets.length + p.expenses.length;
    if (!n) return '<div class="card">' + empty('All caught up. Nothing waiting for approval. ✅') + '</div>';
    function block(title, kind, list, line) {
      if (!list.length) return '';
      return '<h3>' + title + ' (' + list.length + ')</h3>' + list.map(function (x) {
        return '<div class="card"><div class="row top-al"><div class="grow"><div class="b">' + h(x.empName) + ' <span class="tiny muted">' + h(x.empId) + '</span></div><div class="small" style="margin-top:3px">' + line(x) + '</div></div></div>' +
          '<div class="row" style="margin-top:10px"><input type="text" placeholder="Comment (optional)" id="c_' + h(x.id) + '" style="min-height:38px;padding:7px 10px">' +
          '<button class="btn sm bad" data-act="decide" data-kind="' + kind + '" data-dec="rejected" data-id="' + h(x.id) + '">Reject</button><button class="btn sm ok" data-act="decide" data-kind="' + kind + '" data-dec="approved" data-id="' + h(x.id) + '">Approve</button></div></div>';
      }).join('');
    }
    return '<div class="row" style="margin-bottom:6px"><div class="grow small muted">' + n + ' waiting · employees get an email with your decision.</div><button class="btn sm" data-act="approveAll">Approve all</button></div>' +
      block('Leave', 'leave', p.leaves, function (l) { return '<b>' + h(leaveName(l.type)) + '</b> · ' + num(l.days) + ' day(s) · ' + fd(l.from) + (l.to !== l.from ? ' – ' + fd(l.to) : '') + (l.half ? ' (' + l.half + ')' : '') + (l.reason ? '<br><span class="muted">' + h(l.reason) + '</span>' : ''); }) +
      block('Timesheets', 'timesheet', p.timesheets, function (t) { return '<b>' + num(t.hours) + ' h</b> · ' + h(projName(t.projectId)) + ' · ' + fdw(t.date) + (t.note ? '<br><span class="muted">' + h(t.note) + '</span>' : ''); }) +
      block('Expense claims', 'expense', p.expenses, function (x) { var e = S.d.admin.employees.filter(function (q) { return q.id === x.empId; })[0] || {}; var c = (S.d.settings.entities.filter(function (q) { return q.code === e.entity; })[0] || {}).currency; return '<b>' + money(x.amount, c) + '</b> · ' + h(x.category) + ' · ' + fd(x.date) + (x.note ? '<br><span class="muted">' + h(x.note) + '</span>' : '') + (x.fileId ? '<br><a href="#" data-act="file" data-id="' + h(x.fileId) + '">🧾 View receipt</a>' : ''); });
  };

  ADMIN.team = function () {
    var emps = S.d.admin.employees;
    var f = cur('teamEnt', 'ALL');
    var list = emps.filter(function (e) { return f === 'ALL' || e.entity === f; });
    return '<div class="row" style="margin-bottom:10px"><select data-act="teamEnt" style="flex:1">' + entOpts(f, true) + '</select><button class="btn" data-act="empForm">+ Add</button></div>' +
      '<div class="card list">' + (list.length ? list.map(function (e) {
        return '<div class="item" data-act="empOpen" data-id="' + h(e.id) + '" style="cursor:pointer"><div class="avatar" style="width:38px;height:38px">' + h(initials(e.name)) + '</div><div class="grow"><div class="b">' + h(e.name) + (e.role === 'admin' ? ' <span class="chip leave">admin</span>' : '') + '</div><div class="tiny muted ellipsis">' + h(e.id) + ' · ' + h(e.designation || '—') + ' · ' + h(e.email) + '</div></div>' + (e.status === 'inactive' ? chip('inactive') : ent(e.entity)) + '</div>';
      }).join('') : empty('No employees yet. Tap “+ Add”.')) + '</div>' +
      '<div class="tiny muted" style="padding:0 4px">IDs are made automatically from the entity: LLC-001, CON-001, INC-001. Each person signs in with the Google email you enter here.</div>';
  };

  function empForm(e) {
    e = e || { entity: 'CON', role: 'employee', payType: 'monthly', status: 'active', joinDate: S.d.today };
    sheet(e.id ? 'Edit ' + e.name : 'Add employee', '<form data-form="saveEmployee">' + (e.id ? '<input type="hidden" name="id" value="' + h(e.id) + '">' : '') +
      field('Full name', '<input type="text" name="name" value="' + h(e.name) + '" required>') +
      field('Google email (used to sign in)', '<input type="email" name="email" value="' + h(e.email) + '" required>') +
      '<div class="grid2">' + field('Entity', '<select name="entity"' + (e.id ? ' disabled' : '') + '>' + entOpts(e.entity) + '</select>' + (e.id ? '<input type="hidden" name="entity" value="' + h(e.entity) + '">' : '')) + field('Phone', '<input type="tel" name="phone" value="' + h(e.phone) + '">') + '</div>' +
      '<div class="grid2">' + field('Designation', '<input type="text" name="designation" value="' + h(e.designation) + '">') + field('Department', '<input type="text" name="department" value="' + h(e.department) + '">') + '</div>' +
      '<div class="grid2">' + field('Joining date', '<input type="date" name="joinDate" value="' + h(e.joinDate) + '">') + field('Role', '<select name="role">' + opts([{ v: 'employee', l: 'Employee' }, { v: 'admin', l: 'Admin (can approve)' }], e.role) + '</select>') + '</div>' +
      '<div class="grid2">' + field('Pay type', '<select name="payType">' + opts([{ v: 'monthly', l: 'Monthly salary' }, { v: 'hourly', l: 'Hourly' }], e.payType) + '</select>') + field('Monthly salary', '<input type="number" name="salary" step="0.01" min="0" value="' + h(e.salary || '') + '">') + '</div>' +
      '<div class="grid2">' + field('Hourly rate', '<input type="number" name="rate" step="0.01" min="0" value="' + h(e.rate || '') + '">') + field('Status', '<select name="status">' + opts([{ v: 'active', l: 'Active' }, { v: 'inactive', l: 'Inactive (left)' }], e.status) + '</select>') + '</div>' +
      (e.id ? '' : '<label class="check"><input type="checkbox" name="sendWelcome" checked> Email them a welcome with sign-in steps</label>') +
      '<button class="btn block">' + (e.id ? 'Save changes' : 'Add employee') + '</button></form>');
  }

  function empOpen(id) {
    var d = S.d, e = d.admin.employees.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    var perf = d.admin.performance.filter(function (p) { return p.empId === id; }).sort(function (a, b) { return a.month < b.month ? 1 : -1; });
    var docs = d.admin.documents.filter(function (x) { return x.empId === id; });
    var tasks = d.admin.tasks.filter(function (t) { return t.empId === id && t.status !== 'done'; });
    sheet(e.name, '<div class="card row"><div class="grow"><div class="small muted">' + h(e.id) + ' · ' + h(e.designation || '—') + '</div><div class="small">' + h(e.email) + (e.phone ? ' · ' + h(e.phone) : '') + '</div><div class="small muted">Joined ' + (e.joinDate ? fd(e.joinDate) : '—') + ' · ' + (e.payType === 'hourly' ? money(e.rate) + '/h' : money(e.salary) + '/month') + '</div></div>' + ent(e.entity) + '</div>' +
      '<div class="row" style="gap:8px;margin-bottom:12px"><button class="btn sm" data-act="empEdit" data-id="' + h(id) + '">Edit details</button><button class="btn sm ghost" data-act="taskForm" data-emp="' + h(id) + '">Give task</button><button class="btn sm ghost" data-act="perfForm" data-emp="' + h(id) + '">Set target</button></div>' +
      '<h3>Performance</h3>' + perfBlock(perf.slice(0, 6), e.joinDate) +
      '<h3>Open tasks</h3><div class="card list">' + (tasks.length ? tasks.map(function (t) { return '<div class="item"><div class="grow">' + h(t.title) + '</div><div class="tiny muted">' + (t.due ? fd(t.due) : '') + '</div></div>'; }).join('') : empty('None')) + '</div>' +
      '<h3>Documents</h3>' + docsView(id));
  }

  ADMIN.attendance = function () {
    var d = S.d, m = S.adm.month || d.today.slice(0, 7), who = cur('attEmp', '');
    var html = '<div class="grid2" style="margin-bottom:10px"><input type="month" data-act="admMonth" value="' + m + '"><select data-act="attEmp">' + opts([{ v: '', l: 'Everyone' }].concat(d.admin.employees.map(function (e) { return { v: e.id, l: e.name }; })), who) + '</select></div>' +
      '<button class="btn sm ghost" data-act="attForm" style="margin-bottom:10px">+ Add missed entry</button><div id="attList"><div class="card">' + empty('Loading…') + '</div></div>';
    setTimeout(function () {
      Api.call('listAttendance', { month: m, empId: who }).then(function (rows) {
        var el = $('#attList'); if (!el) return;
        S._att = rows;
        el.innerHTML = '<div class="card list">' + (rows.length ? rows.map(function (a) {
          return '<div class="item"><div class="grow"><div class="b">' + h(a.empName) + ' <span class="tiny muted">' + fdw(a.date) + '</span></div><div class="small muted">' + h(a.in.slice(11)) + ' – ' + (a.out ? h(a.out.slice(11)) : '<b style="color:var(--bad)">no clock-out</b>') + (a.editedBy ? ' · edited' : '') + ' ' + mapLink(a.inLat, a.inLng) + '</div></div><div class="b small">' + (a.minutes ? hm(a.minutes) : '') + '</div><button class="icon-btn" data-act="attEdit" data-id="' + h(a.id) + '">✎</button></div>';
        }).join('') : empty('No attendance for this month.')) + '</div>';
      }, function (e) { toast(e.message, true); });
    }, 0);
    return html;
  };

  function attForm(a) {
    var dflt = S.d.today;
    sheet(a ? 'Fix attendance' : 'Add attendance', '<form data-form="saveAttendance">' + (a ? '<input type="hidden" name="id" value="' + h(a.id) + '"><div class="card flat small">' + h(a.empName) + ' · ' + fdw(a.date) + '</div>' : field('Employee', '<select name="empId" required>' + empOpts('') + '</select>')) +
      '<div class="grid2">' + field('Clock in', '<input type="datetime-local" name="in" value="' + h(a ? a.in.replace(' ', 'T') : dflt + 'T09:30') + '" required>') + field('Clock out', '<input type="datetime-local" name="out" value="' + h(a ? (a.out ? a.out.replace(' ', 'T') : '') : dflt + 'T18:00') + '">') + '</div>' +
      field('Note', '<input type="text" name="note" value="' + h(a ? a.note : '') + '" placeholder="e.g. forgot to clock out">') + '<button class="btn block">Save</button></form>');
  }

  ADMIN.perf = function () {
    var d = S.d, m = S.adm.month || d.today.slice(0, 7);
    var rows = d.admin.employees.filter(function (e) { return e.status !== 'inactive' && (e.role !== 'admin' || num(e.salary) || num(e.rate)); }).map(function (e) {
      var p = d.admin.performance.filter(function (x) { return x.empId === e.id && x.month === m; })[0] || {};
      var pct = num(p.target) ? Math.round(num(p.achieved) / num(p.target) * 100) : null;
      return '<div class="card"><form data-form="savePerformance"><input type="hidden" name="empId" value="' + h(e.id) + '"><input type="hidden" name="month" value="' + m + '">' +
        '<div class="row"><div class="grow"><div class="b">' + h(e.name) + '</div><div class="tiny muted">' + h(e.id) + ' · joined ' + (e.joinDate ? fd(e.joinDate) : '—') + '</div></div>' + (pct !== null ? '<div class="pct ' + pctClass(pct) + '">' + pct + '%</div>' : '') + '</div>' +
        '<div class="grid2" style="margin-top:8px"><input type="number" step="any" name="target" placeholder="Target" value="' + h(p.target || '') + '" required><input type="number" step="any" name="achieved" placeholder="Achieved" value="' + h(p.achieved || '') + '"></div>' +
        '<div class="row" style="margin-top:8px"><input type="text" name="remark" placeholder="Remark" value="' + h(p.remark || '') + '"><button class="btn sm">Save</button></div></form></div>';
    }).join('');
    return '<div class="row" style="margin-bottom:10px"><input type="month" data-act="admMonth" value="' + m + '" style="flex:1"><button class="btn sm ghost" data-act="dlReport" data-type="performance" data-all="1">Export all months</button></div>' +
      '<div class="tiny muted" style="margin:0 4px 10px">Set each person\'s target and what they achieved for ' + fm(m) + '. The % is worked out for you and they see it under Me → Performance.</div>' + (rows || '<div class="card">' + empty('Add employees first.') + '</div>');
  };

  function perfForm(empId) {
    var m = S.d.today.slice(0, 7);
    sheet('Set target', '<form data-form="savePerformance"><input type="hidden" name="empId" value="' + h(empId) + '">' + field('Month', '<input type="month" name="month" value="' + m + '" required>') +
      '<div class="grid2">' + field('Target', '<input type="number" step="any" name="target" required>') + field('Achieved', '<input type="number" step="any" name="achieved">') + '</div>' + field('Remark', '<input type="text" name="remark">') + '<button class="btn block">Save</button></form>');
  }

  ADMIN.tasks = function () {
    var t = S.d.admin.tasks;
    return '<button class="btn block" data-act="taskForm" style="margin-bottom:12px">+ Assign a task</button><div class="card list">' + (t.length ? t.map(function (x) {
      return '<div class="item"><div class="grow"><div class="b" style="' + (x.status === 'done' ? 'text-decoration:line-through;color:var(--muted)' : '') + '">' + h(x.title) + '</div><div class="tiny muted">' + h(x.empName) + (x.due ? ' · due ' + fd(x.due) : '') + (x.doneAt ? ' · done ' + fd(x.doneAt) : '') + '</div></div>' + chip(x.status) + '<button class="icon-btn" data-act="delTask" data-id="' + h(x.id) + '">✕</button></div>';
    }).join('') : empty('No tasks yet.')) + '</div>';
  };

  function taskForm(empId) {
    sheet('Assign a task', '<form data-form="saveTask">' + field('Employee', '<select name="empId" required>' + empOpts(empId) + '</select>') + field('Task', '<input type="text" name="title" maxlength="150" required>') +
      field('Details', '<textarea name="notes" maxlength="1000"></textarea>') + '<div class="grid2">' + field('Due date', '<input type="date" name="due">') + field('Priority', '<select name="priority">' + opts([{ v: 'normal', l: 'Normal' }, { v: 'high', l: 'High' }, { v: 'low', l: 'Low' }]) + '</select>') + '</div>' +
      '<div class="tiny muted" style="margin-bottom:10px">They get an email about the new task.</div><button class="btn block">Assign</button></form>');
  }

  ADMIN.payroll = function () {
    var d = S.d, m = S.adm.month || d.today.slice(0, 7);
    setTimeout(function () {
      Api.call('payroll', { month: m }).then(function (rows) {
        var el = $('#payList'); if (!el) return;
        var tot = {}; rows.forEach(function (p) { tot[p.currency] = (tot[p.currency] || 0) + p.net; });
        el.innerHTML = '<div class="card row"><div class="grow small muted">Total for ' + fm(m) + '</div><div class="b">' + Object.keys(tot).map(function (c) { return money(tot[c], c); }).join(' + ') + '</div></div>' + (rows.length ? rows.map(function (p) {
          return slipCard(p, false).replace('</div></div></div>', '</div></div><div class="row" style="margin-top:10px"><span class="tiny muted grow">' + h(p.name) + ' · ' + h(p.empId) + ' · ' + (p.payType === 'hourly' ? p.approvedHours + ' h' : p.presentDays + ' days present' + (p.unpaidDays ? ', ' + p.unpaidDays + ' unpaid' : '')) + '</span>' +
            (p.status === 'paid' ? '<button class="btn sm line" data-act="unpay" data-emp="' + h(p.empId) + '" data-m="' + m + '">Undo</button>' : '<button class="btn sm ok" data-act="pay" data-emp="' + h(p.empId) + '" data-m="' + m + '">Mark paid</button>') + '</div></div>');
        }).join('') : '<div class="card">' + empty('No pay for this month.') + '</div>');
      }, function (e) { toast(e.message, true); });
    }, 0);
    return '<div class="row" style="margin-bottom:10px"><input type="month" data-act="admMonth" value="' + m + '" style="flex:1"><button class="btn sm ghost" data-act="dlReport" data-type="payroll">Export</button></div><div id="payList"><div class="card">' + empty('Working out pay…') + '</div></div>' +
      '<div class="tiny muted" style="padding:0 4px">Monthly staff: salary for working days (pro-rated for joiners), minus unpaid leave, plus approved expenses. Hourly staff: approved hours × rate, plus expenses.</div>';
  };

  ADMIN.jobs = function () {
    var jobs = S.d.admin.jobs;
    return '<button class="btn block" data-act="jobForm" style="margin-bottom:12px">+ Post an internal job</button><div class="card list">' + (jobs.length ? jobs.map(function (j) {
      var closed = j.status !== 'open' || (j.closes && j.closes < S.d.today);
      return '<div class="item" data-act="jobOpen" data-id="' + h(j.id) + '" style="cursor:pointer"><div class="grow"><div class="b">' + h(j.title) + '</div><div class="tiny muted">' + jobMeta(j) + '</div></div>' +
        '<div class="right"><div class="b">' + j.applicants + '</div><div class="tiny muted">' + (j.newApplicants ? '<span style="color:var(--red)">' + j.newApplicants + ' new</span>' : 'people') + '</div></div>' + (closed ? chip('closed') : '<span class="chip approved">open</span>') + '</div>';
    }).join('') : empty('No jobs posted yet.')) + '</div>';
  };
  function jobForm(j) {
    j = j || { entity: 'ALL', type: 'Full-time', openings: 1 };
    sheet(j.id ? 'Edit job' : 'Post an internal job', '<form data-form="saveJob">' + (j.id ? '<input type="hidden" name="id" value="' + h(j.id) + '"><input type="hidden" name="status" value="' + h(j.status) + '">' : '') +
      field('Job title', '<input type="text" name="title" value="' + h(j.title) + '" required>') +
      '<div class="grid2">' + field('Department', '<input type="text" name="department" value="' + h(j.department) + '">') + field('Location', '<input type="text" name="location" value="' + h(j.location) + '" placeholder="Remote / Delhi">') + '</div>' +
      '<div class="grid2">' + field('Entity', '<select name="entity">' + entOpts(j.entity, true) + '</select>') + field('Type', '<select name="type">' + opts(S.d.settings.jobTypes || ['Full-time'], j.type) + '</select>') + '</div>' +
      '<div class="grid2">' + field('Openings', '<input type="number" name="openings" min="1" value="' + h(j.openings) + '">') + field('Apply by', '<input type="date" name="closes" value="' + h(j.closes) + '">') + '</div>' +
      field('Description', '<textarea name="description" maxlength="4000" style="min-height:120px">' + h(j.description) + '</textarea>') +
      (j.id ? '' : '<label class="check"><input type="checkbox" name="email" checked> Email all staff about this opening</label>') +
      '<button class="btn block">' + (j.id ? 'Save' : 'Post job') + '</button></form>');
  }
  function jobOpen(id) {
    var d = S.d, j = d.admin.jobs.filter(function (x) { return x.id === id; })[0]; if (!j) return;
    var apps = d.admin.applications.filter(function (a) { return a.jobId === id; });
    var closed = j.status !== 'open';
    sheet(j.title, '<div class="card job"><div class="meta" style="margin-top:0">' + jobMeta(j) + ' · ' + h(j.entity === 'ALL' ? 'All entities' : j.entity) + '</div>' + (j.description ? '<div class="desc">' + h(j.description) + '</div>' : '') +
      '<div class="row"><button class="btn sm line" data-act="jobEdit" data-id="' + h(id) + '">Edit</button><button class="btn sm ' + (closed ? 'green' : 'red') + '" data-act="jobToggle" data-id="' + h(id) + '">' + (closed ? 'Reopen' : 'Close job') + '</button></div></div>' +
      '<h3>Candidates (' + apps.length + ')</h3>' + (apps.length ? apps.map(function (a) {
        return '<div class="card"><form data-form="setApplicationStatus"><input type="hidden" name="id" value="' + h(a.id) + '"><input type="hidden" name="jobId" value="' + h(id) + '">' +
          '<div class="row top-al"><div class="grow"><div class="b">' + h(a.candidateName) + '</div><div class="tiny muted">' + (a.kind === 'refer' ? 'Referred by ' + h(a.empName) + ' (' + h(a.empId) + ')' : 'Employee ' + h(a.empId) + ' · internal applicant') + ' · ' + fd(a.createdAt) + '</div>' +
          '<div class="tiny">' + [a.candidateEmail, a.candidatePhone].filter(Boolean).map(h).join(' · ') + '</div></div>' + chip(a.status) + '</div>' +
          (a.note ? '<div class="small" style="margin:8px 0;white-space:pre-wrap">' + h(a.note) + '</div>' : '') + (a.fileId ? '<a href="#" class="small" data-act="file" data-id="' + h(a.fileId) + '">📄 ' + h(a.fileName || 'CV') + '</a>' : '') +
          (a.status === 'withdrawn' ? '<div class="tiny muted" style="margin-top:6px">Withdrawn by the employee.</div>' :
            '<div class="grid2" style="margin-top:10px"><select name="status">' + opts([{ v: 'new', l: 'New' }, { v: 'shortlisted', l: 'Shortlisted' }, { v: 'interview', l: 'Interview' }, { v: 'selected', l: 'Selected' }, { v: 'rejected', l: 'Not selected' }], a.status) + '</select><input type="text" name="comment" placeholder="Note to employee" value="' + h(a.comment) + '"></div><button class="btn sm block" style="margin-top:8px">Update & email ' + (a.kind === 'refer' ? 'referrer' : 'applicant') + '</button>') + '</form></div>';
      }).join('') : '<div class="card">' + empty('No one has applied yet.') + '</div>'));
  }

  ADMIN.reports = function () {
    var d = S.d, m = S.adm.month || d.today.slice(0, 7);
    var types = [['attendance', 'Attendance (clock in/out + location)'], ['timesheets', 'Timesheets by project'], ['leaves', 'Leave'], ['expenses', 'Expense claims'], ['payroll', 'Payroll'], ['performance', 'Performance (target vs achieved %)'], ['jobs', 'Internal job applications'], ['employees', 'Employee list']];
    return '<div class="card"><form data-form="report">' + field('Report', '<select name="type">' + opts(types.map(function (t) { return { v: t[0], l: t[1] }; })) + '</select>') +
      '<div class="grid2">' + field('Month', '<input type="month" name="month" value="' + m + '">') + field('Entity', '<select name="entity">' + entOpts('ALL', true) + '</select>') + '</div>' +
      '<button class="btn block">Download for Excel</button></form><div class="tiny muted" style="margin-top:8px">Downloads a .csv file that opens in Excel or Google Sheets. All raw data is also in the company Google Sheet.</div></div>';
  };

  ADMIN.posts = function () {
    var a = S.d.announcements;
    return '<div class="card"><form data-form="postAnnouncement">' + field('Title', '<input type="text" name="title" maxlength="150" required>') + field('Message', '<textarea name="body" maxlength="3000"></textarea>') +
      field('Who sees it', '<select name="entity">' + entOpts('ALL', true) + '</select>') + '<label class="check"><input type="checkbox" name="email" checked> Also send by email</label><button class="btn block">Post</button></form></div>' +
      '<div class="card list">' + (a.length ? a.map(function (x) { return '<div class="item"><div class="grow"><div class="b">' + h(x.title) + '</div><div class="tiny muted">' + fd(x.createdAt) + ' · ' + h(x.entity === 'ALL' ? 'Everyone' : x.entity) + '</div></div><button class="icon-btn" data-act="delPost" data-id="' + h(x.id) + '">✕</button></div>'; }).join('') : empty('Nothing posted yet.')) + '</div>';
  };

  ADMIN.setup = function () {
    var d = S.d, s = d.settings, v = cur('setup', 'projects');
    var html = seg('setup', [['projects', 'Projects'], ['holidays', 'Holidays'], ['helpline', 'Helpline'], ['company', 'Company & entities'], ['leave', 'Leave rules']], 'projects');
    if (v === 'projects') {
      html += '<div class="card"><form data-form="saveProject"><div class="grid2">' + field('Project', '<input type="text" name="name" required>') + field('Client', '<input type="text" name="client">') + '</div>' + field('For', '<select name="entity">' + entOpts('ALL', true) + '</select>') + '<button class="btn block">Add project</button></form></div>' +
        '<div class="card list">' + (d.admin.allProjects.length ? d.admin.allProjects.map(function (p) { return '<div class="item"><div class="grow"><div class="b">' + h(p.name) + '</div><div class="tiny muted">' + h(p.client || '—') + ' · ' + h(p.entity) + '</div></div>' + chip(p.status === 'closed' ? 'cancelled' : 'approved').replace(/>(cancelled|approved)</, '>' + (p.status === 'closed' ? 'closed' : 'active') + '<') + '<button class="btn sm line" data-act="projToggle" data-id="' + h(p.id) + '">' + (p.status === 'closed' ? 'Reopen' : 'Close') + '</button></div>'; }).join('') : empty('Add projects so staff can log hours.')) + '</div>';
    } else if (v === 'holidays') {
      html += '<div class="card"><form data-form="saveHoliday"><div class="grid2">' + field('Date', '<input type="date" name="date" required>') + field('Name', '<input type="text" name="name" required>') + '</div>' + field('For', '<select name="entity">' + entOpts('ALL', true) + '</select>') + '<button class="btn block">Add holiday</button></form></div>' +
        '<div class="card list">' + (d.holidays.length ? d.holidays.map(function (x) { return '<div class="item"><div class="grow"><div class="b">' + h(x.name) + '</div><div class="tiny muted">' + fdw(x.date) + ' · ' + h(x.entity) + '</div></div><button class="icon-btn" data-act="delHol" data-id="' + h(x.id) + '">✕</button></div>'; }).join('') : empty('No holidays yet.')) + '</div>';
    } else if (v === 'helpline') {
      var hl = (s.helplines || []).slice(); while (hl.length < 3) hl.push({ name: '', number: '', hours: '' });
      html += '<div class="card"><form data-form="saveHelplines"><div class="small muted" style="margin-bottom:10px">Staff tap the green <b>Help</b> button and chat with these numbers on WhatsApp. Use the full number with country code, e.g. 91 98765 43210. Leave a row empty to hide it.</div>' +
        hl.map(function (x, i) {
          return '<div class="card flat">' + '<div class="grid2">' + field('Name', '<input type="text" name="hn_' + i + '" value="' + h(x.name) + '" placeholder="' + ['HR Helpline', 'IT Support', 'Payroll'][i] + '">') + field('WhatsApp number', '<input type="tel" name="hp_' + i + '" value="' + h(x.number) + '" placeholder="91 98765 43210">') + '</div>' + field('Hours', '<input type="text" name="hh_' + i + '" value="' + h(x.hours) + '" placeholder="Mon–Sat, 10 am – 6 pm">') + '</div>';
        }).join('') + '<button class="btn block">Save helplines</button></form></div>';
    } else if (v === 'company') {
      html += '<div class="card"><form data-form="saveCompany">' + field('Company name', '<input type="text" name="companyName" value="' + h(s.companyName) + '">') + field('Tagline', '<input type="text" name="tagline" value="' + h(s.tagline) + '">') +
        '<h3>Entities</h3>' + s.entities.map(function (e, i) {
          return '<div class="card flat"><div class="grid3"><div>' + field('Code', '<input type="text" value="' + h(e.code) + '" disabled>') + '</div><div style="grid-column:span 2">' + field('Name', '<input type="text" name="en_' + i + '" value="' + h(e.name) + '">') + '</div></div>' +
            field('Currency', '<select name="ec_' + i + '">' + opts(['INR', 'USD', 'CAD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD'], e.currency) + '</select>') + '</div>';
        }).join('') +
        '<h3>Weekly off</h3><div class="pill-row">' + DAY.map(function (dn, i) { return '<label class="check" style="margin:0 8px 0 0"><input type="checkbox" name="wo_' + i + '"' + (s.weeklyOff.indexOf(i) >= 0 ? ' checked' : '') + '> ' + dn + '</label>'; }).join('') + '</div>' +
        '<label class="check" style="margin-top:12px"><input type="checkbox" name="notifyAdmin"' + (s.notifyAdmin ? ' checked' : '') + '> Email admins when staff submit leave, expenses or finish tasks</label>' +
        '<button class="btn block">Save</button></form></div>';
    } else {
      html += '<div class="card"><form data-form="saveLeaveRules">' + s.leaveTypes.map(function (t, i) {
        return '<div class="grid3" style="align-items:end"><div>' + field('Type', '<input type="text" name="ln_' + i + '" value="' + h(t.name) + '">') + '</div><div>' + field('Days / year', '<input type="number" name="ld_' + i + '" min="0" step="0.5" value="' + h(t.days) + '"' + (t.paid === false ? ' disabled' : '') + '>') + '</div><div class="small muted" style="padding-bottom:20px">' + (t.paid === false ? 'Unpaid · no limit' : 'Paid') + '</div></div>';
      }).join('') + '<div class="tiny muted" style="margin-bottom:10px">Joiners get a share for the months left in their first year.</div><button class="btn block">Save leave rules</button></form></div>';
    }
    return html;
  };

  // ---------- in-app confirm (browser pop-ups are blocked in some viewers) ----------
  function ask(msg, choices) {
    choices = choices || [{ l: 'Cancel', v: false, cls: 'line' }, { l: 'Yes', v: true }];
    return new Promise(function (resolve) {
      var v = document.createElement('div'); v.className = 'veil'; v.id = 'ask'; v.style.zIndex = 70; v.style.alignItems = 'center';
      v.innerHTML = '<div class="sheet" role="alertdialog" style="border-radius:18px;max-width:380px;margin:16px;padding:18px"><div class="b" style="font-size:16px;margin-bottom:14px">' + h(msg) + '</div><div class="row" style="justify-content:flex-end;flex-wrap:wrap">' +
        choices.map(function (c, i) { return '<button class="btn sm ' + (c.cls || '') + '" data-i="' + i + '">' + h(c.l) + '</button>'; }).join('') + '</div></div>';
      v.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-i]'); if (!b && e.target !== v) return;
        e.stopPropagation(); v.remove(); resolve(b ? choices[+b.dataset.i].v : null);
      });
      document.body.appendChild(v);
    });
  }

  // ---------- sheet (modal) ----------
  function sheet(title, body) {
    closeSheet();
    var v = document.createElement('div'); v.className = 'veil'; v.id = 'veil';
    v.innerHTML = '<div class="sheet" role="dialog" aria-label="' + h(title) + '"><div class="grab"></div><div class="sh"><h2>' + h(title) + '</h2><button class="icon-btn" data-act="close" style="font-size:20px">✕</button></div>' + body + '</div>';
    v.addEventListener('click', function (e) { if (e.target === v) closeSheet(); });
    document.body.appendChild(v); document.body.style.overflow = 'hidden';
  }
  function closeSheet() { var v = $('#veil'); if (v) v.remove(); document.body.style.overflow = ''; }

  // ---------- files & downloads ----------
  function readFile(input) {
    var f = input && input.files && input.files[0];
    if (!f) return Promise.resolve(null);
    var max = (S.d.settings.maxUploadMB || 5) * 1024 * 1024;
    if (f.size > max) return Promise.reject(new Error('File is too large (max ' + (S.d.settings.maxUploadMB || 5) + ' MB).'));
    return new Promise(function (res, rej) {
      var r = new FileReader(); r.onload = function () { res({ name: f.name, mime: f.type || 'application/octet-stream', size: f.size, base64: String(r.result).split(',')[1] }); }; r.onerror = function () { rej(new Error('Could not read the file.')); }; r.readAsDataURL(f);
    });
  }
  function openFile(fileId) {
    var w = null; try { if (!Api.demo) w = window.open('', '_blank'); } catch (e) {}
    busy(true);
    Api.call('getFile', { fileId: fileId }).then(function (f) {
      busy(false);
      if (!f) { if (w) w.close(); return toast('File not found.', true); }
      var bin = atob(f.base64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: f.mime }));
      if (/^image\//.test(f.mime)) { if (w) w.close(); sheet(f.name, '<img src="' + url + '" alt="" style="width:100%;border-radius:12px;background:#fff">'); return; }
      if (w && !w.closed) { try { w.location.href = url; return; } catch (e) {} }
      var a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    }, function (e) { busy(false); if (w) w.close(); toast(e.message, true); });
  }
  function downloadCsv(rep, entity) {
    var q = function (v) { v = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var csv = '\ufeff' + [rep.columns].concat(rep.rows).map(function (r) { return r.map(q).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'Cognotic ' + rep.type + ' ' + rep.month + (entity && entity !== 'ALL' ? ' ' + entity : '') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    var tsv = [rep.columns].concat(rep.rows).map(function (r) { return r.map(function (v) { return String(v === undefined || v === null ? '' : v).replace(/[\t\n]/g, ' '); }).join('\t'); }).join('\n');
    S._tsv = tsv;
    sheet(rep.rows.length + ' rows · ' + rep.type + ' ' + rep.month, '<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="copyTsv">Copy for Excel</button><span class="tiny muted grow">The .csv file also downloads where your browser allows it.</span></div>' +
      '<div class="card scroll-x"><table class="tbl"><thead><tr>' + rep.columns.map(function (c) { return '<th>' + h(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rep.rows.slice(0, 200).map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + h(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' + (rep.rows.length ? '' : empty('No rows for this month.')) + '</div>');
  }

  function getLocation() {
    return new Promise(function (res) {
      if (!navigator.geolocation) return res({});
      var done = false; var t = setTimeout(function () { if (!done) { done = true; res({}); } }, 9000);
      navigator.geolocation.getCurrentPosition(function (p) { if (done) return; done = true; clearTimeout(t); res({ lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5), acc: Math.round(p.coords.accuracy) }); },
        function () { if (done) return; done = true; clearTimeout(t); res({}); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
    });
  }

  // ---------- events ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab],[data-seg],[data-go],[data-act]'); if (!t) return;
    if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'checkbox')) return;
    if (t.dataset.tab) { S.tab = t.dataset.tab; render(); return; }
    if (t.dataset.seg) { S.sub[t.dataset.seg] = t.dataset.v; render(); return; }
    if (t.dataset.go) { var g = t.dataset.go.split(':'); S.tab = g[0]; if (g[1]) S.sub[g[0]] = g[1]; render(); return; }
    var a = t.dataset.act, id = t.dataset.id;
    if (t.tagName === 'A') e.preventDefault();
    switch (a) {
      case 'clockIn': case 'clockOut':
        t.disabled = true; t.textContent = 'Getting location…';
        getLocation().then(function (loc) { return act(a, loc, a === 'clockIn' ? 'Clocked in ✔' + (loc.lat ? '' : ' (no location)') : 'Clocked out ✔'); }).catch(function () { render(); });
        break;
      case 'taskDone': act('updateTask', { id: id, status: t.checked ? 'done' : 'open' }, t.checked ? 'Task done ✔' : null); break;
      case 'delTs': ask('Delete this timesheet entry?').then(function (ok) { if (ok) act('deleteTimesheet', { id: id }, 'Deleted'); }); break;
      case 'cancelLeave': ask('Cancel this leave request?').then(function (ok) { if (ok) act('cancelLeave', { id: id }, 'Leave cancelled'); }); break;
      case 'cancelExp': ask('Cancel this expense claim?').then(function (ok) { if (ok) act('cancelExpense', { id: id }, 'Claim cancelled'); }); break;
      case 'file': openFile(id); break;
      case 'delDoc': ask('Delete this document?').then(function (ok) { if (ok) act('deleteDocument', { id: id }, 'Deleted').then(function () { if ($('#veil')) closeSheet(); }); }); break;
      case 'profile': S.tab = 'me'; S.sub.me = 'profile'; render(); break;
      case 'signOut': Api.signOut(); S.d = null; showLogin(); break;
      case 'close': closeSheet(); break;
      case 'help': helpSheet(); break;
      case 'waDemo': toast('In the live app this opens a WhatsApp chat with this number.'); break;
      case 'goHelpSetup': closeSheet(); S.tab = 'admin'; S.sub.admin = 'setup'; S.sub.setup = 'helpline'; render(); break;
      case 'applyForm': applyForm(id); break;
      case 'referForm': referForm(id); break;
      case 'withdrawApp': ask('Withdraw this?').then(function (ok) { if (ok) act('withdrawApplication', { id: id }, 'Withdrawn'); }); break;
      case 'jobForm': jobForm(); break;
      case 'jobOpen': jobOpen(id); break;
      case 'jobEdit': jobForm(S.d.admin.jobs.filter(function (x) { return x.id === id; })[0]); break;
      case 'jobToggle': var jb = S.d.admin.jobs.filter(function (x) { return x.id === id; })[0]; var upd = {}; for (var k in jb) upd[k] = jb[k]; upd.status = jb.status === 'open' ? 'closed' : 'open';
        act('saveJob', upd, upd.status === 'open' ? 'Job reopened' : 'Job closed').then(function () { jobOpen(id); }); break;
      case 'copyTsv': try { navigator.clipboard.writeText(S._tsv).then(function () { toast('Copied – paste into Excel or Google Sheets'); }, function () { toast('Copy was blocked here', true); }); } catch (er) { toast('Copy was blocked here', true); } break;
      case 'decide': var c = $('#c_' + id); act('decide', { kind: t.dataset.kind, id: id, decision: t.dataset.dec, comment: c ? c.value : '' }, t.dataset.dec === 'approved' ? 'Approved ✔' : 'Rejected'); break;
      case 'approveAll':
        var p = S.d.admin.pending, items = p.leaves.map(function (x) { return { kind: 'leave', id: x.id }; }).concat(p.timesheets.map(function (x) { return { kind: 'timesheet', id: x.id }; }), p.expenses.map(function (x) { return { kind: 'expense', id: x.id }; }));
        ask('Approve all ' + items.length + ' items? Each person gets an email.').then(function (ok) { if (ok) act('decideMany', { items: items, decision: 'approved' }, 'All approved ✔'); });
        break;
      case 'empForm': empForm(); break;
      case 'empOpen': empOpen(id); break;
      case 'empEdit': empForm(S.d.admin.employees.filter(function (x) { return x.id === id; })[0]); break;
      case 'taskForm': taskForm(t.dataset.emp || ''); break;
      case 'perfForm': perfForm(t.dataset.emp); break;
      case 'delTask': ask('Delete this task?').then(function (ok) { if (ok) act('deleteTask', { id: id }, 'Task deleted'); }); break;
      case 'attForm': attForm(null); break;
      case 'attEdit': attForm((S._att || []).filter(function (x) { return x.id === id; })[0]); break;
      case 'pay': case 'unpay':
        var payArgs = { empId: t.dataset.emp, month: t.dataset.m, undo: a === 'unpay' };
        (a === 'pay' ? ask('Mark this pay as paid?', [{ l: 'Cancel', v: null, cls: 'line' }, { l: 'Paid only', v: 'quiet', cls: 'ghost' }, { l: 'Paid + email them', v: 'email', cls: 'ok' }]) : Promise.resolve('undo'))
          .then(function (c) { if (!c) return; payArgs.email = c === 'email'; act('markPaid', payArgs, a === 'pay' ? 'Marked paid ✔' : 'Undone'); });
        break;
      case 'dlReport':
        busy(true); Api.call('report', { type: t.dataset.type, month: S.adm.month || S.d.today.slice(0, 7), allMonths: !!t.dataset.all }).then(function (r) { busy(false); downloadCsv(r); }, function (er) { busy(false); toast(er.message, true); });
        break;
      case 'delPost': ask('Delete this announcement?').then(function (ok) { if (ok) act('deleteAnnouncement', { id: id }, 'Deleted'); }); break;
      case 'delHol': act('deleteHoliday', { id: id }, 'Holiday removed'); break;
      case 'projToggle': var pr = S.d.admin.allProjects.filter(function (x) { return x.id === id; })[0]; act('saveProject', { id: id, name: pr.name, client: pr.client, entity: pr.entity, status: pr.status === 'closed' ? 'active' : 'closed' }); break;
      case 'outbox':
        sheet('Emails the app would send', Demo.outbox.length ? '<div class="card list">' + Demo.outbox.map(function (m) { return '<div class="item"><div class="grow"><div class="b small">' + h(m.subject) + '</div><div class="tiny muted ellipsis">To: ' + h(m.to) + ' · ' + h(m.at) + '</div></div></div>'; }).join('') + '</div>' : empty('No emails yet. Approve something or assign a task.'));
        break;
      case 'demoReset': ask('Reset the demo data?').then(function (ok) { if (ok) { Demo.reset(); boot(); } }); break;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'demoUser') { Api.setDemoUser(t.value); S.tab = 'home'; S.sub = {}; boot(); return; }
    var a = t.dataset && t.dataset.act;
    if (a === 'taskStatus') act('updateTask', { id: t.dataset.id, status: t.value }, 'Updated');
    if (a === 'admMonth' && t.value) { S.adm.month = t.value; render(); }
    if (a === 'teamEnt') { S.sub.teamEnt = t.value; render(); }
    if (a === 'attEmp') { S.sub.attEmp = t.value; render(); }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target, name = f.dataset.form; if (!name) return;
    e.preventDefault();
    var fd = new FormData(f), x = {};
    fd.forEach(function (v, k) { if (typeof v === 'string') x[k] = v; });
    var btn = f.querySelector('button:not([type=button])'); if (btn) btn.disabled = true;
    var done = function () { if (btn) btn.disabled = false; };
    var s = S.d.settings, p;
    switch (name) {
      case 'addTimesheet': p = act('addTimesheet', x, 'Hours added ✔'); break;
      case 'requestLeave': p = act('requestLeave', x, 'Leave request sent ✔'); break;
      case 'addExpense': p = readFile(f.querySelector('[name=file]')).then(function (file) { x.file = file; return act('addExpense', x, 'Claim submitted ✔'); }); break;
      case 'uploadDocument': p = readFile(f.querySelector('[name=file]')).then(function (file) { x.file = file; return act('uploadDocument', x, 'Uploaded ✔'); }).then(function () { if (x.empId) empOpen(x.empId); }); break;
      case 'saveEmployee': x.sendWelcome = !!f.querySelector('[name=sendWelcome]:checked'); p = act('saveEmployee', x, x.id ? 'Saved ✔' : 'Employee added ✔').then(closeSheet); break;
      case 'saveAttendance': x.in = x.in.replace('T', ' ').slice(0, 16); x.out = (x.out || '').replace('T', ' ').slice(0, 16); p = act('saveAttendance', x, 'Saved ✔').then(function () { closeSheet(); render(); }); break;
      case 'savePerformance': p = act('savePerformance', x, 'Saved ✔').then(function () { if ($('#veil')) closeSheet(); }); break;
      case 'saveTask': p = act('saveTask', x, 'Task assigned ✔').then(closeSheet); break;
      case 'postAnnouncement': x.email = !!f.querySelector('[name=email]:checked'); p = act('postAnnouncement', x, 'Posted ✔'); break;
      case 'saveProject': p = act('saveProject', x, 'Project added ✔'); break;
      case 'applyJob': p = readFile(f.querySelector('[name=file]')).then(function (file) { x.file = file; return act('applyJob', x, 'Application sent ✔'); }).then(closeSheet); break;
      case 'referCandidate': p = readFile(f.querySelector('[name=file]')).then(function (file) { x.file = file; return act('referCandidate', x, 'Referral sent ✔'); }).then(closeSheet); break;
      case 'saveJob': x.email = !!f.querySelector('[name=email]:checked'); p = act('saveJob', x, x.id ? 'Saved ✔' : 'Job posted ✔').then(function () { if (x.id) jobOpen(x.id); else closeSheet(); }); break;
      case 'setApplicationStatus': p = act('setApplicationStatus', x, 'Updated – email sent ✔').then(function () { jobOpen(x.jobId); }); break;
      case 'saveHelplines':
        var hls = []; for (var hi = 0; hi < 3; hi++) hls.push({ name: x['hn_' + hi] || '', number: x['hp_' + hi] || '', hours: x['hh_' + hi] || '' });
        p = act('saveSettings', { helplines: hls }, 'Helplines saved ✔');
        break;
      case 'saveHoliday': p = act('saveHoliday', x, 'Holiday added ✔'); break;
      case 'report': busy(true); p = Api.call('report', x).then(function (r) { busy(false); downloadCsv(r, x.entity); }, function (er) { busy(false); toast(er.message, true); throw er; }); break;
      case 'saveCompany':
        var ents = s.entities.map(function (en, i) { return { code: en.code, name: x['en_' + i] || en.name, currency: x['ec_' + i] || en.currency }; });
        var wo = []; for (var i = 0; i < 7; i++) if (f.querySelector('[name=wo_' + i + ']:checked')) wo.push(i);
        p = act('saveSettings', { companyName: x.companyName, tagline: x.tagline, entities: ents, weeklyOff: wo, notifyAdmin: !!f.querySelector('[name=notifyAdmin]:checked') }, 'Saved ✔');
        break;
      case 'saveLeaveRules':
        p = act('saveSettings', { leaveTypes: s.leaveTypes.map(function (t, i) { return { code: t.code, name: x['ln_' + i] || t.name, days: t.paid === false ? 0 : num(x['ld_' + i]), paid: t.paid !== false }; }) }, 'Saved ✔');
        break;
    }
    if (p) p.then(done, function (er) { done(); if (er && !er._shown && name !== 'report') toast(er.message || 'Something went wrong', true); });
    else done();
  });

  // ---------- start ----------
  function boot() {
    if (!S.d) root.innerHTML = '<div class="splash"><img src="assets/mark.png" alt="Loading"></div>';
    var h0 = location.hash.replace('#', ''); if (h0 && VIEWS[h0]) S.tab = h0;
    return Api.call('bootstrap', {}).then(function (d) { S.d = d; if (S.tab === 'admin' && !d.isAdmin) S.tab = 'home'; render(); }, function (e) {
      if (!Api.demo) showLogin(e.auth ? '' : e.message); else root.innerHTML = '<div class="login"><div class="err">' + h(e.message) + '</div></div>';
    });
  }

  if (Api.demo) boot();
  else {
    root.innerHTML = '<div class="splash"><img src="assets/mark.png" alt="Loading"></div>';
    Api.initGis(function () { boot(); }).then(function () {
      if (Api.hasToken()) boot(); else showLogin();
    }).catch(function (e) { showLogin(e.message); });
  }

  // refresh data when the app comes back to the front
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && S.d && !$('#veil')) Api.call('bootstrap', {}).then(function (d) { S.d = d; render(); }, function () {}); });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
})();
