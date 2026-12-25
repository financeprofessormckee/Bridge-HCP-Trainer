"use strict";

/* ---- Card model ---------------------------------------------------------- */

// Suits in conventional display order, with symbol + color.
const SUITS = [
  { key: "S", symbol: "♠", color: "black", name: "spades" },
  { key: "H", symbol: "♥", color: "red", name: "hearts" },
  { key: "D", symbol: "♦", color: "red", name: "diamonds" },
  { key: "C", symbol: "♣", color: "black", name: "clubs" },
];

// Ranks high-to-low for display. `points` is the high-card value (0 for spot cards).
const RANKS = [
  { key: "A", label: "A", points: 4 },
  { key: "K", label: "K", points: 3 },
  { key: "Q", label: "Q", points: 2 },
  { key: "J", label: "J", points: 1 },
  { key: "T", label: "10", points: 0 },
  { key: "9", label: "9", points: 0 },
  { key: "8", label: "8", points: 0 },
  { key: "7", label: "7", points: 0 },
  { key: "6", label: "6", points: 0 },
  { key: "5", label: "5", points: 0 },
  { key: "4", label: "4", points: 0 },
  { key: "3", label: "3", points: 0 },
  { key: "2", label: "2", points: 0 },
];

function buildDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  return deck;
}

// Fisher-Yates shuffle (in place).
function shuffle(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Deal 13 cards, grouped by suit, each suit sorted high-to-low.
function dealHand() {
  const cards = shuffle(buildDeck()).slice(0, 13);
  const bySuit = SUITS.map((suit) => ({
    suit,
    cards: cards
      .filter((c) => c.suit.key === suit.key)
      .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank)),
  }));
  const hcp = cards.reduce((sum, c) => sum + c.rank.points, 0);
  return { bySuit, hcp, dist: distributionPoints(bySuit) };
}

/* ---- Distribution points ------------------------------------------------- */

// Short suits score extra: void = 3, singleton = 2, doubleton = 1.
const SHORT_SUITS = [
  { name: "void", points: 3 },
  { name: "singleton", points: 2 },
  { name: "doubleton", points: 1 },
];

function distributionPoints(bySuit) {
  return bySuit.reduce((sum, g) => sum + (SHORT_SUITS[g.cards.length]?.points || 0), 0);
}

/* ---- HCP breakdown ------------------------------------------------------- */

// Build a string like "♠A (4) + ♥K (3) + ♣J (1) = 8" from the honor cards.
function breakdownText(bySuit, hcp) {
  const honors = [];
  for (const group of bySuit) {
    for (const c of group.cards) {
      if (c.rank.points > 0) {
        honors.push(`${c.suit.symbol}${c.rank.label} (${c.rank.points})`);
      }
    }
  }
  if (honors.length === 0) return "No honor cards — a flat 0.";
  return `${honors.join(" + ")} = ${hcp}`;
}

// Build a string like "Distribution: ♠ void (3) + ♥ doubleton (1) = 4 — total 10 + 4 = 14".
function distributionText(bySuit, hcp) {
  const parts = [];
  for (const group of bySuit) {
    const short = SHORT_SUITS[group.cards.length];
    if (short) parts.push(`${group.suit.symbol} ${short.name} (${short.points})`);
  }
  if (parts.length === 0) return `Distribution: no short suits (0) — total ${hcp}`;
  const dist = distributionPoints(bySuit);
  return `Distribution: ${parts.join(" + ")} = ${dist} — total ${hcp} + ${dist} = ${hcp + dist}`;
}

/* ---- Opening decision ---------------------------------------------------- */

// Open with 12+ HCP, or with fewer when the Rule of 20 holds:
// HCP + the lengths of the two longest suits >= 20.
function openingAdvice(bySuit, hcp) {
  const [a, b] = bySuit.map((g) => g.cards.length).sort((x, y) => y - x);
  if (hcp >= 12) {
    return { open: true, reason: `${hcp} HCP: open with 12 or more.` };
  }
  const sum = hcp + a + b;
  const open = sum >= 20;
  return {
    open,
    reason: `${hcp} HCP + ${a} + ${b} cards in the two longest suits = ${sum}; the Rule of 20 says ${open ? "open" : "pass"}.`,
  };
}

/* ---- Rendering ----------------------------------------------------------- */

const handEl = document.getElementById("hand");

