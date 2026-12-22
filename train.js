// Train tab: courses > chapters > studies. A study alternates short lessons and drills, ends with a quiz, then returns for review.
import { COURSES as CORE } from './lessons.js?v=2';
import { VIENNA, LIBRARY } from './openings.js?v=1';
const GAPS = [1, 3, 7, 16, 35]; // days until a line comes back after each clean review in a row
const GOAL = 40;                // XP per day
const COURSES = [CORE[0], VIENNA, ...CORE.slice(1), ...LIBRARY];
const GROUPS = [['e4', 'White: 1.e4 openings'], ['other', 'White: other first moves'], ['be4', 'Black against 1.e4'], ['bd4', 'Black against 1.d4']];
const PICKS = ['c-italian', 'vienna-w', 'caro-b', 'c-d4']; // good first courses
const TAGS = { Solid: 'Sound at every level', Sharp: 'Sound, but you must know the moves', Risky: 'Fun, but good replies leave you worse' };
const ICON = {
  check: '<path d="M5 13l4.5 4.5L19 7.5"/>',
  cup: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.2 4.5 3.6 4.700M16 6h3.500c0 3-1.2 4.5-3.6 4.700M12 14v4M8.5 20h7"/>',
  learn: '<path d="M9 18h6M10 21h4M8 14.500a6 6 0 1 1 8 0c-.7.7-1 1.5-1 2.500H9c0-1-.3-1.8-1-2.500z"/>',
  drill: '<path d="M4 12a8 8 0 0 1 13.7-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.7 5.600L4 15.500M4 20v-4.500h4.5"/>',
  quiz: '<path d="M9 9a3 3 0 1 1 4.5 2.600c-1 .6-1.5 1.2-1.5 2.400M12 18h.01"/>',
  watch: '<path d="M8 5l11 7-11 7z"/>',
  lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>'
};
const NAMES = { learn: 'Learn', drill: 'Drill', quiz: 'Quiz' };

