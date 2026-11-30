const $ = (id) => document.getElementById(id);

// নিরাপত্তা-জাল: কোনো কারণে পুরো পাতা (body/html) স্ক্রল হয়ে গেলে (যেমন লুকানো ইনপুটে ফোকাস গেলে) সাইডবার/কনটেন্ট
// জানালার বাইরে চলে গিয়ে ফাঁকা দেখায়। তাই পাতার নিজের স্ক্রল সবসময় ০ তে ফিরিয়ে দিই (.content-এর নিজের স্ক্রল ঠিক থাকে)।
window.addEventListener(
  'scroll',
  () => {
    const se = document.scrollingElement;
    if (se && (se.scrollTop || se.scrollLeft)) se.scrollTo(0, 0);
  },
  true
);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

// ---------- R5: খোঁজার বাক্স (সারি শুধু লুকায়, কিছু মোছে না; একাধিক শব্দ = সব শব্দ মিলতে হবে) ----------
// textOf: সারির দেখা-যাওয়া লেখা + select-এর বাছা মান + text/number ঘরের মান (লুকানো অংশ ও Node log বাদ)
function textOf(node) {
  let out = '';
  (function walk(n) {
    if (n.nodeType === 3) out += n.nodeValue + ' ';
    else if (n.nodeType === 1) {
      if (n.hidden || (n.classList && n.classList.contains('node-log'))) return;
      if (n.tagName === 'SELECT') out += (n.options[n.selectedIndex] ? n.options[n.selectedIndex].text : '') + ' ';
      else if (n.tagName === 'INPUT') {
        if (n.type === 'text' || n.type === 'number') out += n.value + ' ';
      } else n.childNodes.forEach(walk);
    }
  })(node);
  return out.replace(/\s+/g, ' ').toLowerCase();
}
// getItems() = এখন খোঁজার আওতায় থাকা সারির element-এর তালিকা (প্রতিবার নতুন করে নেওয়া হয়)
function makeSearch(getItems) {
  const inp = el('input', { type: 'search', className: 'search-input', placeholder: t('search.ph') });
  inp.dataset.i18nPh = 'search.ph';
  const cnt = el('span', { className: 'search-count' });
  // আইকন inline SVG (CSP-তে data: ছবি বন্ধ, তাই CSS background নয়)
  const wrap = el('span', { className: 'search-wrap' });
  wrap.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  wrap.appendChild(inp);
  const box = el('div', { className: 'searchbar' }, wrap, cnt);
  const apply = () => {
    const words = inp.value.toLowerCase().split(/\s+/).filter(Boolean);
    const items = getItems();
    if (!words.length) {
      items.forEach((it) => (it.style.display = ''));
      cnt.textContent = '';
      return;
    }
    let shown = 0;
    for (const it of items) {
      const q = textOf(it);
      const ok = words.every((w) => q.includes(w));
      it.style.display = ok ? '' : 'none';
      if (ok) shown++;
    }
    cnt.textContent = t('search.count', shown, items.length);
  };
  inp.addEventListener('input', apply);
  return { box, apply, input: inp };
}
// R5 ধাপ ২: একটা ঘরের (holder) সরাসরি children খোঁজা; বাক্স holder-এর ঠিক ওপরে একবারই বসে
function holderSearch(holder, filter) {
  const s = makeSearch(() => Array.from(holder.children).filter(filter || (() => true)));
  holder.parentNode.insertBefore(s.box, holder);
  return s;
}

// ---------- R6: চেহারা (থিম: অটো/হালকা/গাঢ় + মূল রং) ----------
// বাছাই localStorage-এ থাকে (ভাষার মতো)। data-theme সবসময় "light"/"dark" বসে ("অটো" হলে PC-র মান থেকে হিসাব)।
const LOOK_ACCENTS = { blue: '#2563eb', green: '#16a34a', purple: '#7c3aed', orange: '#ea580c' };
let lookMode = 'auto';
let lookAccent = 'blue';
const lookMq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
try {
  const m = localStorage.getItem('themeMode');
  if (m === 'auto' || m === 'light' || m === 'dark') lookMode = m;
  const a = localStorage.getItem('accent');
  if (a && LOOK_ACCENTS[a]) lookAccent = a;
} catch {}
const lookIsDark = () => lookMode === 'dark' || (lookMode === 'auto' && !!lookMq && lookMq.matches);
function lookApply() {
  const root = document.documentElement;
  root.dataset.theme = lookIsDark() ? 'dark' : 'light';
  if (lookAccent === 'blue') delete root.dataset.accent;
  else root.dataset.accent = lookAccent;
  lookSync();
}
function lookSet(mode, accent) {
  if (mode) lookMode = mode;
  if (accent) lookAccent = accent;
  try {
    localStorage.setItem('themeMode', lookMode);
    localStorage.setItem('accent', lookAccent);
  } catch {}
  lookApply();
}
// সেটিংসের বোতাম ও সাইডবারের দ্রুত বোতাম: বাছা অবস্থা ও লেখা (ভাষা বদলালেও এখান থেকে নতুন হয়)
function lookSync() {
  const th = $('lookTheme');
  const ac = $('lookAccent');
  if (th && !th.children.length) {
    for (const m of ['auto', 'light', 'dark']) {
      const b = el('button', { type: 'button' });
      b.dataset.mode = m;
      b.addEventListener('click', () => lookSet(m, null));
      th.appendChild(b);
    }
  }
  if (ac && !ac.children.length) {
    for (const k of Object.keys(LOOK_ACCENTS)) {
      const b = el('button', { type: 'button', className: 'swatch' });
      b.dataset.accent = k;
      b.style.background = LOOK_ACCENTS[k];
      b.addEventListener('click', () => lookSet(null, k));
      ac.appendChild(b);
    }
  }
  if (th) for (const b of th.children) {
    b.textContent = t('look.' + b.dataset.mode);
    b.classList.toggle('on', b.dataset.mode === lookMode);
  }
  if (ac) for (const b of ac.children) {
    b.title = t('look.' + b.dataset.accent);
    b.classList.toggle('on', b.dataset.accent === lookAccent);
  }
  const q = $('themeBtn');
  if (q) {
    const dark = lookIsDark();
    q.firstChild.nodeValue = dark ? '☀ ' : '🌙 ';
    $('themeBtnText').textContent = t(dark ? 'look.light' : 'look.dark');
    q.title = t('look.quick');
  }
}
if (lookMq) lookMq.addEventListener('change', () => lookMode === 'auto' && lookApply());
lookApply();
$('themeBtn').addEventListener('click', () => lookSet(lookIsDark() ? 'light' : 'dark', null));

// ---------- ভাষা (i18n.js-এ LANG ও t()) ----------
let statusIsDefault = true;
function applyStatic() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach((n) => (n.textContent = t(n.dataset.i18n)));
  document.querySelectorAll('[data-i18n-html]').forEach((n) => (n.innerHTML = t(n.dataset.i18nHtml)));
  document.querySelectorAll('[data-i18n-ph]').forEach((n) => (n.placeholder = t(n.dataset.i18nPh)));
  $('langBtnText').textContent = t('lang.other');
  $('langSel').value = LANG;
  lookSync();
  if (statusIsDefault) $('status').textContent = t('status.wait');
  const meta = PAGES[currentPage];
  $('pageTitle').textContent = t(meta[0]);
  $('pageSub').textContent = t(meta[1]);
  if (currentPage === 'monitor') {
    monRender(); // গতিশীল লেখা (টেবিল, ঘটনা) নতুন ভাষায়
    resRender();
    trfRender();
    trfTop();
    mailRender(false);
  }
  if (currentPage === 'settings') updRender();
}

async function setLang(lang) {
  LANG = lang === 'en' ? 'en' : 'bn';
  try {
    localStorage.setItem('lang', LANG);
  } catch {}
  await window.api.setLang(LANG); // main.js-এর বার্তাও এই ভাষায় যাবে
  applyStatic();
  // ডাইনামিক অংশ নতুন ভাষায় আবার আঁকা
  dbsEl.textContent = '';
  for (const k of Object.keys(dbUi)) delete dbUi[k];
  $('nodeList').textContent = '';
  for (const k of Object.keys(nodeUi)) delete nodeUi[k];
  await refreshAll();
  loadSites();
  loadWwwExtra();
  if (currentPage === 'tools') loadTools();
  if (currentPage === 'backup') bkLoad();
}
$('langBtn').addEventListener('click', () => setLang(LANG === 'bn' ? 'en' : 'bn'));
// সাইডবার ছোট/বড়: বাছাই localStorage-এ থাকে (থিমের মতো)
function sideApply(collapsed) {
  document.querySelector('.app').classList.toggle('collapsed', collapsed);
}
try {
  sideApply(localStorage.getItem('sideCollapsed') === '1');
} catch {}
$('sideToggle').addEventListener('click', () => {
  const c = !document.querySelector('.app').classList.contains('collapsed');
  sideApply(c);
  try {
    localStorage.setItem('sideCollapsed', c ? '1' : '0');
  } catch {}
});
$('quitBtn').addEventListener('click', () => {
  if (confirm(t('quit.confirm'))) window.api.appQuit();
});
$('langSel').addEventListener('change', (e) => setLang(e.target.value));

// ---------- স্ট্যাটাস বার ও লগ ----------
const logs = [];
let logSearch = null;
let logList = null;
function renderLogs() {
  const panel = $('logPanel');
  if (!logSearch) {
    // খোঁজার বাক্স আলাদা থাকে, শুধু লাইনের তালিকা নতুন করে আঁকা হয় (নইলে বাক্স মুছে যেত)
    logList = el('div', {});
    logSearch = makeSearch(() => Array.from(logList.children));
    panel.textContent = '';
    panel.append(logSearch.box, logList);
  }
  logList.textContent = '';
  for (const l of logs.slice().reverse()) {
    logList.appendChild(el('div', { className: 'l' + (l.err ? ' err' : '') }, el('time', { textContent: l.time }), l.msg));
  }
  logSearch.apply();
}

function setStatus(msg) {
  msg = String(msg ?? '');
  statusIsDefault = false;
  $('status').textContent = msg;
  const err = /^(সমস্যা|Error)|⚠/.test(msg);
  const bar = $('statusbar');
  bar.classList.toggle('err', err);
  bar.classList.toggle('ok', !err && /হয়েছে|সম্পন্ন|সেভ|started|stopped|saved|installed|added|removed|loaded|changed|opened|now uses|will now use/i.test(msg));
  // ডাউনলোডের শতকরা হিসাব (ঘনঘন বদলায়) লগে রাখা হয় না
  if (msg && !/\d+%$/.test(msg)) {
    logs.push({ msg, err, time: new Date().toLocaleTimeString() });
    if (logs.length > 60) logs.shift();
    if (!$('logPanel').hidden) renderLogs();
  }
}

$('logToggle').addEventListener('click', () => {
  const panel = $('logPanel');
  panel.hidden = !panel.hidden;
  if (!panel.hidden) renderLogs();
});

// ---------- বাটনে কাজ চলার অবস্থা ----------
async function work(btn, fn) {
  if (btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('working');
  try {
    return await fn();
  } catch (err) {
    setStatus(t('err') + (err && err.message ? err.message : err));
  } finally {
    btn.classList.remove('working');
    btn.disabled = false;
    refreshAll();
  }
}
// কাজ চলাকালীন বাটন আবার চালু করে না ফেলা
function setDisabled(btn, value) {
  if (!btn.classList.contains('working')) btn.disabled = value;
}

// ---------- নেভিগেশন ----------
const PAGES = {
  services: ['page.services', 'page.services.sub'],
  sites: ['page.sites', 'page.sites.sub'],
  monitor: ['page.monitor', 'page.monitor.sub'],
  tools: ['page.tools', 'page.tools.sub'],
  backup: ['page.backup', 'page.backup.sub'],
  settings: ['page.settings', 'page.settings.sub'],
};
let currentPage = 'services';
document.querySelectorAll('.nav').forEach((btn) =>
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    currentPage = page;
    document.querySelectorAll('.nav').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === 'page-' + page));
    $('pageTitle').textContent = t(PAGES[page][0]);
    $('pageSub').textContent = t(PAGES[page][1]);
    if (page === 'sites') loadSites();
    if (page === 'monitor') monLoad();
    if (page === 'tools') loadTools();
    if (page === 'backup') bkLoad();
    if (page === 'settings') {
      appBehaviorLoad();
      mailLoad();
      updLoad();
    }
  })
);

// ---------- ওয়েব সার্ভার ----------
const portInput = $('port');
const radios = () => [...document.querySelectorAll('input[name="server"]')];
const selectedServer = () => document.querySelector('input[name="server"]:checked').value;

function updateApacheNote() {
  $('apacheNote').hidden = selectedServer() !== 'apache';
}
radios().forEach((r) =>
  r.addEventListener('change', () => {
    localStorage.setItem('server', selectedServer());
    updateApacheNote();
    loadSites(); // "নিজের" ব্যাজ নির্বাচিত সার্ভার অনুযায়ী
  })
);
{
  const saved = localStorage.getItem('server');
  const r = radios().find((x) => x.value === saved);
  if (r) r.checked = true;
  updateApacheNote();
}

function applyWeb(w) {
  const running = !!w;
  const badge = $('webBadge');
  badge.className = 'badge' + (running ? ' on' : '');
  badge.textContent = running ? t('badge.web', w.id === 'nginx' ? 'Nginx' : 'Apache', w.port) : t('badge.stopped');
  if (running) {
    const r = radios().find((x) => x.value === w.id);
    if (r) r.checked = true;
    updateApacheNote();
  }
  radios().forEach((r) => (r.disabled = running));
  setDisabled($('start'), running);
  setDisabled($('stop'), !running);
  setDisabled($('restart'), !running);
  portInput.disabled = running;
  setDisabled($('savePort'), running);
}

$('start').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('starting'));
    setStatus(await window.api.startServer(selectedServer()));
    loadSites();
  })
);
$('restart').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('starting'));
    setStatus(await window.api.restartServer());
    loadSites();
  })
);
$('stop').addEventListener('click', (e) =>
  work(e.currentTarget, async () => setStatus(await window.api.stopServer()))
);
$('savePort').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const r = await window.api.setPort('web', portInput.value);
    portInput.value = r.port;
    setStatus(r.message);
    loadSites();
  })
);

// ---------- Start All / Stop All ----------
$('startAll').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('startingAll'));
    setStatus(await window.api.startAll(selectedServer()));
    loadSites();
  })
);
$('restartAll').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('restartingAll'));
    setStatus(await window.api.restartAll());
    loadSites();
  })
);
$('stopAll').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('stoppingAll'));
    setStatus(await window.api.stopAll());
  })
);

// ---------- ডাটাবেস কার্ড ----------
const dbUi = {};
const dbsEl = $('dbs');

function buildDb(db) {
  const badge = el('span', { className: 'badge', textContent: t('badge.stopped') });
  const subEl = el('div', { className: 'card-sub', textContent: t('db.sub', db.version) });
  const portIn = el('input', { type: 'number', min: 1, max: 65535, value: db.port });
  const saveBtn = el('button', { className: 'btn sm', textContent: t('save') });
  const startBtn = el('button', { className: 'btn sm primary', textContent: '▶ Start' });
  const restartBtn = el('button', { className: 'btn sm', textContent: '↻ Restart' });
  const stopBtn = el('button', { className: 'btn sm danger', textContent: '■ Stop' });
  const auto = el('input', { type: 'checkbox', checked: db.auto });
  const adminerBtn = el('button', { className: 'btn sm', textContent: t('db.adminer') });
  const meBtn = db.id === 'mongodb' ? el('button', { className: 'btn sm', textContent: t('db.mexpress') }) : null;
  const pmaBtn = db.id === 'mysql' || db.id === 'mariadb' ? el('button', { className: 'btn sm', textContent: t('db.pma') }) : null;

  saveBtn.addEventListener('click', () =>
    work(saveBtn, async () => {
      const r = await window.api.setPort(db.id, portIn.value);
      portIn.value = r.port;
      setStatus(r.message);
    })
  );
  startBtn.addEventListener('click', () =>
    work(startBtn, async () => {
      setStatus(t('db.starting', db.label));
      setStatus(await window.api.startDb(db.id));
    })
  );
  restartBtn.addEventListener('click', () =>
    work(restartBtn, async () => {
      setStatus(t('db.starting', db.label));
      setStatus(await window.api.restartDb(db.id));
    })
  );
  stopBtn.addEventListener('click', () => work(stopBtn, async () => setStatus(await window.api.stopDb(db.id))));
  auto.addEventListener('change', () => window.api.setDbAuto(db.id, auto.checked));
  adminerBtn.addEventListener('click', () => work(adminerBtn, async () => setStatus(await window.api.openAdminer(db.id))));
  if (pmaBtn) pmaBtn.addEventListener('click', () => work(pmaBtn, async () => setStatus(await window.api.openPma(db.id))));
  if (meBtn) meBtn.addEventListener('click', () => work(meBtn, async () => setStatus(await window.api.openMongoExpress())));

  const infoEl = el('div', { className: 'info', textContent: db.info });
  const card = el(
    'div',
    { className: 'card' },
    el(
      'div',
      { className: 'card-head' },
      el('div', { className: 'card-icon', textContent: db.id === 'mysql' ? 'SQL' : db.id === 'mariadb' ? 'MD' : db.id === 'mongodb' ? 'MG' : db.id === 'redis' ? 'RD' : 'PG' }),
      el('div', {}, el('div', { className: 'card-title', textContent: db.label }), subEl),
      badge
    ),
    el(
      'div',
      { className: 'row first' },
      el('div', { className: 'field' }, el('label', { textContent: t('port') }), portIn, saveBtn),
      el('label', { className: 'switch' }, auto, el('i'), t('db.auto')),
      el('span', { className: 'spacer' }),
      startBtn,
      restartBtn,
      stopBtn
    ),
    ...(db.id === 'redis' ? [] : [el('div', { className: 'row' }, el('span', { className: 'badge tool', textContent: t('db.view') }), ...(meBtn ? [meBtn] : [adminerBtn]), ...(pmaBtn ? [pmaBtn] : []))]),
    infoEl
  );
  dbsEl.appendChild(card);
  dbUi[db.id] = { sub: subEl, badge, portIn, saveBtn, startBtn, restartBtn, stopBtn, auto, infoEl };
}

function updateDb(db) {
  const ui = dbUi[db.id];
  ui.sub.textContent = t('db.sub', db.version);
  ui.infoEl.textContent = db.info;
  ui.badge.className = 'badge' + (db.running ? ' on' : '');
  ui.badge.textContent = db.running ? t('badge.db', db.port) : t('badge.stopped');
  setDisabled(ui.startBtn, db.running);
  setDisabled(ui.stopBtn, !db.running);
  setDisabled(ui.restartBtn, !db.running);
  ui.portIn.disabled = db.running;
  setDisabled(ui.saveBtn, db.running);
  if (document.activeElement !== ui.portIn) ui.portIn.value = db.port;
}

let dbSearch = null;
async function loadDbs() {
  const dbs = await window.api.listDbs();
  for (const db of dbs) {
    if (!dbUi[db.id]) buildDb(db);
    updateDb(db);
  }
  if (!dbSearch) dbSearch = holderSearch($('dbs'));
  dbSearch.apply();
}

// ---------- সাইট ----------
function phpCell(s, php) {
  if (s.node) return el('td', { className: 'php-text', textContent: 'Node.js' });
  if (s.system) return el('td', { className: 'php-text', textContent: '—' });
  if (s.name === 'localhost') return el('td', { className: 'php-text', textContent: t('php.defaultText', php.def) });
  const sel = el('select', {});
  sel.appendChild(el('option', { value: '', textContent: t('php.default', php.def) }));
  for (const v of php.versions) sel.appendChild(el('option', { value: v, textContent: 'PHP ' + v }));
  sel.value = s.phpPinned || '';
  sel.addEventListener('change', () =>
    work(sel, async () => {
      const r = await window.api.setSitePhp(s.domain, sel.value);
      setStatus(r.message);
      await loadSites();
    })
  );
  return el('td', {}, sel);
}

