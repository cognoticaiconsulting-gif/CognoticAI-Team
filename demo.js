/*
 * Demo mode: runs the real Core logic against data kept in this browser.
 * Used when config.js has no BACKEND_URL, or the link has ?demo=1.
 */
var Demo = (function () {
  'use strict';

  function MemoryStore(data, onChange) {
    this.data = data || {};
    this.onChange = onChange || function () {};
  }
  MemoryStore.prototype.list = function (t) { return (this.data[t] || []).map(function (r) { var o = {}; for (var k in r) o[k] = r[k]; return o; }); };
  MemoryStore.prototype.insert = function (t, row) {
    var cols = Core.SCHEMA[t], rec = {};
    cols.forEach(function (c) { rec[c] = row[c] === undefined || row[c] === null ? '' : String(row[c]); });
    (this.data[t] = this.data[t] || []).push(rec); this.onChange(); return rec;
  };
  MemoryStore.prototype.update = function (t, id, patch) { return this.updateWhere(t, 'id', id, patch); };
  MemoryStore.prototype.updateWhere = function (t, key, val, patch) {
    var rows = this.data[t] || [], hit = false;
    rows.forEach(function (r) { if (r[key] === val) { hit = true; for (var k in patch) if (Core.SCHEMA[t].indexOf(k) >= 0) r[k] = String(patch[k]); } });
    if (!hit) throw new Error('Record not found.');
    this.onChange();
  };
  MemoryStore.prototype.remove = function (t, id) { this.data[t] = (this.data[t] || []).filter(function (r) { return r.id !== id; }); this.onChange(); };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localNow() {
    var d = new Date();
    return { today: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), time: pad(d.getHours()) + ':' + pad(d.getMinutes()) };
  }
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3); }

  // Sample data built around "today" so the demo always looks alive
  function seed(today) {
    var add = Core._.addDays, pm = Core._.prevMonth, m = today.slice(0, 7);
    var m1 = pm(m, 1), m2 = pm(m, 2), m3 = pm(m, 3);
    var E = [
      ['CON-001', 'CON', 'Arunesh (Admin)', 'admin@cognotic.demo', 'admin', 'Director', 'Management', '2023-04-01', 'monthly', 0, 0],
      ['CON-002', 'CON', 'Priya Sharma', 'priya@cognotic.demo', 'employee', 'AI Consultant', 'Consulting', '2024-06-10', 'monthly', 85000, 0],
      ['CON-003', 'CON', 'Rahul Verma', 'rahul@cognotic.demo', 'employee', 'Data Engineer', 'Engineering', '2025-01-15', 'monthly', 70000, 0],
      ['LLC-001', 'LLC', 'Neha Kapoor', 'neha@cognotic.demo', 'employee', 'Business Analyst', 'Delivery', '2024-09-02', 'monthly', 60000, 0],
      ['INC-001', 'INC', 'Vikram Singh', 'vikram@cognotic.demo', 'employee', 'ML Contractor', 'Engineering', m1 + '-05', 'hourly', 0, 1200]
    ].map(function (r) { return { id: r[0], entity: r[1], name: r[2], email: r[3], phone: '', role: r[4], designation: r[5], department: r[6], joinDate: r[7], payType: r[8], salary: String(r[9]), rate: String(r[10]), status: 'active', createdAt: r[7] + ' 09:00' }; });
    var P = [['p1', 'GenAI Pilot – Retail', 'ShopKart', 'CON'], ['p2', 'Data Platform Revamp', 'FinEdge', 'ALL'], ['p3', 'Internal / Training', '', 'ALL']]
      .map(function (r) { return { id: r[0], name: r[1], client: r[2], entity: r[3], status: 'active' }; });
    var year = today.slice(0, 4);
    var H = [[year + '-01-26', 'Republic Day'], [year + '-08-15', 'Independence Day'], [year + '-10-02', 'Gandhi Jayanti'], [year + '-12-25', 'Christmas'], [(+year + 1) + '-01-01', 'New Year']]
      .map(function (r, i) { return { id: 'h' + i, date: r[0], name: r[1], entity: 'ALL' }; });
    var att = [], ts = [];
    ['CON-002', 'CON-003', 'LLC-001'].forEach(function (id, k) {
      for (var i = 1; i <= 20; i++) {
        var d = add(today, -i), wd = new Date(d + 'T00:00:00Z').getUTCDay();
        if (wd === 0) continue;
        var inT = '09:' + pad(10 + ((i * 7 + k * 5) % 40)), outT = '18:' + pad((i * 11 + k * 3) % 50);
        var mins = (18 * 60 + +outT.slice(3)) - (9 * 60 + +inT.slice(3));
        att.push({ id: 'a' + id + i, empId: id, date: d, in: d + ' ' + inT, out: d + ' ' + outT, inLat: '28.6139', inLng: '77.2090', inAcc: '20', outLat: '28.6139', outLng: '77.2090', outAcc: '25', minutes: String(mins), note: '', editedBy: '' });
        if (i <= 10) ts.push({ id: 't' + id + i, empId: id, date: d, projectId: k === 2 ? 'p2' : 'p1', hours: '7.5', note: k === 2 ? 'Requirements workshop' : 'Model evaluation', status: i <= 2 ? 'pending' : 'approved', decidedBy: i <= 2 ? '' : 'CON-001', decidedAt: '', comment: '', createdAt: d + ' 18:00' });
      }
    });
    var nowT = localNow().time, startM = Math.max(5, (+nowT.slice(0, 2)) * 60 + (+nowT.slice(3)) - 200), startT = Math.min(startM, 9 * 60 + 12);
    var inToday = pad(Math.floor(startT / 60)) + ':' + pad(startT % 60);
    att.push({ id: 'atoday1', empId: 'CON-002', date: today, in: today + ' ' + inToday, out: '', inLat: '28.6139', inLng: '77.2090', inAcc: '18', outLat: '', outLng: '', outAcc: '', minutes: '', note: '', editedBy: '' });
    for (var i = 1; i <= 12; i++) { var d2 = add(today, -i); ts.push({ id: 'tv' + i, empId: 'INC-001', date: d2, projectId: 'p2', hours: '6', note: 'Pipeline work', status: i <= 1 ? 'pending' : 'approved', decidedBy: '', decidedAt: '', comment: '', createdAt: d2 }); }
    var wdays = function (f, t) { return String(Core._.workingDays(f, t, Core.DEFAULT_SETTINGS, Core._.holidaysFor(H, 'CON')) || 1); };
    var L = [
      { id: 'l1', empId: 'CON-003', type: 'CL', from: add(today, 6), to: add(today, 7), half: '', days: wdays(add(today, 6), add(today, 7)), reason: 'Family function', status: 'pending', decidedBy: '', decidedAt: '', comment: '', createdAt: today + ' 10:00' },
      { id: 'l2', empId: 'CON-002', type: 'SL', from: m1 + '-12', to: m1 + '-12', half: '', days: '1', reason: 'Fever', status: 'approved', decidedBy: 'CON-001', decidedAt: '', comment: 'Get well soon', createdAt: m1 + '-12' }
    ];
    var PF = [];
    [['CON-002', [10, 12, 9]], ['CON-003', [8, 7, 9]], ['LLC-001', [6, 6, 7]]].forEach(function (r) {
      [m3, m2, m1].forEach(function (mm, j) { PF.push({ id: 'pf' + r[0] + j, empId: r[0], month: mm, target: '10', achieved: String(r[1][j]), remark: r[1][j] >= 10 ? 'Target met – great work' : r[1][j] >= 8 ? 'Close to target' : 'Needs focus on pipeline', updatedAt: mm + '-28' }); });
    });
    var X = [{ id: 'x1', empId: 'LLC-001', date: add(today, -3), category: 'Travel', amount: '1450', note: 'Cab to client office', fileId: '', fileName: '', status: 'pending', decidedBy: '', decidedAt: '', comment: '', createdAt: add(today, -3) }];
    var T = [
      { id: 'k1', empId: 'CON-002', title: 'Prepare GenAI pilot demo', notes: 'Use the retail dataset; 10 min walkthrough', due: add(today, 2), priority: 'high', status: 'in progress', createdAt: add(today, -4), doneAt: '' },
      { id: 'k2', empId: 'CON-003', title: 'Fix nightly ETL failure', notes: '', due: add(today, 1), priority: 'normal', status: 'open', createdAt: add(today, -1), doneAt: '' },
      { id: 'k3', empId: 'LLC-001', title: 'Client requirements doc', notes: '', due: add(today, -1), priority: 'normal', status: 'done', createdAt: add(today, -6), doneAt: add(today, -1) }
    ];
    var AN = [{ id: 'n1', title: 'Welcome to the Cognotic Team app', body: 'Clock in every working day, log your hours, and apply for leave here. Questions? Reply to the admin.', entity: 'ALL', by: 'Arunesh', createdAt: add(today, -2) + ' 10:00' }];
    var J = [
      { id: 'j1', title: 'Senior GenAI Engineer', department: 'Engineering', entity: 'CON', location: 'Remote / Delhi', type: 'Full-time', openings: '2', description: 'Build LLM apps for retail and finance clients.\n• 3+ years Python\n• RAG, evaluation, prompt design\n• Client-facing demos', closes: add(today, 14), status: 'open', by: 'Arunesh', createdAt: add(today, -3) + ' 11:00' },
      { id: 'j2', title: 'Business Analyst – US accounts', department: 'Delivery', entity: 'INC', location: 'Remote (US hours)', type: 'Contract', openings: '1', description: 'Own requirements and sprint demos for two US clients.', closes: add(today, 7), status: 'open', by: 'Arunesh', createdAt: add(today, -1) + ' 16:30' },
      { id: 'j3', title: 'Data Engineering Intern', department: 'Engineering', entity: 'ALL', location: 'Delhi', type: 'Internship', openings: '1', description: 'Six-month internship.', closes: add(today, -5), status: 'closed', by: 'Arunesh', createdAt: add(today, -40) + ' 10:00' }
    ];
    var AP = [
      { id: 'ap1', jobId: 'j1', empId: 'CON-003', kind: 'apply', candidateName: 'Rahul Verma', candidateEmail: 'rahul@cognotic.demo', candidatePhone: '', note: 'Built our ETL; keen to move into GenAI.', fileId: '', fileName: '', status: 'shortlisted', comment: 'Tech round next week', createdAt: add(today, -2) + ' 12:00', updatedAt: add(today, -1) },
      { id: 'ap2', jobId: 'j1', empId: 'LLC-001', kind: 'refer', candidateName: 'Ankit Mehra', candidateEmail: 'ankit@example.com', candidatePhone: '98xxxxxx10', note: 'Ex-colleague, strong in RAG.', fileId: '', fileName: '', status: 'new', comment: '', createdAt: add(today, -1) + ' 09:40', updatedAt: '' }
    ];
    var SET = [{ key: 'helplines', value: JSON.stringify([{ name: 'HR Helpline', number: '919800000001', hours: 'Mon–Sat, 10 am – 6 pm' }, { name: 'IT Support', number: '919800000002', hours: 'Mon–Fri, 9 am – 7 pm' }]) }];
    return { Jobs: J, Applications: AP, Employees: E, Attendance: att, Projects: P, Timesheets: ts, Leaves: L, Holidays: H, Performance: PF, Expenses: X, Tasks: T, Announcements: AN, Documents: [], Payroll: [{ id: 'pay1', empId: 'CON-002', month: m1, status: 'paid', paidOn: m + '-01', net: '85000', note: '' }], Settings: SET };
  }

  var KEY = 'cognotic-team-demo-v2';
  var FILES = 'cognotic-team-demo-files';
  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var memFiles = {};
  var state = null;
  function load() {
    if (state) return state;
    var raw = safeGet(KEY);
    try { state = raw ? JSON.parse(raw) : null; } catch (e) { state = null; }
    if (!state) state = seed(localNow().today);
    try { memFiles = JSON.parse(safeGet(FILES) || '{}'); } catch (e) { memFiles = {}; }
    return state;
  }
  function save() { safeSet(KEY, JSON.stringify(state)); }

  function call(action, data, email) {
    var now = localNow();
    var store = new MemoryStore(load(), save);
    var ctx = {
      store: store, email: email, today: now.today, time: now.time, uid: uid, adminEmails: ['admin@cognotic.demo'], appUrl: '',
      mail: function (to, subject) { Demo.outbox.unshift({ to: to, subject: subject, at: now.today + ' ' + now.time }); Demo.outbox.length = Math.min(Demo.outbox.length, 30); },
      files: {
        save: function (empId, name, mime, b64) {
          if (b64.length > 700000) throw Object.assign(new Error('Demo mode keeps files up to about 500 KB. The live app allows 5 MB.'), { userFacing: true });
          var id = 'f' + uid(); memFiles[id] = { name: name, mime: mime, base64: b64 }; safeSet(FILES, JSON.stringify(memFiles)); return id;
        },
        get: function (id) { return memFiles[id] || null; },
        trash: function (id) { delete memFiles[id]; safeSet(FILES, JSON.stringify(memFiles)); }
      }
    };
    return Core.handle(action, data, ctx);
  }

  function reset() { state = null; try { localStorage.removeItem(KEY); localStorage.removeItem(FILES); } catch (e) {} memFiles = {}; Demo.outbox.length = 0; }

  return { MemoryStore: MemoryStore, seed: seed, call: call, reset: reset, outbox: [], users: [
    { email: 'admin@cognotic.demo', label: 'Arunesh – Admin' },
    { email: 'priya@cognotic.demo', label: 'Priya – Employee (CON-002)' },
    { email: 'neha@cognotic.demo', label: 'Neha – Employee (LLC-001)' },
    { email: 'vikram@cognotic.demo', label: 'Vikram – Hourly (INC-001)' }
  ] };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Demo;
