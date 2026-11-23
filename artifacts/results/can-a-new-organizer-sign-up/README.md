# Can a new organizer sign up?

Evidence for row [O-1](../../../report/organizer-loops/o-1-sign-up-sign-in.md).

## `sign-up-before-and-after.png`

**What it shows.** The sign-up page with the same form filled in, at commit `897a938` on the left and on `loop/organizer` on the right, after it moved to the design components and lost its unsourced testimonial.

**How it was made.** Each version ran alone on Vite at 1280 by 720 pixels. A Playwright script filled in the same username, email, password and Event Organizer role, read the browser's computed styles, and took a full-page screenshot. The "after" side is uncommitted work on `loop/organizer`.

| Measure | Before | After |
|---|---|---|
| Heading font | Space Grotesk | Inter |
| Field and button font | Roboto | Inter |
| Main button colour | `rgb(17, 24, 39)` | `rgb(219, 39, 119)` |
| Field height | 50 px | 44 px |
| Page height at 1280 by 720 | 856 px | 720 px, so no scrolling |
| Hand-written colour classes in `Register.jsx` | 43 | 0 |
| Lines in `Register.jsx` | 285 | 158 |
| Testimonial on the page | yes | no |

## `one-organizer-four-requests.png`

<a href="one-organizer-four-requests.png"><img src="one-organizer-four-requests.png" width="200" alt="Four requests for one test organizer, old code beside the current branch, with the missing profile row joined to the two 404 responses"></a>

**What it shows.** One test organizer, `naledi.mokoena`, signs up, saves a name, signs back in and opens their profile, at commit `897a938` on the left and on `loop/organizer` on the right. The old code writes no `users_userprofile` row, and red lines join that gap to the 404 responses at steps 2 and 4. The [published picture](https://claude.ai/artifact/PaYrV6yf7Xeh8K7bvx26UJ) is private.

**How it was made.** A Django test ran the four requests once against each version on a throwaway in-memory database and recorded each status, write order and changed row, with password hashes and tokens hidden. The "current branch" side is `loop/organizer` at `34b5989`. Its record file names the code as `897a938` plus O-1's uncommitted changes, and that recorded `backend/main` matches commit `34b5989` file for file, leaving out the database file and the recording test. `one-organizer-four-requests-draw.py` reads the two record files and `one-organizer-four-requests.json` and draws the picture with the drawing helpers from the `hld-diagram` skill's `draw_record.py`.

| File | What it holds |
|---|---|
| `one-organizer-four-requests-old-code.json` | the recorded run at commit `897a938` |
| `one-organizer-four-requests-current-branch.json` | the recorded run on `loop/organizer`, whose backend matches commit `34b5989` |
| `one-organizer-four-requests.json` | the picture's spec: labels, notes and which row fields to show |
| `one-organizer-four-requests-draw.py` | the script that draws the picture |

**What it lets you say.** In this run the old code left the new account with no `users_userprofile` row and returned 404 at steps 2 and 4. The current branch writes that row last at sign-up, saves the name and opens the profile.

**What it cannot say.** These are test rows from one scripted run, so the picture says nothing about accounts already in a real database. Three explanations on it come from reading the code, because the runs did not record them:

- `UserProfileView` returns 404 when it finds no profile row.
- `create_vendor_profile` at `backend/main/vendors/models.py:194` skips an account that already has a `profile`. No run created the row earlier, so the lost vendor profile is read from that check.
- Step 2 succeeds on the current branch because onboarding now calls `ProfileUpdateAPIView`, which edits the account directly. The new row is what fixes step 4.

The label on sign-up write 3, "the same account row", is inferred: the run holds one account and records the update without its values.

**Where it is used.** The [O-1 report page](../../../report/organizer-loops/o-1-sign-up-sign-in.md) links this picture.

## The four final screens

<a href="sign-up-screen.png"><img src="sign-up-screen.png" width="200" alt="The sign-up form with Event Organizer chosen"></a>
<a href="onboarding-screen.png"><img src="onboarding-screen.png" width="200" alt="Onboarding step 1 of 2 with a first and last name filled in"></a>
<a href="onboarding-done-screen.png"><img src="onboarding-done-screen.png" width="200" alt="Onboarding finished, with a Create your first event button"></a>
<a href="log-in-screen.png"><img src="log-in-screen.png" width="200" alt="The login form with the new account filled in"></a>

**What they show.** `sign-up-screen.png`, `onboarding-screen.png`, `onboarding-done-screen.png` and `log-in-screen.png` are one new test organizer moving through row O-1 on the new design.

**How they were made.** `frontend/tests/e2e/organizer-signup.spec.ts` took them while it ran on `loop/organizer` at merge commit `4db8403`, against the worktree's database copy. The crowded navbar is row O-2's work.

**The proof at that commit.** The Django suite passed 144 of 144 tests. The 3 sign-up browser tests passed in 3 of 3 runs, including a sign-up asking for `ADMIN`, which returned 400 and left no account. The 18 role-login, provider-refresh and create-event browser tests passed once.