function sessionCell(s) {
  if (s.system || s.node || s.name === 'localhost') return el('td', { className: 'php-text', textContent: '—' });
  const inp = el('input', { type: 'number', min: 1, max: 525600, placeholder: t('sites.sessionPh') });
  inp.style.width = '90px';
  if (s.sessionMin) inp.value = s.sessionMin;
  inp.addEventListener('change', () =>
    work(inp, async () => {
      const r = await window.api.setSiteSession(s.domain, inp.value);
      setStatus(r.message);
      await loadSites();
    })
  );
  return el('td', {}, inp);
}

// সাইট ধরে PHP সীমা: বাটন চাপলে ছোট ডায়ালগ (max_execution_time, memory_limit, max_input_time, display_errors)
function limitsCell(s) {
  if (s.system || s.node || s.name === 'localhost') return el('td', { className: 'php-text', textContent: '—' });
  const cur = s.phpIni || {};
  const n = Object.keys(cur).length;
  const btn = el('button', { className: 'btn sm', textContent: n ? t('limits.btnCustom') + ' (' + n + ')' : t('limits.btnDefault'), title: Object.entries(cur).map(([k, v]) => k + '=' + v).join('\n') });
  btn.addEventListener('click', () => {
    const dlg = el('dialog', { style: 'padding:18px; max-width:460px; border:1px solid rgba(128,128,128,.4); border-radius:10px;' });
    const fields = [
      ['max_execution_time', 'limits.maxExec', '600'],
      ['memory_limit', 'limits.memory', '512M'],
      ['max_input_time', 'limits.maxInput', '120'],
      ['display_errors', 'limits.display', 'Off'],
      ['upload_max_filesize', 'limits.upload', '512M'],
      ['post_max_size', 'limits.post', '512M'],
      ['max_input_vars', 'limits.vars', '5000'],
    ];
    const inputs = {};
    dlg.appendChild(el('b', { textContent: t('limits.title') + s.domain }));
    dlg.appendChild(el('div', { className: 'hint', textContent: t('limits.hint') }));
    for (const [k, label, ph] of fields) {
      inputs[k] = el('input', { type: 'text', placeholder: ph, value: cur[k] || '' });
      inputs[k].style.width = '100%';
      dlg.appendChild(el('div', { style: 'margin:10px 0;' }, el('label', { style: 'display:block; font-weight:600; margin-bottom:3px;', textContent: label.startsWith('limits.') ? t(label) : label }), inputs[k]));
    }
    const save = el('button', { className: 'btn sm primary', textContent: t('limits.save') });
    const cancel = el('button', { className: 'btn sm', textContent: t('limits.cancel') });
    cancel.addEventListener('click', () => dlg.close());
    save.addEventListener('click', () =>
      work(save, async () => {
        const cfg = {};
        for (const [k] of fields) cfg[k] = inputs[k].value.trim();
        const r = await window.api.setSitePhpIni(s.domain, cfg);
        setStatus(r.message);
        if (r.ok) {
          dlg.close();
          await loadSites();
        }
      })
    );
    dlg.appendChild(el('div', { style: 'display:flex; gap:8px; justify-content:flex-end; margin-top:12px;' }, cancel, save));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.appendChild(dlg);
    dlg.showModal();
  });
  return el('td', {}, btn);
}

function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
  } catch {}
  const ta = el('textarea', { value: text });
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
}

// পাবলিক ডোমেইন (Step B1 + B2): বাটন -> ডায়ালগ (নাম লেখা, DNS পরীক্ষা, সেভ, সার্টিফিকেট)
function publicBtn(s) {
  const names = s.publicNames || [];
  const btn = el('button', { className: 'btn sm', textContent: names.length ? t('pub.btnN', names.length) : t('pub.btn'), title: names.join('\n') });
  btn.addEventListener('click', () => {
    const dlg = el('dialog', { style: 'padding:18px; max-width:520px; border:1px solid rgba(128,128,128,.4); border-radius:10px;' });
    const ta = el('textarea', { rows: 3, placeholder: 'app.example.com', value: names.join('\n') });
    ta.style.width = '100%';
    const res = el('div', { className: 'hint', style: 'margin-top:8px; word-break:break-all;' });
    dlg.appendChild(el('b', { textContent: t('pub.title') + s.domain }));
    dlg.appendChild(el('div', { className: 'hint', textContent: t('pub.hint') }));
    dlg.appendChild(el('div', { style: 'margin:10px 0;' }, el('label', { style: 'display:block; font-weight:600; margin-bottom:3px;', textContent: t('pub.label') }), ta, res));
    const check = el('button', { className: 'btn sm', textContent: t('pub.check') });
    const save = el('button', { className: 'btn sm primary', textContent: t('pub.save') });
    const cancel = el('button', { className: 'btn sm', textContent: t('pub.cancel') });
    cancel.addEventListener('click', () => dlg.close());
    check.addEventListener('click', () =>
      work(check, async () => {
        res.textContent = t('pub.checking');
        const r = await window.api.checkSitePublic(ta.value);
        res.textContent = '';
        if (!r.ok) {
          res.textContent = r.message;
          return;
        }
        res.appendChild(el('div', { textContent: r.ip ? t('pub.myip', r.ip) : t('pub.noip') }));
        for (const h of r.hosts) {
          const ips = h.ips.join(', ');
          const line = el('div', { textContent: t('pub.' + h.status, h.host, ips) });
          line.style.color = h.status === 'ok' ? '#2e9d4f' : '#d1493f';
          res.appendChild(line);
        }
      })
    );
    save.addEventListener('click', () =>
      work(save, async () => {
        const r = await window.api.setSitePublic(s.domain, ta.value);
        setStatus(r.message);
        if (r.ok) {
          dlg.close();
          await loadSites();
        } else {
          res.textContent = r.message;
          res.style.color = '#d1493f';
        }
      })
    );
    dlg.appendChild(el('div', { style: 'display:flex; gap:8px; justify-content:flex-end; margin-top:12px;' }, check, cancel, save));

    // ---- সার্টিফিকেট অংশ (Step B2) ----
    const certLines = el('div', { style: 'margin:6px 0; font-size:13px; word-break:break-all;' });
    const certNote = el('div', { className: 'hint', style: 'color:#d1493f;' });
    const certLog = el('pre', { style: 'display:none; max-height:260px; overflow:auto; font-size:11px; white-space:pre-wrap; word-break:break-all; background:rgba(128,128,128,.12); padding:6px; border-radius:6px; margin:6px 0 0;' });
    const email = el('input', { type: 'text', placeholder: 'you@example.com' });
    email.style.width = '100%';
    const stg = el('input', { type: 'checkbox' });
    const get = el('button', { className: 'btn sm accent', textContent: t('cert.get') });
    const fwLine = el('div', { style: 'font-size:13px; margin:6px 0 2px;' });
    const fwBtn = el('button', { className: 'btn sm primary', textContent: t('cert.fwBtn'), style: 'display:none;' });
    fwBtn.addEventListener('click', () =>
      work(fwBtn, async () => {
        const r = await window.api.allowPublicFirewall();
        setStatus(r.message);
        await refreshCert();
      })
    );
    const refreshCert = async () => {
      let st;
      try {
        st = await window.api.acmeStatus(s.domain);
      } catch {
        return;
      }
      if (!email.value) email.value = st.email || '';
      certLines.textContent = '';
      if (!names.length) certLines.appendChild(el('div', { textContent: t('cert.noNames') }));
      for (const c of st.certs) {
        const line = el('div', { textContent: t('cert.' + c.status, c.host, c.expires, c.days) + (c.staging ? t('cert.staging') : '') });
        line.style.color = c.status === 'ok' ? '#2e9d4f' : c.status === 'none' ? '' : '#d1493f';
        certLines.appendChild(line);
      }
      fwLine.textContent = st.fwPublic ? t('cert.fwOk') : t('cert.fwNo');
      fwLine.style.color = st.fwPublic ? '#2e9d4f' : '#d1493f';
      fwBtn.style.display = st.fwPublic ? 'none' : '';
      const notes = [];
      if (st.httpsOn) {
        const h = el('div', { textContent: st.webId === 'apache' ? t('cert.httpsApache') : t('cert.httpsOn') });
        h.style.color = st.webId === 'apache' ? '#d1493f' : '#2e9d4f';
        certLines.appendChild(h);
      }
      if (!st.installed) notes.push(t('cert.notinst'));
      if (!st.serverRunning) notes.push(t('cert.srvStopped'));
      else if (!st.port80) notes.push(t('cert.port'));
      certNote.textContent = notes.join(' ');
    };
    get.addEventListener('click', () =>
      work(get, async () => {
        const typed = ta.value.toLowerCase().split(/[\s,;]+/).filter(Boolean).sort().join(' ');
        if (typed !== [...names].sort().join(' ')) {
          certNote.textContent = t('cert.unsaved');
          return;
        }
        certLog.style.display = 'none';
        const r = await window.api.acmeIssue(s.domain, email.value.trim(), stg.checked);
        setStatus(r.message);
        certNote.textContent = r.ok ? '' : r.message;
        if (r.output) {
          certLog.textContent = r.output;
          certLog.style.display = 'block';
        }
        await refreshCert();
      })
    );
    dlg.appendChild(
      el(
        'div',
        { style: 'margin-top:14px; padding-top:10px; border-top:1px solid rgba(128,128,128,.3);' },
        el('b', { textContent: t('cert.title') }),
        el('div', { className: 'hint', textContent: t('cert.hint') }),
        certLines,
        el('div', { style: 'display:flex; gap:8px; align-items:center; flex-wrap:wrap;' }, fwLine, fwBtn),
        el('label', { style: 'display:block; font-weight:600; margin:8px 0 3px;', textContent: t('cert.email') }),
        email,
        el('label', { style: 'display:flex; gap:6px; align-items:center; margin:8px 0; font-size:13px;' }, stg, el('span', { textContent: t('cert.test') })),
        el('div', { style: 'display:flex; justify-content:flex-end;' }, get),
        certNote,
        certLog
      )
    );
    refreshCert();
    dlg.addEventListener('close', () => dlg.remove());
    document.body.appendChild(dlg);
    dlg.showModal();
  });
  return btn;
}

// Tools পেজের win-acme কার্ড (Step B2): ইনস্টল অবস্থা, সার্টিফিকেট ফোল্ডার, অটো-নবায়ন
async function loadAcme() {
  const box = $('acmeBox');
  if (!box) return;
  let st;
  try {
    st = await window.api.acmeStatus();
  } catch {
    return;
  }
  box.textContent = '';
  const install = el('button', { className: 'btn sm accent', textContent: t('acme.install') });
  install.addEventListener('click', () =>
    work(install, async () => {
      const r = await window.api.acmeInstall();
      setStatus(r.message);
      await loadAcme();
    })
  );
  const folder = el('button', { className: 'btn sm', textContent: t('acme.folder') });
  folder.addEventListener('click', () => window.api.acmeFolder());
  const renew = el('button', { className: 'btn sm', textContent: t('acme.taskSet') });
  renew.addEventListener('click', () =>
    work(renew, async () => {
      const r = await window.api.acmeAutoRenew();
      setStatus(r.message);
      await loadAcme();
    })
  );
  box.appendChild(el('div', { style: 'display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-top:6px;' }, el('b', { textContent: st.installed ? t('acme.installed') : t('acme.missing') }), el('span', { style: 'flex:1' }), ...(st.installed ? [] : [install]), folder));
  box.appendChild(el('div', { style: 'display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-top:8px;' }, el('span', { textContent: st.task ? t('acme.taskOn') : t('acme.taskOff') }), el('span', { style: 'flex:1' }), ...(st.installed && !st.task ? [renew] : [])));
}

// LAN-এ শেয়ার: সুইচ + পোর্ট; চালু থাকলে http://<IP>:<পোর্ট> ও Copy
function netCell(s, net) {
  if (s.system || s.name === 'localhost' || !s.enabled) return el('td', { className: 'php-text', textContent: '—' });
  const cb = el('input', { type: 'checkbox', checked: !!s.share.on });
  const port = el('input', { type: 'number', min: 1024, max: 65535, placeholder: t('share.auto') });
  port.style.width = '78px';
  if (s.share.port) port.value = s.share.port;
  const save = () =>
    work(cb, async () => {
      const r = await window.api.setSiteShare(s.domain, cb.checked, port.value);
      setStatus(r.message);
      await loadSites();
    });
  cb.addEventListener('change', save);
  port.addEventListener('change', save);
  const kids = [el('label', { className: 'switch', title: t('share.tip') }, cb, el('i')), ' ', port];
  if (s.share.on && s.share.port) {
    const ip = net.ips[0];
    if (ip) {
      const url = `http://${ip}:${s.share.port}`;
      const btn = el('button', { className: 'btn sm', textContent: t('share.copy') });
      btn.addEventListener('click', async () => {
        await copyText(url);
        setStatus(t('share.copied', url));
      });
      kids.push(el('div', { className: 'hint', style: 'margin-top:4px; word-break:break-all;' }, url, ' ', btn));
    } else {
      kids.push(el('div', { className: 'hint', textContent: t('share.noip') }));
    }
  }
  kids.push(el('div', { style: 'margin-top:6px;' }, publicBtn(s)));
  return el('td', {}, ...kids);
}

function renderShareBar(net) {
  const bar = $('shareBar');
  bar.textContent = '';
  const ipText = net.ips.length ? net.ips.join(', ') : t('share.noip');
  const row = el('div', { className: 'row first' }, el('b', { textContent: t('share.title') }), el('span', { className: 'hint', textContent: ' ' + t('share.ip') + ': ' + ipText }));
  if (net.fw.known) {
    row.appendChild(el('span', { className: 'badge ' + (net.fw.ok ? 'ok' : ''), textContent: net.fw.ok ? t('share.fw.ok') : t('share.fw.no') }));
    if (!net.fw.ok) {
      const b = el('button', { className: 'btn sm primary', textContent: t('share.fw.btn') });
      b.addEventListener('click', () =>
        work(b, async () => {
          const r = await window.api.allowFirewall();
          setStatus(r.message);
          await loadSites();
        })
      );
      row.appendChild(b);
    }
  }
  bar.appendChild(row);
  bar.appendChild(el('div', { className: 'hint', textContent: t('share.hint') }));
}

function folderCell(s) {
  const a = el('a', { className: 'link', textContent: s.root, title: t('sites.openFolder') });
  a.addEventListener('click', async () => {
    const r = await window.api.openSiteFolder(s.domain);
    if (!r.ok) setStatus(r.message);
  });
  return el('td', { className: 'path' }, a);
}

function enabledCell(s) {
  if (s.system || s.name === 'localhost') return el('td', { className: 'php-text', textContent: '—' });
  const cb = el('input', { type: 'checkbox', checked: !!s.enabled });
  cb.addEventListener('change', () =>
    work(cb, async () => {
      const r = await window.api.setSiteEnabled(s.domain, cb.checked);
      setStatus(r.message);
      await loadSites();
    })
  );
  return el('td', {}, cb);
}

// নাম জিজ্ঞেস করার ছোট পপআপ (Electron-এ prompt() নেই); বাতিল করলে null
function askName(title, hint, placeholder) {
  return new Promise((resolve) => {
    const input = el('input', { type: 'text', maxLength: 40, placeholder });
    const ok = el('button', { className: 'btn sm primary', textContent: t('dlg.ok') });
    const cancel = el('button', { className: 'btn sm', textContent: t('dlg.cancel') });
    const box = el('div', { className: 'modal-box' }, el('div', { className: 'modal-title', textContent: title }), el('div', { className: 'hint', textContent: hint }), input, el('div', { className: 'row' }, ok, cancel));
    const back = el('div', { className: 'modal-back' }, box);
    const close = (v) => {
      back.remove();
      resolve(v);
    };
    ok.addEventListener('click', () => close(input.value.trim()));
    cancel.addEventListener('click', () => close(null));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') close(input.value.trim());
      if (e.key === 'Escape') close(null);
    });
    back.addEventListener('mousedown', (e) => {
      if (e.target === back) close(null);
    });
    document.body.appendChild(back);
    input.focus();
  });
}

function confCell(s, custom) {
  const b = el('button', { className: 'btn sm', textContent: t('sites.conf'), disabled: !s.enabled });
  b.addEventListener('click', () =>
    work(b, async () => {
      const r = await window.api.openSiteConf(s.domain, selectedServer());
      setStatus(r.message);
    })
  );
  // এক্সট্রা conf: sites-enabled\<domain>.d\*.conf (সিস্টেম সাইট ও বন্ধ সাইটে নয়)
  const noExtra = !s.enabled || s.system;
  const add = el('button', { className: 'btn sm', textContent: t('sites.addExtra'), title: t('sites.addExtra.tip'), disabled: noExtra });
  add.addEventListener('click', () =>
    work(add, async () => {
      const name = await askName(t('dlg.extra.title', s.domain), t('dlg.extra.hint'), t('dlg.extra.ph'));
      if (!name) return;
      const r = await window.api.addSiteExtra(s.domain, selectedServer(), name);
      setStatus(r.message);
    })
  );
  const dir = el('button', { className: 'btn sm', textContent: '📁', title: t('sites.openExtras.tip'), disabled: noExtra });
  dir.addEventListener('click', () =>
    work(dir, async () => {
      const r = await window.api.openSiteExtras(s.domain, selectedServer());
      if (!r.ok) setStatus(r.message);
    })
  );
  // নিজের করে রাখা (marker নেই) হলে "নিজের" ব্যাজ + "অটোতে ফিরুন"; নইলে "নিজের করে রাখুন"
  const own = custom.has(s.domain);
  const keepBtn = el('button', {
    className: 'btn sm',
    textContent: own ? t('sites.reset') : t('sites.keep'),
    title: own ? t('sites.reset.tip') : t('sites.keep.tip'),
    disabled: !s.enabled,
  });
  keepBtn.addEventListener('click', () =>
    work(keepBtn, async () => {
      if (own && !confirm(t('sites.reset.confirm', s.domain))) return;
      const r = own ? await window.api.resetSiteConf(s.domain, selectedServer()) : await window.api.keepSiteConf(s.domain, selectedServer());
      setStatus(r.message);
      await loadSites();
    })
  );
  const badge = own ? el('span', { className: 'badge custom', textContent: t('sites.custom'), title: t('sites.custom.tip') }) : null;
  return el('td', { className: 'conf-cell' }, b, ' ', add, ' ', dir, ' ', keepBtn, ...(badge ? [' ', badge] : []));
}

// সাইটের সংখ্যা/তালিকার চাবি: হাতে ফোল্ডার মুছলে/বানালে নিজে থেকে ধরার জন্য (pollSites)
let lastSiteKey = null;
const siteKeyOf = (sites) => sites.filter((s) => !s.system).map((s) => s.domain).sort().join(',');
async function renderSites(sites, php) {
  let custom = new Set();
  try {
    custom = new Set((await window.api.confState(selectedServer())).custom);
  } catch {}
  let net = { ips: [], fw: { known: false, ok: false } };
  try {
    net = await window.api.netInfo();
  } catch {}
  renderShareBar(net);
  const body = $('sitesBody');
  body.textContent = '';
  $('siteCount').textContent = sites.filter((s) => !s.system).length;
  lastSiteKey = siteKeyOf(sites);
  for (const s of sites) {
    const a = el('a', { className: 'link', textContent: s.url });
    a.addEventListener('click', () => window.api.openUrl(s.url));
    const row = el(
      'tr',
      {},
      enabledCell(s),
      el('td', {}, a, ...(s.system ? [' ', el('span', { className: 'badge tool', textContent: t('sites.tool') })] : []), ...(s.node ? [' ', el('span', { className: 'badge tool', textContent: t('sites.node') })] : [])),
      folderCell(s),
      phpCell(s, php),
      sessionCell(s),
      limitsCell(s),
      netCell(s, net),
      confCell(s, custom)
    );
    if (!s.enabled) row.style.opacity = '0.55';
    body.appendChild(row);
  }
  if (sites.filter((s) => !s.system).length <= 1) {
    body.appendChild(el('tr', {}, el('td', { className: 'empty', colSpan: 8, textContent: t('sites.empty') })));
  }
  ensureSitesSearch().apply(); // R5: খোঁজা থাকলে নতুন করে আঁকার পরও ফিল্টার ধরে রাখে
}
let sitesSearch = null;
function ensureSitesSearch() {
  if (sitesSearch) return sitesSearch;
  const tbl = $('sitesBody').closest('table');
  sitesSearch = makeSearch(() => Array.from($('sitesBody').rows).filter((r) => !r.querySelector('td.empty')));
  tbl.parentNode.insertBefore(sitesSearch.box, tbl);
  return sitesSearch;
}
async function loadSites() {
  const [sites, php] = await Promise.all([window.api.listSites(), window.api.listPhp()]);
  renderSites(sites, php);
  loadNodeSites();
}

