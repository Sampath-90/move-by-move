// Course content. Each line lists "move: reason" for both sides, from its own first new move.
// base: [line, n] reuses the first n half-moves (and their notes) of an earlier line.
const L = (id, name, why, plan, base, text) => ({ id, name, why, plan, base, text });
export const COURSES = [
{ id: 'c-italian', me: 'w', group: 'e4', tag: 'Solid', name: 'Italian Game', sub: 'White, when they answer 1.e4 with 1...e5', chapters: [
 { name: 'The main line, 3...Bc5', lines: [
  L('italian', 'Quiet main line', 'Your home base. Build slowly, castle, then push d4.', 'Play Re1, h3 and Nbd2, then push d4 once it is well supported.', null, `
e4: Take the centre and open lines for the bishop and queen.
e5: Black claims an equal share of the centre.
Nf3: Develop and attack the e5 pawn.
Nc6: Black develops and protects e5.
Bc4: Aim at f7, which only the black king protects.
Bc5: Black copies you and aims at f2.
c3: Prepare to push d4 later with support.
Nf6: Black develops and attacks e4.
d3: Protect e4 before doing anything else.
d6: Black supports e5 and opens a path for the other bishop.
O-O: Get the king safe and bring the rook towards e1.
O-O: Black castles too, and the middlegame begins.`),
  L('it-d6', 'Black delays with 4...d6', 'Without a knight on f6 attacking e4, you can take the whole centre at once.', 'Castle, then use your space: h3 stops the pin, and Re1 supports e5.', ['italian', 7], `
d6: Solid, but it puts no pressure on e4.
d4: Nothing attacks e4, so grab the full centre and hit the bishop.
exd4: Black gives up the centre to save time.
cxd4: Now you have pawns side by side on d4 and e4.
Bb6: The bishop has to move again.
Nc3: Develop and support the centre.
Nf6: Black finally attacks e4, but it is already protected.
O-O: King safe, with a strong centre and easy development.`),
  L('it-nd4', 'The 3...Nd4 trap', 'Black offers the e5 pawn as bait. Taking it loses material to ...Qg5.', 'Play c3 to challenge the d4 pawn, then finish developing.', ['italian', 5], `
Nd4: A trap. If you take on e5, ...Qg5 attacks your knight and g2 together.
Nxd4: Ignore the bait and trade the knight that has moved twice.
exd4: Black’s pawn is now cut off on d4.
O-O: Castle. You are well ahead in development.
d6: Black opens a path for the bishop.
d3: Protect e4 and open your own bishop.
Nf6: Black catches up a little.
c3: Attack the d4 pawn before Black settles.`),
  L('it-h6', 'The slow 3...h6', 'Black spends a move on the edge. Punish slow moves by opening the centre.', 'Develop with Be3 or Bf4, castle and put your rooks on the central files.', ['italian', 5], `
h6: Black fears Ng5, but this develops nothing.
d4: You are ahead in development, so open the centre.
exd4: Black takes.
Nxd4: Take back with a strong central knight.
Nf6: Black attacks e4.
Nc3: Protect e4 and develop.
Bb4: Black pins the knight to renew the threat to e4.
Nxc6: Trade first, which damages the black pawns.
bxc6: Black takes back.
O-O: Castle. If Black grabs e4, your lead in development matters more.`) ] },
 { name: 'The Two Knights, 3...Nf6', lines: [
  L('two-knights', 'Solid 4...Be7', 'Black attacks e4 straight away. Protect it and keep building.', 'Bring the b1 knight to d2 and f1, then push d4 when it is supported.', ['italian', 5], `
Nf6: Black develops and attacks e4.
d3: Protect e4 calmly.
Be7: Black prepares to castle.
O-O: Get the king safe early.
O-O: Black castles.
Re1: Put the rook behind the e-pawn.
d6: Black protects e5.
c3: Prepare d4 and give the bishop a retreat on c2.`),
  L('tk-d5', 'The early 4...d5 break', 'Black opens the centre at once, but e5 becomes a target.', 'Keep piling up on e5, and use Nc3 to challenge the d5 knight.', ['two-knights', 7], `
d5: Black breaks in the centre straight away.
exd5: Take, so the e5 pawn loses its shelter.
Nxd5: Black takes back.
O-O: Castle first, ready for the e-file.
Be7: Black hurries to castle.
Re1: Attack e5 with rook and knight.`),
  L('tk-bc5', 'Bishop to c5, then ...d5', 'It looks like the main line, but Black strikes with ...d5 instead of ...d6.', 'Pressure e5 with Re1 and Nbd2, or gain space with b4.', ['two-knights', 7], `
Bc5: Back towards main-line territory.
c3: The same plan as always: prepare d4.
O-O: Black castles first.
O-O: You castle too.
d5: The break you must be ready for.
exd5: Take in the centre.
Nxd5: Black takes back and has an active knight.
Re1: Attack e5, which has lost its pawn support.`) ] },
 { name: 'When Black avoids 2...Nc6', lines: [
  L('philidor', 'Philidor, 2...d6', 'Solid but cramped. Take space with d4.', 'Play f4 or Bf4 to use your extra space.', ['italian', 3], `
d6: Black protects e5 but shuts in the f8 bishop.
d4: Strike the centre while Black is passive.
exd4: Black gives up the centre.
Nxd4: Your knight takes over the centre.
Nf6: Black attacks e4.
Nc3: Protect e4 and develop.
Be7: Black prepares to castle.
Be2: A safe square that prepares castling.
O-O: Black castles.
O-O: You have more space and easy development.`),
  L('petrov', 'Petrov, 2...Nf6', 'Black counterattacks e4 instead of protecting e5.', 'Play Re1 and c4 to put pressure on the e4 knight.', ['italian', 3], `
Nf6: Black attacks e4 instead of protecting e5.
Nxe5: Take the free-looking pawn.
d6: The correct reply. Black chases the knight before taking on e4.
Nf3: Step back to safety.
Nxe4: Now Black wins the pawn back.
d4: Take the centre and open your bishop.
d5: Black supports the knight.
Bd3: Challenge the knight on e4.
Nc6: Black develops.
O-O: Castle, ready to use the open e-file.`),
  L('petrov-trap', 'Petrov trap, 3...Nxe4', 'Black takes on e4 too early and can lose the queen.', 'You have won the queen for a knight. Trade pieces and win the ending.', ['petrov', 5], `
Nxe4: A common mistake. Black should play ...d6 first.
Qe2: Attack the knight and line up with the black king.
Nf6: The natural retreat, and a blunder.
Nc6+: The knight moves off the e-file, so your queen gives check while the knight attacks the queen on d8.
Be7: Black must deal with the check.
Nxd8: Win the queen.`),
  L('damiano', 'Damiano, 2...f6', 'Protecting e5 with the f-pawn exposes the black king.', 'Keep checking and bring more pieces. The black king has no shelter.', ['italian', 3], `
f6: This weakens the king and takes f6 from the knight.
Nxe5: A strong sacrifice. The black king is about to be exposed.
fxe5: Accepting is a mistake, but a natural one.
Qh5+: Check on the open diagonal.
Ke7: If ...g6, then Qxe5+ also wins the h8 rook.
Qxe5+: Take a pawn with check.
Kf7: The king keeps running.
Bc4+: Bring in another piece with check.
d5: Black gives a pawn to get some air.
Bxd5+: Keep the king running.`) ] } ] },

{ id: 'c-e4', me: 'w', group: 'e4', tag: 'Solid', name: 'When they don’t play 1...e5', sub: 'White, against the other replies to 1.e4', chapters: [
 { name: 'Sicilian, 1...c5', lines: [
  L('sicilian', 'With 2...d6', 'Open the centre while you are ahead in development.', 'Play Be3 and keep an eye on d5, a square Black can no longer guard with a pawn.', ['italian', 1], `
c5: Black fights for d4 from the side.
Nf3: Develop and prepare d4.
d6: Black controls e5.
d4: Open the centre.
cxd4: Black trades a side pawn for a centre pawn.
Nxd4: Take back with a strong central knight.
Nf6: Black attacks e4.
Nc3: Protect e4 and develop.
a6: Black keeps your pieces off b5.
Be2: A calm developing move that prepares castling.
e5: Black chases the knight but weakens d5.
Nb3: Step back to a safe square.
Be7: Black prepares to castle.
O-O: Get the king safe before the fight starts.`),
  L('sic-nc6', 'The Dragon setup, 2...Nc6 and ...g6', 'Black aims the bishop down the long diagonal at your centre.', 'Play f3 to support e4, then Qd2 to back up your bishop.', ['sicilian', 3], `
Nc6: Black develops and watches d4.
d4: The same plan: open the centre.
cxd4: Black takes.
Nxd4: Take back.
g6: The bishop is heading for g7.
Nc3: Develop and support e4.
Bg7: Black attacks the d4 knight from afar.
Be3: Protect the knight on d4.
Nf6: Black develops.
Bc4: Aim at f7.
O-O: Black castles.
Bb3: Step back before ...Na5 or ...Nxe4 tricks appear.`),
  L('sic-e6', 'With 2...e6', 'A flexible setup. Develop simply and castle.', 'Push f4 to gain space, and bring the queen to e1 and g3.', ['sicilian', 3], `
e6: Black prepares ...d5 and opens the bishop.
d4: Open the centre as usual.
cxd4: Black takes.
Nxd4: Take back.
Nc6: Black develops.
Nc3: Develop and support e4.
Qc7: The queen watches e5 and the c-file.
Be2: Prepare to castle.
a6: Black stops Nb5.
O-O: King safe.
Nf6: Black attacks e4, which your knight protects.
Be3: Finish developing and protect d4.`) ] },
 { name: 'French, 1...e6', lines: [
  L('french', 'Exchange, equal development', 'A simple, open position where good development wins.', 'Use the open e-file with Re1, and pin the f6 knight with Bg5.', ['italian', 1], `
e6: Black prepares ...d5.
d4: Black allowed a second centre pawn, so take it.
d5: Black attacks e4.
exd5: Trade pawns for a simple, open position.
exd5: Black takes back and frees the c8 bishop.
Nf3: Develop towards the centre.
Nf6: Black develops.
Bd3: Point the bishop at the kingside.
Bd6: Black does the same.
O-O: King safe, with the rook ready for the e-file.
O-O: Black castles.`),
  L('fr-bg4', 'Exchange with ...Bg4', 'Black pins your knight early. Break the pin calmly.', 'Play Ne5 at a good moment to use the unpinned knight.', ['french', 7], `
Bg4: Black pins the knight to your queen.
h3: Ask the bishop what it wants.
Bh5: It keeps the pin.
Be2: Break the pin.
Nf6: Black develops.
O-O: Castle.
Be7: Black prepares to castle.
Ne5: Jump into the centre and offer a bishop trade.`) ] },
 { name: 'Caro-Kann, 1...c6', lines: [
  L('caro', 'Exchange, main setup', 'Bd3 keeps the black bishop off f5, and c3 makes your centre solid.', 'Play Nd2 and Ngf3, castle, then look for Ne5.', ['italian', 1], `
c6: Black prepares ...d5 with pawn support.
d4: Take a second centre pawn.
d5: Black attacks e4.
exd5: Trade pawns for a clear plan.
cxd5: Black takes back.
Bd3: Stop the black bishop from settling on f5.
Nc6: Black attacks d4.
c3: Protect d4.
Nf6: Black develops.
Bf4: Bring the bishop out before you play Nd2.`),
  L('caro-bg4', 'Black finds ...Bg4', 'The bishop leaves b7 behind, so your queen attacks it.', 'Castle and put a knight on e5.', ['caro', 11], `
Bg4: Black gets the bishop out and attacks your queen.
Qb3: Step away and attack b7, which the bishop just left.
Qd7: Black protects b7.
Nd2: Develop while the queen keeps up the pressure.
e6: Black opens the other bishop.
Ngf3: Finish the kingside so you can castle.`) ] },
 { name: 'Scandinavian, 1...d5', lines: [
  L('scandi', 'Queen to a5', 'Black’s queen comes out early, and you gain time by attacking it.', 'Castle, play Qe2, and watch for knight jumps that uncover your d2 bishop on the queen.', ['italian', 1], `
d5: Black attacks e4 at once.
exd5: Take the pawn and draw the queen out.
Qxd5: Black takes back.
Nc3: Develop and attack the queen.
Qa5: The queen moves again.
d4: Take the centre with the time you gained.
Nf6: Black develops.
Nf3: Develop and protect d4.
Bf5: Black gets the bishop out before ...e6.
Bc4: An active square, aimed at e6 and f7.
e6: Black closes that diagonal.
Bd2: Unpin the knight and line up against the queen.`),
  L('scandi-qd8', 'Queen back to d8', 'Black retreats all the way, so you are far ahead in development.', 'Castle, usually kingside, and use your bishops and lead in development.', ['scandi', 5], `
Qd8: Safe, but Black has developed nothing.
d4: Take the centre.
Nf6: Black develops.
Nf3: Develop and protect d4.
Bg4: Black pins the knight.
h3: Ask the bishop to decide.
Bxf3: Black trades it off.
Qxf3: Take back with the queen, which now eyes b7.
c6: Black protects b7 and controls d5.
Be3: Protect d4 and finish developing.`),
  L('scandi-nf6', 'The delayed 2...Nf6', 'Black wants to take back with the knight. Chase it for space.', 'Castle and keep your d4 and c4 pawns well protected.', ['scandi', 3], `
Nf6: Black attacks d5 with the knight first.
d4: Don’t cling to the pawn. Take the centre.
Nxd5: Black wins the pawn back.
c4: Chase the knight and gain space.
Nb6: The knight is out of play here.
Nf3: Develop and protect d4.
g6: The bishop is heading for g7.
Nc3: Develop and control d5.
Bg7: Black pressures d4.
h3: Stop ...Bg4, which would put more pressure on d4.`) ] },
 { name: 'Pirc, 1...d6', lines: [
  L('pirc', 'Classical setup', 'Black lets you have the centre. Take it and develop simply.', 'Play Re1 and h3, then think about pushing e5.', ['italian', 1], `
d6: Black waits and plans to attack your centre later.
d4: Take the full centre.
Nf6: Black attacks e4.
Nc3: Protect e4.
g6: The bishop is heading for g7.
Nf3: Develop and support d4.
Bg7: Black watches the long diagonal.
Be2: Prepare to castle.
O-O: Black castles.
O-O: King safe behind a strong centre.`) ] } ] },

{ id: 'c-e5', me: 'b', group: 'be4', tag: 'Solid', name: 'Black against 1.e4', sub: 'Your answer is 1...e5', chapters: [
 { name: 'Against the Italian', lines: [
  L('italian-b', 'Quiet main line', 'Match White move for move, then look for active squares.', 'Play ...a6 so your bishop can retreat to a7, then ...Re8 or ...Be6.', null, `
e4: White takes the centre.
e5: Claim your share of the centre.
Nf3: White attacks e5.
Nc6: Develop while protecting e5.
Bc4: White aims at f7.
Bc5: An active bishop, aimed at f2.
c3: White prepares d4.
Nf6: Develop and attack e4.
d3: White protects e4.
d6: Support e5 and open a path for your other bishop.
O-O: White castles.
O-O: King safe, with development nearly done.`),
  L('centre-push', 'The early 5.d4', 'White rushes the centre. Check first, then break it with ...d5.', 'Castle and put pressure on the lone d4 pawn. Your d5 knight blocks it.', ['italian-b', 8], `
d4: White attacks your bishop and the e5 pawn.
exd4: Take, so White must take back.
cxd4: White has a big centre and attacks your bishop again.
Bb4+: Move the bishop with check, so you lose no time.
Bd2: White blocks.
Bxd2+: Trade to stay ahead of the attack.
Nbxd2: White takes back and protects e4.
d5: The key move. Break up the big white centre.
exd5: White takes.
Nxd5: Take back with a strong knight on d5.`),
  L('it-b-pin', 'The early Bg5 pin', 'A very common setup. Ask the bishop to decide.', 'Challenge the d5 knight with ...Be6 or ...Ne7, and enjoy your two bishops.', ['italian-b', 6], `
d3: White plays quietly.
Nf6: Develop as usual.
Nc3: White develops the other knight.
d6: Support e5 and open your bishop.
Bg5: White pins your knight to the queen.
h6: Make the bishop decide.
Bxf6: White gives up a bishop for the knight.
Qxf6: Take back with the queen.
Nd5: White attacks the queen and c7.
Qd8: Step back, which protects c7.
c3: White prepares d4.
a6: Give your c5 bishop a safe home on a7.`),
  L('evans', 'Evans Gambit, 4.b4', 'White gives a pawn for quick development. Take it, then return to safety.', 'Finish developing. If White wins the pawn back, the attack is gone.', ['italian-b', 6], `
b4: White offers a pawn to gain time.
Bxb4: Accept it.
c3: White attacks the bishop and prepares d4.
Ba5: Retreat while keeping an eye on c3.
d4: White opens the centre.
d6: Protect e5 and stay solid.
O-O: White castles.
Bb6: Put the bishop where it watches d4 and helps defend.`) ] },
 { name: 'Early queen attacks', lines: [
  L('early-queen', 'Queen to h5', 'White wants a quick checkmate on f7. Block it and gain time.', 'Castle and play ...d6. You are ahead in development because White moved the queen twice.', ['italian-b', 2], `
Qh5: White attacks e5 and eyes f7.
Nc6: Protect e5, which the queen was attacking.
Bc4: White threatens checkmate on f7.
g6: Block the threat and chase the queen.
Qf3: White threatens mate on f7 again.
Nf6: Block the second threat and develop.
Ne2: White develops passively.
Bg7: Finish the kingside so you can castle.`),
  L('eq-qb3', 'Queen to b3', 'White keeps attacking f7 with the queen, and it backfires.', 'Take the bishop on f7 or the queen, whichever White leaves loose.', ['early-queen', 8], `
Qb3: White attacks f7 and b7, but the queen is short of squares.
Nd4: Ignore f7 and attack the queen.
Bxf7+: White takes with check.
Ke7: Step up. Now both the queen and bishop are in trouble.
Qc4: The queen protects the bishop.
b5: Chase the queen again. It runs out of good squares that keep the bishop protected.`),
  L('eq-bishop', 'Bishop first, then Qf3', 'The same mate idea in a different order.', 'Use ...Nd4 to hit the queen and c2, then castle.', ['italian-b', 2], `
Bc4: White aims at f7 early.
Nf6: Develop and attack e4. This also blocks the f-file.
Qf3: White tries for f7 anyway.
Nc6: Develop and prepare ...Nd4.
Ne2: White stops ...Nd4.
Bc5: Develop and get ready to castle.`) ] },
 { name: 'Against the Spanish, 3.Bb5', lines: [
  L('spanish', 'Main line', 'Chase the bishop, castle and hold e5.', 'Castle, then play ...Na5 to chase the bishop and ...c5 to gain space.', ['italian-b', 4], `
Bb5: White pressures the knight that protects e5.
a6: Ask the bishop to decide.
Ba4: White keeps the pressure.
Nf6: Develop and attack e4.
O-O: White castles and lets e4 hang for now.
Be7: Prepare to castle.
Re1: White protects e4, so e5 is now really threatened.
b5: Chase the bishop first.
Bb3: It goes to a good diagonal.
d6: Protect e5 firmly.`),
  L('sp-ex-trap', 'White grabs on e5', 'After trading on c6, White takes your pawn. You win it back at once.', 'You have two bishops and a safe position. Castle queenside and develop.', ['spanish', 6], `
Bxc6: White removes the protector of e5.
dxc6: Take towards the edge to open your queen and bishop.
Nxe5: It looks like a free pawn, but it isn’t.
Qd4: Attack the knight and e4 together.
Nf3: The knight retreats.
Qxe4+: Win the pawn back with check.
Qe2: White offers a queen trade.
Qxe2+: Trade queens. You have the two bishops.
Kxe2: White’s king has lost the right to castle.
Bg4: Develop and pin the knight to the king.`),
  L('sp-ex', 'Exchange with castling', 'White protects e5 threats properly. Hold your pawn with ...f6.', 'Castle queenside and use your two bishops.', ['sp-ex-trap', 8], `
O-O: Now White really threatens to take on e5, because ...Qd4 no longer works.
f6: Protect e5 with a pawn.
d4: White opens the centre.
exd4: Take.
Nxd4: White takes back.
c5: Chase the knight.
Nb3: It steps back.
Qxd1: Trade queens, which suits your two bishops.
Rxd1: White takes back.
Bg4: Develop with an attack on the rook.`) ] },
 { name: 'Gambits and the Scotch', lines: [
  L('scotch', 'Scotch, 3.d4', 'White opens the centre at once. Attack e4 and answer with ...d5.', 'Castle and use the open b-file for your rook.', ['italian-b', 4], `
d4: White opens the centre.
exd4: Take, because e5 is attacked twice.
Nxd4: White has a strong knight.
Nf6: Develop and attack e4.
Nxc6: White trades knights.
bxc6: Take towards the centre, which supports ...d5.
Bd3: White protects e4.
d5: Challenge the centre straight away.
exd5: White takes.
cxd5: You have a good centre pawn.
O-O: White castles.
Be7: Prepare to castle.`),
  L('kings-gambit', 'King’s Gambit, 2.f4', 'White gives a pawn for an attack. Take it, then give it back for easy development.', 'Castle and use White’s weakened king position.', ['italian-b', 2], `
f4: White offers a pawn to open the f-file.
exf4: Accept it.
Nf3: White stops ...Qh4+.
d5: Give a pawn back to develop quickly.
exd5: White takes.
Nf6: Develop and attack d5.
Bc4: White protects the pawn.
Nxd5: Win it back. You keep the f4 pawn.`),
  L('vienna', 'Vienna, 2.Nc3 and f4', 'White attacks your centre from the side. Hit back with ...d5.', 'Play ...c5 or ...f6 to break White’s centre.', ['italian-b', 2], `
Nc3: White protects e4 first.
Nf6: Develop and support ...d5.
f4: White attacks e5.
d5: The right answer. Hit the centre instead of taking on f4.
fxe5: White takes.
Nxe4: Put a knight in the middle.
Nf3: White develops and stops ...Qh4+.
Be7: Prepare to castle.
d4: White builds a centre.
O-O: King safe, with a strong knight on e4.`) ] } ] },

{ id: 'c-d4', me: 'b', group: 'bd4', tag: 'Solid', name: 'Black against 1.d4', sub: 'Your answer is 1...d5', chapters: [
 { name: 'Queen’s Gambit, 2.c4', lines: [
  L('qgd', 'Declined, main line', 'Hold d5 with a pawn, castle, then break with ...c5.', 'Push ...c5 at a good moment to challenge the white centre.', null, `
d4: White takes the centre.
d5: Stop White from playing e4 for free.
c4: White attacks d5 from the side.
e6: Protect d5 with a pawn, so you can take back with a pawn.
Nc3: White adds pressure on d5.
Nf6: Develop and protect d5 again.
Bg5: White pins your knight.
Be7: Break the pin.
e3: White opens the f1 bishop.
O-O: Castle before starting anything.
Nf3: White develops.
Nbd7: Support the f6 knight and prepare ...c5.`),
  L('qgd-exch', 'White trades on d5', 'The structure becomes fixed, and your c8 bishop is free.', 'Play ...Nbd7 and ...Re8, then bring the knight to e4 or f8.', ['qgd', 6], `
cxd5: White fixes the centre.
exd5: Take with the pawn, which frees your c8 bishop.
Bg5: White pins the knight.
c6: Make d5 rock solid.
e3: White develops.
Be7: Break the pin.
Bd3: White aims at h7.
O-O: King safe.`),
  L('catalan', 'Bishop to g2', 'White’s bishop targets d5 from afar. Castle, then take on c4.', 'Play ...a6 and ...b5, or ...c5, to finish developing.', ['qgd', 4], `
Nf3: White develops first.
Nf6: Develop and protect d5.
g3: The bishop is heading for g2.
Be7: Prepare to castle.
Bg2: White pressures d5 along the diagonal.
O-O: Castle.
O-O: White castles.
dxc4: Take now. White has to spend time winning it back.`) ] },
 { name: 'London, 2.Bf4', lines: [
  L('london', 'Main setup', 'Hit d4 early with ...c5 and trade off the strong bishop.', 'Castle, then prepare ...e5 to free your game.', ['qgd', 2], `
Bf4: White brings the bishop out before e3.
Nf6: Develop and control e4.
e3: White supports d4.
c5: Challenge d4 straight away.
c3: White holds the centre.
Nc6: Develop and add pressure on d4.
Nf3: White develops.
e6: Protect d5 and open the f8 bishop.
Nbd2: White develops the last knight.
Bd6: Offer to trade White’s best bishop.`),
  L('lon-bg3', 'White keeps the bishop', 'White avoids the trade. Castle and stay flexible.', 'Play ...b6 and ...Bb7, or trade on g3 when it suits you.', ['london', 12], `
Bg3: White lets you do the trading.
O-O: Don’t rush. Castle first.
Bd3: White aims at h7.
b6: Give your other bishop a square on b7 and protect c5.`),
  L('lon-dxc5', 'White grabs c5', 'White tries to keep an extra pawn. Open the a-file and attack the pawns holding it.', 'Castle, use the open a-file, and keep attacking the b4 and c5 pawns.', ['london', 6], `
dxc5: White takes and gives up the centre.
e6: Open your bishop to attack c5.
b4: White tries to hold the pawn.
a5: Attack the pawn chain at once.
c3: White supports it.
axb4: Open the a-file for your rook.
cxb4: White takes back.
Nc6: Attack b4 and develop. Don’t rush ...b6, because Bxb8 and Bb5+ would hurt.
Bb5: White pins the knight.
Bd7: Break the pin and stay solid.`) ] },
 { name: 'Other second moves', lines: [
  L('colle', 'The Colle, Nf3 and e3', 'White builds quietly. Copy the good parts and play ...c5.', 'Castle, then look for ...e5 to take over the centre.', ['qgd', 2], `
Nf3: White develops without c4.
Nf6: Develop and control e4.
e3: White shuts in the c1 bishop.
e6: Open your bishop.
Bd3: White aims at h7 and prepares e4.
c5: Challenge the centre.
c3: White supports d4.
Nc6: Add pressure on d4.
O-O: White castles.
Bd6: Develop and prepare ...e5.`),
  L('bdg', 'Blackmar-Diemer, 2.e4', 'White gives a pawn for fast development. Take it and stay solid.', 'Castle and trade pieces. Your extra pawn will count later.', ['qgd', 2], `
e4: White offers a pawn.
dxe4: Accept it.
Nc3: White attacks e4.
Nf6: Protect the pawn and develop.
f3: White wants open lines.
exf3: Take. You are a pawn up.
Nxf3: White takes back and has active pieces.
e6: Stay solid and open your bishop.
Bg5: White pins the knight.
Be7: Break the pin and get ready to castle.`) ] } ] }
];
