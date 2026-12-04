# C-8: "All set" only when it is true

Back to the [organizer loops board](board.md).

The finish screen said organizers could find the provider whatever they had entered. Codex fixed it
in `7bebff0`: it needs a display name and one active weekly window of the provider's own, and it says
searchable dates open at the next scheduled update. `e0899c1` makes the page fill the window with no
scroll and spaces the two buttons.

## Outcomes

- [x] 💻 code ran: with no weekly window the finish screen names what is missing and links back to step 3; with a window it says the setup is complete; both fill the window at 1440 and 390 pixels · both states walked, page height equal to window height, in [the all-set evidence](../../artifacts/results/is-all-set-true/README.md) `verified`

<a href="../../artifacts/results/is-all-set-true/no-window-desktop.png"><img src="../../artifacts/results/is-all-set-true/no-window-desktop.png" width="200" alt="The finish screen naming the missing weekly window"></a>
<a href="../../artifacts/results/is-all-set-true/ready-desktop.png"><img src="../../artifacts/results/is-all-set-true/ready-desktop.png" width="200" alt="The finish screen saying the provider is all set"></a>
