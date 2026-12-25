'use strict';
/* Dealing and HCP-counting checks. Run with: node tests/model-tests.cjs
   app.js is a plain browser script, so it runs here in a Node vm context with a minimal stand-in
   for the page. Math.random can be scripted to make the real dealHand() deal a chosen hand. */
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let checks = 0;
function ok(c, message) { checks++; assert.ok(c, message); }
// Values made inside the vm context have that context's Array and Object prototypes, so compare plain copies.
const plain = x => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
function equal(a, b, message) { checks++; assert.deepEqual(plain(a), plain(b), message); }

/* ---------- A minimal page: just the element features app.js uses ---------- */
function element(tag) {
  const el = { tag, textContent: '', className: '', hidden: false, disabled: false, value: '', children: [], handlers: {},
    appendChild(child) { this.children.push(child); return child; },
    append(...kids) { kids.forEach(k => this.children.push(k)); },
    addEventListener(type, fn) { this.handlers[type] = fn; },
    focus() { page.focused = this; } };
  el.classList = { add: name => { el.className += ' ' + name; }, contains: name => el.className.split(' ').includes(name) };
  Object.defineProperty(el, 'innerHTML', { set() { el.children = []; } });
  return el;
}
let page;
// `store` is what the browser has saved. Pages loaded with the same object are tabs in one browser;
// null stands for a browser that blocks storage.
function load(store = {}) {
  page = { ids: {}, keydown: null, storage: null, focused: null, store, timers: [], cleared: [] };
  const document = {
    getElementById: id => page.ids[id] || (page.ids[id] = element('#' + id)),
    createElement: tag => element(tag),
    addEventListener: (type, fn) => { if (type === 'keydown') page.keydown = fn; }
  };
  // Storage events are recorded, not sent: tests pass them on themselves.
  const window = { addEventListener: (type, fn) => { if (type === 'storage') page.storage = fn; } };
  const localStorage = { getItem: k => (k in page.store ? page.store[k] : null), setItem: (k, v) => { page.store[k] = String(v); } };
  // Intervals are recorded, not run: tests call the tick themselves after moving the clock.
  const setInterval = (fn, ms) => { page.timers.push({ fn, ms }); return page.timers.length; };
  const clearInterval = id => { page.cleared.push(id); };
  const context = vm.createContext({ document, window, localStorage, setInterval, clearInterval });
  // When storage is blocked, a browser throws as soon as a script mentions localStorage, before any call on it.
  if (store === null) vm.runInContext("Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('SecurityError'); } })", context);
  vm.runInContext(source, context, { filename: 'app.js' });
  return context;
}
const app = load();
const $ = id => page.ids[id];

/* ---------- Independent card facts ---------- */
const SUIT_ORDER = 'SHDC', RANK_ORDER = 'AKQJT98765432';
const VALUE = { A: 4, K: 3, Q: 2, J: 1 };
const SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' };
const key = c => c.suit.key + c.rank.key;
const count = keys => keys.reduce((n, k) => n + (VALUE[k[1]] || 0), 0);

/* ---------- The deck ---------- */
const deck = app.buildDeck();
equal(deck.length, 52, 'A deck has 52 cards');
equal(new Set(deck.map(key)).size, 52, 'No card appears twice in the deck');
equal(deck.map(key).sort(), [...SUIT_ORDER].flatMap(s => [...RANK_ORDER].map(r => s + r)).sort(), 'The deck is the four suits of A to 2');
equal(deck.reduce((n, c) => n + c.rank.points, 0), 40, 'The whole deck holds 40 HCP');
equal(deck.filter(c => c.rank.points > 0).map(c => c.rank.key + c.rank.points).filter((v, i, a) => a.indexOf(v) === i).sort(), ['A4', 'J1', 'K3', 'Q2'], 'A = 4, K = 3, Q = 2, J = 1, and nothing else scores');
equal(deck.find(c => c.rank.key === 'T').rank.label, '10', 'The ten is shown as 10');

