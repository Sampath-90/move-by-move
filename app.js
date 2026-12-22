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
// Stockfish 19 lite NNUE, single-threaded. Each position: stop at this depth or this many ms, whichever comes first.
const DEPTH = { fast: { d: 12, t: 800 }, normal: { d: 16, t: 1500 }, deep: { d: 20, t: 4000 } };
const LIVE = { d: 16, t: 1500 };      // positions you create yourself, and puzzle checks
const ENG = 'sf19';                   // cached analyses from other engines are ignored
const CLS = {
  best: { l: 'Best move', s: '★', c: 'var(--best)' }, excellent: { l: 'Excellent', s: '!', c: 'var(--exc)' },
  good: { l: 'Good', s: '✓', c: 'var(--good)' }, forced: { l: 'Only move', s: '□', c: 'var(--good)' },
  inaccuracy: { l: 'Inaccuracy', s: '?!', c: 'var(--ina)' }, mistake: { l: 'Mistake', s: '?', c: 'var(--mis)' },
  blunder: { l: 'Blunder', s: '??', c: 'var(--blu)' }
};
const BAD = new Set(['mistake', 'blunder']);
const POOR = new Set(['inaccuracy', 'mistake', 'blunder']);
const ART = { inaccuracy: 'an inaccuracy', mistake: 'a mistake', blunder: 'a blunder' };
const AR = { best: '#16a37f', reply: '#f08a24', threat: '#e6b800', hint: '#3b82f6' };
const KEEP = 5; // only the five most recent games are kept

