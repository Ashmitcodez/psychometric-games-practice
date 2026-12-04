# Cognidrome

Ten timed brain games for practising game-based job assessments. Levels adapt to how you play (right answers move you up, mistakes move you down), and every run is scored on speed and accuracy against the clock.

The interface borrows the look of a LaTeX Beamer presentation (navy section bar, shaded title bands, blocks, booktabs tables, Computer Modern type) in a regular website layout.

**Play it here:** https://ashmitcodez.github.io/psychometric-games-practice/

> Unofficial practice tool. Not affiliated with or endorsed by HireVue or any assessment provider. The games are modelled on publicly described task types; all visuals and sounds are original.

---

## Getting started

1. Open the site and pick a game from the home screen.
2. Read the rules on the game's page, then choose a run length:
   - **Full**: the real game length (2 to 7 minutes depending on the game).
   - **Sprint**: a quick 1 minute run.
3. Press **Practice round (untimed)** first if you're new to a game. You get a few questions with an explanation after each answer, and nothing is timed.
4. Press **Start timed run** when you're ready. A 3, 2, 1 countdown plays, then the clock starts.
5. When time runs out you see your score, accuracy, highest level and average response time, plus a tip on what to improve.

### Mock assessment

The **Start mock assessment** button on the home screen picks four random games and runs them back to back at full length, like a real invite. You get a summary table at the end.

### Scoring and levels

- Every game starts at level 1 and goes up to level 12.
- A correct answer scores `10 × current level` points (some games add a bonus for efficiency), so climbing levels matters more than raw answer count.
- Mistakes and timeouts drop you a level. Below roughly 65% accuracy your level keeps falling, which caps your score.
- Without an account, your best score and last 10 runs for each game are saved in your browser. With an account they are saved to your profile (see below).

### Sound

All sound effects are generated live in the browser. Use the **Sound on / Sound off** button in the top right to mute.

---

## The games

### Numbers and memory

#### Number Forge (practice for Numerosity) · 3 min

- A target number and an operation appear, for example **Make 24 using ×**.
- Tap the numbers that produce the target with that operation. Most puzzles need two numbers; higher levels need three.
- For − and ÷ the bigger number always goes first, so tap order doesn't matter.
- Each puzzle has a 15 second limit (the amber bar).
- Levels add new operations (+, −, ×, ÷, then mixed), bigger numbers and more bubbles.
- **Controls:** click or tap a number to select it; tap again to unselect.
- **Strategy:** estimate first. For × and ÷, the last digit of the target rules out most bubbles instantly.

#### Echo Shapes (practice for Flashback) · 3 min

- Shapes appear one at a time. Decide whether the current shape is the **same as the one N steps back**.
- Level 1 is 1-back (compare with the previous shape). Higher levels move to 2-back, 3-back and 4-back, and add two-colour shapes.
- "Same" means the same shape *and* the same colours in the same places. A changed colour or a flipped colour split counts as different.
- The first N shapes of each block are just for memorising.
- Levels run in blocks of 10 answers: 80%+ moves you up, under 60% moves you down. You have about 4 to 5 seconds per answer.
- **Controls:** **Same** / **Different** buttons, or **→** for Same and **←** for Different.
- **Strategy:** give each shape a short verbal label ("blue star") and keep a rolling list of the last N labels in your head.

#### Recall Chain (practice for Digitspan) · 3 min

- Digits flash in the centre one at a time. From level 4, letters are mixed in.
- When the sequence ends, enter every item **in the same order**.
- The answer is checked as soon as you enter the last item.
- A correct sequence makes the next one longer by one; a mistake makes it shorter. Level 1 starts with 3 items.
- **Controls:** on-screen keypad or your keyboard. Backspace deletes.
- **Strategy:** chunk the sequence into groups of three or four, like a phone number.

#### Light Count (practice for Disconumbers) · 3 min

- Lights on a board switch on one at a time, each briefly showing a number.
- **Part 1:** tap the lights in the same order they lit up. One wrong tap ends this part.
- **Part 2:** pick the total of all the numbers from four options.
- Getting both parts right moves you up a level (longer sequences, then a bigger 4 × 4 board from level 6).
- **Controls:** click or tap the lights; for the total, click an option or press **1** to **4**.
- **Strategy:** keep a running total while the lights flash, and remember the positions as a path shape.

### Spatial and visual

#### Track Slide (practice for Pathfinder) · 5 min

- The board has one empty gap. Slide tiles into it to build an unbroken track from the **green start** (left) to the **red flag** (right).
- Only tiles next to the gap can move. Track that connects to the start turns green, so you can see how far your route reaches.
- Any route counts as long as it joins start to flag.
- Each solved board moves you up a level (more scrambling, then 4 × 4 and 5 × 5 boards). Fewer moves score more.
- **New board** gives a fresh puzzle but counts as a miss.
- **Controls:** click or tap a tile next to the gap, or use the arrow keys to slide the tile on that side into the gap.
- **Strategy:** work backwards from the flag as well as forwards from the start.

