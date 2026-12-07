/* ABC Kochwerk – Login-Schutz (Supabase Auth, E-Mail + Passwort)
 * Einbinden im <head> VOR den App-Skripten:
 *   <script src="/necta-produktvorgaben/sbauth.js"></script>
 * Setzt window.SB_TOKEN (Nutzer-Token nach Login, sonst anon).
 * Kein externes Paket nötig.
 */
(function () {
  var SUPA_URL = 'https://ywmimuctohdmxkmexops.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3bWltdWN0b2hkbXhrbWV4b3BzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNzY5MjUsImV4cCI6MjA5MTk1MjkyNX0.eqyCjArkAla2oCxbTUMCAvYzlsJJY6AdI-QXnyKcpy0';
  var LS = 'abc_sb_session_v1';

  window.SUPA_URL = window.SUPA_URL || SUPA_URL;
  window.SB_ANON = ANON;

  function load() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
  function save(s) { try { localStorage.setItem(LS, JSON.stringify(s)); } catch (e) {} }
  function clear() { try { localStorage.removeItem(LS); } catch (e) {} }

  function setSession(tok) {
    // tok: {access_token, refresh_token, expires_in, ...}
    var expires_at = Date.now() + ((tok.expires_in || 3600) * 1000);
    var s = { access_token: tok.access_token, refresh_token: tok.refresh_token, expires_at: expires_at, email: (tok.user && tok.user.email) || (load() || {}).email };
    save(s);
    window.SB_TOKEN = s.access_token;
    scheduleRefresh(s);
    return s;
  }

  // --- Token synchron setzen, bevor App-Skripte laufen ---
  var sess = load();
  var now = Date.now();
  if (sess && sess.access_token && sess.expires_at && sess.expires_at > now + 5000) {
    window.SB_TOKEN = sess.access_token;
  } else {
    window.SB_TOKEN = ANON; // noch nicht eingeloggt (oder abgelaufen -> unten behandelt)
  }

  function authHeaders() { return { 'apikey': ANON, 'Content-Type': 'application/json' }; }

  function passwordLogin(email, password) {
    return fetch(SUPA_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: authHeaders(), body: JSON.stringify({ email: email, password: password })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }

  function refresh(refresh_token) {
    return fetch(SUPA_URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: authHeaders(), body: JSON.stringify({ refresh_token: refresh_token })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }

  var refreshTimer = null;
  function scheduleRefresh(s) {
    if (refreshTimer) clearTimeout(refreshTimer);
    var ms = (s.expires_at - Date.now()) - 60000; // 1 Min vor Ablauf
    if (ms < 5000) ms = 5000;
    refreshTimer = setTimeout(doRefresh, ms);
  }
  function doRefresh() {
    var s = load();
    if (!s || !s.refresh_token) return;
    refresh(s.refresh_token).then(function (res) {
      if (res.ok && res.j && res.j.access_token) { setSession(res.j); }
      else { clear(); showLogin('Sitzung abgelaufen – bitte neu anmelden.'); }
    }).catch(function () {});
  }

  window.sbLogout = function () { clear(); if (refreshTimer) clearTimeout(refreshTimer); location.reload(); };

  // --- UI ---
  function el(tag, attrs, txt) { var e = document.createElement(tag); if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]); if (txt != null) e.textContent = txt; return e; }

  function showLogin(msg) {
    if (document.getElementById('sbauth-overlay')) {
      if (msg) { var m = document.getElementById('sbauth-msg'); if (m) m.textContent = msg; }
      return;
    }
    var ov = el('div', { id: 'sbauth-overlay' });
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0f2233;display:flex;align-items:center;justify-content:center;font-family:Arial,Helvetica,sans-serif;';
    var card = el('div');
    card.style.cssText = 'background:#fff;border-radius:12px;padding:28px 26px;width:340px;max-width:92vw;box-shadow:0 12px 40px rgba(0,0,0,.35);';
    var h = el('div', null, 'ABC Kochwerk – Anmeldung');
    h.style.cssText = 'font-size:18px;font-weight:700;color:#1F4E79;margin-bottom:4px;';
    var sub = el('div', null, 'Bitte mit deiner E-Mail und deinem Passwort anmelden.');
    sub.style.cssText = 'font-size:12px;color:#667;margin-bottom:18px;';
    var em = el('input', { type: 'email', placeholder: 'E-Mail', autocomplete: 'username' });
    var pw = el('input', { type: 'password', placeholder: 'Passwort', autocomplete: 'current-password' });
    [em, pw].forEach(function (i) { i.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:10px;border:1px solid #cbd5e0;border-radius:8px;font-size:14px;'; });
    var btn = el('button', null, 'Anmelden');
    btn.style.cssText = 'width:100%;padding:11px;border:0;border-radius:8px;background:#1F4E79;color:#fff;font-size:15px;font-weight:600;cursor:pointer;';
    var msgEl = el('div', { id: 'sbauth-msg' }, msg || '');
    msgEl.style.cssText = 'min-height:18px;color:#c0392b;font-size:12px;margin-top:10px;text-align:center;';

    function attempt() {
      var e = (em.value || '').trim(), p = pw.value || '';
      if (!e || !p) { msgEl.textContent = 'Bitte E-Mail und Passwort eingeben.'; return; }
      btn.disabled = true; btn.textContent = 'Anmelden…'; msgEl.textContent = '';
      passwordLogin(e, p).then(function (res) {
        if (res.ok && res.j && res.j.access_token) {
          var s = setSession(res.j); s.email = e; save(s);
          location.reload();
        } else {
          btn.disabled = false; btn.textContent = 'Anmelden';
          msgEl.textContent = (res.j && (res.j.error_description || res.j.msg || res.j.error)) || 'Anmeldung fehlgeschlagen.';
        }
      }).catch(function () { btn.disabled = false; btn.textContent = 'Anmelden'; msgEl.textContent = 'Netzwerkfehler.'; });
    }
    btn.addEventListener('click', attempt);
    pw.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') attempt(); });

    card.appendChild(h); card.appendChild(sub); card.appendChild(em); card.appendChild(pw); card.appendChild(btn); card.appendChild(msgEl);
    ov.appendChild(card);
    (document.body || document.documentElement).appendChild(ov);
    setTimeout(function () { em.focus(); }, 50);
  }

  function addLogoutButton() {
    if (document.getElementById('sbauth-logout')) return;
    if (window.top !== window.self) return; // in eingebetteten Seiten (iframe) nur einmal oben anzeigen
    var s = load();
    var box = el('div', { id: 'sbauth-bar' });
    box.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:2147483000;display:flex;gap:6px;align-items:center;font:12px Arial;opacity:.9;';
    var btnCss = 'padding:6px 12px;border:1px solid #cbd5e0;border-radius:8px;background:#fff;color:#333;font:12px Arial;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.15);';
    var badge = el('span', { id: 'sbauth-rolle', title: 'Dieses Konto darf Daten ansehen, aber nicht ändern.' }, 'Nur lesen');
    badge.style.cssText = 'display:none;padding:5px 10px;border-radius:8px;background:#fff4e5;color:#8a4b00;border:1px solid #f0c27a;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.15);';
    var pw = el('button', { id: 'sbauth-pw', title: 'Eigenes Passwort ändern' }, 'Passwort ändern');
    pw.style.cssText = btnCss;
    pw.addEventListener('click', function () { showPasswordDialog(); });
    var b = el('button', { id: 'sbauth-logout', title: (s && s.email) ? ('Angemeldet: ' + s.email) : 'Abmelden' }, 'Abmelden');
    b.style.cssText = btnCss;
    b.addEventListener('click', window.sbLogout);
    box.appendChild(badge); box.appendChild(pw); box.appendChild(b);
    document.body.appendChild(box);
    fuelleKopfSlots(s);
  }

  // Sichtbarer Abmelden-Knopf in der Kopfzeile: jede Seite kann <span data-sbauth-logout></span> setzen
  function fuelleKopfSlots(s) {
    var slots = document.querySelectorAll('[data-sbauth-logout]');
    if (!slots.length) return;
    var b = document.getElementById('sbauth-logout'); if (b) b.style.display = 'none'; // unten rechts nicht doppelt
    slots.forEach(function (slot) {
      if (slot.getAttribute('data-gefuellt')) return; slot.setAttribute('data-gefuellt', '1');
      slot.style.cssText += ';display:inline-flex;align-items:center;gap:8px;margin-left:auto;font:12px Arial;';
      var wer = el('span', { title: 'Angemeldet' }, (s && s.email) ? s.email : '');
      wer.style.cssText = 'opacity:.85;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      var k = el('button', { type: 'button', title: 'Abmelden' }, '⎋ Abmelden');
      k.style.cssText = 'padding:6px 12px;border-radius:7px;border:1px solid currentColor;background:transparent;color:inherit;font:600 12px Arial;cursor:pointer;white-space:nowrap;';
      k.addEventListener('click', window.sbLogout);
      slot.appendChild(wer); slot.appendChild(k);
    });
  }

  // --- Modulrechte (Tabelle app_rollen: admin + rechte je Modul: kein | lesen | bearbeiten).
  //     Durchgesetzt wird in der Datenbank; hier nur Anzeige/Ausblenden.
  //     Eine Seite meldet ihr Modul mit <html data-modul="ausschreibungen"> (mehrere mit Komma = eines reicht).
  var STUFE = { kein: 0, lesen: 1, bearbeiten: 2 };
  window.SB_MODULE = ['produktvorgaben', 'preise', 'dashboard', 'ausschreibungen', 'einstellungen'];
  window.sbRecht = function (modul) {
    if (window.SB_ADMIN) return 'bearbeiten';
    var r = (window.SB_RECHTE || {})[modul];
    return STUFE[r] != null ? r : 'kein';
  };
  window.sbDarf = function (modul, mind) { return STUFE[window.sbRecht(modul)] >= STUFE[mind || 'lesen']; };

  function seitenModule() {
    var m = (document.documentElement.getAttribute('data-modul') || '').trim();
    return m ? m.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [];
  }

  function zeigeKeinZugriff() {
    if (document.getElementById('sbauth-kein-zugriff')) return;
    var ov = el('div', { id: 'sbauth-kein-zugriff' });
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#f0f4f8;display:flex;align-items:center;justify-content:center;font-family:Arial,Helvetica,sans-serif;';
    var card = el('div');
    card.style.cssText = 'background:#fff;border-radius:12px;padding:28px;max-width:380px;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.12);';
    var h = el('div', null, 'Kein Zugriff');
    h.style.cssText = 'font-size:18px;font-weight:700;color:#1F4E79;margin-bottom:8px;';
    var t = el('div', null, 'Für dieses Modul hast du keine Berechtigung. Wende dich an einen Admin, wenn du Zugriff brauchst.');
    t.style.cssText = 'font-size:13px;color:#556;margin-bottom:16px;line-height:1.5;';
    var a = el('a', { href: (location.pathname.indexOf('/produktvorgaben/') >= 0 ? '../' : './') + 'index.html', target: '_top' }, '← Zur Startseite');
    a.style.cssText = 'color:#1F4E79;font-weight:600;font-size:13px;';
    var ab = el('button', { type: 'button' }, 'Abmelden');
    ab.style.cssText = 'margin-left:14px;padding:6px 12px;border:1px solid #cbd5e0;border-radius:7px;background:#fff;color:#333;font:12px Arial;cursor:pointer;';
    ab.addEventListener('click', window.sbLogout);
    card.appendChild(h); card.appendChild(t); card.appendChild(a); card.appendChild(ab); ov.appendChild(card);
    document.body.appendChild(ov);
  }

  function loadRolle() {
    window.SB_ROLLE_READY = fetch(SUPA_URL + '/rest/v1/app_rollen?select=admin,rechte', {
      headers: { 'apikey': ANON, 'Authorization': 'Bearer ' + window.SB_TOKEN }
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      var row = (rows && rows[0]) || {};
      window.SB_ADMIN = !!row.admin;
      window.SB_RECHTE = row.rechte || {};
      var mods = seitenModule();
      if (mods.length) {
        var best = 'kein';
        mods.forEach(function (m) { var r = window.sbRecht(m); if (STUFE[r] > STUFE[best]) best = r; });
        if (best === 'kein') zeigeKeinZugriff();
        var bd = document.getElementById('sbauth-rolle');
        if (bd) bd.style.display = best === 'lesen' ? 'inline-block' : 'none';
      }
      try { document.dispatchEvent(new CustomEvent('sbrechte', { detail: { admin: window.SB_ADMIN, rechte: window.SB_RECHTE } })); } catch (e) {}
      return window.SB_RECHTE;
    }).catch(function () { return null; });
  }

  // --- Passwort ändern ---
  function showPasswordDialog() {
    if (document.getElementById('sbauth-pwdlg')) return;
    var s = load() || {};
    var ov = el('div', { id: 'sbauth-pwdlg' });
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(15,34,51,.6);display:flex;align-items:center;justify-content:center;font-family:Arial,Helvetica,sans-serif;';
    var card = el('div');
    card.style.cssText = 'background:#fff;border-radius:12px;padding:24px;width:340px;max-width:92vw;box-shadow:0 12px 40px rgba(0,0,0,.35);';
    var h = el('div', null, 'Passwort ändern');
    h.style.cssText = 'font-size:17px;font-weight:700;color:#1F4E79;margin-bottom:4px;';
    var sub = el('div', null, s.email ? ('Konto: ' + s.email) : '');
    sub.style.cssText = 'font-size:12px;color:#667;margin-bottom:14px;';
    var alt = el('input', { type: 'password', placeholder: 'Aktuelles Passwort', autocomplete: 'current-password' });
    var neu = el('input', { type: 'password', placeholder: 'Neues Passwort (mind. 10 Zeichen)', autocomplete: 'new-password' });
    var neu2 = el('input', { type: 'password', placeholder: 'Neues Passwort wiederholen', autocomplete: 'new-password' });
    [alt, neu, neu2].forEach(function (i) { i.style.cssText = 'width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:10px;border:1px solid #cbd5e0;border-radius:8px;font-size:14px;'; });
    var row = el('div'); row.style.cssText = 'display:flex;gap:8px;';
    var ok = el('button', null, 'Speichern');
    ok.style.cssText = 'flex:1;padding:10px;border:0;border-radius:8px;background:#1F4E79;color:#fff;font-size:14px;font-weight:600;cursor:pointer;';
    var ab = el('button', null, 'Abbrechen');
    ab.style.cssText = 'flex:1;padding:10px;border:1px solid #cbd5e0;border-radius:8px;background:#fff;color:#333;font-size:14px;cursor:pointer;';
    var msg = el('div');
    msg.style.cssText = 'min-height:18px;font-size:12px;margin-top:10px;text-align:center;color:#c0392b;';
    function close() { ov.remove(); }
    ab.addEventListener('click', close);
    ok.addEventListener('click', function () {
      msg.style.color = '#c0392b';
      if (!alt.value || !neu.value) { msg.textContent = 'Bitte alle Felder ausfüllen.'; return; }
      if (neu.value.length < 10) { msg.textContent = 'Das neue Passwort muss mindestens 10 Zeichen haben.'; return; }
      if (neu.value !== neu2.value) { msg.textContent = 'Die neuen Passwörter stimmen nicht überein.'; return; }
      if (!s.email) { msg.textContent = 'Bitte einmal ab- und wieder anmelden.'; return; }
      ok.disabled = true; ok.textContent = 'Speichere…'; msg.textContent = '';
      // aktuelles Passwort prüfen, dann mit frischem Token ändern
      passwordLogin(s.email, alt.value).then(function (res) {
        if (!(res.ok && res.j && res.j.access_token)) throw new Error('Das aktuelle Passwort ist falsch.');
        setSession(res.j);
        return fetch(SUPA_URL + '/auth/v1/user', {
          method: 'PUT',
          headers: { 'apikey': ANON, 'Authorization': 'Bearer ' + res.j.access_token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: neu.value })
        }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.msg || j.error_description || j.message || 'Ändern fehlgeschlagen.'); }); });
      }).then(function () {
        msg.style.color = '#1a6b1a'; msg.textContent = 'Passwort geändert.';
        setTimeout(close, 1200);
      }).catch(function (e) {
        ok.disabled = false; ok.textContent = 'Speichern'; msg.textContent = e.message || 'Netzwerkfehler.';
      });
    });
    row.appendChild(ok); row.appendChild(ab);
    [h, sub, alt, neu, neu2, row, msg].forEach(function (x) { card.appendChild(x); });
    ov.appendChild(card);
    document.body.appendChild(ov);
    setTimeout(function () { alt.focus(); }, 50);
  }

  function boot() {
    var s = load();
    var t = Date.now();
    if (s && s.access_token && s.expires_at && s.expires_at > t + 5000) {
      // gültig -> nur Logout-Button + Refresh planen
      window.SB_TOKEN = s.access_token;
      scheduleRefresh(s);
      addLogoutButton();
      loadRolle();
    } else if (s && s.refresh_token) {
      // abgelaufen -> erneuern, dann neu laden
      showLogin('Sitzung wird erneuert…');
      refresh(s.refresh_token).then(function (res) {
        if (res.ok && res.j && res.j.access_token) { var ns = setSession(res.j); ns.email = s.email; save(ns); location.reload(); }
        else { clear(); showLogin('Bitte neu anmelden.'); }
      }).catch(function () { showLogin('Bitte neu anmelden.'); });
    } else {
      showLogin('');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
