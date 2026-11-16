"""ALFERA — tuck-end quti yoyilmasi (dieline) generatori.
O'lchamlar mm da. HTML -> Playwright -> PDF (vektor) va PNG.
"""
import base64, pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT = ROOT / "output"
OUT.mkdir(exist_ok=True)

# --- logolar ---
full = Image.open(SRC / "logo.png")
mark = Image.open("/tmp/claude-0/-home-user-My-project-/50483068-ea82-5c8c-b931-57d986498e80/images/1.jpg").crop((365, 98, 930, 548))
mark.save(SRC / "logo-mark.png")
b64 = lambda p: "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode()
LOGO, MARK = b64(SRC / "logo.png"), b64(SRC / "logo-mark.png")
LOGO_AR = full.size[1] / full.size[0]

# --- geometriya (mm) ---
W, D, H, G, TUCK = 62, 24, 118, 12, 15
M = 20
g0, f0 = M, M + G
s1 = f0 + W; b0 = s1 + D; s2 = b0 + W; e = s2 + D
t0 = M; l0 = t0 + TUCK; yt = l0 + D; yb = yt + H; l1 = yb + D; t1 = l1 + TUCK
PAGE_W, PAGE_H = e + M, t1 + 34

# --- EAN-13 (namuna raqam, 478 = O'zbekiston prefiksi) ---
def ean13(code12):
    s = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(code12))
    code = code12 + str((10 - s % 10) % 10)
    L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"]
    Gc = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"]
    R = ["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"]
    par = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"][int(code[0])]
    bits = "101" + "".join((L if par[i] == "L" else Gc)[int(c)] for i, c in enumerate(code[1:7])) + "01010" + "".join(R[int(c)] for c in code[7:]) + "101"
    return code, bits

def barcode_svg(code12, w=26, h=17):
    code, bits = ean13(code12)
    m = w / (len(bits) + 14)
    guards = {0,1,2,45,46,47,48,49,92,93,94}
    rects = "".join(
        f'<rect x="{(7+i)*m:.3f}" y="0" width="{m:.3f}" height="{h-(0 if i in guards else 2.6):.2f}"/>'
        for i, b in enumerate(bits) if b == "1")
    t = f'font-size="2.3" font-family="Inter" text-anchor="middle"'
    txt = (f'<text x="{3.5*m:.2f}" y="{h}" {t}>{code[0]}</text>'
           f'<text x="{(7+24)*m:.2f}" y="{h}" {t} letter-spacing="0.35">{code[1:7]}</text>'
           f'<text x="{(7+70)*m:.2f}" y="{h}" {t} letter-spacing="0.35">{code[7:]}</text>')
    return f'<svg viewBox="0 0 {w} {h+0.4}" width="{w}mm" height="{h+0.4}mm" fill="#111">{rects}{txt}</svg>'

# --- tomchi + eritrotsitlar grafikasi ---
DROP = """
<svg viewBox="0 0 100 100" class="drop">
  <defs>
    <linearGradient id="dg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F0384F"/><stop offset="1" stop-color="#9E0B26"/></linearGradient>
    <radialGradient id="rbc" cx=".5" cy=".5" r=".5">
      <stop offset=".35" stop-color="#C81E38"/><stop offset=".7" stop-color="#E8394F"/><stop offset="1" stop-color="#B0122C"/></radialGradient>
  </defs>
  <circle cx="18" cy="70" r="9" fill="url(#rbc)" opacity=".9"/>
  <circle cx="84" cy="34" r="7" fill="url(#rbc)" opacity=".85"/>
  <circle cx="86" cy="80" r="5" fill="url(#rbc)" opacity=".7"/>
  <circle cx="14" cy="36" r="4" fill="url(#rbc)" opacity=".6"/>
  <path d="M50 4 C50 4 22 40 22 62 A28 28 0 0 0 78 62 C78 40 50 4 50 4Z" fill="url(#dg)"/>
  <path d="M36 52 C38 40 44 30 48 24" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".55"/>
  <text x="50" y="74" text-anchor="middle" font-family="Inter" font-weight="800" font-size="25" fill="#fff">Fe</text>
  <text x="66" y="60" font-family="Inter" font-weight="700" font-size="10" fill="#fff">2+</text>
</svg>"""