/* ---------- Scripting Math.random so dealHand() deals a chosen hand ---------- */
// The shuffle is Fisher-Yates from the last position down: step i swaps position i with
// j = floor(random * (i + 1)), and position i is final after that step. To finish with the chosen
// 13 cards on top, step i picks the card wanted at position i; random = (j + 0.5) / (i + 1) gives that j.
const appMath = vm.runInContext('Math', app), realRandom = appMath.random;
function parseHand(text) {
  const keys = text.split(' ').flatMap(part => { const [s, ranks] = part.split(':'); return [...ranks].map(r => s + r); });
  assert.equal(new Set(keys).size, 13, 'test hand ' + text + ' must be 13 distinct cards');
  return keys;
}
function script(text) {
  const wanted = parseHand(text), start = app.buildDeck().map(key);
  const target = wanted.concat(start.filter(k => !wanted.includes(k))), order = start.slice(), queue = [];
  for (let i = 51; i > 0; i--) {
    const j = order.indexOf(target[i]);
    queue.push((j + 0.5) / (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { wanted, queue };
}
function withScript(text, fn) {
  const { wanted, queue } = script(text);
  appMath.random = () => { if (!queue.length) throw new Error('shuffle drew more random numbers than expected'); return queue.shift(); };
  try { return { result: fn(), wanted, left: queue.length }; } finally { appMath.random = realRandom; }
}
function dealChosen(text) { const r = withScript(text, () => app.dealHand()); return { hand: r.result, wanted: r.wanted, left: r.left }; }
const handKeys = hand => hand.bySuit.flatMap(g => g.cards.map(key));
const labels = (hand, suit) => hand.bySuit.find(g => g.suit.key === suit).cards.map(c => c.rank.label);

// Each expected HCP and breakdown below is counted by hand from the hand as written.
const built = [
  { text: 'S:AK5 H:QJ2 D:T987 C:A43', hcp: 14, // 4 + 3 + 2 + 1 + 4
    breakdown: '♠A (4) + ♠K (3) + ♥Q (2) + ♥J (1) + ♣A (4) = 14' },
  { text: 'S:T98 H:T987 D:T98 C:765', hcp: 0, // a Yarborough: nothing above a ten
    breakdown: 'No honor cards — a flat 0.' },
  { text: 'S:AKQJ H:AKQ D:AKQ C:AKQ', hcp: 37, // the most a hand can hold: 16 + 12 + 8 + 1
    breakdown: '♠A (4) + ♠K (3) + ♠Q (2) + ♠J (1) + ♥A (4) + ♥K (3) + ♥Q (2) + ♦A (4) + ♦K (3) + ♦Q (2) + ♣A (4) + ♣K (3) + ♣Q (2) = 37' },
  { text: 'H:J3 D:2QA6534 C:9TK8', hcp: 10, // spade void, cards written out of order: 1 + 4 + 2 + 3
    breakdown: '♥J (1) + ♦A (4) + ♦Q (2) + ♣K (3) = 10' },
  { text: 'S:JT9 H:J32 D:J54 C:J876', hcp: 4, // four jacks
    breakdown: '♠J (1) + ♥J (1) + ♦J (1) + ♣J (1) = 4' }
];
for (const b of built) {
  const { hand, wanted, left } = dealChosen(b.text);
  equal(left, 0, b.text + ': the shuffle drew one random number per step (51)');
  equal(handKeys(hand).sort(), wanted.slice().sort(), b.text + ': dealHand dealt the chosen cards');
  equal(hand.hcp, b.hcp, b.text + ': HCP is ' + b.hcp);
  equal(app.breakdownText(hand.bySuit, hand.hcp), b.breakdown, b.text + ': breakdown text');
}
const voidHand = dealChosen('H:J3 D:2QA6534 C:9TK8').hand;
equal(voidHand.bySuit.map(g => g.cards.length), [0, 2, 7, 4], 'A void suit is kept as an empty group');
equal(labels(voidHand, 'D'), ['A', 'Q', '6', '5', '4', '3', '2'], 'Cards within a suit are sorted high to low');
equal(labels(voidHand, 'C'), ['K', '10', '9', '8'], 'The ten sorts between the jack and the nine');

/* ---------- Distribution points ---------- */
// Void = 3, singleton = 2, doubleton = 1; each expected value is counted by hand from the suit lengths.
const shaped = [
  { text: 'S:AK5 H:QJ2 D:T987 C:A43', lengths: [3, 3, 4, 3], dist: 0,
    line: 'Distribution: no short suits (0) — total 14' },
  { text: 'H:J3 D:2QA6534 C:9TK8', lengths: [0, 2, 7, 4], dist: 4, // void 3 + doubleton 1
    line: 'Distribution: ♠ void (3) + ♥ doubleton (1) = 4 — total 10 + 4 = 14' },
  { text: 'S:A H:KQJ5432 D:AKQ C:32', lengths: [1, 7, 3, 2], dist: 3, // singleton 2 + doubleton 1; HCP 4 + 6 + 9
    line: 'Distribution: ♠ singleton (2) + ♣ doubleton (1) = 3 — total 19 + 3 = 22' },
  { text: 'S:AK H:QJ D:T98765432', lengths: [2, 2, 9, 0], dist: 5, // two doubletons and a void
    line: 'Distribution: ♠ doubleton (1) + ♥ doubleton (1) + ♣ void (3) = 5 — total 10 + 5 = 15' },
  { text: 'S:AKQJT98765432', lengths: [13, 0, 0, 0], dist: 9, // three voids, the most possible
    line: 'Distribution: ♥ void (3) + ♦ void (3) + ♣ void (3) = 9 — total 10 + 9 = 19' }
];
for (const s of shaped) {
  const { hand } = dealChosen(s.text);
  equal(hand.bySuit.map(g => g.cards.length), s.lengths, s.text + ': suit lengths');
  equal(hand.dist, s.dist, s.text + ': distribution points are ' + s.dist);
  equal(app.distributionPoints(hand.bySuit), s.dist, s.text + ': distributionPoints agrees with the dealt hand');
  equal(app.distributionText(hand.bySuit, hand.hcp), s.line, s.text + ': distribution text');
}

/* ---------- Many random deals ---------- */
const DEALS = 20000, seen = Object.fromEntries(deck.map(c => [key(c), 0]));
let total = 0, shapeOk = true, countOk = true, distOk = true;
const SHORT = [3, 2, 1];
for (let n = 0; n < DEALS; n++) {
  const hand = app.dealHand(), keys = handKeys(hand);
  const sorted = hand.bySuit.every(g => g.cards.every((c, i, a) => i === 0 || RANK_ORDER.indexOf(a[i - 1].rank.key) < RANK_ORDER.indexOf(c.rank.key)));
  const grouped = hand.bySuit.every(g => g.cards.every(c => c.suit.key === g.suit.key));
  if (keys.length !== 13 || new Set(keys).size !== 13 || !keys.every(k => k in seen) || !sorted || !grouped ||
      hand.bySuit.map(g => g.suit.key).join('') !== SUIT_ORDER) shapeOk = false;
  if (hand.hcp !== count(keys) || hand.hcp < 0 || hand.hcp > 37) countOk = false;
  const dist = [...SUIT_ORDER].reduce((n, s) => n + (SHORT[keys.filter(k => k[0] === s).length] || 0), 0);
  if (hand.dist !== dist || hand.dist < 0 || hand.dist > 9) distOk = false;
  total += hand.hcp;
  keys.forEach(k => { seen[k]++; });
}
ok(shapeOk, 'Every deal is 13 distinct cards from one deck, in spades-hearts-diamonds-clubs groups, each sorted high to low');
ok(countOk, 'Every deal reports the HCP counted independently from its cards');
ok(distOk, 'Every deal reports the distribution points counted independently from its suit lengths');
// 13 of 40 points' worth of 52 cards: the mean is 40 * 13 / 52 = 10. The hand SD is about 4.1, so the
// mean of 20,000 deals has SD about 0.03; 0.15 is 5 SD. Each card is dealt with probability 1/4:
// 5,000 expected, SD sqrt(20000 * 1/4 * 3/4) ≈ 61; 400 is over 6 SD.
const mean = total / DEALS;
ok(Math.abs(mean - 10) < 0.15, 'Average HCP over ' + DEALS + ' deals is close to 10 (got ' + mean.toFixed(3) + ')');
const counts = Object.values(seen);
ok(counts.every(c => Math.abs(c - DEALS / 4) < 400), 'Every card is dealt about a quarter of the time (range ' + Math.min(...counts) + ' to ' + Math.max(...counts) + ')');

/* ---------- The check step, through the form ---------- */
const submit = () => $('guess-form').handlers.submit({ preventDefault() {} });
const honors = () => $('hand').children.flatMap(row => row.children).filter(c => c.classList.contains('honor')).length;
const showChosen = text => withScript(text, () => app.newHand());
equal([$('stat-streak').textContent, $('stat-accuracy').textContent, $('stat-hands').textContent], [0, '—', 0], 'Stats start empty');
showChosen('S:AK5 H:QJ2 D:T987 C:A43');
equal(honors(), 0, 'Honors are not highlighted before the answer');
equal($('distribution').textContent, '', 'Distribution points are hidden before the answer');
$('guess').value = '  ';
submit();
equal([$('result').textContent, $('stat-hands').textContent], ['Enter a number first.', 0], 'An empty answer asks for a number and is not counted');
$('guess').value = '14';
submit();
equal($('result').textContent, '✓ Correct — 14 points', 'The right count is marked correct');
equal($('breakdown').textContent, '♠A (4) + ♠K (3) + ♥Q (2) + ♥J (1) + ♣A (4) = 14', 'The breakdown is shown after answering');
equal($('distribution').textContent, 'Distribution: no short suits (0) — total 14', 'Distribution points and the total are shown after answering');
equal(honors(), 5, 'All five honors are highlighted after the answer');
equal([$('stat-streak').textContent, $('stat-best').textContent, $('stat-accuracy').textContent, $('stat-hands').textContent], [1, 1, '100%', 1], 'Stats after one correct hand');
equal(page.store['bridgeHcp.bestStreak'], '1', 'The best streak is saved');
ok($('guess').disabled && $('check-btn').hidden && !$('next-btn').hidden && page.focused === $('next-btn'), 'After answering, Next hand replaces Check and takes focus');
submit(); // Enter again deals the next hand
ok(!$('guess').disabled && $('guess').value === '' && $('result').textContent === '' && page.focused === $('guess'), 'Enter after answering deals a fresh hand');
equal($('distribution').textContent, '', 'A fresh hand clears the distribution line');
showChosen('S:T98 H:T987 D:T98 C:765');
$('guess').value = '3';
submit();
equal($('result').textContent, '✗ You said 3 — it was 0', 'A wrong count shows the guess and the true count');
equal($('breakdown').textContent, 'No honor cards — a flat 0.', 'A Yarborough breakdown');
equal([$('stat-streak').textContent, $('stat-best').textContent, $('stat-accuracy').textContent, $('stat-hands').textContent], [0, 1, '50%', 2], 'A miss resets the streak and keeps the best');
ok(page.keydown === null, 'No single-key shortcut listens to the whole page');
const answeredHand = vm.runInContext('current', app);
['ctrlKey', 'altKey', 'metaKey'].forEach(mod => $('next-btn').handlers.keydown({ key: 'n', [mod]: true }));
ok(vm.runInContext('current', app) === answeredHand, 'N with Ctrl, Alt or Meta held is left to the browser');
$('next-btn').handlers.keydown({ key: 'n' });
ok(!$('guess').disabled && $('result').textContent === '' && $('check-btn').hidden === false, 'N deals a new hand once answered');
const pending = vm.runInContext('current', app);
$('next-btn').handlers.keydown({ key: 'N' });
ok(vm.runInContext('current', app) === pending, 'N does nothing while a hand is unanswered');
showChosen('H:J3 D:2QA6534 C:9TK8');
$('guess').value = '10';
submit();
equal($('result').textContent, '✓ Correct — 10 points', 'The answer is still the HCP count, without distribution');
equal($('distribution').textContent, 'Distribution: ♠ void (3) + ♥ doubleton (1) = 4 — total 10 + 4 = 14', 'A void and a doubleton are shown with the total after answering');

/* ---------- The timed round ---------- */
equal([0, 500, 1000, 1500, 59001, 59999, 60000, 75000].map(ms => app.secondsLeft(0, ms)), [60, 60, 59, 59, 1, 1, 0, 0], 'The clock shows whole seconds left, rounded up, and stops at 0');
equal([60, 59, 30, 7, 0].map(s => app.clockText(s)), ['1:00', '0:59', '0:30', '0:07', '0:00'], 'Clock text is m:ss');
equal(app.roundSummary({ hands: 9, correct: 7 }), 'Time! 7 of 9 correct in 60 seconds.', 'Round summary');
equal(app.roundSummary({ hands: 0, correct: 0 }), 'Time! No hands answered in 60 seconds.', 'Summary of a round with no answers');
const appDate = vm.runInContext('Date', app);
let clock = 1000000;
appDate.now = () => clock;
const tick = () => page.timers[page.timers.length - 1].fn();
// Every line on the page showing a round's score: one while it is up, none once it is gone.
const score = () => Object.values(page.ids).filter(el => !el.hidden && /^Time!/.test(el.textContent)).map(el => el.textContent);
$('round-btn').handlers.click();
equal(page.timers.length, 1, 'Starting a round sets one interval');
ok($('round-btn').hidden && !$('timer').hidden && $('timer').textContent === '1:00', 'The round shows a 1:00 clock in place of its button');
ok(!$('guess').disabled && $('result').textContent === '' && page.focused === $('guess'), 'The round starts on a fresh hand, ready to type');
$('round-btn').handlers.click();
equal(page.timers.length, 1, 'Starting again while a round runs does nothing');
showChosen('S:AK5 H:QJ2 D:T987 C:A43');
$('guess').value = '14';
submit();
equal($('result').textContent, '✓ Correct — 14 points', 'Answers in a round are checked as usual');
submit();
showChosen('S:T98 H:T987 D:T98 C:765');
$('guess').value = '3';
submit();
clock += 30000;
tick();
equal($('timer').textContent, '0:30', 'Halfway through, the clock shows 0:30');
submit();
showChosen('S:JT9 H:J32 D:J54 C:J876'); // left unanswered at the buzzer
clock += 30000;
tick();
equal(score(), ['Time! 1 of 2 correct in 60 seconds.'], 'At 0:00 the round ends with its score; the unanswered hand is not counted');
equal(page.cleared, [1], 'The round stops its interval');
ok(!$('round-btn').hidden && $('timer').hidden, 'The round button comes back and the clock is hidden');
ok($('guess').disabled && $('check-btn').hidden && !$('next-btn').hidden && page.focused === $('next-btn'), 'After the round, Next hand takes focus');
equal($('stat-hands').textContent, 5, 'Round hands count in the stats strip (3 before + 2 in the round)');
submit();
ok(!$('guess').disabled && $('result').textContent === '', 'Enter after the round goes back to practice');
$('guess').value = '4';
submit();
equal($('stat-hands').textContent, 6, 'Practice after the round still counts hands');
submit();
// An answer sent after time ran out but before the next tick is not counted.
$('round-btn').handlers.click();
showChosen('S:JT9 H:J32 D:J54 C:J876');
clock += 60000;
$('guess').value = '4';
submit();
equal([score(), $('stat-hands').textContent], [['Time! No hands answered in 60 seconds.'], 6], 'A late answer ends the round and is not counted');
equal(page.cleared, [1, 2], 'The late answer stops the second round too');

/* ---------- Key presses as a round ends ---------- */
// Enter goes to whatever has focus, as in a browser: a button is clicked, the answer box submits its form.
const pressEnter = () => (page.focused === $('guess') ? submit() : page.focused.handlers.click());
const answer = text => { $('guess').value = text; pressEnter(); };
const runOut = () => { clock += 60000; tick(); };
pressEnter();
equal([$('guess').disabled, score()], [false, ['Time! No hands answered in 60 seconds.']], 'Enter after a late answer deals a practice hand and leaves the score up');
$('round-btn').handlers.click();
equal(score(), [], 'Starting another round clears the last score');
showChosen('S:AK5 H:QJ2 D:T987 C:A43');
answer('14');
pressEnter();
$('guess').value = '1'; // partway through typing a count
runOut();
pressEnter(); // meant to check that count, but Next hand has focus now
equal([$('guess').disabled, score()], [false, ['Time! 1 of 1 correct in 60 seconds.']], 'Enter just after 0:00 deals a practice hand and leaves the score up');
pressEnter();
equal([$('result').textContent, score()], ['Enter a number first.', ['Time! 1 of 1 correct in 60 seconds.']], 'A second Enter, on the empty box, asks for a number and still leaves the score up');
showChosen('S:JT9 H:J32 D:J54 C:J876');
answer('4');
equal([$('result').textContent, score()], ['✓ Correct — 4 points', ['Time! 1 of 1 correct in 60 seconds.']], 'The score stays up through practice hands');
$('round-btn').handlers.click();
showChosen('S:AQ954 H:KJ876 D:32 C:4');
answer('9');
$('open-yes').focus(); // on the opening question when time runs out
runOut();
equal([$('result').textContent, score()], ['✗ You said 9 — it was 10', ['Time! 0 of 1 correct in 60 seconds.']], 'A hand answered before 0:00 keeps its result when the score appears');
ok(!$('round-btn').hidden && $('timer').hidden && page.cleared.length === page.timers.length, 'That round is over too: its clock stops and the round button comes back');
pressEnter();
equal([$('opening-result').className, $('guess').disabled], ['opening-result good', true], 'With focus on the opening question at 0:00, Enter still answers it instead of dealing a new hand');
$('round-btn').handlers.click();
pressEnter();
runOut();
equal([$('result').textContent, score()], ['', ['Time! No hands answered in 60 seconds.']], '"Enter a number first." is cleared when the round ends on that hand');
// The stand-in page makes up any element app.js asks for, so check that the real page has them all.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
equal(Object.keys(page.ids).filter(id => !html.includes(`id="${id}"`)), [], 'index.html has every element app.js looks up');

/* ---------- Would you open this hand? ---------- */
// Each verdict is worked out by hand: open with 12+ HCP, otherwise HCP + two longest suits >= 20.
const openings = [
  { text: 'S:AK5 H:QJ2 D:T987 C:A43', open: true, reason: '14 HCP: open with 12 or more.' },
  { text: 'S:AQ5 H:KJ7 D:Q432 C:432', open: true, reason: '12 HCP: open with 12 or more.' }, // 4-3-3-3: 12 + 4 + 3 = 19, still opens
  { text: 'S:AQ954 H:KJ876 D:32 C:4', open: true, // 4 + 2 + 3 + 1 = 10
    reason: '10 HCP + 5 + 5 cards in the two longest suits = 20; the Rule of 20 says open.' },
  { text: 'S:AQ5 H:KJ7 D:J432 C:432', open: false, // 4 + 2 + 3 + 1 + 1 = 11
    reason: '11 HCP + 4 + 3 cards in the two longest suits = 18; the Rule of 20 says pass.' },
  { text: 'S:T98 H:T987 D:T98 C:765', open: false,
    reason: '0 HCP + 4 + 3 cards in the two longest suits = 7; the Rule of 20 says pass.' }
];
for (const o of openings) {
  const { hand } = dealChosen(o.text);
  equal(app.openingAdvice(hand.bySuit, hand.hcp), { open: o.open, reason: o.reason }, 'Opening advice for ' + o.text);
}
const click = id => $(id).handlers.click();
const statsNow = () => [$('stat-streak').textContent, $('stat-best').textContent, $('stat-accuracy').textContent, $('stat-hands').textContent];
showChosen('S:AQ954 H:KJ876 D:32 C:4');
ok($('opening').hidden, 'The opening question is hidden before the HCP answer');
click('open-yes');
equal($('opening-result').textContent, '', 'Answering the opening question early does nothing');
$('guess').value = '10';
submit();
ok(!$('opening').hidden && !$('open-yes').disabled && !$('open-no').disabled, 'The opening question appears after the HCP answer');
const before = statsNow();
click('open-no');
equal([$('opening-result').textContent, $('opening-result').className],
  ['✗ This one opens — 10 HCP + 5 + 5 cards in the two longest suits = 20; the Rule of 20 says open.', 'opening-result bad'],
  'Passing a Rule of 20 hand is marked wrong, with the reason');
ok($('open-yes').disabled && $('open-no').disabled && page.focused === $('next-btn'), 'The opening choices lock and focus returns to Next hand');
click('open-yes');
ok($('opening-result').className === 'opening-result bad', 'A second opening answer is ignored');
equal(statsNow(), before, 'The opening answer does not change the HCP stats');
submit(); // Enter deals the next hand
ok($('opening').hidden && $('opening-result').textContent === '' && !$('open-yes').disabled, 'A new hand hides and resets the opening question');
showChosen('S:AQ5 H:KJ7 D:J432 C:432');
$('guess').value = '11';
submit();
click('open-no');
equal([$('opening-result').textContent, $('opening-result').className],
  ['✓ Right — 11 HCP + 4 + 3 cards in the two longest suits = 18; the Rule of 20 says pass.', 'opening-result good'],
  'Passing an 11-count with 4-3-3-3 shape is marked right');
$('next-btn').handlers.keydown({ key: 'n' });
ok($('opening').hidden && !$('guess').disabled, 'N after the opening answer deals a new hand');

equal(load({ 'bridgeHcp.bestStreak': '7' }) && page.ids['stat-best'].textContent, 7, 'A saved best streak is shown on load');
equal(load({ 'bridgeHcp.bestStreak': 'junk' }) && page.ids['stat-best'].textContent, 0, 'An unreadable saved best counts as 0');

/* ---------- The best streak in two tabs, and without storage ---------- */
const openTab = store => { const app = load(store); return { app, page }; };
const best = tab => tab.page.ids['stat-best'].textContent;
// Go to a tab and answer some hands, every count off by `miss`, dealing the next hand after each.
function play(tab, hands, miss = 0) {
  page = tab.page;
  for (let i = 0; i < hands; i++) {
    $('guess').value = String(vm.runInContext('current.hcp', tab.app) + miss);
    submit();
    submit();
  }
}
const saved = {}, first = openTab(saved), second = openTab(saved); // both open before anything is saved
play(first, 5);
play(second, 1);
equal([saved['bridgeHcp.bestStreak'], best(second)], ['5', 5], 'A shorter streak in a second tab leaves the saved best alone, and that tab shows it');
play(second, 5);
equal([saved['bridgeHcp.bestStreak'], best(second)], ['6', 6], 'A longer streak in the second tab raises it');
first.page.storage({ key: 'bridgeHcp.bestStreak' });
equal(best(first), 6, 'The first tab shows the new best once the browser reports the save');

const blocked = openTab(null);
equal([$('hand').children.length, $('result').textContent], [4, ''], 'With storage blocked, a hand is dealt and nothing is said about it');
play(blocked, 3);
play(blocked, 1, 1);
play(blocked, 1);
equal(statsNow(), [1, 3, '80%', 5], 'With storage blocked, hands are checked and the best lasts for the visit');

const full = openTab(Object.freeze({ 'bridgeHcp.bestStreak': '2' })); // saving to a frozen store throws, as it does when storage is full
play(full, 3);
equal(best(full), 3, 'With storage full, the best still goes up for the visit');

console.log(JSON.stringify({ checks, failures: 0, builtHands: built.length, randomDeals: DEALS, meanHcp: Number(mean.toFixed(3)) }, null, 2));
