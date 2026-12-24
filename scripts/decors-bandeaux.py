# Génère les images réalistes des bandeaux (public/bandeaux/*.webp) : Bons,
# Factures, Soumissions et Comptes à payer (app/components/BandeauPhoto.js).
# Scènes 3D rendues par Blender (Cycles) ; décor d'atelier, bois et objets de
# Poly Haven (CC0, voir public/bandeaux/SOURCES.md), téléchargés au besoin.
#
#   pip install bpy pillow            (Python de la même version que bpy)
#   python3 scripts/decors-bandeaux.py tout public/bandeaux
#       toutes les images — environ une minute chacune ; celles
#       déjà dans le dossier ne sont pas refaites
#   python3 scripts/decors-bandeaux.py factures large 3 essai.webp --echelle 50
#       une seule image, plus petite, pour essayer
#
# Chaque rendu affiche les coins des papiers et des écrans, en pixels de
# l'image : à recopier dans lib/decorsBandeaux.js si une scène bouge.
import concurrent.futures, json, math, os, random, subprocess, sys, tempfile, urllib.request

ARGS = sys.argv[1:]
OBJETS = os.environ.get("DECORS_OBJETS") or os.path.join(tempfile.gettempdir(), "decors-bandeaux")
SCENES = {"bons": (4, 2), "factures": (3, 2), "soumissions": (3, 2), "payer": (4, 2)}  # papiers : large, étroit
L, H, L_ETROIT = 1380, 220, 1100  # taille affichée ; l'image fait le double


def option(nom, defaut):
    return type(defaut)(ARGS[ARGS.index(nom) + 1]) if nom in ARGS else defaut


# ---------- Objets de Poly Haven ----------
def lire(url):
    demande = urllib.request.Request(url, headers={"User-Agent": "decors-bandeaux/1.0"})
    return urllib.request.urlopen(demande, timeout=120).read()


def telecharger():
    def fichiers(nom):
        return json.loads(lire(f"https://api.polyhaven.com/files/{nom}"))

    voulus = [(fichiers("autoshop_01")["hdri"]["8k"]["hdr"]["url"], "autoshop_01.hdr")]
    for nom in ("black_walnut_veneer_01", "clipboard", "stationery_supplies", "combination_wrench"):
        blend = fichiers(nom)["blend"]["2k"]["blend"]
        voulus.append((blend["url"], f"{nom}/{nom}.blend"))
        voulus += [(v["url"], f"{nom}/{k}") for k, v in blend["include"].items() if ".." not in k]

    def un(voulu):
        url, chemin = voulu[0], os.path.join(OBJETS, voulu[1])
        if not os.path.exists(chemin):
            os.makedirs(os.path.dirname(chemin), exist_ok=True)
            with open(chemin + ".partiel", "wb") as f:
                f.write(lire(url))
            os.rename(chemin + ".partiel", chemin)

    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        list(ex.map(un, voulus))


if not ARGS:
    sys.exit("Usage : voir le début de scripts/decors-bandeaux.py")
if ARGS[0] == "tout":
    telecharger()
    for scene, maxima in SCENES.items():
        for variante, maximum in zip(("large", "etroit"), maxima):
            for n in range(maximum + 1):
                sortie = os.path.join(ARGS[1], f"{scene}-{variante}-{n}.webp")
                if not os.path.exists(sortie):
                    subprocess.run([sys.executable, __file__, scene, variante, str(n), sortie, *ARGS[2:]], check=True)
    sys.exit()

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

SCENE, VARIANTE, N, SORTIE = ARGS[0], ARGS[1], int(ARGS[2]), ARGS[3]
ETROIT = VARIANTE == "etroit"
X0 = L - L_ETROIT if ETROIT else 0  # l'image étroite est la droite de l'image large
if not os.path.exists(os.path.join(OBJETS, "autoshop_01.hdr")):
    telecharger()

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = option("--qualite", 24)
sc.cycles.use_denoising = True
sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.use_adaptive_sampling = True
sc.render.resolution_x, sc.render.resolution_y = L * 2, H * 2
sc.render.resolution_percentage = option("--echelle", 100)
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.render.image_settings.file_format = "PNG"


