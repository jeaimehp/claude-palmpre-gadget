#!/usr/bin/env python3
"""Draws every picture the phone app uses: the village, the characters and the icon.
Art is drawn at 160x220 logical pixels per screen and doubled for the Pre's 320 pixel wide display."""
import os, random
from PIL import Image, ImageDraw, ImageFont
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'phone', 'img')
S = 2
INK = (43, 31, 38, 255)
random.seed(7)

def up(im, s=S): return im.resize((im.width * s, im.height * s), Image.NEAREST)
def outline(im, ink=INK):
    src = im.copy(); a = src.load(); o = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if a[x, y][3] == 0 and any(0 <= x+i < im.width and 0 <= y+j < im.height and a[x+i, y+j][3] for i, j in ((1,0),(-1,0),(0,1),(0,-1))):
                o[x, y] = ink
    return im
def shade(c, f): return tuple(max(0, min(255, int(v * f))) for v in c[:3]) + (255,)

# ---------- characters: 20x20 cells, one row each ----------
FRAMES = ['stand', 'walk1', 'walk2', 'work1', 'work2', 'wave1', 'wave2', 'sleep1', 'sleep2', 'dizzy', 'jump']
CLAY = (217, 119, 87, 255)
def critter(frame, body=CLAY, scarf=None, hat=None, small=False, duet=False, guest=None):
    """A blocky little worker: wide body, slim eyes, stubby arms, four legs. Rectangles only."""
    im = Image.new('RGBA', (20, 20)); d = ImageDraw.Draw(im); EYE = {'opencode': (128,240,152,255), 'codex': (56,88,216,255), 'agy': (136,232,255,255)}.get(guest, INK)
    def r(x0, y0, x1, y1, c):
        if x1 >= x0 and y1 >= y0: d.rectangle((x0, y0, x1, y1), fill=c)
    lo, hi = shade(body, .82), shade(body, 1.12)
    x0, x1, top, bot = (5, 14, 9, 14) if small else (4, 15, 7, 14)
    asleep = frame.startswith('sleep')
    if asleep: k = 3 if frame == 'sleep1' else 4; top += k; bot = 17
    elif frame == 'jump': top -= 3; bot -= 3
    elif frame in ('walk1', 'walk2', 'work2'): top -= 1; bot -= 1
    if guest == 'agy' and not asleep: top -= 2; bot -= 2               # Antigravity never touches the ground
    r(x0, top, x1, bot, body); r(x0, top, x1, top, hi); r(x0, bot, x1, bot, lo)
    if duet: teal = (76, 178, 176, 255); r(10, top, x1, bot, teal); r(10, top, x1, top, shade(teal, 1.15)); r(10, bot, x1, bot, shade(teal, .8))
    lc = [lo] * 4 if not duet else [lo, lo, shade((76,178,176), .8), shade((76,178,176), .8)]
    if not asleep:                                                    # four legs
        xs = (x0, x0+3, x1-4, x1-1) if not small else (x0, x0+3, x1-3, x1)
        up_ = {'walk1': (0, 2), 'walk2': (1, 3), 'jump': (0, 1, 2, 3)}.get(frame, ())
        for i, x in enumerate(xs): r(x, bot+1, x + (0 if small else 1), (bot+1 if i in up_ or guest == 'agy' else 16), lc[i])
    m = top + (3 if small else 4); L, Rr = body, ((76,178,176,255) if duet else body)
    if not asleep:                                                    # stubby arms
        la, ra = {'work1': (-3, 0), 'work2': (0, -3), 'wave1': (0, -6), 'wave2': (0, -4), 'jump': (-5, -5)}.get(frame, (0, 0))
        r(x0-2, m+la, x0-1, m+la+1, L); r(x1+1, m+ra, x1+2, m+ra+1, Rr)
        if ra < -3: r(x1+1, m+ra+1, x1+1, m, Rr)
        if la < -3: r(x0-1, m+la+1, x0-1, m, L)
    if guest == 'opencode': r(x0+1, top+1, x1-1, bot-2, (32, 36, 48, 255)); r(x1-2, bot-1, x1-1, bot-1, EYE); r(x0+2, top-2, x0+2, top-1, body); r(x0+2, top-3, x0+2, top-3, EYE)   # a little terminal with an antenna
    if guest == 'codex': r(x0+1, top-1, x1-1, top-1, body); r(x0+2, top-2, x0+4, top-2, hi); r(x1-5, top-2, x1-2, top-2, hi); r(x1-4, top-3, x1-3, top-3, hi)      # a cloud
    if guest == 'agy': r(x0+1, top+1, x1-1, bot-3, (40, 52, 96, 255)); [r(x0+i*(x1-x0+1)//4, bot-1, x0+(i+1)*(x1-x0+1)//4-1, bot-1, c) for i, c in enumerate(((66,133,244,255), (234,67,53,255), (251,188,5,255), (52,168,83,255)))]  # an astronaut
    if guest == 'muse':                                               # a gold laurel wreath
        g1, g2 = (248, 208, 88, 255), (208, 160, 48, 255); r(x0, top, x1, top, g2)
        for x in range(x0, x1+1, 3): r(x, top-1, x, top-1, g1)
        r(x0-1, top-2, x0, top-1, g1); r(x1, top-2, x1+1, top-1, g1); r(x0-1, top, x0-1, top+1, g2); r(x1+1, top, x1+1, top+1, g2)
    ey = top + (1 if frame == 'sleep2' else 2); ex = (6, 12) if not small else (7, 12)      # eyes
    for x in ex:
        w = 0 if small else 1
        if asleep: r(x-1 if small else x, ey+2, x+1, ey+2, EYE)
        elif frame == 'dizzy':
            for i, j in ((0,0),(2,0),(1,1),(0,2),(2,2)): im.putpixel((x-1+i+(x > 9), ey+j), EYE)
        elif frame == 'jump': r(x, ey+1, x+1, ey+1, EYE); im.putpixel((x-1, ey+2), EYE); im.putpixel((x+2, ey+2), EYE)
        elif guest == 'codex' and not small:                          # its eyes are a prompt: >_
            if x < 9: [im.putpixel((x+i, ey+j), EYE) for i, j in ((0,0),(1,1),(0,2))]
            else: r(x-1, ey+2, x+1, ey+2, EYE)
        else: r(x, ey, x+w, ey+2-small, EYE)
    if scarf: r(x0, bot-(1 if asleep else 2), x1, bot-1, scarf); r(x0+1, bot, x0+2, bot, scarf)
    if duet: r(6, top-3, 6, top-1, INK); r(5, top-4, 7, top-3, (178, 160, 245, 255)); r(13, top-3, 13, top-1, INK); r(12, top-4, 14, top-3, (140, 226, 220, 255))
    if hat:
        kind, c = hat
        if kind == 'brim': r(x0-1, top, x1+1, top, shade(c, .8)); r(x0+2, top-3, x1-2, top-1, c)
        if kind == 'hard': r(x0-1, top, x1+1, top, shade(c, .8)); r(x0+1, top-2, x1-1, top-1, c); r(9, top-3, 10, top-3, c)
        if kind == 'beret': r(x0, top-1, x1-1, top, c); r(x0+1, top-2, x1-3, top-2, c); r(8, top-3, 8, top-3, c)
        if kind == 'headset': r(x0+1, top-2, x1-1, top-2, c); r(x0-1, top-1, x0, top-1, c); r(x1, top-1, x1+1, top-1, c); r(x0-1, top, x0, top+2, shade(c, .8)); r(x1, top, x1+1, top+2, shade(c, .8))
    im = outline(im)
    if guest == 'agy' and not asleep: ImageDraw.Draw(im).rectangle((x0+2, 17, x1-2, 17), fill=(43, 31, 38, 110))   # its shadow
    return im
H = (232, 156, 118, 255)
ROWS = [dict(scarf=c) for c in ((80,136,232,255), (88,184,96,255), (176,112,216,255), (248,192,72,255))] + [
    dict(small=True, body=H, hat=('brim', (150, 110, 66, 255))),     # explorer
    dict(small=True, body=H, hat=('beret', (74, 122, 190, 255))),    # planner
    dict(small=True, body=H, hat=('headset', (144, 104, 216, 255))), # web researcher
    dict(small=True, body=H, hat=('hard', (248, 200, 72, 255))),     # everyone else
    dict(body=(140, 118, 220, 255), duet=True)] + [                  # Claude Duet
    dict(body=c, guest=g, small=sm) for sm in (False, True) for g, c in (('opencode', (136,144,164,255)), ('codex', (226,234,252,255)), ('muse', (72,128,240,255)), ('agy', (236,240,248,255)))]  # visitors, then their helpers
def sprites():
    at = Image.new('RGBA', (20 * len(FRAMES), 20 * len(ROWS)))
    for j, kw in enumerate(ROWS):
        for i, f in enumerate(FRAMES): at.paste(critter(f, **kw), (20 * i, 20 * j))
    up(at).save(os.path.join(OUT, 'sprites.png'), optimize=True)

# ---------- the village: 320x220, two screens side by side, in the spirit of handheld monster RPGs ----------
GR = (128,208,120); GR2 = (112,192,104); GR3 = (152,224,136); SAND = (240,224,168); SAND2 = (224,200,136); EDGE = (176,152,96); SHADE = (88,160,88)
DIRT = SAND
W = Image.new('RGB', (320, 220), GR); D = ImageDraw.Draw(W)
def rr(x, y, w, h, c):
    if w > 0 and h > 0: D.rectangle((x, y, x+w-1, y+h-1), fill=tuple(c[:3]))
def box(x, y, w, h, c): rr(x-1, y-1, w+2, h+2, INK); rr(x, y, w, h, c)
def art(x, y, rows, pal):
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in pal and 0 <= x+i < 320 and 0 <= y+j < 220: W.putpixel((x+i, y+j), pal[ch][:3])
def ground():
    for ty in range(0, 220, 8):
        for tx in range(0, 320, 8):
            if (tx//8 + ty//8) % 2: art(tx+1, ty+2, ['.a..a.', 'a.aa.a'], {'a': GR2})
            else: art(tx+2, ty+4, ['b.b', '.b.'], {'b': GR3})
    roads = ((-4,63,328,14), (-4,127,328,13), (-4,199,328,13), (50,66,9,140), (100,66,9,140), (160,66,9,140), (212,66,9,140), (264,66,9,140))
    for x, y, w, h in roads: D.rounded_rectangle((x-1, y-1, x+w, y+h), 3, fill=EDGE)
    for x, y, w, h in roads: D.rounded_rectangle((x, y, x+w-1, y+h-1), 3, fill=SAND)
    for x, y, w, h in roads[:3]: rr(x, y+h-2, w, 1, SAND2)
    random.seed(3)
    for _ in range(260):
        x, y = random.randrange(318), random.randrange(218)
        if W.getpixel((x, y)) == SAND: rr(x, y, 2, 1, SAND2)
def tallgrass(x, y, w, h):
    for j in range(h):
        for i in range(w): art(x+i*8, y+j*8, ['d..dd..d', 'dd.dd.dd', 'dgddddgd', 'gdgddgdg', 'hgddddgh', '.hgddgh.', 'd.hddh.d', 'dd.dd.dd'], {'d': (56,144,88), 'g': (88,184,104), 'h': (40,112,72)})
def flowers(x, y, n, c=(240,96,88)):
    for i in range(n): art(x+(i%4)*7, y+(i//4)*7, ['.r.r.', 'rrrrr', '.ryr.', '..g..'], {'r': c, 'y': (255,240,140), 'g': (56,144,88)})
def tree(x, y):
    D.ellipse((x-7, y-4, x+7, y+1), fill=SHADE); box(x-2, y-6, 4, 6, (168,112,72))
    for r, cy, c in ((9, y-12, (48,136,88)), (7, y-19, (64,160,96))):
        D.ellipse((x-r-1, cy-7, x+r+1, cy+7), fill=(24,72,64)); D.ellipse((x-r, cy-6, x+r, cy+6), fill=c); D.ellipse((x-r+2, cy-5, x+2, cy), fill=shade(c, 1.32))
def fence(x, y, n):
    for i in range(n): box(x+i*8+1, y, 2, 6, (248,248,248)); rr(x+i*8+3, y+2, 6, 2, (224,232,240)); rr(x+i*8+3, y+4, 6, 1, (136,144,168))
def signpost(x, y): box(x+3, y+5, 2, 5, (168,112,72)); box(x, y, 8, 5, (232,192,128)); rr(x+1, y+1, 6, 1, (136,88,56)); rr(x+1, y+3, 4, 1, (136,88,56))
def window(x, y, w=8, h=7): box(x, y, w, h, (112,184,240)); rr(x, y, w, 2, (200,232,255)); rr(x+1, y+3, 2, 1, (232,248,255)); rr(x-1, y+h+1, w+2, 1, (248,248,248))
def door(x, y, c=(200,104,72)): box(x, y, 9, 12, c); rr(x+1, y+1, 7, 4, (184,224,248)); rr(x+6, y+7, 2, 2, (255,232,120)); rr(x-1, y+12, 11, 2, (216,184,136))
def house(x, y, w, h, roof, wall=(248,240,216), rh=19, withdoor=True):
    rr(x+2, y+h, w, 3, SHADE)
    box(x+2, y+rh-2, w-4, h-rh+2, wall); rr(x+2, y+rh, w-4, 3, shade(wall, .78)); rr(x+2, y+h-4, w-4, 4, shade(wall, .86)); rr(x+2, y+h-5, w-4, 1, shade(wall, .7))
    D.rounded_rectangle((x-1, y-1, x+w, y+rh), 4, fill=INK); D.rounded_rectangle((x, y, x+w-1, y+rh-1), 3, fill=roof)
    for i in range(5, rh-3, 4): rr(x+1, y+i, w-2, 1, shade(roof, .8))
    rr(x+3, y+1, w-6, 2, shade(roof, 1.35)); rr(x+1, y+3, 2, rh-7, shade(roof, 1.2)); rr(x+1, y+rh-3, w-2, 2, shade(roof, .66))
    if withdoor: door(x+w//2-4, y+h-12)
def plate(x, y, w, h, c=(248,248,248)): box(x, y, w, h, c)
def library():
    house(3, 7, 45, 53, (232,88,80)); window(8, 32); window(36, 32); plate(17, 11, 17, 11); rr(25, 11, 1, 11, (200,72,72))
    for y in (14, 17): rr(19, y, 4, 1, INK); rr(28, y, 4, 1, INK)
    for i, c in enumerate(((232,88,80),(80,136,224),(96,184,96),(248,208,88))): rr(8+i*2, 47, 2, 6, c); rr(36+i*2, 47, 2, 6, c)
def tower():
    rr(67, 60, 28, 3, SHADE); box(68, 26, 24, 34, (232,232,248)); rr(68, 26, 24, 4, (176,176,208)); rr(88, 30, 4, 30, (200,200,224)); rr(68, 56, 24, 4, (192,192,216))
    D.rounded_rectangle((63, 14, 96, 27), 4, fill=INK); D.rounded_rectangle((64, 15, 95, 26), 3, fill=(152,112,216)); rr(67, 16, 26, 2, (200,168,248)); rr(65, 23, 30, 2, (112,80,168))
    window(76, 34); door(75, 48, (120,120,184)); box(79, 5, 2, 9, (200,200,216)); box(77, 2, 6, 4, (248,96,88)); rr(78, 2, 2, 1, (255,200,190))
def forge():
    house(112, 9, 45, 51, (104,128,168), (224,208,184), withdoor=False); box(117, 38, 17, 22, (72,56,72)); D.polygon(((119,59),(125,43),(132,59)), fill=(248,128,56)); D.polygon(((122,59),(126,50),(130,59)), fill=(255,232,112))
    box(146, 2, 6, 9, (184,120,104)); rr(146, 2, 6, 2, (224,160,136)); box(140, 50, 13, 4, (152,160,184)); rr(140, 50, 13, 1, (208,216,232)); box(144, 55, 5, 4, (112,120,144)); plate(126, 13, 17, 11); box(131, 15, 8, 3, (152,160,184)); rr(134, 19, 2, 4, (168,112,72))
def studio():
    house(3, 78, 44, 48, (72,184,168)); window(8, 103); window(34, 103); plate(17, 82, 16, 11); D.line((20, 90, 28, 84), fill=(248,184,56), width=3); rr(19, 90, 2, 2, INK)
def duet():
    house(113, 78, 44, 48, (152,120,224), (240,236,255)); rr(135, 79, 21, 17, (72,192,192)); rr(135, 79, 18, 2, (168,240,232)); rr(135, 93, 21, 2, (48,136,144))
    for i in (4, 8, 12): rr(135, 79+i, 21, 1, (56,160,160))
    window(118, 103); window(144, 103); plate(127, 82, 16, 11); rr(132, 84, 1, 6, INK); rr(138, 84, 1, 6, INK); rr(132, 84, 7, 1, INK); rr(130, 89, 3, 2, INK); rr(136, 89, 3, 2, INK)
def campfire():
    D.ellipse((62, 98, 97, 122), fill=EDGE); D.ellipse((63, 99, 96, 121), fill=SAND); D.ellipse((70, 103, 90, 115), fill=SAND2)
    for x, y in ((70,109),(73,113),(79,115),(85,113),(88,109),(73,104),(85,104)): box(x-1, y-1, 4, 3, (184,184,200)); rr(x-1, y-1, 3, 1, (224,224,236))
    rr(74, 109, 12, 2, (136,88,56)); rr(76, 107, 8, 2, (168,112,72))
HUTS = [(5,153), (57,153), (109,153), (171,81), (223,81), (275,81), (171,153), (223,153), (275,153)]
def huts():
    roofs = ((80,136,232), (88,184,96), (176,112,216), (248,192,72))
    for i, (x, y) in enumerate(HUTS): house(x, y, 41, 44, roofs[i % 4], rh=17); window(x+5, y+24); window(x+28, y+24)
def far_side():
    D.rounded_rectangle((221, 7, 299, 53), 12, fill=INK); D.rounded_rectangle((222, 8, 298, 52), 12, fill=(248,240,200)); D.rounded_rectangle((225, 11, 295, 50), 10, fill=(88,168,240)); rr(233, 11, 54, 2, (56,120,200))
    for x, y in ((234,20),(256,28),(276,18),(240,38),(270,42),(284,32)): rr(x, y, 8, 1, (184,224,255)); rr(x+2, y+1, 8, 1, (136,200,255))
    tallgrass(172, 34, 5, 3); tallgrass(302, 36, 2, 3)
    for x in (176, 195, 214, 308): tree(x, 28)
def world():
    ground(); library(); tower(); forge(); studio(); duet(); campfire(); huts(); far_side()
    tree(56, 44); tree(105, 44); fence(62, 80, 4); flowers(63, 90, 5); flowers(90, 118, 1, (248,216,96)); signpost(51, 50); signpost(100, 50)
    up(W).quantize(200, dither=Image.Dither.NONE).save(os.path.join(OUT, 'world.png'), optimize=True)
def room():
    global W, D
    W0, D0 = W, D; W = Image.new('RGB', (160, 140), (232, 192, 136)); D = ImageDraw.Draw(W)
    for y in range(34, 140, 9):
        rr(0, y, 160, 1, (208, 160, 104))
        for x in range((y // 9 % 2) * 20, 160, 40): rr(x, y, 1, 9, (208, 160, 104))
    rr(0, 0, 160, 34, (248, 240, 216)); rr(0, 0, 160, 4, (120, 88, 72)); rr(0, 30, 160, 4, (184, 128, 88)); rr(0, 34, 160, 2, (184, 144, 96))
    for x in range(6, 160, 12): rr(x, 6, 1, 24, (240, 224, 192))
    box(8, 8, 30, 34, (168, 112, 72))                                   # bookshelf
    for j in range(3):
        rr(10, 11 + j*10, 26, 7, (112, 72, 48))
        for i, c in enumerate(((232,88,80),(80,136,224),(248,208,88),(96,184,96),(176,112,216),(232,88,80),(80,136,224),(248,248,248))): rr(11 + i*3, 11 + j*10 + (i*j) % 2, 2, 7 - (i*j) % 2, c)
    window(122, 9, 26, 15); rr(134, 9, 2, 15, INK); rr(120, 7, 4, 20, (232,112,104)); rr(146, 7, 4, 20, (232,112,104))
    box(58, 38, 44, 12, (200, 136, 88)); rr(58, 38, 44, 3, (224, 168, 112)); box(70, 24, 20, 14, (72, 80, 104)); rr(72, 26, 16, 9, (120, 208, 160)); rr(74, 28, 8, 1, (248,248,248)); rr(74, 31, 11, 1, (248,248,248)); rr(78, 39, 8, 2, (232,232,240)) # desk
    D.ellipse((28, 70, 132, 126), fill=(200, 80, 88)); D.ellipse((32, 73, 128, 123), fill=(240, 216, 168)); D.ellipse((36, 76, 124, 120), fill=(224, 112, 112))  # rug
    for x in (9, 151): D.ellipse((x-7, 44, x+7, 60), fill=(24,72,64)); D.ellipse((x-6, 45, x+6, 59), fill=(80,176,104)); box(x-4, 58, 8, 7, (208,120,80))
    rr(66, 126, 28, 14, INK); rr(68, 128, 24, 12, (120, 176, 112)); rr(70, 130, 20, 1, (160, 208, 144)); rr(70, 134, 20, 1, (160, 208, 144))  # doormat
    up(W).quantize(128, dither=Image.Dither.NONE).save(os.path.join(OUT, 'room.png'), optimize=True); W, D = W0, D0
def signs():
    '''Twelve pixel drawings of what a project is: gear, web, python, phone, robot, book, chart, terminal, app, game, note.'''
    global W, D
    W0, D0 = W, D; W = Image.new('RGB', (12*11, 12), (248,248,248)); D = ImageDraw.Draw(W); b, r, g, y, p, k = (72,128,224), (224,80,72), (72,168,88), (240,184,48), (160,104,208), (56,56,72)
    D.ellipse((2,2,9,9), fill=(120,128,152)); [rr(x, yy, 2, 2, (120,128,152)) for x, yy in ((5,0),(5,10),(0,5),(10,5),(2,2),(8,2),(2,8),(8,8))]; rr(5, 5, 2, 2, (248,248,248))
    D.ellipse((13,1,22,10), fill=b); D.ellipse((16,1,19,10), outline=(200,224,255)); rr(13, 5, 10, 1, (200,224,255)); rr(14, 3, 3, 2, g); rr(18, 7, 3, 2, g)
    rr(27, 1, 6, 5, b); rr(25, 4, 6, 4, b); rr(29, 6, 6, 4, y); rr(27, 7, 6, 4, y); rr(28, 2, 1, 1, (255,255,255)); rr(31, 9, 1, 1, (255,255,255))
    rr(39, 0, 6, 12, k); rr(40, 1, 4, 7, (120,208,160)); rr(41, 9, 2, 1, (200,200,216))
    rr(50, 3, 8, 6, (136,152,184)); rr(53, 0, 2, 3, k); rr(53, 0, 2, 1, r); rr(51, 5, 2, 2, (120,240,240)); rr(55, 5, 2, 2, (120,240,240)); rr(51, 10, 2, 2, k); rr(55, 10, 2, 2, k)
    rr(61, 2, 10, 8, r); rr(62, 1, 4, 8, (255,248,224)); rr(67, 1, 3, 8, (255,248,224)); [rr(63, q, 2, 1, k) or rr(67, q, 2, 1, k) for q in (3,5,7)]
    rr(73, 0, 1, 12, k); rr(73, 11, 11, 1, k); rr(75, 7, 2, 4, b); rr(78, 4, 2, 7, g); rr(81, 1, 2, 10, r)
    rr(84, 1, 12, 10, k); rr(86, 3, 1, 1, g); rr(87, 4, 1, 1, g); rr(88, 5, 1, 1, g); rr(87, 6, 1, 1, g); rr(86, 7, 1, 1, g); rr(90, 8, 4, 1, (248,248,248))
    D.rounded_rectangle((97,1,106,10), 2, fill=b); D.polygon(((101,3),(104,8),(99,8)), fill=(255,255,255))
    D.rounded_rectangle((108,3,119,9), 3, fill=p); rr(110, 5, 3, 1, (255,255,255)); rr(111, 4, 1, 3, (255,255,255)); rr(115, 4, 1, 1, y); rr(117, 6, 1, 1, y)
    rr(123, 1, 1, 8, k); rr(129, 1, 1, 7, k); rr(123, 1, 7, 2, k); rr(121, 8, 3, 2, p); rr(127, 7, 3, 2, (72,176,176))
    up(W).save(os.path.join(OUT, 'signs.png'), optimize=True); W, D = W0, D0
def icon():
    im = Image.new('RGBA', (32, 32)); d = ImageDraw.Draw(im); d.rounded_rectangle((1, 1, 30, 30), 7, fill=GR + (255,)); d.rectangle((1, 22, 30, 25), fill=DIRT + (255,))
    c = critter('wave1', scarf=(66,133,190,255)); im.alpha_composite(c, (6, 7)); up(im).save(os.path.join(OUT, '..', 'icon.png'))
def letters():
    """webOS 1.4.5 ignores web fonts, so the lettering is a picture too: one row per color, 8 pixel letters, then the same at 16."""
    f = ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'font', 'PressStart2P.ttf'), 8)
    cols = ((56,56,72), (248,248,248), (104,120,160)); im = Image.new('RGBA', (95*16, 8*3 + 16*3))
    for j, c in enumerate(cols):
        m = Image.new('1', (95*8, 8)); d = ImageDraw.Draw(m); d.fontmode = '1'
        for i in range(95): d.text((i*8, 0), chr(32+i), font=f, fill=1)
        row = Image.new('RGBA', m.size); row.paste(c + (255,), (0, 0), m); im.paste(row, (0, j*8)); im.paste(up(row), (0, 24 + j*16))
    im.save(os.path.join(OUT, 'letters.png'), optimize=True)
os.makedirs(OUT, exist_ok=True); letters(); sprites(); world(); room(); signs(); icon()
