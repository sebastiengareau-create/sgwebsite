# Génère les vignettes de pièces et de dépenses des cartes (Bons, Soumissions,
# Comptes à payer, Inventaire)
# (public/pieces/*.webp, lib/visuelBon.js) : pneu, frein, huile, auvent…
# Objets 3D modelés ici et rendus par Blender (Cycles) ; seule la clé vient de
# Poly Haven (CC0, voir public/pieces/SOURCES.md). Mêmes matières et même
# lumière d'atelier que les bandeaux (scripts/decors-bandeaux.py).
#
#   pip install bpy pillow numpy      (Python de la même version que bpy)
#   python3 scripts/vignettes-pieces.py tout public/pieces
#       les vingt-sept vignettes — environ une demi-minute chacune ; celles
#       déjà dans le dossier ne sont pas refaites
#   python3 scripts/vignettes-pieces.py frein essai.webp
#       une seule
import concurrent.futures, json, math, os, random, subprocess, sys, tempfile, urllib.request

PIECES = ["pneu", "frein", "huile", "batterie", "suspension", "echappement", "essuie", "diagnostic", "inspection", "cle", "auvent", "clim", "propane", "chauffe-eau", "pompe", "scellant", "electricite", "loyer", "telecom", "assurance", "essence", "colis", "facture", "filtre", "bougie", "courroie", "liquide"]
if len(sys.argv) < 3 or sys.argv[1] not in ["tout", *PIECES]:
    sys.exit("Usage : voir le début de scripts/vignettes-pieces.py")
OBJ, SORTIE = sys.argv[1:3]
OBJETS = os.environ.get("DECORS_OBJETS") or os.path.join(tempfile.gettempdir(), "decors-bandeaux")
DECORS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "decors-bandeaux.py"), encoding="utf-8").read()


def partie(debut, fin):
    """Un morceau de decors-bandeaux.py : ses fonctions servent ici aussi."""
    return DECORS[DECORS.index(debut):DECORS.index(fin)]


if OBJ == "tout":
    exec(partie("def lire(url)", "if not ARGS:"))
    telecharger()
    for nom in PIECES:
        if not os.path.exists(os.path.join(SORTIE, nom + ".webp")):
            subprocess.run([sys.executable, __file__, nom, os.path.join(SORTIE, nom + ".webp")], check=True)
    sys.exit()

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image

ETROIT = False
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection
sc.render.engine, sc.cycles.device, sc.cycles.samples = "CYCLES", "CPU", 24
sc.cycles.use_denoising, sc.cycles.denoiser = True, "OPENIMAGEDENOISE"
sc.render.resolution_x = sc.render.resolution_y = 320
sc.render.film_transparent = True
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
exec(partie("# ---------- Matières, lumières, caméra", "_papier = None"))


# ---------- Matières et formes communes ----------
def noir(r=.55): return matiere("noir", (.018, .018, .02), r)
def acier(r=.28, c=(.62, .63, .65)): return matiere("acier", c, r, 1)
def courbe3(pts, rayon, m, ferme=False):
    if len(pts) < 40:
        P = [Vector(q) for q in pts]; P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; d = []
        for i in range(1, len(P) - 2):
            for k in range(10):
                t = k / 10; d.append(.5 * ((2 * P[i]) + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t * t + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3))
        pts = d + [P[-2]]
    c = bpy.data.curves.new("c", "CURVE"); c.dimensions = "3D"; c.bevel_depth = rayon; c.bevel_resolution = 6; c.use_fill_caps = True
    s = c.splines.new("POLY"); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_cyclic_u = ferme; s.use_smooth = True; c.materials.append(m)
    o = bpy.data.objects.new("c", c); col.objects.link(o); return o
def sol(z=0):
    o = maille([(-9, -9, z), (9, -9, z), (9, 9, z), (-9, 9, z)], [(0, 1, 2, 3)], matiere("sol", (.8, .8, .8), .6)); o.is_shadow_catcher = True
def cadre(pos, cible, largeur):
    c = bpy.data.cameras.new("camera"); o = bpy.data.objects.new("camera", c); col.objects.link(o); o.location, o.rotation_euler = pos, viser(pos, cible)
    c.lens_unit = "FOV"; c.angle = 2 * math.atan(largeur / 2 / (Vector(pos) - Vector(cible)).length); sc.camera = o
def lumieres(k=1):
    atelier(40, .55); lampe((-3, -3.5, 5), (0, 0, .5), 2.6, 330 * k, (1, .97, .93)); lampe((4, -2, 2.6), (0, 0, .6), 1.6, 120 * k, (.86, .92, 1)); lampe((1, 4, 3.5), (0, 0, .6), 2, 170 * k, (1, 1, 1))

def roue(pose, crampons=True):
    """Pneu d'hiver sur jante d'alliage, axe y, rayon 1."""
    prof = []
    W = .36
    for k in range(9): a = k / 8; prof.append((.655 + .045 * math.sin(a * math.pi / 2), -W * (.80 + .2 * a), 0))
    for k in range(1, 9): a = k / 8; prof.append((.70 + .235 * a, -W * (1 + .07 * math.sin(a * math.pi)) + .055 * max(0, a - .6) / .4, 0))
    NT = 46
    for k in range(NT + 1): y = -1 + 2 * k / NT; prof.append((1 - .035 * abs(y) ** 3, y * W * .86, 1))
    prof += [(r, -y, 0) for r, y, _ in reversed(prof[:17])]
    n = 420; pts = []; f = []
    def creux(y, i):
        t = i / n * 34; u = y / (W * .86)
        if abs(abs(u) - .34) < .045 or abs(u) < .03: return .045
        d = (t + (abs(u) * 1.1 if abs(u) < .34 else .5 - abs(u) * .35)) % 1
        if d < .2: return .045
        return .014 if abs((d - .6)) < .045 else 0
    for r, y, tr in prof:
        for i in range(n):
            a = 2 * math.pi * i / n; q = r - (creux(y, i) if tr else 0); pts.append((q * math.cos(a), y, q * math.sin(a)))
    for k in range(len(prof) - 1):
        for i in range(n): f.append((k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i))
    o = maille(pts, f, matiere("caoutchouc", (.016, .016, .018), .62, reflet=.35), True); o.matrix_world = pose
    al = acier(.24, (.60, .62, .65)); al2 = acier(.4, (.16, .165, .18))
    tournee([(.665, -.30), (.70, -.315), (.70, -.28), (.62, -.26), (.60, 0), (.62, .28), (.66, .3)], al, pose, 96)
    tournee([(.60, .02), (.2, .05), (.0, .05)], al2, pose, 64)
    for k in range(10):
        a = 2 * math.pi * k / 10; e = .055
        c0, s0 = math.cos(a), math.sin(a); t = (-s0, c0)
        def P(r, d, y): return (c0 * r + t[0] * d, y, s0 * r + t[1] * d)
        p = [P(.10, -e * 1.2, -.20), P(.10, e * 1.2, -.20), P(.655, e * .9, -.285), P(.655, -e * .9, -.285), P(.10, -e * 1.2, -.10), P(.10, e * 1.2, -.10), P(.64, e * .9, -.19), P(.64, -e * .9, -.19)]
        b = maille(p, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], al, True); m = b.modifiers.new("a", "BEVEL"); m.width, m.segments = .014, 3; b.modifiers.new("n", "WEIGHTED_NORMAL"); b.matrix_world = pose
    tournee([(.0, -.235), (.10, -.235), (.135, -.215), (.145, -.1)], al, pose, 48)
    for k in range(5):
        a = 2 * math.pi * (k + .5) / 5; tournee([(0, -.225), (.02, -.225), (.022, -.18)], al2, pose @ T((.105 * math.cos(a), 0, .105 * math.sin(a))), 16)