# ---------- Matières, lumières, caméra ----------
def matiere(nom, couleur=(.8, .8, .8), rugosite=.5, metal=0, vernis=0, lueur=None, force=0, reflet=.5):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    e = m.node_tree.nodes["Principled BSDF"].inputs
    e["Base Color"].default_value = (*couleur, 1)
    e["Roughness"].default_value = rugosite
    e["Metallic"].default_value = metal
    e["Coat Weight"].default_value = vernis
    e["Specular IOR Level"].default_value = reflet
    if lueur:
        e["Emission Color"].default_value = (*lueur, 1)
        e["Emission Strength"].default_value = force
    return m


def hexa(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)


def atelier(rotation, force):
    """L'atelier (panorama) : le fond des Bons, la lumière et les reflets des autres."""
    monde = bpy.data.worlds.new("atelier")
    sc.world = monde
    monde.use_nodes = True
    arbre = monde.node_tree
    fond = arbre.nodes["Background"]
    fond.inputs[1].default_value = force
    image = arbre.nodes.new("ShaderNodeTexEnvironment")
    image.image = bpy.data.images.load(os.path.join(OBJETS, "autoshop_01.hdr"))
    sens = arbre.nodes.new("ShaderNodeMapping")
    sens.inputs["Rotation"].default_value = (0, 0, math.radians(rotation))
    arbre.links.new(arbre.nodes.new("ShaderNodeTexCoord").outputs["Generated"], sens.inputs[0])
    arbre.links.new(sens.outputs[0], image.inputs[0])
    arbre.links.new(image.outputs[0], fond.inputs[0])


def viser(position, cible):
    return (Vector(cible) - Vector(position)).to_track_quat("-Z", "Y").to_euler()


def camera(position, cible, angle, nettete, ouverture):
    c = bpy.data.cameras.new("camera")
    o = bpy.data.objects.new("camera", c)
    col.objects.link(o)
    o.location, o.rotation_euler = position, viser(position, cible)
    c.angle = angle
    c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, nettete, ouverture
    sc.camera = o


def lampe(position, cible, taille, puissance, couleur):
    l = bpy.data.lights.new("lampe", "AREA")
    l.size, l.energy, l.color = taille, puissance, couleur
    o = bpy.data.objects.new("lampe", l)
    col.objects.link(o)
    o.location, o.rotation_euler, o.visible_camera = position, viser(position, cible), False


# ---------- Formes ----------
T = Matrix.Translation


def R(x=0, y=0, z=0):
    return Euler((math.radians(x), math.radians(y), math.radians(z))).to_matrix().to_4x4()


_modeles = {}


def modele(fichier, objet=None):
    if (fichier, objet) not in _modeles:
        with bpy.data.libraries.load(os.path.join(OBJETS, fichier, f"{fichier}.blend")) as (source, voulu):
            voulu.objects = [o for o in source.objects if objet in (None, o)]
        _modeles[fichier, objet] = [o for o in voulu.objects if o and o.type == "MESH"]
    copies = []
    for o in _modeles[fichier, objet]:
        copie = o.copy()
        copie.parent = None
        col.objects.link(copie)
        copies.append(copie)
    return copies


def maille(points, faces, m, lisse=False):
    me = bpy.data.meshes.new("forme")
    me.from_pydata(points, [], faces)
    me.update()
    me.materials.append(m)
    if lisse:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new("forme", me)
    col.objects.link(o)
    return o


def boite(dimensions, m, rayon, pose, segments=4):
    x, y, z = [d / 2 for d in dimensions]
    points = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    o = maille(points, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, True)
    b = o.modifiers.new("arrondi", "BEVEL")
    b.width, b.segments, b.limit_method = rayon, segments, "NONE"
    o.modifiers.new("normales", "WEIGHTED_NORMAL")
    o.matrix_world = pose