function renderHand(bySuit, { showHonors = false } = {}) {
  handEl.innerHTML = "";
  for (const group of bySuit) {
    const row = document.createElement("div");
    row.className = "suit-row";

    const label = document.createElement("span");
    label.className = `suit-label ${group.suit.color}`;
    label.textContent = group.suit.symbol;
    row.appendChild(label);

    if (group.cards.length === 0) {
      const voidEl = document.createElement("span");
      voidEl.className = "card void";
      voidEl.textContent = "void";
      row.appendChild(voidEl);
    } else {
      for (const c of group.cards) {
        const card = document.createElement("div");
        card.className = `card ${c.suit.color}`;
        if (showHonors && c.rank.points > 0) card.classList.add("honor");

        const rank = document.createElement("span");
        rank.className = "rank";
        rank.textContent = c.rank.label;

        const pip = document.createElement("span");
        pip.className = "pip";
        pip.textContent = c.suit.symbol;

        card.append(rank, pip);
        row.appendChild(card);
      }
    }
    handEl.appendChild(row);
  }
}

/* ---- Session state + stats ----------------------------------------------- */

const BEST_KEY = "bridgeHcp.bestStreak";

const stats = {
  streak: 0,
  best: readBest(),
  hands: 0,
  correct: 0,
};

// 0 when nothing is saved yet, or when the browser blocks storage.
function readBest() {
  try {
    const raw = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  } catch (_) {
    return 0;
  }
}

function saveBest() {
  try {
    localStorage.setItem(BEST_KEY, String(stats.best));
  } catch (_) {
    /* localStorage may be unavailable (private mode / file://); ignore. */
  }
}

// Every open tab shares the saved best, so another tab may have raised it since this page loaded.
function refreshBest() {
  stats.best = Math.max(stats.best, readBest());
}

const els = {
  streak: document.getElementById("stat-streak"),
  best: document.getElementById("stat-best"),
  accuracy: document.getElementById("stat-accuracy"),
  hands: document.getElementById("stat-hands"),
};

function renderStats() {
  els.streak.textContent = stats.streak;
  els.best.textContent = stats.best;
  els.hands.textContent = stats.hands;
  els.accuracy.textContent =
    stats.hands === 0 ? "—" : `${Math.round((stats.correct / stats.hands) * 100)}%`;
}

/* ---- Game flow ----------------------------------------------------------- */

const guessInput = document.getElementById("guess");
const form = document.getElementById("guess-form");
const checkBtn = document.getElementById("check-btn");
const nextBtn = document.getElementById("next-btn");
const resultEl = document.getElementById("result");
const breakdownEl = document.getElementById("breakdown");
const distributionEl = document.getElementById("distribution");
const openingEl = document.getElementById("opening");
const openYesBtn = document.getElementById("open-yes");
const openNoBtn = document.getElementById("open-no");
const openingResultEl = document.getElementById("opening-result");

let current = null; // { bySuit, hcp, dist }
let answered = false;
let openingAnswered = false;

function newHand() {
  current = dealHand();
  answered = false;
  renderHand(current.bySuit, { showHonors: false });
  resultEl.textContent = "";
  resultEl.className = "result";
  breakdownEl.textContent = "";
  distributionEl.textContent = "";
  openingAnswered = false;
  openingEl.hidden = true;
  openingResultEl.textContent = "";
  openingResultEl.className = "opening-result";
  openYesBtn.disabled = false;
  openNoBtn.disabled = false;
  guessInput.value = "";
  guessInput.disabled = false;
  checkBtn.hidden = false;
  nextBtn.hidden = true;
  guessInput.focus();
}

function checkGuess() {
  if (answered || current === null) return;

  const raw = guessInput.value.trim();
  if (raw === "") {
    resultEl.textContent = "Enter a number first.";
    resultEl.className = "result";
    guessInput.focus();
    return;
  }
  const guess = Number(raw);

  // An answer typed after the round's clock ran out (before the next tick) isn't counted.
  if (round !== null && secondsLeft(round.startedAt, Date.now()) === 0) {
    endRound();
    return;
  }

  answered = true;
  stats.hands += 1;
  const correct = guess === current.hcp;
  if (round !== null) {
    round.hands += 1;
    if (correct) round.correct += 1;
  }
  if (correct) {
    stats.correct += 1;
    stats.streak += 1;
    refreshBest();
    if (stats.streak > stats.best) {
      stats.best = stats.streak;
      saveBest();
    }
    resultEl.textContent = `✓ Correct — ${current.hcp} points`;
    resultEl.className = "result good";
  } else {
    stats.streak = 0;
    resultEl.textContent = `✗ You said ${guess} — it was ${current.hcp}`;
    resultEl.className = "result bad";
  }

  breakdownEl.textContent = breakdownText(current.bySuit, current.hcp);
  distributionEl.textContent = distributionText(current.bySuit, current.hcp);
  renderHand(current.bySuit, { showHonors: true });
  renderStats();
  openingEl.hidden = false;

  guessInput.disabled = true;
  checkBtn.hidden = true;
  nextBtn.hidden = false;
  nextBtn.focus();
}