if OBJ == "pneu":
    lumieres(); roue(T((.30, .62, 1)) @ R(0, 9, -26)); roue(T((-.28, -.18, 1)) @ R(0, 0, -30)); sol(); cadre((-2.0, -7.4, 2.5), (.02, .1, .97), 2.62)
elif OBJ == "frein":
    lumieres(); P = T((0, 0, 1)) @ R(0, 0, -32)
    piste = acier(.22, (.56, .57, .59)); chap = acier(.42, (.30, .31, .33)); fonce = noir(.6)
    tournee([(.52, -.075), (.985, -.075), (1, -.062), (1, -.03), (.94, -.028), (.94, .028), (1, .03), (1, .062), (.985, .075), (.52, .075)], piste, P, 160)
    tournee([(.54, -.07), (.52, -.10), (.50, -.25), (.47, -.28), (.17, -.28), (.16, -.2)], chap, P, 96)
    for k in range(48):
        a = 2 * math.pi * k / 48; boite((.075, .06, .012), chap, .002, P @ R(0, -math.degrees(a), 0) @ T((.965, 0, 0)))
    for k in range(5):
        a = 2 * math.pi * k / 5 + .3; tournee([(0, -.284), (.045, -.284)], fonce, P @ T((.33 * math.cos(a), 0, .33 * math.sin(a))), 24)
    for c in range(12):
        for k in range(3):
            a = 2 * math.pi * c / 12 + k * .13; r = .62 + k * .125; tournee([(0, -.0765), (.022, -.0765)], fonce, P @ T((r * math.cos(a), 0, r * math.sin(a))), 16)
    # étrier
    rouge = matiere("etrier", hexa("#b3201a"), .3, 0, .6)
    pts = []; f = []; n = 22
    sec = [(.60, -.29), (.95, -.29), (1.13, -.2), (1.13, .2), (.95, .27), (.60, .27), (.60, .11), (1.02, .11), (1.02, -.11), (.60, -.11)]
    for i in range(n + 1):
        a = math.radians(28 + 62 * i / n)
        for r, y in sec: pts.append((r * math.cos(a), y, r * math.sin(a)))
    m = len(sec)
    for i in range(n):
        for k in range(m): f.append((i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k))
    f += [tuple(range(m))[::-1], tuple(n * m + k for k in range(m))]
    o = maille(pts, f, rouge, True); b = o.modifiers.new("a", "BEVEL"); b.width, b.segments, b.limit_method, b.angle_limit = .03, 4, "ANGLE", math.radians(35); o.modifiers.new("n", "WEIGHTED_NORMAL"); o.matrix_world = P
    for a in (44, 74):
        a = math.radians(a); tournee([(0, -.31), (.075, -.31), (.085, -.3), (.085, -.26)], acier(.35, (.5, .5, .52)), P @ T((.78 * math.cos(a), 0, .78 * math.sin(a))), 32)
    sol(); cadre((-1.6, -7.2, 2.3), (.03, 0, 1.02), 2.42)
elif OBJ == "huile":
    lumieres(); corps = matiere("bidon", hexa("#23262d"), .32, 0, .3); jaune = matiere("etiquette", hexa("#e0a21a"), .45); bou = matiere("bouchon", hexa("#c9371f"), .35)
    P = T((.32, .28, 0)) @ R(0, 0, -18)
    boite((1.05, .56, 1.5), corps, .13, P @ T((0, 0, .75)), 8); boite((.72, .44, .22), corps, .09, P @ T((-.1, 0, 1.56)), 6)
    cylindre(P @ Vector((-.24, 0, 1.6)), P @ Vector((-.24, 0, 1.78)), .13, corps, 40)
    o = [P @ Vector((-.24, 0, 1.74)), P @ Vector((-.24, 0, 1.96))]; cylindre(o[0], o[1], .165, bou, 48)
    courbe3([P @ Vector(p) for p in [(.06, 0, 1.6), (.12, 0, 1.78), (.26, 0, 1.83), (.40, 0, 1.76), (.46, 0, 1.58), (.46, 0, 1.4)]], .07, corps)
    boite((.80, .02, .86), jaune, .008, P @ T((0, -.283, .70))); boite((.80, .022, .22), matiere("bl", (.9, .9, .88), .5), .006, P @ T((0, -.286, .62)))
    g = R(90, 0, 0); F = T((-.52, -.42, 0)); n = noir(.36)
    tournee([(0, 0), (.36, 0), (.40, .03), (.41, .07), (.41, .72), (.40, .78), (.33, .92), (.2, .97), (0, .98)], n, F @ g, 72)
    for k in range(20):
        a = 2 * math.pi * k / 20; boite((.03, .05, .26), n, .012, F @ R(0, 0, math.degrees(a)) @ T((.405, 0, .64)))
    tournee([(.412, .16), (.414, .17), (.414, .50), (.412, .51)], jaune, F @ g, 72); tournee([(.4155, .28), (.4155, .38)], matiere("b2", (.9, .9, .88), .5), F @ g, 72)
    sol(); cadre((-1.7, -7.2, 2.9), (.05, 0, .92), 2.5)
elif OBJ == "batterie":
    lumieres(); P = R(0, 0, -30); c = matiere("bac", hexa("#1c1e23"), .42); d = matiere("couvercle", hexa("#2b2f37"), .36); pl = acier(.38, (.55, .55, .56))
    boite((2.0, 1.12, 1.18), c, .05, P @ T((0, 0, .59))); boite((2.06, 1.18, .24), d, .045, P @ T((0, 0, 1.27)))
    for k in range(9): boite((.035, 1.14, .7), c, .012, P @ T((-.92 + k * .23, 0, .5)))
    boite((1.5, .02, .62), matiere("et", hexa("#c8102e"), .4), .006, P @ T((0, -.574, .56))); boite((1.5, .022, .16), matiere("eb", (.92, .92, .9), .45), .005, P @ T((0, -.576, .62)))
    boite((1.1, .5, .07), c, .03, P @ T((0, .1, 1.41)))
    for x, h in ((-.72, "#c8102e"), (.72, "#15171b")):
        a = P @ Vector((x, -.28, 1.36)); tournee([(.19, 0), (.19, .05), (.17, .07), (.0, .07)], matiere("bague", hexa(h), .4), T(a) @ R(90, 0, 0), 48)
        tournee([(.115, .05), (.10, .27), (.09, .29), (0, .29)], pl, T(a) @ R(90, 0, 0), 48)
    courbe3([P @ Vector(p) for p in [(-.55, .42, 1.38), (-.52, .42, 1.62), (-.38, .42, 1.70), (.38, .42, 1.70), (.52, .42, 1.62), (.55, .42, 1.38)]], .045, noir(.5))
    sol(); cadre((-.9, -7.2, 3.6), (0, 0, .74), 2.85)
