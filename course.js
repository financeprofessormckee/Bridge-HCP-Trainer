"use strict";

// Hands run from spades to clubs. T is ten and a dash is a void.
const lessons = [
  {
    title: "High cards",
    tip: "An ace counts 4 high card points (HCP), a king 3, a queen 2 and a jack 1. Tens and lower cards count zero. Add all four suits.",
    question: "How many HCP do you hold?",
    deals: [
      {
        hand: "JT84 963 852 764", options: ["0", "1", "2"], answer: "1",
        why: "The jack of spades earns 1. The ten beside it adds nothing."
      },
      {
        hand: "A75 864 K932 A65", options: ["7", "8", "11"], answer: "11",
        why: "Count both aces. Spades give 4, diamonds 3 and clubs 4. That makes 11."
      },
      {
        hand: "965 KQJ7 T64 832", options: ["5", "6", "7"], answer: "6",
        why: "All the points are in hearts. The king, queen and jack give 3 + 2 + 1 = 6."
      },
      {
        hand: "AQ863 7 K952 K64", options: ["12", "13", "14"], answer: "12",
        why: "The ace and queen of spades give 6. Two kings add 6 more. The lone heart adds no HCP."
      }
    ]
  },
  {
    title: "Short suits",
    tip: "Count distribution points alone. A void (no cards) earns 3, a singleton (one card) earns 2 and a doubleton (two cards) earns 1. Longer suits earn zero. Short suits can help you win tricks with trumps once you and partner have a fit.",
    question: "How many distribution points do you hold?",
    deals: [
      {
        hand: "A864 K73 QJ5 982", options: ["0", "1", "3"], answer: "0",
        why: "The lengths are 4, 3, 3 and 3. Every suit has at least three cards, so the short-suit count is zero."
      },
      {
        hand: "A8642 K973 QJ 82", options: ["1", "2", "3"], answer: "2",
        why: "Diamonds and clubs are both doubletons. Each earns 1. The diamond honors belong in the separate HCP count."
      },
      {
        hand: "A8642 K QJ65 982", options: ["1", "2", "5"], answer: "2",
        why: "The lone heart is a singleton. Its length earns 2 distribution points. Its rank gives 3 HCP when you count high cards."
      },
      {
        hand: "A8642 K973 QJ65 -", options: ["0", "2", "3"], answer: "3",
        why: "No clubs means a void, worth 3. These four hands all have the same 10 HCP. Changing the suit lengths changed only the distribution count."
      }
    ]
  },
  {
    title: "Rule of 20",
    tip: "Imagine you are first or second to bid and nobody has opened. Add HCP to the lengths of the two longest suits. Leave out distribution points. In the quick drill, open with 12 or more HCP or a sum of at least 20. At the table, this is a guide for close decisions.",
    question: "Which sum and decision match the quick drill?",
    deals: [
      {
        hand: "862 AQ74 KQ93 85", options: ["18 · Pass", "19 · Pass", "20 · Open"], answer: "19 · Pass",
        why: "Hearts give 6 HCP and diamonds 5. Add the two four-card suits. 11 + 4 + 4 = 19, one short."
      },
      {
        hand: "86 AQ742 KQ93 85", options: ["19 · Pass", "20 · Open", "21 · Open"], answer: "20 · Open",
        why: "A fifth heart changes the decision at the same 11 HCP. With 11 + 5 + 4 = 20, you reach the threshold exactly."
      },
      {
        hand: "86 AQ742 KQ953 8", options: ["19 · Pass", "20 · Open", "21 · Open"], answer: "21 · Open",
        why: "The two longest suits can tie. Count both five-card suits once. 11 + 5 + 5 = 21."
      },
      {
        hand: "J86 AQ74 KQ9 852", options: ["19 · Open", "19 · Pass", "20 · Open"], answer: "19 · Open",
        why: "The spade jack brings the HCP count to 12. The sum is 12 + 4 + 3 = 19. The drill opens on high cards alone this time."
      }
    ]
  },
  {
    title: "Opening bids",
    tip: "You have enough to open. A bid of one aims for seven tricks. We choose a five-card major (hearts or spades) first here. Otherwise bid 1NT (no trump) with 15–17 HCP and a balanced 4-3-3-3, 4-4-3-2 or 5-3-3-2 shape, in any suit order. Next try the longer minor (clubs or diamonds). With equal minors choose clubs at 3–3 and diamonds at 4–4.",
    question: "Nobody has bid. What do you open?",
    deals: [
      {
        hand: "K73 AQ84 K62 K95", options: ["1 club", "1 heart", "1NT"], answer: "1NT",
        why: "You have 15 HCP and a balanced hand. Four hearts fall short of a five-card major, so open at the bottom of the 1NT range."
      },
      {
        hand: "K73 AQ854 K62 K9", options: ["1 heart", "1NT", "1 diamond"], answer: "1 heart",
        why: "You still have 15 HCP, now with five hearts. SAYC also allows 1NT with a balanced five-card major. This lesson’s agreement shows the major first."
      },
      {
        hand: "KQ986 A742 K5 J6", options: ["1 heart", "1 spade", "1NT"], answer: "1 spade",
        why: "Your 13 HCP include 5 in spades. The five spades qualify as an opening major. Hearts have only four cards."
      },
      {
        hand: "A83 K6 Q4 AK8652", options: ["1NT", "1 diamond", "1 club"], answer: "1 club",
        why: "You have 16 HCP but a 6-3-2-2 shape. That falls outside our balanced shapes. Show the six-card minor."
      },
      {
        hand: "AK84 Q73 K62 Q95", options: ["1 spade", "1 club", "1 diamond"], answer: "1 club",
        why: "At 14 HCP you are below the 1NT range. You have only four spades. Three clubs and three diamonds point to clubs."
      },
      {
        hand: "AQ7 K8 KJ64 AJ52", options: ["1 diamond", "1 club", "1NT"], answer: "1 diamond",
        why: "At 18 HCP you are above the 1NT range and have no five-card major. With four cards in each minor, start with diamonds."
      }
    ]
  },
  {
    title: "First replies",
    tip: "Partner opened and the opponents passed. At the same level, bids go up from clubs to diamonds, hearts, spades and no trump. Here you hold a balanced hand with at most 9 HCP. Pass below 6. Otherwise raise partner’s major to two with at least three cards in support. Over a minor, show a four-card major at one. Without a fit or a major you can show at one, bid 1NT. These examples leave stronger hands for later.",
    deals: [
      {
        hand: "862 K74 A853 J62", question: "Partner opens 1 heart. What do you reply?",
        options: ["Pass", "1NT", "2 hearts"], answer: "2 hearts",
        why: "You have 8 HCP and three hearts. Partner’s five or more give you a fit of at least eight hearts together. Raise one level."
      },
      {
        hand: "873 K965 Q42 J73", question: "Partner opens 1 club. What do you reply?",
        options: ["1 heart", "1NT", "Pass"], answer: "1 heart",
        why: "You have 6 HCP. Show your four hearts at the one level. As responder, four cards suffice to suggest this major."
      },
      {
        hand: "AQ74 862 953 K72", question: "Partner opens 1 diamond. What do you reply?",
        options: ["2 diamonds", "1 spade", "1NT"], answer: "1 spade",
        why: "Your 9 HCP give you a reply. Show the four spades so partner can tell you about support."
      },
      {
        hand: "Q874 963 852 J64", question: "Partner opens 1 diamond. What do you reply?",
        options: ["1 spade", "1NT", "Pass"], answer: "Pass",
        why: "You have four spades again, but a queen and a jack give only 3 HCP. This hand is too weak for a reply."
      },
      {
        hand: "84 K963 Q752 Q84", question: "Partner opens 1 spade. What do you reply?",
        options: ["1NT", "2 hearts", "2 spades"], answer: "1NT",
        why: "Your 7 HCP are enough to respond. Two spades fall short of support. Hearts would have to come in at the two level, which takes more strength."
      },
      {
        hand: "K98 Q74 8763 A52", question: "Partner opens 1 spade. What do you reply?",
        options: ["1NT", "2 spades", "2 diamonds"], answer: "2 spades",
        why: "Your 9 HCP and three spades give you a simple raise. Partner now knows you have support."
      }
    ]
  }
];