/* ---------- engine ---------- */
const engine = {
  w: null, ready: null, q: Promise.resolve(),
  start() {
    if (this.ready) return this.ready;
    this.ready = new Promise((res, rej) => {
      let w; try { w = new Worker('engine/stockfish-19-lite-single.js'); } catch (e) { rej(e); return; }
      const to = setTimeout(() => { w.terminate(); rej(new Error('timeout')); }, 60000);
      w.onmessage = e => { if (String(e.data).startsWith('uciok')) { clearTimeout(to); res(w); } };
      w.onerror = e => { clearTimeout(to); w.terminate(); rej(e); };
      w.postMessage('uci');
    }).then(w => { this.w = w; w.postMessage('setoption name Hash value 32'); w.postMessage('ucinewgame'); return w; });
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
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const joinList = a => a.length < 2 ? (a[0] || '') : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1];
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

/* ---------- moves in plain English ---------- */
const VERB = { move: ['move', 'moves'], take: ['take', 'takes'], castle: ['castle', 'castles'], push: ['push', 'pushes'] };
const poss = (color, me) => color === me ? 'your' : 'their';
// phrase(m, me, 'you') -> "you take their bishop on c4 with your knight"; phrase(m, me, null) -> "take their bishop on c4 with your knight"
function phrase(m, me, subj) {
  const v = k => VERB[k][subj === 'your opponent' ? 1 : 0];
  const own = poss(m.color, me), opp = poss(other(m.color), me);
  let s;
  if (m.flags.includes('k') || m.flags.includes('q')) s = `${v('castle')} ${m.flags.includes('k') ? 'kingside' : 'queenside'}`;
  else if (m.captured) s = `${v('take')} ${opp} ${NAME[m.captured]} on ${m.flags.includes('e') ? m.to[0] + m.from[1] : m.to} with ${own} ${NAME[m.piece]}`;
  else if (m.piece === 'p') s = `${v('push')} ${own} pawn to ${m.to}`;
  else s = `${v('move')} ${own} ${NAME[m.piece]} to ${m.to}`;
  if (m.promotion) s += `, turning it into a ${NAME[m.promotion]}`;
  if (m.san.includes('#')) s += ', which is checkmate'; else if (m.san.includes('+')) s += ', giving check';
  return subj ? `${subj} ${s}` : s;
}
function lineText(ms, me, max = 5) {
  let firstOpp = true;
  const parts = ms.slice(0, max).map(m => {
    let subj = 'you';
    if (m.color !== me) { subj = firstOpp ? 'your opponent' : 'they'; firstOpp = false; }
    return phrase(m, me, subj);
  });
  if (!parts.length) return '';
  const s = parts.map((p, k) => k === 0 ? p : (k === parts.length - 1 ? 'and then ' : 'then ') + p).join(', ');
  return cap1(s) + (ms.length > max ? ', and so on' : '') + '.';
}
const HOME = { n: ['b1', 'g1', 'b8', 'g8'], b: ['c1', 'f1', 'c8', 'f8'] };
// What a move does, in words, plus the enemy pieces it now attacks (used for the yellow arrows).
function purposes(m, me) {
  const out = [], own = poss(m.color, me), opp = poss(other(m.color), me), them = other(m.color), A = new Chess(m.after);
  if (A.isCheckmate()) return { txt: ['delivers checkmate'], targets: [] };
  if (m.flags.includes('k') || m.flags.includes('q')) out.push(`tucks ${own} king away and brings ${own} rook towards the centre`);
  if (m.captured) {
    if (!A.isAttacked(m.to, them)) out.push(`wins ${opp} ${NAME[m.captured]} for free`);
    else if (VAL[m.captured] > VAL[m.piece]) out.push(`wins material (a ${NAME[m.captured]} for a ${NAME[m.piece]})`);
    else if (VAL[m.captured] === VAL[m.piece]) out.push(m.piece === 'p' ? 'trades pawns' : 'trades off pieces');
    else out.push(`takes the ${NAME[m.captured]}`);
  }
  if ((m.piece === 'n' || m.piece === 'b') && HOME[m.piece].includes(m.from) && !m.captured) out.push(`develops ${own} ${NAME[m.piece]}`);
  if (['d4', 'e4', 'd5', 'e5'].includes(m.to) && !m.captured) out.push('takes control of the centre');
  const targets = [];
  for (const row of A.board()) for (const p of row) {
    if (!p || p.color !== them || p.type === 'k') continue;
    let atk = []; try { atk = A.attackers(p.square, m.color); } catch {}
    if (!atk.includes(m.to)) continue;
    if (VAL[p.type] > VAL[m.piece] || !A.isAttacked(p.square, them)) targets.push(p);
  }
  targets.sort((x, y) => VAL[y.type] - VAL[x.type]);
  if (targets.length >= 2) out.push(`attacks both ${opp} ${NAME[targets[0].type]} on ${targets[0].square} and ${opp} ${NAME[targets[1].type]} on ${targets[1].square} at once`);
  else if (targets.length) out.push(`attacks ${opp} ${NAME[targets[0].type]} on ${targets[0].square}`);
  if (m.san.includes('+')) out.push(`puts ${opp} king in check`);
  for (const p of hanging(m.before, m.color)) {
    if (p.square === m.from) { out.push(`moves ${own} ${NAME[p.type]} out of danger`); break; }
    if (A.get(p.square) && !hanging(m.after, m.color).some(q => q.square === p.square)) { out.push(`protects ${own} ${NAME[p.type]} on ${p.square}`); break; }
  }
  if (m.promotion) out.push(`makes a new ${NAME[m.promotion]}`);
  if (!out.length) out.push(m.piece === 'p' ? 'makes a useful pawn move' : `improves the position of ${own} ${NAME[m.piece]}`);
  return { txt: out, targets: targets.slice(0, 2).map(p => p.square) };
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
function phaseOf(fen, i) { if (nonPawn(fen) <= 26) return 'endgame'; return i < 20 ? 'opening' : 'middlegame'; }

/* ---------- grading a move ---------- */
// a = evaluation before the move, b = after. Grades by lost winning chances, as lichess does.
function judgeCore(fen, mv, a, b, sp, phase) {
  const col = mv.color, sg = col === 'w' ? 1 : -1;
  const wa = winW(a), wb = winW(b);
  const before = col === 'w' ? wa : 100 - wa, after = col === 'w' ? wb : 100 - wb;
  const loss = Math.max(0, before - after);
  const uci = mv.from + mv.to + (mv.promotion || '');
  const isBest = a.best === uci;
  const legal = new Chess(fen).moves().length;
  let cls = legal === 1 ? 'forced' : isBest ? 'best' : loss >= 30 ? 'blunder' : loss >= 20 ? 'mistake' : loss >= 10 ? 'inaccuracy' : loss < 2 ? 'excellent' : 'good';
  const hadMate = a.mate != null && Math.sign(a.mate) === sg;
  const keepsMate = (b.mate != null && Math.sign(b.mate) === sg) || (b.over && b.cp * sg > 0);
  const allows = b.mate != null && Math.sign(b.mate) === -sg && !(a.mate != null && Math.sign(a.mate) === -sg);
  if (hadMate && !keepsMate && !isBest && !BAD.has(cls) && legal > 1) cls = 'mistake';
  if (allows && legal > 1) cls = 'blunder';
  const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
  const bestMs = a.pv && a.pv.length ? playLine(fen, a.pv, 10) : [];
  const replyMs = b.pv && b.pv.length ? playLine(mv.after, b.pv, 9) : [];
  const m0 = material(fen, col);
  const mA = quietMat(fen, [mv, ...replyMs], col, replyMs.length ? 2 : 1);
  const mB = bestMs.length ? quietMat(fen, bestMs, col, 1) : m0;
  const motifs = [];
  const drop = m0 - mA, gain = mB - m0;
  if (hadMate && !keepsMate && !isBest) motifs.push('missedMate');
  else if (allows) motifs.push('allowedMate');
  if (drop >= 2 && loss >= 10 && !allows) motifs.push('hung');
  if (!isBest && gain >= 2 && gain - (mA - m0) >= 2 && loss >= 10 && !motifs.includes('missedMate')) motifs.push('missedWin');
  if (BAD.has(cls) && sp != null && sp < 5) motifs.push('rushed');
  return { cls, loss, acc, isBest, uci, a, b, bestMs, replyMs, drop, gain, motifs, sp, phase };
}
function judge(g, i) {
  const a = g.evals[i], b = g.evals[i + 1]; if (!a || !b) return null;
  return judgeCore(g.fens[i], g.moves[i], a, b, g.spent ? g.spent[i] : null, phaseOf(g.fens[i], i));
}

// Paragraphs describing a graded move. hidden: keep the better move (or the punishing reply) secret for the puzzle.
function explainJ(J, mv, me, o = {}) {
  const out = [], mine = mv.color === me;
  const W = mine ? { S: 'You', s: 'you', P: 'your', O: 'your opponent' } : { S: 'Your opponent', s: 'they', P: 'their', O: 'you' };
  const best = J.bestMs[0], reply = J.replyMs[0];
  const why = joinList(purposes(mv, me).txt);
  if (J.cls === 'best') out.push(`${mine ? 'The engine’s top choice.' : 'Your opponent found the strongest move.'} This move ${why}.`);
  else if (J.cls === 'forced') out.push('This was the only legal move.');
  else if (!POOR.has(J.cls)) out.push(`This move ${why}.`);
  if (POOR.has(J.cls)) {
    if (!mine && o.hidden) out.push(`Your opponent made ${ART[J.cls]}. There is a strong reply for you here. Can you find it?`);
    else {
      if (J.motifs.includes('allowedMate')) out.push(`This lets ${W.O} force checkmate. ${lineText(J.replyMs, me, 5)}`);
      else if (J.motifs.includes('hung')) {
        const caps = J.replyMs.slice(0, 8).map((m, k) => ({ m, k })).filter(x => x.m.captured && x.m.color !== mv.color && !(J.replyMs[x.k + 1] && J.replyMs[x.k + 1].to === x.m.to && J.replyMs[x.k + 1].captured)).sort((x, y) => VAL[y.m.captured] - VAL[x.m.captured] || x.k - y.k);
        if (caps[0]) out.push(`This lets ${W.O} win ${W.P} ${NAME[caps[0].m.captured]}. ${lineText(J.replyMs.slice(0, caps[0].k + 1), me)} Overall, ${W.s} lose ${matWords(J.drop)}.`);
        else out.push(`${lineText(J.replyMs, me, 4)} Overall, ${W.s} lose ${matWords(J.drop)}.`);
      } else if (reply) out.push(`This allows ${W.O} to ${phrase(reply, me, null)}, which ${joinList(purposes(reply, me).txt)}.`);
      if (J.motifs.includes('missedMate')) out.push(`${W.S} had a forced checkmate here.`);
      else if (J.motifs.includes('missedWin')) out.push(`${W.S} also missed a chance to win ${matWords(J.gain)}.`);
    }
    if (mine && o.prevBad) out.push('Your opponent’s previous move was a mistake, and this move did not take advantage of it.');
    out.push(`<span class="small mute">Evaluation for ${mine ? 'you' : 'your opponent'}: ${fmtEvalFor(J.a, mv.color)} before this move, ${fmtEvalFor(J.b, mv.color)} after.</span>`);
  }
  if (best && !J.isBest && J.cls !== 'forced' && !(mine && o.hidden)) {
    const bp = joinList(purposes(best, me).txt);
    out.push(`${POOR.has(J.cls) ? 'The best move was' : 'A slightly stronger option was'} to ${phrase(best, me, null)}. It ${bp}.`);
  }
  if (J.sp != null) {
    if (J.motifs.includes('rushed')) out.push(`Played in ${fmtTime(J.sp)}. A 10-second check of checks, captures and threats would likely have caught this.`);
    else out.push(`<span class="small mute">Time used: ${fmtTime(J.sp)}.</span>`);
  }
  return out;
}
function fmtTime(s) { s = Math.round(s); return s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + (s % 60) + 's'; }

/* ---------- state ---------- */
// mode: 'game' (stepping through the game), 'explore' (your own moves), 'puzzle' (find the move), 'line' (stepping through an engine line)
const S = { g: null, ply: 0, mode: 'game', sel: null, rev: new Set(), ex: null, pz: null, line: null, token: 0, list: [], seen: new Set() };

/* ---------- board ---------- */
const flipped = () => !!(S.g && S.g.me === 'b');
function sqXY(sq, flip) { const f = sq.charCodeAt(0) - 97, r = 8 - +sq[1]; return flip ? [(7 - f) * 40, (7 - r) * 40] : [f * 40, r * 40]; }
function boardSVG(fen, o, flip, id) {
  const c = new Chess(fen); let s = '<defs>';
  for (const [k, col] of Object.entries(AR)) s += `<marker id="${id}-${k}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0 0L10 5L0 10z" fill="${col}"/></marker>`;
  s += '</defs>';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) s += `<rect x="${f * 40}" y="${r * 40}" width="40" height="40" fill="${(r + f) % 2 ? 'var(--dk)' : 'var(--lt)'}"/>`;
  for (const [sq, col] of o.hl || []) { const [x, y] = sqXY(sq, flip); s += `<rect x="${x}" y="${y}" width="40" height="40" fill="${col}" opacity=".5"/>`; }
  if (o.sel) { const [x, y] = sqXY(o.sel, flip); s += `<rect x="${x}" y="${y}" width="40" height="40" fill="#f5d547" opacity=".65"/>`; }
  for (const row of c.board()) for (const p of row) if (p) { const [x, y] = sqXY(p.square, flip); s += `<use href="#${p.color}${p.type}" x="${x}" y="${y}"/>`; }
  for (const d of o.dots || []) {
    const [x, y] = sqXY(d.to, flip);
    s += d.cap ? `<circle cx="${x + 20}" cy="${y + 20}" r="17" fill="none" stroke="#0005" stroke-width="3.5"/>` : `<circle cx="${x + 20}" cy="${y + 20}" r="6" fill="#0004"/>`;
  }
  for (let k = 0; k < 8; k++) {
    const file = String.fromCharCode(97 + (flip ? 7 - k : k)), rank = flip ? k + 1 : 8 - k;
    s += `<text x="${k * 40 + 37.5}" y="317.5" font-size="8.5" font-weight="700" text-anchor="end" fill="${k % 2 ? 'var(--dk)' : 'var(--lt)'}">${file}</text>`;
    s += `<text x="2" y="${k * 40 + 10}" font-size="8.5" font-weight="700" fill="${k % 2 ? 'var(--lt)' : 'var(--dk)'}">${rank}</text>`;
  }
  for (const [from, to, kind] of o.arrows || []) {
    const [x1, y1] = sqXY(from, flip), [x2, y2] = sqXY(to, flip);
    const ax = x1 + 20, ay = y1 + 20, bx = x2 + 20, by = y2 + 20, dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
    // knight moves are drawn as an L: the two-square leg first, then the one-square leg
    const pts = (dx === 40 && dy === 80) || (dx === 80 && dy === 40) ? [[ax, ay], dx > dy ? [bx, ay] : [ax, by], [bx, by]] : [[ax, ay], [bx, by]];
    const [px, py] = pts[pts.length - 2], L = Math.hypot(bx - px, by - py) || 1;
    pts[pts.length - 1] = [bx - (bx - px) / L * 11, by - (by - py) / L * 11];
    s += `<polyline points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="${AR[kind]}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" opacity=".85" marker-end="url(#${id}-${kind})"/>`;
  }
  if (o.badge) { const b = o.badge, [x, y] = sqXY(b.sq, flip); s += `<circle cx="${x + 34}" cy="${y + 6}" r="8" fill="${b.c}" stroke="#fff" stroke-width="1.5"/><text x="${x + 34}" y="${y + 9.2}" font-size="${b.s.length > 1 ? 8 : 9.5}" font-weight="800" text-anchor="middle" fill="#fff" font-family="Manrope,sans-serif">${esc(b.s)}</text>`; }
  return s;
}
function drawBoard(fen, o) { $('#board').innerHTML = boardSVG(fen, o, flipped(), 'ah'); }
const uciArrow = (u, kind) => u ? [u.slice(0, 2), u.slice(2, 4), kind] : null;

/* ---------- what the board shows right now ---------- */
function curFen() {
  const g = S.g;
  if (S.mode === 'line') { const L = S.line; return L.k ? L.ms[L.k - 1].after : L.fen0; }
  if (S.mode === 'explore') return S.ex.fens[S.ex.k];
  if (S.mode === 'puzzle') return S.pz.shown ? S.pz.shown.after : S.pz.fen;
  return g.fens[S.ply];
}
const btn = (a, label, pri) => `<button class="btn${pri ? ' pri' : ''}" data-a="${a}" type="button">${label}</button>`;
const TIP = '<p class="small mute">Tip: tap any piece on the board to try your own move from here.</p>';

function render() {
  const g = S.g; if (!g) return;
  const me = g.me, fen = curFen(); let o = { hl: [], arrows: [] }, ev = null, card = { c: 'var(--acc)', h: '' };
  if (S.mode === 'line') {
    const L = S.line, m = L.ms[L.k - 1];
    if (m) o.hl = [[m.from, AR.best], [m.to, AR.best]];
    ev = L.ev;
    card = { c: 'var(--best)', h: `<h3>${esc(L.title)} <span class="mute small">step ${L.k} of ${L.ms.length}</span></h3>` +
      (m ? `<p class="lead">${esc(cap1(phrase(m, me, m.color === me ? 'you' : 'your opponent')))}.</p><p>This ${esc(joinList(purposes(m, me).txt))}.</p>` : '<p>Starting position of the line. Step forward with the arrows.</p>') +
      `<p class="small mute">Whole line: ${esc(lineText(L.ms, me, 8))}</p><div class="acts">${btn('exit', 'Back to the game')}</div>` };
  } else if (S.mode === 'explore') {
    const X = S.ex, m = X.moves[X.k - 1], a = X.evals[X.k - 1], b = X.evals[X.k];
    ev = b || X.evals[0];
    let body = '';
    if (m) {
      o.hl = [[m.from, '#f5d547'], [m.to, '#f5d547']];
      if (a && b) {
        const J = judgeCore(X.fens[X.k - 1], m, a, b, null, '');
        o.hl = [[m.from, CLS[J.cls].c], [m.to, CLS[J.cls].c]];
        o.badge = { sq: m.to, s: CLS[J.cls].s, c: CLS[J.cls].c };
        body += `<p class="lead">${esc(cap1(phrase(m, me, m.color === me ? 'you' : 'your opponent')))}. <span class="tag" style="background:${CLS[J.cls].c}">${CLS[J.cls].l}</span></p>` + explainJ(J, m, me).map(p => `<p>${p}</p>`).join('');
      } else body += `<p class="lead">${esc(cap1(phrase(m, me, m.color === me ? 'you' : 'your opponent')))}.</p><p class="mute">The engine is thinking…</p>`;
    } else body += '<p>Tap a piece, then the square to move it to. Moves for both sides are allowed.</p>';
    if (b && b.best) {
      o.arrows.push(uciArrow(b.best, 'hint'));
      const nm = playLine(fen, [b.best])[0];
      if (nm) body += `<p><b>Engine suggests next:</b> ${esc(phrase(nm, me, nm.color === me ? 'you' : 'your opponent'))}. <span class="small mute">(blue arrow, eval ${fmtEval(b)})</span></p>`;
    } else if (b && b.over) body += '<p><b>The game is over in this position.</b></p>';
    card = { c: AR.hint, h: `<h3>Your own line <span class="mute small">${X.moves.length ? esc(fmtLine(X.fens[0], X.moves)) : ''}</span></h3>${body}<div class="acts">${b && b.best ? btn('engine', 'Play the engine’s move', true) : ''}${X.k ? btn('undo', 'Undo') : ''}${btn('exit', 'Back to the game')}</div>` };
  } else if (S.mode === 'puzzle') {
    const P = S.pz; ev = P.ev;
    const who = P.kind === 'better' ? 'Find a better move' : 'Find the punishing move';
    let body = '', c = AR.hint, acts = '';
    if (P.shown) { o.hl = [[P.shown.from, P.state === 'wrong' ? '#d7383b' : AR.best], [P.shown.to, P.state === 'wrong' ? '#d7383b' : AR.best]]; }
    if (P.state === 'ask' || P.state === 'wrong' || P.state === 'checking') {
      body += `<p>It’s your move${P.kind === 'better' ? ', in the position before your mistake' : ''}. Tap a piece, then where it should go.</p>`;
      if (P.hint) { const am = playLine(P.fen, [P.ans])[0]; body += `<p><b>Hint:</b> move your ${NAME[am.piece]}${am.captured ? ', and look for a capture' : am.san.includes('+') ? ', and look for a check' : ''}.</p>`; o.hl.push([am.from, '#f5d547']); }
      if (P.state === 'checking') body += '<p class="mute">Checking your move…</p>';
      if (P.state === 'wrong') { c = '#d7383b'; body += `<p class="verdict bad">Incorrect. ${esc(P.msg)} Try again.</p>`; }
      body += `<p class="small mute">Tries: ${P.tries}</p>`;
      acts = (P.hint ? '' : btn('hint', 'Hint')) + btn('pzreveal', 'Reveal the answer') + btn('exit', 'Back to the game');
    } else {
      const am = P.shown || playLine(P.fen, [P.ans])[0];
      c = P.solved ? 'var(--best)' : AR.hint;
      o.arrows.push([am.from, am.to, 'best']);
      for (const t of purposes(am, me).targets) o.arrows.push([am.to, t, 'threat']);
      body += P.solved ? `<p class="verdict ok">Correct! ${P.alt ? 'The engine rates your move as good as its own choice.' : ''}</p>` : '<p class="verdict">Here’s the answer.</p>';
      body += `<p class="lead">${esc(cap1(phrase(am, me, 'you')))}.</p><p>It ${esc(joinList(purposes(am, me).txt))}.</p>`;
      if (P.ev.pv && P.ev.pv.length > 1 && !P.alt) body += `<p class="small mute">How it continues: ${esc(lineText(playLine(P.fen, P.ev.pv, 6), me, 6))}</p>`;
      acts = (P.ev.pv && P.ev.pv.length > 1 && !P.alt ? btn('pzline', 'Play through the line', true) : '') + btn('exit', 'Back to the game') + btn('train', 'Back to training');
    }
    card = { c, h: `<h3>${who}</h3>${body}<div class="acts">${acts}</div>` };
  } else {
    ev = g.evals[S.ply];
    if (S.ply === 0) card = { c: 'var(--acc)', h: `<h3>Start position</h3><p>Press <b>Next mistake</b> to jump straight to the moments that cost you, or step through with the arrows. Swipe the board left or right on a phone.</p>${TIP}` };
    else {
      const i = S.ply - 1, mv = g.moves[i], J = g.info[i], mine = mv.color === me;
      const label = `${Math.floor(i / 2) + 1}${mv.color === 'w' ? '.' : '...'} ${mv.san}`;
      const lead = `<p class="lead">${esc(cap1(phrase(mv, me, mine ? 'you' : 'your opponent')))}.</p>`;
      o.hl = [[mv.from, J ? CLS[J.cls].c : 'var(--acc)'], [mv.to, J ? CLS[J.cls].c : 'var(--acc)']];
      if (!J) card = { c: 'var(--line)', h: `<h3>${esc(label)} <span class="small mute">${mine ? 'You' : 'Opponent'}</span></h3>${lead}<p class="mute">Still analysing this move…</p>` };
      else {
        const poor = POOR.has(J.cls), key = (mine ? 'b' : 'p') + i, hidden = poor && !S.rev.has(key);
        o.badge = { sq: mv.to, s: CLS[J.cls].s, c: CLS[J.cls].c };
        if (poor) {
          if (mine) { if (J.replyMs[0]) o.arrows.push([J.replyMs[0].from, J.replyMs[0].to, 'reply']); if (!hidden && J.a.best) o.arrows.push(uciArrow(J.a.best, 'best')); }
          else if (!hidden && J.replyMs[0]) o.arrows.push([J.replyMs[0].from, J.replyMs[0].to, 'best']);
        } else if (J.cls === 'best') for (const t of purposes(mv, me).targets) o.arrows.push([mv.to, t, 'threat']);
        else if (J.cls !== 'forced' && J.a.best) o.arrows.push(uciArrow(J.a.best, 'best'));
        const prevBad = i > 0 && g.info[i - 1] && BAD.has(g.info[i - 1].cls) && g.moves[i - 1].color !== me && !J.isBest && J.loss >= 5;
        const paras = explainJ(J, mv, me, { hidden, prevBad }).map(p => `<p>${p}</p>`).join('');
        let acts = '';
        if (poor && hidden) acts = btn('find', mine ? 'Find a better move' : 'Find the punishing move', true) + btn('reveal', 'Reveal the answer');
        else if (poor && mine && J.bestMs.length > 1) acts = btn('line', 'Play through the best line', true) + btn('find', 'Try it as a puzzle');
        else if (poor && !mine && J.replyMs.length > 1) acts = btn('rline', 'Play through the punishing line', true);
        else if (!J.isBest && J.cls !== 'forced' && J.bestMs.length > 1) acts = btn('line', 'Play through the best line');
        const legend = o.arrows.length ? `<p class="small mute legend">${[...new Set(o.arrows.map(a => a[2]))].map(k => `<i style="background:${AR[k]}"></i>${{ best: poor && !mine ? 'punishing move' : 'better move', reply: 'opponent’s best reply', threat: 'what this move attacks', hint: 'engine suggestion' }[k]}`).join(' ')}</p>` : '';
        card = { c: CLS[J.cls].c, h: `<h3>${esc(label)} <span class="tag" style="background:${CLS[J.cls].c}">${CLS[J.cls].l}</span><span class="small mute">${mine ? 'You' : 'Opponent'} · eval ${fmtEval(J.b)}</span></h3>${lead}${paras}${legend}${acts ? `<div class="acts">${acts}</div>` : ''}${TIP}` };
      }
    }
  }
  o.arrows = o.arrows.filter(Boolean);
  if (S.sel) {
    o.sel = S.sel;
    try { o.dots = new Chess(fen).moves({ square: S.sel, verbose: true }).map(m => ({ to: m.to, cap: !!m.captured })); } catch { o.dots = []; }
  }
  drawBoard(fen, o);
  const bar = $('#ebar'); bar.classList.toggle('flip', me === 'b');
  bar.firstElementChild.style.height = (ev ? winW(ev) : 50) + '%';
  bar.title = ev ? fmtEval(ev) : '';
  const mc = $('#mc'); mc.style.borderLeftColor = card.c; mc.innerHTML = card.h;
  renderList(); drawGraph();
}
function renderList() {
  const g = S.g; let h = '<table><tbody>';
  for (let i = 0; i < g.moves.length; i += 2) {
    h += `<tr><td class="n">${i / 2 + 1}.</td>`;
    for (const k of [i, i + 1]) {
      const m = g.moves[k]; if (!m) { h += '<td></td>'; continue; }
      const J = g.info[k], C = J && CLS[J.cls];
      const sym = J && !['good', 'excellent', 'forced'].includes(J.cls) ? `<span class="sym" style="color:${C.c}">${esc(C.s)}</span>` : '';
      h += `<td><button data-p="${k + 1}" class="${S.ply === k + 1 ? 'cur' : ''}">${esc(m.san)}${sym}</button></td>`;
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
  const cx = X(S.ply);
  s += `<line x1="${cx}" y1="0" x2="${cx}" y2="${H}" stroke="var(--acc)" stroke-width="2"/>` + dots;
  if (g.me === 'b') s = `<g transform="translate(0 ${H}) scale(1 -1)">${s}</g>`;
  svg.innerHTML = s;
}
const graphRO = new ResizeObserver(() => S.g && drawGraph()); graphRO.observe($('#graph'));

function renderHead() {
  const g = S.g, H = g.H;
  const p = (c) => `<span class="pl"><i style="background:${c === 'w' ? '#fff' : '#222'}"></i>${esc(c === 'w' ? H.White : H.Black)} <span class="mute small">${esc(c === 'w' ? H.WhiteElo || '' : H.BlackElo || '')}</span>${g.me === c ? '<span class="small" style="color:var(--acc);margin-left:6px">you</span>' : ''}</span>`;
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
function renderOpening() {
  const o = train.openingCheck(S.g), box = $('#opBox'); box.hidden = !o; if (!o) return;
  box.innerHTML = `<h2 class="h2">Opening check</h2><p style="margin:0">${esc(o.text)}</p><div class="row">${o.ply ? `<button class="btn" type="button" data-p="${o.ply}">Show the move</button>` : ''}<button class="btn" type="button" data-train="${o.id}">Train this line</button></div>`;
}
function renderSummary() {
  renderOpening();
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
  if (cached && cached.eng === ENG && cached.ev && cached.ev.length === g.fens.length && (cached.dk === dk || cached.dk === 'deep' || (cached.dk === 'normal' && dk === 'fast'))) cached.ev.forEach((e, i) => g.evals[i] = e);
  const total = g.fens.length; const txt = $('#anaTxt'), bar = $('#anaBar');
  $('#anaBox').hidden = false;
  const upd = () => { for (let i = 0; i < g.moves.length; i++) if (!g.info[i] && g.evals[i] && g.evals[i + 1]) g.info[i] = judge(g, i); };
  upd();
  let n = g.evals.filter(Boolean).length;
  if (n < total) {
    txt.textContent = 'Loading Stockfish 19 (about 2 MB, once)…';
    try { await engine.start(); } catch { txt.textContent = 'The engine could not start in this browser. Try another browser, or reload the page.'; return; }
  }
  for (let i = 0; i < total; i++) {
    if (tok !== S.token) return;
    if (g.evals[i]) continue;
    g.evals[i] = await evalFen(g.fens[i], dp);
    n++; bar.style.width = (n / total * 100) + '%';
    txt.textContent = `Analysing position ${n} of ${total}…`;
    const before = g.info.length; upd();
    if (S.g === g && S.mode === 'game' && (i === S.ply || i === S.ply - 1 || n % 6 === 0)) render(); else if (S.g === g && g.info.length !== before) renderList();
  }
  if (tok !== S.token) return;
  upd(); g.done = true; bar.style.width = '100%';
  txt.textContent = `Analysis complete · Stockfish 19 · depth ${dp.d} · ${total - 1} moves`;
  setTimeout(() => { if (S.g === g) $('#anaBox').hidden = true; }, 1600);
  saveGame(g, dk); if (S.mode === 'game') render(); else renderList(); renderSummary();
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
  if (stats[g.id]) store.set('an.' + g.id, { eng: ENG, dk, ev });
  store.set('stats', stats);
  renderGames();
}

function openGame(g) {
  S.g = g; S.ply = 0; S.mode = 'game'; S.sel = null; S.rev = new Set(); S.ex = S.pz = S.line = null;
  $('#noGame').hidden = true; $('#rv').hidden = false;
  renderHead(); renderSummary(); render();
  location.hash = 'review'; show('review');
  runAnalysis(g);
}

function showBoard() {
  const r = $('#board').getBoundingClientRect(), top = $('.top').getBoundingClientRect().bottom;
  if (r.top < top || r.bottom > innerHeight) scrollBy({ top: r.top - top - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
/* ---------- your own moves: exploring ---------- */
function startExplore(fen, ev) { S.mode = 'explore'; S.ex = { fens: [fen], evals: [ev || null], moves: [], k: 0 }; if (!ev) exEval(0); }
function exPush(m) {
  const X = S.ex; X.fens.length = X.k + 1; X.evals.length = X.k + 1; X.moves.length = X.k;
  X.moves.push(m); X.fens.push(m.after); X.evals.push(null); X.k++;
  render(); exEval(X.k);
}
async function exEval(idx) {
  const X = S.ex, fen = X.fens[idx];
  const e = await evalFen(fen, LIVE);
  if (S.ex !== X || X.fens[idx] !== fen) return;
  X.evals[idx] = e; if (S.mode === 'explore') render();
}

/* ---------- guess the move ---------- */
function startPuzzle(kind, i) {
  const g = S.g, fen = kind === 'better' ? g.fens[i] : g.fens[i + 1], ev = kind === 'better' ? g.evals[i] : g.evals[i + 1];
  if (!ev || !ev.best) return;
  S.mode = 'puzzle'; S.sel = null;
  S.pz = { kind, i, fen, ev, ans: ev.best, tries: 0, hint: 0, state: 'ask', shown: null, msg: '' };
  render(); showBoard();
}
async function pzTry(m) {
  const P = S.pz; if (P.state === 'checking' || P.state === 'done') return;
  const me = S.g.me, uci = m.from + m.to + (m.promotion || '');
  P.tries++; P.shown = m;
  if (uci === P.ans) return pzDone(true, false);
  P.state = 'checking'; render();
  const b = await evalFen(m.after, LIVE);
  if (S.pz !== P) return;
  const J = judgeCore(P.fen, m, P.ev, b, null, '');
  // accept another move only if it is about as good as the engine's in both winning chances and score (in pawns)
  const sg = m.color === 'w' ? 1 : -1, cpLoss = (Math.max(-9000, Math.min(9000, cpOf(P.ev))) - Math.max(-9000, Math.min(9000, cpOf(b)))) * sg;
  const serious = J.motifs.some(x => x === 'allowedMate' || x === 'hung' || x === 'missedMate');
  if (J.loss < 3 && cpLoss < 40 && !serious) return pzDone(true, true);
  const r = J.replyMs[0];
  P.msg = J.loss < 10 && cpLoss < 120 && !serious ? 'That’s playable, but there is something clearly stronger.'
    : `${cap1(phrase(m, me, 'you'))}, but then your opponent can ${r ? phrase(r, me, null) : 'answer well'}.`;
  P.state = 'wrong'; render();
  setTimeout(() => { if (S.pz === P && P.state === 'wrong') { P.shown = null; render(); } }, 1400);
}
function pzDone(solved, alt) {
  const P = S.pz; P.state = 'done'; P.solved = solved; P.alt = alt;
  if (!solved) P.shown = null;
  if (solved && P.kind === 'better') store.set('fixed', { ...store.get('fixed', {}), [S.g.id + ':' + P.i]: 1 });
  S.rev.add((P.kind === 'better' ? 'b' : 'p') + P.i);
  render();
}

/* ---------- tapping the board ---------- */
function squareAt(e, board, flip) {
  const r = board.getBoundingClientRect(); const fx = Math.floor((e.clientX - r.left) / r.width * 8), fy = Math.floor((e.clientY - r.top) / r.height * 8);
  if (fx < 0 || fx > 7 || fy < 0 || fy > 7) return null;
  return flip ? String.fromCharCode(97 + 7 - fx) + (fy + 1) : String.fromCharCode(97 + fx) + (8 - fy);
}
function tapSquare(sq) {
  if (S.mode === 'puzzle' && S.pz.state !== 'ask' && S.pz.state !== 'wrong') return;
  if (S.mode === 'puzzle' && S.pz.shown) { S.pz.shown = null; if (S.pz.state === 'wrong') S.pz.state = 'ask'; }
  const fen = curFen(), c = new Chess(fen);
  if (S.sel) {
    const mv = c.moves({ square: S.sel, verbose: true }).filter(m => m.to === sq);
    if (mv.length) { S.sel = null; boardMove(mv.find(m => !m.promotion || m.promotion === 'q') || mv[0]); return; }
  }
  const p = c.get(sq);
  if (S.mode === 'puzzle' && p && p.color !== S.g.me) { S.sel = null; render(); return; }
  S.sel = p && p.color === c.turn() && S.sel !== sq ? sq : null;
  render();
}
function boardMove(m) {
  const g = S.g;
  if (S.mode === 'puzzle') return pzTry(m);
  if (S.mode === 'explore') return exPush(m);
  if (S.mode === 'line') { const L = S.line; startExplore(curFen(), null); return exPush(m); }
  const next = g.moves[S.ply];
  if (next && next.from === m.from && next.to === m.to && (next.promotion || '') === (m.promotion || '')) return go(S.ply + 1);
  startExplore(g.fens[S.ply], g.evals[S.ply]); exPush(m);
}
if (location.search.includes('debug')) window.__S = S;
$('#board').addEventListener('click', e => { if (!S.g) return; const sq = squareAt(e, $('#board'), flipped()); if (sq) tapSquare(sq); });

/* ---------- navigation ---------- */
function go(p) { S.mode = 'game'; S.sel = null; S.ex = S.pz = S.line = null; S.ply = Math.max(0, Math.min(S.g.fens.length - 1, p)); render(); }
function act(a) {
  const g = S.g; if (!g) return;
  S.sel = null;
  if (a === 'exit') return go(S.ply);
  if (a === 'train') { go(S.ply); train.home(); location.hash = 'train'; return; }
  if (S.mode === 'line' && ['next', 'prev', 'first', 'last'].includes(a)) {
    const L = S.line;
    L.k = a === 'next' ? Math.min(L.ms.length, L.k + 1) : a === 'prev' ? Math.max(0, L.k - 1) : a === 'first' ? 0 : L.ms.length;
    return render();
  }
  if (S.mode === 'explore' && ['next', 'prev', 'first', 'last'].includes(a)) {
    const X = S.ex;
    if (a === 'prev' && X.k === 0) return go(S.ply);
    X.k = a === 'next' ? Math.min(X.moves.length, X.k + 1) : a === 'prev' ? Math.max(0, X.k - 1) : a === 'first' ? 0 : X.moves.length;
    return render();
  }
  if (S.mode === 'puzzle' && ['next', 'prev', 'first', 'last'].includes(a)) return;
  if (a === 'engine' && S.mode === 'explore') { const X = S.ex, b = X.evals[X.k]; const m = b && b.best && playLine(X.fens[X.k], [b.best])[0]; if (m) exPush(m); return; }
  if (a === 'undo' && S.mode === 'explore') { const X = S.ex; X.k = Math.max(0, X.k - 1); X.moves.length = X.k; X.fens.length = X.evals.length = X.k + 1; return render(); }
  if (a === 'hint' && S.mode === 'puzzle') { S.pz.hint = 1; return render(); }
  if (a === 'pzreveal' && S.mode === 'puzzle') return pzDone(false, false);
  if (a === 'pzline' && S.mode === 'puzzle') { const P = S.pz; S.line = { fen0: P.fen, ms: playLine(P.fen, P.ev.pv, 8), k: 1, ev: P.ev, title: 'The best line' }; S.mode = 'line'; S.pz = null; render(); return showBoard(); }
  const i = S.ply - 1, J = g.info[i];
  if (a === 'find' && J) return startPuzzle(g.moves[i].color === g.me ? 'better' : 'punish', i);
  if (a === 'reveal' && J) { S.rev.add((g.moves[i].color === g.me ? 'b' : 'p') + i); return render(); }
  if (a === 'line' && J && J.bestMs.length) { S.line = { fen0: g.fens[i], ms: J.bestMs.slice(0, 8), k: 1, ev: J.a, title: 'The best line' }; S.mode = 'line'; render(); return showBoard(); }
  if (a === 'rline' && J && J.replyMs.length) { S.line = { fen0: g.fens[i + 1], ms: J.replyMs.slice(0, 8), k: 1, ev: J.b, title: 'How to punish it' }; S.mode = 'line'; render(); return showBoard(); }
  if (a === 'next') go(S.ply + 1); else if (a === 'prev') go(S.ply - 1); else if (a === 'first') go(0); else if (a === 'last') go(g.fens.length - 1);
  else if (a === 'mistake') {
    const find = from => g.info.findIndex((J, i) => i >= from && J && BAD.has(J.cls) && g.moves[i].color === g.me);
    let k = find(S.mode === 'game' ? S.ply : S.ply - 1); if (k < 0) k = find(0);
    if (k < 0) { go(S.ply); $('#mc').insertAdjacentHTML('beforeend', `<p class="small mute">${g.done ? 'No mistakes or blunders by you in this game.' : 'None found yet; analysis is still running.'}</p>`); return; }
    go(k + 1);
  } else if (a === 'swap') {
    g.me = other(g.me); store.set('color.' + g.id, g.me); renderHead(); go(S.ply); if (g.done) { saveGame(g, store.get('depth', 'normal')); renderSummary(); }
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-p]'); if (!b || !S.g) return;
  if (!b.closest('#v-review')) return;
  if (b.dataset.p) go(+b.dataset.p); else act(b.dataset.a);
});
document.addEventListener('keydown', e => {
  if (!S.g || !$('#v-review').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last', Escape: 'exit' }[e.key];
  if (k) { e.preventDefault(); act(k); }
});
{ let x0 = null, y0 = null; const b = $('#board');
  b.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  b.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) act(dx < 0 ? 'next' : 'prev'); });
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

/* ---------- training ---------- */
// Your mistakes and blunders in the saved games, as positions to solve again.
const mistakeCache = new Map();
function mistakes() {
  const fixed = store.get('fixed', {}), out = [];
  for (const x of Object.values(store.get('stats', {})).sort((a, b) => b.end - a.end)) {
    const an = store.get('an.' + x.id, null); if (!an || an.eng !== ENG) continue;
    const key = x.id + an.dk + x.me;
    if (!mistakeCache.has(key)) {
      try {
        const g = parseGame(x.pgn, x); g.evals = an.ev;
        mistakeCache.set(key, g.moves.flatMap((m, i) => { const J = m.color === g.me && judge(g, i); return J && BAD.has(J.cls) ? [{ game: x, i, cls: J.cls, no: Math.floor(i / 2) + 1, opp: x.opp }] : []; }));
      } catch { mistakeCache.set(key, []); }
    }
    out.push(...mistakeCache.get(key).map(q => ({ ...q, solved: !!fixed[x.id + ':' + q.i] })));
  }
  return out;
}
function openDrill(q) { openGame(parseGame(q.game.pgn, q.game)); go(q.i + 1); startPuzzle('better', q.i); }
// Say whether a move outside the lesson is playable, or what goes wrong with it.
async function assess(fen, m, me) {
  const dp = { d: 12, t: 700 }, a = await evalFen(fen, dp), b = await evalFen(m.after, dp), J = judgeCore(fen, m, a, b, null, ''), r = J.replyMs[0];
  if (!POOR.has(J.cls)) return `${m.san} is playable, but this lesson uses another move.`;
  return `After ${m.san}, your opponent can ${r ? phrase(r, me, null) : 'answer well'}.`;
}
const train = (await import('./train.js?v=3')).initTrain({ Chess, store, $, esc, boardSVG, squareAt, phrase, purposes, joinList, cap1, btn, mistakes, openDrill, assess });
if (location.search.includes('debug')) window.__T = train;
document.addEventListener('click', e => { const b = e.target.closest('[data-train]'); if (b) { train.open(b.dataset.train); location.hash = 'train'; } });

/* ---------- views ---------- */
function show(v) {
  if (!['games', 'review', 'train', 'progress'].includes(v)) v = 'games';
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  document.querySelectorAll('.tabs a').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (v === 'progress') renderProgress();
  if (v === 'train') train.render();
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