elif OBJ == "suspension":
    lumieres(); P = T((0, 0, 1.02)) @ R(0, 34, 0); g = R(90, 0, 0); n = noir(.4); ch = acier(.12, (.75, .76, .78)); res = matiere("ressort", hexa("#c8201a"), .28, 0, .6)
    tournee([(0, -1.25), (.17, -1.25), (.2, -1.2), (.2, .05), (.17, .08), (0, .08)], n, P @ g, 64); tournee([(.075, .0), (.075, 1.12), (0, 1.12)], ch, P @ g, 48)
    tournee([(.17, -.38), (.44, -.36), (.47, -.30), (.47, -.27), (.43, -.31), (.17, -.33)], n, P @ g, 72)
    tournee([(.075, .93), (.40, .93), (.45, .98), (.45, 1.03), (.26, 1.07), (.2, 1.16), (.08, 1.18), (0, 1.18)], n, P @ g, 72)
    tours = 6.2; N = 420; courbe3([P @ Vector((.36 * math.cos(2 * math.pi * tours * k / N), .36 * math.sin(2 * math.pi * tours * k / N), -.255 + 1.15 * k / N)) for k in range(N + 1)], .052, res)
    for k in range(3):
        a = 2 * math.pi * k / 3; q = P @ Vector((.34 * math.cos(a), .34 * math.sin(a), 1.02)); q2 = P @ Vector((.34 * math.cos(a), .34 * math.sin(a), 1.22)); cylindre(q, q2, .035, ch, 20)
    tournee([(.10, -.14), (.2, -.14), (.2, .14), (.10, .14), (.10, -.14)], n, P @ T((0, 0, -1.4)), 48); tournee([(.0, -.17), (.09, -.17), (.09, .17), (0, .17)], ch, P @ T((0, 0, -1.4)), 32)
    sol(-.28); cadre((-1.1, -7.6, 2.1), (-.03, 0, .98), 2.72)
elif OBJ == "echappement":
    lumieres(); P = T((0, 0, .62)) @ R(0, 0, 24); ac = acier(.27, (.58, .57, .55)); ac2 = acier(.16, (.72, .73, .75))
    g = P @ R(0, 0, 90)
    corps = [(0, -.98), (.34, -.98), (.44, -.96), (.47, -.91), (.47, -.86), (.455, -.85), (.455, .85), (.47, .86), (.47, .91), (.44, .96), (.34, .98), (0, .98)]
    tournee(corps, ac, g @ Matrix.Diagonal((1.25, 1, .92, 1)), 96)
    for y in (-.5, -.25, 0, .25, .5): tournee([(.455, y - .03), (.468, y), (.455, y + .03)], ac, g @ Matrix.Diagonal((1.25, 1, .92, 1)), 96)
    courbe3([P @ Vector(p) for p in [(.9, .12, .05), (1.25, .12, .05), (1.42, .10, .12), (1.55, .05, .28), (1.75, -.02, .36), (2.1, -.05, .36)]], .115, ac)
    tournee([(.10, 0), (.15, 0), (.16, .05), (.16, .55), (.17, .60), (.145, .60), (.14, .1)], ac2, P @ T((-.9, -.14, .02)) @ R(0, 0, 90) @ T((0, 0, 0)), 64)
    for x in (-.55, .55): courbe3([P @ Vector(p) for p in [(x, .1, .40), (x, .1, .62), (x + .22, .1, .66)]], .035, acier(.5, (.3, .3, .31)))
    sol(.2); cadre((-1.4, -7.4, 3.1), (.16, 0, .68), 3.35)
elif OBJ == "essuie":
    lumieres(); n = noir(.32); cao = noir(.75)
    for dx, dy, l in ((-.18, -.25, 1.32), (.18, .3, 1.12)):
        P = T((dx, dy, .16)) @ R(0, 0, 38)
        arc = [(x, 0, .17 * (1 - (x / l) ** 2)) for x in [l * (-1 + 2 * k / 40) for k in range(41)]]
        for off, h, w, m in ((0, .055, .13, n), (-.075, .10, .035, cao)):
            pts = []; f = []
            for x, _, z in arc:
                e = 1 - .45 * abs(x / l) ** 3
                pts += [(x, -w * e / 2, z + off), (x, w * e / 2, z + off), (x, w * e * .22, z + off + h), (x, -w * e * .22, z + off + h)]
            for i in range(40):
                for k in range(4): f.append((4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k))
            f += [(3, 2, 1, 0), (160, 161, 162, 163)]
            o = maille(pts, f, m, True); o.modifiers.new("n", "WEIGHTED_NORMAL"); o.matrix_world = P
        boite((.42, .15, .12), n, .035, P @ T((0, 0, .235))); boite((.2, .10, .10), matiere("g", (.25, .26, .28), .4), .025, P @ T((0, 0, .31)))
    sol(.0); cadre((-.6, -6.4, 4.6), (0, .05, .18), 2.75)
elif OBJ == "diagnostic":
    lumieres(); P = T((.12, .1, .98)) @ R(-14, 0, -20); co = matiere("coque", hexa("#23262c"), .42); am = matiere("protection", hexa("#d9661f"), .45); ec = matiere("ecran", hexa("#0b1a2c"), .12, 0, .8, hexa("#0f3358"), .9); lum = matiere("voyant", hexa("#ffb020"), .4, 0, 0, hexa("#ffa31a"), 5); vert = matiere("v", hexa("#3fd07a"), .4, 0, 0, hexa("#36c873"), 2.6)
    boite((1.30, .24, 1.92), am, .14, P, 8); boite((1.14, .27, 1.76), co, .10, P, 8); boite((.94, .02, .92), ec, .02, P @ T((0, -.137, .30)))
    e = P @ T((0, -.150, .40))
    # témoin moteur
    boite((.36, .008, .22), lum, .02, e); boite((.26, .010, .13), ec, .01, e @ T((0, -.002, 0))); boite((.13, .008, .05), lum, .008, e @ T((-.02, 0, .14))); boite((.05, .008, .13), lum, .008, e @ T((.215, 0, 0))); boite((.05, .008, .10), lum, .008, e @ T((-.215, 0, 0)))
    for k, w in enumerate((.62, .44, .54)): boite((w, .008, .04), vert if k == 0 else matiere("t%d" % k, (.6, .7, .8), .4, 0, 0, (.45, .6, .8), 1.2), .008, e @ T((-.36 + w / 2 + .02, 0, -.26 - k * .09)))
    gr = matiere("t", (.30, .32, .35), .45)
    for k in range(3):
        for l in range(2): boite((.22, .05, .13), am if (k, l) == (1, 0) else gr, .025, P @ T((-.32 + k * .32, -.14, -.42 - l * .22)))
    courbe3([P @ Vector((0, 0, .93)), P @ Vector((0, .02, 1.12)), Vector((-.15, .5, 2.0)), Vector((-.55, .55, 1.95)), Vector((-.92, .3, 1.5)), Vector((-1.0, .05, .9)), Vector((-.95, -.15, .45)), Vector((-.85, -.35, .2)), Vector((-.72, -.55, .16))], .05, noir(.5))
    boite((.42, .3, .2), co, .04, T((-.55, -.72, .12)) @ R(0, 0, -45)); sol(); cadre((-.9, -7.4, 2.4), (-.08, 0, 1.03), 2.75)
