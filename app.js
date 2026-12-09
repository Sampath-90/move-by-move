let Chess;
try { ({ Chess } = await import('https://cdn.jsdelivr.net/npm/chess.js@1.4.0/dist/esm/chess.js')); }
catch { ({ Chess } = await import('https://unpkg.com/chess.js@1.4.0/dist/esm/chess.js')); }
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('mbm.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mbm.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem('mbm.' + k); } catch {} }
};
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const DEPTH = { fast: { d: 11, t: 700 }, normal: { d: 13, t: 1300 }, deep: { d: 16, t: 3500 } };
const CLS = {
  best: { l: 'Best move', s: '★', c: 'var(--best)' }, excellent: { l: 'Excellent', s: '!', c: 'var(--exc)' },
  good: { l: 'Good', s: '✓', c: 'var(--good)' }, forced: { l: 'Only move', s: '□', c: 'var(--good)' },
  inaccuracy: { l: 'Inaccuracy', s: '?!', c: 'var(--ina)' }, mistake: { l: 'Mistake', s: '?', c: 'var(--mis)' },
  blunder: { l: 'Blunder', s: '??', c: 'var(--blu)' }
};
const BAD = new Set(['mistake', 'blunder']);
const KEEP = 5; // only the five most recent games are kept

/* ---------- engine ---------- */
const engine = {
  w: null, ready: null, q: Promise.resolve(), kind: '',
  start() {
    if (this.ready) return this.ready;
    const load = (url, ms) => new Promise((res, rej) => {
      let w; try { w = new Worker(URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(url)});`], { type: 'text/javascript' }))); } catch (e) { rej(e); return; }
      const to = setTimeout(() => { w.terminate(); rej(new Error('timeout')); }, ms);
      w.onmessage = e => { if (String(e.data).startsWith('uciok')) { clearTimeout(to); res(w); } };
      w.onerror = e => { clearTimeout(to); w.terminate(); rej(e); };
      w.postMessage('uci');
    });
    this.ready = load('https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js', 60000)
      .catch(() => load('https://unpkg.com/stockfish.js@10.0.2/stockfish.js', 60000))
      .then(w => { this.w = w; w.postMessage('setoption name Hash value 32'); w.postMessage('ucinewgame'); return w; });
    this.ready.catch(() => { this.ready = null; });
    return this.ready;
  },
  analyse(fen, d, t) {
    const job = this.q.then(() => this.start()).then(w => new Promise(res => {
      let last = null;
      w.onmessage = e => {
        const line = String(e.data);
        if (line.startsWith('info') && line.includes(' pv ')) {
          const m = line.match(/score (cp|mate) (-?\d+)/);
          if (m && !/ upperbound| lowerbound/.test(line)) last = { type: m[1], v: +m[2], pv: line.split(' pv ')[1].trim().split(/\s+/).slice(0, 10) };
        } else if (line.startsWith('bestmove')) {
          const bm = line.split(/\s+/)[1];
          if (!last) last = { type: 'cp', v: 0, pv: [bm] };
          if (last.pv[0] !== bm) last.pv = [bm];
          res(last);
        }
      };
      w.postMessage('position fen ' + fen);
      w.postMessage(`go depth ${d} movetime ${t}`);
    }));
    this.q = job.catch(() => {});
    return job;
  }
};

/* ---------- chess helpers ---------- */
const other = c => c === 'w' ? 'b' : 'w';
const stmOf = fen => fen.split(' ')[1];
function material(fen, color) {
  let s = 0; for (const row of new Chess(fen).board()) for (const p of row) if (p) s += (p.color === color ? 1 : -1) * VAL[p.type];
  return s;
}
function nonPawn(fen) { let s = 0; for (const row of new Chess(fen).board()) for (const p of row) if (p && p.type !== 'p') s += VAL[p.type]; return s; }
function playLine(fen, ucis, max = 10) {
  const c = new Chess(fen); const out = [];
  for (const u of ucis.slice(0, max)) {
    let m = null; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); } catch { m = null; }
    if (!m) break; out.push(m);
  }
  return out;
}
function fmtLine(fen, ms) {
  let n = +fen.split(' ')[5] || 1; const out = [];
  ms.forEach((m, k) => {
    if (m.color === 'w') out.push(n + '. ' + m.san);
    else { out.push(k === 0 ? n + '... ' + m.san : m.san); n++; }
  });
  return out.join(' ');
}
function quietMat(fen, ms, color, minK) {
  const mats = [material(fen, color)];
  for (const m of ms) mats.push(material(m.after, color));
  const n = Math.min(ms.length, 8); let best = null;
  for (let k = Math.min(minK, n); k <= n; k++) if (k === ms.length || !(ms[k].captured || ms[k].promotion)) best = mats[k];
  return best == null ? mats[n] : best;
}
function matWords(x) {
  if (x <= 1.5) return 'a pawn'; if (x <= 2.5) return 'two pawns'; if (x <= 3.5) return 'a piece';
  if (x <= 4.5) return 'a piece and a pawn'; if (x <= 5.5) return 'a rook’s worth of material';
  if (x <= 8.5) return `about ${Math.round(x)} points of material`; return 'a queen’s worth of material or more';
}
function hanging(fen, color) {
  const c = new Chess(fen); const out = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color !== color || VAL[p.type] < 3) continue;
    if (!c.isAttacked(p.square, other(color))) continue;
    const defended = c.isAttacked(p.square, color);
    let cheaper = false;
    try { const atk = c.attackers(p.square, other(color)).map(sq => c.get(sq).type); cheaper = atk.some(t => t !== 'k' && VAL[t] < VAL[p.type]); } catch {}
    if (!defended || cheaper) out.push(p);
  }
  return out;
}

/* ---------- evaluation maths ---------- */
const cpOf = e => e.mate != null ? (e.mate > 0 ? 10000 - e.mate * 10 : -10000 - e.mate * 10) : e.cp;
function winW(e) {
  const cp = cpOf(e);
  if (cp >= 9000) return 100; if (cp <= -9000) return 0;
  const x = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * x)) - 1);
}
function fmtEval(e) {
  if (e.over) return e.cp > 0 ? '1-0' : e.cp < 0 ? '0-1' : '½-½';
  if (e.mate != null) return (e.mate > 0 ? '' : '-') + 'M' + Math.abs(e.mate);
  const v = e.cp / 100; return (v > 0 ? '+' : '') + v.toFixed(1);
}
function fmtEvalFor(e, col) { return col === 'w' ? fmtEval(e) : fmtEval({ ...e, cp: e.cp == null ? null : -e.cp, mate: e.mate == null ? null : -e.mate }); }
async function evalFen(fen, dp) {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { cp: c.turn() === 'w' ? -10000 : 10000, mate: null, best: null, pv: [], over: 1 };
  if (c.isDraw() || c.isStalemate()) return { cp: 0, mate: null, best: null, pv: [], over: 1 };
  const r = await engine.analyse(fen, dp.d, dp.t);
  const s = stmOf(fen) === 'w' ? 1 : -1;
  return r.type === 'mate' ? { cp: null, mate: r.v * s, best: r.pv[0], pv: r.pv } : { cp: r.v * s, mate: null, best: r.pv[0], pv: r.pv };
}

/* ---------- game model ---------- */
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
function splitPgns(text) {
  return text.replace(/\r/g, '').split(/\n\s*\n(?=\[)/).map(s => s.trim()).filter(s => /\d\.\s*\S/.test(s) || /^\[/.test(s));
}
function parseGame(pgn, meta = {}) {
  const c = new Chess();
  c.loadPgn(pgn);
  const H = c.getHeaders ? c.getHeaders() : c.header();
  const hist = c.history({ verbose: true });
  if (!hist.length) throw new Error('No moves found in that PGN.');
  const fens = [hist[0].before, ...hist.map(m => m.after)];
  const link = meta.url || H.Link || '';
  const id = (link.match(/(\d{6,})/) || [])[1] || hash(hist.map(m => m.san).join(' ') + (H.Date || '') + (H.White || ''));
  const user = (store.get('user', '') || '').toLowerCase();
  let me = meta.me || (user && (H.Black || '').toLowerCase() === user ? 'b' : 'w');
  const saved = store.get('color.' + id, null); if (saved) me = saved;
  // clocks
  const clk = [...pgn.matchAll(/%clk\s+([\d:.]+)/g)].map(m => m[1].split(':').reduce((a, b) => a * 60 + +b, 0));
  const tc = (H.TimeControl || '').match(/^(\d+)(?:\+(\d+))?/);
  let spent = null;
  if (clk.length === hist.length && tc) {
    const base = +tc[1], inc = +(tc[2] || 0); const last = { w: base, b: base };
    spent = hist.map((m, i) => { const s = Math.max(0, last[m.color] - clk[i] + inc); last[m.color] = clk[i]; return s; });
  }
  return {
    id, pgn, H, moves: hist, fens, me, spent, url: link,
    tclass: meta.tclass || classOf(H.TimeControl), end: meta.end || dateOf(H),
    evals: new Array(fens.length).fill(null), info: [], done: false
  };
}
function classOf(tc) {
  const m = (tc || '').match(/^(\d+)(?:\+(\d+))?/); if (!m) return (tc || '').includes('/') ? 'daily' : '';
  const t = +m[1] + 40 * +(m[2] || 0); return t < 180 ? 'bullet' : t < 600 ? 'blitz' : t < 86400 ? 'rapid' : 'daily';
}
function dateOf(H) { const d = (H.UTCDate || H.Date || '').replace(/\./g, '-'); const t = Date.parse(d + 'T' + (H.UTCTime || H.EndTime || '00:00:00').slice(0, 8) + 'Z'); return isNaN(t) ? Date.now() : t; }
function resultFor(g) {
  const r = g.H.Result; if (r === '1/2-1/2') return 'd'; if (r === '1-0') return g.me === 'w' ? 'w' : 'l'; if (r === '0-1') return g.me === 'b' ? 'w' : 'l'; return '';
}
function phaseOf(g, i) { if (nonPawn(g.fens[i]) <= 26) return 'endgame'; return i < 20 ? 'opening' : 'middlegame'; }

/* ---------- per-move judgement ---------- */
function judge(g, i) {
  const a = g.evals[i], b = g.evals[i + 1]; if (!a || !b) return null;
  const mv = g.moves[i], col = mv.color, sg = col === 'w' ? 1 : -1;
  const wa = winW(a), wb = winW(b);
  const before = col === 'w' ? wa : 100 - wa, after = col === 'w' ? wb : 100 - wb;
  const loss = Math.max(0, before - after);
  const uci = mv.from + mv.to + (mv.promotion || '');
  const isBest = a.best === uci;
  const legal = new Chess(g.fens[i]).moves().length;
  let cls = legal === 1 ? 'forced' : isBest ? 'best' : loss >= 30 ? 'blunder' : loss >= 20 ? 'mistake' : loss >= 10 ? 'inaccuracy' : loss < 2 ? 'excellent' : 'good';
  const hadMate = a.mate != null && Math.sign(a.mate) === sg;
  const keepsMate = (b.mate != null && Math.sign(b.mate) === sg) || (b.over && b.cp * sg > 0);
  const allows = b.mate != null && Math.sign(b.mate) === -sg && !(a.mate != null && Math.sign(a.mate) === -sg);
  if (hadMate && !keepsMate && !isBest && !BAD.has(cls) && legal > 1) cls = 'mistake';
  if (allows && legal > 1) cls = 'blunder';
  const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
  // material lines
  const fen = g.fens[i];
  const bestMs = a.pv && a.pv.length ? playLine(fen, a.pv, 10) : [];
  const replyMs = b.pv && b.pv.length ? playLine(g.fens[i + 1], b.pv, 9) : [];
  const m0 = material(fen, col);
  const mA = quietMat(fen, [mv, ...replyMs], col, replyMs.length ? 2 : 1);
  const mB = bestMs.length ? quietMat(fen, bestMs, col, 1) : m0;
  const motifs = [];
  const drop = m0 - mA, gain = mB - m0;
  if (hadMate && !keepsMate && !isBest) motifs.push('missedMate');
  else if (allows) motifs.push('allowedMate');
  if (drop >= 2 && loss >= 10 && !allows) motifs.push('hung');
  if (!isBest && gain >= 2 && gain - (mA - m0) >= 2 && loss >= 10 && !motifs.includes('missedMate')) motifs.push('missedWin');
  const sp = g.spent ? g.spent[i] : null;
  if (BAD.has(cls) && sp != null && sp < 5) motifs.push('rushed');
  return { cls, loss, acc, isBest, uci, a, b, bestMs, replyMs, drop, gain, motifs, sp, phase: phaseOf(g, i) };
}

function words(g, col) {
  const mine = col === g.me;
  return mine ? { S: 'You', s: 'you', P: 'your', O: 'your opponent', OP: 'Your opponent', op: 'their' }
    : { S: 'Your opponent', s: 'they', P: 'their', O: 'you', OP: 'You', op: 'your' };
}
function explain(g, i, J) {
  const mv = g.moves[i], W = words(g, mv.color), fen = g.fens[i], out = [];
  const bestTxt = J.bestMs.length ? fmtLine(fen, J.bestMs.slice(0, 1)) : '';
  const bestLine = J.bestMs.length ? fmtLine(fen, J.bestMs.slice(0, 6)) : '';
  const replyLine = J.replyMs.length ? fmtLine(g.fens[i + 1], J.replyMs.slice(0, 5)) : '';
  const mine = mv.color === g.me;
  if (J.cls === 'best') out.push(mine ? 'That’s the engine’s top choice.' : 'Your opponent found the strongest move.');
  else if (J.cls === 'forced') out.push('This was the only legal move.');
  if (J.motifs.includes('missedMate')) out.push(`${W.S} had checkmate in ${Math.abs(J.a.mate)}: <span class="ln">${esc(bestLine)}</span>.`);
  if (J.motifs.includes('allowedMate')) out.push(`This allows checkmate in ${Math.abs(J.b.mate)}: <span class="ln">${esc(replyLine)}</span>.`);
  if (J.motifs.includes('hung')) {
    const caps = J.replyMs.slice(0, 8).map((m, k) => ({ m, k })).filter(o => o.m.captured && o.m.color !== mv.color && !(J.replyMs[o.k + 1] && J.replyMs[o.k + 1].to === o.m.to && J.replyMs[o.k + 1].captured)).sort((x, y) => VAL[y.m.captured] - VAL[x.m.captured] || x.k - y.k);
    const cap = caps[0] && caps[0].m;
    if (cap) {
      const justMoved = cap.to === mv.to && caps[0].k === 0;
      const lead = caps[0].k === 0 ? `${esc(fmtLine(g.fens[i + 1], [cap]))} ` : `After <span class="ln">${esc(fmtLine(g.fens[i + 1], J.replyMs.slice(0, caps[0].k + 1)))}</span>, ${W.O} `;
      out.push(`${lead}wins ${W.P} ${NAME[cap.captured]}${justMoved ? ', the piece ' + W.s + ' just moved' : ' on ' + cap.to}. Net, ${W.s} lose ${matWords(J.drop)}.`);
    } else out.push(`After <span class="ln">${esc(replyLine)}</span>, ${W.s} lose ${matWords(J.drop)}.`);
  }
  if (J.motifs.includes('missedWin')) {
    const prev = i > 0 ? g.info[i - 1] : null;
    out.push(`${W.S} missed <span class="ln">${esc(bestTxt)}</span>, which wins ${matWords(J.gain)}.` + (prev && BAD.has(prev.cls) ? ` ${W.P === 'your' ? 'Your opponent’s' : 'Your'} last move left that chance.` : ''));
  }
  if (!J.isBest && J.cls !== 'forced' && bestTxt) {
    const named = out.some(s => s.includes(esc(bestTxt)));
    if (['inaccuracy', 'mistake', 'blunder'].includes(J.cls)) {
      if (!named) out.push(`Better was <span class="ln">${esc(bestTxt)}</span>.`);
      if (!J.motifs.some(m => m !== 'rushed') && replyLine) out.push(`After ${esc(mv.san)}, ${W.O} can answer <span class="ln">${esc(replyLine)}</span>, and ${W.P} evaluation goes from ${fmtEvalFor(J.a, mv.color)} to ${fmtEvalFor(J.b, mv.color)}.`);
    } else if (!named) out.push(`${esc(bestTxt)} was ${J.cls === 'excellent' ? 'a touch' : 'slightly'} more precise.`);
  }
  if (!J.isBest && J.cls !== 'best' && !J.motifs.includes('hung') && !J.motifs.includes('allowedMate')) {
    const h = hanging(g.fens[i + 1], mv.color).filter(p => p.square !== (J.replyMs[0] || {}).to);
    if (h.length && J.loss >= 5) out.push(`Watch out: ${W.P} ${NAME[h[0].type]} on ${h[0].square} is attacked and not safely defended.`);
  }
  if (i > 0 && mine && g.info[i - 1] && BAD.has(g.info[i - 1].cls) && !J.isBest && J.loss >= 5 && !out.some(s => s.includes('missed')))
    out.push(`Your opponent’s previous move was a ${g.info[i - 1].cls}; ${esc(bestTxt)} was the way to punish it.`);
  if (J.sp != null) {
    if (J.motifs.includes('rushed')) out.push(`Played in ${fmtTime(J.sp)}. A 10-second check of checks, captures and threats would likely have caught this.`);
    else out.push(`<span class="small mute">Time used: ${fmtTime(J.sp)}.</span>`);
  }
  return { out, bestLine };
}
function fmtTime(s) { s = Math.round(s); return s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + (s % 60) + 's'; }

/* ---------- state ---------- */
const S = { g: null, ply: 0, line: null, token: 0, list: [], seen: new Set() };

/* ---------- board ---------- */
function sqXY(sq, flip) { const f = sq.charCodeAt(0) - 97, r = 8 - +sq[1]; return flip ? [(7 - f) * 40, (7 - r) * 40] : [f * 40, r * 40]; }
function drawBoard(fen, hl, arrows, badge) {
  const flip = S.g && S.g.me === 'b'; const c = new Chess(fen); let s = '';
  s += '<defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) s += `<rect x="${f * 40}" y="${r * 40}" width="40" height="40" fill="${(r + f) % 2 ? 'var(--dk)' : 'var(--lt)'}"/>`;
  for (const [sq, col] of hl) { const [x, y] = sqXY(sq, flip); s += `<rect x="${x}" y="${y}" width="40" height="40" fill="${col}" opacity=".5"/>`; }
  for (const row of c.board()) for (const p of row) if (p) { const [x, y] = sqXY(p.square, flip); s += `<use href="#${p.color}${p.type}" x="${x}" y="${y}"/>`; }
  for (let k = 0; k < 8; k++) {
    const file = String.fromCharCode(97 + (flip ? 7 - k : k)), rank = flip ? k + 1 : 8 - k;
    s += `<text x="${k * 40 + 37.5}" y="317.5" font-size="8.5" font-weight="700" text-anchor="end" fill="${k % 2 ? 'var(--dk)' : 'var(--lt)'}">${file}</text>`;
    s += `<text x="2" y="${k * 40 + 10}" font-size="8.5" font-weight="700" fill="${k % 2 ? 'var(--lt)' : 'var(--dk)'}">${rank}</text>`;
  }
  for (const [from, to, col] of arrows) {
    const [x1, y1] = sqXY(from, flip), [x2, y2] = sqXY(to, flip);
    const ax = x1 + 20, ay = y1 + 20, bx = x2 + 20, by = y2 + 20, L = Math.hypot(bx - ax, by - ay) || 1;
    s += `<line x1="${ax}" y1="${ay}" x2="${bx - (bx - ax) / L * 10}" y2="${by - (by - ay) / L * 10}" stroke="${col}" stroke-width="7" stroke-linecap="round" opacity=".82" marker-end="url(#ah)"/>`;
  }
  if (badge) { const [x, y] = sqXY(badge.sq, flip); s += `<circle cx="${x + 34}" cy="${y + 6}" r="8" fill="${badge.c}" stroke="#fff" stroke-width="1.5"/><text x="${x + 34}" y="${y + 9.2}" font-size="${badge.s.length > 1 ? 8 : 9.5}" font-weight="800" text-anchor="middle" fill="#fff" font-family="Manrope,sans-serif">${esc(badge.s)}</text>`; }
  $('#board').innerHTML = s;
}

/* ---------- review render ---------- */
function render() {
  const g = S.g; if (!g) return;
  let fen, hl = [], arrows = [], badge = null, ev;
  if (S.line) {
    const L = S.line, m = L.ms[L.k - 1];
    fen = L.k ? m.after : g.fens[L.base];
    if (m) { hl = [[m.from, 'var(--best)'], [m.to, 'var(--best)']]; }
    ev = g.evals[L.base];
  } else {
    fen = g.fens[S.ply]; ev = g.evals[S.ply];
    if (S.ply > 0) {
      const mv = g.moves[S.ply - 1], J = g.info[S.ply - 1];
      const col = J ? CLS[J.cls].c : 'var(--acc)';
      hl = [[mv.from, col], [mv.to, col]];
      if (J) {
        badge = { sq: mv.to, s: CLS[J.cls].s, c: CLS[J.cls].c };
        if (!J.isBest && J.a.best && J.cls !== 'forced') arrows.push([J.a.best.slice(0, 2), J.a.best.slice(2, 4), '#16a37f']);
      }
    }
  }
  drawBoard(fen, hl, arrows, badge);
  const bar = $('#ebar'); bar.classList.toggle('flip', g.me === 'b');
  bar.firstElementChild.style.height = (ev ? winW(ev) : 50) + '%';
  bar.title = ev ? fmtEval(ev) : '';
  renderCard(); renderList(); drawGraph();
}
function renderCard() {
  const g = S.g, el = $('#mc');
  if (S.line) {
    const L = S.line;
    el.style.borderLeftColor = 'var(--best)';
    el.innerHTML = `<h3>Best line <span class="mute small">move ${L.k} of ${L.ms.length}</span></h3><p class="ln">${esc(fmtLine(L.ms[0].before, L.ms))}</p><p class="small mute">Step through it with the arrows.</p><div class="acts"><button class="btn" data-a="exit">Back to the game</button></div>`;
    return;
  }
  if (S.ply === 0) {
    el.style.borderLeftColor = 'var(--acc)';
    el.innerHTML = `<h3>Start position</h3><p>Press <b>Next mistake</b> to jump straight to the moments that cost you, or step through with the arrows. Swipe the board left or right on a phone.</p>`;
    return;
  }
  const i = S.ply - 1, mv = g.moves[i], J = g.info[i];
  const no = Math.floor(i / 2) + 1, label = `${no}${mv.color === 'w' ? '.' : '...'} ${mv.san}`;
  const who = mv.color === g.me ? 'You' : 'Opponent';
  if (!J) { el.style.borderLeftColor = 'var(--line)'; el.innerHTML = `<h3>${esc(label)} <span class="small mute">${who}</span></h3><p class="mute">Still analysing this move…</p>`; return; }
  const C = CLS[J.cls], X = explain(g, i, J);
  el.style.borderLeftColor = C.c;
  el.innerHTML = `<h3>${esc(label)} <span class="tag" style="background:${C.c}">${C.l}</span><span class="small mute">${who} · eval ${fmtEval(J.b)}</span></h3>` +
    X.out.map(s => `<p>${s}</p>`).join('') +
    (!J.isBest && X.bestLine && J.cls !== 'forced' ? `<p class="small mute">Best line: ${esc(X.bestLine)}</p><div class="acts"><button class="btn" data-a="line">Play the best line</button></div>` : '');
}
function renderList() {
  const g = S.g; let h = '<table><tbody>';
  for (let i = 0; i < g.moves.length; i += 2) {
    h += `<tr><td class="n">${i / 2 + 1}.</td>`;
    for (const k of [i, i + 1]) {
      const m = g.moves[k]; if (!m) { h += '<td></td>'; continue; }
      const J = g.info[k], C = J && CLS[J.cls];
      const sym = J && !['good', 'excellent', 'forced'].includes(J.cls) ? `<span class="sym" style="color:${C.c}">${esc(C.s)}</span>` : '';
      h += `<td><button data-p="${k + 1}" class="${S.ply === k + 1 && !S.line ? 'cur' : ''}">${esc(m.san)}${sym}</button></td>`;
    }
    h += '</tr>';
  }
  const ml = $('#ml'); ml.innerHTML = h + '</tbody></table>';
  const cur = ml.querySelector('.cur');
  if (cur) { const t = cur.offsetTop - ml.clientHeight / 2; ml.scrollTop = Math.max(0, t); }
}
function drawGraph() {
  const g = S.g, svg = $('#graph svg'), W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const N = g.fens.length - 1 || 1, X = i => i / N * W, Y = e => (1 - winW(e) / 100) * H;
  let pts = [], dots = '';
  g.evals.forEach((e, i) => { if (e) pts.push([X(i), Y(e)]); });
  let s = `<line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#ffffff33"/>`;
  if (pts.length > 1) s += `<path d="M${pts[0][0]},${H} ${pts.map(p => 'L' + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')} L${pts[pts.length - 1][0]},${H}Z" fill="#eef1f4"/>`;
  g.info.forEach((J, i) => { if (J && BAD.has(J.cls)) dots += `<circle cx="${X(i + 1)}" cy="${Y(J.b)}" r="${g.moves[i].color === g.me ? 5 : 3.5}" fill="${CLS[J.cls].c}" stroke="#fff" stroke-width="${g.moves[i].color === g.me ? 1.5 : 0}"/>`; });
  const cx = X(S.line ? S.line.base : S.ply);
  s += `<line x1="${cx}" y1="0" x2="${cx}" y2="${H}" stroke="var(--acc)" stroke-width="2"/>` + dots;
  if (g.me === 'b') s = `<g transform="translate(0 ${H}) scale(1 -1)">${s}</g>`;
  svg.innerHTML = s;
}
const graphRO = new ResizeObserver(() => S.g && drawGraph()); graphRO.observe($('#graph'));

function renderHead() {
  const g = S.g, H = g.H;
  const p = (c) => `<span class="pl"><i style="background:${c === 'w' ? '#fff' : '#222'}"></i>${esc(c === 'w' ? H.White : H.Black)} <span class="mute small">${esc(c === 'w' ? H.WhiteElo || '' : H.BlackElo || '')}</span>${g.me === c ? ' <span class="small" style="color:var(--acc)">you</span>' : ''}</span>`;
  $('#ghead').innerHTML = `<div style="display:grid;gap:2px">${p('w')}${p('b')}</div><div style="text-align:right"><b>${esc(H.Result || '')}</b><div class="small mute">${esc(H.Termination || '')}</div><button class="btn small" data-a="swap" style="min-height:36px;margin-top:4px">I was ${g.me === 'w' ? 'Black' : 'White'}</button></div>`;
}
function summarise(g) {
  const side = c => {
    const r = { n: 0, acc: 0, cnt: {}, phase: { opening: 0, middlegame: 0, endgame: 0 }, motifs: {} };
    g.info.forEach((J, i) => {
      if (!J || g.moves[i].color !== c) return;
      r.n++; r.acc += J.acc; r.cnt[J.cls] = (r.cnt[J.cls] || 0) + 1;
      if (BAD.has(J.cls)) { r.phase[J.phase]++; J.motifs.forEach(m => r.motifs[m] = (r.motifs[m] || 0) + 1); }
    });
    r.acc = r.n ? r.acc / r.n : 0; return r;
  };
  return { me: side(g.me), opp: side(other(g.me)) };
}
function renderSummary() {
  const g = S.g, box = $('#sumBox');
  if (!g.done) { box.innerHTML = `<h2 class="h2">Summary</h2><p class="mute">Appears when the analysis finishes. You can review moves already graded meanwhile.</p>`; return; }
  const sm = summarise(g), rows = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];
  let h = `<h2 class="h2">Summary</h2><div class="sum"><span></span><span class="hd n">You</span><span class="hd n">Opponent</span>
  <span class="k">Accuracy</span><span class="n big">${sm.me.acc.toFixed(0)}</span><span class="n big mute">${sm.opp.acc.toFixed(0)}</span>`;
  for (const k of rows) h += `<span class="k"><i class="dot" style="background:${CLS[k].c}"></i>${CLS[k].l}</span><span class="n">${sm.me.cnt[k] || 0}</span><span class="n mute">${sm.opp.cnt[k] || 0}</span>`;
  h += '</div>';
  const key = g.info.map((J, i) => ({ J, i })).filter(o => o.J && BAD.has(o.J.cls) && g.moves[o.i].color === g.me);
  const ML = { hung: 'lost material', missedWin: 'missed a win of material', missedMate: 'missed mate', allowedMate: 'allowed mate', rushed: 'played fast' };
  h += key.length ? `<h3 style="margin-top:16px;font-size:16px">Your key moments</h3><ul class="moments">` + key.map(o => {
    const m = g.moves[o.i];
    return `<li><button data-p="${o.i + 1}"><i class="dot" style="background:${CLS[o.J.cls].c}"></i><b>${Math.floor(o.i / 2) + 1}${m.color === 'w' ? '.' : '...'} ${esc(m.san)}</b><span class="mute">${CLS[o.J.cls].l}${o.J.motifs.length ? ' · ' + o.J.motifs.map(x => ML[x]).join(', ') : ''}</span></button></li>`;
  }).join('') + '</ul>' : `<p style="margin-top:12px">No mistakes or blunders from you in this game. Nicely played.</p>`;
  box.innerHTML = h;
}

/* ---------- analysis run ---------- */
async function runAnalysis(g) {
  const tok = ++S.token, dk = store.get('depth', 'normal'), dp = DEPTH[dk] || DEPTH.normal;
  const cached = store.get('an.' + g.id, null);
  if (cached && cached.ev && cached.ev.length === g.fens.length && (cached.dk === dk || cached.dk === 'deep' || (cached.dk === 'normal' && dk === 'fast'))) cached.ev.forEach((e, i) => g.evals[i] = e);
  const total = g.fens.length; const txt = $('#anaTxt'), bar = $('#anaBar');
  $('#anaBox').hidden = false;
  const upd = () => { for (let i = 0; i < g.moves.length; i++) if (!g.info[i] && g.evals[i] && g.evals[i + 1]) g.info[i] = judge(g, i); };
  upd();
  let n = g.evals.filter(Boolean).length;
  if (n < total) {
    txt.textContent = 'Loading the engine (about 1.5 MB, once)…';
    try { await engine.start(); } catch { txt.textContent = 'The engine could not start in this browser. Try another browser, or reload the page.'; return; }
  }
  for (let i = 0; i < total; i++) {
    if (tok !== S.token) return;
    if (g.evals[i]) continue;
    g.evals[i] = await evalFen(g.fens[i], dp);
    n++; bar.style.width = (n / total * 100) + '%';
    txt.textContent = `Analysing position ${n} of ${total}…`;
    const before = g.info.length; upd();
    if (S.g === g && (i === S.ply || i === S.ply - 1 || n % 6 === 0)) render(); else if (S.g === g && g.info.length !== before) renderList();
  }
  if (tok !== S.token) return;
  upd(); g.done = true; bar.style.width = '100%';
  txt.textContent = `Analysis complete · depth ${dp.d} · ${total - 1} moves`;
  setTimeout(() => { if (S.g === g) $('#anaBox').hidden = true; }, 1600);
  saveGame(g, dk); render(); renderSummary();
}
function saveGame(g, dk) {
  const ev = g.evals.map(e => ({ cp: e.cp, mate: e.mate, best: e.best, pv: (e.pv || []).slice(0, 8), over: e.over }));
  const sm = summarise(g).me;
  const stats = store.get('stats', {});
  stats[g.id] = {
    id: g.id, end: g.end, tclass: g.tclass, me: g.me, res: resultFor(g), acc: Math.round(sm.acc * 10) / 10,
    opp: g.me === 'w' ? g.H.Black : g.H.White, oppElo: g.me === 'w' ? g.H.BlackElo : g.H.WhiteElo, myElo: g.me === 'w' ? g.H.WhiteElo : g.H.BlackElo,
    cnt: sm.cnt, phase: sm.phase, motifs: sm.motifs, n: sm.n, pgn: g.pgn
  };
  const ids = Object.values(stats).sort((a, b) => b.end - a.end).map(s => s.id);
  for (const old of ids.slice(KEEP)) { delete stats[old]; store.del('an.' + old); store.del('color.' + old); }
  if (stats[g.id]) store.set('an.' + g.id, { dk, ev });
  store.set('stats', stats);
  renderGames();
}

function openGame(g) {
  S.g = g; S.ply = 0; S.line = null;
  $('#noGame').hidden = true; $('#rv').hidden = false;
  renderHead(); renderSummary(); render();
  location.hash = 'review'; show('review');
  runAnalysis(g);
}

/* ---------- navigation ---------- */
function go(p) { S.line = null; S.ply = Math.max(0, Math.min(S.g.fens.length - 1, p)); render(); }
function act(a) {
  const g = S.g; if (!g) return;
  if (S.line) {
    const L = S.line;
    if (a === 'next') L.k = Math.min(L.ms.length, L.k + 1); else if (a === 'prev') L.k = Math.max(0, L.k - 1);
    else if (a === 'first') L.k = 0; else if (a === 'last') L.k = L.ms.length; else { S.line = null; if (a !== 'exit') return act(a); }
    render(); return;
  }
  if (a === 'next') go(S.ply + 1); else if (a === 'prev') go(S.ply - 1); else if (a === 'first') go(0); else if (a === 'last') go(g.fens.length - 1);
  else if (a === 'mistake') {
    const find = from => g.info.findIndex((J, i) => i >= from && J && BAD.has(J.cls) && g.moves[i].color === g.me);
    let i = find(S.ply); if (i < 0) i = find(0);
    if (i < 0) { $('#mc').insertAdjacentHTML('beforeend', `<p class="small mute">${g.done ? 'No mistakes or blunders by you in this game.' : 'None found yet; analysis is still running.'}</p>`); return; }
    go(i + 1);
  } else if (a === 'line') {
    const J = g.info[S.ply - 1]; if (!J || !J.bestMs.length) return;
    S.line = { base: S.ply - 1, ms: J.bestMs.slice(0, 8), k: 1 }; render();
  } else if (a === 'swap') {
    g.me = other(g.me); store.set('color.' + g.id, g.me); renderHead(); render(); if (g.done) { saveGame(g, store.get('depth', 'normal')); renderSummary(); }
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-p]'); if (!b || !S.g) return;
  if (!b.closest('#v-review')) return;
  if (b.dataset.p) go(+b.dataset.p); else act(b.dataset.a);
});
document.addEventListener('keydown', e => {
  if (!S.g || !$('#v-review').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last' }[e.key];
  if (k) { e.preventDefault(); act(k); }
});
{ let x0 = null, y0 = null; const b = $('#board');
  b.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  b.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? 'next' : 'prev'); });
}
$('#graph').addEventListener('click', e => { if (!S.g) return; const r = e.currentTarget.getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * (S.g.fens.length - 1))); });

