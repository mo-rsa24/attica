"""Builds the three comparison pictures and widths.txt from sweep output folders.

    python tests/e2e/tools/make-side-rail-pictures.py <branch wide shots> <branch narrow shots> <main 1440 shots> <main phone shots> <previews> <out folder>

Each shots folder is the output of frontend/tests/e2e/tools/sweep-screens.cjs.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

wide, narrow, main_wide, main_phone, previews, out = (Path(p) for p in sys.argv[1:7])
FONT = ImageFont.load_default(size=28)
HEIGHTS = {390: 844, 1440: 900, 1920: 1080}


def shot(folder, name, width):
    """The first window of a screenshot, without the rest of a long page."""
    image = Image.open(folder / f'{name}.{width}.png').convert('RGB')
    canvas = Image.new('RGB', (image.width, HEIGHTS[width]), 'white')
    canvas.paste(image.crop((0, 0, image.width, min(image.height, HEIGHTS[width]))), (0, 0))
    return canvas


def fit(image, width):
    return image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)


def sheet(rows, cell, path, gap=24):
    """rows: [(title, [(label, image), ...]), ...]"""
    drawn = [(title, [(label, fit(image, cell)) for label, image in items]) for title, items in rows]
    total_w = max(len(items) for _, items in drawn) * (cell + gap) + gap
    total_h = sum(88 + max(i.height for _, i in items) + gap for _, items in drawn) + gap
    page = Image.new('RGB', (total_w, total_h), (205, 208, 214))
    pen = ImageDraw.Draw(page)
    y = gap
    for title, items in drawn:
        pen.text((gap, y), title, fill=(17, 24, 39), font=FONT)
        for n, (label, image) in enumerate(items):
            x = gap + n * (cell + gap)
            pen.text((x, y + 44), label, fill=(55, 65, 81), font=FONT)
            page.paste(image, (x, y + 84))
        y += 88 + max(i.height for _, i in items) + gap
    page.save(path, optimize=True)


def board(name):
    return Image.open(previews / f'{name}.png').convert('RGB')


boards = [
    ('Events list, 1440', '01-events-list', 'organizer_events', 1440),
    ('Events list, 1920', '01-events-list-at-1920', 'organizer_events', 1920),
    ('My work, 1440', '02-my-work', 'organizer_my-events', 1440),
    ('My work, 1920', '02-my-work-at-1920', 'organizer_my-events', 1920),
    ('One event page', '03-event-page', 'organizer_events_id', 1440),
    ('Create event workspace', '04-create-event', 'organizer_events_new_draft', 1440),
    ('Provider dashboard', '05-provider-dashboard', 'service_provider-dashboard', 1440),
    ('Provider availability', '06-provider-availability', 'service_provider-availability', 1440),
    ('Messages', '07-messages', 'service_dm_id', 1440),
]
rows = [(title, [('Board', board(preview)), ('Built', shot(wide, name, width))]) for title, preview, name, width in boards]
rails = [(label, shot(wide, name, 1440).crop((0, 0, 232, 900))) for label, name in (
    ('Organizer', 'organizer_events'), ('Artist', 'artist_provider-dashboard'), ('Service', 'service_provider-dashboard'),
    ('Venue', 'venue_provider-dashboard'), ('Buyer', 'buyer_dashboard_tickets'))]
sheet(rows, 960, out / 'board-against-built.png')
# The rails go under the boards as one extra band.
top = Image.open(out / 'board-against-built.png')
band_w = 24 + 960 * 2 + 24 * 2
band = Image.new('RGB', (band_w, 900 + 130), (205, 208, 214))
pen = ImageDraw.Draw(band)
pen.text((24, 12), 'The rail for each role, built (board 09)', fill=(17, 24, 39), font=FONT)
for n, (label, image) in enumerate(rails):
    pen.text((24 + n * 256, 56), label, fill=(55, 65, 81), font=FONT)
    band.paste(image, (24 + n * 256, 100))
band.paste(fit(board('09-rail-by-role'), 640), (24 + 5 * 256, 100))
pen.text((24 + 5 * 256, 56), 'Board 09', fill=(55, 65, 81), font=FONT)
joined = Image.new('RGB', (max(top.width, band.width), top.height + band.height), (205, 208, 214))
joined.paste(top, (0, 0))
joined.paste(band, (0, top.height))
joined.save(out / 'board-against-built.png', optimize=True)

screens = [
    ('Explore', 'organizer_home'), ('Events list', 'organizer_events'), ('My work', 'organizer_my-events'),
    ('One event page', 'organizer_events_id'), ('Create event workspace', 'organizer_events_new_draft'),
    ('Provider dashboard', 'service_provider-dashboard'), ('Provider availability', 'service_provider-availability'),
    ('Messages', 'service_dm_id'), ('Services', 'organizer_services'), ('Edit profile', 'artist_profile_edit'),
]
sheet([(title, [('Main', shot(main_wide, name, 1440)), ('This branch', shot(wide, name, 1440))]) for title, name in screens],
      800, out / 'before-and-after.png')

phones = [('Events', 'organizer_events'), ('My work', 'organizer_my-events'), ('Event page', 'organizer_events_id'),
          ('Provider dashboard', 'venue_provider-dashboard'), ('Messages', 'service_dm_id')]
sheet([('Top row: main. 390 px wide.', [(title, shot(main_phone, name, 390)) for title, name in phones]),
       ('Bottom row: this branch. 390 px wide.', [(title, shot(narrow, name, 390)) for title, name in phones])],
      390, out / 'phone.png')

# widths.txt
REASONS = {
    ('visitor', '/login'): 'no rail by design; a picture panel and a form share the window',
    ('visitor', '/register'): 'no rail by design; a picture panel and a form share the window',
    ('e2e-organizer', '/dm'): 'no conversation open: the right side is one centred line, as the board asks',
}
results = []
for folder in (wide, narrow):
    results += json.loads((folder / 'results.json').read_text())
lines = [
    'Full width measurement, from frontend/tests/e2e/tools/sweep-screens.cjs and measure-page.cjs',
    '',
    'sideways = px the page can scroll sideways (target 0)',
    'under    = things drawn under the side rail (target 0)',
    'room     = window width minus the rail, px',
    'span     = from the leftmost to the rightmost visible thing in the page area, px',
    'share    = span as a percentage of room (target at least 90 at 1440 and 1920)',
    'errors   = distinct console error messages while the screen loaded',
    '',
]
for width in (1440, 1920, 390, 861, 1024):
    rows = [r for r in results if r['width'] == width]
    if not rows:
        continue
    wide_enough = [r for r in rows if r.get('share', 0) >= 90]
    lines.append(f'== {width} px: {len(rows)} screens, sideways scroll on {sum(r.get("sideways", 0) > 0 for r in rows)}, '
                 f'something under the rail on {sum(bool(r.get("underRail")) for r in rows)}, '
                 f'share 90 or more on {len(wide_enough)}, failed to load {sum("failed" in r for r in rows)}')
    below = [r for r in rows if width >= 1440 and r.get('share', 0) < 90]
    for r in below:
        lines.append(f'   below 90: {r["who"]} {r["route"]} {r["share"]}: {REASONS.get((r["who"], r["route"]), "NOT EXPLAINED")}')
    lines.append(f'   {"login":<14} {"route":<34} {"sideways":>8} {"under":>5} {"room":>5} {"span":>5} {"share":>6} {"errors":>6}')
    for r in rows:
        if 'failed' in r:
            lines.append(f'   {r["who"]:<14} {r["route"]:<34} FAILED {r["failed"]}')
            continue
        lines.append(f'   {r["who"].replace("e2e-", ""):<14} {r["route"]:<34} {r["sideways"]:>8} {len(r["underRail"]):>5} '
                     f'{r["room"]:>5} {r["span"]:>5} {r["share"]:>6} {len(r["errors"]):>6}')
    lines.append('')
(out / 'widths.txt').write_text('\n'.join(lines))
print('\n'.join(line for line in lines if line.startswith('==') or 'below 90' in line))
