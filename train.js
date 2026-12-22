// Train tab: opening lines with spaced repetition, a mixed drill, and re-solving your own mistakes.
// notes[] holds one reason per move that YOU play, in order.
export const LINES = [
  { id: 'italian', core: 1, me: 'w', name: 'Italian Game', vs: 'after 1.e4 e5',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
    notes: ['Take the centre and open lines for the bishop and queen.', 'Develop and attack the e5 pawn.', 'Aim at f7, which only the black king protects.', 'Prepare to push d4 later with support.', 'Protect e4 before doing anything else.', 'King safe, and the rook can come to e1.'],
    plan: 'Play Re1, h3 and Nbd2, then push d4 once it is well supported.' },
  { id: 'italian-b', core: 1, me: 'b', name: 'Answering the Italian', vs: 'against 1.e4',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
    notes: ['Claim your share of the centre.', 'Develop while protecting e5.', 'An active bishop, aimed at f2.', 'Develop and attack e4.', 'Support e5 and open a path for your other bishop.', 'King safe, with development nearly done.'],
    plan: 'Play ...a6 so your bishop can retreat to a7, then ...Re8 or ...Be6.' },
  { id: 'early-queen', core: 1, me: 'b', name: 'Early queen attack', vs: 'against 1.e4 and 2.Qh5',
    moves: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7',
    notes: ['A normal centre move.', 'Protect e5, which the queen was attacking.', 'Block the mate threat on f7 and chase the queen.', 'Block the second mate threat and develop.', 'Finish the kingside so you can castle.'],
    plan: 'Castle and play ...d6. You are ahead in development because White moved the queen twice.' },
  { id: 'qgd', core: 1, me: 'b', name: 'Queen’s Gambit Declined', vs: 'against 1.d4 and 2.c4',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7',
    notes: ['Stop White from playing e4 for free.', 'Protect d5 with a pawn, so you can take back with a pawn.', 'Develop and protect d5 again.', 'Break the pin on your knight.', 'Castle before starting anything.', 'Support the f6 knight and prepare ...c5.'],
    plan: 'Push ...c5 at a good moment to challenge the white centre.' },
  { id: 'two-knights', me: 'w', name: 'Italian against 3...Nf6', vs: 'after 1.e4 e5',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 c3',
    notes: ['Take the centre.', 'Develop and attack e5.', 'Aim at f7.', 'Black attacks e4, so protect it.', 'Get the king safe early.', 'Put the rook behind the e-pawn.', 'Prepare d4 and give the bishop a retreat on c2.'],
    plan: 'Bring the b1 knight to d2 and f1, then push d4 when it is supported.' },
  { id: 'sicilian', me: 'w', name: 'Open Sicilian', vs: 'after 1.e4 c5',
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O',
    notes: ['Take the centre.', 'Develop and prepare d4.', 'Open the centre while you are ahead in development.', 'Take back with a strong central knight.', 'Protect e4 and develop.', 'A calm developing move that prepares castling.', 'The knight was attacked, so step back to a safe square.', 'King safe before the fight starts.'],
    plan: 'Play Be3 and keep an eye on d5, a square Black can no longer guard with a pawn.' },
  { id: 'french', me: 'w', name: 'French, Exchange', vs: 'after 1.e4 e6',
    moves: 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O',
    notes: ['Take the centre.', 'Black allowed a second centre pawn, so take it.', 'Trade pawns for a simple, open position.', 'Develop towards the centre.', 'Point the bishop at the kingside.', 'King safe, rook ready for the open e-file.'],
    plan: 'Use the open e-file with Re1, and pin the f6 knight with Bg5.' },
  { id: 'caro', me: 'w', name: 'Caro-Kann, Exchange', vs: 'after 1.e4 c6',
    moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4',
    notes: ['Take the centre.', 'Take a second centre pawn.', 'Trade pawns for a clear plan.', 'Stop the black bishop from settling on f5.', 'Protect d4.', 'Bring the bishop out before you play Nd2.'],
    plan: 'Play Nd2 and Ngf3, castle, then look for Ne5.' },
  { id: 'scandi', me: 'w', name: 'Scandinavian', vs: 'after 1.e4 d5',
    moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2',
    notes: ['Take the centre.', 'Take the pawn and draw the queen out.', 'Develop and attack the queen.', 'Take the centre while Black moves the queen again.', 'Develop and protect d4.', 'An active square, aimed at e6 and f7.', 'Unpin the knight and line up against the queen.'],
    plan: 'Castle, play Qe2, and watch for knight jumps that uncover your d2 bishop on the queen.' },
  { id: 'centre-push', me: 'b', name: 'Italian with an early d4', vs: 'against 1.e4',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5',
    notes: ['Claim the centre.', 'Develop and protect e5.', 'Active bishop.', 'Develop and attack e4.', 'Take, because your bishop and e5 are both under pressure.', 'Move the bishop with check, so you lose no time.', 'Trade to stay ahead of the attack.', 'The key move: break up the big white centre.', 'Take back with a strong knight on d5.'],
    plan: 'Castle and put pressure on the lone d4 pawn. Your d5 knight blocks it.' },
  { id: 'spanish', me: 'b', name: 'Answering the Spanish', vs: 'against 1.e4 and 3.Bb5',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6',
    notes: ['Claim the centre.', 'Develop and protect e5.', 'Ask the bishop to decide.', 'Develop and attack e4.', 'Prepare to castle.', 'White now really threatens e5, so chase the bishop first.', 'Protect e5 firmly.'],
    plan: 'Castle, then play ...Na5 to chase the bishop and ...c5 to gain space.' },
  { id: 'london', me: 'b', name: 'Answering the London', vs: 'against 1.d4 and 2.Bf4',
    moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nf3 e6 Nbd2 Bd6',
    notes: ['Take your share of the centre.', 'Develop and control e4.', 'Challenge d4 straight away.', 'Develop and add pressure on d4.', 'Protect d5 and open the f8 bishop.', 'Offer to trade White’s best bishop.'],
    plan: 'Castle, then prepare ...e5 to free your game.' }
];
const GAPS = [1, 3, 7, 16, 35]; // days until a line comes back after each clean run in a row