/* ---------- games list ---------- */
function fmtDate(t) { return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); }
function renderGames() {
  const tc = $('#tclass').value, stats = store.get('stats', {});
  const list = visible();
  $('#glist').innerHTML = list.map((x, k) => {
    const st = stats[x.id];
    return `<li><button data-k="${S.list.indexOf(x)}"><span class="res ${x.res}">${x.res === 'w' ? 'W' : x.res === 'l' ? 'L' : '½'}</span>
    <span><span class="gname">vs ${esc(x.opp)} <span class="mute">(${esc(x.oppElo)})</span></span><span class="small mute">${esc(x.tclass)} · ${fmtDate(x.end)} · ${x.me === 'w' ? 'White' : 'Black'}</span></span>
    <span class="gacc">${st ? `<b>${Math.round(st.acc)}</b>accuracy` : k === 0 ? '<b style="color:var(--acc)">Analyse</b>latest' : 'not analysed'}</span></button></li>`;
  }).join('') || (S.list.length ? '<li class="mute">No games of that type in the last two months.</li>' : '');
}
$('#glist').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const x = S.list[+b.dataset.k];
  try { openGame(parseGame(x.pgn, x)); } catch (err) { $('#fetchNote').textContent = 'Could not read that game: ' + err.message; }
});
async function getJSON(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
  try { const r = await fetch(url, { signal: ctl.signal, cache: 'no-cache' }); if (r.status === 404) throw Object.assign(new Error('nf'), { nf: 1 }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
const fmtClock = t => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
async function loadGames(user, quiet) {
  const note = $('#fetchNote'), st = $('#status');
  if (!quiet) note.textContent = 'Loading your games…';
  try {
    const u = encodeURIComponent(user.toLowerCase());
    const arch = (await getJSON(`https://api.chess.com/pub/player/${u}/games/archives`)).archives || [];
    let games = [];
    for (const url of arch.slice(-2).reverse()) { const j = await getJSON(url); games = games.concat((j.games || []).filter(x => x.rules === 'chess' && x.pgn)); if (games.length >= 25) break; }
    S.list = games.sort((a, b) => b.end_time - a.end_time).slice(0, 40).map(x => {
      const me = x.white.username.toLowerCase() === user.toLowerCase() ? 'w' : 'b', you = me === 'w' ? x.white : x.black, them = me === 'w' ? x.black : x.white;
      const res = you.result === 'win' ? 'w' : /agreed|repetition|stalemate|insufficient|50move|timevsinsufficient/.test(you.result) ? 'd' : 'l';
      return { pgn: x.pgn, url: x.url, me, res, opp: them.username, oppElo: them.rating, tclass: x.time_class, end: x.end_time * 1000, id: (x.url.match(/(\d{6,})/) || [])[1] };
    });
    note.textContent = S.list.length ? '' : 'No games found in the last two months.';
    st.textContent = `Checking chess.com for new games every minute while this page is open · last checked ${fmtClock(Date.now())}`;
    renderGames(); autoReview();
  } catch (err) {
    if (err.nf) { note.textContent = `chess.com has no player called “${user}”. Check the spelling.`; return; }
    st.textContent = `Couldn’t reach chess.com at ${fmtClock(Date.now())}. Trying again in a minute.`;
    if (!quiet) note.textContent = '';
  }
}
function visible() { const tc = $('#tclass').value; return S.list.filter(x => tc === 'all' || x.tclass === tc).slice(0, KEEP); }
function autoReview() {
  const newest = visible()[0]; if (!newest || store.get('stats', {})[newest.id] || S.seen.has(newest.id)) return;
  S.seen.add(newest.id);
  const onReview = $('#v-review').classList.contains('on') && S.g && !S.g.done;
  const busy = $('#v-review').classList.contains('on') && S.g;
  if (S.g && S.g.id === newest.id) return;
  if (!busy || (!onReview && S.g.done && S.ply === 0)) { try { openGame(parseGame(newest.pgn, newest)); } catch {} }
  else toast(newest);
}
function toast(x) {
  const t = $('#toast'); t.hidden = false;
  t.innerHTML = `<span>New game vs <b>${esc(x.opp)}</b> is ready</span><button class="btn pri" type="button" id="toastGo">Review it</button><button class="btn" type="button" id="toastX" aria-label="Dismiss">✕</button>`;
  $('#toastGo').onclick = () => { t.hidden = true; try { openGame(parseGame(x.pgn, x)); } catch {} };
  $('#toastX').onclick = () => { t.hidden = true; };
}
function poll() { const u = store.get('user', ''); if (u && document.visibilityState === 'visible') loadGames(u, true); }
setInterval(poll, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll(); });
$('#uform').addEventListener('submit', e => {
  e.preventDefault(); const u = $('#uname').value.trim(); if (!u) return;
  if (u.toLowerCase() !== (store.get('user', '') || '').toLowerCase()) { const st = store.get('stats', {}); Object.keys(st).forEach(id => { store.del('an.' + id); store.del('color.' + id); }); store.del('stats'); }
  store.set('user', u); S.seen.clear(); loadGames(u);
});
$('#tclass').addEventListener('change', () => { store.set('tclass', $('#tclass').value); renderGames(); });

/* ---------- paste / upload ---------- */
function fromText(text) {
  const parts = splitPgns(text); const note = $('#fetchNote');
  if (!parts.length) { note.textContent = 'That doesn’t look like a PGN. It should contain moves like “1. e4 e5 2. Nf3”.'; return; }
  if (parts.length === 1) { try { openGame(parseGame(parts[0])); } catch (err) { note.textContent = 'Could not read that PGN: ' + (err.message || err); } return; }
  const user = (store.get('user', '') || '').toLowerCase(); const out = [];
  for (const p of parts) {
    try { const g = parseGame(p); out.push({ pgn: p, url: g.url, me: g.me, res: resultFor(g), opp: g.me === 'w' ? g.H.Black : g.H.White, oppElo: (g.me === 'w' ? g.H.BlackElo : g.H.WhiteElo) || '', tclass: g.tclass, end: g.end, id: g.id }); } catch {}
  }
  S.list = out.sort((a, b) => b.end - a.end); renderGames();
  note.textContent = `Loaded ${out.length} games from the file${user ? '' : '. Enter your username above so the page knows which side you played'}. Tap one to analyse it.`;
}
$('#pgnGo').addEventListener('click', () => fromText($('#pgnIn').value));

/* ---------- progress ---------- */
function renderProgress() {
  const all = Object.values(store.get('stats', {})).sort((a, b) => a.end - b.end);
  const body = $('#pBody');
  if (!all.length) { body.innerHTML = `<div class="card empty" style="margin-top:16px"><h2 class="h2">Nothing analysed yet</h2><p class="mute">Every game you analyse here is added to this page, so you can see which kinds of mistakes keep costing you points.</p><a class="btn pri" href="#games" style="display:inline-flex;align-items:center;text-decoration:none">Analyse a game</a></div>`; return; }
  const n = all.length, sum = f => all.reduce((s, x) => s + f(x), 0);
  const acc = sum(x => x.acc) / n, bl = sum(x => x.cnt.blunder || 0) / n, mi = sum(x => x.cnt.mistake || 0) / n, wins = all.filter(x => x.res === 'w').length;
  const ph = { opening: 0, middlegame: 0, endgame: 0 }, mo = { hung: 0, missedWin: 0, missedMate: 0, allowedMate: 0, rushed: 0 };
  all.forEach(x => { for (const k in ph) ph[k] += x.phase[k] || 0; for (const k in mo) mo[k] += (x.motifs || {})[k] || 0; });
  const errs = Object.values(ph).reduce((a, b) => a + b, 0) || 1;
  const bars = (obj, labels, col) => { const mx = Math.max(1, ...Object.values(obj)); return `<div class="bars">` + Object.keys(labels).map(k => `<div class="bar"><span>${labels[k]}</span><span class="t"><div style="width:${obj[k] / mx * 100}%;background:${col}"></div></span><span class="v">${obj[k]}</span></div>`).join('') + '</div>'; };
  const ML = { hung: 'Left material hanging', missedWin: 'Missed winning material', missedMate: 'Missed a checkmate', allowedMate: 'Allowed a checkmate', rushed: 'Errors in under 5s' };
  const ADV = {
    hung: ['Stop leaving pieces en prise', 'Most of your lost points come from pieces that can simply be taken. Before you press a move, ask one question: after this, what can my opponent capture, and is every piece I touch still protected? This single habit is the biggest step from 900 to 1200.'],
    missedWin: ['Punish free material', 'Your opponents often hang pieces and the chance slips by. Start every move by looking at what their last move left undefended, and check all captures before anything else. Ten minutes of daily puzzles sharpens this fast.'],
    missedMate: ['Look at every check', 'You had checkmates on the board and missed them. When the enemy king has few squares, list all your checks first. Mate-in-2 puzzles are the quickest training for this.'],
    allowedMate: ['Guard your king', 'You walked into mating attacks. Give your king an escape square (a pawn move such as h3 or h6 after castling) and look at your opponent’s checks before each move.'],
    rushed: ['Slow down at the critical moments', 'Many errors came in under five seconds. In 10-minute games you have time: spend 10 to 20 seconds on any move that involves a capture, a check, or a piece under attack.']
  };
  const top = Object.keys(mo).sort((a, b) => mo[b] - mo[a])[0];
  const topPhase = Object.keys(ph).sort((a, b) => ph[b] - ph[a])[0];
  const PADV = { opening: 'In the opening: develop knights and bishops, castle early, and avoid moving the same piece twice or chasing pawns with your queen.', middlegame: 'In the middlegame, most errors are tactical: run the checks, captures and threats scan on every move.', endgame: 'In endgames: bring your king to the centre, push passed pawns and learn the basic king-and-pawn endings.' };
  const trend = 'Only your ' + KEEP + ' most recent games are kept; older ones drop off as new ones arrive.';
  body.innerHTML = `<p class="mute" style="margin:.4em 0 0">Based on your last ${n} analysed game${n > 1 ? 's' : ''}. ${trend}</p>
  <div class="kpis"><div class="kpi"><b>${acc.toFixed(0)}%</b><span>average accuracy</span></div><div class="kpi"><b>${bl.toFixed(1)}</b><span>blunders per game</span></div><div class="kpi"><b>${mi.toFixed(1)}</b><span>mistakes per game</span></div><div class="kpi"><b>${wins}/${n}</b><span>games won</span></div></div>
  ${mo[top] ? `<div class="card focus" style="margin-top:16px"><h2 class="h2">Your focus: ${ADV[top][0]}</h2><p>${ADV[top][1]}</p><p>${PADV[topPhase]} <span class="mute">${Math.round(ph[topPhase] / errs * 100)}% of your mistakes and blunders happen in the ${topPhase}.</span></p></div>` : ''}
  <div class="grid2" style="margin-top:16px"><div class="card"><h2 class="h2">What goes wrong</h2><p class="small mute" style="margin:0 0 10px">Your mistakes and blunders, by type</p>${bars(mo, ML, 'var(--blu)')}</div>
  <div class="card"><h2 class="h2">When it goes wrong</h2><p class="small mute" style="margin:0 0 10px">Mistakes and blunders, by phase</p>${bars(ph, { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' }, 'var(--mis)')}
  <h3 style="font-size:16px;margin:16px 0 8px">Accuracy, game by game</h3><svg id="spark" width="100%"></svg></div></div>
  <h2 class="h2" style="margin-top:22px">Analysed games</h2>
  <table class="gt stack"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th class="r">Accuracy</th><th class="r">Blunders</th><th class="r">Mistakes</th></tr></thead><tbody>
  ${all.slice().reverse().map(x => `<tr data-id="${esc(x.id)}"><td>${fmtDate(x.end)}</td><td>${esc(x.opp)} <span class="mute">${esc(x.oppElo || '')}</span></td><td>${x.res === 'w' ? 'Win' : x.res === 'l' ? 'Loss' : x.res === 'd' ? 'Draw' : ''} <span class="mute">${esc(x.tclass)}</span></td><td class="r">${Math.round(x.acc)}</td><td class="r">${x.cnt.blunder || 0}</td><td class="r">${x.cnt.mistake || 0}</td></tr>`).join('')}
  </tbody></table>
  <div class="row" style="margin-top:16px"><button class="btn" id="clearAll" type="button">Clear saved analysis</button></div>`;
  const sp = $('#spark'), W = sp.clientWidth, H = 90;
  if (n < 2) sp.outerHTML = '<p class="small mute" style="margin:0">The trend line appears once you have analysed two games.</p>';
  else if (W) {
    const xs = i => 8 + i / (n - 1) * (W - 16), ys = a => H - 8 - (a / 100) * (H - 16);
    sp.innerHTML = `<line x1="8" x2="${W - 8}" y1="${ys(50)}" y2="${ys(50)}" stroke="var(--line)"/><polyline fill="none" stroke="var(--acc)" stroke-width="2.5" points="${all.map((x, i) => xs(i).toFixed(1) + ',' + ys(x.acc).toFixed(1)).join(' ')}"/>` + all.map((x, i) => `<circle cx="${xs(i)}" cy="${ys(x.acc)}" r="3.5" fill="${x.res === 'w' ? 'var(--best)' : x.res === 'l' ? 'var(--blu)' : 'var(--good)'}"/>`).join('');
  }
}
$('#pBody').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-id]');
  if (tr) { const x = store.get('stats', {})[tr.dataset.id]; if (x) openGame(parseGame(x.pgn, { me: x.me, end: x.end, tclass: x.tclass })); return; }
  if (e.target.id === 'clearAll') {
    const b = e.target; if (b.dataset.sure) { const st = store.get('stats', {}); Object.keys(st).forEach(id => store.del('an.' + id)); store.del('stats'); renderProgress(); renderGames(); }
    else { b.dataset.sure = 1; b.textContent = 'Tap again to delete everything'; }
  }
});