export function initTrain({ Chess, store, $, esc, boardSVG, squareAt, phrase, purposes, joinList, cap1, btn, mistakes, openDrill, assess }) {
  const root = $('#v-train');
  const keyOf = fen => fen.split(' ').slice(0, 4).join(' ');
  const svg = k => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

  /* ---------- read the lessons ---------- */
  const LINES = [], BYID = {}, CID = Object.fromEntries(COURSES.map(C => [C.id, C]));
  for (const C of COURSES) {
    const before = [];
    C.lines = C.chapters.flatMap((ch, ci) => { ch.id = `${C.id}-${ci}`; ch.C = C; ch.lines.forEach(L => { L.ch = ch; L.C = C; L.me = C.me; }); return ch.lines; });
    for (const L of C.lines) {
      L.toks = L.pgn ? [...L.pgn.matchAll(/([^\s{}]+)(?:\s*\{([^}]*)\})?/g)].map(x => ({ san: x[1], note: x[2] }))
        : (L.base ? BYID[L.base[0]].toks.slice(0, L.base[1]) : []).concat(L.text.trim().split('\n').map(r => { const i = r.indexOf(': '); return { san: r.slice(0, i), note: r.slice(i + 2) }; }));
      L.from = 0; // where the line leaves everything taught earlier in this course; shared moves share their notes
      for (const P of before) {
        let n = 0; while (n < P.toks.length && n < L.toks.length && P.toks[n].san === L.toks[n].san) { L.toks[n].note = L.toks[n].note || P.toks[n].note; n++; }
        L.from = Math.max(L.from, Math.min(n, L.toks.length - 2));
      }
      before.push(L); LINES.push(L); BYID[L.id] = L;
      // split the new moves into parts of about three moves of yours; each part is a lesson and a drill
      const own = L.toks.map((_, k) => k).filter(k => k >= L.from && (k % 2 === 0) === (L.me === 'w')), parts = Math.max(1, Math.min(3, Math.round(own.length / 3)));
      L.nodes = []; let a = L.from;
      for (let i = 1; i <= parts; i++) { const b = i === parts ? L.toks.length : own[Math.round(i * own.length / parts)]; L.nodes.push({ t: 'learn', a, b, n: i }, { t: 'drill', a, b, n: i }); a = b; }
      L.nodes.push({ t: 'quiz', n: 1 });
    }
  }
  // Positions are worked out only when a course is opened, so the page stays quick to load.
  function ready(C) {
    if (C.book) return C;
    C.book = new Map(); C.replies = new Map(); C.known = new Set();
    for (const L of C.lines) {
      const c = new Chess(); L.ms = L.toks.map(t => { const m = c.move(t.san); m.note = t.note; return m; });
      for (const m of L.ms) {
        const k = keyOf(m.before); C.known.add(keyOf(m.after));
        if (m.color === C.me) { if (!C.book.has(k)) C.book.set(k, { m, L }); }
        else { const a = C.replies.get(k) || []; if (!a.some(x => x.san === m.san)) a.push({ san: m.san, L }); C.replies.set(k, a); }
      }
    }
    return C;
  }
  // Opponent moves without a written note get a plain description; captures get none, since "wins a pawn" would mislead in a gambit.
  const noteOf = (m, me) => m.note || (m.captured ? '' : `This ${joinList(purposes(m, me).txt)}.`);

  /* ---------- saved progress ---------- */
  const today = () => new Date().setHours(0, 0, 0, 0);
  const dayOf = n => { const d = new Date(today()); d.setDate(d.getDate() + n); return d.getTime(); };
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const recs = () => store.get('train', {});
  const all = () => { const n = store.get('nodes', {}), r = recs(); for (const id in r) if (BYID[id] && n[id] == null) n[id] = BYID[id].nodes.length - 1; return n; }; // lines learned in the first version only need the quiz
  const cnt = (L, n = all()) => Math.min(n[L.id] || 0, L.nodes.length);
  const done = (L, n) => cnt(L, n) >= L.nodes.length;
  const isOpen = (L, n) => { const i = L.C.lines.indexOf(L); return i === 0 || cnt(L, n) > 0 || done(L.C.lines[i - 1], n) || !!store.get('jump', {})[L.id]; };
  const pct = (C, n) => C.lines.reduce((s, L) => s + cnt(L, n), 0) / C.lines.reduce((s, L) => s + L.nodes.length, 0) * 100;
  function schedule(id, clean) {
    const a = recs(), r = a[id] || { lvl: 0, runs: 0 };
    if (clean && r.lvl && r.due > today()) return; // extra practice before it is due doesn't stretch the gap
    r.runs++; r.lvl = clean ? Math.min(GAPS.length, r.lvl + 1) : 0;
    r.due = clean ? dayOf(GAPS[r.lvl - 1]) : today();
    a[id] = r; store.set('train', a);
  }
  const dueLines = () => { const a = recs(); return LINES.filter(L => a[L.id] && a[L.id].due <= today()); };
  const active = () => CID[store.get('course', '')] || (recs().italian ? CORE[0] : VIENNA);

  /* ---------- XP, levels and daily quests ---------- */
  const QUESTS = [
    { id: 'xp', name: `Earn ${GOAL} XP`, need: GOAL }, { id: 'drills', name: 'Finish 2 drills', need: 2 },
    { id: 'learn', name: 'Finish 2 lessons', need: 2 }, { id: 'perfect', name: 'Finish a drill or quiz with no mistakes', need: 1 }
  ];
  const dayLog = () => { const d = store.get('day', {}); return d.k === dayKey(today()) ? d : { k: dayKey(today()), got: {} }; };
  function award(xp, what = {}) {
    const x = store.get('xp', { total: 0, days: {} }), d = dayLog(), won = [];
    for (const k in what) d[k] = (d[k] || 0) + what[k];
    d.xp = (d.xp || 0) + xp;
    for (const q of QUESTS) if (!d.got[q.id] && (d[q.id] || 0) >= q.need) { d.got[q.id] = 1; won.push(q); xp += 10; }
    x.total += xp; x.days[d.k] = (x.days[d.k] || 0) + xp; store.set('xp', x); store.set('day', d);
    return won;
  }
  function xpNow() {
    const x = store.get('xp', { total: 0, days: {} }), has = n => x.days[dayKey(dayOf(n))];
    let streak = 0; for (let n = has(0) ? 0 : -1; has(n); n--) streak++;
    const lvl = Math.floor((1 + Math.sqrt(1 + x.total / 6.25)) / 2), at = l => 25 * l * (l - 1); // level 2 at 50 XP, 3 at 150, 4 at 300
    return { total: x.total, day: has(0) || 0, streak, lvl, part: (x.total - at(lvl)) / (at(lvl + 1) - at(lvl)) * 100, next: at(lvl + 1) - x.total };
  }

  /* ---------- views and sessions ---------- */
  let V = { v: 'path' }, T = null, timer = 0;
  const top = () => scrollTo(0, 0);
  function view(v, x) { clearInterval(timer); T = null; V = { v, x, q: '' }; render(); top(); }
  function openStudy(L) { store.set('course', L.C.id); T = null; clearInterval(timer); V = { v: 'path', x: L.id }; render(); const el = root.querySelector('.study.open'); if (el) el.scrollIntoView({ block: 'start' }); }
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const run = (L, help, from = 0, to = L.toks.length, hide = false) => { ready(L.C); return { t: 'run', L, help, from, to, hide, size: L.ms.slice(from, to).filter(m => m.color === L.me).length }; };
  const full = (L, hide) => run(L, 'none', 0, L.toks.length, hide);

  function begin(kind, L, items, extra = {}) {
    T = { kind, L, items, i: 0, tries: 0, errs: 0, done: 0, total: items.reduce((s, x) => s + (x.size || 1), 0), again: new Set(), over: false, ...extra };
    load(); top();
  }
  function startNode(L, i) {
    const N = L.nodes[i]; ready(L.C); store.set('course', L.C.id); V = { v: 'path', x: L.id };
    if (N.t === 'learn') { T = { kind: 'learn', L, N, i, k: N.a, over: false }; render(); return top(); }
    if (N.t === 'drill') return begin('drill', L, [run(L, 'arrow', N.a, N.b), run(L, 'piece', N.a, N.b), run(L, 'none', 0, N.b)], { N, idx: i });
    begin('quiz', L, quiz(L), { N, idx: i });
  }
  function watch(L) { // the line plays itself
    ready(L.C); V = { v: 'path', x: L.id }; T = { kind: 'watch', L, k: 0, play: true, over: false }; render(); top(); tick();
  }
  function tick() { clearInterval(timer); timer = setInterval(() => { if (!T || T.kind !== 'watch' || !T.play || T.k >= T.L.ms.length) return clearInterval(timer); T.k++; render(); }, 2600); }
  function startReview() { begin('review', null, shuffle(dueLines()).slice(0, 5).map(L => full(L, false))); }
  function startShuffle() { const n = all(), C = active(); begin('shuffle', null, shuffle(C.lines.filter(L => cnt(L, n) >= L.nodes.length - 1)).slice(0, 5).map(L => full(L, true)), { C }); }
  function startTest(ch) { begin('test', null, shuffle(ch.lines).map(L => full(L, true)), { ch }); }
  function complete(L, i) { const n = all(); if (cnt(L, n) === i) { n[L.id] = i + 1; store.set('nodes', n); return true; } return false; }

  function load() { // set up the current item
    const it = T.items[T.i]; T.sel = null; T.miss = 0; T.msg = null; T.pick = null;
    if (!it) return finish();
    if (it.t === 'run') { T.k = it.from; T.clean = true; }
    if (it.t === 'pos') T.k = it.k;
    render(); if (it.t === 'run') reply();
  }
  function advance() { T.i++; load(); }
  function reply() { // the opponent answers, or the run ends
    const me = T, it = T.items[T.i], end = T.k >= it.to;
    if (!end && it.L.ms[T.k].color === it.L.me) return;
    setTimeout(() => {
      if (T !== me || T.items[T.i] !== it) return;
      if (end) { if (it.help === 'none' && it.from === 0 && it.to === it.L.ms.length) schedule(it.L.id, T.clean); return advance(); }
      T.k++; render(); if (T.k >= it.to) reply();
    }, end ? 1300 : 800);
  }
  function missed(it, k) { // a missed move comes back at the end until it is right
    const id = it.L.id + k; if (T.again.has(id)) return; T.again.add(id);
    T.items.push({ t: 'pos', L: it.L, k, redo: true }); T.total++;
  }
  function tryMove(m) {
    const it = T.items[T.i], want = it.L.ms[T.k]; T.tries++;
    if (m.san === want.san) {
      T.msg = { ok: true, t: noteOf(want, it.L.me) }; T.done++; T.miss = 0; T.k++; render();
      if (it.t === 'pos') { const me = T; setTimeout(() => { if (T === me && T.items[T.i] === it) advance(); }, 1500); return; }
      return reply();
    }
    T.miss++; T.errs++; T.clean = false; if (it.t === 'pos') T.again.delete(it.L.id + T.k);
    missed(it, T.k);
    const msg = T.msg = { ok: false, t: `${m.san} isn’t the move in this study.` }; render();
    assess(want.before, m, it.L.me).then(t => { if (T && T.msg === msg && t) { msg.t = t; render(); } }).catch(() => {});
  }
  function tap(sq) {
    const it = T.items[T.i]; if (it.t === 'choice') return;
    const want = it.L.ms[T.k]; if (!want || T.k >= (it.to || 99) || want.color !== it.L.me || (it.t === 'pos' && T.msg && T.msg.ok)) return;
    const c = new Chess(want.before);
    if (T.sel) { const ms = c.moves({ square: T.sel, verbose: true }).filter(m => m.to === sq); if (ms.length) { T.sel = null; return tryMove(ms.find(m => m.san === want.san) || ms[0]); } }
    const p = c.get(sq); T.sel = p && p.color === it.L.me && T.sel !== sq ? sq : null; render();
  }
  function finish() {
    T.over = true; const perfect = T.errs === 0, runs = T.items.filter(x => x.t === 'run').length;
    T.pass = T.kind !== 'test' || T.errs <= 2;
    T.xp = { drill: 15, quiz: 15, review: 5 * runs, shuffle: 5 * runs, test: T.pass ? 25 : 5 }[T.kind] + (perfect ? 5 : 0);
    if (T.L) complete(T.L, T.idx);
    if (T.kind === 'test' && T.pass) store.set('tests', { ...store.get('tests', {}), [T.ch.id]: 1 });
    T.won = award(T.xp, { drills: T.kind === 'quiz' ? 0 : 1, perfect: perfect ? 1 : 0 }); render(); top();
  }
  function endLearn() {
    const { L, i } = T; T = { ...T, over: true, xp: complete(L, i) ? 10 : 2, tries: 0, errs: 0, idx: i };
    award(T.xp, { learn: 1 }); startNode(L, i + 1); // straight into the drill, while it is fresh
  }

  /* ---------- quiz questions ---------- */
  function quiz(L) {
    const at = L.ms.map((m, k) => ({ m, k })).filter(x => x.k >= L.from && x.m.note), own = at.filter(x => x.m.color === L.me), opp = at.filter(x => x.m.color !== L.me);
    const others = (m, side) => { // reasons given for moves of other pieces, so only one answer fits
      const seen = new Set([m.note]);
      return shuffle(L.C.lines.flatMap(x => x.ms)).filter(x => x.note && (x.color === L.me) === side && x.piece !== m.piece && x.san !== m.san && !seen.has(x.note) && seen.add(x.note)).slice(0, 2).map(x => x.note);
    };
    const find = shuffle(own).slice(0, 3).map(x => ({ t: 'pos', L, k: x.k }));
    const why = shuffle(own).slice(0, opp.length ? 2 : 3).map(({ m, k }) => ({ t: 'choice', L, k: k + 1, q: `Why do you play ${m.san} here?`, a: m.note, opts: shuffle([m.note, ...others(m, true)]) }));
    const theirs = shuffle(opp).slice(0, 1).map(({ m, k }) => ({ t: 'choice', L, k: k + 1, q: `Your opponent played ${m.san}. What is the point?`, a: m.note, opts: shuffle([m.note, ...others(m, false)]) }));
    const plans = [...shuffle(L.C.lines.filter(x => x !== L)), ...shuffle(LINES.filter(x => x.me === L.me && x.C !== L.C))].filter(x => x.plan !== L.plan).slice(0, 2).map(x => x.plan);
    return [...shuffle([...find, ...why, ...theirs]), { t: 'choice', L, k: L.ms.length, q: 'The line ends here. What is your plan?', a: L.plan, opts: shuffle([L.plan, ...plans]) }];
  }
  function choose(n) {
    const it = T.items[T.i]; if (T.pick != null) return; T.pick = n; T.tries++;
    const ok = it.opts[n] === it.a; T.msg = { ok }; T.done++;
    if (!ok) { T.errs++; T.items.push({ ...it, opts: shuffle(it.opts), redo: true }); T.total++; }
    render();
  }

  /* ---------- drawing ---------- */
  const say = (m, me) => esc(cap1(phrase(m, me, m.color === me ? 'you' : 'your opponent')));
  const label = (m, k) => `${Math.floor(k / 2) + 1}${k % 2 ? '...' : '.'}${m.san}`;
  function boardAt(L, k, o) {
    const last = L.ms[k - 1];
    if (last) o.hl = [[last.from, '#f5d547'], [last.to, '#f5d547'], ...(o.hl || [])];
    return `<svg id="tboard" class="bd" viewBox="0 0 320 320" role="img" aria-label="Training board">${boardSVG(last ? last.after : L.ms[0].before, o, L.me === 'b', 'th')}</svg>`;
  }
  const frame = (bar, board, under, card, c = 'var(--acc)') => `<div class="lbar"><button class="tbtn" type="button" data-a="quit" aria-label="Leave this lesson">✕</button><div class="prog"><div style="width:${bar}%"></div></div></div>
    <div class="rv"><div class="left">${board}${under}</div><div class="side"><div class="mc" style="border-left-color:${c}">${card}</div></div></div>`;
  const arrowFor = (m, me) => [[m.from, m.to, m.color === me ? 'best' : 'reply']];
  const moveText = (m, k, me) => `<h3>${esc(label(m, k))} <span class="mute small">${m.color === me ? 'your move' : 'their move'}</span></h3><p class="lead">${say(m, me)}.</p><p>${esc(noteOf(m, me))}</p>`;

  function renderLearn() {
    const { L, N, k } = T, m = L.ms[k - 1], next = L.ms[k], end = k >= N.b, first = k === N.a;
    let h = first ? `<h3>${esc(L.name)}</h3><p>${N.n === 1 ? esc(L.why) : 'Next part of the line. Here is where you left off.'}</p>${k ? `<p class="small mute">So far: ${esc(L.ms.slice(0, k).map((m, i) => i % 2 ? m.san : label(m, i)).join(' '))}</p>` : ''}` : moveText(m, k - 1, L.me);
    if (!end && next.color !== L.me) {
      const alts = L.C.replies.get(keyOf(next.before)).filter(x => x.san !== next.san);
      if (alts.length) h += `<div class="alts"><b>They can also play:</b>${alts.map(x => `<span>${esc((k % 2 ? '...' : '') + x.san)} <i>${x.L === L ? '' : esc(x.L.name)}</i></span>`).join('')}<small class="mute">These have their own studies in this course.</small></div>`;
    }
    if (end && N.b === L.ms.length) h += `<p><b>Your plan from here:</b> ${esc(L.plan)}</p>`;
    root.innerHTML = frame((k - N.a) / (N.b - N.a) * 100, boardAt(L, k, { arrows: m && !first ? arrowFor(m, L.me) : [] }),
      `<div class="two">${btn('sback', 'Back')}${btn('snext', end ? 'Drill it now' : 'Next move', true)}</div>`, `<div aria-live="polite">${h}</div>`);
  }
  function renderWatch() {
    const { L, k } = T, m = L.ms[k - 1], end = k >= L.ms.length;
    root.innerHTML = frame(k / L.ms.length * 100, boardAt(L, k, { arrows: m ? arrowFor(m, L.me) : [] }),
      `<div class="two">${btn('wback', 'Back')}${btn('wplay', end ? 'Play again' : T.play ? 'Pause' : 'Play', true)}${btn('wnext', 'Next')}</div>`,
      m ? moveText(m, k - 1, L.me) + (end ? `<p><b>Your plan from here:</b> ${esc(L.plan)}</p>` : '') : `<h3>${esc(L.name)}</h3><p>${esc(L.why)}</p>`);
  }
  function renderPlay() {
    const it = T.items[T.i], { L } = it, k = it.t === 'choice' ? it.k : T.k, last = L.ms[k - 1], want = k < (it.to || 99) ? L.ms[k] : null, bar = T.done / T.total * 100;
    if (it.t === 'choice') {
      const ok = T.msg && T.msg.ok;
      root.innerHTML = frame(bar, boardAt(L, k, { arrows: last ? arrowFor(last, L.me) : [] }), '', `<h3>${esc(it.q)}</h3><div class="opts">${it.opts.map((t, n) => `<button type="button" data-opt="${n}" class="${T.pick == null ? '' : t === it.a ? 'yes' : n === T.pick ? 'no' : ''}">${esc(t)}</button>`).join('')}</div>
        <div aria-live="polite">${T.pick == null ? '' : `<p class="verdict ${ok ? 'ok' : 'bad'}">${ok ? 'Correct.' : 'Not quite. This one will come back.'}</p>`}</div>${T.pick == null ? '' : `<div class="acts">${btn('cont', 'Continue', true)}</div>`}`, T.pick == null ? 'var(--acc)' : ok ? 'var(--best)' : 'var(--blu)');
      return;
    }
    const turn = want && want.color === L.me && !(it.t === 'pos' && T.msg && T.msg.ok), show = turn && (it.help === 'arrow' || T.miss > 1), piece = turn && (it.help === 'piece' || T.miss === 1);
    const o = { sel: T.sel, arrows: show ? [[want.from, want.to, 'best']] : [], hl: piece && !show ? [[want.from, '#3b82f6']] : [] };
    if (T.sel) o.dots = new Chess(want.before).moves({ square: T.sel, verbose: true }).map(m => ({ to: m.to, cap: !!m.captured }));
    const heads = { drill: { arrow: 'Round 1: follow the arrow', piece: 'Round 2: the piece is marked', none: 'Round 3: from memory' }[it.help], quiz: 'Find your move', review: 'Review', shuffle: 'Shuffle', test: 'Chapter test' };
    let h = `<h3>${it.redo ? 'One you missed' : heads[T.kind]} <span class="mute small">${it.hide ? `you are ${L.me === 'w' ? 'White' : 'Black'}` : esc(L.name)}</span></h3><div aria-live="polite">`;
    if (T.msg) h += T.msg.ok ? `<p><b class="okt">Correct.</b> ${esc(T.msg.t)}</p>` : `<p><b class="badt">Not this one.</b> ${esc(T.msg.t)}</p>`;
    if (turn) h += `<p class="lead">${last && last.color !== L.me ? say(last, L.me) + '. ' : ''}${show ? `${cap1(esc(phrase(want, L.me, null)))}.` : 'Your move.'}</p>${show && !T.msg ? `<p>${esc(noteOf(want, L.me))}</p>` : ''}`;
    else if (want && it.t === 'run') h += '<p class="mute">Your opponent is moving…</p>';
    else if (it.t === 'run') h += '<p class="lead">End of this round.</p>';
    h += `</div>${turn && !show ? `<div class="acts">${btn('hint', piece ? 'Show the move' : 'Hint')}</div>` : ''}`;
    root.innerHTML = frame(bar, boardAt(L, k, o), '', h, T.msg ? T.msg.ok ? 'var(--best)' : 'var(--blu)' : 'var(--acc)');
  }
  function nextNode() { // what comes after the session that just ended
    if (!T.L) return null;
    const n = all(), L = done(T.L, n) ? T.L.C.lines.find(x => !done(x, n)) : T.L; return L && { L, i: cnt(L, n) };
  }
  function renderOver() {
    const x = xpNow(), acc = T.tries ? Math.round((T.tries - T.errs) / T.tries * 100) : 100, nx = nextNode(), test = T.kind === 'test', fin = T.kind === 'quiz';
    const title = test ? (T.pass ? 'Chapter passed' : 'Not passed yet') : fin ? 'Study complete' : T.errs ? 'Drill complete' : 'Perfect drill';
    const sub = test ? (T.pass ? 'You handled every variation without knowing which was coming.' : `${T.errs} wrong moves. You can make up to 2, so drill the lines you missed and try again.`)
      : fin ? 'It comes back for review so you don’t forget it.' : T.L ? `${cnt(T.L)} of ${T.L.nodes.length} steps done in this study.` : 'Clean lines come back later. Lines with a mistake stay due today.';
    root.innerHTML = `<div class="over"><div class="node ${test && !T.pass ? '' : 'full'}">${svg(test || fin ? 'cup' : 'check')}</div><h1>${title}</h1><p class="mute">${sub}</p>
      <div class="kpis"><div class="kpi"><b>+${T.xp}</b><span>XP</span></div><div class="kpi"><b>${acc}%</b><span>right first time</span></div><div class="kpi"><b>${x.streak}</b><span>day streak</span></div><div class="kpi"><b>${x.lvl}</b><span>level, ${x.next} XP to next</span></div></div>
      ${T.won.map(q => `<p class="won"><b>Quest done:</b> ${esc(q.name)} <b>+10 XP</b></p>`).join('')}
      <div class="stackb">${test && !T.pass ? btn('retest', 'Try again', true) : nx ? btn('next', nx.L === T.L ? `Continue: ${NAMES[nx.L.nodes[nx.i].t]}` : `Next study: ${esc(nx.L.name)}`, true) : ''}${T.L ? btn('replay', 'Do it again') : ''}${btn('quit', 'Back')}</div></div>`;
  }

  /* ---------- the four Train screens ---------- */
  function mini(C) { // small board of the opening's own position, drawn from our pieces
    const c = new Chess(), t = C.lines[0].toks, n = C.chapters.length > 1 && C.id !== 'vienna-w' ? { 'c-italian': 5, 'c-e4': 1, 'c-e5': 2, 'c-d4': 2 }[C.id] : Math.min(t.length, { e4: 6, other: 3, be4: 4, bd4: 4 }[C.group]);
    for (let i = 0; i < n; i++) c.move(t[i].san);
    let s = '<rect width="320" height="320" fill="var(--lt)"/><path fill="var(--dk)" d="'; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if ((r + f) % 2) s += `M${f * 40} ${r * 40}h40v40h-40z`;
    s += '"/>'; const flip = C.me === 'b';
    for (const row of c.board()) for (const p of row) if (p) { const f = p.square.charCodeAt(0) - 97, r = 8 - p.square[1]; s += `<use href="#${p.color}${p.type}" x="${(flip ? 7 - f : f) * 40}" y="${(flip ? 7 - r : r) * 40}"/>`; }
    return `<svg class="mini" viewBox="0 0 320 320" aria-hidden="true">${C.mini = s}</svg>`;
  }
  const thumb = C => C.mini ? `<svg class="mini" viewBox="0 0 320 320" aria-hidden="true">${C.mini}</svg>` : mini(C);
  function head() {
    const x = xpNow(), d = dayLog(), left = QUESTS.filter(q => !d.got[q.id]).length;
    const tab = (v, t) => `<button type="button" data-v="${v}" ${V.v === v ? 'aria-current="page"' : ''}>${t}</button>`;
    return `<div class="stats"><span>Level <b>${x.lvl}</b></span><span><b>${x.total}</b> XP</span><span><b>${x.streak}</b> day streak</span></div><div class="prog" title="Progress to the next level"><div style="width:${x.part}%"></div></div>
      <div class="sub">${tab('path', 'Path')}${tab('openings', 'Openings')}${tab('practice', 'Practice')}${tab('quests', `Quests${left ? ` <i>${left}</i>` : ''}`)}</div>`;
  }
  const tag = C => `<span class="tagx t-${C.tag}">${C.tag}</span>`;
  function renderPath() {
    const C = active(), n = all(), tests = store.get('tests', {}), here = C.lines.find(L => !done(L, n)), shown = V.x && BYID[V.x] && BYID[V.x].C === C ? V.x : here && here.id; let no = 0;
    const off = [0, 56, 84, 56, 0, 28, 70];
    root.innerHTML = head() + `<div class="chead">${thumb(C)}<div><h1>${esc(C.name)}</h1><p class="small mute">${esc(C.sub)}</p><div class="prog"><div style="width:${pct(C, n)}%"></div></div></div></div>` + C.chapters.map((ch, ci) => `<section class="unit"><h2>${C.chapters.length > 1 ? `<small>Chapter ${ci + 1}</small>` : ''}${esc(ch.name)}</h2>${ch.lines.map(L => {
      no++; const c = cnt(L, n), fin = c >= L.nodes.length, open = isOpen(L, n), ex = L.id === shown;
      let h = `<div class="study ${ex ? 'open' : ''}"><button class="shead" type="button" data-study="${L.id}" aria-expanded="${ex}"><span class="num ${fin ? 'fin' : ''}">${fin ? svg('check') : no}</span><span><b>${esc(L.name)}</b><span class="small mute">${fin ? 'Complete' : L === here ? 'You are here' : c ? `${c} of ${L.nodes.length} steps` : open ? 'Ready to start' : 'Locked'}</span></span></button>`;
      if (!ex) return h + '</div>';
      h += `<p class="small mute why">${esc(L.why)}</p>`;
      if (!open) h += `<div class="acts2">${btn('jump', 'Jump here')}</div>`;
      h += `<ol class="path">${L.nodes.map((N, i) => { const st = i < c ? 'full' : i === c && open ? 'now' : 'lock', parts = (L.nodes.length - 1) / 2;
        return `<li style="margin-left:${off[i % 7]}px"><button type="button" data-node="${i}" data-l="${L.id}" ${st === 'lock' ? 'aria-disabled="true"' : ''}><span class="node ${st}">${svg(st === 'lock' ? 'lock' : N.t)}</span><span><b>${NAMES[N.t]}${N.t !== 'quiz' && parts > 1 ? ' ' + N.n : ''}</b><span class="small mute">${st === 'full' ? 'Done' : st === 'now' ? (i ? 'Continue' : 'Start') : N.t === 'learn' ? 'New moves' : N.t === 'drill' ? 'Three rounds' : 'Moves and ideas'}</span></span></button></li>`; }).join('')}</ol>
        <div class="acts2"><button class="btn" type="button" data-watch="${L.id}">Watch the whole line</button></div></div>`;
      return h; }).join('')}${ch.lines.length > 1 ? `<div class="study"><button class="shead" type="button" data-test="${ch.id}"><span class="num ${tests[ch.id] ? 'fin' : ''}">${svg('cup')}</span><span><b>Chapter test</b><span class="small mute">${tests[ch.id] ? 'Passed' : ch.lines.every(L => done(L, n)) ? 'Every line, in a random order' : 'Best after finishing every study above'}</span></span></button></div>` : ''}</section>`).join('');
  }
  function renderOpenings() {
    const n = all(), cur = active(), q = V.q.trim().toLowerCase();
    const row = C => `<li><button type="button" data-course="${C.id}">${thumb(C)}<span><span class="gname">${esc(C.name)}</span><span class="small mute">${esc(C.sub)}</span><span class="meta">${tag(C)}<span class="small mute">${C.lines.length} studies${pct(C, n) ? `, ${Math.round(pct(C, n))}% done` : ''}</span></span></span></button></li>`;
    const list = a => `<ul class="glist crs">${a.map(row).join('')}</ul>`;
    const body = q ? (() => { const a = COURSES.filter(C => (C.name + ' ' + C.sub + ' ' + C.lines.map(L => L.name).join(' ')).toLowerCase().includes(q)); return a.length ? list(a) : `<p class="mute">No opening matches “${esc(V.q)}”.</p>`; })()
      : `<h2 class="h2 gh">Current course</h2>${list([cur])}<h2 class="h2 gh">Good first choices</h2>${list(PICKS.map(id => CID[id]).filter(C => C !== cur))}` + GROUPS.map(([g, t]) => `<h2 class="h2 gh">${t}</h2>${list(COURSES.filter(C => C.group === g && C !== cur && !PICKS.includes(C.id)))}`).join('');
    const old = $('#osearch'), focus = old && document.activeElement === old;
    if (focus && $('#olist')) { $('#olist').innerHTML = body; return; } // keep the keyboard open while typing
    root.innerHTML = head() + `<label class="srch">Search openings<input id="osearch" type="search" value="${esc(V.q)}" placeholder="Try Caro, gambit or London" autocomplete="off"></label>
      <p class="small mute key">${Object.entries(TAGS).map(([k, t]) => `<span><span class="tagx t-${k}">${k}</span> ${t}</span>`).join('')}</p><div id="olist">${body}</div>`;
  }
  function renderPractice() {
    const n = all(), due = dueLines(), C = active(), pool = C.lines.filter(L => cnt(L, n) >= L.nodes.length - 1), ms = mistakes(), open = ms.filter(q => !q.solved);
    root.innerHTML = head() + `<div class="grid2"><div style="display:grid;gap:16px"><div class="card focus"><h2 class="h2">Review</h2><p>${due.length ? `${due.length} ${due.length === 1 ? 'line is' : 'lines are'} due. Play from memory, without arrows.` : 'Nothing is due today. Finished lines come back after 1, 3, 7, 16 and 35 days.'}</p>${due.length ? `<div class="row">${btn('review', 'Start review', true)}</div>` : ''}</div>
      <div class="card"><h2 class="h2">Shuffle</h2><p style="margin:0">Random lines from ${esc(C.name)}, without saying which is coming.</p>${pool.length > 1 ? `<div class="row">${btn('mix', 'Start shuffle', !due.length)}</div>` : '<p class="small mute" style="margin:8px 0 0">Drill two studies in this course to unlock it.</p>'}</div></div>
      <div style="display:grid;gap:16px"><div class="card"><h2 class="h2">Your own mistakes</h2>
        ${ms.length ? `<p class="small mute" style="margin:0">${open.length ? `${open.length} of ${ms.length} from your saved games still to solve.` : `All ${ms.length} solved.`}</p>
        <ul class="moments">${(open.length ? open : ms).slice(0, 6).map(q => `<li><button type="button" data-drill="${ms.indexOf(q)}"><i class="dot" style="background:var(--${q.cls === 'blunder' ? 'blu' : 'mis'})"></i><b>Move ${q.no}</b><span class="mute">vs ${esc(q.opp)}</span></button></li>`).join('')}</ul>`
        : '<p class="mute" style="margin:0">Analyse a game on the Games tab and your mistakes appear here as positions to solve.</p>'}</div>
      <div class="card"><h2 class="h2">Before every move</h2><ol class="chk"><li>What does their last move threaten?</li><li>What checks, captures and threats do I have?</li><li>After my move, what can they take for free?</li></ol></div></div></div>`;
  }
  function renderQuests() {
    const d = dayLog(), x = xpNow();
    root.innerHTML = head() + `<h2 class="h2 gh">Today’s quests</h2><ul class="qs">${QUESTS.map(q => { const v = Math.min(d[q.id] || 0, q.need); return `<li class="card"><span><b>${esc(q.name)}</b><span class="prog"><span style="width:${v / q.need * 100}%"></span></span></span><span class="small ${d.got[q.id] ? 'okt' : 'mute'}">${d.got[q.id] ? 'Done, +10 XP' : `${v}/${q.need}`}</span></li>`; }).join('')}</ul>
      <p class="mute" style="margin-top:16px">New quests every day. You have ${x.next} XP to go until level ${x.lvl + 1}.</p>`;
  }
  function render() {
    if (T) return T.over ? renderOver() : ({ learn: renderLearn, watch: renderWatch }[T.kind] || renderPlay)();
    ({ path: renderPath, openings: renderOpenings, practice: renderPractice, quests: renderQuests })[V.v]();
  }

  root.addEventListener('input', e => { if (e.target.id === 'osearch') { V.q = e.target.value; renderOpenings(); } });
  root.addEventListener('click', e => {
    const bd = e.target.closest('#tboard'); if (bd) { if (T && !T.over && T.items) { const sq = squareAt(e, bd, T.items[T.i].L.me === 'b'); if (sq) tap(sq); } return; }
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a, d = b.dataset;
    if (d.v) return view(d.v);
    if (d.course) { store.set('course', d.course); return view('path'); }
    if (d.study) { V.x = V.x === d.study ? null : d.study; const y = b.getBoundingClientRect().top; render(); const nb = root.querySelector(`[data-study="${d.study}"]`); scrollBy(0, nb.getBoundingClientRect().top - y); return; }
    if (d.node) { const L = BYID[d.l], n = all(); if (+d.node <= cnt(L, n) && isOpen(L, n)) startNode(L, +d.node); return; }
    if (d.watch) return watch(BYID[d.watch]);
    if (d.test) return startTest(COURSES.flatMap(C => C.chapters).find(c => c.id === d.test));
    if (d.opt) return choose(+d.opt);
    if (d.drill) return openDrill(mistakes()[+d.drill]);
    if (a === 'jump') { const id = b.closest('.study').querySelector('[data-study]').dataset.study; store.set('jump', { ...store.get('jump', {}), [id]: 1 }); V.x = id; render(); }
    else if (a === 'review') startReview();
    else if (a === 'mix') startShuffle();
    else if (a === 'quit') { const L = T && T.L; T && (T.kind === 'review' || T.kind === 'shuffle') ? view('practice') : L && !done(L) ? openStudy(L) : view('path'); }
    else if (a === 'sback') { if (T.k > T.N.a) { T.k--; render(); } else openStudy(T.L); }
    else if (a === 'snext') { if (T.k < T.N.b) { T.k++; render(); } else endLearn(); }
    else if (a === 'wback' || a === 'wnext') { T.play = false; T.k = Math.max(0, Math.min(T.L.ms.length, T.k + (a === 'wnext' ? 1 : -1))); render(); }
    else if (a === 'wplay') { if (T.k >= T.L.ms.length) { T.k = 0; T.play = true; } else T.play = !T.play; render(); if (T.play) tick(); }
    else if (a === 'next') { const x = nextNode(); if (x) startNode(x.L, x.i); }
    else if (a === 'replay') startNode(T.L, T.idx);
    else if (a === 'retest') startTest(T.ch);
    else if (a === 'cont') advance();
    else if (a === 'hint') { if (!T.miss) { T.errs++; T.tries++; T.clean = false; missed(T.items[T.i], T.k); } T.miss++; T.msg = null; render(); }
  });

  /* ---------- opening check for a real game ---------- */
  // Follows the courses you have started (plus the current one) and reports the one that fits the game longest.
  function openingCheck(g) {
    const n = all(), cur = active(); let best = null;
    for (const C of COURSES) {
      if (C.me !== g.me || !(C === cur || C.lines.some(L => cnt(L, n)))) continue;
      ready(C); let hit = null, r = null;
      for (let i = 0; i < g.moves.length; i++) {
        const m = g.moves[i], no = Math.floor(i / 2) + 1;
        if (m.color === g.me) {
          const b = C.book.get(keyOf(m.before)); if (!b) break; hit = hit || b.L;
          if (b.m.san !== m.san) { r = { id: b.L.id, i, ply: i + 1, text: `On move ${no} you played ${m.san}. Your ${C.name} study “${b.L.name}” plays ${b.m.san} here. ${noteOf(b.m, g.me)}` }; break; }
        } else {
          const x = (C.replies.get(keyOf(m.before)) || []).find(x => x.san === m.san); if (x) hit = x.L;
          if (!C.known.has(keyOf(m.after))) { if (hit) r = { id: hit.id, i, text: `You followed your ${C.name} course until your opponent left it with ${m.san} on move ${no}.` }; break; }
        }
        r = hit && { id: hit.id, i, text: `You played your ${C.name} line “${hit.name}” correctly all the way.` };
      }
      if (r && r.i > 1 && (!best || r.i > best.i)) best = r;
    }
    return best;
  }
  return { render, openingCheck, open: id => openStudy(BYID[id]), home: () => { T = null; V = { v: 'practice', q: '' }; }, COURSES, ready };
}
