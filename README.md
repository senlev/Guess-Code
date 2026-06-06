# 🔒 Guess The Code

A Mastermind-style deduction game inspired by the classic "Guess The Code"
puzzle. Read the clues, reason out which 3 unique digits open the lock, and
enter your answer.

## Play

Open `index.html` in any browser — no build step, no dependencies.

```bash
# optional: serve locally
python3 -m http.server 8000
# then visit http://localhost:8000
```

## How it works

- Each round generates a random secret of **3 unique digits**.
- Clue rows are generated so that every clue is true for the secret **and the
  full set has the secret as its one unique solution** — so the puzzle is
  always solvable by pure deduction.
- Clues use the same wording as the original puzzle:
  - **right place** — correct digit, correct position
  - **wrong place** — correct digit, wrong position
  - **Nothing correct** — none of those digits are in the code

## Features

- New random puzzle every round (replayable)
- Input validation (3 unique digits, 0–9)
- 💡 Hints (reveal a digit, at a score cost)
- Win modal with solve time, tries, and score
- Live score + persistent streak (saved in `localStorage`)
- Solve timer
- 📋 Wordle-style share button (copies your result to the clipboard)

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Markup / layout |
| `styles.css` | Styling |
| `script.js` | Puzzle generator + game logic |