// ---------- Node.js অ্যাপ ----------
// প্রতিটা Node সাইটের জন্য একটা ব্লক: কমান্ড, পোর্ট, চালু/বন্ধ/রিস্টার্ট, npm install, লগ।
// ব্লকগুলো একবার বানানো হয়, পরে শুধু অবস্থা বদলায় (যাতে টাইপ করা লেখা মুছে না যায়)।
const nodeUi = {};
let nodeLogTimer = null;

function nodeStateText(state) {
  return state === 'run' ? t('node.state.run') : state === 'install' ? t('node.state.install') : t('node.state.stopped');
}

function buildNodeApp(n) {
  const name = el('b', { textContent: n.domain });
  const badge = el('span', { className: 'badge' });
  const openLink = el('a', { className: 'link' });
  const cmdIn = el('input', { type: 'text', maxLength: 300 });
  const portIn = el('input', { type: 'number', min: 1, max: 65535 });
  const verSel = el('select', { title: t('node.version.tip') });
  const autoChk = el('input', { type: 'checkbox' });
  const autoLbl = el('label', { className: 'switch', title: t('node.auto.tip') }, autoChk, el('i'), t('node.auto'));
  const allChk = el('input', { type: 'checkbox' });
  const allLbl = el('label', { className: 'switch', title: t('node.all.tip') }, allChk, el('i'), t('node.all'));
  const saveBtn = el('button', { className: 'btn sm', textContent: t('node.save') });
  const startBtn = el('button', { className: 'btn sm primary', textContent: t('node.start') });
  const stopBtn = el('button', { className: 'btn sm danger', textContent: t('node.stop') });
  const restartBtn = el('button', { className: 'btn sm', textContent: t('node.restart') });
  const installBtn = el('button', { className: 'btn sm accent', textContent: t('node.install'), title: t('node.install.tip') });
  const logBtn = el('button', { className: 'btn sm', textContent: t('node.log') });
  const logBox = el('pre', { className: 'node-log', hidden: true });
  const folder = el('div', { className: 'hint', style: 'margin-top:6px' });
  const domain = n.domain;
  const done = async (r) => {
    if (r && r.message) setStatus(r.message);
    cmdIn.dataset.dirty = '';
    portIn.dataset.dirty = '';
    await loadNodeSites();
    if (!logBox.hidden) pollLog(domain);
  };

  openLink.addEventListener('click', () => {
    const u = nodeUi[domain] && nodeUi[domain].data;
    if (u) window.api.openUrl(u.webRunning ? u.url : `http://localhost:${u.port}`);
  });
  const cfgNow = () => ({ cmd: cmdIn.value, port: portIn.value, version: verSel.value, autostart: autoChk.checked, startall: allChk.checked });
  saveBtn.addEventListener('click', () => work(saveBtn, async () => done(await window.api.configNode(domain, cfgNow()))));
  // ভার্সন বা অটো-চালু বদলালেই সেভ (এগুলোর জন্য আলাদা বাটন লাগে না)
  const quickSave = (ctl) => () =>
    work(ctl, async () => {
      const r = await window.api.configNode(domain, { version: verSel.value, autostart: autoChk.checked, startall: allChk.checked });
      verSel.dataset.dirty = '';
      setStatus(r.message);
      await loadNodeSites();
    });
  verSel.addEventListener('change', quickSave(verSel));
  autoChk.addEventListener('change', quickSave(autoChk));
  allChk.addEventListener('change', quickSave(allChk));
  startBtn.addEventListener('click', () =>
    work(startBtn, async () => {
      setStatus(t('node.starting', domain));
      const c = await window.api.configNode(domain, cfgNow()); // ঘরের বর্তমান মান আগে সেভ
      if (!c.ok) return setStatus(c.message);
      logBox.hidden = false;
      startLogTimer();
      await done(await window.api.startNode(domain));
    })
  );
  stopBtn.addEventListener('click', () => work(stopBtn, async () => done(await window.api.stopNode(domain))));
  restartBtn.addEventListener('click', () => work(restartBtn, async () => done(await window.api.restartNode(domain))));
  installBtn.addEventListener('click', () =>
    work(installBtn, async () => {
      logBox.hidden = false;
      startLogTimer();
      await done(await window.api.installNode(domain));
    })
  );
  logBtn.addEventListener('click', () => {
    logBox.hidden = !logBox.hidden;
    if (!logBox.hidden) {
      pollLog(domain);
      startLogTimer();
    }
  });

  const box = el(
    'div',
    { className: 'node-app' },
    el('div', { className: 'row first' }, name, badge, el('span', { className: 'spacer' }), openLink),
    folder,
    el('div', { className: 'row' }, cmdIn, portIn, saveBtn),
    el('div', { className: 'row' }, el('span', { className: 'hint', textContent: t('node.version') }), verSel, el('span', { className: 'spacer' }), autoLbl, allLbl),
    el('div', { className: 'row' }, startBtn, stopBtn, restartBtn, installBtn, el('span', { className: 'spacer' }), logBtn),
    logBox
  );
  nodeUi[domain] = { box, badge, openLink, cmdIn, portIn, verSel, autoChk, allChk, startBtn, stopBtn, restartBtn, installBtn, saveBtn, logBox, folder, data: n };
  return box;
}

function updateNodeApp(n) {
  const u = nodeUi[n.domain];
  u.data = n;
  u.badge.textContent = nodeStateText(n.state);
  u.badge.classList.toggle('on', n.state === 'run');
  u.openLink.textContent = n.webRunning ? n.url : `http://localhost:${n.port}`;
  u.folder.textContent = n.root + (n.hasModules ? '' : t('node.noModules'));
  u.cmdIn.placeholder = t('node.cmdPh', n.cmdAuto || '—');
  u.portIn.placeholder = t('node.portPh');
  // ঘরে ফোকাস থাকলে বা লেখা বদলানো থাকলে ওভাররাইট করি না
  if (document.activeElement !== u.cmdIn && u.cmdIn.dataset.dirty !== '1') u.cmdIn.value = n.cmd;
  if (document.activeElement !== u.portIn && u.portIn.dataset.dirty !== '1') u.portIn.value = n.manual ? n.port : '';
  // Node ভার্সন তালিকা: প্রথমে চালু ভার্সন (ডিফল্ট), তারপর যোগ করা বাকিগুলো
  if (!u.verSel.classList.contains('working') && document.activeElement !== u.verSel) {
    u.verSel.textContent = '';
    u.verSel.appendChild(el('option', { value: '', textContent: t('node.version.def', n.defVersion) }));
    for (const v of n.versions) {
      if (v.version === n.defVersion) continue;
      u.verSel.appendChild(el('option', { value: v.version, textContent: 'Node ' + v.version + (v.installed ? '' : t('node.version.missing')) }));
    }
    u.verSel.value = n.version || '';
  }
  u.verSel.disabled = n.state !== 'stopped'; // চলার সময় ভার্সন বদলানো যাবে না (আগে বন্ধ করুন)
  if (document.activeElement !== u.autoChk) u.autoChk.checked = n.autostart;
  if (document.activeElement !== u.allChk) u.allChk.checked = n.startall;
  if (n.state === 'run' && n.runVersion) u.badge.textContent += ' · Node ' + n.runVersion;
  const idle = n.state === 'stopped' && n.enabled;
  if (!u.startBtn.classList.contains('working')) u.startBtn.disabled = !idle;
  if (!u.stopBtn.classList.contains('working')) u.stopBtn.disabled = n.state !== 'run';
  if (!u.restartBtn.classList.contains('working')) u.restartBtn.disabled = n.state !== 'run';
  if (!u.installBtn.classList.contains('working')) u.installBtn.disabled = !idle;
  u.box.style.opacity = n.enabled ? '' : '0.55';
}

async function pollLog(domain) {
  const u = nodeUi[domain];
  if (!u || u.logBox.hidden) return;
  const r = await window.api.nodeLog(domain);
  const atBottom = u.logBox.scrollTop + u.logBox.clientHeight >= u.logBox.scrollHeight - 30;
  u.logBox.textContent = r.lines.length ? r.lines.join('\n') : t('node.noLog');
  if (atBottom) u.logBox.scrollTop = u.logBox.scrollHeight;
}
function startLogTimer() {
  if (nodeLogTimer) return;
  nodeLogTimer = setInterval(async () => {
    const open = Object.keys(nodeUi).filter((d) => nodeUi[d] && !nodeUi[d].logBox.hidden);
    if (!open.length || currentPage !== 'sites') {
      clearInterval(nodeLogTimer);
      nodeLogTimer = null;
      return;
    }
    for (const d of open) await pollLog(d);
  }, 1500);
}

async function loadNodeSites() {
  let list = [];
  try {
    list = await window.api.listNodeSites();
  } catch {}
  $('nodeCard').hidden = list.length === 0;
  const holder = $('nodeList');
  for (const d of Object.keys(nodeUi)) {
    if (!list.some((n) => n.domain === d)) {
      nodeUi[d].box.remove();
      delete nodeUi[d];
    }
  }
  for (const n of list) {
    if (!nodeUi[n.domain]) {
      const box = buildNodeApp(n);
      nodeUi[n.domain].cmdIn.addEventListener('input', () => (nodeUi[n.domain].cmdIn.dataset.dirty = '1'));
      nodeUi[n.domain].portIn.addEventListener('input', () => (nodeUi[n.domain].portIn.dataset.dirty = '1'));
      holder.appendChild(box);
    }
    updateNodeApp(n);
  }
  if (!nodeSearch) {
    nodeSearch = makeSearch(() => Object.values(nodeUi).map((u) => u.box));
    holder.parentNode.insertBefore(nodeSearch.box, holder);
  }
  nodeSearch.apply();
}
let nodeSearch = null;
$('refreshSites').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('sites.searching'));
    const r = await window.api.refreshSites();
    renderSites(r.sites, await window.api.listPhp());
    setStatus(r.message);
  })
);

// ---------- নতুন সাইট (খালি / WordPress) ----------
function createSite(kind) {
  return (e) =>
    work(e.currentTarget, async () => {
      const name = $('newSiteName').value;
      setStatus(t('starting'));
      const r = await window.api.createSite(kind, name, $('newSiteDb').value, $('newSiteWhere').value);
      setStatus(r.message);
      if (r.ok) {
        $('newSiteName').value = '';
        renderSites(r.sites, await window.api.listPhp());
        if (r.url) window.api.openUrl(r.url);
      }
    });
}
// Node.js স্টার্টার টেমপ্লেট (basic / express / vite / next)। npm লাগে এমনগুলোর জন্য তৈরির পরে নিজে থেকে npm install চালায়।
$('newNode').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const name = $('newSiteName').value;
    setStatus(t('starting'));
    const r = await window.api.createSite($('newNodeKind').value, name, '', $('newSiteWhere').value);
    setStatus(r.message);
    if (!r.ok) return;
    $('newSiteName').value = '';
    renderSites(r.sites, await window.api.listPhp());
    if (r.node && r.node.install) {
      await loadNodeSites();
      const u = nodeUi[r.node.domain];
      if (u) {
        u.logBox.hidden = false;
        startLogTimer();
        setStatus(t('node.creating', r.node.domain));
        const ir = await window.api.installNode(r.node.domain);
        setStatus(ir.ok ? ir.message + t('node.thenStart') : ir.message);
        await loadNodeSites();
        pollLog(r.node.domain);
      }
    }
  })
);
// Git থেকে clone (ধাপ ১: শুধু clone, install/.env নয়)
$('newGit').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('starting'));
    const tk = $('gitToken').value;
    $('gitToken').value = ''; // টোকেন ঘরে থাকে না: সফল বা ব্যর্থ, দুই ক্ষেত্রেই খালি
    const r = await window.api.gitCloneSite($('gitUrl').value, $('newSiteName').value, $('gitBranch').value, tk, $('newSiteWhere').value);
    setStatus(r.message);
    if (!r.ok) return;
    $('gitUrl').value = '';
    $('gitBranch').value = '';
    $('newSiteName').value = '';
    renderSites(r.sites, await window.api.listPhp());
    if (r.deps) {
      const ir = await window.api.installSiteDeps(r.name);
      setStatus(ir.message);
      if (ir.ok && ir.laravel) {
        const er = await window.api.setupSiteEnv(r.name, $('newSiteDb').value);
        setStatus(ir.message + ' | ' + er.message);
      }
    }
    if (r.node) await loadNodeSites();
  })
);
// শুধু composer install / npm install আবার চালানো (নামের ঘরের সাইটে)
$('newDeps').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('starting'));
    const nm = $('newSiteName').value;
    const r = await window.api.installSiteDeps(nm);
    setStatus(r.message);
    if (r.ok && r.laravel) {
      const er = await window.api.setupSiteEnv(nm, $('newSiteDb').value);
      setStatus(r.message + ' | ' + er.message);
    }
    if (r.ok) $('newSiteName').value = '';
    if (r.node) await loadNodeSites();
  })
);
// Laravel: php artisan migrate (নামের ঘরের সাইটে; আগে নিশ্চিত করে নেয়)
$('newMigrate').addEventListener('click', (e) => {
  const nm = $('newSiteName').value;
  if (nm.trim() && !confirm(t('sites.migrate.confirm', nm.trim()))) return;
  return work(e.currentTarget, async () => {
    setStatus(t('starting'));
    const r = await window.api.migrateSite(nm);
    setStatus(r.message);
  });
});
// নতুন সাইট/📦-এর ডাটাবেস ইঞ্জিন (MySQL / MariaDB): শেষ বাছাই মনে থাকে
try {
  const savedDb = localStorage.getItem('siteDb');
  if (savedDb === 'mysql' || savedDb === 'mariadb') $('newSiteDb').value = savedDb;
} catch {}
$('newSiteDb').addEventListener('change', () => {
  try {
    localStorage.setItem('siteDb', $('newSiteDb').value);
  } catch {}
});
$('newBlank').addEventListener('click', createSite('blank'));
$('newWp').addEventListener('click', createSite('wordpress'));
$('newLaravel').addEventListener('click', createSite('laravel'));

// ---------- সেটিংস: ফোল্ডার ----------
// ---------- আরও www ফোল্ডার ও আলাদা পথের সাইট ----------
// Settings-এ দুটো তালিকা (যোগ/বাদ; বাদ দিলে শুধু তালিকা থেকে যায়, ফাইল মোছে না) + নতুন সাইটের "এখানে বানান" ড্রপডাউন (অতিরিক্ত ফোল্ডার থাকলেই দেখায়)
async function loadWwwExtra() {
  let st = null;
  try {
    st = await window.api.wwwExtraList();
  } catch {}
  if (!st) return;
  const sel = $('newSiteWhere');
  const prev = sel.value;
  sel.textContent = '';
  sel.append(el('option', { value: '', textContent: t('sites.new.where', st.main), title: st.main }));
  for (const x of st.extra) sel.append(el('option', { value: x.dir, textContent: t('sites.new.where', x.dir), title: x.dir }));
  sel.value = [...sel.options].some((o) => o.value === prev) ? prev : '';
  sel.hidden = st.extra.length === 0;

  const entry = (text, missing, onOpen, onRemove, removeLabel) =>
    el(
      'div',
      { className: 'row' },
      el('div', { className: 'pathbox', textContent: text + (missing ? '  ⚠ ' + t('settings.www2.missing') : ''), style: 'flex:1; min-width:0' }),
      onOpen ? el('button', { className: 'btn sm', textContent: '📁', onclick: onOpen }) : null,
      el('button', {
        className: 'btn sm danger',
        textContent: removeLabel,
        onclick: (e) => work(e.currentTarget, onRemove),
      })
    );
  const reload = async (msg) => {
    const rr = await window.api.refreshSites();
    renderSites(rr.sites, await window.api.listPhp());
    await loadWwwExtra();
    setStatus([msg, rr.message].filter(Boolean).join(' '));
  };

  const l1 = $('wwwExtraList');
  l1.textContent = '';
  if (!st.extra.length) l1.append(el('div', { className: 'hint', textContent: t('settings.www2.none') }));
  for (const x of st.extra) {
    l1.append(
      entry(x.dir, !x.exists, () => window.api.openPath(x.dir), async () => {
        const r = await window.api.removeWwwExtra(x.dir);
        await reload(r.message);
      }, t('settings.www2.remove'))
    );
  }
  const l2 = $('siteExtraList');
  l2.textContent = '';
  if (!st.custom.length) l2.append(el('div', { className: 'hint', textContent: t('settings.site2.none') }));
  for (const c of st.custom) {
    l2.append(
      entry(c.name + ' → ' + c.dir, !c.exists, () => window.api.openPath(c.dir), async () => {
        const r = await window.api.removeCustomSite(c.name);
        await reload(r.message);
      }, t('settings.www2.remove'))
    );
  }
  const cl = $('wwwClash');
  if (st.clashes && st.clashes.length) {
    cl.textContent = t('settings.www2.clash', st.clashes.map((x) => x.name + ' (' + x.dir + ')').join(', '));
    cl.hidden = false;
  } else cl.hidden = true;
}
$('addWwwExtra').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const r = await window.api.addWwwExtra();
    if (!r.ok) {
      if (r.message) setStatus(r.message);
      return;
    }
    const rr = await window.api.refreshSites();
    renderSites(rr.sites, await window.api.listPhp());
    await loadWwwExtra();
    setStatus([r.message, rr.message].filter(Boolean).join(' '));
  })
);
$('newExisting').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const r = await window.api.addCustomSite($('newSiteName').value);
    if (!r.ok) {
      if (r.message) setStatus(r.message);
      return;
    }
    $('newSiteName').value = '';
    const rr = await window.api.refreshSites();
    renderSites(rr.sites, await window.api.listPhp());
    await loadWwwExtra();
    setStatus([r.message, rr.message].filter(Boolean).join(' '));
  })
);

$('changeWww').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const r = await window.api.chooseWww();
    $('wwwPath').textContent = r.path;
    if (r.message) setStatus(r.message);
    else if (r.ok) setStatus(t('folder.changed'));
    loadSites();
    loadWwwExtra();
  })
);
$('openWww').addEventListener('click', () => window.api.openWww());
$('openWww2').addEventListener('click', () => window.api.openWww());
$('openSitesDir').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const r = await window.api.openSitesDir(selectedServer());
    if (!r.ok) setStatus(r.message);
  })
);

$('resetAllConf').addEventListener('click', (e) => {
  if (!confirm(t('sites.resetAll.confirm'))) return;
  work(e.currentTarget, async () => {
    const r = await window.api.resetAllConf(selectedServer());
    setStatus(r.message);
    await loadSites();
  });
});

$('changeRoot').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const r = await window.api.chooseRoot();
    $('rootPath').textContent = r.path;
    if (r.message) setStatus(r.message);
  })
);
$('openRoot').addEventListener('click', () => window.api.openRoot());

