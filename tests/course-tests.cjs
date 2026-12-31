"use strict";

// Run with node tests/course-tests.cjs. No browser or packages needed.
const assert = require("node:assert/strict");
const { lessons, newLesson, answerDeal, nextDeal } = require("../course.js");

const ranks = "AKQJT98765432";
assert.deepEqual(lessons.map(lesson => lesson.title),
  ["High cards", "Short suits", "Rule of 20", "Opening bids", "First replies"]);
const seen = new Set();
for (const lesson of lessons) {
  assert.ok(lesson.deals.length >= 4);
  const state = newLesson();
  for (const [i, deal] of lesson.deals.entries()) {
    assert.ok(!seen.has(deal.hand), deal.hand);
    seen.add(deal.hand);
    const suits = deal.hand.split(" ").map(s => s === "-" ? "" : s);
    assert.equal(suits.length, 4);
    assert.equal(suits.join("").length, 13, deal.hand);
    for (const suit of suits) {
      const sorted = [...ranks].filter(rank => suit.includes(rank)).join("");
      assert.equal(suit, sorted, "Valid, distinct, descending ranks in " + deal.hand);
    }
    assert.ok(deal.options.length >= 3);
    assert.equal(new Set(deal.options).size, deal.options.length);
    assert.ok(deal.options.includes(deal.answer));
    assert.ok(deal.why.trim());

    const hcp = [...suits.join("")].reduce((sum, rank) =>
      sum + Math.max(0, 4 - ranks.indexOf(rank)), 0);
    const [spades, hearts, diamonds, clubs] = suits.map(s => s.length);
    const lengths = suits.map(s => s.length).sort((a, b) => b - a);
    const balanced = ["4333", "4432", "5332"].includes(lengths.join(""));
    const sum = hcp + lengths[0] + lengths[1];
    let expected;
    switch (lesson.title) {
      case "High cards":
        expected = String(hcp);
        break;
      case "Short suits":
        assert.equal(hcp, 10, "This comparison holds HCP constant");
        expected = String(lengths.reduce((total, n) => total + Math.max(0, 3 - n), 0));
        break;
      case "Rule of 20":
        expected = sum + (hcp >= 12 || sum >= 20 ? " · Open" : " · Pass");
        break;
      case "Opening bids":
        assert.ok(hcp >= 13 && hcp <= 18);
        assert.ok(spades < 5 || hearts < 5);
        if (spades >= 5) expected = "1 spade";
        else if (hearts >= 5) expected = "1 heart";
        else if (balanced && hcp >= 15 && hcp <= 17) expected = "1NT";
        else if (diamonds === clubs) {
          assert.ok([3, 4].includes(clubs));
          expected = clubs === 3 ? "1 club" : "1 diamond";
        } else expected = diamonds > clubs ? "1 diamond" : "1 club";
        break;
      case "First replies": {
        assert.ok(balanced && hcp <= 9);
        const [, suit] = deal.question.match(/^Partner opens 1 (spade|heart|diamond|club)\./);
        if (hcp < 6) expected = "Pass";
        else if (suit === "spade") expected = spades >= 3 ? "2 spades" : "1NT";
        else if (suit === "heart") {
          assert.ok(hearts >= 3);
          expected = "2 hearts";
        } else {
          assert.ok((spades >= 4) !== (hearts >= 4), "One clear major to show");
          expected = spades >= 4 ? "1 spade" : "1 heart";
        }
        break;
      }
      default:
        assert.fail("Missing independent rule for " + lesson.title);
    }
    assert.equal(deal.answer, expected, deal.hand);

    assert.deepEqual(state, { index: i, choice: null, score: i });
    nextDeal(lesson, state);
    answerDeal(lesson, state, "invalid");
    assert.deepEqual(state, { index: i, choice: null, score: i });
    answerDeal(lesson, state, deal.answer);
    answerDeal(lesson, state, deal.answer);
    assert.deepEqual(state, { index: i, choice: deal.answer, score: i + 1 });
    nextDeal(lesson, state);
  }
  assert.deepEqual(state, newLesson(), "Repeating clears this lesson’s score");
  const deal = lesson.deals[0];
  const wrong = deal.options.find(o => o !== deal.answer);
  answerDeal(lesson, state, wrong);
  answerDeal(lesson, state, deal.answer);
  assert.deepEqual(state, { index: 0, choice: wrong, score: 0 });
}

console.log("Verified " + seen.size + " deals across " + lessons.length + " lessons.");
