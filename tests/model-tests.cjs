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
function load(stored) {
  page = { ids: {}, keydown: null, focused: null, store: Object.assign({}, stored) };
  const document = {
    getElementById: id => page.ids[id] || (page.ids[id] = element('#' + id)),
    createElement: tag => element(tag),
    addEventListener: (type, fn) => { if (type === 'keydown') page.keydown = fn; }
  };
  const localStorage = { getItem: k => (k in page.store ? page.store[k] : null), setItem: (k, v) => { page.store[k] = String(v); } };
  const context = vm.createContext({ document, localStorage });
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

/* ---------- Many random deals ---------- */
const DEALS = 20000, seen = Object.fromEntries(deck.map(c => [key(c), 0]));
let total = 0, shapeOk = true, countOk = true;
for (let n = 0; n < DEALS; n++) {
  const hand = app.dealHand(), keys = handKeys(hand);
  const sorted = hand.bySuit.every(g => g.cards.every((c, i, a) => i === 0 || RANK_ORDER.indexOf(a[i - 1].rank.key) < RANK_ORDER.indexOf(c.rank.key)));
  const grouped = hand.bySuit.every(g => g.cards.every(c => c.suit.key === g.suit.key));
  if (keys.length !== 13 || new Set(keys).size !== 13 || !keys.every(k => k in seen) || !sorted || !grouped ||
      hand.bySuit.map(g => g.suit.key).join('') !== SUIT_ORDER) shapeOk = false;
  if (hand.hcp !== count(keys) || hand.hcp < 0 || hand.hcp > 37) countOk = false;
  total += hand.hcp;
  keys.forEach(k => { seen[k]++; });
}
ok(shapeOk, 'Every deal is 13 distinct cards from one deck, in spades-hearts-diamonds-clubs groups, each sorted high to low');
ok(countOk, 'Every deal reports the HCP counted independently from its cards');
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
$('guess').value = '  ';
submit();
equal([$('result').textContent, $('stat-hands').textContent], ['Enter a number first.', 0], 'An empty answer asks for a number and is not counted');
$('guess').value = '14';
submit();
equal($('result').textContent, '✓ Correct — 14 points', 'The right count is marked correct');
equal($('breakdown').textContent, '♠A (4) + ♠K (3) + ♥Q (2) + ♥J (1) + ♣A (4) = 14', 'The breakdown is shown after answering');
equal(honors(), 5, 'All five honors are highlighted after the answer');
equal([$('stat-streak').textContent, $('stat-best').textContent, $('stat-accuracy').textContent, $('stat-hands').textContent], [1, 1, '100%', 1], 'Stats after one correct hand');
equal(page.store['bridgeHcp.bestStreak'], '1', 'The best streak is saved');
ok($('guess').disabled && $('check-btn').hidden && !$('next-btn').hidden && page.focused === $('next-btn'), 'After answering, Next hand replaces Check and takes focus');
submit(); // Enter again deals the next hand
ok(!$('guess').disabled && $('guess').value === '' && $('result').textContent === '' && page.focused === $('guess'), 'Enter after answering deals a fresh hand');
showChosen('S:T98 H:T987 D:T98 C:765');
$('guess').value = '3';
submit();
equal($('result').textContent, '✗ You said 3 — it was 0', 'A wrong count shows the guess and the true count');
equal($('breakdown').textContent, 'No honor cards — a flat 0.', 'A Yarborough breakdown');
equal([$('stat-streak').textContent, $('stat-best').textContent, $('stat-accuracy').textContent, $('stat-hands').textContent], [0, 1, '50%', 2], 'A miss resets the streak and keeps the best');
page.keydown({ key: 'n' });
ok(!$('guess').disabled && $('result').textContent === '' && $('check-btn').hidden === false, 'N deals a new hand once answered');
const pending = vm.runInContext('current', app);
page.keydown({ key: 'N' });
ok(vm.runInContext('current', app) === pending, 'N does nothing while a hand is unanswered');

equal(load({ 'bridgeHcp.bestStreak': '7' }) && page.ids['stat-best'].textContent, 7, 'A saved best streak is shown on load');
equal(load({ 'bridgeHcp.bestStreak': 'junk' }) && page.ids['stat-best'].textContent, 0, 'An unreadable saved best counts as 0');

console.log(JSON.stringify({ checks, failures: 0, builtHands: built.length, randomDeals: DEALS, meanHcp: Number(mean.toFixed(3)) }, null, 2));
