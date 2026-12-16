{
const D = window.DCA, doms = D.domains;
const view = document.getElementById('view');
const KEY = 'dca-guide-v1';
let S = {ans:{}, labs:{}, obj:{}, mock:[]};
try {
  const s = JSON.parse(localStorage.getItem(KEY) || '{}');
  S = {ans:s.ans||{}, labs:s.labs||{}, obj:s.obj||{}, mock:s.mock||[]};
} catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

const L = i => String.fromCharCode(65 + i);
const isMulti = q => Array.isArray(q.a);
const right = (q, a) => isMulti(q)
  ? Array.isArray(a) && a.length === q.a.length && q.a.every(x => a.includes(x))
  : a === q.a;
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const getQ = id => { const [did, qi] = id.split('-'); const d = doms.find(x => x.id === did); return {d, q: d.qs[+qi]}; };
const total = doms.reduce((n, d) => n + d.qs.length, 0);
const routes = ['start', ...doms.map(d => d.id), 'mock', 'cheatsheet'];

function stats(d) {
  let ok = 0, done = 0;
  d.qs.forEach((q, i) => { const a = S.ans[d.id + '-' + i]; if (a !== undefined) { done++; if (right(q, a)) ok++; } });
  return {
    ok, done, n: d.qs.length,
    labs: d.labs.filter((_, i) => S.labs[d.id + '-' + i]).length, nl: d.labs.length,
    objs: d.obj.filter((_, i) => S.obj[d.id + '-' + i]).length, no: d.obj.length
  };
}

/* ---------- start view ---------- */
function startView() {
  const bars = doms.map(d => {
    const s = stats(d);
    return `<a class="bar" href="#${d.id}">
      <div class="top"><span class="nm">${d.n}. ${d.name}</span><span class="wt">${d.w}%</span></div>
      <div class="trk"><i style="width:${d.w * 4}%;opacity:.45"></i><i style="width:${s.n ? (s.ok / s.n * d.w * 4).toFixed(1) : 0}%"></i></div>
      <div class="st">${s.n} questions · ${s.ok} correct · ${s.labs} of ${s.nl} labs done</div></a>`;
  }).join('');
  return `<section class="hero band"><div class="wrap">
    <div>
      <h1>Docker Certified Associate study guide</h1>
      <p>From your very first container to highly available clusters: notes, real-world scenarios, hands-on labs and ${total} practice questions across all six exam domains.</p>
      <div class="facts"><div><b>55</b>questions</div><div><b>90</b>minutes</div><div><b>42</b>DOMC items</div><div><b>6</b>domains</div></div>
      <div class="small" style="color:var(--lime)">Commonly reported format; details in "The exam at a glance" below.</div>
      <div class="btns"><button class="btn p" data-jump="zero">New to Docker? Start here</button><a class="btn s" href="#mock">Take the mock exam</a></div>
    </div>
    <div>
      <div class="bars">${bars}</div>
      <div class="legend">Bar length is the domain's share of the exam. The solid part grows as you answer its practice questions correctly.</div>
    </div>
  </div></section>
  <section class="band body"><div class="wrap">${D.start}</div></section>`;
}

/* ---------- domain view ---------- */
let filter = 'all';
const pend = {};
/* stable per-question option order, so the right answer is not always A or B */
const orders = {};
function orderFor(id, n) {
  if (orders[id]) return orders[id];
  let h = 2166136261; for (const c of id + 'v1') { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return (orders[id] = a);
}
function qcard(q, i, id, a) {
  const m = isMulti(q), done = a !== undefined, sel = pend[id] || [];
  const ord = orderFor(id, q.o.length);
  const opts = ord.map((j, pos) => {
    const o = q.o[j];
    let c = '';
    if (done) {
      const isC = m ? q.a.includes(j) : q.a === j, ch = m ? a.includes(j) : a === j;
      c = isC ? ' c' : (ch ? ' w' : '');
    } else if (sel.includes(j)) c = ' sel';
    const pressed = m && !done ? ` aria-pressed="${sel.includes(j)}"` : '';
    return `<button class="opt${c}" data-q="${id}" data-j="${j}"${done ? ' disabled' : ''}${pressed}><span class="k">${L(pos)}</span><span>${o}</span></button>`;
  }).join('');
  let res = '';
  if (done) {
    const ok = right(q, a), ans = (m ? q.a : [q.a]).map(j => ord.indexOf(j)).sort((x, y) => x - y).map(L).join(' and ');
    res = `<div class="res ${ok ? 'ok' : 'no'}"><b>${ok ? 'Correct' : 'Not quite. The answer is ' + ans + '.'}</b>${q.e}</div>`;
  }
  const check = m && !done ? `<button class="act" data-check="${id}" style="margin-top:10px"${sel.length === q.a.length ? '' : ' disabled'}>Check answer</button>` : '';
  return `<div class="q" id="q-${id}"><div class="qt"><span class="n">Q${i + 1}.</span>${q.q}</div>${m ? `<div class="hint">Choose ${q.a.length}.</div>` : ''}<div class="opts">${opts}</div>${check}${res}</div>`;
}
function qlist(d) {
  const items = d.qs.map((q, i) => ({q, i, id: d.id + '-' + i, a: S.ans[d.id + '-' + i]}))
    .filter(x => filter === 'all' || (filter === 'todo' && x.a === undefined) || (filter === 'wrong' && x.a !== undefined && !right(x.q, x.a)));
  if (!items.length) return `<p class="empty">${filter === 'wrong' ? 'No wrong answers in this domain right now.' : 'You have answered every question in this domain.'}</p>`;
  return items.map(x => qcard(x.q, x.i, x.id, x.a)).join('');
}
function kpis(d) {
  const s = stats(d);
  return `<div><b>${s.ok}/${s.n}</b>questions correct</div><div><b>${s.labs}/${s.nl}</b>labs done</div><div><b>${s.objs}/${s.no}</b>objectives you can do</div>`;
}
function domainView(d) {
  const sec = [['obj', 'Objectives'], ['learn', 'Learn'], ['scen', 'Scenarios'], ['labs', 'Labs'], ['traps', 'Exam traps'], ['qs', 'Questions'], ['ch', 'Challenges']];
  const next = doms[doms.indexOf(d) + 1];
  return `<section class="dh band"><div class="wrap">
    <div class="eyebrow">Domain ${d.n} · ${d.w}% of the exam</div>
    <h1>${d.name}</h1><p>${d.why}</p>
    <div class="kpis" id="kpis">${kpis(d)}</div>
    <div class="sub">${sec.map(([k, t]) => `<button data-jump="${d.id}-${k}">${t}</button>`).join('')}</div>
  </div></section>
  <section class="band body"><div class="wrap">
    <h2 id="${d.id}-obj" style="margin-top:0">What the exam expects</h2>
    <p class="note">The official objectives for this domain. Tick one when you can explain it and do it without notes.</p>
    <ul class="obj">${d.obj.map((o, i) => `<li><label><input type="checkbox" data-obj="${d.id}-${i}"${S.obj[d.id + '-' + i] ? ' checked' : ''}><span>${o}</span></label></li>`).join('')}</ul>
    <h2 id="${d.id}-learn">Learn it, from basics to advanced</h2>
    <div class="learn">${d.learn.map(x => `<h3><span class="lvl ${x.l}">${x.l}</span>${x.t}</h3>${x.h}`).join('')}</div>
    <h2 id="${d.id}-scen">Real-world scenarios</h2>
    <div class="grid2">${d.scen.map(x => `<div class="card"><h4>${x.t}</h4><div class="lbl">Situation</div><p>${x.s}</p><div class="lbl">What you do</div><p>${x.d}</p></div>`).join('')}</div>
    <h2 id="${d.id}-labs">Hands-on labs</h2>
    <p class="note">Type every command yourself. Tick a lab when you can redo it without looking.</p>
    ${d.labs.map((x, i) => { const id = d.id + '-' + i, done = !!S.labs[id]; return `<div class="lab${done ? ' done' : ''}"><div class="lh"><h4>Lab ${i + 1}: ${x.t}</h4><label class="chk"><input type="checkbox" data-lab="${id}"${done ? ' checked' : ''}> Done</label></div><div class="goal">${x.g}</div>${x.s}</div>`; }).join('')}
    <div class="traps" id="${d.id}-traps" style="margin-top:40px"><h2>Exam traps</h2><ul>${d.traps.map(t => `<li>${t}</li>`).join('')}</ul></div>
    <h2 id="${d.id}-qs">Practice questions</h2>
    <div class="qbar"><div class="seg" role="group" aria-label="Show questions">
      <button data-filter="all" aria-pressed="${filter === 'all'}">All</button>
      <button data-filter="todo" aria-pressed="${filter === 'todo'}">Unanswered</button>
      <button data-filter="wrong" aria-pressed="${filter === 'wrong'}">Wrong</button></div>
      <button class="ghost" data-reset="${d.id}">Reset answers</button></div>
    <div id="qlist">${qlist(d)}</div>
    <h2 id="${d.id}-ch">Practical challenges</h2>
    <p>Do each task in your lab first, then open the solution to compare.</p>
    ${d.ch.map((c, i) => `<details class="ch"><summary><span class="task">Challenge ${i + 1}: ${c.t}</span></summary>${c.s}</details>`).join('')}
    <div class="btns" style="margin-top:32px">${next ? `<a class="act btn" style="border:0" href="#${next.id}">Next: Domain ${next.n}, ${next.name}</a>` : `<a class="act btn" style="border:0" href="#mock">Next: the mock exam</a>`}</div>
  </div></section>`;
}

/* ---------- mock exam ---------- */
let M = null;
const mset = {mode: 'domc', len: 55, timed: true};
function buildItems(len) {
  const raw = doms.map(d => len * d.w / 100), q = raw.map(Math.floor);
  let rem = len - q.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).slice(0, rem).forEach(([, i]) => q[i]++);
  const items = [];
  doms.forEach((d, di) => shuffle(d.qs.map((_, i) => i)).slice(0, Math.min(q[di], d.qs.length))
    .forEach(qi => items.push({d: di, q: qi, order: shuffle(d.qs[qi].o.map((_, j) => j)), a: undefined, k: 0, res: null, said: []})));
  return shuffle(items);
}
const fmt = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const itemOk = it => { const q = doms[it.d].qs[it.q]; return M.mode === 'domc' ? it.res === true : (it.a !== undefined && right(q, it.a)); };

function mockSetup() {
  const hist = S.mock.slice(-5).reverse();
  return `<section class="dh band"><div class="wrap"><div class="eyebrow">Full simulation</div><h1>Mock exam</h1>
    <p>Questions drawn from every domain in proportion to the exam weights, with a timer and no feedback until the end. Each attempt draws a fresh mix and shuffles the options.</p></div></section>
  <section class="band body mock"><div class="wrap"><div class="panel">
    <h3 style="margin-top:0">Question style</h3>
    <div class="seg" role="group" aria-label="Question style">
      <button data-mmode="domc" aria-pressed="${mset.mode === 'domc'}">DOMC simulation</button>
      <button data-mmode="mcq" aria-pressed="${mset.mode === 'mcq'}">Classic multiple choice</button></div>
    <p class="note">DOMC shows one option at a time and you answer Yes or No. A wrong call ends the question, as in the real exam, and you cannot go back. Classic mode shows all options and lets you move back and forth.</p>
    <h3>Length</h3>
    <div class="seg" role="group" aria-label="Length">
      <button data-mlen="55" aria-pressed="${mset.len === 55}">Full: 55 questions, 90 min</button>
      <button data-mlen="20" aria-pressed="${mset.len === 20}">Quick: 20 questions, 33 min</button></div>
    <label class="chk" style="margin-top:12px"><input type="checkbox" id="mtimer"${mset.timed ? ' checked' : ''}> Use the timer</label>
    <div class="btns"><button class="act" data-mstart>Start the exam</button></div>
    ${hist.length ? `<h3>Your recent attempts</h3><div class="dbars">${hist.map(h => `<div class="r"><span>${h.date} · ${h.mode === 'domc' ? 'DOMC' : 'Classic'} · ${h.n} questions</span><div class="t"><i class="${h.pct < 75 ? 'lo' : ''}" style="width:${h.pct}%"></i></div><b>${h.pct}%</b></div>`).join('')}</div>` : ''}
  </div></div></section>`;
}
function mockQuestion() {
  const it = M.items[M.i], d = doms[it.d], q = d.qs[it.q], m = isMulti(q), n = M.items.length;
  let body = '';
  if (M.mode === 'mcq') {
    const opts = it.order.map((j, pos) => {
      const chosen = m ? (it.a || []).includes(j) : it.a === j;
      return `<button class="opt${chosen ? ' sel' : ''}" data-mo="${j}" aria-pressed="${chosen}"><span class="k">${L(pos)}</span><span>${q.o[j]}</span></button>`;
    }).join('');
    body = `${m ? `<div class="hint">Choose ${q.a.length}.</div>` : ''}<div class="opts">${opts}</div>
      <div class="navq"><button class="ghost" data-mprev${M.i === 0 ? ' disabled' : ''}>Previous</button>
      <span><button class="ghost" data-mfinish>Finish now</button> ${M.i < n - 1 ? '<button class="act" data-mnext>Next</button>' : '<button class="act" data-mfinish>Finish and score</button>'}</span></div>`;
  } else {
    if (it.res === null) {
      const j = it.order[it.k];
      body = `${m ? '<div class="hint">More than one option is correct. You must judge every option.</div>' : ''}
        <div class="note">Option ${it.k + 1}</div><div class="domc">${q.o[j]}</div>
        <div>Is this option correct?</div>
        <div class="yn"><button class="yes" data-myes>Yes</button><button class="no" data-mno>No</button></div>
        <div class="navq"><span></span><button class="ghost" data-mfinish>Finish now</button></div>`;
    } else {
      body = `<p class="note">Answer recorded. You will see how you did at the end.</p>
        <div class="navq"><button class="ghost" data-mfinish>Finish now</button>${M.i < n - 1 ? '<button class="act" data-mnext>Next question</button>' : '<button class="act" data-mfinish>Finish and score</button>'}</div>`;
    }
  }
  const left = M.limit ? M.limit - (Date.now() - M.start) : 0;
  return `<section class="band body mock"><div class="wrap"><div class="panel">
    <div class="meta"><span>Question ${M.i + 1} of ${n} · ${d.name}</span>${M.limit ? `<span class="timer${left < 300000 ? ' low' : ''}" id="timer">${fmt(left)}</span>` : ''}</div>
    <div class="prog"><i style="width:${(M.i / n * 100).toFixed(1)}%"></i></div>
    <div class="qt" style="font-weight:600;font-size:18px;margin-bottom:14px">${q.q}</div>
    ${body}
  </div></div></section>`;
}
let showAll = false;
function mockResults() {
  const n = M.items.length, ok = M.items.filter(itemOk).length, pct = Math.round(ok / n * 100);
  const per = doms.map((d, di) => { const its = M.items.filter(x => x.d === di); const c = its.filter(itemOk).length; return {d, c, t: its.length, p: its.length ? Math.round(c / its.length * 100) : 0}; });
  const used = fmt((M.end || Date.now()) - M.start);
  const review = M.items.map((it, idx) => ({it, idx})).filter(x => showAll || !itemOk(x.it)).map(({it, idx}) => {
    const d = doms[it.d], q = d.qs[it.q], good = itemOk(it);
    const correct = (isMulti(q) ? q.a : [q.a]).map(j => q.o[j]).join(' + ');
    let yours = '';
    if (M.mode === 'mcq') yours = it.a === undefined ? 'No answer' : (isMulti(q) ? it.a : [it.a]).map(j => q.o[j]).join(' + ');
    else yours = it.said.length ? it.said.map(([j, y]) => `${y ? 'Yes' : 'No'} to "${q.o[j]}"`).join('; ') : 'Not answered';
    return `<div class="q"><div class="note">Question ${idx + 1} · ${d.name}</div><div class="qt">${q.q}</div>
      <div class="res ${good ? 'ok' : 'no'}"><b>${good ? 'Correct' : 'Incorrect'}</b>
      <div><b style="display:inline">You:</b> ${yours}</div><div><b style="display:inline">Answer:</b> ${correct}</div><div style="margin-top:6px">${q.e}</div></div></div>`;
  }).join('');
  return `<section class="dh band"><div class="wrap"><div class="eyebrow">Mock exam result</div>
    <h1>${pct >= 80 ? 'Exam-ready on this attempt' : pct >= 65 ? 'Close: work on your weakest domains' : 'Keep studying: review the domains below'}</h1>
    <div class="kpis"><div><b>${pct}%</b>score</div><div><b>${ok}/${n}</b>correct</div><div><b>${used}</b>time used</div></div></div></section>
  <section class="band body mock"><div class="wrap">
    <h2 style="margin-top:0">By domain</h2>
    <div class="dbars">${per.map(x => `<div class="r"><a href="#${x.d.id}">${x.d.n}. ${x.d.name} (${x.c}/${x.t})</a><div class="t"><i class="${x.p < 70 ? 'lo' : ''}" style="width:${x.p}%"></i></div><b>${x.p}%</b></div>`).join('')}</div>
    <p class="note">The passing score is not officially published. Aim for 80% or more, twice in a row, before booking. Red bars are below 70%: revisit those domains first.</p>
    <div class="btns"><button class="act" data-mnew>Take another mock exam</button></div>
    <h2>Review</h2>
    <div class="qbar"><div class="seg" role="group" aria-label="Review filter">
      <button data-rv="wrong" aria-pressed="${!showAll}">Mistakes only</button><button data-rv="all" aria-pressed="${showAll}">All questions</button></div></div>
    ${review || '<p class="empty">No mistakes. Excellent.</p>'}
  </div></section>`;
}
function mockView() { return !M ? mockSetup() : M.done ? mockResults() : mockQuestion(); }
function finishMock() {
  if (!M || M.done) return;
  M.done = true; M.end = Date.now();
  const ok = M.items.filter(itemOk).length, n = M.items.length;
  const t = new Date();
  S.mock.push({date: t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'), mode: M.mode, n, pct: Math.round(ok / n * 100)});
  S.mock = S.mock.slice(-20); save();
  showAll = false; render('mock'); window.scrollTo(0, 0);
}
setInterval(() => {
  if (!M || M.done || !M.limit) return;
  const left = M.limit - (Date.now() - M.start);
  if (left <= 0) { finishMock(); return; }
  const el = document.getElementById('timer');
  if (el) { el.textContent = fmt(left); el.classList.toggle('low', left < 300000); }
}, 1000);

/* ---------- cheat sheet ---------- */
function cheatView() {
  return `<section class="dh band"><div class="wrap"><div class="eyebrow">Quick reference</div><h1>Cheat sheet</h1>
    <p>The commands, flags and ports that come up again and again. Read it the night before the exam.</p></div></section>
    <section class="band body"><div class="wrap">${D.cheat}</div></section>`;
}

/* ---------- rendering and routing ---------- */
let current = 'start';
function addCopy() {
  view.querySelectorAll('pre').forEach(p => {
    const prev = p.previousElementSibling;
    if (prev && prev.classList.contains('copy')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy';
    p.before(b);
  });
}
function render(r) {
  current = r;
  const d = doms.find(x => x.id === r);
  view.innerHTML = r === 'start' ? startView() : d ? domainView(d) : r === 'mock' ? mockView() : cheatView();
  addCopy();
}
function route() {
  const h = location.hash.slice(1);
  const r = routes.includes(h) ? h : 'start';
  if (r !== current) filter = 'all';
  render(r);
  document.querySelectorAll('#nav a').forEach(a => {
    if (a.getAttribute('href') === '#' + r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

function refreshQ(id) {
  const {d} = getQ(id), i = +id.split('-')[1];
  const el = document.getElementById('q-' + id);
  if (el) el.outerHTML = qcard(d.qs[i], i, id, S.ans[id]);
  const k = document.getElementById('kpis'); if (k) k.innerHTML = kpis(d);
}

let resetArmed = null;
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const ds = b.dataset;

  if (ds.jump !== undefined) { const t = document.getElementById(ds.jump); if (t) t.scrollIntoView({block: 'start'}); return; }

  if (b.classList.contains('copy')) {
    const p = b.nextElementSibling, txt = p ? p.textContent : '';
    const done = msg => { b.textContent = msg; setTimeout(() => { b.textContent = 'Copy'; }, 1600); };
    try {
      navigator.clipboard.writeText(txt).then(() => done('Copied'), () => { selectPre(p); done('Press Ctrl+C'); });
    } catch (err) { selectPre(p); done('Press Ctrl+C'); }
    return;
  }

  /* practice questions */
  if (ds.q !== undefined && ds.j !== undefined) {
    const id = ds.q, j = +ds.j, {q} = getQ(id);
    if (S.ans[id] !== undefined) return;
    if (isMulti(q)) {
      const sel = pend[id] || (pend[id] = []);
      const at = sel.indexOf(j); if (at >= 0) sel.splice(at, 1); else sel.push(j);
      refreshQ(id);
      const nb = document.querySelector(`#q-${id} .opt[data-j="${j}"]`); if (nb) nb.focus();
    } else {
      S.ans[id] = j; save(); refreshQ(id);
    }
    return;
  }
  if (ds.check !== undefined) {
    const id = ds.check; S.ans[id] = (pend[id] || []).slice().sort((a, b) => a - b); delete pend[id]; save(); refreshQ(id);
    return;
  }
  if (ds.filter) {
    filter = ds.filter;
    b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    const d = doms.find(x => x.id === current); document.getElementById('qlist').innerHTML = qlist(d);
    return;
  }
  if (ds.reset) {
    if (resetArmed !== ds.reset) { resetArmed = ds.reset; b.textContent = 'Click again to reset'; setTimeout(() => { if (resetArmed) { resetArmed = null; b.textContent = 'Reset answers'; } }, 4000); return; }
    resetArmed = null;
    Object.keys(S.ans).forEach(k => { if (k.startsWith(ds.reset + '-')) delete S.ans[k]; });
    save(); b.textContent = 'Reset answers';
    const d = doms.find(x => x.id === ds.reset);
    document.getElementById('qlist').innerHTML = qlist(d); document.getElementById('kpis').innerHTML = kpis(d);
    return;
  }

  /* mock exam */
  if (ds.mmode) { mset.mode = ds.mmode; render('mock'); return; }
  if (ds.mlen) { mset.len = +ds.mlen; render('mock'); return; }
  if (ds.mstart !== undefined) {
    const tm = document.getElementById('mtimer'); mset.timed = tm ? tm.checked : true;
    M = {mode: mset.mode, items: buildItems(mset.len), i: 0, start: Date.now(), limit: mset.timed ? Math.round(90 * mset.len / 55) * 60000 : 0, done: false};
    render('mock'); window.scrollTo(0, 0); return;
  }
  if (!M) return;
  if (ds.mo !== undefined) {
    const it = M.items[M.i], q = doms[it.d].qs[it.q], j = +ds.mo;
    if (isMulti(q)) { const a = it.a || []; const at = a.indexOf(j); if (at >= 0) a.splice(at, 1); else a.push(j); it.a = a.length ? a.slice().sort((x, y) => x - y) : undefined; }
    else it.a = j;
    render('mock');
    const nb = document.querySelector(`.opt[data-mo="${j}"]`); if (nb) nb.focus();
    return;
  }
  if (ds.myes !== undefined || ds.mno !== undefined) {
    const it = M.items[M.i], q = doms[it.d].qs[it.q], j = it.order[it.k], yes = ds.myes !== undefined;
    const correct = isMulti(q) ? q.a.includes(j) : q.a === j;
    it.said.push([j, yes]);
    if (yes !== correct) it.res = false;
    else if (!isMulti(q) && yes) it.res = true;
    else { it.k++; if (it.k >= it.order.length) it.res = true; }
    render('mock');
    const f = document.querySelector('.mock [data-mnext], .mock [data-myes]'); if (f) f.focus();
    return;
  }
  if (ds.mnext !== undefined) { if (M.i < M.items.length - 1) M.i++; render('mock'); window.scrollTo(0, 0); return; }
  if (ds.mprev !== undefined) { if (M.i > 0) M.i--; render('mock'); window.scrollTo(0, 0); return; }
  if (ds.mfinish !== undefined) { finishMock(); return; }
  if (ds.mnew !== undefined) { M = null; render('mock'); window.scrollTo(0, 0); return; }
  if (ds.rv) { showAll = ds.rv === 'all'; render('mock'); return; }
});

function selectPre(p) {
  if (!p) return;
  try { const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {}
}

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.obj) { if (t.checked) S.obj[t.dataset.obj] = 1; else delete S.obj[t.dataset.obj]; save(); }
  else if (t.dataset.lab) { if (t.checked) S.labs[t.dataset.lab] = 1; else delete S.labs[t.dataset.lab]; save(); const c = t.closest('.lab'); if (c) c.classList.toggle('done', t.checked); }
  else return;
  const d = doms.find(x => x.id === current), k = document.getElementById('kpis');
  if (d && k) k.innerHTML = kpis(d);
});

window.claude?.hot?.snapshot?.(() => ({M, mset}));
const start = data => {
  if (data && data.M) M = data.M;
  if (data && data.mset) Object.assign(mset, data.mset);
  route();
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