def cylindre(p1, p2, rayon, m, n=32):
    p1, p2 = Vector(p1), Vector(p2)
    q = (p2 - p1).to_track_quat("Z", "Y")
    points = []
    for i in range(n):
        a = 2 * math.pi * i / n
        e = q @ Vector((rayon * math.cos(a), rayon * math.sin(a), 0))
        points += [tuple(p1 + e), tuple(p2 + e)]
    faces = [(2 * i, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1, 2 * i + 1) for i in range(n)]
    o = maille(points, faces + [tuple(range(0, 2 * n, 2))[::-1], tuple(range(1, 2 * n, 2))], m)
    o.data.polygons.foreach_set("use_smooth", [True] * n + [False] * 2)


_papier = None


def papier():
    global _papier
    if not _papier:
        _papier = matiere("papier", (.86, .86, .85), .62, reflet=.3)
        arbre = _papier.node_tree
        grain = arbre.nodes.new("ShaderNodeTexNoise")
        grain.inputs["Scale"].default_value = 900
        relief = arbre.nodes.new("ShaderNodeBump")
        relief.inputs["Strength"].default_value = .05
        arbre.links.new(grain.outputs[0], relief.inputs["Height"])
        arbre.links.new(relief.outputs[0], arbre.nodes["Principled BSDF"].inputs["Normal"])
    return _papier


def feuille(l, h, pose, courbe, graine):
    """Feuille souple, le bas un peu relevé ; renvoie ses quatre coins."""
    r = random.Random(graine)
    k1, k2 = r.uniform(.4, 1), r.uniform(.4, 1)
    nx, ny = 14, 18
    points = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, w = i / nx - .5, j / ny - .5
            bas = max(0, -w) * 2
            z = courbe * ((k1 * max(0, -u * 2) ** 2 + k2 * max(0, u * 2) ** 2) * bas ** 1.5 + .25 * bas ** 2)
            points.append((u * l, w * h, z))
    faces = [(q, q + 1, q + nx + 2, q + nx + 1) for j in range(ny) for q in range(j * (nx + 1), j * (nx + 1) + nx)]
    o = maille(points, faces, papier(), True)
    o.matrix_world = pose
    s = o.modifiers.new("epaisseur", "SOLIDIFY")
    s.thickness, s.offset = .0004, -1
    return [pose @ Vector(points[k]) for k in (ny * (nx + 1), ny * (nx + 1) + nx, nx, 0)]


# Ce que l'appli couvre de texte : coins haut-gauche, haut-droite,
# bas-droite, bas-gauche
PAPIERS, ECRANS = [], {}


def rectangle(pose, l, h, z):
    return [pose @ Vector(p) for p in ((-l / 2, h / 2, z), (l / 2, h / 2, z), (l / 2, -h / 2, z), (-l / 2, -h / 2, z))]


# ---------- Bons : planchettes accrochées devant l'atelier ----------
def bons():
    atelier(203 if ETROIT else 191.2, 1.15)
    d, angle = 2.75, math.radians(62)
    bas = math.tan(math.radians(3.6)) * d
    camera((0, -d, 0), (0, 0, -bas), angle, d, 3.2)
    px = 2 * d * math.tan(angle / 2) / L  # mètres par pixel de l'image
    X = lambda x: (x - L / 2) * px
    Z = lambda y: (H / 2 - y) * px - bas
    acier = matiere("acier", (.62, .64, .67), .24, 1)
    echelle, pas, x1 = (172, 172, 1116) if ETROIT else (135, 131, 878)
    zr = Z(13)
    cylindre((X(1010 if ETROIT else 790), .03, zr), (X(1500), .03, zr), .0085, acier)
    for i in range(N):
        r = random.Random(7 + i * 3)
        cx, zt, incline = X(x1 + i * pas), Z(20), r.uniform(-1.1, 1.1)
        pose = T((cx, 0, zt)) @ R(0, incline, 0) @ R(90 + r.uniform(-1, 1), 0, 0) @ Matrix.Scale(echelle * px / .262, 4) @ T((0, -.172, 0))
        for o in modele("clipboard"):
            o.matrix_world = pose
        cylindre((cx, .03, zr + .004), (cx, -.012, zt - .004), .0028, acier)  # crochet
        cylindre((cx, -.012, zt - .001), (cx, -.012, zt - .016), .0028, acier)
        PAPIERS.append(feuille(.2, .262, pose @ T((0, -.0215, .0052)), .006, i))
    lampe((-1.6, -2.2, 1.9), (.5, 0, 0), 1.1, 26, (1, .97, .93))
    lampe((2.4, -1.0, 1.2), (.6, 0, -.1), .7, 8, (.86, .92, 1))


