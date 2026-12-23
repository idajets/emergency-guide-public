#!/usr/bin/env python3
"""1 (medical): generates the offline picture instructions in app/aid/img/.
Schematic line drawings only (no text except measurements), dark-theme friendly."""
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'app', 'aid', 'img')
L, R, G, CL = '#e8e8e8', '#ff5a4f', '#666', '#9ad'  # line, accent, ground, cloth/tool

def svg(body, title):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img">'
            f'<title>{title}</title>'
            '<defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">'
            f'<path d="M0,0L10,5L0,10z" fill="{R}"/></marker></defs>'
            f'<g fill="none" stroke="{L}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">{body}</g></svg>')

def ln(*pts, c=L, w=None, arrow=False):
    d = 'M' + 'L'.join(f'{x},{y}' for x, y in pts)
    return f'<path d="{d}" stroke="{c}"' + (f' stroke-width="{w}"' if w else '') + (' marker-end="url(#a)"' if arrow else '') + '/>'

def circ(x, y, r, c=L, fill='none', w=None):
    return f'<circle cx="{x}" cy="{y}" r="{r}" stroke="{c}" fill="{fill}"' + (f' stroke-width="{w}"' if w else '') + '/>'

def txt(x, y, s, size=18):
    return f'<text x="{x}" y="{y}" fill="{R}" stroke="none" font-family="sans-serif" font-weight="bold" font-size="{size}" text-anchor="middle">{s}</text>'

def ground():
    return ln((10, 178), (310, 178), c=G, w=3)

def cpr_lying(scale=1.0):
    # casualty on back, head left
    s = scale
    return (circ(40, 150, 15 * s) + f'<rect x="58" y="{150-14*s}" width="{120*s}" height="{28*s}" rx="12" stroke="{L}"/>'
            + ln((58 + 120 * s, 150 + 5 * s), (60 + 200 * s, 160)))

def cpr(kind):
    if kind == 'baby':
        b = (circ(70, 128, 26) + '<ellipse cx="165" cy="135" rx="62" ry="30"/>'
             + ln((215, 125), (265, 105)) + ln((215, 148), (268, 160)) + ground())
        # two fingers on centre of chest, just below the nipple line
        hand = ln((150, 28), (138, 78)) + ln((138, 78), (128, 104), w=5) + ln((138, 78), (140, 104), w=5)
        return svg(b + hand + circ(134, 108, 9, c=R, w=3) + ln((95, 50), (95, 92), c=R, w=4, arrow=True) + txt(85, 40, '4 cm'),
                   'Baby CPR: two fingers on the centre of the chest')
    body = cpr_lying(0.85 if kind == 'child' else 1.0) + ground()
    chest = (100, 133) if kind == 'adult' else (92, 136)
    resc = circ(108, 38, 14) + ln((104, 54), (142, 118)) + ln((142, 118), (150, 172), (196, 174))
    if kind == 'adult':
        arms = ln((104, 62), (100, 124)) + ln((110, 64), (102, 124)) + '<ellipse cx="100" cy="128" rx="14" ry="5"/>'
        lab = '5–6 cm'
    else:
        arms = ln((104, 62), (93, 128)) + '<ellipse cx="93" cy="131" rx="11" ry="4"/>' + ln((110, 64), (128, 100))
        lab = '≈5 cm'
    return svg(body + resc + arms + circ(chest[0], chest[1], 7, c=R, w=3) + ln((62, 64), (62, 112), c=R, w=4, arrow=True) + txt(60, 52, lab),
               f'{kind.title()} CPR: straight arms, push hard and fast on the centre of the chest')

def press():
    arm = '<rect x="20" y="118" width="280" height="34" rx="17"/>' + ground()
    wound = ln((150, 135), (170, 135), c=R, w=5)
    cloth = f'<rect x="118" y="104" width="84" height="14" rx="4" stroke="{CL}"/>'
    hands = '<rect x="128" y="86" width="64" height="16" rx="8"/><rect x="132" y="68" width="56" height="16" rx="8"/>' + ln((160, 66), (175, 14))
    arr = ln((100, 40), (100, 96), c=R, w=4, arrow=True) + ln((220, 40), (220, 96), c=R, w=4, arrow=True)
    return svg(arm + wound + cloth + hands + arr, 'Press hard on the wound with a cloth and both hands')