#### Snapshot (practice for Puzzle) · 7 min

- A picture appears for a few seconds. Study it.
- It breaks into shuffled pieces. Tap one piece, then tap where it should go: the two pieces swap.
- A piece in its correct spot locks in place with a click.
- Each finished picture moves you up a level (more pieces, less study time). Fewer swaps score more.
- **Controls:** click or tap two pieces to swap them; tap a selected piece again to unselect.
- **Strategy:** memorise two or three landmarks, place the corners first, then the edges, then the middle.

#### Pattern Spin (practice for Shapedance) · 3 min

- A target pattern of coloured shapes sits at the top. Below are several tiles, each turned to a different angle.
- Select **every** tile that shows exactly the target pattern, just rotated. There's always at least one.
- Near misses have one colour or shape changed, two cells swapped, or are **mirror images** (mirrors don't count).
- Press **Check** when done. The round only counts if you find every match and nothing else.
- **Controls:** click or tap tiles to toggle them, then **Check** (or press **Enter**).
- **Strategy:** find one distinctive cell in the target, locate it in each tile, then check its neighbours going clockwise. Mirrors reverse the clockwise order.

#### Odd Out (practice for Singularity) · 3 min

- A grid of dial shapes appears. All are identical except one.
- The odd one differs in exactly one way: hand angle, dot position, shade, size, or a missing dot.
- From level 6 every dial is rotated randomly, so compare the hand and dot **relative to each other**.
- Grids get bigger and the differences subtler as you level up.
- **Controls:** click or tap the odd one.
- **Strategy:** relax your focus across the whole grid and let the odd one pop out before scanning row by row.

### Attention and emotion

#### Red Light (practice for Pulse) · 2 min

- Coloured dots pop up one at a time.
- When a **red** dot appears, press **Space** or tap the board as fast as you can.
- For any other colour, do nothing. Pressing on a non-red dot, or when no dot is showing, is a mistake. Missing a red dot is also a mistake.
- Levels speed things up and add look-alike colours (orange, pink).
- **Controls:** Space, or tap or click anywhere on the board.
- **Strategy:** wait for the colour, not the movement. A false press costs more than a slightly slow hit.

#### Face Read (practice for E-Motions) · 4 min

- A face appears. Choose the emotion that matches its expression: happy, sad, angry, surprised, afraid or disgusted.
- Early levels show strong expressions with 4 options. Later levels show subtler expressions, all 6 options, and from level 7 the face only shows briefly.
- You have 8 seconds per face.
- **Controls:** click an emotion, or press its number key (**1** to **6**).
- **Strategy:** read brows and mouth together. Raised inner brows suggest sad or afraid; lowered, pinched brows suggest angry or disgusted. Wide eyes plus a round open mouth means surprised; wide eyes plus a stretched mouth means afraid.

---

## Accounts and progress tracking

You can play without an account; scores are then kept in your browser. Signing in adds:

- **Every timed run saved** to your profile with its date, score, accuracy and highest level.
- **Best scores per game**, kept separately for full-length runs and 1 minute sprints, on any device you sign in from.
- **A progress graph** on your profile: pick a game from the dropdown, choose Full length or Sprint, and see your score for every run over time with a best-so-far line. Hover (or use the arrow keys) to read each run; a table view is one click away.
- **Import**: runs played in a browser before you signed in can be added to your account from the profile page.

### Signing in

- **Continue with Google**: use your Gmail or any Google account. Your password stays with Google.
- **Email and password**: create an account with your name, email and a password of at least 8 characters. "Forgot password?" sends a reset link to your email.

### How passwords and data are protected

- Accounts are handled by **Firebase Authentication**. Passwords are sent straight to Firebase over HTTPS and stored only as salted scrypt hashes; this site never sees, stores or logs a password.
- Scores are stored in **Cloud Firestore** (Sydney region). The security rules in [`firestore.rules`](firestore.rules) only let a signed-in user read and write their own profile and runs, reject malformed scores, and make saved runs read-only.
- You can delete your account and all saved runs from the profile page at any time.
- The Firebase web config in `src/cloud.js` is a public identifier, not a secret; access is controlled by the security rules above.

---

## Running it locally

The whole site is a single self-contained `index.html` with no dependencies. Download it and open it in any modern browser.

To edit the games, change the files in `src/` and rebuild:

```bash
python3 build.py   # inlines src/style.css and src/*.js into index.html
```

| File | Contents |
| --- | --- |
| `src/template.html` | Page shell |
| `src/style.css` | All styles |
| `src/core.js` | App shell, game runner, scoring, sound engine, shapes |
| `src/cloud.js` | Accounts and saved scores (Firebase Authentication + Firestore) |
| `src/account.js` | Sign-in, profile page and the progress chart |
| `src/games/numbers.js` | Number Forge, Echo Shapes, Recall Chain, Light Count |
| `src/games/spatial.js` | Track Slide, Snapshot, Pattern Spin, Odd Out |
| `src/games/people.js` | Red Light, Face Read |