elif OBJ == "auvent":
    lumieres(); P = R(0, 0, -30); mur = matiere("mur", (.86, .86, .84), .35, 0, .4); gris = matiere("bas", hexa("#4a525c"), .35, 0, .4); vitre = matiere("vitre", (.02, .025, .03), .08, 0, .6); blanc = matiere("toile b", (.9, .89, .86), .8); bleu = matiere("toile", hexa("#1f5f8f"), .8); ac = acier(.3)
    boite((3.1, .34, 1.62), mur, .07, P @ T((0, .2, 1.36))); boite((3.1, .345, .5), gris, .05, P @ T((0, .2, .46)))
    boite((.62, .05, 1.42), mur, .04, P @ T((.62, .02, 1.02))); boite((.40, .02, .46), vitre, .03, P @ T((.62, -.015, 1.40))); boite((.98, .03, .56), vitre, .05, P @ T((-.55, .025, 1.30))); boite((.05, .05, .16), ac, .015, P @ T((.40, -.02, .98)))
    n = 11; w = 2.8 / n; bas = []
    for k in range(n):
        x0 = -1.4 + k * w; q = []
        for i in range(9): u = i / 8; q += [(x0, -.02 - 1.32 * u, 2.06 - .42 * u - .07 * math.sin(u * math.pi)), (x0 + w, -.02 - 1.32 * u, 2.06 - .42 * u - .07 * math.sin(u * math.pi))]
        o = maille(q, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(8)], bleu if k % 2 == 0 else blanc, True); o.modifiers.new("e", "SOLIDIFY").thickness = .012; o.matrix_world = P
        q = [(x0 + w * i / 10, -1.40, 1.60) for i in range(11)] + [(x0 + w * i / 10, -1.41, 1.44 - .07 * math.sin(math.pi * i / 10)) for i in range(11)]
        o = maille(q, [(i, i + 1, i + 12, i + 11) for i in range(10)], bleu if k % 2 == 0 else blanc, True); o.modifiers.new("e", "SOLIDIFY").thickness = .012; o.matrix_world = P
    cylindre(P @ Vector((-1.46, -1.36, 1.62)), P @ Vector((1.46, -1.36, 1.62)), .062, ac, 32)
    for x in (-1.45, 1.45): cylindre(P @ Vector((x, -.02, .62)), P @ Vector((x, -1.36, 1.60)), .034, ac, 20); cylindre(P @ Vector((x, -.02, 1.95)), P @ Vector((x, -.9, 1.28)), .024, ac, 20)
    sol(.1); cadre((-1.5, -8.6, 2.7), (-.30, -.35, 1.12), 4.05)
elif OBJ == "clim":
    lumieres(); P = R(0, 0, -34); bl = matiere("coque", (.84, .84, .82), .3, 0, .35); fo = noir(.6); toit = matiere("toit", (.60, .61, .62), .6)
    boite((3.0, 2.0, .10), toit, .04, P @ T((0, 0, .05))); boite((2.5, 1.5, .10), fo, .04, P @ T((0, 0, .14)))
    # coque profilée : sections arrondies le long de x
    N = 26; M = 40; pts = []; f = []
    for i in range(N + 1):
        t = i / N; x = -1.32 + 2.64 * t; ha = .74 * (min(1, (t / .34)) ** .62 if t < .34 else 1 - .10 * (t - .34) - max(0, (t - .93) / .07) ** 2 * .16); la = .80 * (.80 + .20 * min(1, t / .3))
        for k in range(M):
            a = 2 * math.pi * k / M; c, si = math.cos(a), math.sin(a); g = lambda v: math.copysign(abs(v) ** .42, v)
            pts.append((x, la * g(c), .20 + max(0, .5 + .5 * g(si)) * ha))
    for i in range(N):
        for k in range(M): f.append((i * M + k, i * M + (k + 1) % M, (i + 1) * M + (k + 1) % M, (i + 1) * M + k))
    f += [tuple(range(M)), tuple(N * M + k for k in range(M))[::-1]]
    o = maille(pts, f, bl, True); o.modifiers.new("n", "WEIGHTED_NORMAL"); o.matrix_world = P
    for c in (-1,):
        for k in range(9): boite((.075, .05, .40), fo, .02, P @ T((.10 + k * .125, -.79, .50)) @ R(0, 14, 0))
    for k in range(5): boite((1.0, .05, .022), fo, .008, P @ T((-.42, -.36 + k * .18, .952)) if False else P @ T((.45, -.36 + k * .18, .925)))
    tournee([(0, .02), (.05, .02)], fo, P @ T((-.5, -.78, .5)), 12)
    sol(); cadre((-1.7, -7.4, 3.6), (0, 0, .44), 3.7)
elif OBJ == "propane":
    lumieres(); bl = matiere("bonbonne", (.86, .86, .85), .28, 0, .4); ac = acier(.35, (.5, .5, .52)); fo = noir(.5); rg = matiere("rouge", hexa("#c02a1e"), .35); lai = matiere("laiton", hexa("#c89b3c"), .3, 1); P = R(0, 0, -22)
    for x in (-.52, .52):
        F = P @ T((x, 0, .12)); g = F @ R(90, 0, 0)
        prof = [(0, 0), (.30, .01)] + [(.30 + .20 * math.sin(a), .19 - .18 * math.cos(a)) for a in [math.pi / 2 * i / 8 for i in range(9)]] + [(.505, .55), (.505, .57), (.50, .58), (.50, .98)] + [(.12 + .38 * math.cos(a), .98 + .32 * math.sin(a)) for a in [math.pi / 2 * i / 10 for i in range(1, 11)]] + [(0, 1.30)]
        tournee(prof, bl, g, 72)
        n = 40; q = []; fa = []
        for i in range(n + 1):
            a = math.radians(-60 + 300 * i / n); 
            for r, z in ((.30, 1.20), (.30, 1.60), (.325, 1.60), (.325, 1.20)): q.append((r * math.sin(a), r * math.cos(a), z))
        for i in range(n):
            for k in range(4): fa.append((4 * i + k, 4 * i + (k + 1) % 4, 4 * i + 4 + (k + 1) % 4, 4 * i + 4 + k))
        fa += [(3, 2, 1, 0), tuple(4 * n + k for k in range(4))]
        maille(q, fa, bl, True).matrix_world = F
        tournee([(.33, 0), (.36, 0), (.36, .10), (.33, .10)], ac, F @ T((0, 0, -.1)) @ R(90, 0, 0), 48)
        cylindre(F @ Vector((0, 0, 1.28)), F @ Vector((0, 0, 1.46)), .06, lai); tournee([(0, 0), (.12, 0), (.125, .03), (.12, .06), (0, .06)], rg, F @ T((0, 0, 1.46)) @ R(90, 0, 0), 24)
        boite((.40, .012, .24), rg, .006, F @ T((0, -.497, .80))) if False else None
        tournee([(.5075, .66), (.5075, .74)], rg, g, 72)
    boite((.16, .14, .16), rg, .03, P @ T((0, -.05, 1.66)))
    for sx in (-1, 1): courbe3([P @ Vector(p) for p in [(sx * .52, -.02, 1.50), (sx * .36, -.12, 1.74), (sx * .2, -.10, 1.74), (sx * .06, -.05, 1.66)]], .026, fo)
    boite((2.05, .5, .07), ac, .02, P @ T((0, 0, .06)))
    sol(); cadre((-1.1, -7.4, 2.7), (0, 0, .92), 2.62)