# ---------- Bureau de noyer, soleil du matin à travers une fenêtre ----------
METRES_PAR_PIXEL = .00128
ELEVATION = math.radians(66)
LETTRE = (.2159, .2794)


def bureau(rotation=0):
    atelier(rotation, .55)
    d = 2.6
    camera((0, -d * math.cos(ELEVATION), d * math.sin(ELEVATION)), (0, 0, 0), 2 * math.atan(L / 2 * METRES_PAR_PIXEL / d), d, 2.2)
    nom = "black_walnut_veneer_01"
    with bpy.data.libraries.load(os.path.join(OBJETS, nom, f"{nom}.blend")) as (source, voulu):
        voulu.materials = source.materials
    bois = next(m for m in voulu.materials if m and m.name.startswith(nom[:8]))
    arbre = bois.node_tree
    base = next(n for n in arbre.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
    teinte = arbre.nodes.new("ShaderNodeHueSaturation")  # noyer plus foncé
    teinte.inputs["Hue"].default_value, teinte.inputs["Saturation"].default_value, teinte.inputs["Value"].default_value = .49, 1.25, .3
    arbre.links.new(base.links[0].from_socket, teinte.inputs["Color"])
    arbre.links.new(teinte.outputs[0], base)
    coins = [(-2, -1, 0), (2, -1, 0), (2, 1, 0), (-2, 1, 0)]
    table = maille(coins, [(0, 1, 2, 3)], bois)
    uv = table.data.uv_layers.new(name="UVMap")
    for i, (x, y, _) in enumerate(coins):
        uv.data[i].uv = (x * .9 + .13, y * .9 + .4)
    soleil = bpy.data.lights.new("soleil", "SUN")
    soleil.energy, soleil.angle, soleil.color = 5.6, math.radians(2.6), (1, .9, .76)
    o = bpy.data.objects.new("soleil", soleil)
    col.objects.link(o)
    rayon = Vector((.62, -.38, -.62)).normalized()
    o.rotation_euler = rayon.to_track_quat("-Z", "Y").to_euler()
    cadre = matiere("cadre", (.02, .02, .02))

    def cache(x1, x2, y1, y2):  # ce que le mur et la fenêtre cachent du soleil
        dx, dy = rayon.x / rayon.z, rayon.y / rayon.z
        c = maille([(x + dx, y + dy, 1) for x, y in ((x1, y1), (x2, y1), (x2, y2), (x1, y2))], [(0, 1, 2, 3)], cadre)
        c.visible_camera = c.visible_diffuse = c.visible_glossy = False

    cache(-3, -.12, -1.5, 1.5)
    cache(1.02, 3, -1.5, 1.5)
    for x in (.1, .36, .62):
        cache(x, x + .035, -1.5, 1.5)
    cache(-.2, 1.2, .02, .05)
    lampe((-.8, .9, 1.3), (.3, 0, 0), 1.2, 9, (.93, .96, 1))


def poser(x, y, rz=0, z=0):
    """Sur la table, sous le pixel (x, y) de l'image large."""
    return T(((x - L / 2) * METRES_PAR_PIXEL, (H / 2 - y) * METRES_PAR_PIXEL / math.sin(ELEVATION), z)) @ R(0, 0, rz)


def ecran_noir(nom):
    return matiere(nom, (.004, .005, .008), .45, lueur=hexa("#0a1428"), force=.35, reflet=.12)


def stylo(x, y, rz, z=.007):
    for o in modele("stationery_supplies", "stationery_supplies_pen_fancy"):
        o.matrix_world = poser(x, y, rz, z)


def terminal(x, y, rz):
    pose = poser(x, y, rz, .0125)
    boite((.088, .182, .024), matiere("corps", (.018, .02, .024), .33, vernis=.35), .0105, pose, 6)
    boite((.077, .135, .0016), ecran_noir("verre"), .0007, pose @ T((0, .0155, .0123)))
    ECRANS["ecran"] = rectangle(pose @ T((0, .0155, 0)), .077, .135, .0132)
    for i, c in enumerate(("#b3322c", "#c9992b", "#2f8f57")):
        boite((.02, .009, .003), matiere(f"touche{i}", hexa(c), .4), .0014, pose @ T((-.0235 + i * .0235, -.0715, .0122)))


def carte(x, y, rz):
    pose = poser(x, y, rz, .0008)
    boite((.0856, .054, .0009), matiere("carte", hexa("#1d4f91"), .3, vernis=.6), .0004, pose)
    boite((.0115, .009, .0004), matiere("puce", (.83, .66, .32), .3, 1), .0001, pose @ T((-.026, .004, .0006)))
    for k in range(4):
        boite((.0125, .0016, .0002), matiere("relief", (.8, .84, .9), .4), .00005, pose @ T((-.0285 + k * .0175, -.009, .0006)))


def factures():
    bureau()
    places = [(998, 112, -2), (1174, 114, 1.6)] if ETROIT else [(668, 112, -2.2), (843, 116, 1.4), (1018, 110, -1.2)]
    for i, (x, y, rz) in enumerate(places[:N]):
        z = .0012 + i * .0016
        feuille(*LETTRE, poser(x + 3, y + 2, rz + 1.4, z - .0007), 0, i * 9)
        PAPIERS.append(feuille(*LETTRE, poser(x, y, rz, z), .007, i + 3))
    if ETROIT:
        terminal(1318, 106, -5)
        stylo(886, 150, 74)
    else:
        terminal(1212, 104, -7)
        carte(1318, 168, 17)
        stylo(556, 150, 74)


def telephone(x, y, rz):
    pose = poser(x, y, rz, .0045)
    boite((.0765, .158, .0085), matiere("aluminium", (.05, .055, .062), .28, .9), .0042, pose, 6)
    boite((.0725, .154, .0012), ecran_noir("vitre"), .0005, pose @ T((0, 0, .004)))
    ECRANS["ecran"] = rectangle(pose, .0725, .154, .0047)


def soumissions():
    bureau(60)
    places = [(1002, 120, -1.5), (1197, 113, 2)] if ETROIT else [(668, 120, -1.5), (858, 114, 2.2), (1036, 112, -1.8)]
    if N:
        x, y, rz = places[0]
        pose = poser(x, y + 4, rz, .004) @ Matrix.Scale(1.06, 4)
        for o in modele("clipboard"):
            o.matrix_world = pose @ Matrix.Diagonal((1.06, .94, 1, 1))
        PAPIERS.append(feuille(LETTRE[0], LETTRE[1] * .97, pose @ T((0, -.03, .0052)), .004, 2))
    for i, (x, y, rz) in enumerate(places[1:max(N, 1)]):
        feuille(*LETTRE, poser(x + 3, y + 3, rz + 1.5, .0006), 0, i + 20)
        PAPIERS.append(feuille(*LETTRE, poser(x, y, rz, .0013 + i * .0012), .007, i + 3))
    stylo(1062 if ETROIT else 728, 176, 28, .0165 if N else .007)
    telephone(1326 if ETROIT else 1212, 108, 4)
    for o in modele("combination_wrench"):
        o.matrix_world = poser(872 if ETROIT else 1312, 118 if ETROIT else 112, -14, .011) @ Matrix.Scale(.62, 4)


def enveloppe(x, y, rz, i, echelle=1):
    pose = poser(x, y, rz, .0014 + i * .0022) @ Matrix.Scale(echelle, 4)
    boite((.241, .108, .0022), matiere("enveloppe", (.80, .79, .765) if i % 2 else (.86, .86, .85), .66, reflet=.25), .0009, pose, 3)
    timbre = hexa(("#2f6f8f", "#8a5a2f", "#3d7a55", "#7a3f5a")[i])
    for l, h, c, z in ((.021, .025, timbre, .0012), (.0165, .0205, (.75, .76, .74), .00135), (.0145, .0185, timbre, .0015)):
        boite((l, h, .0003), matiere("timbre", c, .6), .0001, pose @ T((.1035, .0345, z)))
    PAPIERS.append(rectangle(pose, .241, .108, .0013))


def calendrier(x, y, rz, echelle=1):
    pose = poser(x, y, rz, .009 * echelle) @ Matrix.Scale(echelle, 4)
    boite((.118, .132, .017), matiere("bloc", (.86, .86, .85), .6), .0012, pose)
    boite((.119, .036, .0182), matiere("mois", hexa("#b52f2a"), .38, vernis=.3), .0014, pose @ T((0, .0485, .0002)))
    for k in (-.033, .033):
        boite((.007, .02, .004), matiere("anneau", (.7, .72, .75), .2, 1), .0018, pose @ T((k, .066, .0095)))
    ECRANS["calendrier"] = rectangle(pose, .118, .132, .0093)


def calculatrice(x, y, rz):
    pose = poser(x, y, rz, .007)
    boite((.102, .158, .013), matiere("calculatrice", (.03, .033, .038), .42), .0055, pose, 5)
    boite((.084, .027, .0012), matiere("cristaux", (.42, .47, .41), .18, vernis=.6), .0004, pose @ T((0, .054, .0066)))
    ECRANS["lcd"] = rectangle(pose @ T((0, .054, 0)), .084, .027, .0074)
    grise, orange, encre = matiere("grise", (.62, .64, .67), .45), matiere("orange", hexa("#d9772f"), .45), matiere("encre", (.02, .02, .02), .6)
    for ligne, touches in enumerate(("789/", "456x", "123-", "0.=+")):
        for colonne, signe in enumerate(touches):
            q = pose @ T((-.0315 + colonne * .021, .0225 - ligne * .0215, .0078))
            boite((.0165, .0155, .0045), orange if colonne == 3 else grise, .0018, q)
            t = bpy.data.curves.new("signe", "FONT")
            t.body, t.size, t.align_x, t.align_y = signe, .0105, "CENTER", "CENTER"
            t.materials.append(encre)
            o = bpy.data.objects.new("signe", t)
            col.objects.link(o)
            o.matrix_world = q @ T((0, 0, .0024))


def payer():
    bureau(120)
    places = [(1030, 60, -1.4), (1040, 163, 1.3)] if ETROIT else [(660, 62, -1.6), (862, 58, 1.8), (676, 158, 1.4), (880, 160, -2.2)]
    for i, (x, y, rz) in enumerate(places[:N]):
        enveloppe(x, y, rz, i, 1.22 if ETROIT else 1)
    if ETROIT:
        calendrier(1268, 110, -4, 1.36)
        stylo(884, 120, 80)
    else:
        calendrier(1078, 106, -4)
        calculatrice(1222, 112, 6)
        stylo(1316, 110, 82)


{"bons": bons, "factures": factures, "soumissions": soumissions, "payer": payer}[SCENE]()
if ETROIT:
    sc.render.use_border = sc.render.use_crop_to_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = X0 / L, 1, 0, 1
bpy.context.view_layer.update()


def pixels(coins):
    v = [world_to_camera_view(sc, sc.camera, p) for p in coins]
    return [[round(p.x * L - X0, 1), round((1 - p.y) * H, 1)] for p in v]


print(json.dumps({"image": f"{SCENE}-{VARIANTE}-{N}", "papiers": [pixels(c) for c in PAPIERS], **{k: pixels(c) for k, c in ECRANS.items()}}), flush=True)
if "--coins" not in ARGS:  # --coins : les coins seulement, sans rendre l'image
    from PIL import Image, ImageEnhance

    with tempfile.TemporaryDirectory() as dossier:
        sc.render.filepath = os.path.join(dossier, "rendu.png")
        bpy.ops.render.render(write_still=True)
        image = Image.open(sc.render.filepath).convert("RGB")
        if SCENE == "bons":  # l'atelier, un peu plus clair et plus vif
            for reglage, force in ((ImageEnhance.Brightness, 1.1), (ImageEnhance.Contrast, 1.08), (ImageEnhance.Color, 1.15)):
                image = reglage(image).enhance(force)
        image.save(SORTIE, quality=82, method=6)
