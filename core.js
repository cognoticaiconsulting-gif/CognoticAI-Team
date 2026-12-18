/*
 * Cognotic Team — shared business logic.
 * The same file runs in two places:
 *   1. Google Apps Script backend (copy as core.gs) — the live system.
 *   2. The browser in demo mode — so the demo behaves exactly like the real app.
 * It never touches Google or the browser directly; everything comes in through `ctx`.
 */
var Core = (function () {
  'use strict';

  var VERSION = '1.1.1';

  var SCHEMA = {
    Employees: ['id', 'entity', 'name', 'email', 'phone', 'role', 'designation', 'department', 'joinDate', 'payType', 'salary', 'rate', 'status', 'createdAt'],
    Attendance: ['id', 'empId', 'date', 'in', 'out', 'inLat', 'inLng', 'inAcc', 'outLat', 'outLng', 'outAcc', 'minutes', 'note', 'editedBy'],
    Projects: ['id', 'name', 'client', 'entity', 'status'],
    Timesheets: ['id', 'empId', 'date', 'projectId', 'hours', 'note', 'status', 'decidedBy', 'decidedAt', 'comment', 'createdAt'],
    Leaves: ['id', 'empId', 'type', 'from', 'to', 'half', 'days', 'reason', 'status', 'decidedBy', 'decidedAt', 'comment', 'createdAt'],
    Holidays: ['id', 'date', 'name', 'entity'],
    Performance: ['id', 'empId', 'month', 'target', 'achieved', 'remark', 'updatedAt'],
    Expenses: ['id', 'empId', 'date', 'category', 'amount', 'note', 'fileId', 'fileName', 'status', 'decidedBy', 'decidedAt', 'comment', 'createdAt'],
    Tasks: ['id', 'empId', 'title', 'notes', 'due', 'priority', 'status', 'createdAt', 'doneAt'],
    Announcements: ['id', 'title', 'body', 'entity', 'by', 'createdAt'],
    Documents: ['id', 'empId', 'category', 'name', 'mime', 'size', 'fileId', 'uploadedBy', 'createdAt'],
    Payroll: ['id', 'empId', 'month', 'status', 'paidOn', 'net', 'note'],
    Jobs: ['id', 'title', 'department', 'entity', 'location', 'type', 'openings', 'description', 'closes', 'status', 'by', 'createdAt'],
    Applications: ['id', 'jobId', 'empId', 'kind', 'candidateName', 'candidateEmail', 'candidatePhone', 'note', 'fileId', 'fileName', 'status', 'comment', 'createdAt', 'updatedAt'],
    Settings: ['key', 'value']
  };

  var DEFAULT_SETTINGS = {
    companyName: 'Cognotic AI',
    tagline: 'Engineering what comes next. Now.',
    entities: [
      { code: 'LLC', name: 'CognoticAI LLC', currency: 'INR' },
      { code: 'CON', name: 'Cognotic AI Consulting', currency: 'INR' },
      { code: 'INC', name: 'Cognotic INC', currency: 'INR' }
    ],
    leaveTypes: [
      { code: 'CL', name: 'Casual', days: 12, paid: true },
      { code: 'SL', name: 'Sick', days: 6, paid: true },
      { code: 'EL', name: 'Earned', days: 15, paid: true },
      { code: 'UL', name: 'Unpaid', days: 0, paid: false }
    ],
    weeklyOff: [0],            // 0 = Sunday, 6 = Saturday
    workHoursPerDay: 8,
    expenseCategories: ['Travel', 'Food', 'Internet / Phone', 'Software', 'Office supplies', 'Other'],
    documentCategories: ['ID proof', 'Address proof', 'Offer / Contract', 'Certificates', 'Bank details', 'Other'],
    notifyAdmin: true,         // email admins when staff submit something
    helplines: [{ name: 'HR Helpline', number: '', hours: 'Mon–Sat, 10 am – 6 pm' }],  // WhatsApp numbers with country code
    jobTypes: ['Full-time', 'Part-time', 'Contract', 'Internship'],
    maxUploadMB: 5
  };

  // ---------- small helpers ----------
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function r2(n) { return Math.round(n * 100) / 100; }
  function str(v) { return v === undefined || v === null ? '' : String(v).trim(); }
  function fail(msg) { var e = new Error(msg); e.userFacing = true; throw e; }
  function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function isMonth(s) { return /^\d{4}-\d{2}$/.test(s); }
  function d2u(s) { var p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function u2d(u) { return new Date(u).toISOString().slice(0, 10); }
  function addDays(s, n) { return u2d(d2u(s) + n * 86400000); }
  function dow(s) { return new Date(d2u(s)).getUTCDay(); }
  function monthStart(m) { return m + '-01'; }
  function monthEnd(m) { var p = m.split('-'); return u2d(Date.UTC(+p[0], +p[1], 0)); }
  function monthOf(s) { return str(s).slice(0, 7); }
  function prevMonth(m, k) { var p = m.split('-'); var d = new Date(Date.UTC(+p[0], +p[1] - 1 - (k || 1), 1)); return d.toISOString().slice(0, 7); }
  function dtMinutes(s) { // 'YYYY-MM-DD HH:mm' -> minutes since epoch
    var p = s.split(' '); var t = (p[1] || '00:00').split(':');
    return d2u(p[0]) / 60000 + (+t[0]) * 60 + (+t[1]);
  }
  function clipRange(from, to, a, b) { var f = from > a ? from : a; var t = to < b ? to : b; return f <= t ? [f, t] : null; }
  function esc(s) { return str(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- settings ----------
  function loadSettings(store) {
    var s = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    store.list('Settings').forEach(function (r) {
      if (!r.key) return;
      try { s[r.key] = JSON.parse(r.value); } catch (e) { s[r.key] = r.value; }
    });
    return s;
  }

  function entityOf(settings, code) {
    for (var i = 0; i < settings.entities.length; i++) if (settings.entities[i].code === code) return settings.entities[i];
    return { code: code, name: code, currency: 'INR' };
  }

  function holidaysFor(holidays, entity) {
    var set = {};
    holidays.forEach(function (h) { if (h.entity === 'ALL' || !h.entity || h.entity === entity) set[h.date] = h.name; });
    return set;
  }

  // Working days between two dates (inclusive), skipping weekly offs and holidays
  function workingDays(from, to, settings, holSet) {
    if (!isDate(from) || !isDate(to) || from > to) return 0;
    var n = 0, d = from, guard = 0;
    while (d <= to && guard++ < 800) {
      if (settings.weeklyOff.indexOf(dow(d)) < 0 && !holSet[d]) n++;
      d = addDays(d, 1);
    }
    return n;
  }

  // ---------- context / auth ----------
  function resolveUser(ctx) {
    var email = str(ctx.email).toLowerCase();
    if (!email) fail('Please sign in.');
    var emps = ctx.store.list('Employees');
    var me = null;
    for (var i = 0; i < emps.length; i++) if (str(emps[i].email).toLowerCase() === email) { me = emps[i]; break; }
    var adminList = (ctx.adminEmails || []).map(function (e) { return str(e).toLowerCase(); });
    if (!me && adminList.indexOf(email) >= 0) {
      // First login of an owner/admin: create their record automatically.
      me = ctx.store.insert('Employees', {
        id: nextEmpId(ctx.store, 'CON'), entity: 'CON', name: ctx.name || email.split('@')[0], email: email, phone: '',
        role: 'admin', designation: 'Director', department: 'Management', joinDate: ctx.today, payType: 'monthly',
        salary: '0', rate: '0', status: 'active', createdAt: ctx.today + ' ' + ctx.time
      });
    }
    if (!me) fail('This Google account (' + email + ') is not registered. Ask your admin to add you.');
    if (me.status === 'inactive') fail('Your account is inactive. Please contact your admin.');
    if (adminList.indexOf(email) >= 0 && me.role !== 'admin') me.role = 'admin';
    return me;
  }

  function nextEmpId(store, prefix) {
    var max = 0;
    store.list('Employees').forEach(function (e) {
      var m = new RegExp('^' + prefix + '-(\\d+)$').exec(e.id);
      if (m) max = Math.max(max, +m[1]);
    });
    return prefix + '-' + ('00' + (max + 1)).slice(-3);
  }

  // Owners/admins with no pay set up are not counted as staff in payroll and the daily board
  function isStaff(e) { return e.status !== 'inactive' && (e.role !== 'admin' || num(e.salary) > 0 || num(e.rate) > 0); }

  function requireAdmin(me) { if (me.role !== 'admin') fail('Only an admin can do this.'); }

  function empName(emps, id) { for (var i = 0; i < emps.length; i++) if (emps[i].id === id) return emps[i].name; return id; }
  function findEmp(emps, id) { for (var i = 0; i < emps.length; i++) if (emps[i].id === id) return emps[i]; return null; }
  function adminEmails(store) {
    return store.list('Employees').filter(function (e) { return e.role === 'admin' && e.status !== 'inactive' && e.email; }).map(function (e) { return e.email; });
  }

  // ---------- email ----------
  function sendMail(ctx, to, subject, lines) {
    if (!ctx.mail || !to || (Array.isArray(to) && !to.length)) return;
    var s = ctx.settings;
    var html = '<div style="font-family:Arial,sans-serif;max-width:560px;color:#0e1116">' +
      '<div style="background:#0e1116;color:#fff;padding:14px 18px;border-radius:10px 10px 0 0;font-weight:bold;border-bottom:4px solid #1565ff">' + esc(s.companyName) + ' · Team</div>' +
      '<div style="border:1px solid #dfe5f2;border-top:0;padding:18px;border-radius:0 0 10px 10px">' +
      lines.map(function (l) { return '<p style="margin:0 0 10px">' + l + '</p>'; }).join('') +
      (ctx.appUrl ? '<p style="margin-top:16px"><a href="' + esc(ctx.appUrl) + '" style="background:#1565ff;color:#fff;padding:9px 16px;border-radius:8px;text-decoration:none">Open the app</a></p>' : '') +
      '</div></div>';
    try { ctx.mail(Array.isArray(to) ? to.join(',') : to, '[' + s.companyName + '] ' + subject, html); } catch (e) { /* never block the action on email */ }
  }

  // ---------- leave ----------
  function leaveAllowance(type, emp, year) {
    if (!type.days) return 0;
    var j = str(emp.joinDate);
    if (isDate(j) && +j.slice(0, 4) === year) {
      var monthsLeft = 12 - (+j.slice(5, 7) - 1);
      return Math.round(type.days * monthsLeft / 12 * 2) / 2;
    }
    if (isDate(j) && +j.slice(0, 4) > year) return 0;
    return type.days;
  }

  function leaveBalances(emp, leaves, settings, year) {
    return settings.leaveTypes.map(function (t) {
      var used = 0, pending = 0;
      leaves.forEach(function (l) {
        if (l.empId !== emp.id || l.type !== t.code || str(l.from).slice(0, 4) !== String(year)) return;
        if (l.status === 'approved') used += num(l.days);
        if (l.status === 'pending') pending += num(l.days);
      });
      var allow = leaveAllowance(t, emp, year);
      return { code: t.code, name: t.name, paid: t.paid !== false, limited: !!t.days, allowance: allow, used: used, pending: pending, available: t.days ? r2(allow - used - pending) : null };
    });
  }

  // ---------- pay ----------
  function payslip(emp, month, d) {
    var s = d.settings, ms = monthStart(month), me = monthEnd(month);
    if (isDate(emp.joinDate) && emp.joinDate > me) return null;
    var hol = holidaysFor(d.holidays, emp.entity);
    var totalWD = workingDays(ms, me, s, hol);
    var startEligible = isDate(emp.joinDate) && emp.joinDate > ms ? emp.joinDate : ms;
    var eligibleWD = workingDays(startEligible, me, s, hol);
    var unpaidCodes = s.leaveTypes.filter(function (t) { return t.paid === false; }).map(function (t) { return t.code; });

    var unpaidDays = 0;
    d.leaves.forEach(function (l) {
      if (l.empId !== emp.id || l.status !== 'approved' || unpaidCodes.indexOf(l.type) < 0) return;
      if (l.half) { if (l.from >= ms && l.from <= me) unpaidDays += 0.5; return; }
      var c = clipRange(l.from, l.to, ms, me); if (c) unpaidDays += workingDays(c[0], c[1], s, hol);
    });
    var paidLeaveDays = 0;
    d.leaves.forEach(function (l) {
      if (l.empId !== emp.id || l.status !== 'approved' || unpaidCodes.indexOf(l.type) >= 0) return;
      if (l.half) { if (l.from >= ms && l.from <= me) paidLeaveDays += 0.5; return; }
      var c = clipRange(l.from, l.to, ms, me); if (c) paidLeaveDays += workingDays(c[0], c[1], s, hol);
    });

    var hours = 0;
    d.timesheets.forEach(function (t) { if (t.empId === emp.id && t.status === 'approved' && monthOf(t.date) === month) hours += num(t.hours); });
    var present = {};
    d.attendance.forEach(function (a) { if (a.empId === emp.id && monthOf(a.date) === month) present[a.date] = 1; });
    var expenses = 0;
    d.expenses.forEach(function (x) { if (x.empId === emp.id && x.status === 'approved' && monthOf(x.date) === month) expenses += num(x.amount); });

    var gross, deduction = 0, base = 0;
    if (emp.payType === 'hourly') {
      gross = hours * num(emp.rate);
    } else {
      base = num(emp.salary);
      gross = totalWD ? base * eligibleWD / totalWD : 0;
      deduction = totalWD ? base / totalWD * unpaidDays : 0;
    }
    var net = r2(gross - deduction + expenses);
    var paid = null;
    d.payroll.forEach(function (p) { if (p.empId === emp.id && p.month === month && p.status === 'paid') paid = p; });
    return {
      empId: emp.id, name: emp.name, entity: emp.entity, month: month, payType: emp.payType || 'monthly',
      currency: entityOf(s, emp.entity).currency,
      salary: base, rate: num(emp.rate), workingDays: totalWD, eligibleDays: eligibleWD, presentDays: Object.keys(present).length,
      paidLeaveDays: paidLeaveDays, unpaidDays: unpaidDays, approvedHours: r2(hours),
      gross: r2(gross), deduction: r2(deduction), expenses: r2(expenses), net: net,
      status: paid ? 'paid' : 'unpaid', paidOn: paid ? paid.paidOn : ''
    };
  }

  // ---------- data snapshot ----------
  function snapshot(store) {
    var d = {};
    Object.keys(SCHEMA).forEach(function (t) { if (t !== 'Settings') d[t.toLowerCase()] = store.list(t); });
    return d;
  }

  function bootstrap(ctx) {
    var store = ctx.store, me = ctx.me, s = ctx.settings;
    var d = snapshot(store); d.settings = s;
    var isAdmin = me.role === 'admin';
    var today = ctx.today, year = +today.slice(0, 4), month = today.slice(0, 7);
    var mine = function (r) { return r.empId === me.id; };
    var byDateDesc = function (a, b) { return (b.date || b.createdAt || '') < (a.date || a.createdAt || '') ? -1 : 1; };
    var since = addDays(today, -62);

    var openSession = null;
    d.attendance.forEach(function (a) { if (a.empId === me.id && a.in && !a.out) openSession = a; });

    var out = {
      version: VERSION,
      today: today, now: ctx.time,
      me: me, isAdmin: isAdmin,
      entity: entityOf(s, me.entity),
      settings: s,
      projects: d.projects.filter(function (p) { return p.status !== 'closed' && (isAdmin || !p.entity || p.entity === 'ALL' || p.entity === me.entity); }),
      holidays: d.holidays.filter(function (h) { return isAdmin || h.entity === 'ALL' || !h.entity || h.entity === me.entity; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }),
      announcements: d.announcements.filter(function (a) { return isAdmin || a.entity === 'ALL' || !a.entity || a.entity === me.entity; }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }).slice(0, 30),
      openSession: openSession,
      attendance: d.attendance.filter(function (a) { return mine(a) && a.date >= since; }).sort(byDateDesc),
      timesheets: d.timesheets.filter(function (t) { return mine(t) && t.date >= addDays(today, -120); }).sort(byDateDesc),
      leaves: d.leaves.filter(mine).sort(function (a, b) { return a.from < b.from ? 1 : -1; }),
      balances: leaveBalances(me, d.leaves, s, year),
      tasks: d.tasks.filter(mine).sort(function (a, b) { return (a.due || '9') < (b.due || '9') ? -1 : 1; }),
      expenses: d.expenses.filter(mine).sort(byDateDesc),
      documents: d.documents.filter(mine).sort(byDateDesc),
      performance: d.performance.filter(mine).sort(function (a, b) { return a.month < b.month ? 1 : -1; }),
      jobs: d.jobs.filter(function (j) { return j.status === 'open' && (!j.closes || j.closes >= today); }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }),
      applications: d.applications.filter(mine).map(function (a) { var o = {}; for (var k in a) o[k] = a[k]; var j = d.jobs.filter(function (x) { return x.id === a.jobId; })[0]; o.jobTitle = j ? j.title : 'Job'; o.jobStatus = j ? j.status : ''; return o; }).sort(byDateDesc),
      payslips: [month, prevMonth(month, 1), prevMonth(month, 2), prevMonth(month, 3)].map(function (m) { return payslip(me, m, d); }).filter(Boolean)
    };

    if (isAdmin) {
      var emps = d.employees.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; });
      var nm = function (r) { var o = {}; for (var k in r) o[k] = r[k]; o.empName = empName(emps, r.empId); o.empEntity = (findEmp(emps, r.empId) || {}).entity; return o; };
      var todayStatus = emps.filter(function (e) { return isStaff(e) || d.attendance.some(function (a) { return a.empId === e.id && a.date === today; }); }).map(function (e) {
        var sess = d.attendance.filter(function (a) { return a.empId === e.id && a.date === today; });
        var onLeave = d.leaves.some(function (l) { return l.empId === e.id && l.status === 'approved' && l.from <= today && l.to >= today; });
        var open = sess.filter(function (a) { return !a.out; })[0];
        var mins = sess.reduce(function (t, a) { return t + num(a.minutes); }, 0);
        return { empId: e.id, name: e.name, entity: e.entity, firstIn: sess.length ? sess.map(function (a) { return a.in.slice(11); }).sort()[0] : '', working: !!open, minutes: mins, onLeave: onLeave,
          lat: open ? open.inLat : (sess[0] || {}).inLat, lng: open ? open.inLng : (sess[0] || {}).inLng };
      });
      out.admin = {
        employees: emps,
        today: todayStatus,
        pending: {
          leaves: d.leaves.filter(function (l) { return l.status === 'pending'; }).map(nm),
          timesheets: d.timesheets.filter(function (t) { return t.status === 'pending'; }).map(nm),
          expenses: d.expenses.filter(function (x) { return x.status === 'pending'; }).map(nm)
        },
        tasks: d.tasks.map(nm).sort(function (a, b) { return (a.status === 'done') - (b.status === 'done') || ((a.due || '9') < (b.due || '9') ? -1 : 1); }),
        performance: d.performance.map(nm),
        documents: d.documents.map(nm).sort(byDateDesc),
        allProjects: d.projects,
        jobs: d.jobs.map(function (j) { var o = {}; for (var k in j) o[k] = j[k]; var apps = d.applications.filter(function (a) { return a.jobId === j.id && a.status !== 'withdrawn'; }); o.applicants = apps.length; o.newApplicants = apps.filter(function (a) { return a.status === 'new'; }).length; return o; })
          .sort(function (a, b) { return (a.status !== 'open') - (b.status !== 'open') || (a.createdAt < b.createdAt ? 1 : -1); }),
        applications: d.applications.map(nm).sort(byDateDesc),
        allLeaves: d.leaves.filter(function (l) { return l.status === 'approved' && l.to >= today; }).map(nm).sort(function (a, b) { return a.from < b.from ? -1 : 1; })
      };
    }
    return out;
  }

  // ---------- actions ----------
  var A = {};

  A.bootstrap = function () { return null; };

  A.clockIn = function (ctx, x) {
    var open = ctx.store.list('Attendance').filter(function (a) { return a.empId === ctx.me.id && !a.out; });
    if (open.length) fail('You are already clocked in since ' + open[0].in.slice(11) + '.');
    ctx.store.insert('Attendance', {
      id: ctx.uid(), empId: ctx.me.id, date: ctx.today, in: ctx.today + ' ' + ctx.time, out: '',
      inLat: str(x.lat), inLng: str(x.lng), inAcc: str(x.acc), outLat: '', outLng: '', outAcc: '', minutes: '', note: str(x.note).slice(0, 200), editedBy: ''
    });
  };

  A.clockOut = function (ctx, x) {
    var open = ctx.store.list('Attendance').filter(function (a) { return a.empId === ctx.me.id && !a.out; })[0];
    if (!open) fail('You are not clocked in.');
    var outStr = ctx.today + ' ' + ctx.time;
    var mins = Math.max(0, dtMinutes(outStr) - dtMinutes(open.in));
    ctx.store.update('Attendance', open.id, { out: outStr, outLat: str(x.lat), outLng: str(x.lng), outAcc: str(x.acc), minutes: String(mins), note: x.note ? str(x.note).slice(0, 200) : open.note });
  };

  A.addTimesheet = function (ctx, x) {
    var h = num(x.hours);
    if (!isDate(x.date)) fail('Pick a date.');
    if (x.date > ctx.today) fail('You cannot log time for a future date.');
    if (!(h > 0 && h <= 24)) fail('Hours must be between 0 and 24.');
    var projects = ctx.store.list('Projects');
    if (!projects.some(function (p) { return p.id === x.projectId; })) fail('Pick a project.');
    var dayTotal = ctx.store.list('Timesheets').filter(function (t) { return t.empId === ctx.me.id && t.date === x.date && t.status !== 'rejected'; })
      .reduce(function (s, t) { return s + num(t.hours); }, 0);
    if (dayTotal + h > 24) fail('That would make more than 24 hours on ' + x.date + '.');
    ctx.store.insert('Timesheets', { id: ctx.uid(), empId: ctx.me.id, date: x.date, projectId: x.projectId, hours: String(r2(h)), note: str(x.note).slice(0, 300), status: 'pending', decidedBy: '', decidedAt: '', comment: '', createdAt: ctx.today + ' ' + ctx.time });
  };

  A.deleteTimesheet = function (ctx, x) { ownPending(ctx, 'Timesheets', x.id); ctx.store.remove('Timesheets', x.id); };

  A.requestLeave = function (ctx, x) {
    var s = ctx.settings;
    var type = s.leaveTypes.filter(function (t) { return t.code === x.type; })[0];
    if (!type) fail('Pick a leave type.');
    if (!isDate(x.from)) fail('Pick a start date.');
    var to = x.half ? x.from : (x.to || x.from);
    if (!isDate(to) || to < x.from) fail('End date must be on or after the start date.');
    var hol = holidaysFor(ctx.store.list('Holidays'), ctx.me.entity);
    var days = x.half ? 0.5 : workingDays(x.from, to, s, hol);
    if (!days) fail('Those dates are all weekly offs or holidays.');
    var leaves = ctx.store.list('Leaves');
    var clash = leaves.some(function (l) { return l.empId === ctx.me.id && (l.status === 'pending' || l.status === 'approved') && !(l.to < x.from || l.from > to); });
    if (clash) fail('You already have leave on some of these dates.');
    if (type.days) {
      var bal = leaveBalances(ctx.me, leaves, s, +x.from.slice(0, 4)).filter(function (b) { return b.code === type.code; })[0];
      if (days > bal.available) fail('Not enough ' + type.name + ' leave. Available: ' + bal.available + ' day(s).');
    }
    var row = ctx.store.insert('Leaves', { id: ctx.uid(), empId: ctx.me.id, type: type.code, from: x.from, to: to, half: x.half ? str(x.half) : '', days: String(days), reason: str(x.reason).slice(0, 300), status: 'pending', decidedBy: '', decidedAt: '', comment: '', createdAt: ctx.today + ' ' + ctx.time });
    if (s.notifyAdmin) sendMail(ctx, adminEmails(ctx.store), 'Leave request from ' + ctx.me.name,
      [esc(ctx.me.name) + ' (' + ctx.me.id + ') asked for <b>' + days + ' day(s) ' + esc(type.name) + ' leave</b>: ' + row.from + (row.to !== row.from ? ' to ' + row.to : '') + (row.half ? ' (' + row.half + ' half)' : '') + '.', row.reason ? 'Reason: ' + esc(row.reason) : '']);
  };

  A.cancelLeave = function (ctx, x) {
    var l = ctx.store.list('Leaves').filter(function (r) { return r.id === x.id; })[0];
    if (!l || l.empId !== ctx.me.id) fail('Leave request not found.');
    if (l.status === 'pending' || (l.status === 'approved' && l.from > ctx.today)) ctx.store.update('Leaves', l.id, { status: 'cancelled' });
    else fail('Only pending or future leave can be cancelled.');
  };

  A.addExpense = function (ctx, x) {
    var amt = num(x.amount);
    if (!isDate(x.date) || x.date > ctx.today) fail('Pick a valid date.');
    if (!(amt > 0)) fail('Enter an amount.');
    if (ctx.settings.expenseCategories.indexOf(x.category) < 0) fail('Pick a category.');
    var file = { fileId: '', fileName: '' };
    if (x.file && x.file.base64) file = saveFile(ctx, x.file, ctx.me.id, 'Receipt');
    ctx.store.insert('Expenses', { id: ctx.uid(), empId: ctx.me.id, date: x.date, category: x.category, amount: String(r2(amt)), note: str(x.note).slice(0, 300), fileId: file.fileId, fileName: file.fileName, status: 'pending', decidedBy: '', decidedAt: '', comment: '', createdAt: ctx.today + ' ' + ctx.time });
    if (ctx.settings.notifyAdmin) sendMail(ctx, adminEmails(ctx.store), 'Expense claim from ' + ctx.me.name,
      [esc(ctx.me.name) + ' claimed <b>' + entityOf(ctx.settings, ctx.me.entity).currency + ' ' + r2(amt) + '</b> for ' + esc(x.category) + ' on ' + x.date + '.', esc(x.note)]);
  };

  A.cancelExpense = function (ctx, x) { ownPending(ctx, 'Expenses', x.id); ctx.store.update('Expenses', x.id, { status: 'cancelled' }); };

  A.updateTask = function (ctx, x) {
    var t = ctx.store.list('Tasks').filter(function (r) { return r.id === x.id; })[0];
    if (!t || (t.empId !== ctx.me.id && ctx.me.role !== 'admin')) fail('Task not found.');
    if (['open', 'in progress', 'done'].indexOf(x.status) < 0) fail('Unknown status.');
    ctx.store.update('Tasks', t.id, { status: x.status, doneAt: x.status === 'done' ? ctx.today : '' });
    if (x.status === 'done' && t.empId === ctx.me.id && ctx.settings.notifyAdmin) sendMail(ctx, adminEmails(ctx.store), 'Task done: ' + t.title, [esc(ctx.me.name) + ' marked <b>' + esc(t.title) + '</b> as done.']);
  };

  A.uploadDocument = function (ctx, x) {
    var target = ctx.me.id;
    if (x.empId && x.empId !== ctx.me.id) { requireAdmin(ctx.me); target = x.empId; }
    if (ctx.settings.documentCategories.indexOf(x.category) < 0) fail('Pick a document type.');
    if (!x.file || !x.file.base64) fail('Choose a file.');
    var f = saveFile(ctx, x.file, target, x.category);
    ctx.store.insert('Documents', { id: ctx.uid(), empId: target, category: x.category, name: f.fileName, mime: str(x.file.mime), size: String(x.file.size || ''), fileId: f.fileId, uploadedBy: ctx.me.id, createdAt: ctx.today + ' ' + ctx.time });
  };

  A.deleteDocument = function (ctx, x) {
    var doc = ctx.store.list('Documents').filter(function (r) { return r.id === x.id; })[0];
    if (!doc || (doc.empId !== ctx.me.id && ctx.me.role !== 'admin')) fail('Document not found.');
    if (ctx.files && ctx.files.trash) try { ctx.files.trash(doc.fileId); } catch (e) {}
    ctx.store.remove('Documents', doc.id);
  };

  A.getFile = function (ctx, x) {
    var docs = ctx.store.list('Documents').concat(ctx.store.list('Expenses'), ctx.store.list('Applications'));
    var row = docs.filter(function (r) { return r.fileId && r.fileId === x.fileId; })[0];
    if (!row || (row.empId !== ctx.me.id && ctx.me.role !== 'admin')) fail('File not found.');
    return ctx.files.get(row.fileId);
  };

  function saveFile(ctx, file, empId, label) {
    var max = (ctx.settings.maxUploadMB || 5) * 1024 * 1024;
    var bytes = Math.floor(str(file.base64).length * 3 / 4);
    if (bytes > max) fail('File is too large (max ' + ctx.settings.maxUploadMB + ' MB).');
    if (!ctx.files) fail('File storage is not available.');
    var name = str(file.name).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120) || 'file';
    var id = ctx.files.save(empId, label + ' - ' + name, str(file.mime) || 'application/octet-stream', file.base64);
    return { fileId: id, fileName: name };
  }

  function ownPending(ctx, table, id) {
    var r = ctx.store.list(table).filter(function (x) { return x.id === id; })[0];
    if (!r || r.empId !== ctx.me.id) fail('Item not found.');
    if (r.status !== 'pending') fail('Only pending items can be changed.');
    return r;
  }

  // ----- admin -----
  A.saveEmployee = function (ctx, x) {
    requireAdmin(ctx.me);
    var s = ctx.settings, emps = ctx.store.list('Employees');
    var email = str(x.email).toLowerCase();
    if (!str(x.name)) fail('Enter a name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Enter a valid Google email.');
    if (!s.entities.some(function (e) { return e.code === x.entity; })) fail('Pick an entity.');
    if (x.joinDate && !isDate(x.joinDate)) fail('Joining date is not valid.');
    var dupe = emps.filter(function (e) { return str(e.email).toLowerCase() === email && e.id !== x.id; })[0];
    if (dupe) fail('That email already belongs to ' + dupe.name + ' (' + dupe.id + ').');
    var rec = {
      entity: x.entity, name: str(x.name), email: email, phone: str(x.phone), role: x.role === 'admin' ? 'admin' : 'employee',
      designation: str(x.designation), department: str(x.department), joinDate: str(x.joinDate), payType: x.payType === 'hourly' ? 'hourly' : 'monthly',
      salary: String(num(x.salary)), rate: String(num(x.rate)), status: x.status === 'inactive' ? 'inactive' : 'active'
    };
    if (x.id) {
      var old = findEmp(emps, x.id); if (!old) fail('Employee not found.');
      if (old.id === ctx.me.id && (rec.role !== 'admin' || rec.status === 'inactive')) fail('You cannot remove your own admin access.');
      ctx.store.update('Employees', x.id, rec);
    } else {
      rec.id = nextEmpId(ctx.store, x.entity); rec.createdAt = ctx.today + ' ' + ctx.time;
      ctx.store.insert('Employees', rec);
      if (x.sendWelcome !== false) sendMail(ctx, email, 'Welcome to the team app',
        ['Hi ' + esc(rec.name) + ',', 'You have been added to the ' + esc(s.companyName) + ' team app as <b>' + rec.id + '</b> (' + esc(entityOf(s, rec.entity).name) + ').',
          'Open the app and tap <b>Sign in with Google</b> using this email: ' + esc(email) + '. Add it to your home screen for quick access.']);
    }
  };

  A.decide = function (ctx, x) {
    requireAdmin(ctx.me);
    var table = { leave: 'Leaves', timesheet: 'Timesheets', expense: 'Expenses' }[x.kind];
    if (!table) fail('Unknown item.');
    if (x.decision !== 'approved' && x.decision !== 'rejected') fail('Choose approve or reject.');
    var r = ctx.store.list(table).filter(function (i) { return i.id === x.id; })[0];
    if (!r) fail('Item not found.');
    if (r.status !== 'pending') fail('This was already ' + r.status + '.');
    ctx.store.update(table, r.id, { status: x.decision, decidedBy: ctx.me.id, decidedAt: ctx.today + ' ' + ctx.time, comment: str(x.comment).slice(0, 300) });
    var emp = findEmp(ctx.store.list('Employees'), r.empId);
    if (!emp) return;
    var what = x.kind === 'leave' ? 'Your leave (' + r.from + (r.to !== r.from ? ' to ' + r.to : '') + ', ' + r.days + ' day(s))'
      : x.kind === 'timesheet' ? 'Your timesheet for ' + r.date + ' (' + r.hours + ' h)'
        : 'Your expense claim of ' + entityOf(ctx.settings, emp.entity).currency + ' ' + r.amount + ' (' + esc(r.category) + ', ' + r.date + ')';
    sendMail(ctx, emp.email, (x.kind === 'leave' ? 'Leave ' : x.kind === 'timesheet' ? 'Timesheet ' : 'Expense ') + x.decision,
      ['Hi ' + esc(emp.name) + ',', what + ' was <b>' + x.decision + '</b>.', x.comment ? 'Note: ' + esc(x.comment) : '']);
  };

  A.decideMany = function (ctx, x) {
    requireAdmin(ctx.me);
    (x.items || []).forEach(function (it) { try { A.decide(ctx, { kind: it.kind, id: it.id, decision: x.decision, comment: x.comment }); } catch (e) {} });
  };

  A.saveAttendance = function (ctx, x) {
    requireAdmin(ctx.me);
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(x.in)) fail('Clock-in must look like 2026-12-18 09:30.');
    if (x.out && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(x.out)) fail('Clock-out must look like 2026-12-18 18:00.');
    if (x.out && x.out < x.in) fail('Clock-out is before clock-in.');
    var mins = x.out ? String(dtMinutes(x.out) - dtMinutes(x.in)) : '';
    if (x.id) ctx.store.update('Attendance', x.id, { in: x.in, out: x.out || '', minutes: mins, date: x.in.slice(0, 10), editedBy: ctx.me.id, note: str(x.note) });
    else {
      if (!findEmp(ctx.store.list('Employees'), x.empId)) fail('Pick an employee.');
      ctx.store.insert('Attendance', { id: ctx.uid(), empId: x.empId, date: x.in.slice(0, 10), in: x.in, out: x.out || '', inLat: '', inLng: '', inAcc: '', outLat: '', outLng: '', outAcc: '', minutes: mins, note: str(x.note), editedBy: ctx.me.id });
    }
  };

  A.listAttendance = function (ctx, x) {
    requireAdmin(ctx.me);
    var m = isMonth(x.month) ? x.month : ctx.today.slice(0, 7);
    var emps = ctx.store.list('Employees');
    return ctx.store.list('Attendance').filter(function (a) { return monthOf(a.date) === m && (!x.empId || a.empId === x.empId); })
      .map(function (a) { var o = {}; for (var k in a) o[k] = a[k]; o.empName = empName(emps, a.empId); return o; })
      .sort(function (a, b) { return a.in < b.in ? 1 : -1; });
  };

  A.saveProject = function (ctx, x) {
    requireAdmin(ctx.me);
    if (!str(x.name)) fail('Enter a project name.');
    var rec = { name: str(x.name), client: str(x.client), entity: x.entity || 'ALL', status: x.status === 'closed' ? 'closed' : 'active' };
    if (x.id) ctx.store.update('Projects', x.id, rec); else { rec.id = ctx.uid(); ctx.store.insert('Projects', rec); }
  };

  A.saveHoliday = function (ctx, x) {
    requireAdmin(ctx.me);
    if (!isDate(x.date)) fail('Pick a date.');
    if (!str(x.name)) fail('Enter the holiday name.');
    var rec = { date: x.date, name: str(x.name), entity: x.entity || 'ALL' };
    if (x.id) ctx.store.update('Holidays', x.id, rec); else { rec.id = ctx.uid(); ctx.store.insert('Holidays', rec); }
  };
  A.deleteHoliday = function (ctx, x) { requireAdmin(ctx.me); ctx.store.remove('Holidays', x.id); };

  A.savePerformance = function (ctx, x) {
    requireAdmin(ctx.me);
    if (!findEmp(ctx.store.list('Employees'), x.empId)) fail('Pick an employee.');
    if (!isMonth(x.month)) fail('Pick a month.');
    if (!(num(x.target) > 0)) fail('Target must be more than 0.');
    var rec = { empId: x.empId, month: x.month, target: String(num(x.target)), achieved: String(num(x.achieved)), remark: str(x.remark).slice(0, 500), updatedAt: ctx.today };
    var ex = ctx.store.list('Performance').filter(function (p) { return p.empId === x.empId && p.month === x.month; })[0];
    if (ex) ctx.store.update('Performance', ex.id, rec); else { rec.id = ctx.uid(); ctx.store.insert('Performance', rec); }
  };

  A.saveTask = function (ctx, x) {
    requireAdmin(ctx.me);
    var emp = findEmp(ctx.store.list('Employees'), x.empId);
    if (!emp) fail('Pick an employee.');
    if (!str(x.title)) fail('Enter a task title.');
    if (x.due && !isDate(x.due)) fail('Due date is not valid.');
    var rec = { empId: x.empId, title: str(x.title).slice(0, 150), notes: str(x.notes).slice(0, 1000), due: str(x.due), priority: ['high', 'normal', 'low'].indexOf(x.priority) >= 0 ? x.priority : 'normal' };
    if (x.id) ctx.store.update('Tasks', x.id, rec);
    else {
      rec.id = ctx.uid(); rec.status = 'open'; rec.createdAt = ctx.today; rec.doneAt = '';
      ctx.store.insert('Tasks', rec);
      sendMail(ctx, emp.email, 'New task: ' + rec.title, ['Hi ' + esc(emp.name) + ',', 'You have a new task: <b>' + esc(rec.title) + '</b>' + (rec.due ? ' (due ' + rec.due + ')' : '') + '.', esc(rec.notes)]);
    }
  };
  A.deleteTask = function (ctx, x) { requireAdmin(ctx.me); ctx.store.remove('Tasks', x.id); };

  A.postAnnouncement = function (ctx, x) {
    requireAdmin(ctx.me);
    if (!str(x.title)) fail('Enter a title.');
    var rec = { id: ctx.uid(), title: str(x.title).slice(0, 150), body: str(x.body).slice(0, 3000), entity: x.entity || 'ALL', by: ctx.me.name, createdAt: ctx.today + ' ' + ctx.time };
    ctx.store.insert('Announcements', rec);
    if (x.email) {
      var to = ctx.store.list('Employees').filter(function (e) { return e.status !== 'inactive' && (rec.entity === 'ALL' || e.entity === rec.entity); }).map(function (e) { return e.email; });
      sendMail(ctx, to, rec.title, esc(rec.body).split('\n'));
    }
  };
  A.deleteAnnouncement = function (ctx, x) { requireAdmin(ctx.me); ctx.store.remove('Announcements', x.id); };

  A.payroll = function (ctx, x) {
    requireAdmin(ctx.me);
    var m = isMonth(x.month) ? x.month : ctx.today.slice(0, 7);
    var d = snapshot(ctx.store); d.settings = ctx.settings;
    return d.employees.filter(function (e) { return isStaff(e) || d.payroll.some(function (p) { return p.empId === e.id && p.month === m; }); })
      .map(function (e) { return payslip(e, m, d); }).filter(Boolean);
  };

  A.markPaid = function (ctx, x) {
    requireAdmin(ctx.me);
    var emp = findEmp(ctx.store.list('Employees'), x.empId); if (!emp) fail('Employee not found.');
    var d = snapshot(ctx.store); d.settings = ctx.settings;
    var slip = payslip(emp, x.month, d); if (!slip) fail('No pay for that month.');
    var ex = ctx.store.list('Payroll').filter(function (p) { return p.empId === x.empId && p.month === x.month; })[0];
    if (x.undo) { if (ex) ctx.store.remove('Payroll', ex.id); return; }
    var rec = { empId: x.empId, month: x.month, status: 'paid', paidOn: ctx.today, net: String(slip.net), note: str(x.note) };
    if (ex) ctx.store.update('Payroll', ex.id, rec); else { rec.id = ctx.uid(); ctx.store.insert('Payroll', rec); }
    if (x.email) sendMail(ctx, emp.email, 'Salary for ' + x.month + ' paid', ['Hi ' + esc(emp.name) + ',', 'Your pay for <b>' + x.month + '</b> of <b>' + slip.currency + ' ' + slip.net + '</b> has been marked as paid.', 'You can see the details under Me → Pay.']);
  };

  // ----- internal jobs -----
  var APP_STATUS = ['new', 'shortlisted', 'interview', 'selected', 'rejected'];

  A.saveJob = function (ctx, x) {
    requireAdmin(ctx.me);
    if (!str(x.title)) fail('Enter a job title.');
    if (x.closes && !isDate(x.closes)) fail('Closing date is not valid.');
    var rec = { title: str(x.title).slice(0, 120), department: str(x.department).slice(0, 80), entity: x.entity || 'ALL', location: str(x.location).slice(0, 80),
      type: str(x.type) || 'Full-time', openings: String(Math.max(1, Math.round(num(x.openings) || 1))), description: str(x.description).slice(0, 4000), closes: str(x.closes), status: x.status === 'closed' ? 'closed' : 'open' };
    if (x.id) { ctx.store.update('Jobs', x.id, rec); return; }
    rec.id = ctx.uid(); rec.by = ctx.me.name; rec.createdAt = ctx.today + ' ' + ctx.time;
    ctx.store.insert('Jobs', rec);
    if (x.email) {
      var to = ctx.store.list('Employees').filter(function (e) { return e.status !== 'inactive' && e.id !== ctx.me.id; }).map(function (e) { return e.email; });
      sendMail(ctx, to, 'Internal job: ' + rec.title, ['A new internal opening is live: <b>' + esc(rec.title) + '</b>' + (rec.department ? ' · ' + esc(rec.department) : '') + (rec.location ? ' · ' + esc(rec.location) : '') + '.',
        rec.closes ? 'Apply or refer someone before <b>' + rec.closes + '</b>.' : 'Apply or refer someone in the app under Me → Jobs.']);
    }
  };

  function openJob(ctx, id) {
    var j = ctx.store.list('Jobs').filter(function (r) { return r.id === id; })[0];
    if (!j) fail('Job not found.');
    if (j.status !== 'open' || (j.closes && j.closes < ctx.today)) fail('This job is closed.');
    return j;
  }

  A.applyJob = function (ctx, x) {
    var j = openJob(ctx, x.jobId);
    var dup = ctx.store.list('Applications').some(function (a) { return a.jobId === j.id && a.empId === ctx.me.id && a.kind === 'apply' && a.status !== 'withdrawn'; });
    if (dup) fail('You have already applied for this job.');
    var f = x.file && x.file.base64 ? saveFile(ctx, x.file, ctx.me.id, 'CV') : { fileId: '', fileName: '' };
    ctx.store.insert('Applications', { id: ctx.uid(), jobId: j.id, empId: ctx.me.id, kind: 'apply', candidateName: ctx.me.name, candidateEmail: ctx.me.email, candidatePhone: ctx.me.phone,
      note: str(x.note).slice(0, 1000), fileId: f.fileId, fileName: f.fileName, status: 'new', comment: '', createdAt: ctx.today + ' ' + ctx.time, updatedAt: '' });
    if (ctx.settings.notifyAdmin) sendMail(ctx, adminEmails(ctx.store), 'Job application: ' + j.title, [esc(ctx.me.name) + ' (' + ctx.me.id + ') applied for <b>' + esc(j.title) + '</b>.', esc(x.note)]);
  };

  A.referCandidate = function (ctx, x) {
    var j = openJob(ctx, x.jobId);
    if (!str(x.name)) fail('Enter the candidate\'s name.');
    var email = str(x.email).toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Candidate email is not valid.');
    if (!email && !str(x.phone)) fail('Enter the candidate\'s email or phone.');
    var f = x.file && x.file.base64 ? saveFile(ctx, x.file, ctx.me.id, 'Referral CV') : { fileId: '', fileName: '' };
    ctx.store.insert('Applications', { id: ctx.uid(), jobId: j.id, empId: ctx.me.id, kind: 'refer', candidateName: str(x.name).slice(0, 100), candidateEmail: email, candidatePhone: str(x.phone).slice(0, 30),
      note: str(x.note).slice(0, 1000), fileId: f.fileId, fileName: f.fileName, status: 'new', comment: '', createdAt: ctx.today + ' ' + ctx.time, updatedAt: '' });
    if (ctx.settings.notifyAdmin) sendMail(ctx, adminEmails(ctx.store), 'Referral for ' + j.title, [esc(ctx.me.name) + ' referred <b>' + esc(x.name) + '</b> for <b>' + esc(j.title) + '</b>.', esc(x.note)]);
  };

  A.withdrawApplication = function (ctx, x) {
    var a = ctx.store.list('Applications').filter(function (r) { return r.id === x.id; })[0];
    if (!a || a.empId !== ctx.me.id) fail('Application not found.');
    if (a.status !== 'new') fail('Only new applications can be withdrawn.');
    ctx.store.update('Applications', a.id, { status: 'withdrawn', updatedAt: ctx.today });
  };

  A.setApplicationStatus = function (ctx, x) {
    requireAdmin(ctx.me);
    if (APP_STATUS.indexOf(x.status) < 0) fail('Unknown status.');
    var a = ctx.store.list('Applications').filter(function (r) { return r.id === x.id; })[0];
    if (!a) fail('Application not found.');
    if (a.status === 'withdrawn') fail('This application was withdrawn.');
    ctx.store.update('Applications', a.id, { status: x.status, comment: str(x.comment).slice(0, 300), updatedAt: ctx.today });
    var emp = findEmp(ctx.store.list('Employees'), a.empId);
    var j = ctx.store.list('Jobs').filter(function (r) { return r.id === a.jobId; })[0] || { title: 'the job' };
    if (emp && x.notify !== false) sendMail(ctx, emp.email, (a.kind === 'refer' ? 'Your referral' : 'Your application') + ': ' + x.status,
      ['Hi ' + esc(emp.name) + ',', (a.kind === 'refer' ? 'Your referral <b>' + esc(a.candidateName) + '</b>' : 'Your application') + ' for <b>' + esc(j.title) + '</b> is now <b>' + x.status + '</b>.', x.comment ? 'Note: ' + esc(x.comment) : '']);
  };

  A.saveSettings = function (ctx, x) {
    requireAdmin(ctx.me);
    var allowed = ['companyName', 'tagline', 'entities', 'leaveTypes', 'weeklyOff', 'workHoursPerDay', 'expenseCategories', 'documentCategories', 'notifyAdmin', 'helplines'];
    Object.keys(x || {}).forEach(function (k) {
      if (allowed.indexOf(k) < 0) return;
      var v = x[k];
      if (k === 'entities' && (!Array.isArray(v) || !v.length || v.some(function (e) { return !/^[A-Z]{2,5}$/.test(e.code) || !str(e.name); }))) fail('Each entity needs a 2-5 letter code and a name.');
      if (k === 'leaveTypes' && (!Array.isArray(v) || v.some(function (t) { return !str(t.code) || !str(t.name); }))) fail('Each leave type needs a code and a name.');
      if (k === 'helplines') {
        if (!Array.isArray(v) || v.length > 5) fail('Up to 5 helplines.');
        v = v.filter(function (hl) { return str(hl.name) || str(hl.number); }).map(function (hl) {
          var n = str(hl.number).replace(/[^\d]/g, '');
          if (!str(hl.name)) fail('Each helpline needs a name.');
          if (n && (n.length < 10 || n.length > 15)) fail('WhatsApp number for "' + str(hl.name) + '" must include the country code, e.g. 91 98765 43210.');
          return { name: str(hl.name).slice(0, 40), number: n, hours: str(hl.hours).slice(0, 60) };
        });
      }
      if (k === 'weeklyOff' && (!Array.isArray(v) || v.some(function (n) { return n < 0 || n > 6; }))) fail('Weekly off days are not valid.');
      var rows = ctx.store.list('Settings').filter(function (r) { return r.key === k; });
      var val = JSON.stringify(v);
      if (rows.length) ctx.store.updateWhere('Settings', 'key', k, { value: val }); else ctx.store.insert('Settings', { key: k, value: val });
    });
  };

  A.report = function (ctx, x) {
    requireAdmin(ctx.me);
    var m = isMonth(x.month) ? x.month : ctx.today.slice(0, 7);
    var emps = ctx.store.list('Employees');
    var ent = x.entity && x.entity !== 'ALL' ? x.entity : null;
    var okEmp = function (id) { var e = findEmp(emps, id); return e && (!ent || e.entity === ent); };
    var E = function (id) { return findEmp(emps, id) || {}; };
    var projects = ctx.store.list('Projects');
    var pName = function (id) { var p = projects.filter(function (q) { return q.id === id; })[0]; return p ? p.name : id; };
    var lt = {}; ctx.settings.leaveTypes.forEach(function (t) { lt[t.code] = t.name; });
    var cols, rows;
    switch (x.type) {
      case 'attendance':
        cols = ['Employee ID', 'Name', 'Entity', 'Date', 'Clock in', 'Clock out', 'Hours', 'Location (in)', 'Note'];
        rows = ctx.store.list('Attendance').filter(function (a) { return monthOf(a.date) === m && okEmp(a.empId); }).sort(function (a, b) { return a.in < b.in ? -1 : 1; })
          .map(function (a) { return [a.empId, E(a.empId).name, E(a.empId).entity, a.date, a.in.slice(11), a.out ? a.out.slice(11) : '', a.minutes ? r2(num(a.minutes) / 60) : '', a.inLat ? a.inLat + ',' + a.inLng : '', a.note]; });
        break;
      case 'timesheets':
        cols = ['Employee ID', 'Name', 'Entity', 'Date', 'Project', 'Hours', 'Status', 'Note'];
        rows = ctx.store.list('Timesheets').filter(function (t) { return monthOf(t.date) === m && okEmp(t.empId); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })
          .map(function (t) { return [t.empId, E(t.empId).name, E(t.empId).entity, t.date, pName(t.projectId), num(t.hours), t.status, t.note]; });
        break;
      case 'leaves':
        cols = ['Employee ID', 'Name', 'Entity', 'Type', 'From', 'To', 'Days', 'Status', 'Reason'];
        rows = ctx.store.list('Leaves').filter(function (l) { return (monthOf(l.from) === m || monthOf(l.to) === m) && okEmp(l.empId); })
          .map(function (l) { return [l.empId, E(l.empId).name, E(l.empId).entity, lt[l.type] || l.type, l.from, l.to, num(l.days), l.status, l.reason]; });
        break;
      case 'expenses':
        cols = ['Employee ID', 'Name', 'Entity', 'Date', 'Category', 'Amount', 'Currency', 'Status', 'Note'];
        rows = ctx.store.list('Expenses').filter(function (x2) { return monthOf(x2.date) === m && okEmp(x2.empId); })
          .map(function (x2) { return [x2.empId, E(x2.empId).name, E(x2.empId).entity, x2.date, x2.category, num(x2.amount), entityOf(ctx.settings, E(x2.empId).entity).currency, x2.status, x2.note]; });
        break;
      case 'payroll':
        cols = ['Employee ID', 'Name', 'Entity', 'Month', 'Pay type', 'Working days', 'Present days', 'Paid leave', 'Unpaid leave', 'Approved hours', 'Gross', 'Deduction', 'Expenses', 'Net', 'Currency', 'Status', 'Paid on'];
        rows = A.payroll(ctx, { month: m }).filter(function (p) { return okEmp(p.empId); })
          .map(function (p) { return [p.empId, p.name, p.entity, p.month, p.payType, p.workingDays, p.presentDays, p.paidLeaveDays, p.unpaidDays, p.approvedHours, p.gross, p.deduction, p.expenses, p.net, p.currency, p.status, p.paidOn]; });
        break;
      case 'performance':
        cols = ['Employee ID', 'Name', 'Entity', 'Joining date', 'Month', 'Target', 'Achieved', 'Achieved %', 'Remark'];
        rows = ctx.store.list('Performance').filter(function (p) { return (x.allMonths || p.month === m) && okEmp(p.empId); }).sort(function (a, b) { return a.empId + a.month < b.empId + b.month ? -1 : 1; })
          .map(function (p) { return [p.empId, E(p.empId).name, E(p.empId).entity, E(p.empId).joinDate, p.month, num(p.target), num(p.achieved), num(p.target) ? r2(num(p.achieved) / num(p.target) * 100) : '', p.remark]; });
        break;
      case 'jobs':
        var jobs = ctx.store.list('Jobs');
        cols = ['Job', 'Department', 'Job entity', 'Type', 'Kind', 'Candidate', 'Candidate email', 'Candidate phone', 'Employee ID', 'Employee', 'Status', 'Applied on', 'Note', 'Admin comment'];
        rows = ctx.store.list('Applications').filter(function (a) { return x.allMonths || monthOf(a.createdAt) === m; }).map(function (a) {
          var j = jobs.filter(function (q) { return q.id === a.jobId; })[0] || {};
          return [j.title, j.department, j.entity, j.type, a.kind === 'refer' ? 'Referral' : 'Applied', a.candidateName, a.candidateEmail, a.candidatePhone, a.empId, E(a.empId).name, a.status, a.createdAt.slice(0, 10), a.note, a.comment];
        });
        break;
      case 'employees':
        cols = ['Employee ID', 'Name', 'Entity', 'Email', 'Phone', 'Role', 'Designation', 'Department', 'Joining date', 'Pay type', 'Monthly salary', 'Hourly rate', 'Status'];
        rows = emps.filter(function (e) { return !ent || e.entity === ent; }).map(function (e) { return [e.id, e.name, e.entity, e.email, e.phone, e.role, e.designation, e.department, e.joinDate, e.payType, num(e.salary), num(e.rate), e.status]; });
        break;
      default: fail('Unknown report.');
    }
    return { columns: cols, rows: rows, month: m, type: x.type };
  };

  // Actions that return their own data instead of a fresh bootstrap
  var QUERY = { getFile: 1, payroll: 1, report: 1, listAttendance: 1 };

  function handle(action, data, ctx) {
    if (!A[action]) fail('Unknown action: ' + action);
    ctx.settings = loadSettings(ctx.store);
    ctx.me = resolveUser(ctx);
    var result = A[action](ctx, data || {});
    if (QUERY[action]) return result;
    if (action !== 'bootstrap') ctx.settings = loadSettings(ctx.store);
    ctx.me = resolveUser(ctx);
    return bootstrap(ctx);
  }

  var api = {
    VERSION: VERSION, SCHEMA: SCHEMA, DEFAULT_SETTINGS: DEFAULT_SETTINGS, handle: handle,
    _: { workingDays: workingDays, payslip: payslip, leaveBalances: leaveBalances, nextEmpId: nextEmpId, addDays: addDays, monthEnd: monthEnd, prevMonth: prevMonth, holidaysFor: holidaysFor }
  };
  return api;
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Core;