def tourniquet():
    arm = '<rect x="20" y="96" width="285" height="40" rx="20"/>' + circ(300, 116, 6, w=0)  # upper arm left, hand right
    wound = ln((232, 116), (252, 116), c=R, w=6)
    band = f'<rect x="150" y="88" width="22" height="56" rx="4" stroke="{CL}"/>' + ln((140, 84), (182, 84), c=CL)
    gap = ln((176, 160), (234, 160), c=R, w=3, arrow=True) + ln((176, 160), (172, 160), c=R, w=3) + txt(205, 186, '5–7 cm')
    clock = circ(161, 40, 18, c=R, w=4) + ln((161, 40), (161, 29), c=R, w=4) + ln((161, 40), (169, 44), c=R, w=4)
    return svg(arm + wound + band + gap + clock, 'Tourniquet 5 to 7 cm above the wound, towards the body; note the time')

def back_blows():
    cas = (circ(262, 100, 15) + ln((168, 112), (240, 84)) + ln((168, 112), (172, 178)) + ln((168, 112), (196, 178))
           + ln((236, 86), (246, 138)))
    resc = (circ(108, 30, 14) + ln((108, 46), (100, 116)) + ln((100, 116), (86, 178)) + ln((100, 116), (116, 178))
            + ln((106, 56), (158, 48), (204, 76)) + ln((106, 62), (150, 104), (228, 104)))
    hit = ln((196, 50), (190, 36), c=R, w=4) + ln((210, 52), (214, 36), c=R, w=4) + ln((222, 58), (234, 46), c=R, w=4)
    return svg(ground() + cas + resc + hit + circ(206, 80, 7, c=R, w=3),
               'Back blows: lean them forward, hit firmly between the shoulder blades with the heel of your hand')

def thrusts():
    cas = circ(196, 34, 14) + ln((194, 50), (188, 126)) + ln((188, 126), (180, 178)) + ln((188, 126), (204, 178))
    resc = (circ(146, 38, 14) + ln((146, 54), (146, 126)) + ln((146, 126), (132, 178)) + ln((146, 126), (162, 178))
            + ln((148, 62), (176, 92), (196, 98)))
    fist = circ(200, 98, 9, c=R, w=4)
    arr = ln((240, 118), (214, 96), c=R, w=4, arrow=True)
    marks = ln((206, 80), (214, 80), c=G, w=3) + ln((200, 116), (208, 116), c=G, w=3)  # breastbone tip / navel
    return svg(ground() + cas + resc + fist + arr + marks,
               'Abdominal thrusts: fist between belly button and breastbone, pull sharply in and up')

def baby_back():
    arm = ln((40, 112), (260, 146), w=14)
    baby = '<ellipse cx="140" cy="100" rx="58" ry="22" transform="rotate(9 140 100)"/>' + circ(222, 118, 19) + ln((86, 92), (60, 74))
    jaw = ln((248, 150), (238, 132), w=5)
    hand = ln((176, 14), (190, 74)) + '<ellipse cx="192" cy="80" rx="12" ry="6"/>'
    hit = ln((208, 62), (222, 50), c=R, w=4) + ln((172, 56), (160, 44), c=R, w=4)
    return svg(arm + baby + jaw + hand + hit,
               'Baby back blows: face down along your forearm, head lower, up to 5 firm blows between the shoulder blades')

def baby_chest():
    arm = ln((40, 140), (260, 166), w=14)
    baby = ('<ellipse cx="140" cy="126" rx="58" ry="22" transform="rotate(7 140 126)"/>' + circ(222, 142, 19)
            + ln((86, 118), (58, 102)))
    fingers = ln((170, 34), (176, 78)) + ln((176, 78), (172, 102), w=5) + ln((176, 78), (184, 102), w=5)
    return svg(arm + baby + fingers + circ(178, 106, 8, c=R, w=3) + ln((146, 40), (146, 84), c=R, w=4, arrow=True),
               'Baby chest thrusts: face up, head lower, two fingers on the centre of the chest, up to 5 thrusts')

FILES = {'cpr-adult': cpr('adult'), 'cpr-child': cpr('child'), 'cpr-baby': cpr('baby'), 'press-wound': press(),
         'tourniquet': tourniquet(), 'back-blows': back_blows(), 'abdominal-thrusts': thrusts(),
         'baby-back-blows': baby_back(), 'baby-chest-thrusts': baby_chest()}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for k, v in FILES.items():
        open(os.path.join(OUT, k + '.svg'), 'w').write(v)
    print('wrote', len(FILES), 'files')
