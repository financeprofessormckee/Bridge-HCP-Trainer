# Count the High Card Points

A tiny browser drill for bridge players. It deals a random 13-card hand, you type
the high card point (HCP) count, and it checks you — then reveals the breakdown.

**Play it:** https://financeprofessormckee.github.io/Bridge-HCP-Trainer/

**Scoring:** A = 4, K = 3, Q = 2, J = 1.

## How to use it

- Type your HCP count and press **Enter** (or click **Check**).
- Press **Enter** again (or **Next hand** / the **N** key) to deal a fresh hand.
- The strip at the bottom tracks your current streak, best streak (saved in your
  browser), accuracy, and hands played.

No accounts, no sign-in, nothing leaves your browser. Just three static files —
plain HTML, CSS, and JavaScript, no build step.

## Run it locally

Either double-click `index.html`, or serve the folder and open the address it
prints:

```
python -m http.server 8000
```

## Tests

```
node tests/model-tests.cjs
```

Checks dealing (13 distinct cards from one deck), HCP counts and breakdowns for hands
built by hand, and the Check step. Needs only Node; `app.js` is unchanged.

## Deploying (GitHub Pages)

The repo is ready to deploy as-is: the files live at the root and a `.nojekyll`
marker tells Pages to serve them without Jekyll processing. In the repo's
**Settings → Pages**, set the source to the `main` branch (root) and the site
publishes at the URL above.

## Possible future additions (not built yet)

- Distribution points (void = 3, singleton = 2, doubleton = 1) and a total.
- A "would you open this hand?" yes/no follow-up.
- A timed speed round.