/* ---- Timed round --------------------------------------------------------- */

const ROUND_SECONDS = 60;

const roundBtn = document.getElementById("round-btn");
const timerEl = document.getElementById("timer");
const roundResultEl = document.getElementById("round-result");

let round = null; // { startedAt, hands, correct, timerId } while a timed round runs

// Whole seconds left on the clock for a round that started at `startedAt` (ms).
function secondsLeft(startedAt, now) {
  const left = ROUND_SECONDS - (now - startedAt) / 1000;
  return left <= 0 ? 0 : Math.ceil(left);
}

// "1:00", "0:07", ...
function clockText(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function roundSummary(r) {
  if (r.hands === 0) return `Time! No hands answered in ${ROUND_SECONDS} seconds.`;
  return `Time! ${r.correct} of ${r.hands} correct in ${ROUND_SECONDS} seconds.`;
}

function startRound() {
  if (round !== null) return;
  round = { startedAt: Date.now(), hands: 0, correct: 0, timerId: null };
  roundBtn.hidden = true;
  roundResultEl.textContent = "";
  timerEl.hidden = false;
  round.timerId = setInterval(tickRound, 250);
  tickRound();
  newHand();
}

function tickRound() {
  if (round === null) return;
  const left = secondsLeft(round.startedAt, Date.now());
  timerEl.textContent = clockText(left);
  if (left === 0) endRound();
}

function endRound() {
  clearInterval(round.timerId);
  // The score has its own line: the player's next key press may deal a hand, which clears resultEl.
  roundResultEl.textContent = roundSummary(round);
  round = null;
  timerEl.hidden = true;
  roundBtn.hidden = false;
  // A hand already answered keeps its result, and focus stays where the player put it.
  if (answered) return;
  // A hand still waiting for an answer is left uncounted; Enter, N or Next hand goes back to practice.
  answered = true;
  resultEl.textContent = "";
  guessInput.disabled = true;
  checkBtn.hidden = true;
  nextBtn.hidden = false;
  nextBtn.focus();
}

// The "would you open this hand?" follow-up. It is practice only and does not
// change the HCP streak or accuracy.
function answerOpening(saidOpen) {
  if (!answered || openingAnswered || current === null) return;
  openingAnswered = true;
  const advice = openingAdvice(current.bySuit, current.hcp);
  if (saidOpen === advice.open) {
    openingResultEl.textContent = `✓ Right — ${advice.reason}`;
    openingResultEl.className = "opening-result good";
  } else {
    openingResultEl.textContent = `✗ ${advice.open ? "This one opens" : "This one passes"} — ${advice.reason}`;
    openingResultEl.className = "opening-result bad";
  }
  openYesBtn.disabled = true;
  openNoBtn.disabled = true;
  nextBtn.focus();
}

/* ---- Events -------------------------------------------------------------- */

form.addEventListener("submit", (e) => {
  e.preventDefault();
  // While a hand is revealed, the form's Enter acts as "next hand".
  if (answered) {
    newHand();
  } else {
    checkGuess();
  }
});

nextBtn.addEventListener("click", newHand);
roundBtn.addEventListener("click", startRound);
openYesBtn.addEventListener("click", () => answerOpening(true));
openNoBtn.addEventListener("click", () => answerOpening(false));

// "N" deals a new hand while Next hand has focus, which it gets after each answer.
nextBtn.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (answered && (e.key === "n" || e.key === "N")) {
    newHand();
  }
});

// When another tab saves a new best streak, show it here too.
window.addEventListener("storage", (e) => {
  if (e.key === BEST_KEY) {
    refreshBest();
    renderStats();
  }
});

/* ---- Boot ---------------------------------------------------------------- */

renderStats();
newHand();