# --- matnlar (NAMUNA — tasdiqlangan matn bilan almashtiriladi) ---
BACK_UZ = """
<h4>Tarkibi (1 tabletkada):</h4>
<p>Temir (II) fumarati — 152 mg (temirga hisoblaganda 50 mg), foliy kislota — 400 mkg, vitamin B<sub>12</sub> (sianokobalamin) — 2,5 mkg, vitamin C (askorbin kislota) — 50 mg. Yordamchi moddalar: mikrokristall tsellyuloza, magniy stearati.</p>
<h4>Qo'llanilishi:</h4>
<p>Temir tanqisligining oldini olish, gemoglobin darajasini qo'llab-quvvatlash uchun.</p>
<h4>Qo'llash usuli:</h4>
<p>Kattalar kuniga 1 tabletkadan ovqat paytida, suv bilan. Davomiyligi — 1 oy.</p>
<h4>Qarshi ko'rsatmalar:</h4>
<p>Tarkibiy qismlarga sezuvchanlik. Homiladorlikda shifokor bilan maslahatlashing.</p>"""
BACK_RU = """
<h4>Состав (в 1 таблетке):</h4>
<p>Железа (II) фумарат — 152 мг (50 мг железа), фолиевая кислота — 400 мкг, витамин B<sub>12</sub> — 2,5 мкг, витамин C — 50 мг.</p>
<h4>Способ применения:</h4>
<p>Взрослым по 1 таблетке в день во время еды. Курс — 1 месяц.</p>"""