function newLesson() {
  return { index: 0, choice: null, score: 0 };
}

function answerDeal(lesson, state, choice) {
  const deal = lesson.deals[state.index];
  if (state.choice !== null || !deal.options.includes(choice)) return;
  state.choice = choice;
  if (choice === deal.answer) state.score++;
}

function nextDeal(lesson, state) {
  if (state.choice === null) return;
  if (state.index + 1 === lesson.deals.length) {
    Object.assign(state, newLesson());
  } else {
    state.index++;
    state.choice = null;
  }
}

function startCourse() {
  const byId = id => document.getElementById(id);
  const states = lessons.map(newLesson);
  let current = 0;

  function element(tag, text, className) {
    const item = document.createElement(tag);
    item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  function showHand(hand) {
    const suits = ["Spades", "Hearts", "Diamonds", "Clubs"];
    const ranks = { A: "ace", K: "king", Q: "queen", J: "jack", T: "10", "-": "void" };
    byId("hand").replaceChildren();
    hand.split(" ").forEach((cards, i) => {
      const color = i === 1 || i === 2 ? "red" : "black";
      const pip = "♠♥♦♣"[i];
      const row = element("div", "", "suit-row");
      row.setAttribute("role", "listitem");
      const words = [...cards].map(r => ranks[r] || r).join(", ");
      row.append(element("span", suits[i] + ", " + words, "spoken"));
      row.append(element("span", pip, "suit-label " + color));
      for (const rank of cards) {
        if (rank === "-") {
          row.append(element("span", "Void", "card void"));
        } else {
          const card = element("span", "", "card " + color);
          card.append(element("span", rank === "T" ? "10" : rank, "rank"), element("span", pip, "pip"));
          row.append(card);
        }
      }
      for (const child of [...row.children].slice(1)) child.setAttribute("aria-hidden", "true");
      byId("hand").append(row);
    });
  }

  function render(focus) {
    const lesson = lessons[current];
    const state = states[current];
    const deal = lesson.deals[state.index];
    const answered = state.choice !== null;
    const last = state.index + 1 === lesson.deals.length;

    [...byId("lessons").children].forEach((button, i) => {
      if (i === current) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    byId("topic").textContent = lesson.title;
    byId("progress").textContent = "Hand " + (state.index + 1) + " of " + lesson.deals.length;
    byId("tip").textContent = lesson.tip;
    byId("question").textContent = deal.question || lesson.question;
    showHand(deal.hand);
    byId("choices").replaceChildren();
    for (const choice of deal.options) {
      const button = element("button", choice);
      button.type = "button";
      button.disabled = answered;
      if (choice === state.choice) button.classList.add("chosen");
      button.onclick = () => {
        answerDeal(lesson, state, choice);
        render("result");
      };
      byId("choices").append(button);
    }

    byId("feedback").hidden = !answered;
    if (answered) {
      byId("result").textContent = state.choice === deal.answer
        ? "Correct — " + deal.answer
        : "You chose " + state.choice + ". The answer is " + deal.answer + ".";
      const score = last ? " Lesson score " + state.score + " out of " + lesson.deals.length + "." : "";
      byId("why").textContent = deal.why + score;
      byId("next").textContent = last ? "Repeat lesson" : "Next hand";
    }
    byId("continue").hidden = !answered || !last || current + 1 === lessons.length;
    if (focus) byId(focus).focus();
  }

  lessons.forEach((lesson, i) => {
    const button = element("button", (i + 1) + ". " + lesson.title, "secondary");
    button.type = "button";
    button.onclick = () => {
      current = i;
      render("topic");
    };
    byId("lessons").append(button);
  });
  byId("continue").onclick = () => {
    current++;
    render("topic");
  };
  byId("next").onclick = () => {
    nextDeal(lessons[current], states[current]);
    render("topic");
  };
  render();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { lessons, newLesson, answerDeal, nextDeal };
} else {
  startCourse();
}
