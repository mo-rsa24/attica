"""Small SVG blueprint helper: boxes, tall bars, numbered arrows, zoom panel, legend."""
import html

KINDS = {
    "client":  ("#ffffff", "#222222", None),
    "service": ("#e3f1df", "#4c8a3f", None),
    "data":    ("#ebe5f6", "#7a5fb0", None),
    "gateway": ("#fde9d4", "#d98324", None),
    "fail":    ("#fdecec", "#c0392b", "6 4"),
    "new":     ("#ffffff", "#2563eb", None),
    "note":    ("#fffbe6", "#b59a1b", None),
}
FONT = "Inter, 'DejaVu Sans', sans-serif"

class Fig:
    def __init__(self, w, h, title, subtitle=""):
        self.w, self.h, self.parts = w, h, []
        self.parts.append(f'<rect width="{w}" height="{h}" fill="#ffffff"/>')
        self.text(24, 36, title, 22, "700")
        if subtitle:
            self.text(24, 60, subtitle, 14, "400", "#555")

    def text(self, x, y, s, size=13, weight="400", fill="#111", anchor="start", halo=False):
        e = html.escape(s)
        halo_attr = ' stroke="#ffffff" stroke-width="5" paint-order="stroke" stroke-linejoin="round"' if halo else ""
        self.parts.append(f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{halo_attr}>{e}</text>')

    def box(self, x, y, w, h, title, sub="", kind="service", tag=None, sub2=""):
        fill, stroke, dash = KINDS[kind]
        sw = 3 if kind == "new" else 2
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
        cx = x + w / 2
        ty = y + (h / 2 - (6 if sub else -5))
        if sub2: ty -= 7
        self.text(cx, ty, title, 14, "700", anchor="middle")
        if sub: self.text(cx, ty + 17, sub, 11.5, "400", "#444", anchor="middle")
        if sub2: self.text(cx, ty + 32, sub2, 11.5, "400", "#444", anchor="middle")
        if tag:
            tw = 8 + 7 * len(tag)
            self.parts.append(f'<rect x="{x + w - tw - 6}" y="{y - 9}" width="{tw}" height="18" rx="9" fill="#2563eb"/>')
            self.text(x + w - tw / 2 - 6, y + 4, tag, 11, "700", "#fff", "middle")
        return dict(x=x, y=y, w=w, h=h, L=(x, y + h / 2), R=(x + w, y + h / 2), T=(x + w / 2, y), B=(x + w / 2, y + h))

    def bar(self, x, y, w, h, label, kind="gateway", label_y=None):
        fill, stroke, _ = KINDS[kind]
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        cx, cy = x + w / 2, (label_y if label_y else y + h / 2)
        self.parts.append(f'<text transform="translate({cx + 5},{cy}) rotate(-90)" font-family="{FONT}" font-size="14" font-weight="700" fill="#111" text-anchor="middle">{html.escape(label)}</text>')
        return dict(x=x, y=y, w=w, h=h)

    def panel(self, x, y, w, h, label):
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#f1f1f1" stroke="#cfcfcf"/>')
        self.text(x + 12, y + 20, label, 12, "700", "#666")

    def wedge(self, small, panel_x, panel_y, panel_h):
        x1, y1, x2, y2 = small["x"] + small["w"], small["y"], small["x"] + small["w"], small["y"] + small["h"]
        self.parts.append(f'<polygon points="{x1},{y1} {panel_x},{panel_y} {panel_x},{panel_y + panel_h} {x2},{y2}" fill="#f1f1f1" stroke="none"/>')

    def arrow(self, pts, n=None, label="", color="#222", dash=False, label_dy=-18, label_dx=0, seg=None, label_anchor="middle"):
        mid = f'a{len(self.parts)}'
        d = " ".join(("M" if i == 0 else "L") + f"{x},{y}" for i, (x, y) in enumerate(pts))
        da = ' stroke-dasharray="6 4"' if dash else ""
        self.parts.append(f'<defs><marker id="{mid}" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto"><path d="M1,1 L13,7 L1,13 z" fill="{color}"/></marker></defs>')
        self.parts.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2"{da} marker-end="url(#{mid})"/>')
        i = seg if seg is not None else max(range(len(pts) - 1), key=lambda k: abs(pts[k+1][0]-pts[k][0]) + abs(pts[k+1][1]-pts[k][1]))
        (x1, y1), (x2, y2) = pts[i], pts[i + 1]
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        if n is not None:
            self.parts.append(f'<circle cx="{mx}" cy="{my}" r="11" fill="{color}"/>')
            self.text(mx, my + 4.5, str(n), 12, "700", "#fff", "middle")
        if label:
            self.text(mx + label_dx, my + label_dy, label, 11.5, "400", color, label_anchor, halo=True)

    def flag(self, x, y, code, color, hollow=False):
        fill = "#ffffff" if hollow else color
        txt = color if hollow else "#ffffff"
        self.parts.append(f'<rect x="{x-18}" y="{y-11}" width="36" height="22" rx="11" fill="{fill}" stroke="{color}" stroke-width="2"/>')
        self.text(x, y + 4.5, code, 12, "700", txt, "middle")

    def legend(self, x, y, items):
        for i, (kind, name) in enumerate(items):
            fill, stroke, dash = KINDS[kind]
            d = f' stroke-dasharray="{dash}"' if dash else ""
            self.parts.append(f'<rect x="{x}" y="{y + i * 24}" width="22" height="14" rx="3" fill="{fill}" stroke="{stroke}" stroke-width="2"{d}/>')
            self.text(x + 32, y + i * 24 + 12, name, 12, "400", "#333")

    def rule(self, x, y, lines):
        self.text(x, y, "Rule", 12, "700", "#666")
        for i, s in enumerate(lines):
            self.text(x, y + 18 * (i + 1), s, 12.5, "400", "#222")

    def save(self, path):
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}">' + "".join(self.parts) + "</svg>"
        open(path + ".svg", "w").write(svg)