CSS = f"""
@page {{ size: {PAGE_W}mm {PAGE_H}mm; margin: 0 }}
* {{ box-sizing: border-box; margin: 0; padding: 0 }}
html, body {{ width: {PAGE_W}mm; height: {PAGE_H}mm; background: #fff; font-family: Inter, sans-serif; color: #1A2440;
  -webkit-print-color-adjust: exact; print-color-adjust: exact }}
:root {{ --blue:#0D47C9; --blue2:#1E7BF0; --green:#3DAA2E; --red:#B5122E; --red2:#E2283F; --ink:#1A2440 }}
.sheet {{ position: relative; width: {PAGE_W}mm; height: {PAGE_H}mm; overflow: hidden }}
.p {{ position: absolute; overflow: visible }}
sub {{ line-height:0; font-size:70%; vertical-align:-.25em }}
.clip {{ position: absolute; overflow: hidden }}
.rot {{ position: absolute; transform-origin: 0 0 }}

/* FRONT */
.front .logo {{ position:absolute; left:{(W-38)/2}mm; top:5mm; width:38mm }}
.front .name {{ position:absolute; left:0; width:{W}mm; top:30.5mm; text-align:center; font-weight:800; font-size:13.2mm;
  letter-spacing:-.3mm; line-height:1; background:linear-gradient(180deg,#E2283F,#9E0B26); -webkit-background-clip:text; color:transparent }}
.front .sub {{ position:absolute; left:0; width:{W}mm; top:45.5mm; text-align:center; font-size:2.55mm; font-weight:600; color:var(--blue); letter-spacing:.05mm }}
.front .sub b {{ color:var(--green) }}
.front .drop {{ position:absolute; left:{(W-36)/2}mm; top:50mm; width:36mm; height:36mm }}
.band {{ position:absolute; left:-3mm; width:{W+6}mm; top:84mm; height:{H-84+3}mm }}
.front .claim {{ position:absolute; left:4.5mm; top:93mm; color:#fff }}
.front .claim .uz {{ font-weight:800; font-size:3.55mm; letter-spacing:.1mm; line-height:1.05 }}
.front .claim .ru {{ font-size:2.4mm; opacity:.92; margin-top:.9mm }}
.front .claim .tag {{ font-size:1.9mm; opacity:.85; margin-top:2.2mm; letter-spacing:.15mm; text-transform:uppercase }}
.pill {{ position:absolute; right:4mm; top:92mm; width:16mm; height:16mm; border-radius:50%; background:#fff; text-align:center;
  color:var(--red); box-shadow:0 0 0 .6mm rgba(255,255,255,.35) }}
.pill b {{ display:block; font-size:7mm; font-weight:800; line-height:1; margin-top:2.6mm }}
.pill span {{ display:block; font-size:1.85mm; font-weight:600; color:var(--ink) }}

/* BACK */
.back .head {{ position:absolute; left:0; top:0; width:{W}mm; height:12mm; background:linear-gradient(90deg,var(--blue),var(--blue2)) }}
.back .head .n {{ position:absolute; left:4mm; top:4.2mm; color:#fff; font-weight:800; font-size:6mm; letter-spacing:-.1mm }}
.back .head .d {{ position:absolute; right:4mm; top:4.6mm; color:#fff; font-size:2.1mm; text-align:right; line-height:1.25; opacity:.95 }}
.back .txt {{ position:absolute; left:4mm; width:{W-8}mm; font-size:2.05mm; line-height:1.32 }}
.back h4 {{ font-size:2.05mm; font-weight:700; color:var(--blue); margin-top:1.1mm }}
.back .ru h4 {{ color:var(--red) }}
.back hr {{ border:0; border-top:.2mm solid #D6DEEE; margin:1.6mm 0 .4mm }}
.back .maker {{ position:absolute; left:4mm; width:{W-8}mm; top:{H-17}mm; font-size:1.8mm; line-height:1.35; color:#3A4560;
  border-top:.25mm solid var(--green); padding-top:1.2mm }}
.back .maker b {{ color:var(--ink) }}
.back .warn {{ position:absolute; left:0; width:{W}mm; top:{H-4.6}mm; height:7.6mm; background:var(--green); color:#fff;
  font-size:1.8mm; font-weight:700; text-align:center; padding-top:1.15mm; letter-spacing:.1mm }}

/* SIDES */
.sideA .bg {{ position:absolute; left:0; top:0; width:{D}mm; height:{H}mm; background:linear-gradient(180deg,#C8173A,#8E0A22) }}
.sideA .in {{ width:{H}mm; height:{D}mm; color:#fff; padding:3.8mm 0 0 7mm }}
.sideA .in .n {{ font-weight:800; font-size:9mm; line-height:1; letter-spacing:-.2mm }}
.sideA .in .s {{ font-size:2.2mm; margin-top:1.4mm; opacity:.9 }}
.sideA .in .q {{ position:absolute; right:7mm; top:5.8mm; border:.35mm solid #fff; border-radius:3mm; padding:1mm 2.4mm;
  font-size:2.5mm; font-weight:700 }}
.sideB .in {{ width:{H}mm; height:{D}mm; padding:2.6mm 0 0 5mm; font-size:1.72mm; line-height:1.3 }}
.sideB .in .blk {{ width:80mm }}
.sideB .in b {{ color:var(--blue) }}
.sideB .bc {{ position:absolute; left:{(D-20)/2}mm; top:4mm; transform:rotate(-90deg) translate(-100%,0); transform-origin:0 0 }}
.sideB .stripe {{ position:absolute; left:0; top:{H-3}mm; width:{D}mm; height:6mm; background:var(--blue) }}

/* LIDS */
.lidTop .in {{ width:{W}mm; height:{D}mm; transform:rotate(180deg); display:flex; align-items:center; gap:3mm; padding-left:5mm }}
.lidTop img {{ width:13mm }}
.lidTop .n {{ font-weight:800; font-size:7mm; color:var(--red); line-height:1 }}
.lidTop .s {{ font-size:2.1mm; color:var(--blue); font-weight:600; margin-top:.8mm }}
.tuckTop .wave {{ position:absolute; inset:0 }}
.lidBot .fields {{ position:absolute; left:4mm; top:3.5mm; font-size:2mm; line-height:2.15; color:var(--ink) }}
.lidBot .fields span {{ display:inline-block; width:22mm; border-bottom:.2mm dotted #8A93A8; margin-left:1mm }}
.lidBot .dm {{ position:absolute; right:4mm; top:3mm; width:17mm; height:17mm; border:.3mm dashed #8A93A8;
  font-size:1.6mm; color:#8A93A8; text-align:center; padding-top:6.5mm; line-height:1.2 }}
.lidBot .nv {{ position:absolute; left:2mm; top:1.5mm; width:58mm; height:21mm; outline:.25mm dashed #00A3E0; }}

/* DIELINE + legend */
.dl {{ position:absolute; left:0; top:0; width:{PAGE_W}mm; height:{PAGE_H}mm; pointer-events:none }}
.legend {{ position:absolute; left:{M}mm; top:{t1+8}mm; width:{e-M}mm; font-size:2.3mm; color:#333; display:flex; gap:5mm; flex-wrap:wrap; line-height:1.5 }}
.legend i {{ display:inline-block; width:8mm; height:0; vertical-align:middle; margin-right:1.5mm }}
.title {{ position:absolute; left:{M}mm; top:6mm; font-size:3.2mm; font-weight:700 }}
.title span {{ font-weight:400; color:#555 }}
.art .dlonly {{ display:none }}
"""

def box(cls, x, y, w, h, inner, clip=False):
    return f'<div class="p {cls}{" clip" if clip else ""}" style="left:{x}mm;top:{y}mm;width:{w}mm;height:{h}mm">{inner}</div>'

