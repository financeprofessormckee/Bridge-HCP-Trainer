# Count the High Card Points

A tiny browser drill for bridge players. It deals a random 13-card hand, you type
the high card point (HCP) count, and it checks you — then reveals the breakdown.

**Play it:** https://financeprofessormckee.github.io/Bridge-HCP-Trainer/

**Scoring:** A = 4, K = 3, Q = 2, J = 1.

After you answer, it also shows distribution points for short suits
(void = 3, singleton = 2, doubleton = 1) and the HCP + distribution total.
You are only asked for the HCP count.

## How to use it

- Type your HCP count and press **Enter** (or click **Check**).
- After the check, answer **Would you open this hand?** with **Yes, open** or
  **No, pass**. The trainer opens with 12 or more HCP, or with fewer when the
  Rule of 20 holds (HCP plus the lengths of the two longest suits is 20 or more),
  and explains its answer. This follow-up is practice only and doesn't change your
  streak or accuracy.
- Press **Enter** again (or click **Next hand**, or press **N** while it is focused)
  to deal a fresh hand.
- **Timed round (60s)** starts a one-minute round: count as many hands as you can
  before the clock runs out, then see how many you got right. The score stays up
  until you start another round. Hands in a round count toward the stats strip
  too; a hand left unanswered at the buzzer doesn't.
- The strip at the bottom tracks your current streak, best streak (saved in your
  browser), accuracy, and hands played.

No accounts, no sign-in, nothing leaves your browser. The drill and course use
plain HTML, CSS, and JavaScript, no build step.

## Guided course

Open **Try the guided course** below the drill or open `course.html` directly.
The five lessons cover high cards, short suits, the Rule of 20, one-level
openings and simple replies. Pick any lesson. Click an answer or use Tab
and Enter for an explanation. Each lesson has its own score. Repeat a
lesson to start it fresh. Reloading the page clears course progress. The
drill’s streak and timed round stay separate.

The bidding examples use a beginner subset of the
[ACBL Standard American Yellow Card system](https://web2.acbl.org/documentLibrary/play/sayc_book.pdf).
We show a five-card major before considering 1NT in these hands. SAYC
also allows 1NT with a balanced five-card major. The quick drill uses its
own 12 HCP shortcut alongside the
[Rule of 20](https://cdn.acbl.org/assets/documents/teachers/Teacher-Manuals/Commonly-Used-Conventions-Lesson-3.pdf#page=8).
Both links are optional references. The course runs without a connection.

## Run it locally

Either double-click `index.html`, or serve the folder and open the address it
prints:

```
python -m http.server 8000
```

## Tests

```
node tests/model-tests.cjs
node tests/course-tests.cjs
```

Checks dealing (13 distinct cards from one deck), HCP counts and breakdowns for hands
built by hand, distribution points and totals, the Check step, the timed round's clock
and scoring, and the "would you open this hand?" follow-up. Needs only Node.

## Deploying (GitHub Pages)

The repo is ready to deploy as-is: the files live at the root and a `.nojekyll`
marker tells Pages to serve them without Jekyll processing. In the repo's
**Settings → Pages**, set the source to the `main` branch (root) and the site
publishes at the URL above.
