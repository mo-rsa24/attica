# C-11: The week as seven day columns

Back to the [organizer loops board](board.md).

The week was a list of windows, so a provider had to read each line to see which days were open. It
is now seven day columns, following the
[wide-screen design](../../artifacts/notes/the-design-system/availability-wide/README.md).

## Outcomes

- [x] 💻 code ran: windows show under their day · three windows in seven columns at 1440 pixels and two boxes per row at 390; [the pictures](../../artifacts/results/does-the-week-show-by-day/README.md) `verified`
- [x] 💻 code ran: windows can be added and removed · add 201, remove 204, and a reload shows the same three `verified`
- [x] 💻 code ran: the page refuses a bad window before sending it · an overlap and an equal start and end each showed a message and sent no request; a window starting when another ends was accepted `verified`
- [x] 💻 code ran: a refused delete keeps the window and says so · a forced 500 left Friday on screen `verified`

<a href="../../artifacts/results/does-the-week-show-by-day/week-1440.png"><img src="../../artifacts/results/does-the-week-show-by-day/week-1440.png" width="200" alt="The week as seven day columns at 1440 pixels"></a>

## Still open

The server accepts a window that ends before it starts, and one that overlaps another: both returned
201. Only the page refuses them. It is on the
[backlog](../../artifacts/notes/progress/backlog.md).