// ---------- টুলস ও ভার্সন ----------
let extVer = '';
async function loadExt() {
  const r = await window.api.listExt(extVer);
  extVer = r.version;
  const sel = $('extVer');
  sel.textContent = '';
  for (const v of r.versions) sel.appendChild(el('option', { value: v, textContent: 'PHP ' + v + (v === r.def ? ' (default)' : '') }));
  sel.value = r.version;
  const grid = $('extGrid');
  grid.textContent = '';
  if (!r.items.length) grid.appendChild(el('div', { className: 'hint', textContent: t('ext.empty') }));
  for (const it of r.items) {
    const cb = el('input', { type: 'checkbox', checked: it.enabled });
    cb.addEventListener('change', () =>
      work(cb, async () => {
        const res = await window.api.setExt(extVer, it.name, cb.checked);
        setStatus(res.message);
        if (!res.ok) await loadExt();
      })
    );
    grid.appendChild(el('label', { style: 'display:flex;align-items:center;gap:6px;font-size:13px;' }, cb, el('span', { textContent: it.name })));
  }
}
$('extVer').addEventListener('change', () => {
  extVer = $('extVer').value;
  loadExt();
});

// ---------- কনফিগ ফাইল কার্ড ----------
let cfgSearch = null;
async function loadCfg() {
  const box = $('cfgList');
  if (!box) return;
  let list = [];
  try {
    list = await window.api.cfgList();
  } catch {
    return;
  }
  box.textContent = '';
  if (!cfgSearch) cfgSearch = holderSearch(box);
  for (const c of list) {
    const open = el('button', { className: 'btn sm accent', textContent: t('cfg.open') });
    open.disabled = !c.canOpen;
    open.addEventListener('click', () =>
      work(open, async () => {
        const r = await window.api.cfgOpen(c.id);
        setStatus(r.message);
      })
    );
    const folder = el('button', { className: 'btn sm', textContent: '📁', title: t('cfg.folder') });
    folder.addEventListener('click', () => window.api.cfgFolder(c.id));
    const badgeCls = c.kind === 'yours' ? ' on' : c.kind === 'auto' ? ' custom' : ' tool';
    box.appendChild(
      el(
        'div',
        { style: 'padding:10px 0; border-top:1px solid rgba(128,128,128,.25);' },
        el('div', { style: 'display:flex; gap:8px; align-items:center; flex-wrap:wrap;' }, el('b', { textContent: c.label }), el('span', { className: 'badge' + badgeCls, textContent: t('cfg.kind.' + c.kind) }), el('span', { style: 'flex:1' }), open, folder),
        el('div', { style: 'word-break:break-all; font-size:12px; margin-top:4px; opacity:.8;', textContent: c.file + (c.exists ? '' : ' ' + t('cfg.notYet')) }),
        el('div', { className: 'hint', textContent: c.note })
      )
    );
  }
  cfgSearch.apply();
}

let toolsSearch = null;
function renderTools(tools) {
  loadExt();
  loadCfg();
  loadAcme();
  const box = $('toolsList');
  box.textContent = '';
  if (!toolsSearch) toolsSearch = holderSearch(box);
  for (const tl of tools) {
    const verIn = el('input', { type: 'text', placeholder: t('tools.verPh') });
    const urlIn = el('input', { type: 'text', placeholder: t('tools.urlPh') });
    const addUrl = el('button', { className: 'btn sm accent', textContent: t('tools.addUrl') });
    const addLocal = el('button', { className: 'btn sm', textContent: t('tools.addLocal') });
    const helpBtn = el('button', { className: 'btn sm', textContent: t('tools.help') });

    const afterAdd = async (r) => {
      if (r.message) setStatus(r.message);
      if (r.ok) await loadTools();
    };
    addUrl.addEventListener('click', () =>
      work(addUrl, async () => {
        setStatus(t('tools.adding', tl.label));
        await afterAdd(await window.api.addTool({ id: tl.id, version: verIn.value, url: urlIn.value }));
      })
    );
    addLocal.addEventListener('click', () =>
      work(addLocal, async () => afterAdd(await window.api.addTool({ id: tl.id, version: verIn.value, local: true })))
    );
    helpBtn.addEventListener('click', () => window.api.toolHelp(tl.id));

    const rows = tl.versions.map((v) => {
      const useBtn = el('button', { className: 'btn sm accent', textContent: t('tools.use') });
      const delBtn = el('button', { className: 'btn sm', textContent: t('tools.remove') });
      useBtn.disabled = tl.inUse;
      useBtn.addEventListener('click', () =>
        work(useBtn, async () => {
          const r = await window.api.useTool(tl.id, v.version);
          setStatus(r.message);
          await loadTools();
        })
      );
      delBtn.addEventListener('click', () =>
        work(delBtn, async () => {
          if (!confirm(t('tools.confirmRemove', tl.label, v.version))) return;
          const r = await window.api.removeTool(tl.id, v.version);
          setStatus(r.message);
          await loadTools();
        })
      );
      return el(
        'div',
        { className: 'ver-row' + (v.active ? ' active' : '') },
        el('b', { textContent: 'v' + v.version }),
        el('span', { className: 'badge tool', textContent: t('tools.src.' + v.source) }),
        el('span', { className: 'ver-state', textContent: v.installed ? t('tools.installed') : t('tools.notInstalled') }),
        el('span', { className: 'spacer' }),
        v.active ? el('span', { className: 'badge on', textContent: t('tools.active') }) : useBtn,
        ...(!v.isDefault && !v.active ? [delBtn] : [])
      );
    });

    box.appendChild(
      el(
        'div',
        { className: 'card' },
        el(
          'div',
          { className: 'card-head' },
          el('div', { className: 'card-icon', textContent: tl.label.slice(0, 3).toUpperCase() }),
          el('div', {}, el('div', { className: 'card-title', textContent: tl.label }), el('div', { className: 'card-sub', textContent: t('tools.current', tl.active) })),
          tl.inUse ? el('span', { className: 'badge on', textContent: t('tools.running') }) : null
        ),
        ...rows,
        el(
          'div',
          { className: 'add-box' },
          el('div', { className: 'row first' }, verIn, urlIn),
          el('div', { className: 'row' }, addUrl, addLocal, el('span', { className: 'spacer' }), helpBtn),
          el('div', { className: 'hint', textContent: tl.hint + (LANG === 'en' ? '.' : '।') + (tl.isDb ? t('tools.dbNote') : '') })
        )
      )
    );
  }
  toolsSearch.apply();
}
async function loadTools() {
  renderTools(await window.api.listTools());
}

// ---------- সাইট মনিটরিং (R1 ধাপ ১) ----------
// সব ডাটা main.js-এর monitor.js থেকে আসে; এখানে শুধু টেবিল, canvas গ্রাফ ও সেটিং। ব্যবহারকারীর লেখা (URL) শুধু textContent দিয়ে বসে।
let monData = null;
let monResizeT = null;

const monTime = (ts) => (ts ? new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
function monErr(err) {
  if (!err) return '';
  const k = 'mon.err.' + err;
  const s = t(k);
  return s === k ? err : s;
}

function monRender() {
  const d = monData;
  if (!d) return;
  const c = d.cfg;
  if ($('monOn').checked !== c.enabled) $('monOn').checked = c.enabled;
  if ($('monAlerts').checked !== c.alerts) $('monAlerts').checked = c.alerts;
  if ($('monInterval').value !== String(c.intervalSec)) $('monInterval').value = String(c.intervalSec);
  if ($('monKeep').value !== String(c.keepDays)) $('monKeep').value = String(c.keepDays);
  $('monWebOff').hidden = d.web;

  const body = $('monBody');
  body.textContent = '';
  for (const x of d.targets) {
    const live = x.state === 'up' || x.state === 'down';
    const stateTd = el('td', { textContent: t('mon.state.' + x.state) });
    if (x.state === 'down') stateTd.style.color = 'var(--danger)';
    const nameTd = el('td', {}, x.name);
    if (x.node) nameTd.append(el('span', { className: 'badge tool', textContent: t('mon.badge.node'), style: 'margin-left:8px' }));
    const tr = el(
      'tr',
      {},
      el('td', {}, el('span', { className: 'mdot' + (live ? ' ' + x.state : '') })),
      nameTd,
      stateTd,
      el('td', { textContent: live ? (x.code > 0 ? String(x.code) : monErr(x.err) || '—') : '—' }),
      el('td', { textContent: live && x.code > 0 ? String(x.ms) : '—', title: x.avg24 !== null ? '24h: ' + x.avg24 + ' ms' : '' }),
      el('td', { textContent: x.up24 !== null ? x.up24 + '%' : '—' }),
      el('td', { textContent: monTime(x.ts), style: 'white-space:nowrap' })
    );
    const act = el('td');
    if (x.kind === 'url') {
      const b = el('button', { className: 'btn sm danger', textContent: t('mon.remove') });
      b.addEventListener('click', async () => {
        try {
          monData = await window.api.monitorRemoveUrl(x.url);
          monRender();
          monGraph();
        } catch {}
      });
      act.append(b);
    }
    tr.append(act);
    body.append(tr);
  }
  $('monEmpty').hidden = d.targets.length > 0;

  // গ্রাফের সাইট-বাছাই (তালিকা বদলালেই নতুন করে বানানো, বাছাই ধরে রাখা)
  const sel = $('monGraphTarget');
  const keys = d.targets.map((x) => x.key);
  if ([...sel.options].map((o) => o.value).join('|') !== keys.join('|')) {
    const keep = sel.value;
    sel.textContent = '';
    for (const x of d.targets) sel.append(el('option', { value: x.key, textContent: x.name }));
    sel.value = keys.includes(keep) ? keep : keys[0] || '';
  }

  const ev = $('monEvents');
  ev.textContent = '';
  if (!d.events.length) ev.textContent = t('mon.events.none');
  for (const e of d.events) {
    const msg = e.type === 'down' ? t('mon.ev.down', e.name, e.why || '') : t('mon.ev.up', e.name, e.mins);
    ev.append(el('div', { className: 'mon-ev', textContent: new Date(e.ts).toLocaleString() + ' — ' + msg }));
  }
}

async function monGraph() {
  const cv = $('monCanvas');
  const key = $('monGraphTarget').value;
  const hours = Number($('monGraphRange').value) || 1;
  let h = null;
  if (key) {
    try {
      h = await window.api.monitorHistory(key, hours);
    } catch {}
  }
  const css = getComputedStyle(document.documentElement);
  const col = (n, f) => css.getPropertyValue(n).trim() || f;
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth || 600;
  const H = 200;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const empty = !h || !h.buckets.length;
  $('monGraphEmpty').hidden = !empty;
  if (empty) return;

  const padL = 52, padR = 10, padT = 10, padB = 24;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  // স্কেল: একটা ধীর অনুরোধে (যেমন php-cgi জেগে ওঠার প্রথম ২-৩ সেকেন্ড) বাকি রেখা মেঝেতে লেপ্টে না যায়,
  // তাই অক্ষের মাথা বেশির ভাগ মানের (৮০ শতাংশ বিন্দুর) ২ গুণে আটকানো; তার চেয়ে বড় মান মাথায় ত্রিভুজ + আসল মান লিখে দেখানো
  const vals = h.buckets.filter((b) => b.ms !== null).map((b) => b.ms).sort((x, y) => x - y);
  const realMax = vals.length ? vals[vals.length - 1] : 0;
  const q80 = vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.8))] : 0;
  const maxMs = Math.max(20, Math.min(realMax, Math.max(20, q80 * 2)));
  const p10 = Math.pow(10, Math.floor(Math.log10(maxMs)));
  const top = [1, 2, 5, 10].map((k) => k * p10).find((v) => v >= maxMs);
  const X = (ts) => padL + ((ts - h.from) / (h.to - h.from)) * pw;
  const Y = (v) => padT + ph - (Math.min(v, top) / top) * ph;
  const fmtMs = (v) => (v >= 1000 ? (v / 1000).toFixed(1) + ' s' : Math.round(v) + ' ms');
  const muted = col('--muted', '#64748b');
  g.font = '11px sans-serif';
  g.fillStyle = muted;
  g.strokeStyle = col('--border', '#e2e8f0');
  g.lineWidth = 1;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const v = (top * i) / 4;
    g.beginPath();
    g.moveTo(padL, Math.round(Y(v)) + 0.5);
    g.lineTo(W - padR, Math.round(Y(v)) + 0.5);
    g.stroke();
    g.fillText(Math.round(v) + ' ms', padL - 6, Y(v));
  }
  g.textBaseline = 'top';
  const lbl = (ts) => (h.to - h.from > 36 * 3600000 ? new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short' }) : new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  g.textAlign = 'left';
  g.fillText(lbl(h.from), padL, H - padB + 6);
  g.textAlign = 'center';
  g.fillText(lbl((h.from + h.to) / 2), padL + pw / 2, H - padB + 6);
  g.textAlign = 'right';
  g.fillText(lbl(h.to), W - padR, H - padB + 6);

  // ব্যর্থতা: লাল দাগ
  g.fillStyle = col('--danger', '#dc2626');
  g.globalAlpha = 0.55;
  for (const b of h.buckets) if (b.fail > 0) g.fillRect(Math.round(X(b.t + h.bucketMs / 2)) - 1, padT, 3, ph);
  g.globalAlpha = 1;

  // সাড়ার রেখা: ঝুড়িগুলোর সাধারণ (median) ব্যবধানের ৩ গুণের বেশি ফাঁক থাকলে (সার্ভার বন্ধ ছিল ইত্যাদি) রেখা ছিঁড়ে যায়
  const steps = [];
  for (let i = 1; i < h.buckets.length; i++) steps.push(h.buckets[i].t - h.buckets[i - 1].t);
  steps.sort((a, b) => a - b);
  const brk = Math.max(h.bucketMs, steps.length ? steps[Math.floor(steps.length / 2)] : 0) * 3;
  g.strokeStyle = col('--accent', '#2563eb');
  g.fillStyle = g.strokeStyle;
  g.lineWidth = 2;
  g.lineJoin = 'round';
  let prev = null;
  g.beginPath();
  for (const b of h.buckets) {
    if (b.ms === null) {
      prev = null;
      continue;
    }
    const x = X(b.t + h.bucketMs / 2);
    const y = Y(b.ms);
    if (prev === null || b.t - prev > brk) g.moveTo(x, y);
    else g.lineTo(x, y);
    prev = b.t;
  }
  g.stroke();
  if (h.buckets.length <= 80) {
    for (const b of h.buckets) {
      if (b.ms === null || b.ms > top) continue;
      g.beginPath();
      g.arc(X(b.t + h.bucketMs / 2), Y(b.ms), 2.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  // অক্ষের মাথার ওপরের মান: মাথায় ত্রিভুজ + আসল ms (সবচেয়ে বড় ৫টায় লেখা)
  const clipped = h.buckets.filter((b) => b.ms !== null && b.ms > top);
  const labelled = new Set([...clipped].sort((x, y) => y.ms - x.ms).slice(0, 5));
  g.fillStyle = col('--danger', '#dc2626');
  g.textBaseline = 'top';
  for (const b of clipped) {
    const x = X(b.t + h.bucketMs / 2);
    g.beginPath();
    g.moveTo(x, padT);
    g.lineTo(x - 4, padT + 7);
    g.lineTo(x + 4, padT + 7);
    g.closePath();
    g.fill();
    if (labelled.has(b)) {
      const right = x > W - padR - 48;
      g.textAlign = right ? 'right' : 'left';
      g.fillText(fmtMs(b.ms), right ? x - 6 : x + 6, padT + 1);
    }
  }
}

async function monLoad() {
  try {
    monData = await window.api.monitorGet();
    monRender();
    await monGraph();
  } catch {}
  resLoad();
  trfLoad();
  monMailNote();
}
let monMail = null;
// মনিটরিং পেজে ইমেইল সতর্কবার্তার অবস্থা (সেটিংস পেজের কার্ড থেকে আলাদা, শুধু পড়ে)
async function monMailNote(reload = true) {
  const box = $('monMailNote');
  if (!box) return;
  try {
    if (reload || !monMail) monMail = (await window.api.mailGet()).cfg;
  } catch {
    return;
  }
  const c = monMail;
  const alertsOn = $('monAlerts').checked;
  let key = 'mon.mail.none';
  let arg = '';
  if (c.host && c.to) {
    if (!c.enabled) key = 'mon.mail.off';
    else if (!alertsOn) key = 'mon.mail.blocked';
    else {
      key = 'mon.mail.on';
      arg = c.to.length > 60 ? c.to.slice(0, 57) + '...' : c.to;
    }
  }
  box.textContent = '';
  box.append(document.createTextNode(t(key, arg) + ' '));
  const a = el('a', { href: '#', textContent: t('mon.mail.open') });
  a.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector('.nav[data-page="settings"]').click();
    setTimeout(() => $('mailCard').scrollIntoView({ block: 'center' }), 150);
  });
  box.append(a);
}
function monSave() {
  window.api
    .monitorSetConfig({ enabled: $('monOn').checked, alerts: $('monAlerts').checked, intervalSec: Number($('monInterval').value), keepDays: Number($('monKeep').value) })
    .then((d) => {
      monData = d;
      monRender();
      monMailNote(false);
    })
    .catch(() => {});
}
['monOn', 'monAlerts', 'monInterval', 'monKeep'].forEach((id) => $(id).addEventListener('change', monSave));
$('monGraphTarget').addEventListener('change', monGraph);
$('monGraphRange').addEventListener('change', monGraph);
$('monNow').addEventListener('click', async () => {
  const b = $('monNow');
  b.disabled = true;
  try {
    monData = await window.api.monitorProbeNow();
    monRender();
    await monGraph();
  } catch {}
  b.disabled = false;
});
async function monAddUrl() {
  const box = $('monUrl');
  const msg = $('monUrlMsg');
  if (!box.value.trim()) return;
  try {
    const r = await window.api.monitorAddUrl(box.value);
    msg.hidden = false;
    msg.classList.toggle('warn', !r.ok);
    msg.textContent = r.ok ? t('mon.url.ok') : t('mon.url.' + r.reason);
    if (r.ok) {
      box.value = '';
      monData = r.data;
      monRender();
      monGraph();
    }
  } catch {}
}
$('monUrlAdd').addEventListener('click', monAddUrl);
$('monUrl').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') monAddUrl();
});
window.addEventListener('resize', () => {
  if (currentPage !== 'monitor') return;
  clearTimeout(monResizeT);
  monResizeT = setTimeout(() => {
    monGraph();
    resGraph();
    trfGraph();
  }, 150);
});
$('themeBtn').addEventListener('click', () =>
  setTimeout(() => {
    if (currentPage === 'monitor') {
      monGraph();
      resGraph();
      trfGraph();
    }
  }, 100)
);
window.api.onMonitorUpdate(() => {
  if (currentPage === 'monitor') monLoad();
});

// ---------- ইমেইল সতর্কবার্তা (R1 ধাপ ৪) ----------
let mailData = null;
function mailShowMsg(text, ok) {
  const m = $('mailMsg');
  m.textContent = text || '';
  m.hidden = !text;
  m.style.color = ok === true ? 'var(--ok, #16a34a)' : ok === false ? 'var(--danger)' : '';
}
function mailRender(force) {
  const d = mailData;
  if (!d) return;
  const c = d.cfg;
  // ব্যবহারকারী লিখতে থাকলে তার লেখা বদলানো হয় না (force = প্রথম লোড/সেভের পর)
  if (force || (!mailDirty && !$('mailCard').contains(document.activeElement))) {
    $('mailOn').checked = c.enabled;
    $('mailHost').value = c.host;
    $('mailPort').value = c.port;
    $('mailSec').value = c.secure;
    $('mailUser').value = c.user;
    $('mailFrom').value = c.from;
    $('mailTo').value = c.to;
    $('mailInsecure').checked = c.insecureTls;
    $('mailPw').value = '';
  }
  $('mailPw').placeholder = c.hasPass ? t('mail.pw.saved') : t('mail.pw');
}
// মেইল কার্ডে লেখা সেভ হয়নি = true; তখন কোনো লোড/হালনাগাদ ঘরের লেখা বদলায় না
let mailDirty = false;
async function mailLoad() {
  try {
    mailData = await window.api.mailGet();
    if (mailDirty) {
      mailRender(false);
      return;
    }
    mailRender(true);
    if (mailData.last) mailShowMsg(t(mailData.last.ok ? 'mail.last.ok' : 'mail.last.fail', new Date(mailData.last.ts).toLocaleString(), mailData.last.err), mailData.last.ok);
  } catch {}
}
function mailCollect() {
  return { enabled: $('mailOn').checked, host: $('mailHost').value.trim(), port: Number($('mailPort').value) || 587, secure: $('mailSec').value, user: $('mailUser').value.trim(), from: $('mailFrom').value.trim(), to: $('mailTo').value.trim(), insecureTls: $('mailInsecure').checked };
}
async function mailSave() {
  mailData = await window.api.mailSetConfig(mailCollect(), $('mailPw').value);
  mailDirty = false;
  mailRender(true);
}
['input', 'change'].forEach((ev) => $('mailCard').addEventListener(ev, () => (mailDirty = true)));
$('mailSec').addEventListener('change', () => {
  const p = Number($('mailPort').value);
  if ([25, 465, 587].includes(p) || !p) $('mailPort').value = { starttls: 587, ssl: 465, none: 25 }[$('mailSec').value];
});
$('mailOn').addEventListener('change', () => mailSave().catch(() => {}));
$('mailInsecure').addEventListener('change', () => mailSave().catch(() => {}));
$('mailSave').addEventListener('click', async () => {
  try {
    await mailSave();
    mailShowMsg(t('mail.saved'), true);
  } catch {}
});
$('mailTest').addEventListener('click', async () => {
  const b = $('mailTest');
  b.disabled = true;
  mailShowMsg(t('mail.testing'));
  try {
    await mailSave();
    const r = await window.api.mailTest();
    mailShowMsg(r.ok ? t('mail.ok') : t('mail.fail', r.err), r.ok);
  } catch (e) {
    mailShowMsg(t('mail.fail', String((e && e.message) || e)), false);
  } finally {
    b.disabled = false;
  }
});