export function initTrain({ Chess, store, $, esc, boardSVG, squareAt, phrase, cap1, btn, mistakes, openDrill }) {
  const root = $('#v-train'), BYID = Object.fromEntries(LINES.map(L => [L.id, L]));
  const keyOf = fen => fen.split(' ').slice(0, 4).join(' ');
  const book = new Map(); // position -> the move your lines play there
  for (const L of LINES) {
    const c = new Chess(); let n = 0;
    L.ms = L.moves.split(' ').map(s => c.move(s));
    for (const m of L.ms) if (m.color === L.me) { m.note = L.notes[n++]; const k = L.me + keyOf(m.before); if (!book.has(k)) book.set(k, { m, L }); }
  }
  const known = new Set(); // positions reached by any line, by side
  for (const L of LINES) for (const m of L.ms) known.add(L.me + keyOf(m.after));

  /* ---------- schedule ---------- */
  const recs = () => store.get('train', {});
  const today = () => new Date().setHours(0, 0, 0, 0);
  const plusDays = n => { const d = new Date(today()); d.setDate(d.getDate() + n); return d.getTime(); };
  function stateOf(id, all = recs()) {
    const r = all[id]; if (!r) return { k: 'new', t: 'New' };
    const days = Math.round((r.due - today()) / 864e5);
    return days <= 0 ? { k: 'due', t: 'Due today' } : { k: 'ok', t: days === 1 ? 'Back tomorrow' : `Back in ${days} days` };
  }
  function record(id, clean) {
    const all = recs(), r = all[id] || { lvl: 0, runs: 0 };
    r.runs++; r.lvl = clean ? Math.min(GAPS.length, r.lvl + 1) : 0;
    r.due = clean ? plusDays(GAPS[r.lvl - 1]) : today();
    all[id] = r; store.set('train', all);
  }
  function nextLine() { const all = recs(); return LINES.find(L => stateOf(L.id, all).k === 'due') || LINES.find(L => !all[L.id]); }

  /* ---------- session ---------- */
  let T = null;
  function start(id, mode) {
    const L = BYID[id]; if (!L) return;
    T = { L, mode, k: 0, sel: null, errs: 0, miss: 0, said: '', bad: false, done: false };
    render(); opponent(); scrollTo(0, 0);
  }
  function startMix() {
    const all = recs(), pool = LINES.filter(L => all[L.id]);
    const from = pool.filter(L => !T || L !== T.L); start((from.length ? from : pool)[Math.floor(Math.random() * (from.length || pool.length))].id, 'mix');
  }
  function opponent() {
    const me = T; if (me.k >= me.L.ms.length) return finish();
    if (me.L.ms[me.k].color === me.L.me) return;
    setTimeout(() => { if (T !== me) return; me.k++; if (me.k >= me.L.ms.length) finish(); else render(); }, 750);
  }
  function finish() { T.done = true; if (T.mode !== 'learn') record(T.L.id, T.errs === 0); render(); }
  function tryMove(m) {
    const want = T.L.ms[T.k];
    if (m.san === want.san) { T.said = want.note; T.bad = false; T.miss = 0; T.k++; render(); return opponent(); }
    T.errs++; T.miss++; T.bad = true;
    T.said = `${m.san} is not the move in this line. ${T.miss > 1 || T.mode === 'learn' ? 'The arrow shows the right one.' : 'Try again.'}`;
    render();
  }
  function tap(sq) {
    if (!T || T.done) return; const want = T.L.ms[T.k]; if (want.color !== T.L.me) return;
    const c = new Chess(want.before);
    if (T.sel) { const m = c.moves({ square: T.sel, verbose: true }).find(m => m.to === sq); if (m) { T.sel = null; return tryMove(m); } }
    const p = c.get(sq); T.sel = p && p.color === T.L.me && T.sel !== sq ? sq : null; render();
  }

  /* ---------- drawing ---------- */
  const say = (m, me) => esc(cap1(phrase(m, me, m.color === me ? 'you' : 'your opponent')));
  const numbered = ms => ms.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m.san).join(' ');
  function renderSession() {
    const { L, k, mode } = T, last = L.ms[k - 1], want = L.ms[k], mine = !T.done && want && want.color === L.me;
    const o = { hl: last ? [[last.from, '#f5d547'], [last.to, '#f5d547']] : [], arrows: [], sel: T.sel };
    if (T.sel) o.dots = new Chess(want.before).moves({ square: T.sel, verbose: true }).map(m => ({ to: m.to, cap: !!m.captured }));
    if (mine && (mode === 'learn' || T.miss > 1)) o.arrows.push([want.from, want.to, 'best']);
    let h, acts = '', c = 'var(--acc)';
    if (T.done) {
      c = T.errs ? 'var(--mis)' : 'var(--best)';
      h = `<p class="lead">${mode === 'learn' ? 'That’s the whole line.' : T.errs ? `Finished, with ${T.errs} wrong ${T.errs === 1 ? 'try' : 'tries'}.` : 'Perfect, every move from memory.'}</p>
        <p><b>What to do next in a real game:</b> ${esc(L.plan)}</p>
        ${mode === 'learn' ? '<p>Now play it again without the arrows.</p>' : `<p class="small mute">${T.errs ? 'It stays due today, so have another go.' : stateOf(L.id).t + '.'}</p>`}`;
      acts = mode === 'mix' ? btn('mix', 'Next position', true) : btn('test', mode === 'learn' ? 'Play it from memory' : 'Play it again', mode === 'learn' || T.errs);
      if (mode === 'test') { const n = nextLine(); if (n && n !== L) acts += btn('next', 'Next line', !T.errs); }
    } else {
      h = T.said ? `<p class="${T.bad ? 'verdict bad' : ''}">${T.bad ? '' : `<b>${mode === 'learn' ? '' : 'Correct. '}</b>`}${esc(T.said)}</p>` : '';
      if (mine && mode === 'learn') h = `${T.bad ? h : ''}<p class="lead">${last ? say(last, L.me) + '. ' : ''}Now ${esc(phrase(want, L.me, null))}.</p><p>${esc(want.note)}</p>`;
      else if (mine) h += `<p class="lead">${last ? say(last, L.me) + '. ' : ''}Your move.</p>`;
      else h += '<p class="mute">Your opponent is moving…</p>';
      if (mine && mode !== 'learn' && T.miss < 2) acts = btn('hint', 'Show me');
    }
    const title = mode === 'mix' && !T.done ? 'Mixed drill' : L.name;
    root.innerHTML = `<div class="rv"><div class="left"><svg id="tboard" class="bd" viewBox="0 0 320 320" role="img" aria-label="Training board">${boardSVG(k ? last.after : L.ms[0].before, o, L.me === 'b', 'th')}</svg></div>
      <div class="side"><div class="mc" style="border-left-color:${c}"><h3>${esc(title)} <span class="mute small">you are ${L.me === 'w' ? 'White' : 'Black'}</span></h3><div aria-live="polite">${h}</div>
      <div class="acts">${acts}${btn('home', 'Back to training')}</div></div><p class="small mute" style="margin:0">${esc(numbered(L.ms.slice(0, k)))}</p></div></div>`;
  }
  function lineRow(L, all) {
    const st = stateOf(L.id, all);
    return `<li><button type="button" data-line="${L.id}"><i class="side-${L.me}" aria-hidden="true"></i><span><span class="gname">${esc(L.name)}</span><span class="small mute">${L.me === 'w' ? 'White' : 'Black'}, ${esc(L.vs)}</span></span><span class="small st-${st.k}">${st.t}</span></button></li>`;
  }
  function renderHome() {
    const all = recs(), n = nextLine(), seen = LINES.filter(L => all[L.id]).length, due = LINES.filter(L => stateOf(L.id, all).k === 'due').length;
    const ms = mistakes(), open = ms.filter(x => !x.solved);
    const list = f => `<ul class="glist tl">${LINES.filter(f).map(L => lineRow(L, all)).join('')}</ul>`;
    root.innerHTML = `<h1 style="font-size:clamp(28px,5vw,40px)">Train</h1>
      <div class="card focus" style="margin-top:16px"><h2 class="h2">${n ? (all[n.id] ? 'Due today: ' : 'Learn next: ') + esc(n.name) : 'All lines are up to date'}</h2>
        <p>${n ? (all[n.id] ? `Play it from memory. ${due > 1 ? `${due} lines are due.` : ''}` : 'Follow the arrows once, then play it from memory.') : 'Use the mixed drill to keep them fresh.'}</p>
        <div class="row">${n ? btn('go', 'Start', true) : ''}${seen > 1 ? btn('mix', 'Mixed drill', !n) : ''}</div>
        ${seen > 1 ? '<p class="small mute">In the mixed drill you aren’t told which opening is coming, as in a real game.</p>' : ''}</div>
      <div class="grid2"><div><h2 class="h2">Start with these four</h2>${list(L => L.core)}
        <h2 class="h2" style="margin-top:24px">When they play something else</h2>${list(L => !L.core)}</div>
      <div style="display:grid;gap:16px"><div class="card"><h2 class="h2">Your own mistakes</h2>
        ${ms.length ? `<p class="small mute" style="margin:0">${open.length ? `${open.length} of ${ms.length} from your saved games still to solve.` : `All ${ms.length} solved.`}</p>
        <ul class="moments">${(open.length ? open : ms).slice(0, 6).map(x => `<li><button type="button" data-drill="${ms.indexOf(x)}"><i class="dot" style="background:var(--${x.cls === 'blunder' ? 'blu' : 'mis'})"></i><b>Move ${x.no}</b><span class="mute">vs ${esc(x.opp)}</span></button></li>`).join('')}</ul>`
        : '<p class="mute" style="margin:0">Analyse a game on the Games tab and your mistakes appear here as positions to solve.</p>'}</div>
      <div class="card"><h2 class="h2">Before every move</h2><ol class="chk"><li>What does their last move threaten?</li><li>What checks, captures and threats do I have?</li><li>After my move, what can they take for free?</li></ol></div></div></div>`;
  }
  function render() { T ? renderSession() : renderHome(); }

  root.addEventListener('click', e => {
    const bd = e.target.closest('#tboard'); if (bd) { const sq = squareAt(e, bd, T.L.me === 'b'); if (sq) tap(sq); return; }
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (b.dataset.line) return start(b.dataset.line, recs()[b.dataset.line] ? 'test' : 'learn');
    if (b.dataset.drill) return openDrill(mistakes()[+b.dataset.drill]);
    if (a === 'home') { T = null; render(); scrollTo(0, 0); }
    else if (a === 'mix') startMix();
    else if (a === 'test') start(T.L.id, 'test');
    else if (a === 'hint') { T.errs++; T.miss = 2; T.said = ''; render(); }
    else if (a === 'go' || a === 'next') { const n = nextLine(); if (n) start(n.id, recs()[n.id] ? 'test' : 'learn'); }
  });

  /* ---------- opening check for a real game ---------- */
  function openingCheck(g) {
    let hit = null;
    for (let i = 0; i < g.moves.length; i++) {
      const m = g.moves[i], no = Math.floor(i / 2) + 1;
      if (m.color === g.me) {
        const b = book.get(g.me + keyOf(m.before)); if (!b) break;
        hit = b.L;
        if (b.m.san !== m.san) return { id: b.L.id, ply: i + 1, text: `On move ${no} you played ${m.san}. Your ${b.L.name} line plays ${b.m.san} here. ${b.m.note}` };
      } else if (!known.has(g.me + keyOf(m.after))) return hit ? { id: hit.id, text: `You followed your lines until your opponent left them with ${m.san} on move ${no}.` } : null;
    }
    return hit ? { id: hit.id, text: `You played the whole ${hit.name} line correctly.` } : null;
  }
  return { render, openingCheck, open: id => start(id, recs()[id] ? 'test' : 'learn'), home: () => { T = null; } };
}