/* ---------- views ---------- */
function show(v) {
  if (!['games', 'review', 'progress'].includes(v)) v = 'games';
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  document.querySelectorAll('.tabs a').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (v === 'progress') renderProgress();
  if (v === 'review' && S.g) requestAnimationFrame(drawGraph);
}
addEventListener('hashchange', () => show(location.hash.slice(1)));

/* ---------- init ---------- */
{ const btn = $('#themeBtn'), root = document.documentElement;
  const sysDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const apply = t => { if (t) root.dataset.theme = t; else delete root.dataset.theme; const dark = t ? t === 'dark' : sysDark(); btn.setAttribute('aria-pressed', dark); btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); btn.innerHTML = dark ? SUN : MOON; };
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>';
  apply(store.get('theme', ''));
  btn.addEventListener('click', () => { const dark = root.dataset.theme ? root.dataset.theme === 'dark' : sysDark(); const t = dark ? 'light' : 'dark'; store.set('theme', t); apply(t); if (S.g) drawGraph(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!store.get('theme', '')) apply(''); });
}
const u0 = store.get('user', ''); $('#uname').value = u0;
$('#tclass').value = store.get('tclass', 'all');
const dk0 = store.get('depth', 'normal');
document.querySelectorAll('#depthSeg input').forEach(r => { r.checked = r.value === dk0; r.addEventListener('change', () => store.set('depth', r.value)); });
show(location.hash.slice(1) || 'games');
if (u0) loadGames(u0);
}