// ---------- অ্যাপের আপডেট (অটো-আপডেট, Settings > Updates) ----------
let updData = null;
const updFmtTime = (ts) => (ts ? new Date(ts).toLocaleString() : '-');
function updRender() {
  const d = updData;
  if (!d) return;
  const s = d.status;
  let msg;
  let bad = false;
  if (!d.packaged) msg = t('upd.src');
  else if (!d.supported) {
    msg = t('upd.nolib', d.loadErr || '-');
    bad = true;
  } else if (s === 'checking') msg = t('upd.checking');
  else if (s === 'none') msg = t('upd.none', updFmtTime(d.checkedAt));
  else if (s === 'available') msg = t('upd.available', d.version);
  else if (s === 'downloading') msg = t('upd.downloading', d.version, d.percent);
  else if (s === 'downloaded') msg = t('upd.downloaded', d.version);
  else if (s === 'error') {
    msg = t('upd.error', d.err);
    bad = true;
  } else msg = t('upd.idle');
  $('updCur').textContent = t('upd.cur', d.current);
  $('updAuto').checked = d.autoCheck;
  const m = $('updMsg');
  m.textContent = msg;
  m.style.color = bad ? 'var(--danger)' : '';
  $('updCheck').disabled = !d.supported || s === 'checking' || s === 'downloading' || s === 'downloaded';
  $('updDownload').hidden = !(d.supported && s === 'available');
  $('updInstall').hidden = !(d.supported && s === 'downloaded');
  $('updBar').hidden = s !== 'downloading';
  $('updBarFill').style.width = (s === 'downloading' ? d.percent : 0) + '%';
}
async function updLoad() {
  try {
    updData = await window.api.updateGet();
    updRender();
  } catch {}
}
$('updCheck').addEventListener('click', async () => {
  try {
    updData = await window.api.updateCheck();
    updRender();
  } catch {}
});
$('updDownload').addEventListener('click', async () => {
  try {
    updData = await window.api.updateDownload();
    updRender();
  } catch {}
});
$('updInstall').addEventListener('click', async () => {
  if (!confirm(t('upd.confirm'))) return;
  try {
    const r = await window.api.updateInstall();
    if (r && r.ok) setStatus(t('upd.installing'));
    else {
      if (r && r.message) $('updMsg').textContent = t('upd.error', r.message);
      updLoad();
    }
  } catch {}
});
$('updAuto').addEventListener('change', async () => {
  try {
    updData = await window.api.updateSetAuto($('updAuto').checked);
    updRender();
  } catch {}
});
// main.js অবস্থা বদলালে (চেক শেষ, নামার অগ্রগতি...) কার্ড হালনাগাদ
if (window.api.onUpdateState) {
  window.api.onUpdateState(() => {
    if (currentPage === 'settings') updLoad();
  });
}

// ---------- সাইট ধরে হিট (R1 ধাপ ৩b) ----------
let trfData = null;
function trfFmtBytes(b) {
  if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
  if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
  if (b >= 1024) return (b / 1024).toFixed(1) + ' KB';
  return Math.round(b) + ' B';
}
function trfRange() {
  return Number($('trfRange').value) || 24;
}
function trfRender() {
  const d = trfData;
  if (!d) return;
  if ($('trfOn').checked !== d.cfg.enabled) $('trfOn').checked = d.cfg.enabled;
  $('trfFail').hidden = d.ok;
  $('trfEmpty').hidden = d.sites.length > 0;
  const body = $('trfBody');
  body.textContent = '';
  for (const s of d.sites) {
    if (s.own) {
      body.append(el('tr', {}, el('td', { textContent: s.domain }), el('td', { colSpan: 5, textContent: t('trf.own'), style: 'color:var(--muted)' })));
      continue;
    }
    const e5 = el('td', { textContent: String(s.e5) });
    if (s.e5 > 0) e5.style.color = 'var(--danger)';
    body.append(
      el('tr', {}, el('td', { textContent: s.domain }), el('td', { textContent: String(s.hits) }), el('td', { textContent: trfFmtBytes(s.bytes) }), el('td', { textContent: String(s.e4) }), e5, el('td', { textContent: s.avgMs === null ? '—' : String(s.avgMs) }))
    );
  }
  const sel = $('trfGraphSite');
  const ids = ['*', ...d.sites.filter((s) => !s.own).map((s) => s.domain)];
  if ([...sel.options].map((o) => o.value).join('|') !== ids.join('|')) {
    const keep = sel.value;
    sel.textContent = '';
    for (const id of ids) sel.append(el('option', { value: id, textContent: id === '*' ? '' : id }));
    sel.value = ids.includes(keep) ? keep : '*';
  }
  sel.options[0].textContent = t('trf.all');
}
async function trfGraph() {
  const cv = $('trfCanvas');
  let pts = [];
  try {
    pts = (await window.api.trafficHistory($('trfGraphSite').value || '*', trfRange())).points;
  } catch {}
  const css = getComputedStyle(document.documentElement);
  const col = (n, f) => css.getPropertyValue(n).trim() || f;
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth || 600;
  const H = 180;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const maxHits = pts.reduce((m, p) => Math.max(m, p.hits), 0);
  $('trfGraphEmpty').hidden = maxHits > 0;
  if (!pts.length || maxHits <= 0) return;
  const padL = 46, padR = 10, padT = 10, padB = 22;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  const need = Math.max(1, Math.ceil(maxHits / 4));
  const p10 = Math.pow(10, Math.floor(Math.log10(need)));
  const step = [1, 2, 5, 10].map((k) => k * p10).find((v) => v >= need);
  const top = step * 4;
  const Y = (v) => padT + ph - (v / top) * ph;
  g.font = '11px sans-serif';
  g.fillStyle = col('--muted', '#64748b');
  g.strokeStyle = col('--border', '#e2e8f0');
  g.lineWidth = 1;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const v = step * i;
    g.beginPath();
    g.moveTo(padL, Math.round(Y(v)) + 0.5);
    g.lineTo(W - padR, Math.round(Y(v)) + 0.5);
    g.stroke();
    g.fillText(String(v), padL - 6, Y(v));
  }
  const slot = pw / pts.length;
  const bw = Math.max(1, slot - (slot > 4 ? 1 : 0));
  pts.forEach((p, k) => {
    if (!p.hits) return;
    const x = padL + k * slot;
    g.fillStyle = col('--accent', '#2563eb');
    g.fillRect(x, Y(p.hits), bw, Y(0) - Y(p.hits));
    if (p.e5) {
      g.fillStyle = col('--danger', '#dc2626');
      g.fillRect(x, Y(p.e5), bw, Y(0) - Y(p.e5));
    }
  });
  const fmtT = (ts) => (trfRange() > 24 ? new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  g.fillStyle = col('--muted', '#64748b');
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillText(fmtT(pts[0].t), padL, H - padB + 6);
  g.textAlign = 'right';
  g.fillText(fmtT(pts[pts.length - 1].t), W - padR, H - padB + 6);
}
async function trfTop() {
  let items = [];
  let days = 1;
  try {
    const r = await window.api.trafficTop($('trfGraphSite').value || '*', trfRange());
    items = r.items;
    days = r.days;
  } catch {}
  $('trfTopTitle').textContent = t('trf.top.title') + ' (' + t(days > 1 ? 'trf.top.week' : 'trf.top.today') + ')';
  $('trfTopNone').hidden = items.length > 0;
  const body = $('trfTopBody');
  body.textContent = '';
  for (const it of items) {
    body.append(el('tr', {}, el('td', { textContent: it.path, style: 'word-break:break-all' }), el('td', { textContent: String(it.hits) }), el('td', { textContent: trfFmtBytes(it.bytes) })));
  }
}
async function trfLoad() {
  try {
    trfData = await window.api.trafficGet(trfRange());
    trfRender();
    await trfGraph();
    await trfTop();
  } catch {}
}
function trfSave() {
  window.api
    .trafficSetConfig({ enabled: $('trfOn').checked, hours: trfRange() })
    .then((d) => {
      trfData = d;
      trfRender();
      trfGraph();
    })
    .catch(() => {});
}
$('trfOn').addEventListener('change', trfSave);
$('trfRange').addEventListener('change', trfLoad);
$('trfGraphSite').addEventListener('change', () => {
  trfGraph();
  trfTop();
});
$('trfReset').addEventListener('click', async () => {
  if (!confirm(t('trf.reset.confirm'))) return;
  try {
    trfData = await window.api.trafficReset(trfRange());
    trfRender();
    await trfGraph();
    await trfTop();
  } catch {}
});
window.api.onTrafficUpdate(() => {
  if (currentPage === 'monitor') trfLoad();
});

// ---------- CPU ও RAM (R1 ধাপ ২) ----------
let resData = null;
function resFmtRam(mb) {
  return mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB';
}
function resRender() {
  const d = resData;
  if (!d) return;
  const c = d.cfg;
  if ($('resOn').checked !== c.enabled) $('resOn').checked = c.enabled;
  if ($('resCpuMax').value !== String(c.cpuMax)) $('resCpuMax').value = String(c.cpuMax);
  if ($('resRamMax').value !== String(c.ramMaxMB)) $('resRamMax').value = String(c.ramMaxMB);
  $('resFail').hidden = d.ok;
  $('resEmpty').hidden = !d.ok || d.groups.length > 0;
  const body = $('resBody');
  body.textContent = '';
  for (const g of d.groups) {
    const cpuHigh = c.cpuMax && g.cpu !== null && g.cpu >= c.cpuMax;
    const ramHigh = c.ramMaxMB && g.ramMB >= c.ramMaxMB;
    const cpuTd = el('td', { textContent: g.n === 0 ? '—' : g.cpu === null ? t('res.wait') : g.cpu + '%' });
    const ramTd = el('td', { textContent: g.n === 0 ? '—' : resFmtRam(g.ramMB) });
    if (cpuHigh) cpuTd.style.color = 'var(--danger)';
    if (ramHigh) ramTd.style.color = 'var(--danger)';
    body.append(el('tr', {}, el('td', { textContent: g.name }), el('td', { textContent: String(g.n) }), cpuTd, ramTd));
  }
  const sel = $('resGraphGroup');
  const ids = d.groups.map((g) => g.id);
  if ([...sel.options].map((o) => o.value).join('|') !== ids.join('|')) {
    const keep = sel.value;
    sel.textContent = '';
    for (const g of d.groups) sel.append(el('option', { value: g.id, textContent: g.name }));
    sel.value = ids.includes(keep) ? keep : ids[0] || '';
  }
}
async function resGraph() {
  const cv = $('resCanvas');
  const id = $('resGraphGroup').value;
  const metric = $('resGraphMetric').value;
  let pts = [];
  if (id) {
    try {
      pts = (await window.api.resHistory(id)).points;
    } catch {}
  }
  const css = getComputedStyle(document.documentElement);
  const col = (n, f) => css.getPropertyValue(n).trim() || f;
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth || 600;
  const H = 160;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const vals = pts.map((p) => ({ t: p.t, v: metric === 'cpu' ? p.cpu : p.ram })).filter((p) => p.v !== null && p.v !== undefined);
  $('resGraphEmpty').hidden = vals.length >= 2;
  if (vals.length < 2) return;
  const limit = resData && resData.cfg ? (metric === 'cpu' ? resData.cfg.cpuMax : resData.cfg.ramMaxMB) : 0;
  const padL = 52, padR = 10, padT = 10, padB = 22;
  const pw = W - padL - padR;
  const ph = H - padT - padB;
  const rawMax = Math.max(...vals.map((p) => p.v), limit || 0, metric === 'cpu' ? 10 : 64);
  const p10 = Math.pow(10, Math.floor(Math.log10(rawMax)));
  let top = [1, 2, 5, 10].map((k) => k * p10).find((v) => v >= rawMax);
  if (metric === 'cpu') top = Math.min(100, top);
  const t0 = vals[0].t;
  const t1 = vals[vals.length - 1].t;
  const X = (ts) => padL + (t1 > t0 ? ((ts - t0) / (t1 - t0)) * pw : 0);
  const Y = (v) => padT + ph - (Math.min(v, top) / top) * ph;
  const fmt = (v) => (metric === 'cpu' ? Math.round(v * 10) / 10 + '%' : resFmtRam(v));
  g.font = '11px sans-serif';
  g.fillStyle = col('--muted', '#64748b');
  g.strokeStyle = col('--border', '#e2e8f0');
  g.lineWidth = 1;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const v = (top * i) / 4;
    g.beginPath();
    g.moveTo(padL, Math.round(Y(v)) + 0.5);
    g.lineTo(W - padR, Math.round(Y(v)) + 0.5);
    g.stroke();
    g.fillText(fmt(v), padL - 6, Y(v));
  }
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillText(monTime(t0), padL, H - padB + 6);
  g.textAlign = 'right';
  g.fillText(monTime(t1), W - padR, H - padB + 6);
  if (limit) {
    g.strokeStyle = col('--danger', '#dc2626');
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(padL, Math.round(Y(limit)) + 0.5);
    g.lineTo(W - padR, Math.round(Y(limit)) + 0.5);
    g.stroke();
    g.setLineDash([]);
  }
  g.strokeStyle = col('--accent', '#2563eb');
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.beginPath();
  vals.forEach((p, k) => (k ? g.lineTo(X(p.t), Y(p.v)) : g.moveTo(X(p.t), Y(p.v))));
  g.stroke();
}
async function resLoad() {
  try {
    resData = await window.api.resGet();
    resRender();
    await resGraph();
  } catch {}
}
function resSave() {
  window.api
    .resSetConfig({ enabled: $('resOn').checked, cpuMax: Number($('resCpuMax').value), ramMaxMB: Number($('resRamMax').value) })
    .then((d) => {
      resData = d;
      resRender();
      resGraph();
    })
    .catch(() => {});
}
['resOn', 'resCpuMax', 'resRamMax'].forEach((id) => $(id).addEventListener('change', resSave));
$('resGraphGroup').addEventListener('change', resGraph);
$('resGraphMetric').addEventListener('change', resGraph);
window.api.onResUpdate(() => {
  if (currentPage === 'monitor') resLoad();
});

// ---------- শুরুতে ----------
window.api.onStatus(setStatus);
window.api.onWwwChanged((p) => {
  $('wwwPath').textContent = p;
  loadSites();
  loadWwwExtra();
});
window.api.onRootChanged((p) => ($('rootPath').textContent = p));
// প্রথমবারের ভাষা-ডায়ালগে বাছা ভাষা (main.js পাঠায়)
window.api.onLangChanged((l) => {
  if (l !== LANG) setLang(l);
});

async function refreshAll() {
  try {
    applyWeb(await window.api.webStatus());
    await loadDbs();
    if (currentPage === 'settings') {
      await loadMysqlPw();
      await loadMariadbPw();
      await loadPgPw();
    }
    if (currentPage === 'sites') await loadNodeSites(); // Node অ্যাপ চলছে/বন্ধ অবস্থা হালনাগাদ
  } catch {}
}

// ---------- MySQL root পাসওয়ার্ড ----------
async function loadMysqlPw() {
  try {
    const r = await window.api.mysqlPwState();
    $('mysqlPwState').textContent = (r.hasPw ? t('settings.pw.isSet') : t('settings.pw.isEmpty')) + ' · ' + (r.running ? t('settings.pw.running') : t('settings.pw.stopped'));
  } catch {}
}
async function loadMariadbPw() {
  try {
    const r = await window.api.mariadbPwState();
    $('mdbPwState').textContent = (r.hasPw ? t('settings.pw.isSet') : t('settings.pw.isEmpty')) + ' · ' + (r.running ? t('settings.mdb.running') : t('settings.mdb.stopped'));
  } catch {}
}
async function loadPgPw() {
  try {
    const r = await window.api.pgPwState();
    $('pgPwState').textContent = (r.hasPw ? t('settings.pw.isSet') : t('settings.pw.isEmpty')) + ' · ' + (r.running ? t('settings.pg.running') : t('settings.pg.stopped'));
  } catch {}
}
$('mdbPwSet').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const pw = $('mdbPw').value;
    if (!pw) return setStatus(t('settings.pw.enter'));
    const r = await window.api.mariadbSetPassword(pw);
    setStatus(r.message);
    if (r.ok) $('mdbPw').value = '';
    await loadMariadbPw();
    loadDbs();
  })
);
$('mdbPwClear').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (!confirm(t('settings.pw.confirmClear'))) return;
    const r = await window.api.mariadbSetPassword('');
    setStatus(r.message);
    await loadMariadbPw();
    loadDbs();
  })
);
$('pgPwSet').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const pw = $('pgPw').value;
    if (!pw) return setStatus(t('settings.pw.enter'));
    const r = await window.api.pgSetPassword(pw);
    setStatus(r.message);
    if (r.ok) $('pgPw').value = '';
    await loadPgPw();
    loadDbs();
  })
);
$('pgPwClear').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (!confirm(t('settings.pg.confirmClear'))) return;
    const r = await window.api.pgSetPassword('');
    setStatus(r.message);
    await loadPgPw();
    loadDbs();
  })
);
$('mysqlPwSet').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const pw = $('mysqlPw').value;
    if (!pw) return setStatus(t('settings.pw.enter'));
    const r = await window.api.mysqlSetPassword(pw);
    setStatus(r.message);
    if (r.ok) $('mysqlPw').value = '';
    await loadMysqlPw();
    loadDbs();
  })
);
$('mysqlPwClear').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (!confirm(t('settings.pw.confirmClear'))) return;
    const r = await window.api.mysqlSetPassword('');
    setStatus(r.message);
    await loadMysqlPw();
    loadDbs();
  })
);

