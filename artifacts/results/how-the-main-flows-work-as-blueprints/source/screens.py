import base64, sys
CSS = """
body{margin:0;font-family:Inter,'DejaVu Sans',sans-serif;background:#fff;position:relative}
.t{position:absolute;left:24px;top:14px;font-size:22px;font-weight:700}.s{position:absolute;left:24px;top:46px;font-size:14px;color:#555}
.cap{position:absolute;font-size:12px;font-weight:700;color:#666}
.scr{position:absolute;overflow:hidden;border:2px solid #222;border-radius:8px}.scr img{display:block;width:100%}
.b{position:absolute;width:28px;height:28px;border-radius:14px;background:#111;color:#fff;font-weight:700;font-size:15px;text-align:center;line-height:28px;border:2px solid #fff;box-shadow:0 0 0 1px #111}
.r{position:absolute;border:3px solid #d9267d;border-radius:8px}
.card{position:absolute;border:2px solid #4c8a3f;background:#e3f1df;border-radius:8px;padding:12px 14px;box-sizing:border-box;font-size:13px;line-height:1.42;overflow:hidden}
.card h3{margin:0 0 4px 0;font-size:15px}.card .k{font-weight:700;color:#333;margin-top:7px;display:block;font-size:11px;letter-spacing:.3px}
.card code{font-family:'DejaVu Sans Mono',monospace;font-size:11px;background:#fff;padding:1px 4px;border-radius:3px}
.card.d{border-color:#7a5fb0;background:#ebe5f6}.card.f{border-color:#c0392b;background:#fdecec}
.nb{display:inline-block;width:24px;height:24px;border-radius:12px;background:#111;color:#fff;text-align:center;line-height:24px;font-weight:700;margin-right:8px}
.foot{position:absolute;left:24px;font-size:12.5px;color:#222}
"""
def b64(p): return "data:image/png;base64," + base64.b64encode(open(p, "rb").read()).decode()
def screen(x, y, w, path, label, marks, S):
    """marks: ('ring', x,y,w,h) or ('badge', n, x, y) in image pixels"""
    img_h = None
    inner = ""
    for m in marks:
        if m[0] == "ring":
            _, rx, ry, rw, rh = m
            inner += f'<div class="r" style="left:{(rx-8)*S}px;top:{ry*S}px;width:{(rw+16)*S}px;height:{rh*S}px"></div>'
        else:
            _, n, bx, by = m
            inner += f'<div class="b" style="left:{bx*S-14}px;top:{by*S-14}px">{n}</div>'
    return (f'<div class="cap" style="left:{x}px;top:{y-22}px">{label}</div>'
            f'<div class="scr" style="left:{x}px;top:{y}px;width:{w}px"><img src="{b64(path)}">{inner}</div>')
def card(x, y, w, h, n, title, body, kind=""):
    return f'<div class="card {kind}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"><h3><span class="nb">{n}</span>{title}</h3>{body}</div>'
def k(label, text): return f'<span class="k">{label}</span>{text}'
def page(W, H, title, sub, parts, foot, foot_y, name):
    html = f'<html><body style="width:{W}px;height:{H}px"><style>{CSS}</style><div class="t">{title}</div><div class="s">{sub}</div>{"".join(parts)}<div class="foot" style="top:{foot_y}px"><b>Rule:</b> {foot}</div></body></html>'
    open(name + ".html", "w").write(html)