def rot_side(cls, x, inner, extra=""):
    # matn pastdan yuqoriga o'qiladi (-90°)
    return box(cls, x, yt, D, H, extra + f'<div class="rot in" style="left:0;top:{H}mm;transform:rotate(-90deg)">{inner}</div>')

front = box("front", f0, yt, W, H, f"""
<img class="logo" src="{LOGO}">
<div class="name">ALFERA</div>
<div class="sub">Temir + Foliy kislota + <b>B<sub>12</sub> + C</b></div>
{DROP}
<svg class="band" viewBox="0 0 68 37" preserveAspectRatio="none">
  <defs><linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E2283F"/><stop offset="1" stop-color="#8E0A22"/></linearGradient></defs>
  <path d="M0 6 C18 0 40 12 68 3 L68 37 L0 37Z" fill="url(#bg1)"/>
  <path d="M0 4.6 C18 -1.4 40 10.6 68 1.6" stroke="#3DAA2E" stroke-width=".7" fill="none"/>
  <path d="M0 3.4 C18 -2.6 40 9.4 68 .4" stroke="#0D47C9" stroke-width=".5" fill="none"/>
</svg>
<div class="claim"><div class="uz">QON<br>KO'PAYTIRUVCHI</div><div class="ru">Кроветворное средство</div><div class="tag">Biologik faol qo'shimcha</div></div>
<div class="pill"><b>24</b><span>tabletka</span></div>
""")

back = box("back", b0, yt, W, H, f"""
<div class="head"><div class="n">ALFERA</div><div class="d">24 tabletka<br>24 таблетки</div></div>
<div class="txt" style="top:12.5mm">{BACK_UZ}<hr><div class="ru">{BACK_RU}</div></div>
<div class="maker"><b>Ishlab chiqaruvchi / Производитель:</b> "MegavitFarm" MChJ, O'zbekiston Respublikasi, [manzil]. Tel.: [+998 __ ___ __ __]<br>
TSh / ТУ: [______] &nbsp;·&nbsp; Reg. №: [______]</div>
<div class="warn">DORI VOSITASI EMAS · НЕ ЯВЛЯЕТСЯ ЛЕКАРСТВОМ</div>
""")

sideA = rot_side("sideA", f0 + W, """
<div class="n">ALFERA</div><div class="s">Temir + Foliy kislota + B<sub>12</sub> + C</div><div class="q">24 tabletka</div>""",
    extra='<div class="bg" style="left:0;top:-3mm;height:%smm"></div>' % (H + 6))

sideB = rot_side("sideB", s2, """
<div class="blk"><b>Saqlash sharoiti:</b> 25 °C dan yuqori bo'lmagan haroratda, quruq va yorug'likdan himoyalangan joyda saqlang. <b>Bolalar ololmaydigan joyda saqlang.</b><br>
<b>Условия хранения:</b> при температуре не выше 25 °C, в сухом, защищённом от света месте. Хранить в недоступном для детей месте.</div>""",
    extra=f'<div class="bc">{barcode_svg("478000000001")}</div><div class="stripe"></div>')

lidTop = box("lidTop", b0, l0, W, D, f"""<div class="in"><img src="{MARK}"><div><div class="n">ALFERA</div><div class="s">Qon ko'paytiruvchi · 24 tabletka</div></div></div>""")
tuckTop = box("tuckTop", b0, t0, W, TUCK, f"""<svg class="wave" viewBox="0 0 62 15" preserveAspectRatio="none" style="top:-3mm;left:-3mm;width:{W+6}mm;height:{TUCK+3}mm">
<path d="M0 0 H68 V10 C50 16 22 4 0 11Z" fill="#0D47C9"/><path d="M0 12.5 C22 5.5 50 17.5 68 11.5" stroke="#3DAA2E" stroke-width=".8" fill="none"/></svg>""")
lidBot = box("lidBot", f0, yb, W, D, """
<div class="fields">Seriya / Серия:<span></span><br>Ishlab chiq. sanasi / Дата изг.:<span style="width:11mm"></span><br>Yaroqlilik muddati / Годен до:<span style="width:12mm"></span></div>
<div class="dm">DataMatrix<br>(markirovka)</div>
<div class="nv dlonly"></div>""")