// ---------- পাসওয়ার্ড দেখান / কপি / ভুলে গেলে রিসেট (MySQL, MariaDB ও PostgreSQL) ----------
for (const c of [
  { p: 'mysql', kind: 'mysql', reset: (pw) => window.api.mysqlResetPassword(pw), confirmKey: 'settings.pw.resetConfirmMy', reload: () => loadMysqlPw() },
  { p: 'mdb', kind: 'mariadb', reset: (pw) => window.api.mariadbResetPassword(pw), confirmKey: 'settings.mdb.resetConfirm', reload: () => loadMariadbPw() },
  { p: 'pg', kind: 'postgres', reset: (pw) => window.api.pgSetPassword(pw, true), confirmKey: 'settings.pw.resetConfirmPg', reload: () => loadPgPw() },
]) {
  const val = $(c.p + 'PwVal');
  const showBtn = $(c.p + 'PwShow');
  let hideTimer;
  const hide = () => {
    clearTimeout(hideTimer);
    val.style.display = 'none';
    val.textContent = '';
    showBtn.textContent = t('settings.pw.show');
  };
  showBtn.addEventListener('click', () =>
    work(showBtn, async () => {
      if (val.style.display !== 'none') return hide();
      const pw = await window.api.getDbPw(c.kind);
      if (!pw) return setStatus(t('settings.pw.none'));
      val.textContent = pw;
      val.style.display = '';
      showBtn.textContent = t('settings.pw.hide');
      hideTimer = setTimeout(hide, 15000); // ১৫ সেকেন্ড পরে নিজে লুকিয়ে যায়
    })
  );
  $(c.p + 'PwCopy').addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      const pw = await window.api.getDbPw(c.kind);
      if (!pw) return setStatus(t('settings.pw.none'));
      await copyText(pw);
      setStatus(t('settings.pw.copied'));
    })
  );
  $(c.p + 'PwReset').addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      const pw = $(c.p + 'Pw').value;
      if (!confirm(t(c.confirmKey) + (pw ? '' : '\n\n' + t('settings.pw.resetEmpty')))) return;
      const r = await c.reset(pw);
      setStatus(r.message);
      if (r.ok) $(c.p + 'Pw').value = '';
      await c.reload();
      loadDbs();
    })
  );
}

// ---------- ব্যাকআপ ----------
let bk = null; // বর্তমান কনফিগ (সেভ না করা বদলসহ)
const bkBase = (p) => String(p).split(/[\\/]/).filter(Boolean).pop() || String(p);

async function bkLoad() {
  bk = await window.api.backupGetConfig();
  bkFill();
  bkStatus();
}

function bkFill() {
  $('bkLocalOn').checked = bk.local.enabled;
  $('bkLocalDir').textContent = bk.local.dir || '—';
  $('bkShareOn').checked = bk.share.enabled;
  $('bkShareUnc').value = bk.share.unc;
  $('bkShareUser').value = bk.share.user;
  $('bkShareSub').value = bk.share.subdir;
  $('bkSharePw').value = '';
  $('bkSharePw').placeholder = bk.hasSharePassword ? t('bk.pwSaved') : t('bk.share.pw');
  $('bkAppTimer').checked = bk.appEnabled;
  $('bkMysql').checked = bk.what.mysql;
  $('bkMariadb').checked = bk.what.mariadb !== false;
  $('bkPg').checked = bk.what.postgres;
  $('bkMongo').checked = bk.what.mongodb !== false;
  $('bkWww').checked = bk.what.www;
  $('bkCerts').checked = bk.what.certs;
  $('bkAutoDb').checked = bk.autoStartDb;
  $('bkZipPw').value = '';
  $('bkZipPw').placeholder = bk.hasZipPassword ? t('bk.pwSaved') : t('bk.zipPw');
  $('bkZipState').textContent = bk.hasZipPassword ? t('bk.zipPwSet') : t('bk.zipPwNone');
  $('bkZipClear').hidden = !bk.hasZipPassword;
  $('bkRetention').value = bk.retentionDays;
  $('bkMinFree').value = bk.minFreeGb;
  bkRenderTimes();
  bkRenderExtra();
  bkRenderWwwEx();
  bkTaskRefresh();
}

function bkRenderTimes() {
  const box = $('bkTimes');
  box.textContent = '';
  if (!bk.times.length) return box.appendChild(el('span', { className: 'hint', textContent: t('bk.time.none') }));
  for (const tm of bk.times) {
    box.appendChild(
      el('button', {
        className: 'btn sm',
        textContent: tm + '  ✕',
        title: t('bk.remove'),
        onclick: () => {
          bk.times = bk.times.filter((x) => x !== tm);
          bkRenderTimes();
        },
      })
    );
  }
}

function bkRenderExtra() {
  const box = $('bkExtra');
  box.textContent = '';
  for (const it of bk.what.extra) {
    box.appendChild(
      el(
        'div',
        { className: 'row' },
        el('span', { className: 'pathbox', textContent: it.path, style: 'flex:1; margin:0' }),
        bkSizeLabel(it),
        bkModeSelect(it),
        ...(it.mode === 'copy' ? [bkCleanInput(it), bkKeepInput(it)] : []),
        el('button', {
          className: 'btn sm',
          textContent: '✕',
          title: t('bk.remove'),
          onclick: () => {
            bk.what.extra = bk.what.extra.filter((x) => x !== it);
            bkRenderExtra();
          },
        })
      )
    );
  }
}

// ফোল্ডারের সাইজ: path ধরে cache, মাপা হয় main-এ (সর্বোচ্চ ৬০ সেকেন্ড), UI আটকায় না
const BK_BIG_BYTES = 5 * 1024 ** 3; // এর বেশি হলে নতুন যোগ করা ফোল্ডারে Incremental কপি আগে থেকে বাছা হয়
const bkSizeCache = new Map(); // path -> {bytes, files, partial} | {fail:true} | {pending:Promise}
function bkFmtBytes(n) {
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return (i === 0 ? String(n) : n.toFixed(1)) + ' ' + u[i];
}
function bkSizeText(s) {
  if (!s || s.pending) return t('bk.extra.size.calc');
  if (s.fail) return t('bk.extra.size.fail');
  return t(s.partial ? 'bk.extra.size.partial' : 'bk.extra.size.val', bkFmtBytes(s.bytes), s.files.toLocaleString());
}
function bkSizeLabel(it) {
  const span = el('span', { className: 'hint', style: 'margin:0; white-space:nowrap' });
  const cached = bkSizeCache.get(it.path);
  if (cached && !cached.pending) {
    span.textContent = bkSizeText(cached);
    return span;
  }
  span.textContent = bkSizeText(null);
  let p = cached && cached.pending;
  if (!p) {
    p = window.api
      .backupFolderSize(it.path)
      .then((r) => (r && r.ok ? { bytes: r.bytes, files: r.files, partial: !!r.partial } : { fail: true }))
      .catch(() => ({ fail: true }));
    bkSizeCache.set(it.path, { pending: p });
    p.then((res) => bkSizeCache.set(it.path, res));
  }
  p.then((res) => {
    span.textContent = bkSizeText(res);
    // শুধু এইমাত্র যোগ করা ফোল্ডারে, আর ব্যবহারকারী mode ছোঁয়নি: বড় (>= ৫ GB) হলে Incremental কপি আগে থেকে বেছে দেওয়া (ব্যাকআপের সময় নিজে নিজে mode বদলায় না)
    if (it._new && !it._touched && it.mode !== 'copy' && !res.fail && res.bytes >= BK_BIG_BYTES && bk.what.extra.includes(it)) {
      it._new = false;
      it.mode = 'copy';
      setStatus(t('bk.extra.suggest', bkFmtBytes(res.bytes), it.path));
      bkRenderExtra();
    }
    it._new = false;
  });
  return span;
}

// প্রতিটা নিজের ফোল্ডারের মোড: আর্কাইভ (.7z) বা Incremental কপি (robocopy-র মতো)
function bkModeSelect(it) {
  const sel = el('select', {}, el('option', { value: 'archive', textContent: t('bk.extra.mode.archive') }), el('option', { value: 'copy', textContent: t('bk.extra.mode.copy') }));
  sel.value = it.mode === 'copy' ? 'copy' : 'archive';
  sel.addEventListener('change', () => {
    it.mode = sel.value;
    it._touched = true; // নিজে বেছে নিলে সাইজ-ভিত্তিক সাজেশন আর বদলাবে না
    if (it.mode !== 'copy') { it.cleanDays = 0; it.keepDays = 0; }
    bkRenderExtra(); // Incremental কপি হলে "N দিন পর মোছা" ঘরটা দেখানো/লুকানো
  });
  return sel;
}

// Incremental কপির জন্য: মূল ফোল্ডার থেকে হারানো ফাইল N দিন পর backup থেকে মোছা (০ = কখনো না)
function bkCleanInput(it) {
  const inp = el('input', { type: 'number', min: '0', max: '3650', value: String(it.cleanDays || 0), title: t('bk.extra.cleanTip'), style: 'width:80px' });
  inp.addEventListener('change', () => {
    const v = parseInt(inp.value, 10);
    it.cleanDays = v > 0 ? Math.min(v, 3650) : 0;
    inp.value = String(it.cleanDays);
  });
  return el('label', { className: 'hint', style: 'margin:0; display:flex; align-items:center; gap:6px; white-space:nowrap' }, t('bk.extra.clean'), inp);
}

// Incremental কপির জন্য: বদলানো/মোছা ফাইলের পুরনো version N দিন রাখা (০ = রাখবে না, ডিস্কে বেশি জায়গা লাগে)
function bkKeepInput(it) {
  const inp = el('input', { type: 'number', min: '0', max: '3650', value: String(it.keepDays || 0), title: t('bk.extra.keepTip'), style: 'width:80px' });
  inp.addEventListener('change', () => {
    const v = parseInt(inp.value, 10);
    it.keepDays = v > 0 ? Math.min(v, 3650) : 0;
    inp.value = String(it.keepDays);
  });
  return el('label', { className: 'hint', style: 'margin:0; display:flex; align-items:center; gap:6px; white-space:nowrap' }, t('bk.extra.keep'), inp);
}

// www থেকে বাদ দেওয়া ফোল্ডারের তালিকা (www-র সাপেক্ষে পথ)
function bkRenderWwwEx() {
  const box = $('bkWwwEx');
  box.textContent = '';
  for (const rel of bk.what.wwwExclude || []) {
    box.appendChild(
      el(
        'div',
        { className: 'row' },
        el('span', { className: 'pathbox', textContent: 'www\\' + rel, style: 'flex:1; margin:0' }),
        el('button', {
          className: 'btn sm',
          textContent: '✕',
          title: t('bk.remove'),
          onclick: () => {
            bk.what.wwwExclude = bk.what.wwwExclude.filter((x) => x !== rel);
            bkRenderWwwEx();
          },
        })
      )
    );
  }
}

// ফর্মের মান bk-তে তুলে নেওয়া
function bkCollect() {
  bk.local.enabled = $('bkLocalOn').checked;
  bk.share = { enabled: $('bkShareOn').checked, unc: $('bkShareUnc').value.trim(), user: $('bkShareUser').value.trim(), subdir: $('bkShareSub').value.trim() };
  bk.appEnabled = $('bkAppTimer').checked;
  bk.what.mysql = $('bkMysql').checked;
  bk.what.mariadb = $('bkMariadb').checked;
  bk.what.postgres = $('bkPg').checked;
  bk.what.mongodb = $('bkMongo').checked;
  bk.what.www = $('bkWww').checked;
  bk.what.certs = $('bkCerts').checked;
  bk.autoStartDb = $('bkAutoDb').checked;
  const days = parseInt($('bkRetention').value, 10);
  bk.retentionDays = Number.isInteger(days) && days >= 0 ? days : 14;
  const gb = Number($('bkMinFree').value);
  bk.minFreeGb = gb >= 0 ? gb : 0;
}

async function bkSave() {
  bkCollect();
  const secrets = {};
  if ($('bkZipPw').value) secrets.zip = $('bkZipPw').value;
  if ($('bkSharePw').value) secrets.share = $('bkSharePw').value;
  const r = await window.api.backupSetConfig(bk, secrets);
  if (!r.ok) {
    setStatus(r.message);
    return false;
  }
  bk = r.config;
  bkFill();
  return true;
}

async function bkStatus() {
  if (!bk) return;
  const s = await window.api.backupStatus();
  $('bkSevenState').textContent = s.sevenZip ? t('bk.sevenOk') : t('bk.sevenNo');
  $('bkSevenInstall').hidden = s.sevenZip;
  const last = s.last;
  if (s.running) $('bkLast').textContent = t('bk.running');
  else if (!last) $('bkLast').textContent = t('bk.noLast');
  else $('bkLast').textContent = (last.ok ? (last.warnings ? '⚠ ' : '✔ ') : '✖ ') + t('bk.last', last.stamp, last.source);
  const pre = $('bkLog');
  const atEnd = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 8;
  pre.textContent = s.log || '';
  if (atEnd) pre.scrollTop = pre.scrollHeight;
}

async function bkTaskRefresh() {
  const s = await window.api.backupTaskState();
  if (!$('bkTaskUser').value) $('bkTaskUser').value = s.user;
  let txt = t('bk.task.none');
  if (s.times.length) {
    txt = t('bk.task.on', s.times.join(', '));
    if (bk && s.times.join() !== bk.times.join()) txt += ' · ' + t('bk.task.diff');
  }
  $('bkTaskState').textContent = txt;
  $('bkTaskRemove').hidden = !s.times.length;
}
$('bkTaskInstall').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (!(await bkSave())) return;
    setStatus(t('bk.task.working'));
    const r = await window.api.backupTaskInstall($('bkTaskUser').value, $('bkTaskPw').value);
    $('bkTaskPw').value = '';
    setStatus((r.ok ? '' : '⚠ ') + r.message);
    bkTaskRefresh();
  })
);
$('bkTaskRemove').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (!confirm(t('bk.task.removeConfirm'))) return;
    const r = await window.api.backupTaskRemove();
    setStatus((r.ok ? '' : '⚠ ') + r.message);
    bkTaskRefresh();
  })
);

$('bkLocalPick').addEventListener('click', async () => {
  const p = await window.api.backupChooseFolder();
  if (p) {
    bk.local.dir = p;
    $('bkLocalDir').textContent = p;
    $('bkLocalOn').checked = true;
  }
});
$('bkExtraAdd').addEventListener('click', async () => {
  const p = await window.api.backupChooseFolder();
  if (p && !bk.what.extra.some((x) => x.path === p)) {
    bk.what.extra.push({ path: p, label: bkBase(p), _new: true });
    bkRenderExtra();
  }
});
$('bkWwwExAdd').addEventListener('click', async () => {
  const p = await window.api.backupChooseFolder();
  if (!p) return;
  const www = String(await window.api.getWww()).replace(/\//g, '\\').replace(/\\+$/, '');
  const v = p.replace(/\//g, '\\').replace(/\\+$/, '');
  if (!v.toLowerCase().startsWith(www.toLowerCase() + '\\')) return setStatus(t('bk.wwwEx.outside'));
  const rel = v.slice(www.length + 1);
  bk.what.wwwExclude = bk.what.wwwExclude || [];
  if (!bk.what.wwwExclude.some((x) => x.toLowerCase() === rel.toLowerCase())) {
    bk.what.wwwExclude.push(rel);
    bkRenderWwwEx();
  }
});
$('bkTimeAdd').addEventListener('click', () => {
  const v = $('bkTimeInput').value;
  if (v && !bk.times.includes(v)) {
    bk.times = [...bk.times, v].sort();
    bkRenderTimes();
  }
});
$('bkSave').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (await bkSave()) setStatus(t('bk.saved'));
  })
);
$('bkZipClear').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (!confirm(t('bk.zipPwClearConfirm'))) return;
    bkCollect();
    const r = await window.api.backupSetConfig(bk, { zip: '' });
    if (r.ok) {
      bk = r.config;
      bkFill();
      setStatus(t('bk.saved'));
    } else setStatus(r.message);
  })
);
$('bkSevenInstall').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    setStatus(t('bk.sevenInstalling'));
    const r = await window.api.backupEnsure7z();
    setStatus(r.message);
    bkStatus();
  })
);
$('bkRun').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    if (!(await bkSave())) return;
    setStatus(t('bk.starting'));
    const timer = setInterval(bkStatus, 1500);
    try {
      const r = await window.api.backupRun();
      setStatus((r.ok && !(r.status && r.status.warnings) ? '' : '⚠ ') + r.message);
    } finally {
      clearInterval(timer);
      bkStatus();
    }
  })
);
$('bkOpenLogs').addEventListener('click', () => window.api.backupOpenLogs());

