/* ============================================================
   Guess The Code — a Mastermind-style deduction game.

   Each round generates a secret of 3 unique digits and a set of
   clue rows. Every clue is true for the secret, and the full set
   has the secret as its UNIQUE solution, so the puzzle is always
   fairly solvable by pure deduction.
   ============================================================ */

// ---- Build the universe of valid codes: 3 unique digits (0-9). ----
const ALL_CODES = (() => {
  const codes = [];
  for (let a = 0; a < 10; a++)
    for (let b = 0; b < 10; b++)
      for (let c = 0; c < 10; c++)
        if (a !== b && a !== c && b !== c) codes.push([a, b, c]);
  return codes;
})();

/** Feedback of a guess against a code:
 *  pos   = digits in the correct position
 *  wrong = digits present in the code but in the wrong position */
function feedback(guess, code) {
  let pos = 0;
  let present = 0;
  for (let i = 0; i < 3; i++) {
    if (guess[i] === code[i]) pos++;
    if (code.includes(guess[i])) present++;
  }
  return { pos, wrong: present - pos };
}

/** Is `code` consistent with the clue (same feedback signature)? */
function consistent(code, clue) {
  const f = feedback(clue.guess, code);
  return f.pos === clue.pos && f.wrong === clue.wrong;
}

function sameCode(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Human-readable clue label, mirroring the source image's wording. */
function labelFor(clue) {
  const word = (n) => (n === 1 ? "One digit" : `${n} digits`);
  if (clue.pos === 0 && clue.wrong === 0) {
    return '<span class="tag-none">Nothing correct</span>';
  }
  const parts = [];
  if (clue.pos > 0)
    parts.push(`<span class="tag-right">${word(clue.pos)} correct, right place</span>`);
  if (clue.wrong > 0)
    parts.push(`<span class="tag-wrong">${word(clue.wrong)} correct, wrong place</span>`);
  return parts.join("<br>");
}

/** Generate a secret + clue set with a guaranteed unique solution. */
function generatePuzzle() {
  for (let attempt = 0; attempt < 200; attempt++) {
    const secret = ALL_CODES[Math.floor(Math.random() * ALL_CODES.length)];

    // Prefer "simple" clues (at most one digit correct) like the image,
    // by ordering the guess pool to put simple-feedback guesses first.
    const pool = shuffle(ALL_CODES)
      .filter((g) => !sameCode(g, secret))
      .map((g) => ({ g, f: feedback(g, secret) }))
      .sort((x, y) => x.f.pos + x.f.wrong - (y.f.pos + y.f.wrong));

    let candidates = ALL_CODES.slice();
    const clues = [];

    // Phase 1: add only informative clues until the secret is unique.
    for (const { g, f } of pool) {
      if (candidates.length <= 1) break;
      const clue = { guess: g, pos: f.pos, wrong: f.wrong };
      const next = candidates.filter((c) => consistent(c, clue));
      if (next.length < candidates.length) {
        clues.push(clue);
        candidates = next;
      }
    }

    if (candidates.length !== 1 || !sameCode(candidates[0], secret)) continue;

    // Phase 2: pad to at least 5 rows with extra true (redundant) clues,
    // so the board looks and reads like the original puzzle.
    const used = new Set(clues.map((c) => c.guess.join("")));
    for (const { g, f } of pool) {
      if (clues.length >= 5) break;
      const key = g.join("");
      if (used.has(key)) continue;
      used.add(key);
      clues.push({ guess: g, pos: f.pos, wrong: f.wrong });
    }

    return { secret, clues: shuffle(clues) };
  }
  // Extremely unlikely fallback.
  return { secret: [3, 8, 6], clues: [] };
}

// ============================================================
//  Game state + UI
// ============================================================
const els = {
  boxes: Array.from(document.querySelectorAll(".digit-box")),
  form: document.getElementById("guess-form"),
  message: document.getElementById("message"),
  submit: document.getElementById("submit-btn"),
  hint: document.getElementById("hint-btn"),
  newGame: document.getElementById("new-btn"),
  timer: document.getElementById("timer"),
  tries: document.getElementById("tries"),
  score: document.getElementById("score"),
  streak: document.getElementById("streak"),
  clues: document.getElementById("clues"),
  modal: document.getElementById("modal"),
  modalTitle: document.getElementById("modal-title"),
  modalBody: document.getElementById("modal-body"),
  share: document.getElementById("share-btn"),
  modalNew: document.getElementById("modal-new-btn"),
  shareStatus: document.getElementById("share-status"),
};

const START_SCORE = 1000;
const PENALTY_TRY = 60;
const PENALTY_HINT = 150;
const PENALTY_PER_SEC = 2;
const MAX_HINTS = 2;

let state = {};
let streak = Number(localStorage.getItem("gtc_streak") || 0);

function newGame() {
  const { secret, clues } = generatePuzzle();
  state = {
    secret,
    clues,
    tries: 0,
    hintsUsed: 0,
    solved: false,
    startTime: Date.now(),
  };
  els.streak.textContent = streak;
  renderClues();
  resetInputs();
  els.message.textContent = "";
  els.message.className = "message";
  els.tries.textContent = "0";
  updateScore();
  els.hint.disabled = false;
  els.submit.disabled = false;
  els.boxes.forEach((b) => (b.disabled = false));
  hideModal();
  els.boxes[0].focus();
  startTimer();
}

function resetInputs() {
  els.boxes.forEach((b) => {
    b.value = "";
    b.className = "digit-box";
  });
}

function renderClues() {
  els.clues.innerHTML = "";
  state.clues.forEach((clue, i) => {
    const li = document.createElement("li");
    li.className = "clue";
    li.style.animationDelay = `${i * 0.06}s`;
    const digits = clue.guess
      .map((d) => `<div class="clue-cell">${d}</div>`)
      .join("");
    li.innerHTML = `
      <div class="clue-digits">${digits}</div>
      <div class="clue-label">${labelFor(clue)}</div>`;
    els.clues.appendChild(li);
  });
}

// ---- Timer ----
let timerId = null;
function startTimer() {
  clearInterval(timerId);
  timerId = setInterval(tick, 1000);
  tick();
}
function elapsedSeconds() {
  return Math.floor((Date.now() - state.startTime) / 1000);
}
function tick() {
  const s = elapsedSeconds();
  const m = Math.floor(s / 60);
  els.timer.textContent = `${m}:${String(s % 60).padStart(2, "0")}`;
  if (!state.solved) updateScore();
}

function currentScore() {
  let score =
    START_SCORE -
    state.tries * PENALTY_TRY -
    state.hintsUsed * PENALTY_HINT -
    elapsedSeconds() * PENALTY_PER_SEC;
  return Math.max(50, score);
}
function updateScore() {
  els.score.textContent = currentScore();
}

// ---- Input helpers ----
function readGuess() {
  return els.boxes.map((b) => b.value.trim());
}

function validate(vals) {
  if (vals.some((v) => v === "")) return "Fill in all 3 digits.";
  if (vals.some((v) => !/^[0-9]$/.test(v))) return "Digits 0–9 only.";
  const set = new Set(vals);
  if (set.size !== 3) return "Digits must be unique.";
  return null;
}

function shakeInputs() {
  els.boxes.forEach((b) => {
    b.classList.remove("shake");
    void b.offsetWidth; // restart animation
    b.classList.add("shake");
  });
}

function setMessage(text, kind) {
  els.message.textContent = text;
  els.message.className = "message" + (kind ? " " + kind : "");
}

function submitGuess() {
  if (state.solved) return;
  const vals = readGuess();
  const err = validate(vals);
  if (err) {
    setMessage(err, "bad");
    shakeInputs();
    return;
  }

  state.tries++;
  els.tries.textContent = state.tries;
  const guess = vals.map(Number);

  if (sameCode(guess, state.secret)) {
    win();
  } else {
    setMessage("Not the code — re-read the clues. 🔍", "bad");
    shakeInputs();
    updateScore();
  }
}

function useHint() {
  if (state.solved || state.hintsUsed >= MAX_HINTS) return;
  // Reveal one not-yet-locked digit in its correct position.
  const lockable = els.boxes
    .map((b, i) => i)
    .filter((i) => !els.boxes[i].classList.contains("locked"));
  if (lockable.length === 0) return;
  const i = lockable[Math.floor(Math.random() * lockable.length)];
  const box = els.boxes[i];
  box.value = state.secret[i];
  box.classList.add("locked");
  box.disabled = true;
  state.hintsUsed++;
  if (state.hintsUsed >= MAX_HINTS) els.hint.disabled = true;
  setMessage(`Hint: position ${i + 1} is ${state.secret[i]}.`, "");
  updateScore();
}

function win() {
  state.solved = true;
  clearInterval(timerId);
  els.boxes.forEach((b, i) => {
    b.value = state.secret[i];
    b.classList.add("locked");
    b.disabled = true;
  });
  els.submit.disabled = true;
  els.hint.disabled = true;
  streak++;
  localStorage.setItem("gtc_streak", streak);
  els.streak.textContent = streak;
  updateScore();
  showWinModal();
}

// ---- Modal + share ----
function showWinModal() {
  const s = elapsedSeconds();
  const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  els.modalTitle.textContent = "🎉 Cracked it!";
  els.modalBody.textContent =
    `The code was ${state.secret.join("")}.\n` +
    `Solved in ${state.tries} ${state.tries === 1 ? "try" : "tries"} · ${time}\n` +
    `Score ${currentScore()} · Streak ${streak} 🔥`;
  els.shareStatus.textContent = "";
  els.modal.classList.remove("hidden");
}
function hideModal() {
  els.modal.classList.add("hidden");
}

function shareResult() {
  const s = elapsedSeconds();
  const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const text =
    `🔒 Guess The Code\n` +
    `Cracked in ${state.tries} ${state.tries === 1 ? "try" : "tries"} · ⏱ ${time}\n` +
    `💡 Hints: ${state.hintsUsed}/${MAX_HINTS} · 🏆 ${currentScore()} pts · 🔥 Streak ${streak}\n` +
    `Can you beat me?`;

  const done = () => {
    els.shareStatus.textContent = "Copied to clipboard!";
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
  function fallbackCopy() {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (_) {}
    document.body.removeChild(ta);
    done();
  }
}

// ---- Wiring ----
els.boxes.forEach((box, i) => {
  box.addEventListener("input", () => {
    box.value = box.value.replace(/[^0-9]/g, "");
    box.classList.toggle("filled", box.value !== "");
    if (box.value && i < els.boxes.length - 1) {
      const next = nextEditable(i + 1);
      if (next) next.focus();
    }
  });
  box.addEventListener("keydown", (e) => {
    if (e.key === "Backspace" && !box.value && i > 0) {
      const prev = prevEditable(i - 1);
      if (prev) { prev.focus(); }
    } else if (e.key === "Enter") {
      e.preventDefault();
      submitGuess();
    } else if (e.key === "ArrowLeft" && i > 0) {
      els.boxes[i - 1].focus();
    } else if (e.key === "ArrowRight" && i < els.boxes.length - 1) {
      els.boxes[i + 1].focus();
    }
  });
});

function nextEditable(from) {
  for (let i = from; i < els.boxes.length; i++)
    if (!els.boxes[i].disabled) return els.boxes[i];
  return null;
}
function prevEditable(from) {
  for (let i = from; i >= 0; i--)
    if (!els.boxes[i].disabled) return els.boxes[i];
  return null;
}

els.form.addEventListener("submit", (e) => e.preventDefault());
els.submit.addEventListener("click", submitGuess);
els.hint.addEventListener("click", useHint);
els.newGame.addEventListener("click", newGame);
els.modalNew.addEventListener("click", newGame);
els.share.addEventListener("click", shareResult);
els.modal.addEventListener("click", (e) => {
  if (e.target === els.modal) hideModal();
});

newGame();