elif OBJ == "chauffe-eau":
    lumieres(); P = T((0, 0, .14)) @ R(0, 0, -32); bl = matiere("porte", (.86, .86, .84), .3, 0, .35); al = acier(.35, (.66, .67, .69)); fo = noir(.6); cu = matiere("cuivre", hexa("#b8683a"), .25, 1); iso = matiere("mousse", hexa("#23262c"), .8)
    boite((1.62, .10, 1.62), bl, .05, P @ T((0, -.75, .85))); boite((1.42, .06, 1.42), bl, .04, P @ T((0, -.80, .85)))
    for k in range(7): boite((1.02, .03, .045), fo, .012, P @ T((0, -.832, 1.12 + k * .062)))
    boite((.46, .03, .26), fo, .03, P @ T((-.32, -.83, .52))); boite((.38, .05, .18), al, .02, P @ T((-.32, -.835, .52)))
    boite((.16, .05, .07), al, .015, P @ T((.52, -.84, .86))); tournee([(0, -.03), (.05, -.03), (.055, 0)], matiere("b", hexa("#c02a1e"), .4), P @ T((.32, -.835, .5)), 24)
    tournee([(0, -.70), (.62, -.70), (.66, -.62), (.66, .62), (.60, .76), (.3, .84), (0, .85)], al, P @ T((0, .1, .84)), 72)
    for y in (-.35, .1, .5): tournee([(.662, y), (.676, y + .03), (.662, y + .06)], al, P @ T((0, .1, .84)), 72)
    for z, m in ((1.28, matiere("chaud", hexa("#c8372a"), .4)), (.40, matiere("froid", hexa("#2c6fb8"), .4))): courbe3([P @ Vector(p) for p in [(.45, .5, z), (.80, .52, z), (1.05, .5, z), (1.18, .3, z)]], .055, cu); cylindre(P @ Vector((1.12, .40, z)), P @ Vector((1.24, .16, z)), .085, m)
    sol(); cadre((-1.4, -7.4, 2.9), (.04, 0, .92), 2.95)
elif OBJ == "pompe":
    lumieres(); P = T((0, 0, .1)) @ R(0, 0, -28); fo = noir(.35); gr = matiere("tete", hexa("#30343b"), .4); al = acier(.3, (.6, .6, .62)); bl = matiere("raccord", (.85, .85, .83), .4); ro = matiere("fil r", hexa("#c02a1e"), .4); bleu = matiere("tuyau", hexa("#2c6fb8"), .3, 0, .4); et = matiere("et", (.86, .86, .84), .5)
    g = P @ T((0, 0, .72)) @ R(0, 0, 90)
    tournee([(0, -1.18), (.30, -1.18), (.40, -1.14), (.42, -1.06), (.42, .18), (0, .18)], fo, g, 72); tournee([(.424, -.90), (.424, -.20)], et, g, 72); tournee([(.427, -.70), (.427, -.52)], bleu, g, 72)
    tournee([(0, .16), (.50, .16), (.53, .2), (.53, .42), (.50, .46), (0, .46)], gr, g, 5 * 12)
    boite((.42, .98, 1.0), gr, .10, P @ T((-.66, 0, .72)), 6)
    for y in (-.33, .33):
        for z in (.38, 1.06): tournee([(0, 0), (.05, 0), (.055, .03)], al, P @ T((-.88, y, z)) @ R(0, 0, -90), 6)
    boite((.24, .22, .30), gr, .03, P @ T((-.66, 0, 1.33))); boite((.10, .12, .10), ro, .02, P @ T((-.66, 0, 1.52)))
    for sy in (-1, 1):
        c0 = P @ Vector((-.66, sy * .46, .78)); c1 = P @ Vector((-.66, sy * .74, .78)); cylindre(c0, c1, .12, bl); cylindre(P @ Vector((-.66, sy * .60, .78)), P @ Vector((-.66, sy * .70, .78)), .165, bl, 8)
    courbe3([P @ Vector(p) for p in [(-.66, -.7, .78), (-.66, -1.0, .78), (-.50, -1.22, .60), (-.15, -1.3, .22), (.4, -1.25, .02), (1.0, -1.15, .02)]], .085, bleu)
    boite((1.15, .86, .06), al, .02, P @ T((.28, 0, .06)))
    for x in (-.12, .72): boite((.12, .5, .28), al, .02, P @ T((x, 0, .2)))
    courbe3([P @ Vector(p) for p in [(1.12, .1, .86), (1.32, .1, 1.0), (1.42, -.1, .7), (1.40, -.3, .25), (1.55, -.5, .02)]], .028, ro); courbe3([P @ Vector(p) for p in [(1.12, -.08, .80), (1.30, -.1, .9), (1.36, -.25, .6), (1.30, -.45, .2), (1.38, -.7, .02)]], .028, fo)
    sol(); cadre((-1.2, -7.4, 3.0), (.08, -.1, .66), 3.05)
elif OBJ == "scellant":
    lumieres(); bl = matiere("tube", (.88, .88, .86), .35, 0, .3); bleu = matiere("et", hexa("#1f5f8f"), .4); fo = noir(.4); jaune = matiere("j", hexa("#e0a21a"), .45); ruban = matiere("ruban", (.80, .80, .78), .55); car = matiere("carton", hexa("#a9793f"), .8)
    F = T((-.42, .15, 0)) @ R(0, 0, 0); g = F @ R(90, 0, 0)
    tournee([(0, 0), (.33, 0), (.345, .02), (.345, 1.62), (.355, 1.63), (.355, 1.70), (.30, 1.72), (.12, 1.76), (.10, 1.80), (0, 1.80)], bl, g, 72); tournee([(.3465, .22), (.3465, 1.34)], bleu, g, 72); tournee([(.348, .62), (.348, .80)], jaune, g, 72); tournee([(.348, .92), (.348, 1.14)], bl, g, 72)
    tournee([(.10, 1.78), (.085, 1.86), (.04, 2.42), (.028, 2.44), (0, 2.44)], bl, g, 40)
    tournee([(.36, -.24), (.70, -.24), (.71, -.22), (.71, .22), (.70, .24), (.36, .24)], ruban, T((.52, -.22, .71)) @ R(0, 0, -34), 96); tournee([(.36, .24), (.335, .24), (.335, -.24), (.36, -.24)], car, T((.52, -.22, .71)) @ R(0, 0, -34), 96)
    for r in (.44, .52, .60, .67): tournee([(r, -.2405), (r + .008, -.2405)], matiere("l%s" % r, (.62, .62, .60), .6), T((.52, -.22, .71)) @ R(0, 0, -34), 96)
    boite((.9, .46, .02), ruban, .006, T((1.02, -.60, .012)) @ R(0, 0, -34))
    sol(); cadre((-1.0, -7.4, 2.8), (.16, 0, 1.12), 3.0)
elif OBJ == "electricite":
    lumieres(.8); P = T((-.12, 0, .06)) @ R(0, 9, 0) @ R(90, 0, 0); al = acier(.24, (.72, .72, .74))
    tournee([(0, 0), (.11, 0), (.15, .04), (.20, .10)], noir(.4), P, 64)
    tournee([(.20, .10)] + [(.275 + .024 * math.sin(k / 6 * math.pi * 2), .12 + k * .0115) for k in range(37)] + [(.29, .56)], al, P, 96)
    tournee([(.29, .55), (.33, .58), (.36, .66), (.44, .86), (.50, .96)], matiere("col", (.86, .86, .85), .35, 0, .4), P, 96)
    g = [(.50, .96), (.60, 1.14), (.69, 1.34), (.735, 1.56)] + [(.735 * math.cos(k / 14 * math.pi / 2), 1.56 + .70 * math.sin(k / 14 * math.pi / 2)) for k in range(1, 15)]
    tournee(g, matiere("verre", hexa("#ffc95e"), .14, 0, 1, hexa("#ffa51f"), .42), P, 128)
    sol(); cadre((-1.1, -7.4, 2.7), (.06, 0, 1.12), 2.75)