// ---------- Restore (ধাপ ১: শুধু তালিকা; কিছু বদলায় না) ----------
let rsLast = null; // সর্বশেষ তালিকা (পরের ধাপে restore এটা ব্যবহার করবে)
const rsSrcName = (src) => t(src === 'local' ? 'rs.src.local' : src === 'share' ? 'rs.src.share' : 'rs.src.custom');
function rsDate(it) {
  const d = it.created ? new Date(it.created) : null;
  if (d && !isNaN(d.getTime())) return d.toLocaleString();
  const m = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(it.stamp);
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:${m[6]}` : it.stamp;
}
// পথ ক্লিক করলে Explorer-এ খোলে। লেখার ভেতরের C:\\... বা \\\\server\\share\\... পথকে লিংক বানায় (স্পেসে পথ থামে; main.js কাছের আছে-এমন ফোল্ডার খোলে)।
const PATH_RE = /(?:[A-Za-z]:\\|\\\\[^\s\\]+\\)[^\s"'<>|*?]*/g;
function pathNodes(text) {
  const out = [];
  const str = String(text == null ? '' : text);
  let last = 0;
  str.replace(PATH_RE, (m, idx) => {
    const p = m.replace(/[.,;:)\]]+$/, '');
    if (p.length < 4) return m;
    if (idx > last) out.push(document.createTextNode(str.slice(last, idx)));
    const a = el('a', { className: 'link', textContent: p, title: p, style: 'font-weight:400;text-decoration:underline;cursor:pointer;overflow-wrap:anywhere' });
    a.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        const r = await window.api.openPath(p);
        if (!r || !r.ok) setStatus(t('rs.openFail'));
      } catch {
        setStatus(t('rs.openFail'));
      }
    });
    out.push(a);
    last = idx + p.length;
    return m;
  });
  if (last < str.length) out.push(document.createTextNode(str.slice(last)));
  return out;
}
const rsLine = (text, cls) => el('div', { className: cls || 'hint', style: 'margin:2px 0' }, ...pathNodes(text));
// 5d: \"-restored\" সাইটের .env / wp-config.php-এর ডাটাবেস নাম নতুন কপিতে বদলানোর বাটন (শুধু বাটন চাপলে; আগে কপি রাখা হয়)
function rsFixButtons(x, out) {
  for (const fx of x.fixes || []) {
    const line = el('div', { style: 'margin:3px 0 3px 18px' });
    const b = el('button', { className: 'btn sm', textContent: t('rs.fix.btn', fx.folder, fx.file, fx.to) });
    const msg = el('span', { className: 'hint', style: 'margin-left:8px' });
    b.addEventListener('click', async () => {
      if (b.disabled) return;
      if (!confirm(t('rs.fix.confirm', fx.folder, fx.file, fx.from, fx.to))) return;
      b.disabled = true;
      msg.textContent = t('rs.fix.running');
      let r;
      try {
        r = await window.api.restoreFixDb(fx);
      } catch (err) {
        r = { ok: false, message: String(err && err.message ? err.message : err) };
      }
      msg.textContent = (r.ok ? '✓ ' : '⚠ ') + (r.message || '');
      if (!r.ok) b.disabled = false;
    });
    line.appendChild(b);
    line.appendChild(msg);
    out.appendChild(line);
  }
}
function rsItem(it) {
  const names = it.files.map((f) => f.name);
  const has = (re) => names.some((n) => re.test(n));
  let status;
  if (!it.manifest) status = '⚠ ' + t('rs.nomanifest');
  else if (!it.complete) status = '⚠ ' + t('rs.partial', it.failedSteps.join(', ') || '?');
  else status = '✓ ' + t('rs.complete');
  if (it.encrypted) status += ' · 🔒 ' + t('rs.encrypted');
  const card = el(
    'div',
    { className: 'card', style: 'margin:10px 0 0' },
    el('div', { className: 'row first' }, el('b', { textContent: rsDate(it) }), el('span', { className: 'hint', style: 'margin:0', textContent: '· ' + rsSrcName(it.source) + ' · ' + it.stamp })),
    rsLine(status, 'info')
  );
  const db = [];
  if (it.mysqlDbs.length) db.push('MySQL (' + it.mysqlDbs.join(', ') + ')');
  if (it.mariadbDbs && it.mariadbDbs.length) db.push('MariaDB (' + it.mariadbDbs.join(', ') + ')');
  if (it.postgres) db.push('PostgreSQL');
  if (it.mongodb) db.push('MongoDB' + (it.mongoDbs && it.mongoDbs.length ? ' (' + it.mongoDbs.join(', ') + ')' : ''));
  if (db.length) card.appendChild(rsLine(t('rs.has.db', db.join(', '))));
  if (has(/^www\./i)) card.appendChild(rsLine(t('rs.has.www', it.sites.length)));
  if ((it.wwwExtra && it.wwwExtra.length) || (it.siteExtra && it.siteExtra.length)) card.appendChild(rsLine(t('rs.has.wwwx', (it.wwwExtra || []).length, (it.siteExtra || []).length)));
  if (has(/^settings\./i)) card.appendChild(rsLine(t('rs.has.settings')));
  if (it.extras.length) card.appendChild(rsLine(t('rs.has.extra', it.extras.map((x) => x.label).join(', '))));
  if (it.files.length) card.appendChild(rsLine(t('rs.files', it.files.map((f) => (f.exists ? f.name + ' (' + bkFmtBytes(f.size) + ')' : t('rs.missingFile', f.name))).join(', '))));
  card.appendChild(rsLine(it.dir));
  if (it.manifest && has(/^(www|wwwx-\d+|site-\d+)\./i)) rsWwwButton(it, card);
  if (it.manifest && has(/^database\./i) && it.mysqlDbs.length) rsDbButton(it, card, 'mysql');
  if (it.manifest && has(/^database\./i) && it.mariadbDbs && it.mariadbDbs.length) rsDbButton(it, card, 'mariadb');
  if (it.manifest && has(/^database\./i) && it.postgres) rsPgButton(it, card);
  if (it.manifest && has(/^database\./i) && it.mongodb) rsMgButton(it, card);
  if (it.manifest && (it.extras.length || (it.copyFolders && it.copyFolders.length))) rsOtherButton(it, card);
  if (it.manifest && has(/^settings\./i)) rsSettingsButton(it, card);
  return card;
}
let rsSearch = null;
function rsRender(r) {
  const box = $('rsBox');
  box.textContent = '';
  if (!rsSearch) rsSearch = holderSearch(box, (c) => c.classList.contains('card'));
  rsSearch.input.value = '';
  rsSearch.box.style.display = 'none';
  const info = $('rsInfo');
  if (!r || !r.ok) {
    info.textContent = (r && r.message) || '';
    return;
  }
  if (r.noDest) {
    info.textContent = t('rs.noDest');
    return;
  }
  info.textContent = r.items.length ? t('rs.count', r.items.length) : t('rs.none');
  for (const e of r.errors) box.appendChild(rsLine('⚠ ' + t('rs.errors', e.label + ': ' + e.message), 'info'));
  for (const it of r.items) box.appendChild(rsItem(it));
  rsSearch.box.style.display = r.items.length ? '' : 'none';
  rsSearch.apply();
  if (r.copies.length) {
    box.appendChild(el('div', { className: 'section-title', textContent: t('rs.copies'), style: 'margin-top:14px' }));
    for (const c of r.copies) box.appendChild(rsLine(c.label + ' · ' + rsSrcName(c.source) + (c.versions ? ' · ' + t('rs.versions', c.versions) : '') + ' · ' + c.dir));
  }
}
// ---------- Restore ধাপ ২: www সাইট ফেরত আনা ----------
// Restore তালিকায় "সব বাছুন / সব বাদ দিন" বোতাম (বন্ধ করা checkbox বদলায় না; rows পরে ভরলেও চলে, ক্লিকের সময় পড়ে)
function rsSelectBar(rows) {
  // R5: "সব বাছুন / সব বাদ দিন" শুধু দেখা-যাওয়া (খোঁজায় না-লুকানো) সারিতে কাজ করে
  const rowEl = (x) => x.cb.closest('div');
  const set = (v) =>
    rows.forEach((x) => {
      const r = rowEl(x);
      if (!x.cb.disabled && !(r && r.style.display === 'none')) x.cb.checked = v;
    });
  const a = el('button', { className: 'btn sm', type: 'button', textContent: t('rs.selAll') });
  const b = el('button', { className: 'btn sm', type: 'button', textContent: t('rs.selNone') });
  a.addEventListener('click', () => set(true));
  b.addEventListener('click', () => set(false));
  const sb = makeSearch(() => rows.map(rowEl).filter(Boolean));
  return el('div', { className: 'select-bar' }, a, b, sb.box);
}

function rsWwwButton(it, card) {
  const panel = el('div', { style: 'margin-top:8px' });
  const btn = el('button', { className: 'btn sm', textContent: t('rs.www.btn'), style: 'margin-top:6px' });
  btn.addEventListener('click', (e) => work(e.currentTarget, () => rsWwwOpen(it, panel)));
  card.appendChild(btn);
  card.appendChild(panel);
}
async function rsWwwOpen(it, panel) {
  panel.textContent = '';
  let info;
  try {
    info = await window.api.restoreWwwInfo(it.dir);
  } catch (err) {
    info = { ok: false, message: String(err && err.message ? err.message : err) };
  }
  if (!info || !info.ok) {
    panel.appendChild(rsLine('⚠ ' + ((info && info.message) || ''), 'info'));
    return;
  }
  const groups = info.groups || [];
  if (!info.complete) panel.appendChild(rsLine('⚠ ' + t('rs.www.partial'), 'info'));
  if (groups.some((g) => /\.7z$/i.test(g.archive || '')) && !info.sevenZip) panel.appendChild(rsLine('⚠ ' + t('rs.www.nosevenzip'), 'info'));
  panel.appendChild(rsLine(t('rs.www.auto')));
  if (info.excluded.length) panel.appendChild(rsLine(t('rs.www.excl', info.excluded.join(', '))));
  let pw = null;
  if (info.encrypted) {
    pw = el('input', { type: 'password', placeholder: t('rs.www.pw'), style: 'margin:6px 0;width:300px;max-width:100%' });
    panel.appendChild(el('div', {}, pw));
  }
  panel.appendChild(rsLine(t('rs.www.pick'), 'info'));
  const rows = [];
  panel.appendChild(rsSelectBar(rows));
  const grpLabel = (g) => (g.kind === 'wwwx' ? t('rs.www.grp.wwwx', g.label) : g.kind === 'site' ? t('rs.www.grp.site', g.label) : t('rs.www.grp.main', g.label));
  for (const gr of groups) {
    // একটাই মূল www থাকলে (পুরনো backup) আগের মতোই, আলাদা শিরোনাম ছাড়া
    if (groups.length > 1 || gr.kind !== 'main') panel.appendChild(el('div', { style: 'margin-top:8px' }, el('b', { textContent: grpLabel(gr) })));
    if (!gr.ok) {
      panel.appendChild(rsLine('⚠ ' + t('rs.www.grp.bad', gr.reason || ''), 'info'));
      continue;
    }
    for (const s of gr.sites) {
      const cb = el('input', { type: 'checkbox', checked: true });
      const sel = s.exists
        ? el(
            'select',
            { style: 'margin-left:8px;max-width:300px' },
            el('option', { value: 'rename', textContent: t('rs.www.mode.rename') }),
            el('option', { value: 'overwrite', textContent: t('rs.www.mode.over') })
          )
        : null;
      const note = gr.kind === 'site' ? (s.exists ? t('rs.www.site.exists') : t('rs.www.site.new')) : s.exists ? t('rs.www.exists') : t('rs.www.new');
      const label = el('label', { style: 'display:inline-flex;align-items:center;gap:6px' }, cb, el('b', { textContent: s.name }), el('span', { className: 'hint', style: 'margin:0', textContent: note }));
      panel.appendChild(el('div', { style: 'margin:3px 0' }, label, sel));
      rows.push({ name: s.name, group: gr.id, cb, sel });
    }
  }
  const out = el('div', {});
  const show = (res, title) => {
    if (title) out.appendChild(el('div', { style: 'margin-top:8px' }, el('b', { textContent: title })));
    if (res.message) out.appendChild(rsLine((res.ok ? '' : '⚠ ') + res.message, 'info'));
    for (const x of res.results || []) {
      if (!x.ok) out.appendChild(rsLine('✗ ' + t('rs.www.res.fail', x.name, x.message || ''), 'info'));
      else {
        out.appendChild(rsLine('✓ ' + (x.action === 'renamed' ? t('rs.www.res.renamed', x.name, x.final) : x.action === 'merged' ? t('rs.www.res.merged', x.name) : t('rs.www.res.new', x.name)), 'info'));
        for (const n of x.notes || []) out.appendChild(rsLine('   · ' + n));
      }
    }
    for (const n of res.npm || []) out.appendChild(rsLine((n.ok ? '✓ ' + t('rs.www.npm.ok', n.site) : '✗ ' + t('rs.www.npm.fail', n.site, n.message)), 'info'));
    for (const w of res.warnings || []) out.appendChild(rsLine('⚠ ' + w));
    if (res.hostsNote) out.appendChild(rsLine('⚠ ' + res.hostsNote));
  };
  const go = el('button', { className: 'btn sm primary', textContent: t('rs.www.go'), style: 'margin-top:8px' });
  go.addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      const chosen = rows.filter((x) => x.cb.checked);
      if (!chosen.length) {
        out.textContent = '';
        out.appendChild(rsLine(t('rs.www.none'), 'info'));
        return;
      }
      if (!confirm(t('rs.www.confirm', chosen.length))) return;
      out.textContent = '';
      out.appendChild(rsLine(t('rs.www.running'), 'info'));
      const results = [];
      for (const gid of [...new Set(chosen.map((x) => x.group))]) {
        const gr = groups.find((x) => x.id === gid);
        const picks = chosen.filter((x) => x.group === gid).map((x) => ({ name: x.name, mode: x.sel ? x.sel.value : 'rename' }));
        let res;
        try {
          res = await window.api.restoreWww({ dir: it.dir, password: pw ? pw.value : '', group: gid, picks });
        } catch (err) {
          res = { ok: false, message: String(err && err.message ? err.message : err) };
        }
        results.push({ gr, res });
        if (res.wrongPassword || res.needPassword) break; // পাসওয়ার্ড ভুল হলে বাকি অংশেও একই হবে
      }
      out.textContent = '';
      for (const { gr, res } of results) show(res, groups.length > 1 && gr ? grpLabel(gr) : '');
      if (typeof loadSites === 'function') {
        try {
          loadSites();
        } catch {}
      }
      // restore অতিরিক্ত ফোল্ডার/সাইট নিজে যোগ করতে পারে, তাই Settings-এর তালিকাও নতুন করে পড়ি
      try {
        loadWwwExtra();
      } catch {}
    })
  );
  panel.appendChild(go);
  panel.appendChild(out);
}

// ---------- Restore ধাপ ৩: MySQL ডাটাবেস ফেরত আনা ----------
// engine: 'mysql' (আগের মতো) বা 'mariadb' (আলাদা বোতাম, নিজের ডাটাবেস তালিকা); যে লেখায় ইঞ্জিনের নাম আছে সেগুলোর কী আলাদা (rs.mdb.*)
function rsDbButton(it, card, engine) {
  const panel = el('div', { style: 'margin-top:8px' });
  const btn = el('button', { className: 'btn sm', textContent: t(engine === 'mariadb' ? 'rs.mdb.btn' : 'rs.db.btn'), style: 'margin-top:6px' });
  btn.addEventListener('click', (e) => work(e.currentTarget, () => rsDbOpen(it, panel, engine)));
  card.appendChild(btn);
  card.appendChild(panel);
}
async function rsDbOpen(it, panel, engine) {
  const maria = engine === 'mariadb';
  const eng = maria ? 'mariadb' : 'mysql';
  const K = (k) => (maria && ['warn', 'unknown', 'exists', 'new'].includes(k) ? 'rs.mdb.' : 'rs.db.') + k;
  panel.textContent = '';
  let info;
  try {
    info = await window.api.restoreDbInfo(it.dir, eng);
  } catch (err) {
    info = { ok: false, message: String(err && err.message ? err.message : err) };
  }
  if (!info || !info.ok) {
    panel.appendChild(rsLine('⚠ ' + ((info && info.message) || ''), 'info'));
    return;
  }
  if (!info.complete) panel.appendChild(rsLine('⚠ ' + t('rs.db.partial'), 'info'));
  if (info.archive && /\.7z$/i.test(info.archive) && !info.sevenZip) panel.appendChild(rsLine('⚠ ' + t('rs.db.nosevenzip'), 'info'));
  panel.appendChild(rsLine(t(K('warn'))));
  if (info.postgres && !maria) panel.appendChild(rsLine(t('rs.db.pgnote')));
  let pw = null;
  if (info.encrypted) {
    pw = el('input', { type: 'password', placeholder: t('rs.db.pw'), style: 'margin:6px 0;width:300px;max-width:100%' });
    panel.appendChild(el('div', {}, pw));
  }
  if (!info.running && info.installed) panel.appendChild(rsLine(t(K('unknown'))));
  panel.appendChild(rsLine(t('rs.db.pick'), 'info'));
  const rows = [];
  panel.appendChild(rsSelectBar(rows));
  for (const d of info.dbs) {
    const cb = el('input', { type: 'checkbox', checked: true });
    const sel =
      d.exists !== false
        ? el(
            'select',
            { style: 'margin-left:8px;max-width:340px' },
            el('option', { value: 'rename', textContent: t('rs.db.mode.rename') }),
            el('option', { value: 'overwrite', textContent: t('rs.db.mode.over') })
          )
        : null;
    const note = d.exists === true ? t(K('exists')) : d.exists === false ? t(K('new')) : '';
    const label = el('label', { style: 'display:inline-flex;align-items:center;gap:6px' }, cb, el('b', { textContent: d.name }), el('span', { className: 'hint', style: 'margin:0' }, ...pathNodes(note)));
    panel.appendChild(el('div', { style: 'margin:3px 0' }, label, sel));
    rows.push({ name: d.name, cb, sel });
  }
  const out = el('div', {});
  const go = el('button', { className: 'btn sm primary', textContent: t('rs.db.go'), style: 'margin-top:8px' });
  go.addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      const picks = rows.filter((x) => x.cb.checked).map((x) => ({ name: x.name, mode: x.sel ? x.sel.value : 'rename' }));
      if (!picks.length) {
        out.textContent = '';
        out.appendChild(rsLine(t('rs.db.none'), 'info'));
        return;
      }
      if (!confirm(t('rs.db.confirm', picks.length))) return;
      out.textContent = '';
      out.appendChild(rsLine(t('rs.db.running'), 'info'));
      let res;
      try {
        res = await window.api.restoreDb({ dir: it.dir, engine: eng, password: pw ? pw.value : '', picks });
      } catch (err) {
        res = { ok: false, message: String(err && err.message ? err.message : err) };
      }
      out.textContent = '';
      if (res.message) out.appendChild(rsLine((res.ok ? '' : '⚠ ') + res.message, 'info'));
      for (const x of res.results || []) {
        if (!x.ok) out.appendChild(rsLine('✗ ' + t('rs.db.res.fail', x.name, x.message || ''), 'info'));
        else {
          const base = x.action === 'renamed' ? t('rs.db.res.renamed', x.name, x.final) : x.action === 'overwritten' ? t('rs.db.res.over', x.name) : t('rs.db.res.new', x.name);
          out.appendChild(rsLine('✓ ' + base + (x.tables != null ? ' · ' + t('rs.db.res.tables', x.tables) : ''), 'info'));
        }
        for (const n of x.notes || []) out.appendChild(rsLine('   · ' + n));
        rsFixButtons(x, out);
      }
      for (const w of res.warnings || []) out.appendChild(rsLine('⚠ ' + w));
      if (typeof refreshAll === 'function') {
        try {
          refreshAll();
        } catch {}
      }
    })
  );
  panel.appendChild(go);
  panel.appendChild(out);
}

// ---------- Restore ধাপ ৩b: PostgreSQL ডাটাবেস ফেরত আনা ----------
function rsPgButton(it, card) {
  const panel = el('div', { style: 'margin-top:8px' });
  const btn = el('button', { className: 'btn sm', textContent: t('rs.pg.btn'), style: 'margin-top:6px' });
  btn.addEventListener('click', (e) => work(e.currentTarget, async () => rsPgOpen(it, panel)));
  card.appendChild(btn);
  card.appendChild(panel);
}
function rsPgOpen(it, panel) {
  panel.textContent = '';
  if (it.complete === false) panel.appendChild(rsLine('⚠ ' + t('rs.db.partial'), 'info'));
  panel.appendChild(rsLine(t('rs.pg.warn')));
  let pw = null;
  if (it.encrypted) {
    pw = el('input', { type: 'password', placeholder: t('rs.db.pw'), style: 'margin:6px 0;width:300px;max-width:100%' });
    panel.appendChild(el('div', {}, pw));
  }
  const box = el('div', {});
  const lb = el('button', { className: 'btn sm', textContent: t('rs.pg.list'), style: 'margin-top:6px' });
  lb.addEventListener('click', (e) => work(e.currentTarget, () => rsPgList(it, pw, box)));
  panel.appendChild(lb);
  panel.appendChild(box);
}
async function rsPgList(it, pw, box) {
  box.textContent = '';
  box.appendChild(rsLine(t('rs.pg.listing'), 'info'));
  let info;
  try {
    info = await window.api.restorePgInfo({ dir: it.dir, password: pw ? pw.value : '' });
  } catch (err) {
    info = { ok: false, message: String(err && err.message ? err.message : err) };
  }
  box.textContent = '';
  if (!info || !info.ok) {
    box.appendChild(rsLine('⚠ ' + ((info && info.message) || ''), 'info'));
    return;
  }
  if (!info.sevenZip && it.encrypted) box.appendChild(rsLine('⚠ ' + t('rs.db.nosevenzip'), 'info'));
  if (info.skippedNames && info.skippedNames.length) box.appendChild(rsLine(t('rs.pg.skipped', info.skippedNames.join(', '))));
  if (!info.dbs.length) {
    box.appendChild(rsLine(t('rs.pg.empty'), 'info'));
    return;
  }
  if (!info.pgRunning && info.pgInstalled) box.appendChild(rsLine(t('rs.pg.unknown')));
  box.appendChild(rsLine(t('rs.db.pick'), 'info'));
  const rows = [];
  box.appendChild(rsSelectBar(rows));
  for (const d of info.dbs) {
    const cb = el('input', { type: 'checkbox', checked: true });
    const sel =
      d.exists !== false
        ? el(
            'select',
            { style: 'margin-left:8px;max-width:340px' },
            el('option', { value: 'rename', textContent: t('rs.db.mode.rename') }),
            el('option', { value: 'overwrite', textContent: t('rs.db.mode.over') })
          )
        : null;
    const note = d.exists === true ? t('rs.pg.exists') : d.exists === false ? t('rs.pg.new') : '';
    const label = el('label', { style: 'display:inline-flex;align-items:center;gap:6px' }, cb, el('b', { textContent: d.name }), el('span', { className: 'hint', style: 'margin:0' }, ...pathNodes(note)));
    box.appendChild(el('div', { style: 'margin:3px 0' }, label, sel));
    rows.push({ name: d.name, cb, sel });
  }
  const out = el('div', {});
  const go = el('button', { className: 'btn sm primary', textContent: t('rs.pg.go'), style: 'margin-top:8px' });
  go.addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      const picks = rows.filter((x) => x.cb.checked).map((x) => ({ name: x.name, mode: x.sel ? x.sel.value : 'rename' }));
      out.textContent = '';
      if (!picks.length) {
        out.appendChild(rsLine(t('rs.db.none'), 'info'));
        return;
      }
      if (!confirm(t('rs.pg.confirm', picks.length))) return;
      out.appendChild(rsLine(t('rs.db.running'), 'info'));
      let res;
      try {
        res = await window.api.restorePg({ dir: it.dir, password: pw ? pw.value : '', picks });
      } catch (err) {
        res = { ok: false, message: String(err && err.message ? err.message : err) };
      }
      out.textContent = '';
      if (res.message) out.appendChild(rsLine((res.ok ? '' : '⚠ ') + res.message, 'info'));
      for (const x of res.results || []) {
        if (!x.ok) out.appendChild(rsLine('✗ ' + t('rs.db.res.fail', x.name, x.message || ''), 'info'));
        else {
          const base = x.action === 'renamed' ? t('rs.db.res.renamed', x.name, x.final) : x.action === 'overwritten' ? t('rs.db.res.over', x.name) : t('rs.db.res.new', x.name);
          out.appendChild(rsLine('✓ ' + base + (x.tables != null ? ' · ' + t('rs.db.res.tables', x.tables) : ''), 'info'));
        }
        for (const n of x.notes || []) out.appendChild(rsLine('   · ' + n));
        rsFixButtons(x, out);
      }
      for (const w of res.warnings || []) out.appendChild(rsLine('⚠ ' + w));
    })
  );
  box.appendChild(go);
  box.appendChild(out);
}

// ---------- R2 ধাপ ২: MongoDB ডাটাবেস ফেরত আনা ----------
function rsMgButton(it, card) {
  const panel = el('div', { style: 'margin-top:8px' });
  const btn = el('button', { className: 'btn sm', textContent: t('rs.mg.btn'), style: 'margin-top:6px' });
  btn.addEventListener('click', (e) => work(e.currentTarget, async () => rsMgOpen(it, panel)));
  card.appendChild(btn);
  card.appendChild(panel);
}
function rsMgOpen(it, panel) {
  panel.textContent = '';
  if (it.complete === false) panel.appendChild(rsLine('⚠ ' + t('rs.db.partial'), 'info'));
  panel.appendChild(rsLine(t('rs.mg.warn')));
  let pw = null;
  if (it.encrypted) {
    pw = el('input', { type: 'password', placeholder: t('rs.db.pw'), style: 'margin:6px 0;width:300px;max-width:100%' });
    panel.appendChild(el('div', {}, pw));
  }
  const box = el('div', {});
  const lb = el('button', { className: 'btn sm', textContent: t('rs.mg.list'), style: 'margin-top:6px' });
  lb.addEventListener('click', (e) => work(e.currentTarget, () => rsMgList(it, pw, box)));
  panel.appendChild(lb);
  panel.appendChild(box);
}
async function rsMgList(it, pw, box) {
  box.textContent = '';
  box.appendChild(rsLine(t('rs.mg.listing'), 'info'));
  let info;
  try {
    info = await window.api.restoreMgInfo({ dir: it.dir });
  } catch (err) {
    info = { ok: false, message: String(err && err.message ? err.message : err) };
  }
  box.textContent = '';
  if (!info || !info.ok) {
    box.appendChild(rsLine('⚠ ' + ((info && info.message) || ''), 'info'));
    return;
  }
  if (!info.sevenZip && it.encrypted) box.appendChild(rsLine('⚠ ' + t('rs.db.nosevenzip'), 'info'));
  if (info.skippedNames && info.skippedNames.length) box.appendChild(rsLine(t('rs.pg.skipped', info.skippedNames.join(', '))));
  if (!info.dbs.length) {
    box.appendChild(rsLine(t('rs.mg.empty'), 'info'));
    return;
  }
  if (!info.mongoRunning && info.mongoInstalled) box.appendChild(rsLine(t('rs.mg.unknown')));
  box.appendChild(rsLine(t('rs.db.pick'), 'info'));
  const rows = [];
  box.appendChild(rsSelectBar(rows));
  for (const d of info.dbs) {
    const cb = el('input', { type: 'checkbox', checked: true });
    const sel =
      d.exists !== false
        ? el(
            'select',
            { style: 'margin-left:8px;max-width:340px' },
            el('option', { value: 'rename', textContent: t('rs.db.mode.rename') }),
            el('option', { value: 'overwrite', textContent: t('rs.db.mode.over') })
          )
        : null;
    const note = d.exists === true ? t('rs.mg.exists') : d.exists === false ? t('rs.mg.new') : '';
    const label = el('label', { style: 'display:inline-flex;align-items:center;gap:6px' }, cb, el('b', { textContent: d.name }), el('span', { className: 'hint', style: 'margin:0' }, ...pathNodes(note)));
    box.appendChild(el('div', { style: 'margin:3px 0' }, label, sel));
    rows.push({ name: d.name, cb, sel });
  }
  const out = el('div', {});
  const go = el('button', { className: 'btn sm primary', textContent: t('rs.mg.go'), style: 'margin-top:8px' });
  go.addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      const picks = rows.filter((x) => x.cb.checked).map((x) => ({ name: x.name, mode: x.sel ? x.sel.value : 'rename' }));
      out.textContent = '';
      if (!picks.length) {
        out.appendChild(rsLine(t('rs.db.none'), 'info'));
        return;
      }
      if (!confirm(t('rs.mg.confirm', picks.length))) return;
      out.appendChild(rsLine(t('rs.db.running'), 'info'));
      let res;
      try {
        res = await window.api.restoreMg({ dir: it.dir, password: pw ? pw.value : '', picks });
      } catch (err) {
        res = { ok: false, message: String(err && err.message ? err.message : err) };
      }
      out.textContent = '';
      if (res.message) out.appendChild(rsLine((res.ok ? '' : '⚠ ') + res.message, 'info'));
      for (const x of res.results || []) {
        if (!x.ok) out.appendChild(rsLine('✗ ' + t('rs.db.res.fail', x.name, x.message || ''), 'info'));
        else {
          const base = x.action === 'renamed' ? t('rs.db.res.renamed', x.name, x.final) : x.action === 'overwritten' ? t('rs.db.res.over', x.name) : t('rs.db.res.new', x.name);
          out.appendChild(rsLine('✓ ' + base + (x.docs != null ? ' · ' + t('rs.mg.res.docs', x.docs) : ''), 'info'));
        }
        for (const n of x.notes || []) out.appendChild(rsLine('   · ' + n));
      }
      for (const w of res.warnings || []) out.appendChild(rsLine('⚠ ' + w));
    })
  );
  box.appendChild(go);
  box.appendChild(out);
}

// ---------- Restore ধাপ ৪a: নিজের ফোল্ডার (extra) আর আলাদা copy (files) ----------
function rsOtherButton(it, card) {
  const panel = el('div', { style: 'margin-top:8px' });
  const btn = el('button', { className: 'btn sm', textContent: t('rs.ot.btn'), style: 'margin-top:6px' });
  btn.addEventListener('click', (e) => work(e.currentTarget, () => rsOtherOpen(it, panel)));
  card.appendChild(btn);
  card.appendChild(panel);
}
async function rsOtherOpen(it, panel) {
  panel.textContent = '';
  let info;
  try {
    info = await window.api.restoreOtherInfo(it.dir);
  } catch (err) {
    info = { ok: false, message: String(err && err.message ? err.message : err) };
  }
  if (!info || !info.ok) {
    panel.appendChild(rsLine('⚠ ' + ((info && info.message) || ''), 'info'));
    return;
  }
  if (!info.complete) panel.appendChild(rsLine('⚠ ' + t('rs.ot.partial'), 'info'));
  if (info.extras.some((x) => /\.7z$/i.test(x.archive)) && !info.sevenZip) panel.appendChild(rsLine('⚠ ' + t('rs.ot.nosevenzip'), 'info'));
  panel.appendChild(rsLine(t('rs.ot.warn')));
  let pw = null;
  if (info.encrypted && info.extras.length) {
    pw = el('input', { type: 'password', placeholder: t('rs.ot.pw'), style: 'margin:6px 0;width:300px;max-width:100%' });
    panel.appendChild(el('div', {}, pw));
  }
  const rows = [];
  if (info.extras.length || info.copies.length) panel.appendChild(rsSelectBar(rows));
  if (info.extras.length) {
    panel.appendChild(rsLine(t('rs.ot.pickExtra'), 'info'));
    for (const x of info.extras) {
      const cb = el('input', { type: 'checkbox', checked: !!x.archive, disabled: !x.archive });
      let note = x.archive ? t('rs.ot.extraTo', x.target) : t('rs.ot.noArchive');
      // নতুন backup-এ মূল পথ থাকে: মূল পথে ফেরানোর বিকল্প (ডিফল্ট আগের মতো restored ফোল্ডার)
      const sel =
        x.archive && x.source
          ? el('select', { style: 'margin-left:8px;max-width:360px' }, el('option', { value: 'restored', textContent: t('rs.ot.xmode.restored') }), el('option', { value: 'rename', textContent: t('rs.ot.xmode.rename') }), el('option', { value: 'overwrite', textContent: t('rs.ot.xmode.over') }))
          : null;
      if (x.archive && x.source) note += ' · ' + t(x.sourceExists ? 'rs.ot.srcExists' : 'rs.ot.srcNew', x.source);
      const label = el('label', { style: 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap' }, cb, el('b', { textContent: x.label }), el('span', { className: 'hint', style: 'margin:0' }, ...pathNodes(note)));
      panel.appendChild(el('div', { style: 'margin:3px 0' }, label, sel));
      rows.push({ kind: 'extra', n: x.n, cb, sel });
    }
  }
  if (info.copies.length) {
    panel.appendChild(rsLine(t('rs.ot.pickCopy'), 'info'));
    for (const c of info.copies) {
      const ok = c.exists && !!c.source;
      const cb = el('input', { type: 'checkbox', checked: ok, disabled: !ok });
      const sel =
        ok && c.sourceExists
          ? el('select', { style: 'margin-left:8px;max-width:360px' }, el('option', { value: 'rename', textContent: t('rs.ot.mode.rename') }), el('option', { value: 'overwrite', textContent: t('rs.ot.mode.over') }))
          : null;
      const note = !c.exists ? t('rs.ot.noCopy') : !c.source ? t('rs.ot.noSource') : c.sourceExists ? t('rs.ot.srcExists', c.source) : t('rs.ot.srcNew', c.source);
      const label = el('label', { style: 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap' }, cb, el('b', { textContent: c.label }), el('span', { className: 'hint', style: 'margin:0' }, ...pathNodes(note)));
      panel.appendChild(el('div', { style: 'margin:3px 0' }, label, sel));
      rows.push({ kind: 'copy', label: c.label, cb, sel });
    }
  }
  const out = el('div', {});
  const go = el('button', { className: 'btn sm primary', textContent: t('rs.ot.go'), style: 'margin-top:8px' });
  go.addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      const picks = rows.filter((x) => x.cb.checked).map((x) => (x.kind === 'extra' ? { kind: 'extra', n: x.n, mode: x.sel ? x.sel.value : 'restored' } : { kind: 'copy', label: x.label, mode: x.sel ? x.sel.value : 'rename' }));
      out.textContent = '';
      if (!picks.length) {
        out.appendChild(rsLine(t('rs.ot.none'), 'info'));
        return;
      }
      if (!confirm(t(picks.some((p) => p.mode === 'overwrite') ? 'rs.ot.confirmMerge' : 'rs.ot.confirm', picks.length))) return;
      out.appendChild(rsLine(t('rs.ot.running'), 'info'));
      let res;
      try {
        res = await window.api.restoreOther({ dir: it.dir, password: pw ? pw.value : '', picks });
      } catch (err) {
        res = { ok: false, message: String(err && err.message ? err.message : err) };
      }
      out.textContent = '';
      if (res.message) out.appendChild(rsLine((res.ok ? '' : '⚠ ') + res.message, 'info'));
      for (const x of res.results || []) {
        if (!x.ok) out.appendChild(rsLine('✗ ' + t('rs.ot.res.fail', x.name, x.message || ''), 'info'));
        else {
          const key = x.kind === 'extra' && !x.action ? 'rs.ot.res.extra' : x.action === 'merged' ? 'rs.ot.res.merged' : x.action === 'renamed' ? 'rs.ot.res.renamed' : 'rs.ot.res.new';
          out.appendChild(rsLine('✓ ' + t(key, x.name, x.target), 'info'));
        }
        for (const n of x.notes || []) out.appendChild(rsLine('   · ' + n));
      }
      for (const w of res.warnings || []) out.appendChild(rsLine('⚠ ' + w));
      if (res.hostsNote) out.appendChild(rsLine('⚠ ' + res.hostsNote));
      if (typeof refreshAll === 'function') {
        try {
          refreshAll();
        } catch {}
      }
      // 5c: ফোল্ডার www-এ গেলে Sites তালিকা ও ব্যাজ নতুন করে লোড (refreshAll এটা করে না)
      if (res.ok && typeof loadSites === 'function') {
        try {
          await loadSites();
        } catch {}
      }
    })
  );
  panel.appendChild(go);
  panel.appendChild(out);
}

// ---------- Restore ধাপ ৪b: সার্টিফিকেট + প্রতি-সাইট সেটিংস ----------
function rsSettingsButton(it, card) {
  const panel = el('div', { style: 'margin-top:8px' });
  const btn = el('button', { className: 'btn sm', textContent: t('rs.st.btn'), style: 'margin-top:6px' });
  btn.addEventListener('click', (e) => work(e.currentTarget, () => rsSettingsOpen(it, panel)));
  card.appendChild(btn);
  card.appendChild(panel);
}
async function rsSettingsOpen(it, panel) {
  panel.textContent = '';
  let info;
  try {
    info = await window.api.restoreSettingsInfo(it.dir);
  } catch (err) {
    info = { ok: false, message: String(err && err.message ? err.message : err) };
  }
  if (!info || !info.ok) {
    panel.appendChild(rsLine('⚠ ' + ((info && info.message) || ''), 'info'));
    return;
  }
  if (!info.complete) panel.appendChild(rsLine('⚠ ' + t('rs.st.partial'), 'info'));
  if (/\.7z$/i.test(info.archive) && !info.sevenZip) panel.appendChild(rsLine('⚠ ' + t('rs.st.nosevenzip'), 'info'));
  panel.appendChild(rsLine(t('rs.st.warn')));
  let pw = null;
  if (info.encrypted) {
    pw = el('input', { type: 'password', placeholder: t('rs.st.pw'), style: 'margin:6px 0;width:300px;max-width:100%' });
    panel.appendChild(el('div', {}, pw));
  }
  const cbCerts = el('input', { type: 'checkbox', checked: true });
  const cbSites = el('input', { type: 'checkbox', checked: true });
  panel.appendChild(el('div', { style: 'margin:3px 0' }, el('label', { style: 'display:inline-flex;align-items:center;gap:6px' }, cbCerts, el('span', { textContent: t('rs.st.certs') })), el('span', { className: 'hint', style: 'margin-left:8px', textContent: info.certsDir })));
  panel.appendChild(el('div', { style: 'margin:3px 0' }, el('label', { style: 'display:inline-flex;align-items:center;gap:6px' }, cbSites, el('span', { textContent: t('rs.st.sites') }))));
  const sel = el('select', { style: 'margin:3px 0;max-width:100%' }, el('option', { value: 'keep', textContent: t('rs.st.mode.keep') }), el('option', { value: 'replace', textContent: t('rs.st.mode.replace') }));
  panel.appendChild(el('div', {}, sel));
  const out = el('div', {});
  const go = el('button', { className: 'btn sm primary', textContent: t('rs.st.go'), style: 'margin-top:8px' });
  go.addEventListener('click', (e) =>
    work(e.currentTarget, async () => {
      out.textContent = '';
      if (!cbCerts.checked && !cbSites.checked) {
        out.appendChild(rsLine(t('rs.st.none'), 'info'));
        return;
      }
      if (!confirm(t('rs.st.confirm'))) return;
      out.appendChild(rsLine(t('rs.st.running'), 'info'));
      let res;
      try {
        res = await window.api.restoreSettings({ dir: it.dir, password: pw ? pw.value : '', certs: cbCerts.checked, sites: cbSites.checked, conflict: sel.value });
      } catch (err) {
        res = { ok: false, message: String(err && err.message ? err.message : err) };
      }
      out.textContent = '';
      if (res.message) out.appendChild(rsLine((res.ok ? '' : '⚠ ') + res.message, 'info'));
      if (res.certs) {
        out.appendChild(rsLine('✓ ' + t('rs.st.res.certs', res.certs.copied.length, res.certs.same.length, res.certs.kept.length, res.certs.dir), 'info'));
        if (res.certs.copied.length) out.appendChild(rsLine(t('rs.st.reload')));
      }
      if (res.sites) {
        const x = res.sites;
        out.appendChild(rsLine('✓ ' + t('rs.st.res.sites', x.added, x.replaced, x.kept, x.same, x.skipped), 'info'));
        if (x.skippedList && x.skippedList.length) out.appendChild(rsLine('   · ' + t('rs.st.res.skipped', x.skippedList.slice(0, 8).join('; ') + (x.skippedList.length > 8 ? ' ...' : ''))));
      }
      if (res.settingsBackup) out.appendChild(rsLine('   · ' + t('rs.st.res.copy', res.settingsBackup)));
      for (const w of res.warnings || []) out.appendChild(rsLine('⚠ ' + w));
      if (res.hostsNote) out.appendChild(rsLine('⚠ ' + res.hostsNote));
      if (typeof refreshAll === 'function') {
        try {
          refreshAll();
        } catch {}
      }
    })
  );
  panel.appendChild(go);
  panel.appendChild(out);
}

async function rsLoad(customDir) {
  $('rsBox').textContent = '';
  $('rsInfo').textContent = t('rs.loading');
  try {
    rsLast = await window.api.restoreList(customDir || '');
  } catch (err) {
    rsLast = { ok: false, message: String(err && err.message ? err.message : err) };
  }
  rsRender(rsLast);
}
$('rsBtnList').addEventListener('click', (e) => work(e.currentTarget, () => rsLoad('')));
$('rsBtnPick').addEventListener('click', (e) =>
  work(e.currentTarget, async () => {
    const p = await window.api.backupChooseFolder();
    if (p) await rsLoad(p);
  })
);
setInterval(() => {
  if (currentPage === 'backup') bkStatus();
}, 4000);

// ---------- অ্যাপ চালু থাকা / অটো-স্টার্ট ----------
async function appBehaviorLoad() {
  const b = await window.api.appGetBehavior();
  $('appKeep').checked = b.keepRunning;
  $('appLogin').checked = b.openAtLogin;
  $('appAuto').checked = b.startAllOnLaunch;
}
['appKeep', 'appLogin', 'appAuto'].forEach((id) =>
  $(id).addEventListener('change', async () => {
    await window.api.appSetBehavior({ keepRunning: $('appKeep').checked, openAtLogin: $('appLogin').checked, startAllOnLaunch: $('appAuto').checked });
    setStatus(t('settings.app.saved'));
  })
);
// অ্যাপ খুললে (সেটিং চালু থাকলে) main থেকে ডাক আসে: নিজের বেছে নেওয়া ওয়েব সার্ভার দিয়ে Start All
window.api.onAutoStartAll(async () => {
  try {
    setStatus(await window.api.startAll(selectedServer()));
  } catch (err) {
    setStatus(String(err && err.message ? err.message : err));
  }
});
appBehaviorLoad();

applyStatic();
window.api.setLang(LANG); // মনে রাখা ভাষা main.js-কেও জানানো (বার্তা ও ডায়ালগের জন্য)
window.api.getWww().then((p) => ($('wwwPath').textContent = p));
window.api.getRoot().then((p) => ($('rootPath').textContent = p));
window.api.getPort().then((p) => (portInput.value = p));
loadSites();
loadWwwExtra();
loadMysqlPw();
loadMariadbPw();
loadPgPw();
refreshAll();
setInterval(refreshAll, 4000); // চলা/বন্ধ অবস্থা নিজে থেকে হালনাগাদ
// www-তে কেউ হাতে ফোল্ডার মুছলে/বানালে সাইডবারের সংখ্যা নিজে থেকে বদলায়; Sites পেজ খোলা থাকলে তালিকাও নতুন করে আঁকে (শুধু তালিকা বদলালে)
async function pollSites() {
  if (document.hidden) return;
  try {
    const sites = await window.api.listSites();
    const key = siteKeyOf(sites);
    $('siteCount').textContent = sites.filter((s) => !s.system).length;
    const changed = lastSiteKey !== null && key !== lastSiteKey;
    lastSiteKey = key;
    if (changed && currentPage === 'sites') loadSites();
  } catch {}
}
setInterval(pollSites, 5000);
