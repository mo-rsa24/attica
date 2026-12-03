# C-6: A direct load shows the provider's profile

Back to the [organizer loops board](board.md).

The availability page read `user.id` before the user had arrived, swallowed the error and never
loaded again, so a provider with a profile was asked to create one. Codex fixed it in `59cc8b4`: the
load waits for the user and runs when the user arrives. A load that fails for another reason, such as
a network error, still shows the empty step, because the page ignores fetch errors.

## Outcomes

- [x] 💻 code ran: loading `/provider-availability` directly shows the existing profile, and saving leaves the provider with one profile · `PATCH /api/scheduling/resources/19/` returned 200 and the artist owns one profile, in [the direct load evidence](../../artifacts/results/does-a-direct-load-keep-one-profile/README.md) `verified`

<a href="../../artifacts/results/does-a-direct-load-keep-one-profile/direct-load-shows-profile.png"><img src="../../artifacts/results/does-a-direct-load-keep-one-profile/direct-load-shows-profile.png" width="200" alt="Step 1 of the availability page holding the existing profile"></a>