elif OBJ == "loyer":
    lumieres(); laiton = matiere("laiton", (.72, .50, .17), .24, 1); ac = acier(.22)
    def plaque(contours, ep, m, M):
        c = bpy.data.curves.new("p", "CURVE"); c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = "2D", "BOTH", ep / 2, .012, 3
        for pts in contours:
            s = c.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_cyclic_u = True
            for q, v in zip(s.points, pts): q.co = (*v, 0, 1)
        c.materials.append(m); o = bpy.data.objects.new("p", c); col.objects.link(o); o.matrix_world = M
    def rond(r, x=0, y=0, n=48): return [(x + r * math.cos(2 * math.pi * k / n), y + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    def cle(m, M, dents):
        tete = [(.40 * math.cos(a), .40 * math.sin(a)) for a in [math.radians(18 + k * 324 / 40) for k in range(41)]]
        lame = [(1.62, -.12), (1.74, -.02), (1.66, .09)]
        for k, d in enumerate(dents): lame += [(1.56 - k * .17, .12), (1.49 - k * .17, .12 - d)]
        plaque([tete + lame + [(.62, .13)], rond(.095, -.20, 0)], .055, m, M)
        plaque([[(.70, -.03), (1.52, -.03), (1.52, .0), (.70, .0)]], .066, matiere("rainure", (.30, .21, .08) if m is laiton else (.3, .3, .31), .4, 1), M)
    A = Vector((-.62, .52, .10))
    cle(laiton, T(A) @ R(0, 0, -20) @ T((.38, 0, .02)), [.07, .12, .05, .10, .04]); cle(ac, T(A) @ R(0, 3, -62) @ T((.38, 0, .11)), [.10, .05, .12, .06, .09])
    courbe3([A + Vector((.26 * math.cos(2 * math.pi * k / 60), .26 * math.sin(2 * math.pi * k / 60), .05 + .03 * math.sin(4 * math.pi * k / 60))) for k in range(60)], .028, ac, True)
    maison = [(-.36, -.40), (.36, -.40), (.36, .10), (.48, .10), (0, .56), (-.48, .10), (-.36, .10)]
    plaque([maison, rond(.055, 0, .36)], .10, matiere("maison", hexa("#c2571f"), .42, 0, .4), T(A) @ R(0, 0, 128) @ T((0, -.62, 0)))
    M = T(A) @ R(0, 0, 128) @ T((0, -.62, 0)); plaque([[(-.10, -.40), (.10, -.40), (.10, -.10), (-.10, -.10)]], .125, matiere("porte", (.93, .90, .84), .5), M)
    sol(); cadre((-.5, -4.8, 6.2), (-.02, -.05, .05), 2.75)
elif OBJ == "telecom":
    lumieres(); P = R(0, 0, -24); bl = matiere("boitier", (.86, .87, .88), .32, 0, .4); n = noir(.38)
    boite((2.1, 1.25, .34), bl, .10, P @ T((0, 0, .24)), 6); boite((1.9, 1.05, .05), n, .02, P @ T((0, 0, .06)))
    for k in range(9): boite((.07, .62, .012), matiere("fente", (.35, .36, .38), .6), .005, P @ T((-.56 + k * .14, .12, .412)))
    for k, h in enumerate(["#2fd07a", "#2fd07a", "#36a3ff", "#2fd07a", "#8a9099"]): boite((.10, .02, .05), matiere("del%d" % k, hexa(h), .3, 0, 0, hexa(h), 3 if k < 4 else 0), .008, P @ T((-.36 + k * .18, -.622, .24)))
    for x, i in ((-.86, -10), (0, 0), (.86, 10)):
        G = P @ T((x, .60, .30)); tournee([(0, -.12), (.10, -.12), (.10, .12), (0, .12)], n, G @ R(0, 0, 90), 32); boite((.15, .075, 1.45), n, .035, G @ R(0, i, 0) @ T((0, 0, .78)))
    sol(); cadre((-1.0, -7.2, 3.6), (.0, .1, .82), 2.95)
elif OBJ == "assurance":
    lumieres(1.1); P = T((.10, 0, .27)) @ R(10, 24, 0); NB, N, K = 8, 160, 22; m1 = matiere("toile1", hexa("#1f4f9c"), .55); m2 = matiere("toile2", hexa("#2f6fc4"), .55); pts = []; f1 = []; f2 = []
    for j in range(K + 1):
        u = j / K; a = u * math.radians(74)
        for i in range(N):
            th = 2 * math.pi * i / N; s = abs(math.sin(th * NB / 2)); r = 1.32 * math.sin(a) / math.sin(math.radians(74)) * (1 - .075 * s * u ** 2); z = 1.35 + .95 * math.cos(a) - .62 * 0 + .06 * s * u ** 3
            pts.append((r * math.cos(th), r * math.sin(th), z))
    for j in range(K):
        for i in range(N): (f1 if (i * NB // N) % 2 else f2).append((j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i))
    for f, m in ((f1, m1), (f2, m2)):
        o = maille(pts, f, m, True); o.matrix_world = P; o.modifiers.new("ep", "SOLIDIFY").thickness = .012
    for b in range(NB):
        th = 2 * math.pi * b / NB; q = [P @ Vector((1.32 * math.sin(a) / math.sin(math.radians(74)) * math.cos(th) * 1.003, 1.32 * math.sin(a) / math.sin(math.radians(74)) * math.sin(th) * 1.003, 1.352 + .95 * math.cos(a))) for a in [math.radians(74) * k / 45 for k in range(46)]]
        courbe3(q, .011, acier(.3)); tournee([(0, 0), (.028, 0), (.028, .08), (0, .08)], acier(.25), T(q[-1]) @ R(90, 0, 0), 16)
    courbe3([P @ Vector((0, 0, z)) for z in (.10, .8, 1.6, 2.32)], .032, acier(.2)); tournee([(0, 0), (.05, 0), (.03, .12), (.012, .2), (0, .2)], noir(.4), P @ T((0, 0, 2.28)) @ R(90, 0, 0), 24)
    courbe3([P @ Vector(q) for q in [(0, 0, .42), (0, 0, .12), (.03, 0, -.02), (.14, 0, -.11), (.27, 0, -.08), (.33, 0, .04)]], .062, matiere("bois", hexa("#8a5a33"), .3, 0, .6))
    sol(); cadre((-.9, -7.6, 1.9), (.42, 0, 1.34), 3.25)
elif OBJ == "essence":
    lumieres(); P = R(0, 0, -28); r = matiere("rouge", hexa("#c5221b"), .36, 0, .35); rf = matiere("rf", hexa("#a81a14"), .4, 0, .3); n = noir(.42); j = matiere("jaune", hexa("#e6b422"), .4)
    boite((1.62, .84, 1.52), r, .16, P @ T((0, 0, .77)), 8)
    for a in (43, -43): boite((1.72, .05, .13), rf, .02, P @ T((0, -.418, .76)) @ R(0, a, 0))
    boite((.52, .06, .40), rf, .03, P @ T((0, -.424, .76))); boite((.44, .07, .10), matiere("et", (.93, .93, .9), .45), .01, P @ T((0, -.436, .76)))
    courbe3([P @ Vector(q) for q in [(-.62, 0, 1.46), (-.60, 0, 1.72), (-.44, 0, 1.84), (.02, 0, 1.84), (.18, 0, 1.72), (.20, 0, 1.46)]], .085, r)
    G = P @ T((.56, 0, 1.50)); tournee([(.20, 0), (.20, .06), (.17, .08), (.17, .10)], r, G @ R(90, 0, 0), 48); tournee([(.0, .08)] + [(.205 + .008 * math.cos(k * math.pi), .08 + k * .012) for k in range(15)] + [(.18, .28), (0, .28)], n, G @ R(90, 0, 0), 48)
    courbe3([P @ Vector(q) for q in [(.56, 0, 1.74), (.60, 0, 1.92), (.78, 0, 2.06), (1.04, 0, 2.12)]], .062, j)
    sol(); cadre((-1.0, -7.4, 2.9), (.08, 0, 1.02), 3.0)
elif OBJ == "colis":
    lumieres(); ca = matiere("carton", hexa("#b98a55"), .82); cf = matiere("carton2", hexa("#a67843"), .85); ru = matiere("ruban", hexa("#d9b98a"), .25, 0, .5); bl = matiere("etiquette", (.93, .93, .91), .6); gr = matiere("gris", (.10, .10, .11), .6)
    def colis(d, P, eti=True):
        x, y, z = d; boite(d, ca, .025, P @ T((0, 0, z / 2))); boite((x * 1.003, .16, .008), ru, .003, P @ T((0, 0, z + .003)))
        for s in (-1, 1): boite((.008, .16, z * .30), ru, .003, P @ T((s * (x / 2 + .003), 0, z * .85)))
        boite((x * .99, .012, .006), cf, .002, P @ T((0, .0, z + .008)))
        if eti:
            boite((x * .36, .008, z * .42), bl, .003, P @ T((x * .22, -y / 2 - .004, z * .56)))
            for k in range(4): boite((x * (.28 if k % 2 else .22), .008, .028), gr if k == 0 else matiere("g%d" % k, (.45, .45, .47), .6), .002, P @ T((x * .21, -y / 2 - .008, z * .70 - k * .085)))
            for k in range(13): boite((.012 + .008 * (k * 7 % 3), .008, .11), gr, .001, P @ T((x * .10 + k * .036, -y / 2 - .008, z * .41)))
    colis((2.0, 1.3, 1.02), R(0, 0, -26)); colis((1.12, .82, .60), T((-.16, .10, 1.03)) @ R(0, 0, -6), False)
    sol(); cadre((-1.2, -7.2, 3.6), (.0, 0, .78), 3.05)
elif OBJ == "facture":
    lumieres(); P = T((0, 0, 1.10)) @ R(-15, 0, -20); bl = matiere("feuille", (.92, .92, .90), .7); gris = matiere("gris", hexa("#9aa0a8"), .6); fo = matiere("fonce", hexa("#2f3742"), .55); or_ = matiere("or", hexa("#e08a1e"), .5); vert = matiere("vert", hexa("#2f9e57"), .5)
    for k, (dx, a) in enumerate([(.10, 5), (.05, 2.4), (0, 0)]): boite((1.56, .014, 2.06), bl if k == 2 else matiere("f%d" % k, (.78, .78, .77), .75), .005, P @ T((dx, .05 - k * .025, 0)) @ R(0, a, 0))
    f = -.012
    boite((.52, .012, .17), or_, .02, P @ T((-.42, f, .80))); boite((.40, .012, .06), fo, .01, P @ T((.48, f, .84))); boite((.28, .012, .045), gris, .01, P @ T((.54, f, .73)))
    for k in range(5): z = .42 - k * .20; boite((.72 - (k * 5 % 3) * .12, .012, .052), gris, .01, P @ T((-.32 - (k * 5 % 3) * .06, f, z))); boite((.24, .012, .052), gris, .01, P @ T((.56, f, z)))
    boite((1.32, .012, .016), fo, .004, P @ T((0, f, -.57))); boite((.72, .012, .19), vert, .03, P @ T((.32, f, -.76))); boite((.42, .02, .055), matiere("b", (.95, .95, .95), .5), .01, P @ T((.40, f - .004, -.76)))
    sol(); cadre((-1.0, -7.2, 2.4), (.03, 0, 1.08), 2.75)
elif OBJ in ("cle", "inspection"):
    lumieres(); nom = {"cle": "combination_wrench", "inspection": "clipboard"}[OBJ]
    def pose_modele(nom, M, taille):
        obs = modele(nom); pts = [o.matrix_world @ Vector(c) for o in obs for c in o.bound_box]; lo = Vector(map(min, zip(*pts))); hi = Vector(map(max, zip(*pts))); k = taille / max(hi - lo); C = Matrix.Scale(k, 4) @ T(-(lo + hi) / 2)
        for o in obs: o.matrix_world = M @ C @ o.matrix_world
    if OBJ == "cle":
        pose_modele(nom, T((-.05, 0, .1)) @ R(0, 0, 40), 2.6); sol(); cadre((-.3, -5.6, 5.6), (0, 0, .05), 2.3)
    else:
        P = T((0, 0, 1.12)) @ R(-16, 0, -20); bois = matiere("bois", hexa("#8a5a33"), .5); ac = acier(.25); vert = matiere("vert", hexa("#2f9e57"), .5); gris = matiere("gris", hexa("#9aa0a8"), .6); orange = matiere("orange", hexa("#e0a21a"), .5)
        boite((1.62, .07, 2.16), bois, .06, P, 6); boite((1.40, .02, 1.80), matiere("feuille", (.93, .93, .91), .7), .008, P @ T((0, -.048, -.08)))
        boite((.74, .09, .20), ac, .04, P @ T((0, -.09, .96))); boite((.40, .11, .22), ac, .05, P @ T((0, -.10, 1.10)))
        for k in range(5):
            z = .56 - k * .30; c = orange if k == 3 else vert
            boite((.18, .014, .18), c, .012, P @ T((-.50, -.062, z))); boite((.72 - (k % 2) * .16, .012, .06), gris, .01, P @ T((.10 - (k % 2) * .08, -.062, z)))
            if c is vert:
                bl = matiere("b", (.95, .95, .95), .5); boite((.035, .012, .075), bl, .006, P @ T((-.535, -.072, z - .02)) @ R(0, -45, 0)); boite((.035, .012, .13), bl, .006, P @ T((-.485, -.072, z)) @ R(0, 40, 0))
        sol(); cadre((-1.0, -7.2, 2.4), (0, 0, 1.10), 2.7)
elif OBJ == "filtre":
    lumieres(); P = T((0, 0, .98)) @ R(-16, 0, -26); cadre_ = matiere("joint", hexa("#e07b1f"), .5); pap = matiere("plis", (.80, .70, .46), .8, reflet=.2); gr = acier(.45, (.35, .36, .38))
    L_, H_ = 2.05, 1.5
    for x in (-1, 1): boite((.17, .34, H_ + .17), cadre_, .06, P @ T((x * L_ / 2, 0, 0)), 6)
    for z in (-1, 1): boite((L_ + .17, .34, .17), cadre_, .06, P @ T((0, 0, z * H_ / 2)), 6)
    n = 34; q = []
    for k in range(2 * n + 1):
        x = -L_ / 2 + L_ * k / (2 * n); y = -.13 if k % 2 else .10; q += [(x, y, -H_ / 2), (x, y, H_ / 2)]
    maille(q, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(2 * n)], pap).matrix_world = P
    maille([(-L_ / 2, .14, -H_ / 2), (L_ / 2, .14, -H_ / 2), (L_ / 2, .14, H_ / 2), (-L_ / 2, .14, H_ / 2)], [(0, 1, 2, 3)], pap).matrix_world = P
    for z in (-.36, 0, .36): boite((L_, .03, .035), matiere("colle", (.92, .90, .84), .6), .012, P @ T((0, -.135, z)))
    sol(.0); cadre((-1.3, -7.3, 2.6), (0, 0, .92), 2.75)
elif OBJ == "bougie":
    lumieres(); P = T((0, .1, 1.08)) @ R(0, 38, 0) @ R(90, 0, 0); ch = acier(.18, (.70, .71, .73)); ch2 = acier(.32, (.50, .51, .53)); ce = matiere("ceramique", (.88, .88, .86), .16, 0, .7); k_ = matiere("marque", hexa("#c8201a"), .4)
    P = P @ Matrix.Scale(1.12, 4)
    tournee([(0, 1.22), (.075, 1.22), (.095, 1.19), (.095, 1.04), (.06, 1.02), (.06, .93)], ch, P, 48)
    c = [(.06, .94), (.12, .93), (.145, .90)]
    for i in range(5): y = .86 - i * .085; c += [(.165, y), (.17, y - .02), (.165, y - .04), (.14, y - .055), (.14, y - .07)]
    tournee(c + [(.17, .40), (.175, .36), (.175, .10), (.0, .10)], ce, P, 72); tournee([(.1765, .30), (.1765, .22)], k_, P, 72)
    tournee([(.17, .13), (.225, .12), (.235, .08), (.235, .02), (.2, .0)], ch, P, 72)
    q = [(.315 * math.cos(math.pi / 3 * i), y, .315 * math.sin(math.pi / 3 * i)) for y in (.02, -.26) for i in range(6)]
    o = maille(q, [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [tuple(range(6))[::-1], tuple(range(6, 12))], ch); b = o.modifiers.new("a", "BEVEL"); b.width, b.segments = .02, 3; o.matrix_world = P
    tournee([(.2, -.25), (.30, -.27), (.31, -.30), (.31, -.34), (.27, -.37), (.2, -.37)], ch2, P, 72)
    f_ = []
    for i in range(13): y = -.38 - i * .042; f_ += [(.21, y), (.21, y - .008), (.183, y - .021), (.183, y - .029)]
    tournee(f_ + [(.2, -.93), (.12, -.935), (0, -.93)], ch2, P, 72); tournee([(.085, -.92), (.075, -.99), (.035, -1.0), (.03, -1.04), (0, -1.04)], ce, P, 40)
    courbe3([P @ Vector(p) for p in [(.165, -.92, 0), (.17, -1.02, 0), (.13, -1.10, 0), (.02, -1.11, 0), (-.05, -1.11, 0)]], .034, ch)
    sol(.05); cadre((-.7, -7.4, 2.2), (0, 0, 1.02), 2.55)
elif OBJ == "courroie":
    lumieres(); P = T((0, 0, .98)) @ R(0, 0, -30); m = matiere("courroie", (.020, .020, .023), .5, reflet=.4); al = acier(.26, (.62, .63, .66)); al2 = acier(.4, (.22, .23, .25))
    w = .42; c1, r1, c2, r2 = (-.52, .05), .74, (.86, -.28), .42; dx, dz = c2[0] - c1[0], c2[1] - c1[1]; D = math.hypot(dx, dz); inc = math.atan2(dz, dx); phi = math.acos((r1 - r2) / D)
    voie = [(c1[0] + r1 * math.cos(inc + phi + (2 * math.pi - 2 * phi) * i / 70), c1[1] + r1 * math.sin(inc + phi + (2 * math.pi - 2 * phi) * i / 70), inc + phi + (2 * math.pi - 2 * phi) * i / 70) for i in range(71)]
    voie += [(c2[0] + r2 * math.cos(inc - phi + 2 * phi * i / 40), c2[1] + r2 * math.sin(inc - phi + 2 * phi * i / 40), inc - phi + 2 * phi * i / 40) for i in range(41)]
    sec = [(-w / 2, .055), (w / 2, .055), (w / 2, 0)] + [(w / 2 - w * (i + .5) / 14, 0 if i % 2 else -.035) for i in range(14)] + [(-w / 2, 0)]
    pts, f, M, n = [], [], len(sec), len(voie)
    for x, z, a in voie: pts += [(x + math.cos(a) * e, y, z + math.sin(a) * e) for y, e in sec]
    for i in range(n):
        for k in range(M): f.append((i * M + k, ((i + 1) % n) * M + k, ((i + 1) % n) * M + (k + 1) % M, i * M + (k + 1) % M))
    o = maille(pts, f, m, True); e = o.modifiers.new("a", "EDGE_SPLIT"); e.split_angle = math.radians(30); o.matrix_world = P
    for (x, z), r in ((c1, r1), (c2, r2)):
        q = P @ T((x, 0, z)); tournee([(0, -.10), (r * .30, -.10), (r * .34, -.14), (r * .42, -.06), (r * .80, -.06), (r * .86, -.24), (r * .97, -.25), (r * .98, .24), (0, .24)], al, q, 96); tournee([(0, -.17), (.10, -.17), (.11, -.155), (.11, -.09)], al2, q, 24)
        for k in range(5): a = 2 * math.pi * k / 5; tournee([(0, -.064), (r * .10, -.064)], al2, q @ T((r * .61 * math.cos(a), 0, r * .61 * math.sin(a))), 24)
    sol(.13); cadre((-.9, -7.3, 2.3), (.06, 0, .90), 2.75)
elif OBJ == "liquide":
    lumieres(); P = R(0, 0, -24); bl = matiere("bidon", hexa("#1766c9"), .22, 0, .5, reflet=.6); bc = matiere("bouchon", (.88, .88, .87), .4); et = matiere("etiquette", (.90, .91, .92), .45); fo = matiere("bandes", hexa("#0f3f86"), .45); gl = matiere("glace", hexa("#5fb4f2"), .45)
    boite((1.22, .80, 1.42), bl, .17, P @ T((0, 0, .71)), 10); boite((.86, .58, .36), bl, .14, P @ T((-.08, 0, 1.46)), 8)
    cylindre(P @ Vector((-.22, 0, 1.55)), P @ Vector((-.22, 0, 1.78)), .15, bl, 48); cylindre(P @ Vector((-.22, 0, 1.70)), P @ Vector((-.22, 0, 1.92)), .185, bc, 64)
    courbe3([P @ Vector(p) for p in [(.12, 0, 1.56), (.18, 0, 1.76), (.34, 0, 1.82), (.50, 0, 1.72), (.56, 0, 1.5), (.56, 0, 1.25)]], .085, bl)
    boite((.90, .02, .84), et, .02, P @ T((0, -.405, .68))); boite((.90, .024, .15), fo, .01, P @ T((0, -.408, 1.0)))
    for k in range(3): boite((.44, .026, .05), gl, .012, P @ T((0, -.410, .64)) @ R(0, 60 * k, 0))
    boite((.5, .026, .05), fo, .01, P @ T((0, -.410, .33)))
    sol(); cadre((-1.3, -7.2, 2.5), (0, 0, .92), 2.55)


# ---------- Rendu : ombre au sol fondue vers les bords, puis webp de 192 px ----------
image = os.path.join(tempfile.mkdtemp(), "piece.png")
sc.render.filepath = image
bpy.ops.render.render(write_still=True)
a = np.asarray(Image.open(image).convert("RGBA")).astype(float) / 255
h, w = a.shape[:2]
ombre = (a[..., :3].max(-1) < .06) & (a[..., 3] < .9)
y, x = np.mgrid[0:h, 0:w]
fondu = np.clip(np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / (w * .22), 0, 1) ** 1.5 * .62
alpha = a[..., 3].copy()
alpha[ombre] = np.clip(alpha[ombre] * fondu[ombre] - .02, 0, 1)
a[..., 3] = alpha
Image.fromarray((a * 255).round().astype("uint8"), "RGBA").resize((192, 192), Image.LANCZOS).save(SORTIE, quality=86, method=6)