def P(pts): return " ".join(f"{x},{y}" for x, y in pts)
CUT = f"""M{f0},{yt+3} L{g0},{yt+8} L{g0},{yb-8} L{f0},{yb-3} L{f0},{t1-5} Q{f0},{t1} {f0+5},{t1} L{s1-5},{t1} Q{s1},{t1} {s1},{t1-5}
L{s1},{yb} L{s1+.5},{yb} L{s1+.5},{yb+14} L{s1+4},{yb+18} L{b0-2},{yb+18} L{b0},{yb+9} L{b0},{yb} L{s2},{yb}
L{s2},{yb+9} L{s2+2},{yb+18} L{e-4},{yb+18} L{e-.5},{yb+14} L{e-.5},{yb} L{e},{yb} L{e},{yt}
L{e-.5},{yt} L{e-.5},{yt-14} L{e-4},{yt-18} L{s2+2},{yt-18} L{s2},{yt-9} L{s2},{yt} L{s2},{t0+5} Q{s2},{t0} {s2-5},{t0}
L{b0+5},{t0} Q{b0},{t0} {b0},{t0+5} L{b0},{yt-9} L{b0-2},{yt-18} L{s1+4},{yt-18} L{s1+.5},{yt-14} L{s1+.5},{yt} L{s1},{yt} L{f0},{yt} Z"""
FOLDS = [(f0, yt+3, f0, yb-3), (s1, yt, s1, yb), (b0, yt, b0, yb), (s2, yt, s2, yb),
         (b0, yt, s2, yt), (b0, l0, s2, l0), (f0, yb, s1, yb), (f0, l1, s1, l1),
         (s1+.5, yt, b0, yt), (s2, yt, e-.5, yt), (s1+.5, yb, b0, yb), (s2, yb, e-.5, yb)]
folds = "".join(f'<line x1="{a}" y1="{b}" x2="{c}" y2="{d}"/>' for a, b, c, d in FOLDS)

DIELINE = f"""<svg class="dl dlonly" viewBox="0 0 {PAGE_W} {PAGE_H}">
<path d="{CUT}" fill="none" stroke="#00A3E0" stroke-width="6" stroke-opacity=".12" stroke-linejoin="round"/>
<path d="{CUT}" fill="none" stroke="#E4007C" stroke-width=".3"/>
<g stroke="#00A651" stroke-width=".3" stroke-dasharray="2 1">{folds}</g>
<polygon points="{P([(f0,yt+3),(g0,yt+8),(g0,yb-8),(f0,yb-3)])}" fill="#999" fill-opacity=".18"/>
<text x="{g0+6}" y="{(yt+yb)/2}" font-size="2.4" fill="#777" text-anchor="middle" transform="rotate(-90 {g0+6} {(yt+yb)/2})" font-family="Inter">YELIM ZONASI — bosilmaydi</text>
<g font-family="Inter" font-size="2.2" fill="#E4007C">
 <text x="{f0+W/2}" y="{yt-2}" text-anchor="middle">OLD / ЛИЦЕВАЯ {W}×{H}</text>
 <text x="{b0+W/2}" y="{yb+4}" text-anchor="middle">ORQA / ОБОРОТ</text>
</g></svg>"""

LEGEND = f"""<div class="title dlonly">ALFERA — tuck-end quti yoyilmasi <span>· {W}×{D}×{H} mm (eni × chuqurligi × balandligi) · 24 tabletka (2 blister × 12)</span></div>
<div class="legend dlonly">
<div><i style="border-top:.4mm solid #E4007C"></i>Kesish chizig'i (Cut)</div>
<div><i style="border-top:.4mm dashed #00A651"></i>Bukish chizig'i (Crease)</div>
<div><i style="border-top:2mm solid rgba(0,163,224,.25)"></i>Vylet (bleed) 3 mm</div>
<div><i style="border-top:.4mm dashed #00A3E0"></i>Laksiz zona (seriya/muddat bosiladi)</div>
<div>Karton: xrom-erzats 300–350 g/m² · CMYK + Pantone 2728 C (ko'k), 361 C (yashil), 200 C (qizil) · Suvli lak (matviy)</div>
</div>"""

def page(mode):
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head>
<body class="{mode}"><div class="sheet">{tuckTop}{lidTop}{front}{sideA}{back}{sideB}{lidBot}{DIELINE}{LEGEND}</div></body></html>"""

(OUT / "alfera-dieline.html").write_text(page("proof"))
(SRC / "_art.html").write_text(page("art"))
GEOM = dict(W=W, D=D, H=H, f0=f0, s1=s1, b0=b0, s2=s2, yt=yt, yb=yb, l0=l0, PAGE_W=PAGE_W, PAGE_H=PAGE_H)

if __name__ == "__main__":
    import json, subprocess
    (SRC / "_geom.json").write_text(json.dumps(GEOM))
    subprocess.run(["node", str(SRC / "render.js")], check=True)
