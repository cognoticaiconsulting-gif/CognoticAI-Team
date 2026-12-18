/* Talks to the Google backend (live) or to Demo (sample data on this device). */
var Api = (function () {
  'use strict';
  var cfg = window.APP_CONFIG || {};
  var params = new URLSearchParams(location.search);
  var demo = !cfg.BACKEND_URL || params.get('demo') === '1';
  var TOKEN_KEY = 'cognotic-team-token';
  var DEMO_USER = 'cognotic-team-demo-user';

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }

  function decode(jwt) {
    try { var p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(p)))); } catch (e) { return null; }
  }

  var token = ls(TOKEN_KEY);
  function tokenValid() { var p = token && decode(token); return !!(p && p.exp * 1000 > Date.now() + 60000); }

  var gisReady = null;
  function loadGis() {
    if (gisReady) return gisReady;
    gisReady = new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = function () { resolve(); }; s.onerror = function () { reject(new Error('Could not load Google sign-in. Check your internet.')); };
      document.head.appendChild(s);
    });
    return gisReady;
  }

  var onSignedIn = null;
  function initGis(cb) {
    onSignedIn = cb;
    return loadGis().then(function () {
      google.accounts.id.initialize({
        client_id: cfg.GOOGLE_CLIENT_ID, auto_select: true, cancel_on_tap_outside: false, use_fedcm_for_prompt: true,
        callback: function (r) { token = r.credential; ls(TOKEN_KEY, token); if (onSignedIn) onSignedIn(); }
      });
    });
  }
  function renderButton(el) {
    loadGis().then(function () { google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', width: 280 }); google.accounts.id.prompt(); });
  }
  // Silent refresh when the 1-hour Google token expires
  function refresh() {
    return new Promise(function (resolve, reject) {
      var done = false, prev = onSignedIn;
      onSignedIn = function () { done = true; onSignedIn = prev; resolve(); };
      try { google.accounts.id.prompt(function (n) { if ((n.isNotDisplayed && n.isNotDisplayed()) || (n.isSkippedMoment && n.isSkippedMoment())) { if (!done) { onSignedIn = prev; reject(new Error('signin')); } } }); }
      catch (e) { onSignedIn = prev; reject(new Error('signin')); }
      setTimeout(function () { if (!done) { onSignedIn = prev; reject(new Error('signin')); } }, 8000);
    });
  }

  function call(action, data) {
    if (demo) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          try { resolve(Demo.call(action, data, demoUser())); } catch (e) { reject(e); }
        }, 120);
      });
    }
    var go = function () {
      return fetch(cfg.BACKEND_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: token, action: action, data: data || {} }) })
        .then(function (r) { if (!r.ok) throw new Error('Server error (' + r.status + ')'); return r.json(); })
        .then(function (j) { if (!j.ok) { var e = new Error(j.error || 'Something went wrong'); if (/sign in|expired/i.test(j.error)) e.auth = true; throw e; } return j.data; });
    };
    var start = tokenValid() ? Promise.resolve() : refresh();
    return start.then(go, function () { var e = new Error('Please sign in again.'); e.auth = true; throw e; })
      .catch(function (e) { if (e.auth && tokenValid()) { return refresh().then(go); } throw e; });
  }

  function demoUser() { return ls(DEMO_USER) || 'admin@cognotic.demo'; }

  return {
    demo: demo,
    call: call,
    initGis: initGis,
    renderButton: renderButton,
    signedIn: function () { return demo || tokenValid(); },
    hasToken: function () { return !!token; },
    signOut: function () { token = null; ls(TOKEN_KEY, null); try { google.accounts.id.disableAutoSelect(); } catch (e) {} },
    demoUser: demoUser,
    setDemoUser: function (e) { ls(DEMO_USER, e); },
    profile: function () { return decode(token || '') || {}; }
  };
})();
