# Génère les images réalistes des bandeaux (public/bandeaux/*.webp) : Bons,
# Factures, Soumissions, Comptes à payer, Inventaire, Fournisseurs, Clients,
# Calendrier et Employés (app/components/BandeauPhoto.js) ; Vue d'ensemble
# (app/gerant/BandeauEnsemble.js) ; Horodateur
# (app/mecanicien/BandeauHorodateur.js) ; Feuilles de temps
# (app/gerant/feuilles-temps/BandeauFeuilles.js) ; Paie
# (app/gerant/paie/BandeauPaie.js) ; Comptabilité
# (app/gerant/comptabilite/BandeauCompta.js) ; Productivité
# (app/gerant/rapports/BandeauProductivite.js) ; Entreposage de pneus ;
# Notifications.
# Scènes 3D rendues par Blender (Cycles) ; décor d'atelier, bois et objets de
# Poly Haven (CC0, voir public/bandeaux/SOURCES.md), téléchargés au besoin.
# Les Bons ont deux décors : l'auto au capot ouvert (bons) et, pour la
# déclinaison VR, un motorisé modelé ici (bons-vr) ; mêmes planchettes.
# L'Inventaire aussi : une tablette de pièces d'auto (inventaire) ou de VR
# (inventaire-vr), prises des vignettes (vignettes-pieces.py) ; mêmes boîtes.
# Les Fournisseurs trois : à côté des mêmes camions, des boîtes et des pneus
# (fournisseurs), du propane (fournisseurs-vr) ou seulement des boîtes
# (fournisseurs-boites, déclinaisons sans Inventaire).
# Le Calendrier deux : les places réservées d'un stationnement, devant une auto
# (celle du décor de Poly Haven) ou le motorisé modelé ici (calendrier-vr).
# La Vue d'ensemble deux : le tableau de bord d'une auto, l'atelier par le
# pare-brise (ensemble), ou celui d'un motorisé, au bord d'un lac (ensemble-vr).
# Les Feuilles de temps deux : à côté de l'étampe, un tampon encreur (feuilles)
# ou le motorisé en miniature (feuilles-vr). La Paie aussi : à côté du coffre,
# les registres (paie), ou les registres et la photo d'un motorisé (paie-vr).
# La Comptabilité trois : à droite du présentoir, des bougies d'allumage
# (compta), le motorisé en miniature (compta-vr) ou rien (compta-livres,
# déclinaisons sans Inventaire) ; et les piles de pièces à part (compta-pieces : deux
# planches, or et argent, de 1 à 20 pièces), que l'appli pose sur le présentoir.
# La Productivité trois : à droite du coffret, des clés pendues (productivite)
# ou deux motorisés en miniature (productivite-vr) ; et le chronomètre à part
# (productivite-chrono, cadran vide), que l'appli pend aux crochets. Pour voir
# la scène avec ses chronomètres : --montre 1. Rendues avec --qualite 72 (200
# pour le chronomètre).
# Les Notifications une : les avis épinglés au babillard, à côté de la cloche du
# comptoir. Rendues avec --qualite 72.
# Les Rappels d'entretien, les Textos, les Jobs en déplacement (aussi Mes tâches)
# et les Véhicules à vendre, une chacun : des cartes de rappel à côté du
# calendrier (rappels), des téléphones (textos), des panneaux de route au bord
# du chemin (deplacements), des pancartes devant un motorisé (vente). Rendues
# avec --qualite 40.
# Les Abonnements, trois : les chemises des clients (dossiers), l'entente à signer
# (ententes) et une tablette par installation (parc). Rendues avec --qualite 40.
# Les Documents une, des lettres (lettres) ; les pages de la Comptabilité et de
# la Paie deux, des rapports (rapports) et des relevés à côté de pièces
# (releves) ; les Paramètres, des écrans de réglage (reglages) ; le Barème, des
# fiches au panneau d'outils (bareme). Rendues avec --qualite 40.
# L'Entreposage de pneus deux : des piles étiquetées devant les rayonnages
# (pneus) ou un motorisé (pneus-vr) ; et une pile à part (pneus-pile), que
# l'appli pose à chaque place du plan. Rendues avec --qualite 32.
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
SCENES = {"lettres": (3, 2), "rapports": (3, 2), "releves": (3, 2), "reglages": (3, 2), "bareme": (3, 2), "dossiers": (3, 2), "ententes": (3, 2), "parc": (3, 2), "rappels": (3, 2), "textos": (4, 2), "deplacements": (3, 2), "vente": (3, 2), "notifications": (4, 2), "pneus": (4, 2), "pneus-vr": (4, 2), "pneus-pile": (0, None), "compta": (0, None), "compta-vr": (0, None), "compta-livres": (0, None), "compta-pieces": (0, None), "paie": (4, 2), "paie-vr": (4, 2), "feuilles": (4, 2), "feuilles-vr": (4, 2), "bons": (4, 2), "bons-vr": (4, 2), "factures": (3, 2), "soumissions": (3, 2), "payer": (4, 2), "inventaire": (3, 2), "inventaire-vr": (3, 2), "fournisseurs": (3, 2), "fournisseurs-vr": (3, None), "fournisseurs-boites": (3, None), "clients": (3, 2), "clients-vr": (3, 2), "calendrier": (4, 2), "calendrier-vr": (4, 2), "employes": (4, 2), "ensemble": (0, 0), "ensemble-vr": (0, 0), "horodateur": (4, 2), "horodateur-vr": (4, 2), "productivite": (0, None), "productivite-vr": (0, None), "productivite-chrono": (0, None)}  # papiers : large, étroit
L, H, L_ETROIT = 1380, 220, 1100  # taille affichée ; l'image fait le double


def option(nom, defaut):
    return type(defaut)(ARGS[ARGS.index(nom) + 1]) if nom in ARGS else defaut


# ---------- Objets de Poly Haven ----------
def option_texte(nom, defaut):
    return ARGS[ARGS.index(nom) + 1] if nom in ARGS else defaut


def lire(url):
    demande = urllib.request.Request(url, headers={"User-Agent": "decors-bandeaux/1.0"})
    return urllib.request.urlopen(demande, timeout=120).read()


def telecharger():
    def fichiers(nom):
        return json.loads(lire(f"https://api.polyhaven.com/files/{nom}"))

    voulus = [(fichiers(nom)["hdri"][taille]["hdr"]["url"], f"{nom}.hdr") for nom, taille in (("autoshop_01", "8k"), ("rooftop_day", "8k"), ("overcast_industrial_courtyard", "4k"), ("autumn_road", "8k"), ("driving_school", "8k"))]
    asphalte = fichiers("asphalt_02")
    voulus += [(asphalte[k]["2k"]["jpg"]["url"], f"asphalt_02/{k}.jpg") for k in ("Diffuse", "Rough", "nor_gl")]
    for nom in ("black_walnut_veneer_01", "clipboard", "stationery_supplies", "combination_wrench", "cardboard_box_01", "plastic_thermos", "garden_gloves_01", "digital_wrist_watch"):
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
            for n in range(0 if maximum is None else maximum + 1):  # None : la même image que la scène principale
                planches = scene == "compta-pieces"  # deux fichiers : -or et -argent
                sortie = os.path.join(ARGS[1], f"{scene}.webp" if planches or scene in ("productivite-chrono", "pneus-pile") else f"{scene}-{variante}-{n}.webp")
                if not os.path.exists(sortie.replace(".webp", "-argent.webp") if planches else sortie):
                    subprocess.run([sys.executable, __file__, scene, variante, str(n), sortie, *ARGS[2:]], check=True)
    sys.exit()

import bpy
import bmesh
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

SCENE, VARIANTE, N, SORTIE = ARGS[0], ARGS[1], int(ARGS[2]), ARGS[3]
# Fond des Bons VR : le même pour toutes les images, rendu une seule fois (si le
# motorisé change, effacer ce fichier pour le refaire)
FOND_VR = os.path.join(OBJETS, f"fond-vr-{option('--echelle', 100)}.png")
if SCENE == "bons-vr" and "--coins" not in ARGS and not os.path.exists(FOND_VR):
    subprocess.run([sys.executable, __file__, "fond-vr", "large", "0", FOND_VR, "--echelle", str(option("--echelle", 100))], check=True)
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


def atelier(rotation, force, decor="autoshop_01"):
    """L'atelier (panorama) : le fond des Bons, la lumière et les reflets des autres."""
    monde = bpy.data.worlds.new("atelier")
    sc.world = monde
    monde.use_nodes = True
    arbre = monde.node_tree
    fond = arbre.nodes["Background"]
    fond.inputs[1].default_value = force
    image = arbre.nodes.new("ShaderNodeTexEnvironment")
    image.image = bpy.data.images.load(os.path.join(OBJETS, decor + ".hdr"))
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
    return c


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


def tournee(profil, m, pose, n=48):
    """Forme ronde autour de l'axe y (roue, phare) : profil [(rayon, y)]."""
    points = [(r * math.cos(2 * math.pi * i / n), y, r * math.sin(2 * math.pi * i / n)) for r, y in profil for i in range(n)]
    faces = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(profil) - 1) for i in range(n)]
    maille(points, faces, m, True).matrix_world = pose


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


# ---------- Bons, déclinaison VR : un motorisé de classe A dans la grande salle ----------
# x : de l'avant (0) à l'arrière ; y : largeur ; z : hauteur, en mètres.
# Fenêtres, bandes, portes de soutes et calandre sont peintes sur deux toiles
# (le côté et le devant) ; le reste est modelé.
VR_LONG, VR_HAUT, VR_DEMI = 9.0, 3.05, 1.27
TOILE = 500  # pixels par mètre
AVANT = [(.30, .03), (.36, 0), (.60, 0), (.64, .05), (1.24, .07), (1.30, .09), (2.44, .40), (2.52, .40),
         (2.70, .47), (2.85, .60), (2.95, .75), (3.01, .95), (3.05, 1.3)]  # profil du devant : (z, x)
GRAPHITE, BRONZE, VITRE, ARETE = "#2b2f36", "#9a6a33", "#0a0c0f", "#14161a"


def toile(longueur):
    """Couleur, et rugosité (vitres luisantes), avec de quoi y dessiner en mètres."""
    from PIL import Image, ImageDraw

    images = [Image.new("RGB", (int(longueur * TOILE), int(VR_HAUT * TOILE)), "#dcd9d1"), Image.new("L", (int(longueur * TOILE), int(VR_HAUT * TOILE)), 60)]
    couleur, rugosite = [ImageDraw.Draw(i) for i in images]
    P = lambda x, z: (x * TOILE, (VR_HAUT - z) * TOILE)
    cadre = lambda x1, z1, x2, z2: [*P(x1, z2), *P(x2, z1)]

    def forme(points, teinte):
        couleur.polygon([P(*p) for p in points], fill=teinte)

    def vitre(x1, z1, x2, z2, rayon):
        couleur.rounded_rectangle(cadre(x1 - .035, z1 - .035, x2 + .035, z2 + .035), (rayon + .035) * TOILE, fill="#16181b")
        for d, c in ((couleur, VITRE), (rugosite, 8)):
            d.rounded_rectangle(cadre(x1, z1, x2, z2), rayon * TOILE, fill=c)

    return images, couleur, rugosite, P, cadre, forme, vitre


def courbe(*p, n=60):
    b = lambda t, k: (1 - t) ** 3 * p[0][k] + 3 * (1 - t) ** 2 * t * p[1][k] + 3 * (1 - t) * t * t * p[2][k] + t ** 3 * p[3][k]
    return [(b(i / n, 0), b(i / n, 1)) for i in range(n + 1)]


def toile_cote():
    images, d, rugosite, P, cadre, forme, vitre = toile(VR_LONG)
    d.rectangle(cadre(0, 0, VR_LONG, .98), fill=GRAPHITE)
    # bandes qui montent vers l'arrière
    forme(courbe((0, 1.18), (2.4, 1.12), (5.2, 1.25), (9, 2.75)) + [(9, .9), (0, .9)], GRAPHITE)
    forme(courbe((0, 1.24), (2.4, 1.18), (5.4, 1.34), (9, 2.95)) + courbe((0, 1.19), (2.4, 1.13), (5.2, 1.27), (9, 2.77))[::-1], BRONZE)
    forme(courbe((1.2, 1.30), (3.2, 1.28), (6, 1.62), (8.2, 3.05)) + courbe((1.2, 1.28), (3.2, 1.24), (6, 1.52), (8.7, 3.05))[::-1], "#8d8f92")
    forme(courbe((3.4, .98), (5, 1.02), (6.9, 1.1), (9, 1.95)) + courbe((3.4, .96), (5, .96), (7.1, 1), (9, 1.75))[::-1], BRONZE)
    # portes des soutes
    d.line([P(0, .93), P(9, .93)], fill=ARETE, width=6)
    for x in (2.35, 3.35, 4.35, 5.2, 7.05, 8.0):
        d.line([P(x, .93), P(x, .42)], fill=ARETE, width=6)
    for x in (2.85, 3.85, 4.8, 7.5):
        d.rounded_rectangle(cadre(x - .05, .82, x + .05, .86), 6, fill="#8f949b")
    # fenêtres : le conducteur, puis l'habitation
    for dessin, c in ((d, VITRE), (rugosite, 8)):
        dessin.polygon([P(*p) for p in ((.30, 1.32), (.52, 2.42), (1.95, 2.42), (1.95, 1.42), (1.2, 1.32))], fill=c)
    d.line([P(1.02, 2.42), P(1.02, 1.34)], fill="#24272b", width=14)
    for f in ((2.75, 1.5, 4.05, 2.38), (4.55, 1.75, 5.25, 2.38), (6.75, 1.62, 7.75, 2.36)):
        vitre(*f, .09)
    for x, z1, z2 in ((3.4, 1.5, 2.38), (7.25, 1.62, 2.36)):
        d.line([P(x, z2), P(x, z1)], fill="#1f2226", width=9)
    for x in (1.42, 6.15):  # ailes
        d.ellipse(cadre(x - .56, -.06, x + .56, 1.06), fill="#0b0b0c")
        rugosite.ellipse(cadre(x - .56, -.06, x + .56, 1.06), fill=220)
    d.line([P(1, 2.93), P(9, 2.93)], fill="#a9a69f", width=8)
    return images


def toile_devant():
    images, d, _, P, cadre, forme, vitre = toile(2.7)
    d.rectangle(cadre(0, 0, 2.7, .62), fill=GRAPHITE)
    forme([(0, 1.24), (.65, 1.12), (2.05, 1.12), (2.7, 1.24), (2.7, .6), (0, .6)], BRONZE)
    forme([(0, 1.19), (.65, 1.07), (2.05, 1.07), (2.7, 1.19), (2.7, .6), (0, .6)], GRAPHITE)
    vitre(.13, 1.3, 2.57, 2.46, .16)  # pare-brise
    d.line([P(1.35, 2.46), P(1.35, 1.3)], fill="#1c1f23", width=12)
    forme([(.73, 1.02), (1.97, 1.02), (1.85, .68), (.85, .68)], "#08090a")  # calandre
    for k in range(5):
        d.line([P(.83 - k * .02, .74 + k * .06), P(1.87 + k * .02, .74 + k * .06)], fill="#b9bec4", width=9)
    d.rounded_rectangle(cadre(.8, .34, 1.9, .5), 20, fill="#08090a")
    for s in (-1, 1):
        d.rounded_rectangle(cadre(1.35 + s * .93 - .2, .7, 1.35 + s * .93 + .2, .98), 40, fill="#14171b")
        d.ellipse(cadre(1.35 + s * .8 - .045, .39, 1.35 + s * .8 + .045, .48), fill="#d8dde2")
    return images


def peinte(nom, images, dossier):
    m = matiere(nom, rugosite=.25, vernis=.5)
    noeuds = m.node_tree
    for image, entree in zip(images, ("Base Color", "Roughness")):
        chemin = os.path.join(dossier, f"{nom}-{entree[0]}.png")
        image.save(chemin)
        n = noeuds.nodes.new("ShaderNodeTexImage")
        n.image, n.extension = bpy.data.images.load(chemin), "EXTEND"
        if entree == "Roughness":
            n.image.colorspace_settings.name = "Non-Color"
        noeuds.links.new(n.outputs[0], noeuds.nodes["Principled BSDF"].inputs[entree])
    return m


def tranche(z):
    """Contour de la carrosserie à la hauteur z : le devant bombé, les coins arrondis."""
    k = next((k for k in range(1, len(AVANT)) if z <= AVANT[k][0]), len(AVANT) - 1)
    (z1, x1), (z2, x2) = AVANT[k - 1], AVANT[k]
    avant = x1 + (x2 - x1) * min(1, (z - z1) / (z2 - z1))
    retrait = .16 - math.sqrt(max(0, .16 ** 2 - max(0, z - (VR_HAUT - .16)) ** 2))  # bord du toit
    w, arriere, ra, rr = VR_DEMI - retrait, VR_LONG - retrait, .30, .10
    bombe = lambda y: .10 * (y / VR_DEMI) ** 2
    angle = lambda k, n: math.radians(90 * k / n)
    coin = avant + bombe(w - ra)
    q = [(avant + bombe(y), y) for y in ((w - ra) * (1 - k / 12) for k in range(25))]
    q += [(coin + ra * (1 - math.cos(angle(k, 12))), -(w - ra) - ra * math.sin(angle(k, 12))) for k in range(1, 13)]
    x0 = coin + ra
    q += [(x0 + (arriere - rr - x0) * k / 59, -w) for k in range(1, 60)]
    q += [(arriere - rr + rr * math.sin(angle(k, 6)), -w + rr * (1 - math.cos(angle(k, 6)))) for k in range(1, 7)]
    q += [(arriere - rr + rr * math.cos(angle(k, 6)), w - rr + rr * math.sin(angle(k, 6))) for k in range(1, 7)]
    q += [(arriere - rr - (arriere - rr - x0) * k / 59, w) for k in range(1, 60)]
    return q + [(coin + ra * (1 - math.cos(angle(12 - k, 12))), w - ra + ra * math.sin(angle(12 - k, 12))) for k in range(12)]


def motorise(pose, dossier):
    import bmesh

    cote, devant = peinte("cote", toile_cote(), dossier), peinte("devant", toile_devant(), dossier)
    blanc = matiere("blanc", (.72, .70, .65), .3, vernis=.4)

    def peindre(o, choix=None):  # chaque face prend la toile du côté, celle du devant, ou le blanc du toit
        me = o.data
        me.materials.clear()
        for m in (cote, devant, blanc):
            me.materials.append(m)
        uv = me.uv_layers.new(name="UVMap")
        for f in me.polygons:
            f.material_index = choix if choix is not None else 2 if abs(f.normal.z) > .75 and f.center.z > 2.7 else 1 if f.normal.x < -.7 else 0
            for i in f.loop_indices:
                v = me.vertices[me.loops[i].vertex_index].co
                uv.data[i].uv = ((v.y + 1.35) / 2.7 if f.material_index == 1 else v.x / VR_LONG, v.z / VR_HAUT)
        o.matrix_world = pose

    hauteurs = [.30, .33, .36, .45, .58, .60, .64, .7, .9, 1.1, 1.24, 1.30] + [1.30 + 1.14 * i / 14 for i in range(1, 15)]
    hauteurs += [2.52, 2.6, 2.7, 2.78, 2.85, 2.89, 2.92, 2.95, 2.98, 3.01, 3.03, 3.045, 3.05]
    tranches = [tranche(z) for z in hauteurs]
    n = len(tranches[0])
    faces = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(hauteurs) - 1) for i in range(n)]
    faces.append(tuple(range((len(hauteurs) - 1) * n, len(hauteurs) * n)))
    caisse = maille([(x, y, z) for z, q in zip(hauteurs, tranches) for x, y in q], faces, cote, True)
    b = bmesh.new()
    b.from_mesh(caisse.data)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(caisse.data)
    b.free()
    peindre(caisse)

    chrome = matiere("chrome", (.75, .77, .8), .12, 1)
    noir = matiere("noir", (.012, .012, .013), .7)
    plastique = matiere("plastique", (.03, .032, .036), .35, vernis=.3)
    pneu = matiere("pneu", (.018, .018, .019), .82)
    jante = matiere("jante", (.62, .63, .65), .32, .35, vernis=.4)
    phare = matiere("phare", (.75, .8, .85), .08, .6, 1, (1, .97, .9), .9)
    ambre = matiere("ambre", (.8, .3, .03), .3, vernis=.5, lueur=(1, .4, .05), force=.5)
    for x1, x2, z1, z2 in ((2.45, 5.5, 1.0, 2.72), (6.55, 8.0, 1.35, 2.70)):  # extensions fermées, un peu en relief
        boite((x2 - x1 + .06, .04, z2 - z1 + .06), plastique, .012, pose @ T(((x1 + x2) / 2, -1.275, (z1 + z2) / 2)))
        peindre(maille([(x1, -1.312, z1), (x2, -1.312, z1), (x2, -1.312, z2), (x1, -1.312, z2)], [(0, 1, 2, 3)], cote), 0)
    boite((7.4, 2.1, .25), noir, .02, pose @ T((4.6, 0, .36)))
    for x in (1.42, 6.15):
        for s in (-1, 1):
            roue = pose @ T((x, s * 1.16, .47)) @ R(0, 0, 180 if s > 0 else 0)
            tournee([(.27, -.14), (.40, -.165), (.455, -.14), (.47, -.09), (.47, .09), (.44, .14)], pneu, roue)
            tournee([(0, -.185), (.07, -.18), (.085, -.145), (.17, -.125), (.225, -.128), (.245, -.155), (.275, -.17), (.285, -.14)], jante, roue)
            for k in range(8):
                a = 2 * math.pi * k / 8
                tournee([(0, -.146), (.024, -.145), (.026, -.11)], noir, roue @ T((.15 * math.cos(a), 0, .15 * math.sin(a))), 12)
    for s in (-1, 1):
        for y, r in ((.80, .075), (1.0, .085)):  # phares
            p = pose @ T((.10 + .10 * (y / VR_DEMI) ** 2 - .045 + (.035 if y > .97 else 0), s * y, .84)) @ R(0, 0, -90)
            tournee([(0, -.03), (r * .7, -.025), (r, 0), (r * 1.05, .03)], phare, p, 24)
            tournee([(r * 1.05, -.012), (r * 1.25, -.004), (r * 1.27, .03)], chrome, p, 24)
        if s > 0 and SCENE.startswith("feuilles"):  # en miniature, celui du fond semblerait flotter
            continue
        boite((.16, .24, .46), plastique, .05, pose @ T((-.02, s * 1.62, 1.92)))  # rétroviseurs
        boite((.05, .40, .05), plastique, .02, pose @ T((.16, s * 1.42, 2.22)) @ R(0, 0, s * -18))
        boite((.004, .19, .38), chrome, .001, pose @ T((.065, s * 1.62, 1.92)))
    for y in (-.8, -.4, 0, .4, .8):  # feux de gabarit
        boite((.05, .11, .035), ambre, .012, pose @ T((.61 + .10 * (y / VR_DEMI) ** 2, y, 2.88)) @ R(0, -38, 0))
    for x in (2.7, 6.4):  # climatiseurs, antenne et évents du toit
        boite((1.0, .72, .27), blanc, .09, pose @ T((x, 0, 3.16)))
    tournee([(0, .30), (.12, .28), (.22, .20), (.27, .08), (.28, 0)], blanc, pose @ T((4.4, -.35, 3.04)) @ R(90), 32)
    for x in (3.6, 5.3):
        boite((.4, .4, .12), blanc, .03, pose @ T((x, .3, 3.09)))


def fond_vr():
    """L'atelier vu vers la grande salle, le motorisé derrière le pont rouge.
    Plus large que l'image large, qui en prend la droite ; l'étroite, la gauche."""
    from PIL import Image, ImageDraw, ImageFilter

    largeur, focale, distance = L + 40, L / 2 / math.tan(math.radians(31)), 18.6
    atelier(37.2 + 360, 1.15)
    c = camera((0, 0, 1.4), (0, 1, 1.4 + math.tan(math.radians(.4))), 2 * math.atan(largeur / 2 / focale), 2.75, 5)
    c.shift_x = -65 / largeur  # le bord gauche est à 85 pixels du cadre centré
    sc.render.resolution_x = largeur * 2
    sol = maille([(-40, 2, 0), (40, 2, 0), (40, 60, 0), (-40, 60, 0)], [(0, 1, 2, 3)], matiere("sol", (.42, .42, .40), .55))
    sol.is_shadow_catcher = True
    couches = []
    with tempfile.TemporaryDirectory() as dossier:
        motorise(T(((638 - L / 2) / focale * distance, distance, 0)) @ R(0, 0, 51) @ T((0, VR_DEMI, 0)), dossier)
        for transparent in (True, False):  # le motorisé et son ombre, puis l'atelier seul
            sc.render.film_transparent = transparent
            sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
            sc.render.filepath = os.path.join(dossier, "couche.png")
            sc.cycles.samples = option("--qualite", 96) if transparent else 24
            for o in col.objects:
                o.hide_render = not transparent and o.type == "MESH"
            bpy.ops.render.render(write_still=True)
            couches.append(Image.open(sc.render.filepath).copy())
    vr, salle = couches[0], couches[1].convert("RGB")
    k = salle.width / largeur
    devant = Image.new("L", salle.size, 0)  # le pont rouge et la colonne sont plus proches que lui
    for x1, x2 in ((480, 539.5), (839, 884)):
        ImageDraw.Draw(devant).rectangle(((x1 + 85) * k, 0, (x2 + 85) * k, salle.height), fill=255)
    image = salle.copy()
    image.paste(vr.convert("RGB"), (0, 0), vr.getchannel("A"))
    image.paste(salle, (0, 0), devant.filter(ImageFilter.GaussianBlur(1.6 * k)))
    image.save(SORTIE)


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


# ---------- Inventaire : une tablette du magasin de pièces ----------
VIGNETTES = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "vignettes-pieces.py"), encoding="utf-8").read()


def objet(nom, pose, dessin=None):
    """Un objet des vignettes (scripts/vignettes-pieces.py), ou `dessin` fait avec leurs formes."""
    portee = dict(globals())
    debut = VIGNETTES.index("# ---------- Matières et formes communes")
    exec(VIGNETTES[debut:VIGNETTES.index('if OBJ == "pneu"')], portee)
    portee.update(lumieres=lambda *a: None, sol=lambda *a: None, cadre=lambda *a: None)
    corps = VIGNETTES[VIGNETTES.index(f'if OBJ == "{nom}":'):]
    corps = corps[corps.index("\n") + 1:]
    fin = min(i for i in (corps.find("\nelif OBJ"), corps.find("\n\n\n#")) if i > 0)
    avant = set(col.objects)
    exec(dessin or "if True:\n" + corps[:fin], portee)
    bpy.context.view_layer.update()
    for o in set(col.objects) - avant:
        if o.is_shadow_catcher:
            bpy.data.objects.remove(o)
        else:
            o.matrix_world = pose @ o.matrix_world


def carton(teinte):
    m = matiere("carton", teinte, .82, reflet=.2)
    arbre = m.node_tree
    grain = arbre.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 38, 6
    rampe = arbre.nodes.new("ShaderNodeValToRGB")
    rampe.color_ramp.elements[0].color = (*[c * .8 for c in teinte], 1)
    rampe.color_ramp.elements[1].color = (*[min(1, c * 1.14) for c in teinte], 1)
    arbre.links.new(grain.outputs[0], rampe.inputs[0])
    arbre.links.new(rampe.outputs[0], arbre.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def inventaire():
    vr = SCENE.endswith("vr")
    atelier(150, .5)
    d, angle, haut = 2.7, math.radians(46), .30
    camera((0, -d, haut), (0, 0, 0), angle, math.hypot(d, haut), 1.5)
    px = 2 * d * math.tan(angle / 2) / L
    X = lambda x: (x - L / 2) * px
    Z = lambda y: (H / 2 - y) * px
    acier, montant = matiere("tablette", (.50, .52, .55), .34, .85), matiere("montant", (.10, .115, .14), .42, .3)
    base = Z(196)
    fond, bleu, rouge, blanc = [carton(c) for c in ((.42, .27, .145), (.50, .335, .19), (.36, .22, .115))], matiere("bac bleu", hexa("#1f5fa8"), .42), matiere("bac rouge", hexa("#b8322a"), .42), matiere("boite blanche", (.72, .72, .70), .6)
    # la tablette, son rebord perforé et celle du dessus
    for z, y0 in ((base, -.055), (Z(-9), .02)):
        boite((3.6, .62, .012), acier, .003, T((0, y0 + .31, z - .006)))
        boite((3.6, .012, .046), acier, .004, T((0, y0, z - .021)))
    for k in range(60):
        boite((.026, .004, .009), montant, .002, T((-1.75 + k * .06, -.0625, base - .023)))
    # derrière : l'autre rangée du magasin, dans le flou
    r = random.Random(4)
    for z in (-1.05, -.52, .0, .52):
        boite((6, .5, .03), acier, .004, T((0, 2.1, z)))
        x = -2.6
        while x < 2.6:
            l, h = r.uniform(.16, .38), r.uniform(.20, .42)
            m = r.choice((*fond, *fond, bleu, rouge, blanc))
            boite((l, .4, h), m, .008, T((x + l / 2, 2.1, z + .015 + h / 2)) @ R(0, 0, r.uniform(-3, 3)), 2)
            if m not in (bleu, rouge) and r.random() < .7:
                boite((l * .5, .004, h * .4), papier(), .001, T((x + l / 2, 1.895, z + h * .55)), 2)
            x += l + r.uniform(.015, .06)
    for x in (-1.55, -.35, .85, 2.0):
        boite((.05, .05, 3), montant, .005, T((x, 1.82, 0)))
    maille([(-4, 2.7, -2), (4, 2.7, -2), (4, 2.7, 2), (-4, 2.7, 2)], [(0, 1, 2, 3)], matiere("mur", (.42, .43, .45), .8))
    # les boîtes et leurs étiquettes
    ruban = matiere("ruban", (.58, .45, .27), .28, vernis=.35)
    if ETROIT:
        places, el, eh = [(1006, 190, 150, 1.6), (1206, 184, 164, -1.4)], 172, 122
    else:
        places, el, eh = [(806, 160, 146, 1.8), (974, 158, 132, -1.2), (1142, 160, 154, 1)], 144, 102
    for i, (cx, l, h, rz) in enumerate(places):
        l, h, p = l * px, h * px, .34
        pose = T((X(cx), 0, base + h / 2)) @ R(0, 0, rz) @ T((0, p / 2, 0))
        boite((l, p, h), fond[i % 3], .004, pose, 3)
        boite((.045, p + .0016, h + .0016), ruban, .003, pose, 2)
        boite((l * .98, .0012, .0014), montant, .0003, pose @ T((0, -p / 2 - .0002, h / 2 - .012)), 1)
        if i < N:
            q = pose @ T((0, -p / 2 - .0016, h / 2 - .02 * 1 - eh * px / 2)) @ R(90, 0, 0)
            boite((el * px, eh * px, .001), papier(), .0004, q, 2)
            PAPIERS.append(rectangle(q, el * px, eh * px, .0006))
    # les pièces
    E = lambda k: Matrix.Scale(k, 4)
    if vr:
        if ETROIT:
            objet("propane", T((X(830), .13, base)) @ E(.152)); objet("scellant", T((X(1342), .06, base)) @ E(.115))
        else:
            objet("propane", T((X(646), .12, base)) @ E(.15)); objet("pompe", T((X(1318), .17, base)) @ E(.135))
    elif ETROIT:
        objet("frein", T((X(832), .10, base)) @ E(.14)); objet("huile", T((X(1376), .08, base)) @ E(.135))
    else:
        objet("frein", T((X(640), .10, base)) @ E(.138)); objet("huile", T((X(1296), .07, base)) @ E(.13))
    lampe((-1.0, -2.9, 1.25), (.35, 0, 0), 1.0, 150, (1, .965, .92))
    lampe((2.3, -1.4, .9), (.5, 0, 0), .8, 14, (.84, .91, 1))
    lampe((-.9, .9, 1.5), (-.6, 2.4, -.1), 1.4, 75, (1, .94, .86))
    lampe((1.3, .9, 1.5), (1.2, 2.4, -.1), 1.4, 75, (1, .94, .86))


# ---------- Fournisseurs : les camions de livraison reculés dans la cour ----------
def texture(m, dossier, taille):
    """Image, rugosité et relief d'un sol de Poly Haven, répétés aux `taille` mètres."""
    a = m.node_tree
    place = a.nodes.new("ShaderNodeMapping")
    place.inputs["Scale"].default_value = (1 / taille,) * 3
    a.links.new(a.nodes.new("ShaderNodeTexCoord").outputs["Object"], place.inputs[0])
    e = a.nodes["Principled BSDF"].inputs
    for nom, entree in (("Diffuse", "Base Color"), ("Rough", "Roughness"), ("nor_gl", "Normal")):
        n = a.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(os.path.join(OBJETS, dossier, nom + ".jpg"))
        a.links.new(place.outputs[0], n.inputs[0])
        sortie = n.outputs[0]
        if nom != "Diffuse":
            n.image.colorspace_settings.name = "Non-Color"
        if nom == "nor_gl":
            r = a.nodes.new("ShaderNodeNormalMap")
            a.links.new(sortie, r.inputs["Color"])
            sortie = r.outputs[0]
        a.links.new(sortie, e[entree])


def metaux():
    """Les matières d'un camion cube."""
    return {
        "alu": matiere("alu", (.66, .68, .70), .30, .9), "acier": matiere("acier", (.45, .47, .5), .34, 1),
        "noir": matiere("noir", (.018, .019, .021), .5), "joint": matiere("joint", (.02, .02, .022), .8),
        "porte": matiere("porte", (.80, .80, .78), .34, vernis=.35), "caoutchouc": matiere("caoutchouc", (.02, .02, .02), .8),
        "pneu": matiere("pneu", (.022, .022, .023), .85), "blanc": matiere("bande", (.8, .8, .8), .3),
        "rouge": matiere("bande rouge", (.55, .02, .02), .3), "plaque": matiere("plaque", (.75, .77, .8), .4), "chiffres": matiere("chiffres", (.03, .08, .3), .5),
        "feu": matiere("feu", (.5, .004, .004), .15, vernis=1, lueur=(1, .004, .002), force=option("--feux", 1.1)),
        "ambre": matiere("ambre", (.7, .22, .02), .15, vernis=1, lueur=(1, .32, .03), force=.7), "recul": matiere("recul", (.7, .72, .75), .1, vernis=1),
    }


def camion(pose, teinte, m, nom=True):
    """L'arrière d'un camion cube, à y = 0 ; la caisse s'en va vers le fond."""
    l, bas, haut, long = 2.44, .86, 3.08, 4.9
    B = lambda dx, dy, dz, x, y, z, mat, r=.01, seg=3: boite((dx, dy, dz), mat, r, pose @ T((x, y, z)), seg)
    caisse = matiere("caisse", hexa(teinte), .28, vernis=.6)
    # la caisse, ses coins d'aluminium, le toit
    B(l, long, haut - bas, 0, long / 2 + .02, (haut + bas) / 2, caisse, .03)
    for s in (-1, 1):
        B(.13, .10, haut - bas, s * (l / 2 - .065), .0, (haut + bas) / 2, m["alu"], .018)
        for k in range(9):
            B(.012, .004, .012, s * (l / 2 - .03), -.052, bas + .2 + k * .24, m["acier"], .003, 1)
        B(.03, long - .1, .05, s * (l / 2), long / 2, haut - .03, m["alu"], .01)
    B(l, .11, .22, 0, 0, haut - .11, caisse, .02)
    B(l, .12, .16, 0, 0, bas + .02, m["noir"], .015)
    # la porte roulante : des lattes, un joint noir
    larg, z0, z1 = l - .27, bas + .10, haut - .23
    B(larg + .03, .05, z1 - z0 + .02, 0, .035, (z0 + z1) / 2, m["joint"], .004)
    n = 4  # une rangée de texte par panneau : aucun joint ne la barre
    pas = (z1 - z0) / n
    for k in range(n):
        B(larg, .035, pas - .010, 0, .012, z0 + pas * (k + .5), m["porte"], .006)
    B(.30, .03, .035, 0, -.02, z0 + .07, m["acier"], .008)
    B(.09, .035, .10, 0, -.02, z0 + .07, m["noir"], .012)
    # feux de gabarit, feux arrière, bande réfléchissante
    for x in (-.17, 0, .17, -1.08, 1.08):
        B(.10, .03, .035, x, -.06, haut - .11, m["feu"], .012)
    for k in range(12):
        B(.18, .006, .05, -l / 2 + .17 + k * .191, -.063, bas + .04, m["rouge"] if k % 2 else m["blanc"], .001, 1)
    for s in (-1, 1):
        B(.40, .05, .13, s * .92, -.045, .70, m["noir"], .012)
        for x, f, w in ((1.03, "feu", .16), (.86, "ambre", .08), (.77, "recul", .07)):
            B(w, .03, .085, s * x, -.075, .70, m[f], .02)
    B(l - .75, .10, .10, 0, .02, .72, m["noir"], .012)
    # marchepied, plaque, garde-boue, roues doubles, dessous
    B(1.5, .24, .055, 0, -.12, .50, m["acier"], .012)
    for x in (-.5, .5):
        B(.07, .16, .30, x, -.05, .64, m["noir"], .01)
    B(.30, .012, .15, 0, -.036, .72, m["plaque"], .012)
    B(.22, .002, .05, 0, -.043, .715, m["chiffres"], .001, 1)
    for s in (-1, 1):
        B(.56, .012, .52, s * .86, .55, .40, m["caoutchouc"], .004)
        for x in (.72, 1.0):
            roue = pose @ T((s * x, 1.15, .44)) @ R(0, 0, 90)
            tournee([(.24, -.12), (.40, -.13), (.44, -.10), (.44, .10), (.40, .13), (.24, .12)], m["pneu"], roue)
            tournee([(0, .02), (.2, .02), (.24, .1)], m["acier"], roue)
        B(.10, long, .16, s * .42, long / 2, .72, m["noir"], .01)
    cylindre(pose @ Vector((-.95, 1.15, .44)), pose @ Vector((.95, 1.15, .44)), .07, m["noir"])
    boite((2.1, 1.9, 1.75), caisse, .16, pose @ T((0, long + 1.1, 1.45)))
    if nom:
        q = pose @ T((0, -.0065, (z0 + z1) / 2)) @ R(90, 0, 0)
        PAPIERS.append(rectangle(q, larg - .10, z1 - z0, 0))


def entrepot(y, ouverture):
    """La façade derrière les camions : tôle nervurée, portes de quai et leurs
    lampes ; celle de `ouverture` laisse voir les rayonnages, à l'intérieur."""
    tole, tour = matiere("tole", hexa("#39424d"), .45, .4), matiere("tour", (.13, .14, .16), .5)
    rideau, brique = matiere("rideau", (.20, .215, .24), .45, .3), matiere("fond", (.42, .36, .30), .8)
    points = []
    for k in range(900):
        x = ouverture - 36 + k * .08
        dans = abs(x - ouverture) < 1.65
        points += [(x, y - (.045 if k % 4 in (1, 2) else 0), z) for z in (4 if dans else 0, 9)]
    maille(points, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(899)], tole)
    for k in range(5):
        x = ouverture - 7.4 * k
        for dx, dz, l, h in ((-1.85, 2, .3, 4), (1.85, 2, .3, 4), (0, 4.1, 4, .3)):
            boite((l, .16, h), tour, .02, T((x + dx, y - .1, dz)))
        if k:
            boite((3.4, .1, 3.95), rideau, .01, T((x, y - .05, 1.98)))
        boite((.55, .2, .09), matiere("applique", (1, .8, .55), .5, lueur=(1, .74, .42), force=22), .03, T((x, y - .35, 4.72)))
        lampe((x, y - .9, 4.6), (x, y - .1, 1.5), .5, 60, (1, .72, .42))
    maille([(ouverture + sx * 7, y + 7, z) for sx, z in ((-1, 0), (1, 0), (1, 5), (-1, 5))], [(0, 1, 2, 3)], brique)
    acier, r = matiere("rayon", hexa("#c2571d"), .5), random.Random(3)
    couleurs = [carton(c) for c in ((.42, .27, .145), (.50, .335, .19), (.36, .22, .115))] + [matiere("bac", hexa("#1f5fa8"), .45), matiere("clair", (.7, .7, .68), .6)]
    for x in (-2.7, -.05, 2.6):
        boite((.08, .9, 4), matiere("montant", hexa("#1f3f73"), .5), .01, T((ouverture + x, y + 4.4, 2)))
    for z in (.12, 1.25, 2.38, 3.5):
        boite((6, .9, .09), acier, .01, T((ouverture, y + 4.4, z)))
        u = -2.6
        while u < 2.4:
            l, h = r.uniform(.4, .8), r.uniform(.45, .85)
            boite((l, .7, h), r.choice(couleurs), .012, T((ouverture + u + l / 2, y + 4.4, z + .05 + h / 2)), 2)
            u += l + r.uniform(.04, .22)
    lampe((ouverture - .6, y + 1.2, 3.9), (ouverture, y + 4.4, 1.2), 1.6, 420, (1, .82, .58))


def livraison(x, genre):
    """Ce qui vient d'arriver, à côté des camions : une palette de boîtes, puis des
    pneus, des bouteilles de propane (vr) ou d'autres boîtes (boites)."""
    bois = matiere("bois", (.36, .24, .13), .8)
    for k in range(5):
        boite((1.16, .14, .022), bois, .003, T((x, -.42 + k * .21, .13)))
    for d in (-.5, 0, .5):
        boite((.09, 1.0, .10), bois, .004, T((x + d, 0, .06)))
    r = random.Random(5)

    def boites(x, y, z, rangs, k):
        for etage, places in enumerate(rangs):
            for d in places:
                for o in modele("cardboard_box_01"):
                    o.matrix_world = T((x + d, y, z + .18 * k + etage * .345 * k)) @ R(0, 0, r.uniform(-4, 4)) @ Matrix.Scale(k, 4)

    boites(x, -.05, .145, ((-.29, .29), (-.28, .30), (-.24,)), 1.42)
    if genre == "vr":
        for dx, y in ((.98, .25), (1.12, -.55)):
            objet("propane", T((x + dx + .1, y, 0)) @ Matrix.Scale(.40, 4))
    elif genre == "boites":
        boites(x + 1.12, .1, .01, ((-.2, .3), (.04,)), 1.2)
    else:
        pile = "".join(f"roue(T(({d}, 0, {.3 + k * .6})) @ R(90, 0, {k * 41}));" for k, d in enumerate((0, .05, -.04, .03)))
        objet("pneu", T((x + 1.1, .1, 0)) @ Matrix.Scale(.36, 4), pile)


def fournisseurs():
    genre = SCENE.partition("-")[2]
    atelier(95, option("--ciel", .55), "overcast_industrial_courtyard")
    D = 28.6
    e = 75 if ETROIT else 66.2  # pixels par mètre, aux portes des camions
    f, oeil, zh = e * D, 1.62, 3.16
    c = camera((0, -D, oeil), (0, 0, oeil), 2 * math.atan(L / 2 / f), D, .16)
    c.shift_y = -(H / 2 - (8 + (zh - oeil) * e)) / L  # le toit des camions à 8 pixels du haut
    X = lambda x: (x - L / 2) / e
    sol = maille([(-60, -30, 0), (60, -30, 0), (60, 26, 0), (-60, 26, 0)], [(0, 1, 2, 3)], matiere("asphalte", (.2, .2, .2), .7))
    texture(sol.data.materials[0], "asphalt_02", 3.2)
    m = metaux()
    if ETROIT:
        places, droite = [(998, "#1d4e89", -1.5), (1193, "#b4431c", 1.2)], 1335
    else:
        places, droite = [(742, "#e9e7e1", -2.0), (934, "#1d4e89", .8), (1126, "#b4431c", 2.0)], 1262
    for i, (cx, teinte, rz) in enumerate(places[:N]):
        camion(T((X(cx), 0, 0)) @ R(0, 0, rz), teinte, m)
    entrepot(17, (1318 - L / 2) / e * (D + 17) / D)
    livraison(X(droite), genre)
    lampe((-9, -15, 9), (4, 0, 1.6), 3.5, option("--soleil", 6500), (1, .86, .68))
    lampe((14, -12, 7), (5, 0, 1.5), 4, 700, (.72, .84, 1))


# ---------- Clients : le tableau des clés ----------
def decoupe(contour, epaisseur, m, arrondi, pose):
    """Une plaque découpée au contour (x, z), arrondie, son milieu à y = 0."""
    n, e = len(contour), epaisseur / 2
    o = maille([(x, y, z) for y in (-e, e) for x, z in contour], [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], m, True)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if arrondi:
        b = o.modifiers.new("arrondi", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = arrondi, 4, "ANGLE", math.radians(50)
    o.modifiers.new("normales", "WEIGHTED_NORMAL").keep_sharp = True
    o.matrix_world = pose
    return o


def arc(cx, cz, r, a, b, n=14):
    return [(cx + r * math.cos(math.radians(a + (b - a) * i / n)), cz + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]


def coins_ronds(l, h, r, bas=None):
    """Rectangle aux coins ronds, plus étroit du bas (`bas`)."""
    b = (bas or l) / 2
    return arc(l / 2 - r, h / 2 - r, r, 0, 90) + arc(-l / 2 + r, h / 2 - r, r, 90, 180) + arc(-b + r, -h / 2 + r, r, 180, 270) + arc(b - r, -h / 2 + r, r, 270, 360)


def anneau(rayon, fil, m, pose, n=72, k=14):
    points = []
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(k):
            c = 2 * math.pi * j / k
            points.append(((rayon + fil * math.cos(c)) * math.cos(a), fil * math.sin(c), (rayon + fil * math.cos(c)) * math.sin(a)))
    maille(points, [(i * k + j, (i + 1) % n * k + j, (i + 1) % n * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n) for j in range(k)], m, True).matrix_world = pose


def dents(l, long, graine, pas=.0031):
    """Le contour d'une lame de clé, pointée vers le bas, taillée d'un côté."""
    r, z, cote = random.Random(graine), 0, []
    while z > -long + .008:
        creux = r.choice((.0, .0009, .0016, .0024))
        cote += [(l / 2 - creux, z - pas * .25), (l / 2 - creux, z - pas * .8)]
        z -= pas * 1.05
    return [(-l / 2, 0), *[(-l / 2, -long + .004), (-l * .12, -long), (l * .1, -long)], *cote[::-1], (l / 2, 0)]


def cle_auto(pose, m, sorte):
    """Clé d'auto suspendue par le haut (0, 0, 0) : 0, télécommande et lame ;
    1, clé intelligente cerclée de chrome ; 2, clé noire à deux boutons."""
    def bouton(q, signe, l, h, teinte="touche"):
        decoupe(coins_ronds(l, h, min(.0036, h * .36)), .0018, m[teinte], .0007, q)
        q = q @ T((0, -.00105, -.0002))
        if signe == "alarme":
            anneau(.0021, .00035, m["signe"], q)
        elif signe == "coffre":
            boite((.0058, .0002, .0016), m["signe"], .0004, q, 2)
        else:
            boite((.0044, .0002, .0034), m["signe"], .0004, q @ T((0, 0, -.0009)), 2)
            anneau(.0014, .0003, m["signe"], q @ T((.0011 if signe == "ouvre" else 0, 0, .0011)))

    def lame(z, long, graine):
        decoupe(coins_ronds(.0165, .008, .002), .0088, m["chrome"], .001, pose @ T((0, 0, z + .0015)))
        decoupe(dents(.0088, long, graine), .0023, m["acier"], .0003, pose @ T((0, 0, z)))
        boite((.0016, .0026, long * .75), m["creux"], .0004, pose @ T((-.0012, 0, z - long * .42)), 2)

    anneau(.0052, .0014, m["chrome"], pose @ T((0, 0, -.0005)))
    if sorte == 0:
        tete = pose @ T((0, 0, -.034))
        decoupe(coins_ronds(.0385, .064, .0125, .029), .0125, m["plastique"], .0042, tete)
        decoupe(coins_ronds(.029, .041, .008, .023), .0016, m["mat"], .0006, tete @ T((0, -.0062, -.001)))
        for k, signe in enumerate(("ouvre", "ferme", "alarme")):
            bouton(tete @ T((0, -.0076, .0115 - k * .0125)), signe, .0205 - k * .0018, .0098, "alarme" if signe == "alarme" else "touche")
        lame(-.069, .036, 3)
    elif sorte == 1:
        tete = pose @ T((0, 0, -.044))
        decoupe(coins_ronds(.0405, .080, .0165, .036), .0100, m["chrome"], .0024, tete)
        decoupe(coins_ronds(.0372, .0766, .0152, .0326), .0128, m["plastique"], .0032, tete)
        for k, signe in enumerate(("ferme", "ouvre", "coffre", "alarme")):
            bouton(tete @ T((0, -.0068, .0215 - k * .0135)), signe, .0225, .0108, "alarme" if signe == "alarme" else "touche")
    else:
        tete = pose @ T((0, 0, -.0265))
        decoupe(coins_ronds(.0430, .049, .0165, .030), .0115, m["plastique"], .0042, tete)
        for k, signe in enumerate(("ferme", "ouvre")):
            bouton(tete @ T((0, -.0062, .0085 - k * .0145)), signe, .0215, .0116)
        lame(-.053, .044, 8)


def cuir(pose, m):
    """Une lanière de cuir pliée sur l'anneau, son rivet."""
    decoupe(coins_ronds(.0150, .062, .0050), .0030, m["cuir"], .0010, pose @ T((0, 0, -.026)))
    for s_ in (-1, 1):
        for k in range(17):
            boite((.0004, .0033, .0018), m["fil"], .0001, pose @ T((s_ * .0060, 0, -.002 - k * .0030)), 1)
    tournee([(0, -.0030), (.0024, -.0026), (.0030, -.0016), (.0030, .0016)], m["laiton"], pose @ T((0, 0, -.004)))


def cle_plate(pose, m, metal, graine, long=.034):
    """Clé plate (porte et soutes d'un VR), suspendue par le haut."""
    decoupe(arc(0, -.0115, .0125, -62, 242, 40), .0021, m[metal], .0004, pose)
    anneau(.0034, .0007, m["creux"], pose @ T((0, -.0008, -.0045)))
    decoupe(coins_ronds(.0125, .0066, .001), .0004, m["creux"], .0001, pose @ T((0, -.00105, -.0142)))
    decoupe(dents(.0084, long, graine, .0036), .0020, m[metal], .0003, pose @ T((0, 0, -.0215)))
    boite((.0014, .0023, long * .8), m["creux"], .0003, pose @ T((-.0014, 0, -.0215 - long * .42)), 2)


def clients():
    vr = SCENE.endswith("vr")
    atelier(150, option("--ciel", .55))
    pxm = .00064  # mètres par pixel, au tableau
    d = 1.7
    camera((.05, -d, .05), (0, 0, 0), 2 * math.atan(L / 2 * pxm / d), d, 4)
    X = lambda x: (x - L / 2) * pxm
    Z = lambda y: (H / 2 - y) * pxm
    metal = lambda nom, c, r=.25: matiere(nom, c, r, 1)
    m = {
        "plastique": matiere("plastique", (.012, .013, .015), .22, vernis=.5), "mat": matiere("mat", (.022, .024, .027), .5),
        "touche": matiere("touche", (.06, .065, .072), .45), "alarme": matiere("alarme", (.45, .02, .015), .4), "signe": matiere("signe", (.75, .77, .8), .5),
        "chrome": metal("chrome", (.78, .79, .81), .12), "acier": metal("acier", (.62, .63, .65), .28), "laiton": metal("laiton", (.72, .52, .24), .27),
        "nickel": metal("nickel", (.66, .66, .65), .22), "creux": metal("creux", (.22, .22, .23), .45),
        "cuir": matiere("cuir", (.27, .105, .035), .55), "fil": matiere("fil", (.62, .50, .33), .8), "flotteur": matiere("flotteur", hexa("#c8451c"), .62),
    }
    # le panneau perforé : un trou aux 25 mm, percé pour de vrai
    pas, rt, e, n, ox, oz = .0254, .0031, .0016, 20, .0062 if ETROIT else .0021, .0094
    panneau = matiere("panneau", hexa(option_texte("--panneau", "#2c4a45" if SCENE == "bareme" else "#465362")), .42, .15, vernis=.15)
    pts, faces = [], []
    for i in range(-24, 25):
        for j in range(-6, 7):
            cx, cz, b = i * pas + ox, j * pas + oz, len(pts)
            for k in range(n):
                a = 2 * math.pi * (k + .5) / n
                c, s_ = math.cos(a), math.sin(a)
                t = pas / 2 / max(abs(c), abs(s_))
                pts += [(cx + t * c, 0, cz + t * s_), (cx + (rt + .0005) * c, 0, cz + (rt + .0005) * s_), (cx + rt * c, .0005, cz + rt * s_), (cx + rt * c, e, cz + rt * s_)]
            for k in range(n):
                p, q = b + 4 * k, b + 4 * ((k + 1) % n)
                faces += [(p + u, q + u, q + u + 1, p + u + 1) for u in range(3)]
            # les quatre coins de la case
            for a in (45, 135, 225, 315):
                pts.append((cx + math.copysign(pas / 2, math.cos(math.radians(a))), 0, cz + math.copysign(pas / 2, math.sin(math.radians(a)))))
            for q_, a in enumerate((45, 135, 225, 315)):
                k = int(a / 360 * n - .5)
                faces.append((b + 4 * k, b + 4 * n + q_, b + 4 * ((k + 1) % n)))
    maille(pts, faces, panneau)
    maille([(-2, .02, -1), (2, .02, -1), (2, .02, 1), (-2, .02, 1)], [(0, 1, 2, 3)], matiere("derriere", (.01, .011, .013), .9))
    col_ = lambda i: i * pas + ox  # colonne de trous, comptée du milieu de l'image
    zc = 2 * pas + oz  # rangée des crochets
    # par client : la colonne de son crochet, et sa carte juste à gauche (milieu, y, pente)
    if ETROIT:
        places, vides, el, eh, k = [(10, 983, 111, -.6), (16, 1220, 114, .7)], (3, -3, -9), 158, 140, .93
    else:
        places, vides, el, eh, k = [(4, 736, 110, -.7), (10, 974, 114, .6), (16, 1212, 109, -.4)], (-2, -8, -14), 154, 122, .9
    aimant = matiere("aimant", (.02, .021, .024), .32, .2, vernis=.4)
    for i, colonne in enumerate([p[0] for p in places] + list(vides)):
        x, z = col_(colonne), zc
        # le crochet : une plaque, une tige, le bout relevé
        decoupe(coins_ronds(.012, .026, .004), .0022, m["nickel"], .0007, T((x, -.0012, z - .0040)))
        cylindre((x, 0, z), (x, -.026, z - .001), .0021, m["nickel"])
        cylindre((x, -.0255, z - .0012), (x, -.0305, z + .0055), .0021, m["nickel"])
        if i >= min(N, len(places)):
            continue
        r = random.Random(11 + i * 5)
        if SCENE == "bareme":  # une clé d'atelier, pendue par son œil
            e_ = (150, 164, 142)[i] * pxm / .337
            for o in modele("combination_wrench"):
                o.matrix_world = T((x, -.0120, z + .0035)) @ R(0, (2, -3, 1.5)[i], 0) @ Matrix.Scale(e_, 4) @ T((0, 0, .009)) @ R(90, 0, 0) @ R(0, 0, 180) @ T((0, .161, 0))
        else:
            # l'anneau et ses clés
            ra = .0125 * k
            ax, az = x, z + .0021 - ra + .0012 - .0034
            for dy in (0, .0017):
                anneau(ra, .0009, m["chrome"], T((ax, -.0125 + dy, az)) @ R(0, 0, r.uniform(-7, 7)))
            bas = T((ax, -.0125, az - ra)) @ Matrix.Scale(k, 4)
            if vr:  # la clé de la porte, celle des soutes
                metaux = ("laiton", "nickel") if i != 1 else ("nickel", "laiton")
                cle_plate(bas @ T((-.001, .002, .0045)) @ R(4, 9 + r.uniform(-3, 3), 6) @ Matrix.Scale(1.1, 4), m, metaux[0], 3 + i, .040)
                cle_plate(bas @ T((.001, -.0035, .0045)) @ R(-3, -13 + r.uniform(-3, 3), -8) @ Matrix.Scale(1.1, 4), m, metaux[1], 30 + i, .036)
            else:
                cle_auto(bas @ T((0, -.001, .0035)) @ R(r.uniform(-2, 2), (3, -3, 2)[i], (6, -7, 4)[i]), m, i)
            if i == 2:
                cuir(bas @ T((.004, .0065, .003)) @ R(2, -14 if vr else -19, 0), m)
            elif vr and i == 0:  # un flotteur, comme au quai
                decoupe(coins_ronds(.0165, .049, .0075), .0150, m["flotteur"], .0055, bas @ T((.004, .0080, .003)) @ R(2, -19, 0) @ T((0, 0, -.027)))
        # sa carte, tenue par un aimant
        _, cx, cy, rz = places[i]
        q = T((X(cx), -.0011, Z(cy))) @ R(0, rz, 0) @ R(90, 0, 0)
        boite((el * pxm, eh * pxm, .0007), papier(), .0003, q, 2)
        PAPIERS.append(rectangle(q, el * pxm, eh * pxm, .0004))
        a = q @ T((0, eh * pxm / 2 - .0052, .0032))
        tournee([(0, -.0032), (.0062, -.0032), (.0068, -.0024), (.0068, .002), (.0062, .003), (0, .003)][::-1], aimant, a @ R(90, 0, 0))
    lampe((-.35, -.95, .80), (.22, 0, 0), .30, option("--lampe", 25), (1, .93, .84))
    lampe((1.0, -.9, .25), (.2, 0, 0), .5, 4, (.80, .88, 1))


# ---------- Notifications : les avis épinglés au babillard ----------
def liege():
    """Le liège : des grains serrés, clairs et foncés, et des creux."""
    m = matiere("liege", (.45, .27, .13), .9, reflet=.15)
    arbre, base = m.node_tree, None
    noeud, lier = arbre.nodes.new, arbre.links.new
    place = noeud("ShaderNodeTexCoord").outputs["Object"]
    grains = noeud("ShaderNodeTexVoronoi")
    grains.inputs["Scale"].default_value, grains.inputs["Randomness"].default_value = 620, 1
    taches = noeud("ShaderNodeTexNoise")
    taches.inputs["Scale"].default_value, taches.inputs["Detail"].default_value, taches.inputs["Roughness"].default_value = 210, 6, .7
    for n in (grains, taches):
        lier(place, n.inputs["Vector"])
    gris = noeud("ShaderNodeRGBToBW")
    lier(grains.outputs["Color"], gris.inputs[0])
    teinte = noeud("ShaderNodeValToRGB")
    for k, (pos, c) in enumerate(((.1, "#6f4526"), (.4, "#a06f43"), (.9, "#bb8a5b"))):
        e = teinte.color_ramp.elements[k] if k < 2 else teinte.color_ramp.elements.new(pos)
        e.position, e.color = pos, (*hexa(c), 1)
    lier(gris.outputs[0], teinte.inputs[0])
    creux = noeud("ShaderNodeValToRGB")
    creux.color_ramp.elements[0].position, creux.color_ramp.elements[0].color = .34, (.25, .16, .09, 1)
    creux.color_ramp.elements[1].position = .47
    lier(taches.outputs[0], creux.inputs[0])
    melange = noeud("ShaderNodeMix")
    melange.data_type, melange.blend_type = "RGBA", "MULTIPLY"
    entrees = [e for e in melange.inputs if e.type == "RGBA"]
    next(e for e in melange.inputs if e.name == "Factor" and e.type == "VALUE").default_value = .8
    lier(teinte.outputs[0], entrees[0])
    lier(creux.outputs[0], entrees[1])
    lier(next(s_ for s_ in melange.outputs if s_.type == "RGBA"), arbre.nodes["Principled BSDF"].inputs["Base Color"])
    relief = noeud("ShaderNodeBump")
    relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = .55, .0012
    lier(taches.outputs[0], relief.inputs["Height"])
    lier(relief.outputs[0], arbre.nodes["Principled BSDF"].inputs["Normal"])
    return m


def punaise(pose, m):
    """Une punaise, vue d'un peu plus haut : sa collerette, sa taille, sa tête."""
    tournee([(0, 0), (.0044, 0), (.0049, -.0006), (.0046, -.0016), (.0026, -.0024), (.0022, -.0060), (.0026, -.0080), (.0042, -.0090), (.0045, -.0100), (.0041, -.0108), (0, -.0111)], m, pose)


def babillard():
    atelier(150, option("--ciel", .55))
    pxm = .00064  # mètres par pixel, au babillard
    d = 1.7
    camera((.05, -d, .05), (0, 0, 0), 2 * math.atan(L / 2 * pxm / d), d, 4)
    X = lambda x: (x - L / 2) * pxm
    Z = lambda y: (H / 2 - y) * pxm
    maille([(-2, 0, -1), (2, 0, -1), (2, 0, 1), (-2, 0, 1)], [(0, 1, 2, 3)], liege())
    laiton = matiere("laiton", (.80, .56, .22), .16, 1)
    sombre = matiere("fonte", (.016, .017, .019), .42, .6)
    # la cloche du comptoir : sa potence vissée au mur, la cloche, sa corde
    cx, zh = X(852 if ETROIT else 676), Z(34)
    boite((.030, .006, .062), sombre, .0022, T((cx, -.003, zh - .004)))
    for dz in (.018, -.026):
        tournee([(0, -.0025), (.0030, -.0020), (.0036, 0)], laiton, T((cx, -.0060, zh + dz)))
    bras = [(cx, -.004, zh - .006), (cx, -.030, zh + .006), (cx, -.056, zh + .010), (cx, -.072, zh + .004)]
    for p, q in zip(bras, bras[1:]):
        cylindre(p, q, .0042, sombre)
    yc, zc, k = -.066, zh - .004, .86
    profil = [(0, 0), (.007, .0002), (.0135, -.003), (.0185, -.010), (.0215, -.021), (.0238, -.036), (.0275, -.049), (.0345, -.060), (.0385, -.0645), (.0385, -.0672), (.0358, -.0672), (.030, -.060), (.0245, -.049), (.020, -.030), (.0150, -.012), (0, -.006)]
    tournee(profil[::-1], laiton, T((cx, yc, zc)) @ R(90, 0, 0) @ Matrix.Scale(k, 4), 96)
    for z_, r_ in ((-.0395, .0250), (-.0430, .0262)):  # deux filets
        anneau(r_ * k, .0006, laiton, T((cx, yc, zc + z_ * k)) @ R(90, 0, 0))
    cylindre((cx, yc, zc), (cx, yc, zc - .057), .0016, sombre)
    tournee([(0, -.0075), (.0055, -.005), (.0075, 0), (.0055, .005), (0, .0075)], laiton, T((cx, yc, zc - .059)) @ R(90, 0, 0))
    corde = matiere("corde", (.50, .37, .21), .95, reflet=.1)
    for j in range(34):  # deux brins tordus
        a = j * .95
        for s_ in (0, math.pi):
            p = lambda b, z_: (cx + .0016 * math.cos(b + s_), yc + .0016 * math.sin(b + s_), zc - .064 - z_)
            cylindre(p(a, j * .0013), p(a + .95, (j + 1) * .0013), .0018, corde, 10)
    tournee([(0, -.005), (.0045, -.003), (.0054, 0), (.0045, .003), (0, .005)], corde, T((cx, yc, zc - .1105)) @ R(90, 0, 0))
    # les avis : un papier souple chacun, sa punaise
    if ETROIT:
        places, l, h = [(1020, 113, -1.1), (1256, 110, .9)], 192, 184
    else:
        places, l, h = [(834, 111, -1.2), (986, 114, .8), (1138, 110, -.5), (1290, 113, 1.1)], 138, 168
    teintes = ("#c0392b", "#2563a8", "#d8a12c", "#2f8f4f")
    for i, (x, y, incline) in enumerate(places):
        if i >= N:
            break
        pose = T((X(x), -.0012, Z(y))) @ R(0, incline, 0) @ R(90, 0, 0)
        PAPIERS.append(feuille(l * pxm, h * pxm, pose, .0045, 21 + i * 4))
        punaise(pose @ T((0, h * pxm / 2 - .0062, .0004)) @ R(-90, 0, 0) @ R(14, 0, -10 + 7 * i), matiere(f"punaise{i}", hexa(teintes[i]), .25, vernis=.6))
    # les punaises libres, là où il n'y a pas d'avis
    for i, (x, y, incline) in enumerate(places[N:], N):
        punaise(T((X(x), -.0002, Z(y - h / 2 + 12))) @ R(14, 0, -10 + 7 * i), matiere(f"punaise{i}", hexa(teintes[i]), .25, vernis=.6))
    lampe((-.35, -.95, .80), (.22, 0, 0), .30, option("--lampe", 25), (1, .93, .84))
    lampe((1.0, -.9, .25), (.2, 0, 0), .5, 4, (.80, .88, 1))


# ---------- Calendrier : les places réservées devant l'atelier ----------
def tole(l, h, rayon, m, dos, pose):
    """Panneau de tôle aux coins ronds, percé de deux boulons."""
    decoupe(coins_ronds(l, h, rayon), .0022, m, .0006, pose)


def poteau(x, z1, z2, y, m, trou):
    """Poteau en U galvanisé, perforé, comme ceux des panneaux de rue."""
    l, p, e = .040, .019, .0026
    profil = [(-l / 2 - .009, 0), (-l / 2, 0), (-l / 2 + .008, p), (l / 2 - .008, p), (l / 2, 0), (l / 2 + .009, 0),
              (l / 2 + .009, e), (l / 2 + .0015, e), (l / 2 - .0065, p + e), (-l / 2 + .0065, p + e), (-l / 2 - .0015, e), (-l / 2 - .009, e)]
    n = len(profil)
    points = [(x + a, y + b, z) for z in (z1, z2) for a, b in profil]
    maille(points, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], m)
    z = z2 - .012
    while z > z1:
        tournee([(0, 0), (.0042, 0)], trou, T((x, y + p - .0004, z)), 16)
        z -= .0254


DOSSIER = tempfile.mkdtemp()  # les toiles du motorisé, le temps du rendu


def places():
    vr = SCENE.endswith("vr")
    atelier(90 - 360 * option("--tour", .92 if vr else .703 if ETROIT else .74), option("--ciel", 1.55 if vr else 1.9), "rooftop_day")
    d, angle = 2.1, math.radians(84)
    haut = math.tan(math.radians(option("--haut", -1.2 if vr else -6.0))) * d
    camera((0, -d, 0), (0, 0, 0), angle, d, 2.2).shift_y = haut / d * L / 2 / math.tan(angle / 2) / L
    px = 2 * d * math.tan(angle / 2) / L
    X = lambda x: (x - L / 2) * px
    Z = lambda y: (H / 2 - y) * px + haut
    galva = matiere("galva", (.56, .57, .58), .38, .9)
    creux = matiere("creux", (.03, .03, .032), .8)
    blanc = matiere("blanc", (.84, .85, .85), .34, vernis=.25)
    boulon = matiere("boulon", (.62, .63, .64), .25, 1)
    l, h, pas, x1, y1 = (134, 172, 172, 1118, 20) if ETROIT else (108, 156, 132, 878, 22)
    for i in range(N):
        r = random.Random(5 + i * 7)
        x = X(x1 + i * pas)
        pose = T((x, 0, Z(y1 + h / 2))) @ R(r.uniform(-1.2, 1.2), r.uniform(-.7, .7), r.uniform(-4, 4))
        poteau(x, Z(H + 60), Z(y1 - 9), .0035, galva, creux)
        decoupe(coins_ronds(l * px, h * px, .016), .0022, blanc, .0006, pose)
        q = pose @ T((0, -.0023, 0)) @ R(90, 0, 0)
        PAPIERS.append(rectangle(q, l * px, h * px, .0002))
        for s_ in (1, -1):  # les boulons, près des bords
            b = pose @ T((0, -.0022, s_ * (h * px / 2 - .0105)))
            tournee([(0, -.0044), (.0034, -.0044), (.0042, -.0036), (.0042, 0), (.0072, 0), (.0072, .0008)], boulon, b, 24)
    lampe((-1.0, -2.4, 1.9), (.75, 0, 0), 1.3, option("--lampe", 14 if vr else 135), (1, .955, .89))
    if vr:  # le motorisé d'un client, stationné derrière les panneaux
        focale, distance = L / 2 / math.tan(angle / 2), option("--loin", 11.5)
        sol = maille([(-60, .8, -1.6), (60, .8, -1.6), (60, 70, -1.6), (-60, 70, -1.6)], [(0, 1, 2, 3)], matiere("sol", (.36, .35, .33), .6))
        sol.is_shadow_catcher = True
        motorise(T(((option("--place", 840 if ETROIT else 560) - L / 2) / focale * distance, distance, -1.6)) @ R(0, 0, option("--angle", 40)) @ T((0, VR_DEMI, 0)), DOSSIER)


# ---------- Rappels d'entretien : les cartes à poster ----------
def cartes_rappel():
    bureau(40)
    l, h = (.262, .205) if ETROIT else (.236, .186)
    places = [(934, 112, -1.6), (1152, 110, 1.4)] if ETROIT else [(664, 110, -1.8), (864, 114, 1.5), (1062, 108, -1.1)]
    for i, (x, y, rz) in enumerate(places[:N]):
        pose = poser(x, y, rz, .0014 + i * .0016)
        boite((l, h, .0016), papier(), .0006, pose, 3)
        PAPIERS.append(rectangle(pose, l, h, .0009))
    calendrier(1315 if ETROIT else 1222, 108, -3, .96 if ETROIT else 1.1)
    if not ETROIT:  # un filtre à huile, debout sur la table
        objet("filtre", poser(1330, 142) @ Matrix.Scale(option("--filtre", .036), 4))
    stylo(794 if ETROIT else 532, 130, 76)


# ---------- La tasse de café, posée sur la table ----------
def tasse(x, y):
    faience, cafe = matiere("faience", (.78, .77, .74), .22, vernis=.6), matiere("cafe", (.035, .016, .007), .12, vernis=.4)
    pose = poser(x, y)
    tournee([(0, 0), (.030, 0), (.036, .006), (.040, .030), (.0415, .078), (.0395, .078), (.038, .030), (.030, .008), (0, .006)], faience, pose @ R(90) @ Matrix.Scale(1.25, 4), 64)
    tournee([(0, .066), (.0385, .066)], cafe, pose @ R(90) @ Matrix.Scale(1.25, 4), 64)
    anneau(.021, .0046, faience, pose @ R(0, 0, -28) @ T((.058, 0, .050)))


# ---------- Textos : un téléphone par conversation ----------
def telephones():
    bureau(95)
    if ETROIT:
        places, l, h = [(1040, 110, -2.2), (1232, 112, 1.8)], .176, .276
    else:
        places, l, h = [(716, 110, -2), (872, 112, 1.3), (1028, 109, -1), (1184, 112, 1.9)], .138, .268
    verre = matiere("verre allume", (.85, .87, .9), .35, lueur=(.90, .94, 1), force=.28, reflet=.2)
    teintes = ("#2b2f36", "#33506e", "#6b3a34", "#3e4a3f")
    for i, (x, y, rz) in enumerate(places[:N]):
        pose = poser(x, y, rz, .0062)
        boite((l, h, .0118), matiere(f"coque{i}", hexa(teintes[i]), .3, .75), .0056, pose, 6)
        boite((l - .006, h - .006, .0012), matiere("vitre", (.006, .007, .009), .2, reflet=.3), .0005, pose @ T((0, 0, .0056)))
        decoupe(coins_ronds(l - .014, h - .016, .008), .0004, verre, 0, pose @ T((0, 0, .0064)) @ R(-90, 0, 0))
        PAPIERS.append(rectangle(pose, l - .014, h - .016, .0068))
    tasse(*((1346, 92) if ETROIT else (1318, 104)))  # vide de papiers à droite
    stylo(900 if ETROIT else 596, 128, 80)


# ---------- Abonnements : les dossiers des clients, l'entente à signer, le parc ----------
def dossiers():
    """Des chemises cartonnées, l'onglet en haut à gauche ; l'appli écrit dessus."""
    bureau(option("--ciel", 120))
    l, h = (.262, .236) if ETROIT else (.232, .228)
    places = [(914, 117, -1.5), (1136, 115, 1.3)] if ETROIT else [(672, 118, -1.6), (868, 120, 1.3), (1062, 117, -1)]
    for i, (x, y, rz) in enumerate(places[:N]):
        teinte = matiere(f"carton{i}", hexa(("#e3cd9c", "#bcd0c9", "#e2bfa4")[i]), .78, reflet=.2)
        pose = poser(x, y, rz, .0022)
        contour = lambda b, o: arc(l / 2 - .006, h / 2 - .006, .006, 0, 90) + ([(-l / 2 + .102, h / 2), (-l / 2 + .093, h / 2 + o)] + arc(-l / 2 + .006, h / 2 + o - .006, .006, 90, 180) if o else arc(-l / 2 + .006, h / 2 - .006, .006, 90, 180)) + arc(-l / 2 + .006, -h / 2 + .006, .006, 180, 270) + arc(l / 2 - .006, -h / 2 + .006, .006, 270, 360)
        decoupe(contour(0, .017), .0012, teinte, 0, pose @ R(-90, 0, 0))  # le dos, et son onglet
        for k, (dx, a) in enumerate(((.003, .5), (.0055, -.4))):  # les feuilles qui dépassent
            boite((l - .008, h - .008, .0006), papier(), .0002, pose @ T((dx, -.001, .0012 + k * .0008)) @ R(0, 0, a), 2)
        devant = pose @ T((0, -.0022, .0036))
        decoupe(contour(0, 0), .0013, teinte, .0004, devant @ R(-90, 0, 0))
        PAPIERS.append(rectangle(devant, l - .006, h - .006, .0009))
    tasse(*((1318, 98) if ETROIT else (1262, 104)))
    stylo(788 if ETROIT else 540, 126, 78)


def ententes():
    """L'entente sur sa planchette, le stylo dessus ; les suivantes à côté."""
    bureau(70)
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
    tasse(*((1346, 92) if ETROIT else (1246, 104)))


def tablettes():
    """Une tablette allumée par installation."""
    bureau(95)
    l, h = (.264, .222) if ETROIT else (.236, .206)
    places = [(914, 111, -1.6), (1136, 110, 1.4)] if ETROIT else [(668, 110, -1.7), (864, 113, 1.3), (1060, 109, -1)]
    verre = matiere("verre allume", (.85, .87, .9), .35, lueur=(.90, .94, 1), force=.28, reflet=.2)
    for i, (x, y, rz) in enumerate(places[:N]):
        pose = poser(x, y, rz, .0052)
        boite((l, h, .0098), matiere(f"coque{i}", hexa(("#2b2f36", "#8d949e", "#33506e")[i]), .3, .75), .0046, pose, 6)
        boite((l - .005, h - .005, .0012), matiere("vitre", (.006, .007, .009), .2, reflet=.3), .0005, pose @ T((0, 0, .0046)))
        decoupe(coins_ronds(l - .022, h - .022, .005), .0004, verre, 0, pose @ T((0, 0, .0054)) @ R(-90, 0, 0))
        PAPIERS.append(rectangle(pose, l - .022, h - .022, .0058))
    tasse(*((1318, 96) if ETROIT else (1262, 104)))
    stylo(788 if ETROIT else 536, 128, 80)


# ---------- Documents, rapports et réglages ----------
def sur_le_bureau(courbe=.007):
    """Trois pages posées côte à côte, comme les factures."""
    places = [(998, 112, -2), (1174, 114, 1.6)] if ETROIT else [(668, 112, -2.2), (843, 116, 1.4), (1018, 110, -1.2)]
    for i, (x, y, rz) in enumerate(places[:N]):
        z = .0012 + i * .0016
        feuille(*LETTRE, poser(x + 3, y + 2, rz + 1.4, z - .0007), 0, i * 9 + 2)
        PAPIERS.append(feuille(*LETTRE, poser(x, y, rz, z), courbe, i + 5))


def lettres():
    """Les lettres à envoyer ; à côté, leurs enveloppes."""
    bureau(option("--ciel", 20))
    sur_le_bureau()
    for i, (dx, dy, rz) in enumerate(((0, 0, 9), (4, -5, -6), (-2, 4, 2))):
        pose = poser((1344 if ETROIT else 1262) + dx, 112 + dy, rz - 78, .0014 + i * .0026)
        teinte = matiere("enveloppe", (.80, .79, .765) if i % 2 else (.86, .86, .85), .66, reflet=.25)
        boite((.241, .108, .0022), teinte, .0009, pose, 3)
        if i == 2:  # le dessus de la pile, son rabat et son cachet
            rabat = maille([(-.1195, .0525, .0013), (.1195, .0525, .0013), (.012, -.012, .0021), (0, -.016, .0022), (-.012, -.012, .0021)], [(0, 4, 3, 2, 1)], teinte)
            rabat.matrix_world = pose
            e = rabat.modifiers.new("epaisseur", "SOLIDIFY")
            e.thickness, e.offset = .0006, 1
            cire = matiere("cire", hexa("#8c1f1c"), .32, vernis=.5)
            tournee([(0, .0034), (.0085, .0034), (.0095, .0050), (.0118, .0052), (.0128, .0036), (.0122, .0018), (0, .0018)], cire, pose @ T((0, -.006, 0)) @ R(90), 40)
    stylo(886 if ETROIT else 556, 150, 74)


def registre(x, y, rz, teinte, long=.236, large=.166, ep=.026, z=0.0):
    """Un grand livre fermé, à plat ; son étiquette et ses coins de laiton."""
    q = poser(x, y, rz, z)
    c, laiton = cuir(f"livre{x}", hexa(teinte), 700, .48, .5), matiere("laiton", (.78, .55, .22), .24, 1)
    boite((large - .006, long - .008, ep - .006), matiere("tranche", (.72, .68, .58), .8), .0008, q @ T((.002, 0, ep / 2)), 2)
    for h in (.0016, ep - .0016):
        boite((large, long, .0032), c, .0014, q @ T((0, 0, h)), 4)
    boite((.008, long, ep), c, .0036, q @ T((-large / 2 + .003, 0, ep / 2)), 6)
    boite((large * .56, .052, .0008), matiere("carton", hexa("#d9cba4"), .7), .0003, q @ T((.004, long * .2, ep + .0002)), 2)
    for sy in (-1, 1):
        boite((.020, .020, .0012), laiton, .0005, q @ T((large / 2 - .0098, sy * (long / 2 - .0098), ep + .0002)), 2)


def rapports():
    """Les pages du comptable ; à côté, le grand livre et la calculatrice."""
    bureau(option("--ciel", 120))
    sur_le_bureau()
    registre(1345 if ETROIT else 1288, 104, -5, "#4c1d1f")
    if ETROIT:
        stylo(886, 150, 74)
    else:
        calculatrice(1192, 128, 7)
        stylo(556, 150, 74)
    ECRANS.clear()


def releves():
    """Les relevés de la banque ; à côté, la monnaie en piles."""
    bureau(option("--ciel", 95))
    sur_le_bureau()
    metaux = (matiere("or", hexa("#f2bd4a"), .27, 1), matiere("argent", hexa("#c3c9d1"), .22, 1))
    r, ep = .0270, .0044
    piles = ((1306, 54, 7, 0), (1350, 108, 5, 1), (1334, 168, 10, 0)) if ETROIT else ((1180, 62, 7, 0), (1262, 100, 5, 1), (1186, 160, 10, 0), (1330, 64, 3, 1), (1338, 164, 8, 0))
    al = random.Random(4)
    for x, y, n, m in piles:
        for k in range(n):
            o = piece(r, ep, metaux[m])
            o.matrix_world = poser(x + al.uniform(-1, 1), y + al.uniform(-.8, .8), al.uniform(0, 360), k * ep)
    stylo(886 if ETROIT else 556, 150, 74)


def console():
    """Un tableau de commande : un écran par réglage, les boutons à côté."""
    atelier(150, option("--tour", .5))
    u, d = .00064, 1.7
    camera((.06, -d, .07), (0, 0, 0), 2 * math.atan(L / 2 * u / d), d, 5)
    X = lambda x: (x - L / 2) * u
    Z = lambda y: (H / 2 - y) * u
    tole_, cadre = matiere("tole", hexa(option_texte("--tole", "#33475c")), .42, .35, vernis=.2), matiere("cadre", (.018, .02, .024), .35, .4)
    satin, noir = matiere("satin", (.62, .64, .67), .3, 1), matiere("noir", (.012, .013, .015), .4, vernis=.3)
    a = tole_.node_tree  # le grain de la peinture cuite
    grain, relief = a.nodes.new("ShaderNodeTexNoise"), a.nodes.new("ShaderNodeBump")
    grain.inputs["Scale"].default_value, relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = 1100, .25, .0004
    a.links.new(a.nodes.new("ShaderNodeNewGeometry").outputs["Position"], grain.inputs["Vector"])
    a.links.new(grain.outputs[0], relief.inputs["Height"]); a.links.new(relief.outputs[0], a.nodes["Principled BSDF"].inputs["Normal"])
    maille([(-2, 0, -1), (2, 0, -1), (2, 0, 1), (-2, 0, 1)], [(0, 1, 2, 3)], tole_)
    for x in (-230, 255, 1372):  # les joints des panneaux
        boite((.0016, .0006, 1), noir, .0002, T((X(x), -.0001, 0)), 1)
        for dx in (-13, 13):
            for y in (20, 200):
                q = T((X(x + dx), 0, Z(y)))
                tournee([(0, -.0022), (.0028, -.0020), (.0036, -.0008), (.0036, 0)], satin, q, 24)
                boite((.0052, .0008, .0007), noir, .0001, q @ T((0, -.0021, 0)) @ R(0, dx * 3 + y, 0), 1)
    l, h = (196, 152) if ETROIT else (176, 142)
    centres = (972, 1190) if ETROIT else (700, 898, 1096)
    verre = matiere("verre allume", (.85, .87, .9), .35, lueur=(.90, .94, 1), force=.30, reflet=.2)
    vert, orange = matiere("vert", (.1, .6, .25), .3, lueur=(.12, .9, .35), force=3.2), matiere("ambre", (.8, .4, .05), .3, lueur=(1, .48, .06), force=3)
    for i, x in enumerate(centres):
        if i >= N:  # pas d'écran : la plaque qui ferme l'ouverture
            boite(((l - 14) * u, .0024, (h - 14) * u), tole_, .0010, T((X(x), -.0006, Z(110))), 3)
            continue
        q = T((X(x), -.0042, Z(110)))
        boite((l * u, .0096, h * u), cadre, .0032, q, 5)
        decoupe(coins_ronds((l - 16) * u, (h - 16) * u, .0026), .0004, verre, 0, q @ T((0, -.0050, 0)))
        PAPIERS.append(rectangle(q @ T((0, -.0052, 0)) @ R(90), (l - 16) * u, (h - 16) * u, 0))
    # les boutons : deux molettes et trois interrupteurs
    molettes, inters = (((1336, 74), (1336, 152)), ()) if ETROIT else (((1252, 74), (1252, 152)), ((1326, 58), (1326, 110), (1326, 162)))
    for k, (x, y) in enumerate(molettes):
        q = T((X(x), 0, Z(y)))
        tournee([(0, -.0010), (.0205, -.0010), (.0215, 0)], satin, q, 64)
        points, n = [], 144
        for y_, r_ in ((-.0010, .0158), (-.0150, .0150), (-.0165, .0138)):
            for i in range(n):
                t, strie = 2 * math.pi * i / n, .93 if i % 4 in (0, 1) else 1
                points.append((r_ * strie * math.cos(t), y_, r_ * strie * math.sin(t)))
        maille(points, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(2) for i in range(n)], noir).matrix_world = q
        tournee([(0, -.0172), (.0128, -.0172), (.0138, -.0164)], satin, q, 64)
        boite((.0018, .0010, .0090), orange, .0003, q @ R(0, (-38, 46)[k], 0) @ T((0, -.0174, .0078)), 2)
    for k, (x, y) in enumerate(inters):
        q = T((X(x), 0, Z(y)))
        boite((.0360, .0040, .0220), cadre, .0016, q, 4)
        boite((.0280, .0046, .0150), noir, .0012, q @ T((.0, -.0030, 0)) @ R(0, 0, 7 if k != 1 else -7), 4)
        tournee([(0, -.0042), (.0016, -.0040), (.0021, -.0024)], vert if k != 1 else orange, q @ T((-.0235, 0, 0)), 24)
    lampe((-.35, -.95, .80), (.22, 0, 0), .30, option("--lampe", 24), (1, .94, .86))
    lampe((1.0, -.9, .25), (.2, 0, 0), .5, 5, (.80, .88, 1))


# ---------- Panneaux au bord de la route, ou dans la cour de vente ----------
def dehors(image, tour, ciel, haut, ouverture=2.2):
    """Dehors, l'œil à 1,6 m du sol ; renvoie mètres par pixel (à 2,1 m), X, Z et la focale."""
    atelier(90 - 360 * option("--tour", tour), option("--ciel", ciel), image)
    d, angle = 2.1, math.radians(84)
    haut = math.tan(math.radians(option("--haut", haut))) * d
    camera((0, -d, 0), (0, 0, 0), angle, d, ouverture).shift_y = haut / d * L / 2 / math.tan(angle / 2) / L
    px = 2 * d * math.tan(angle / 2) / L
    sol = maille([(-60, .8, -1.6), (60, .8, -1.6), (60, 90, -1.6), (-60, 90, -1.6)], [(0, 1, 2, 3)], matiere("sol", (.3, .3, .29), .65))
    sol.is_shadow_catcher = True
    return px, lambda x: (x - L / 2) * px, lambda y: (H / 2 - y) * px + haut, L / 2 / math.tan(angle / 2)


def panneaux(places, l, h, px, X, Z, m, lisere=None):
    """Un panneau de tôle par papier, sur son poteau."""
    galva, creux = matiere("galva", (.56, .57, .58), .38, .9), matiere("creux", (.03, .03, .032), .8)
    boulon = matiere("boulon", (.62, .63, .64), .25, 1)
    for i, (cx, y1) in enumerate(places[:N]):
        r = random.Random(11 + i * 5)
        x = X(cx)
        pose = T((x, 0, Z(y1 + h / 2))) @ R(r.uniform(-1, 1), r.uniform(-.7, .7), r.uniform(-1.5, 1.5))
        for s_ in (-1, 1):
            poteau(x + s_ * l * px * .3, Z(H + 60), Z(y1 - 7), .011, galva, creux)
        decoupe(coins_ronds(l * px, h * px, .018), .0022, m, .0006, pose)
        if lisere:
            k = .007
            decoupe(coins_ronds(l * px - 2 * k, h * px - 2 * k, .013), .0004, lisere, 0, pose @ T((0, -.0012, 0)))
            decoupe(coins_ronds(l * px - 2 * k - .008, h * px - 2 * k - .008, .010), .0004, m, 0, pose @ T((0, -.0015, 0)))
        PAPIERS.append(rectangle(pose @ T((0, -.0023, 0)) @ R(90, 0, 0), l * px, h * px, .0002))
        for s_ in (-1, 1):
            for t_ in (1, -1):
                tournee([(0, -.0044), (.0034, -.0044), (.0042, -.0036), (.0042, 0), (.0072, 0), (.0072, .0008)], boulon, pose @ T((s_ * l * px * .3, -.0022, t_ * (h * px / 2 - .0105))), 24)


def route():
    px, X, Z, focale = dehors("autumn_road", .647, 1.35, -2.5)
    vert, lisere = matiere("vert", hexa("#0d5c39"), .4, vernis=.15), matiere("lisere", (.85, .86, .85), .4)
    if ETROIT:
        panneaux([(1010, 26), (1244, 24)], 222, 158, px, X, Z, vert, lisere)
    else:
        panneaux([(806, 26), (1020, 22), (1234, 27)], 200, 146, px, X, Z, vert, lisere)
    loin = option("--loin", 15.0)  # le camion de service, qui s'en va
    camion(T(((option("--place", 590 if ETROIT else 478) - L / 2) / focale * loin, loin, -1.6)) @ R(0, 0, option("--angle", -9)), "#e9e7e1", metaux(), nom=False)
    lampe((-1.0, -2.4, 1.9), (.75, 0, 0), 1.3, option("--lampe", 30), (1, .96, .9))


def cour():
    px, X, Z, focale = dehors("driving_school", .18, .95, -2.0)
    blanc = matiere("blanc", (.84, .85, .85), .34, vernis=.25)
    if ETROIT:
        panneaux([(1030, 24), (1254, 22)], 206, 166, px, X, Z, blanc)
    else:
        panneaux([(836, 24), (1040, 21), (1244, 25)], 186, 158, px, X, Z, blanc)
    for k, (x, loin) in enumerate(((800, 13), (1010, 15), (1250, 17)) if ETROIT else ((470, 13), (700, 15.5), (930, 18))):
        motorise(T(((x - L / 2) / focale * loin, loin, -1.6)) @ R(0, 0, option("--angle", 48)) @ T((0, VR_DEMI, 0)), DOSSIER)
    lampe((-1.0, -2.4, 1.9), (.75, 0, 0), 1.3, option("--lampe", 14), (1, .96, .9))


# ---------- Employés : le vestiaire, un casier par employé ----------
def peinture(nom, couleur):
    """Tôle peinte au four : un grain fin, des reflets inégaux, un peu d'usure."""
    m = matiere(nom, couleur, .36, .1, vernis=.12)
    a = m.node_tree
    b = a.nodes["Principled BSDF"].inputs
    pos = a.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    def bruit(echelle, detail=3):
        n = a.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = echelle, detail
        a.links.new(pos, n.inputs["Vector"])
        return n.outputs[0]
    def plage(sortie, de, vers):
        n = a.nodes.new("ShaderNodeMapRange")
        n.inputs[1].default_value, n.inputs[2].default_value, n.inputs[3].default_value, n.inputs[4].default_value = *de, *vers
        a.links.new(sortie, n.inputs[0])
        return n.outputs[0]
    a.links.new(plage(bruit(9, 6), (.3, .7), (.28, .50)), b["Roughness"])
    relief = a.nodes.new("ShaderNodeBump")
    relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = .10, .0006
    a.links.new(bruit(420, 2), relief.inputs["Height"])
    a.links.new(relief.outputs[0], b["Normal"])
    melange = a.nodes.new("ShaderNodeMix")
    melange.data_type = "RGBA"
    melange.inputs[6].default_value = (*[c * .82 for c in couleur], 1)
    melange.inputs[7].default_value = (*[min(1, c * 1.14) for c in couleur], 1)
    a.links.new(plage(bruit(5, 5), (.3, .7), (0, 1)), melange.inputs[0])
    a.links.new(melange.outputs[2], b["Base Color"])
    return m


def veste(pose, tissu, bande, dedans, fil, graine=4):
    """Une veste de sécurité sur son cintre : l'encolure en V, deux bretelles
    et deux bandes réfléchissantes, des plis qui s'ouvrent vers le bas."""
    r = random.Random(graine)
    plis = [(r.choice((3, 4, 5, 7, 9, 12, 15)), r.uniform(0, 6.28), r.uniform(.5, 1)) for _ in range(9)]
    n, k, long = 360, 150, .50
    demi = lambda z: .036 + .076 * min(1, z / .034) if z < .034 else .112 - .012 * math.sin(min(1, (z - .034) / .17) * math.pi) + .020 * max(0, z - .15)
    points, faces = [], []
    for j in range(k + 1):
        z = long * j / k
        d_, prof, ampli = demi(z), .022 + .030 * min(1, z / .05), .0085 * (.18 + min(1, z / .30))
        for i in range(n):
            a = 2 * math.pi * i / n
            pli = sum(f * math.sin(m_ * a + ph + 5 * z * (m_ % 3 - 1)) for m_, ph, f in plis) / 3 * ampli
            c, s_ = math.cos(a), math.sin(a)
            points.append(((d_ + pli * .5) * math.copysign(abs(c) ** .8, c), (prof + pli) * math.copysign(abs(s_) ** .75, s_), -z))
    centre = lambda j, i: points[j * n + i]
    o = maille(points, [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(k) for i in range(n)], tissu, True)
    for m_ in (bande, dedans, fil):
        o.data.materials.append(m_)
    for f in o.data.polygons:
        x, y, z = f.center
        z, x_ = -z, abs(x)
        v = .038 * (1 - z / .098)  # demi-largeur de l'encolure
        devant = y < 0
        if devant and z < .098 and x_ < v:
            f.material_index = 2
        elif devant and (z < .098 and x_ < v + .005 or z >= .098 and x_ < .0022):
            f.material_index = 3
        elif .122 < z < .156 or .25 < z < .285 or (.054 < x_ < .076 and z <= .122):
            f.material_index = 1
    o.matrix_world = pose


def vestiaire():
    atelier(option("--tour", 120), option("--ciel", .62))
    pxm, d = .00228, 3.3  # mètres par pixel aux portes, distance
    camera((option("--cam", 0.0), -d, .05), (0, 0, 0), 2 * math.atan(L / 2 * pxm / d), d - .02, 3.2)
    X = lambda x: (x - L / 2) * pxm
    Z = lambda y: (H / 2 - y) * pxm
    bleu = peinture("porte", hexa(option_texte("--porte", "#3f5f7d")))
    cadre = peinture("cadre", hexa(option_texte("--cadre", "#2f4a64")))
    dedans = matiere("dedans", hexa("#54718c"), .55)
    noir = matiere("noir", (.012, .013, .015), .7)
    chrome, laiton, acier = matiere("chrome", (.74, .75, .77), .16, 1), matiere("laiton", (.70, .50, .22), .3, 1), matiere("acier", (.5, .51, .53), .32, 1)
    aimant = matiere("aimant", (.02, .021, .024), .32, .2, vernis=.4)
    pas, x1, l, h, y1 = (172, 1118, 132, 168, 38) if ETROIT else (134, 880, 104, 148, 50)
    p = pas * pxm  # largeur d'un casier
    haut, bas, jeu = Z(8), Z(H + 160), .0045
    ouvert = -1  # le casier ouvert, juste à gauche des fiches
    xs = {i: X(x1 + i * pas) for i in range(-8, 5)}
    maille([(-4, .46, -2), (4, .46, -2), (4, .46, 2), (-4, .46, 2)], [(0, 1, 2, 3)], noir)
    boite((9, .5, .03), cadre, .004, T((0, .25, haut + .022)))  # le dessus
    for i, x in xs.items():
        r = random.Random(20 + i)
        # les montants, de chaque côté
        boite((.016, .46, haut - bas), cadre, .0015, T((x - p / 2, .235, (haut + bas) / 2)))
        if i == ouvert:
            continue
        porte = T((x, 0, (haut + bas) / 2)) @ R(0, 0, r.uniform(-.12, .12))
        boite((p - 2 * jeu - .006, .018, haut - bas - 2 * jeu), bleu, .0035, porte)
        # trois ouïes en haut : une lèvre pliée au-dessus d'une fente
        for j in range(3):
            z = Z((13 if ETROIT else 20) + j * (8 if ETROIT else 9.5))
            boite((p * .46, .002, .0060), noir, .0008, T((x, -.0092, z - .004)))
            boite((p * .48, .011, .0022), bleu, .0009, T((x, -.0128, z + .001)) @ R(38, 0, 0))
        # la poignée, à droite de la fiche : un creux et son loquet
        xp, zp = x + p / 2 - .021, Z(y1 + h * .46)
        decoupe(coins_ronds(.017, .080, .0075), .004, chrome, .0010, T((xp, -.0100, zp)))
        decoupe(coins_ronds(.0095, .058, .0045), .0012, noir, .0003, T((xp, -.0126, zp)))
        boite((.0075, .012, .030), chrome, .0022, T((xp, -.0150, zp + .006)))
        if i in (2, -3, -5):  # un cadenas
            anneau(.0085, .0018, acier, T((xp, -.0205, zp - .012)))
            boite((.026, .012, .024), laiton, .0028, T((xp, -.0215, zp - .031)))
    # le casier ouvert : une tablette, un thermos, des gants, une veste
    x = xs[ouvert]
    for dx in (-1, 1):
        boite((.002, .45, haut - bas), dedans, .0004, T((x + dx * (p / 2 - .009), .232, (haut + bas) / 2)))
    boite((p, .003, haut - bas), dedans, .0004, T((x, .452, (haut + bas) / 2)))
    zt = Z(108 if ETROIT else 104)
    boite((p - .018, .40, .012), dedans, .0015, T((x, .235, zt)))
    boite((p - .018, .004, .024), cadre, .0012, T((x, .036, zt - .005)))
    def pose_objet(nom, pose, garder=None):
        for o in modele(nom):
            if garder and not garder(o.name):
                bpy.data.objects.remove(o)
                continue
            o.matrix_world = pose @ (Matrix.Identity(4) if garder else o.matrix_basis.copy())
    pose_objet("plastic_thermos", T((x - .062, .15, zt + .006)) @ R(0, 0, 62) @ Matrix.Scale(.56, 4))
    pose_objet("garden_gloves_01", T((x + .056, .13, zt + .008)) @ R(0, 0, 14) @ Matrix.Scale(.52, 4))
    cylindre((x - p / 2, .12, zt - .048), (x + p / 2, .12, zt - .048), .0055, acier)
    tissus = [matiere("orange", hexa("#ee6a1f"), .85, reflet=.2), matiere("reflet", (.78, .79, .78), .34, .25), matiere("doublure", (.05, .055, .06), .9), matiere("lisere", hexa("#2a2d31"), .7)]
    zv = zt - .078
    veste(T((x + .004, .12, zv)) @ R(0, 0, 9), *tissus)
    # le cintre : la tige et son crochet
    cylindre((x + .004, .12, zv - .004), (x + .004, .12, zv + .018), .0022, acier)
    points_crochet = [(x + .004 + .010 * math.sin(a_), .12, zv + .028 - .010 * math.cos(a_)) for a_ in [math.radians(q_) for q_ in range(0, 230, 12)]]
    for u, w in zip(points_crochet, points_crochet[1:]):
        cylindre(u, w, .0022, acier, 12)
    # sa porte, ouverte vers la gauche
    g = x - p / 2 + .006
    porte = T((g, -.004, (haut + bas) / 2)) @ R(0, 0, option("--ouverte", -104)) @ T(((p - .012) / 2, 0, 0))
    boite((p - .016, .018, haut - bas - 2 * jeu), bleu, .0035, porte)
    for i in range(N):
        r = random.Random(40 + i * 3)
        q = T((xs[i] - .008, -.0100, Z(y1 + h / 2))) @ R(0, r.uniform(-.7, .7), 0) @ R(90, 0, 0)
        boite((l * pxm, h * pxm, .0010), papier(), .0004, q, 2)
        PAPIERS.append(rectangle(q, l * pxm, h * pxm, .0006))
        a = q @ T((0, h * pxm / 2 - .005, .0052))
        tournee([(0, -.0052), (.0125, -.0052), (.0135, -.0036), (.0135, .0030), (.0122, .0048), (0, .0048)][::-1], aimant, a @ R(90, 0, 0))
    lampe((-.9, -2.2, 1.5), (.45, 0, 0), .9, option("--lampe", 74), (1, .95, .88))
    lampe((2.2, -1.6, .5), (.5, 0, 0), .8, 10, (.80, .88, 1))
    lampe((x + .02, -1.1, .30), (x, .2, -.05), .25, option("--dedans", 5), (1, .94, .86))


# ---------- Vue d'ensemble : le tableau de bord, l'atelier (ou un lac) par le pare-brise ----------
def cuir(nom, couleur, echelle=1500, rugosite=.52, reflet=.45):
    """Un revêtement souple : le grain du cuir, un reflet doux."""
    m = matiere(nom, couleur, rugosite, reflet=reflet)
    a = m.node_tree
    grain = a.nodes.new("ShaderNodeTexVoronoi")
    grain.feature, grain.inputs["Scale"].default_value = "SMOOTH_F1", echelle
    a.links.new(a.nodes.new("ShaderNodeNewGeometry").outputs["Position"], grain.inputs["Vector"])
    relief = a.nodes.new("ShaderNodeBump")
    relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = .35, .0005
    a.links.new(grain.outputs[0], relief.inputs["Height"])
    a.links.new(relief.outputs[0], a.nodes["Principled BSDF"].inputs["Normal"])
    return m


def profil_x(points, m, x1, x2, n=40):
    """Une surface tendue de x1 à x2 : points (y, z) de son profil."""
    k = len(points)
    v = [(x1 + (x2 - x1) * i / n, y, z) for i in range(n + 1) for y, z in points]
    return maille(v, [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)], m, True)


def pare_brise(decor, vers, haut, champ, clarte, flou):
    """Ce qu'on voit par le pare-brise : une photo tirée du panorama (vers : où il
    regarde, en degrés ; haut : l'horizon, en pixels ; champ : degrés de large),
    un peu floue. Le panorama continue d'éclairer la scène."""
    import numpy as np

    source = bpy.data.images.load(os.path.join(OBJETS, decor + ".hdr"), check_existing=True)
    w, h = source.size
    tampon = np.empty(w * h * 4, dtype=np.float32)
    source.pixels.foreach_get(tampon)
    pano = tampon.reshape(h, w, 4)[::-1, :, :3]
    k = 2 * math.tan(math.radians(champ / 2)) / L
    x, y = np.meshgrid((np.arange(L * 2) + .5) / 2 - L / 2, (np.arange(H * 2) + .5) / 2 - haut)
    lon = np.arctan(x * k) + math.radians(vers)
    lat = np.arctan(-y * k * np.cos(np.arctan(x * k)))
    u, v = (lon / (2 * math.pi) % 1) * (w - 1), np.clip(.5 - lat / math.pi, 0, 1) * (h - 1)
    u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = (u - u0)[..., None], (v - v0)[..., None]
    u1, v1 = np.minimum(u0 + 1, w - 1), np.minimum(v0 + 1, h - 1)
    vue = (pano[v0, u0] * (1 - fu) + pano[v0, u1] * fu) * (1 - fv) + (pano[v1, u0] * (1 - fu) + pano[v1, u1] * fu) * fv
    vue = np.clip(vue * clarte, 0, 6)
    if flou:  # un léger flou, dans les deux sens
        t = np.arange(-int(flou * 6), int(flou * 6) + 1)
        g = np.exp(-(t / (flou * 2)) ** 2 / 2)
        for axe in (0, 1):
            vue = np.apply_along_axis(lambda c_: np.convolve(np.pad(c_, len(t) // 2, "edge"), g / g.sum(), "valid"), axe, vue)
    photo = bpy.data.images.new("pare-brise", L * 2, H * 2, float_buffer=True)
    photo.colorspace_settings.name = "Linear Rec.709"
    photo.pixels.foreach_set(np.dstack([vue, np.ones(vue.shape[:2])])[::-1].astype(np.float32).ravel())
    photo.pack()
    a = sc.world.node_tree
    texte, fond, melange, chemin = (a.nodes.new("ShaderNode" + n) for n in ("TexImage", "Background", "MixShader", "LightPath"))
    texte.image, texte.extension = photo, "EXTEND"
    a.links.new(a.nodes.new("ShaderNodeTexCoord").outputs["Window"], texte.inputs[0])
    a.links.new(texte.outputs[0], fond.inputs[0])
    a.links.new(chemin.outputs["Is Camera Ray"], melange.inputs[0])
    a.links.new(a.nodes["Background"].outputs[0], melange.inputs[1])
    a.links.new(fond.outputs[0], melange.inputs[2])
    a.links.new(melange.outputs[0], a.nodes["World Output"].inputs[0])


def bord():
    vr = SCENE.endswith("vr")
    pxm, d, horizon = .00062, .92, option("--horizon", 40)
    atelier(option("--tour", 60 if vr else 196), option("--ciel", .8 if vr else 1.0), "radkow_lake" if vr else "autoshop_01")
    Z = lambda y: (H / 2 - y) * pxm
    X = lambda x: (x - L / 2) * pxm
    if vr:  # le ciel éclaire moins bleu
        a = sc.world.node_tree
        gris = a.nodes.new("ShaderNodeHueSaturation")
        gris.inputs["Saturation"].default_value = .30
        a.links.new(next(n_ for n_ in a.nodes if n_.type == "TEX_ENVIRONMENT").outputs[0], gris.inputs["Color"])
        a.links.new(gris.outputs[0], a.nodes["Background"].inputs[0])
    pare_brise("radkow_lake" if vr else "autoshop_01", option("--vers", 190.0 if vr else 266.0), option("--horizon-vu", 60.0 if vr else 20.0), option("--champ", 92.0), option("--clarte", 1.0), option("--flou", 1.6))
    c = camera((0, -d, Z(horizon)), (0, 0, Z(horizon)), 2 * math.atan(L / 2 * pxm / d), d + .01, option("--fstop", 9.0))
    c.shift_y = -(H / 2 - horizon) / L
    noir = cuir("tableau", hexa("#121418"), 1500, .62, .22)
    casquette = cuir("casquette", hexa("#101216"), 1900, .58)
    platine = matiere("platine", (.010, .011, .013), .38, vernis=.25)
    fond = matiere("fond du cadran", (.006, .0065, .008), .55)
    moyeu = matiere("moyeu", (.010, .011, .014), .42, .2, vernis=.10)
    chrome = matiere("chrome", (.78, .79, .81), .13, 1)
    satin = matiere("satin", (.50, .51, .53), .28, 1)
    verre = matiere("ecran", (.004, .005, .008), .10, vernis=1, lueur=(.10, .17, .30), force=.035)
    fil = matiere("fil", hexa("#b98a34" if vr else "#e0701f"), .6)
    # le dessus et le devant du tableau de bord
    zt = Z(option("--dessus", 146))
    profil_x([(y + .034, z) for y, z in [(.95, zt + .004), (.45, zt + .008), (.16, zt + .004), (.075, zt), (.052, zt - .002), (.036, zt - .007), (.026, zt - .015), (.021, zt - .027), (.018, zt - .05), (.016, zt - .14)]], noir, -1.6, 1.6)
    # la moulure : aluminium brossé, ou noyer dans un VR
    if vr:
        moulure = matiere("noyer", (.3, .2, .1), .28, vernis=.7)
        a = moulure.node_tree
        image = a.nodes.new("ShaderNodeTexImage")
        dossier = os.path.join(OBJETS, "black_walnut_veneer_01")
        photo = next(os.path.join(r, f) for r, _, fs in os.walk(dossier) for f in fs if "diff" in f.lower())
        image.image = bpy.data.images.load(photo)
        image.projection, pos = "BOX", a.nodes.new("ShaderNodeNewGeometry")
        ech = a.nodes.new("ShaderNodeMapping")
        ech.inputs["Scale"].default_value, ech.inputs["Rotation"].default_value = (1.6, 1.6, 1.6), (0, math.radians(90), 0)
        a.links.new(pos.outputs["Position"], ech.inputs[0])
        a.links.new(ech.outputs[0], image.inputs[0])
        fonce = a.nodes.new("ShaderNodeHueSaturation")
        fonce.inputs["Value"].default_value, fonce.inputs["Saturation"].default_value = option("--bois", .30), 1.25
        a.links.new(image.outputs[0], fonce.inputs["Color"])
        a.links.new(fonce.outputs[0], a.nodes["Principled BSDF"].inputs["Base Color"])
    else:
        moulure = matiere("alu", (.52, .53, .55), .30, 1)
        a = moulure.node_tree
        brosse, ech = a.nodes.new("ShaderNodeTexNoise"), a.nodes.new("ShaderNodeMapping")
        brosse.inputs["Scale"].default_value = 1
        ech.inputs["Scale"].default_value = (6, 1, 4200)
        a.links.new(a.nodes.new("ShaderNodeNewGeometry").outputs["Position"], ech.inputs[0])
        a.links.new(ech.outputs[0], brosse.inputs["Vector"])
        relief = a.nodes.new("ShaderNodeBump")
        relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = .25, .0002
        a.links.new(brosse.outputs[0], relief.inputs["Height"])
        a.links.new(relief.outputs[0], a.nodes["Principled BSDF"].inputs["Normal"])
    zm1, zm2 = Z(182), Z(202)
    zc, hm = (zm1 + zm2) / 2, zm1 - zm2
    profil_x([(y + .034, z) for y, z in [(.020, zm1)] + [(.0125 - .0045 * math.sin(math.pi * i / 10), zm1 - hm * i / 10) for i in range(11)] + [(.020, zm2)]], moulure, -1.6, 1.6, 2)
    for z in (zm1 + .0004, zm2 - .0004):
        cylindre((-1.6, .0458, z), (1.6, .0458, z), .0009, chrome, 12)
    # la casquette des cadrans : un contour en arche, sa lèvre surpiquée
    g, dr, haut = (893, 1322, 7) if ETROIT else (698, 1252, 7)
    base, cx, demi = 236, (g + dr) / 2, (dr - g) / 2
    lisse, n = option("--arche", 5.5 if ETROIT else 3.8), 180
    def contour(dedans):
        pts = []
        for i in range(n + 1):
            t = math.pi * (1 - i / n)
            u, w = math.cos(t), math.sin(t)
            pts.append((X(cx) + (demi * pxm - dedans) * math.copysign(abs(u) ** (2 / lisse), u), Z(base) + ((base - haut) * pxm - dedans) * abs(w) ** (2 / lisse)))
        return pts
    ep = .0088  # épaisseur de la lèvre
    coupe = [(0, .50), (0, .06), (0, .0), (0, -.030)]
    coupe += [(ep / 2 - ep / 2 * math.cos(math.pi * i / 10), -.030 - .0034 * math.sin(math.pi * i / 10)) for i in range(1, 11)]
    coupe += [(ep, -.022), (ep + .0004, .0), (ep + .0006, .030)]
    couches = [[(x, y, z) for x, z in contour(e)] for e, y in coupe]
    m = n + 1
    maille([p for c_ in couches for p in c_], [(j * m + i, (j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1) for j in range(len(couches) - 1) for i in range(n)], casquette, True)
    interieur = contour(ep - .001)
    decoupe(interieur[::-1], .004, platine, 0, T((0, .031, 0)))
    # la surpiqûre, un point tous les 5 mm
    fin = contour(ep * .5)
    reste, pas = 0, .0050
    for (x1, z1), (x2, z2) in zip(fin, fin[1:]):
        l = math.hypot(x2 - x1, z2 - z1)
        while reste < l:
            u, v = reste / l, min(1, (reste + .0030) / l) if l > .003 else 1
            ax, az = (x2 - x1) / l, (z2 - z1) / l
            px_, pz_ = x1 + (x2 - x1) * u, z1 + (z2 - z1) * u
            cylindre((px_, -.0336, pz_), (px_ + ax * .0031, -.0336, pz_ + az * .0031), .00042, fil, 8)
            reste += pas
        reste -= l
    def cadran(nom, xc, yc, r, y=0.0):
        """Un compteur : la lunette chromée, la cuvette noire, le moyeu qui porte le chiffre."""
        R0, q = r * pxm, T((X(xc), y, Z(yc)))
        tournee([(R0, .030), (R0, -.004), (R0 - .0006, -.0062), (R0 - .0018, -.0072), (R0 - .0032, -.0066), (R0 - .0040, -.0046)], chrome, q, 96)
        tournee([(R0 - .0040, -.0046), (R0 - .0048, .004), (R0 - .0062, .0178), (R0 - .0070, .0186)], fond, q, 96)
        tournee([(R0 - .0068, .0184), (0, .0184)], fond, q, 96)
        rm = R0 * .56
        tournee([(rm + .0008, .0184), (rm + .0006, .0098), (rm, .0088)], satin, q, 96)
        tournee([(rm, .0088), (rm - .0009, .0086), (rm - .0014, .0092), (0, .0092)], moyeu, q, 96)
        ECRANS[nom] = rectangle(q @ T((0, .0183, 0)) @ R(90), 2 * R0, 2 * R0, 0)
        ECRANS[nom + "-centre"] = rectangle(q @ T((0, .0090, 0)) @ R(90), 2 * rm, 2 * rm, 0)
    if ETROIT:
        cadran("revenus", 1008, 121, 87)
        ex, el, eh = 1207, 172, 142
    else:
        cadran("revenus", 801, 119, 85)
        cadran("atelier", 1149, 119, 85)
        ex, el, eh = 975, 162, 138
    q = T((X(ex), .024, Z(120)))
    decoupe(coins_ronds(el * pxm + .0036, eh * pxm + .0036, .0085), .010, satin, .0012, q)
    decoupe(coins_ronds(el * pxm, eh * pxm, .0070), .010, verre, .0006, q @ T((0, -.0008, 0)))
    ECRANS["voyants"] = rectangle(q @ T((0, -.0060, 0)) @ R(90), el * pxm, eh * pxm, 0)
    if not ETROIT:  # la jauge de réserve, dans son propre boîtier sur le tableau
        xr, yr, rr = 1315, 92, 49
        R1, q = rr * pxm, T((X(xr), -.004, Z(yr)))
        tournee([(R1 * .72, .085), (R1 + .0030, .045), (R1 + .0062, .010), (R1 + .0064, -.008), (R1 + .0052, -.0125), (R1 + .0030, -.0140), (R1 + .0006, -.0125), (R1, -.006)], casquette, q, 96)
        tournee([(.022, .0), (.0215, .012), (.024, .024), (.034, .040)], casquette, T((X(xr), .046, Z(yr) - R1 + .010)) @ R(-90), 64)
        cadran("reserve", xr, yr, rr, -.004)
    if vr:  # le motorisé d'un client, au bord du lac : ses roues sont cachées par le tableau
        loin, ech = option("--loin", 62.0), d / pxm
        yv, zv = loin - d, Z(horizon) - (option("--pied", 98.0) - horizon) * loin / ech
        motorise(T(((option("--place", (752.0 if ETROIT else 474.0)) - L / 2) * loin / ech, yv, zv)) @ R(0, 0, option("--angle", 28.0)), DOSSIER)
    lampe((-.7, -1.2, .9), (X(975), 0, 0), .5, option("--lampe", 5), (1, .96, .90))
    lampe((X(1000), -.35, .55), (X(975), .01, Z(110)), .35, option("--dessus-lampe", 1.2), (.86, .93, 1))


# ---------- Horodateur : l'horloge à pointer et le râtelier des cartes ----------
def salle(image, gauche):
    """Derrière la porte : le motorisé dans la grande salle (fond des Bons VR)."""
    import numpy as np
    from PIL import Image, ImageFilter

    photo = Image.open(image).convert("RGB")
    k = photo.width / (L + 40)
    photo = photo.crop((int(gauche * k), 0, int((gauche + L) * k), photo.height)).resize((L * 2, H * 2)).filter(ImageFilter.GaussianBlur(option("--flou", 2.2)))
    vue = (np.asarray(photo, dtype=np.float32) / 255) ** 2.2 * option("--clarte", .9)
    return vue


def fond_plat(vue):
    import numpy as np

    photo = bpy.data.images.new("derriere", L * 2, H * 2, float_buffer=True)
    photo.colorspace_settings.name = "Linear Rec.709"
    photo.pixels.foreach_set(np.dstack([vue, np.ones(vue.shape[:2])])[::-1].astype(np.float32).ravel())
    photo.pack()
    a = sc.world.node_tree
    texte, fond, melange, chemin = (a.nodes.new("ShaderNode" + n) for n in ("TexImage", "Background", "MixShader", "LightPath"))
    texte.image, texte.extension = photo, "EXTEND"
    a.links.new(a.nodes.new("ShaderNodeTexCoord").outputs["Window"], texte.inputs[0])
    a.links.new(texte.outputs[0], fond.inputs[0])
    a.links.new(chemin.outputs["Is Camera Ray"], melange.inputs[0])
    a.links.new(a.nodes["Background"].outputs[0], melange.inputs[1])
    a.links.new(fond.outputs[0], melange.inputs[2])
    a.links.new(melange.outputs[0], a.nodes["World Output"].inputs[0])


def bloc_peint(nom, couleur):
    """Bloc de béton peint : un relief grenu et des creux sous la peinture."""
    m = peinture(nom, couleur)
    a = m.node_tree
    b = a.nodes["Principled BSDF"].inputs
    b["Metallic"].default_value, b["Coat Weight"].default_value = 0, .05
    pos = a.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    gros, fin, somme, relief = a.nodes.new("ShaderNodeTexNoise"), a.nodes.new("ShaderNodeTexVoronoi"), a.nodes.new("ShaderNodeMath"), a.nodes.new("ShaderNodeBump")
    gros.inputs["Scale"].default_value, gros.inputs["Detail"].default_value, fin.inputs["Scale"].default_value = 160, 8, 260
    for n in (gros, fin):
        a.links.new(pos, n.inputs["Vector"])
    somme.operation = "MULTIPLY_ADD"
    somme.inputs[1].default_value = .55
    a.links.new(fin.outputs[0], somme.inputs[0])
    a.links.new(gros.outputs[0], somme.inputs[2])
    relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = .55, .0022
    a.links.new(somme.outputs[0], relief.inputs["Height"])
    a.links.new(relief.outputs[0], b["Normal"])
    return m


def martelee(nom, couleur):
    """Peinture martelée des vieux boîtiers d'atelier."""
    m = matiere(nom, couleur, .34, .35, vernis=.25)
    a = m.node_tree
    grain, relief = a.nodes.new("ShaderNodeTexVoronoi"), a.nodes.new("ShaderNodeBump")
    grain.feature, grain.inputs["Scale"].default_value = "SMOOTH_F1", 330
    a.links.new(a.nodes.new("ShaderNodeNewGeometry").outputs["Position"], grain.inputs["Vector"])
    relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = .30, .0009
    a.links.new(grain.outputs[0], relief.inputs["Height"])
    a.links.new(relief.outputs[0], a.nodes["Principled BSDF"].inputs["Normal"])
    return m


def pointeuse():
    vr = SCENE.endswith("vr")
    pxm, d = .0015, 2.6  # mètres par pixel au mur, distance
    atelier(option("--tour", 150), option("--ciel", .62))
    if vr:
        fond_plat(salle(os.path.join(OBJETS, "fond-vr-100.png"), option("--gauche", 60 if ETROIT else 306)))
    else:
        pare_brise("autoshop_01", option("--vers", 324.6), option("--horizon-vu", 74.0), option("--champ", 101.0), option("--clarte", .85), option("--flou", 1.6))
    camera((0, -d, 0), (0, 0, 0), 2 * math.atan(L / 2 * pxm / d), d - .05, 5.6)

    def P(x, y, avance=0):  # le point qui se voit au pixel (x, y), avancé devant le mur
        k = pxm * (d - avance) / d
        return ((x - L / 2) * k, -avance, (H / 2 - y) * k)
    taille = lambda px, avance=0: px * pxm * (d - avance) / d
    mur = bloc_peint("mur", hexa(option_texte("--mur", "#8d979d")))
    joint = matiere("joint", hexa(option_texte("--mur", "#8d979d")), .8)
    boitier = martelee("boitier", hexa(option_texte("--boitier", "#2c3138")))
    plaque = martelee("plaque", hexa("#1d2126"))
    email = matiere("email", (.83, .83, .81), .30, vernis=.7)
    chrome, acier = matiere("chrome", (.76, .77, .79), .13, 1), matiere("acier", (.55, .56, .58), .30, 1)
    noir = matiere("noir", (.010, .011, .013), .6)
    ratelier = peinture("ratelier", hexa(option_texte("--ratelier", "#39424c")))
    fond = matiere("fond", (.018, .021, .026), .75)
    laiton = matiere("laiton", (.72, .52, .24), .28, 1)
    verte = matiere("verte", (.02, .3, .08), .3, lueur=(.15, 1, .35), force=6)
    if ETROIT:
        bord_mur, xh, x1, pas, l = 884, 1000, 1172, 134, 120
    else:
        bord_mur, xh, x1, pas, l = 614, 727, 904, 132, 112
    # le mur : des blocs de 39 x 19 cm, en quinconce, leurs joints en creux
    xm = P(bord_mur, 0)[0]
    maille([(xm + .004, .0042, -1), (4, .0042, -1), (4, .0042, 1), (xm + .004, .0042, 1)], [(0, 1, 2, 3)], joint)
    for r in range(-3, 4):
        for c in range(-1, 9):
            x = xm + (c + (.5 if r % 2 else 0)) * .400 + .195
            g, dr = max(x - .195, xm), x + .195
            if dr - g > .02:
                boite((dr - g, .06, .190), mur, .0060, T(((g + dr) / 2, .030, .078 + r * .200)), 3)
    # l'embrasure de la porte : un cadre d'acier peint
    for dx, larg, av in ((-.006, .052, .016), (-.036, .016, .030)):
        boite((larg, .10, 2), peinture("cadre", hexa("#3a4149")), .004, T((xm + dx, .05 - av, 0)))
    # l'horloge : le boîtier, son devant, le cadran
    e = .105
    x, _, z = P(xh, 111, e)
    boite((taille(168, e), e, taille(206, e)), boitier, .0150, T((x, -e / 2, z)), 8)
    xb, _, zb = P(xh, 73, e + .004)
    q, R0 = T((xb, -e, zb)), taille(60, e)
    tournee([(R0 + .0030, .002), (R0 + .0030, -.0050), (R0 + .0016, -.0090), (R0 - .0012, -.0104), (R0 - .0040, -.0088), (R0 - .0052, -.0040)], chrome, q, 128)
    tournee([(R0 - .0052, -.0040), (R0 - .0060, -.0012), (R0 - .0062, -.0008), (0, -.0008)], email, q, 128)
    ECRANS["cadran"] = rectangle(q @ T((0, -.0008, 0)) @ R(90), 2 * R0, 2 * R0, 0)
    # la carte dans la fente, son guide de chrome dessous
    av = e + .010
    xg, _, zg = P(xh, 201, av)
    boite((taille(118, av), .030, taille(17, av)), acier, .0042, T((xg, -e - .004, zg)), 6)
    boite((taille(104, av), .012, taille(5, av)), noir, .001, T((xg, -e - .008, P(xh, 193.5, av)[2])))
    hc, yc = 70, 168
    k = T(P(xh, yc, e + .006)) @ R(0, .8, 0) @ R(94, 0, 0)
    boite((taille(98, e), taille(hc, e), .0009), papier(), .0003, k, 2)
    ECRANS["carte"] = rectangle(k, taille(98, e), taille(62, e), .0006)
    ECRANS["carte"] = [p + Vector((0, 0, taille(4, e))) for p in ECRANS["carte"]]
    # un voyant, une serrure, quatre vis
    for vx, vy in ((-73, -92), (73, -92), (-73, 92), (73, 92)):
        px_, _, pz_ = P(xh + vx, 111 + vy, e)
        tournee([(0, -.0012), (.0030, -.0010), (.0036, 0)], acier, T((px_, -e, pz_)), 24)
    xv, _, zv = P(xh - 66, 124, e)
    tournee([(0, -.0030), (.0026, -.0022), (.0034, 0)], verte, T((xv, -e, zv)), 24)
    xv, _, zv = P(xh + 66, 124, e)
    tournee([(0, -.0040), (.0052, -.0040), (.0062, -.0028), (.0062, 0)], laiton, T((xv, -e, zv)), 32)
    boite((.0014, .001, .0062), noir, .0002, T((xv, -e - .0042, zv)), 1)
    # le râtelier : un dos, des montants, une poche par carte
    n = 2 if ETROIT else 4
    g, dr = x1 - pas / 2 - 6, x1 + (n - .5) * pas + 6
    a = P(g, 10, .004), P(dr, 214, .004)
    boite((a[1][0] - a[0][0], .008, a[0][2] - a[1][2]), fond, .001, T(((a[0][0] + a[1][0]) / 2, -.004, (a[0][2] + a[1][2]) / 2)))
    pr = .040
    for i in range(n + 1):
        cx, _, cz = P(x1 + (i - .5) * pas, 112, pr)
        boite((.0085, pr, taille(208, pr)), ratelier, .0018, T((cx, -pr / 2, cz)))
    for yb in (215,):
        cx, _, cz = P((g + dr) / 2, yb, pr)
        boite((taille(dr - g, pr), pr, .0085), ratelier, .0018, T((cx, -pr / 2, cz)))
    for i in range(n):
        cx, _, cz = P(x1 + i * pas, 199, pr)
        larg = taille(pas, pr) - .0085
        boite((larg, .0024, taille(30, pr)), ratelier, .0010, T((cx, -pr + .003, cz)))
        cz = P(0, 184, pr)[2]
        cylindre((cx - larg / 2, -pr + .003, cz), (cx + larg / 2, -pr + .003, cz), .0034, ratelier, 20)
        boite((taille(92, pr), .0024, taille(23, pr)), acier, .0012, T((cx, -pr + .0012, P(0, 200, pr)[2])))
        etiquette = T((cx, -pr + .0006, P(0, 200, pr)[2]))
        boite((taille(86, pr), .0024, taille(17.5, pr)), papier(), .0004, etiquette)
        ECRANS[f"nom{i}"] = rectangle(etiquette @ T((0, -.0013, 0)) @ R(90), taille(86, pr), taille(17.5, pr), 0)
        for s_ in (-1, 1):
            tournee([(0, -.0014), (.0020, -.0011), (.0027, 0)], acier, T((cx + s_ * larg * .465, -pr + .0018, P(0, 200, pr)[2])), 20)
        if i >= N:
            continue
        r = random.Random(60 + i * 3)
        q = T(P(x1 + i * pas + r.uniform(-1.5, 1.5), 108, .022)) @ R(0, r.uniform(-.9, .9), 0) @ R(92.5, 0, 0)
        lm, hm = taille(l, .022), taille(178, .022)
        boite((lm, hm, .0009), papier(), .0004, q, 2)
        visible = taille(160, .022)
        PAPIERS.append([p for p in rectangle(q @ T((0, (hm - visible) / 2, 0)), lm, visible, .0006)])
    lampe((-1.1, -1.9, 1.5), (.25, 0, 0), .55, option("--lampe", 62), (1, .95, .88))
    lampe((1.9, -1.5, .4), (.4, 0, 0), .7, 8, (.80, .88, 1))


# ---------- Feuilles de temps : le sous-main, les feuilles de l'équipe et l'étampe ----------
def feuilles_temps():
    vr = SCENE.endswith("vr")
    bureau(option("--ciel", 200))
    u = METRES_PAR_PIXEL
    X = lambda x: (x - L / 2) * u
    Y = lambda y: (H / 2 - y) * u / math.sin(ELEVATION)
    peau = cuir("sous-main", hexa(option_texte("--cuir", "#1f3a34")), 900, .56, .4)
    # le sous-main de cuir, du bord gauche jusqu'à l'étampe, posé sur le noyer
    droite, haut, bas, ep = X(1238 if ETROIT else 1206), Y(9), Y(214), .0042
    larg, haute = droite + 2.2, haut - bas
    boite((larg, haute, ep), peau, .0019, T((droite - larg / 2, (haut + bas) / 2, ep / 2)), 5)
    fil = matiere("fil", hexa("#c9a565"), .7)
    def couture(p1, p2, pas=.0068):
        p1, p2 = Vector(p1), Vector(p2)
        n = int((p2 - p1).length / pas)
        for i in range(n):
            a, b = p1.lerp(p2, (i + .16) / n), p1.lerp(p2, (i + .84) / n)
            cylindre(a, b, .00062, fil, 8)
    r_ = .0085
    couture((X(-10), haut - r_, ep), (droite - r_, haut - r_, ep))
    couture((X(-10), bas + r_, ep), (droite - r_, bas + r_, ep))
    couture((droite - r_, bas + r_, ep), (droite - r_, haut - r_, ep))
    # les feuilles : une par employé
    l, h = 121 * u, 166 * u / math.sin(ELEVATION)
    places = [(1022, 111, -1.3), (1154, 109, .9)] if ETROIT else [(716, 111, -1.3), (846, 109, .9), (976, 112, -.7), (1106, 110, 1.4)]
    for i, (x, y, rz) in enumerate(places[:N]):
        r = random.Random(40 + i)
        feuille(l, h, poser(x + 2.5, y + 2, rz + r.uniform(1, 1.8), ep + .0004), 0, i * 7 + 1)
        PAPIERS.append(feuille(l, h, poser(x, y, rz, ep + .0016), .004, i + 3))
    # l'étampe : le manche de bois tourné, la bague, le bloc et son caoutchouc
    bois = matiere("manche", hexa("#8a4a22"), .32, vernis=.55)
    a = bois.node_tree
    veine = a.nodes.new("ShaderNodeTexNoise")
    veine.inputs["Scale"].default_value, veine.inputs["Detail"].default_value = 14, 6
    sens = a.nodes.new("ShaderNodeMapping")
    sens.inputs["Scale"].default_value = (22, 2.2, 22)
    a.links.new(a.nodes.new("ShaderNodeTexCoord").outputs["Object"], sens.inputs[0])
    a.links.new(sens.outputs[0], veine.inputs[0])
    rampe = a.nodes.new("ShaderNodeValToRGB")
    rampe.color_ramp.elements[0].color, rampe.color_ramp.elements[1].color = (*hexa("#5b2c12"), 1), (*hexa("#b06a35"), 1)
    rampe.color_ramp.elements[0].position, rampe.color_ramp.elements[1].position = .3, .72
    a.links.new(veine.outputs[0], rampe.inputs[0])
    a.links.new(rampe.outputs[0], a.nodes["Principled BSDF"].inputs["Base Color"])
    laiton, noir = matiere("laiton", (.78, .57, .26), .24, 1), matiere("noir", (.015, .016, .018), .5)
    rouge = matiere("caoutchouc", hexa("#7d231d"), .6)
    # couchée sur le côté : l'axe du manche dans le plan de la table
    g = 1.42
    q = poser(1310 if ETROIT else 1292, 152 if vr else 146, 34, .0168 * g) @ Matrix.Scale(g, 4)
    profil = [(0, .052), (.006, .0515), (.0115, .049), (.0145, .043), (.0150, .036), (.0132, .028), (.0098, .020), (.0078, .012), (.0076, .004), (.0092, -.002), (.0110, -.006), (0, -.006)]
    tournee(profil, bois, q, 64)
    tournee([(0, -.0055), (.0112, -.0058), (.0118, -.0068), (.0118, -.0112), (.0112, -.0122), (0, -.0122)], laiton, q, 64)
    boite((.054, .0125, .024), bois, .0022, q @ T((0, -.0184, 0)), 5)
    boite((.0545, .0022, .0245), noir, .0006, q @ T((0, -.0257, 0)), 2)
    boite((.052, .0028, .0222), rouge, .0005, q @ T((0, -.0281, 0)), 2)
    if vr:  # le motorisé des autres images, en miniature, sur son socle incliné
        petit = .84 if ETROIT else 1
        dossier, k, pente = tempfile.mkdtemp(), petit * .172 / VR_LONG, option("--pente", 32)
        base, a_, long = poser(1307 if ETROIT else 1291, 64, option("--tourne", 3)), petit * .029, petit * .094
        montee = 2 * a_ * math.tan(math.radians(pente))
        coin = maille([(sx * long, y, z) for sx in (-1, 1) for y, z in ((-a_, 0), (a_, 0), (a_, .004), (-a_, montee + .004))],
                      [(0, 1, 2, 3), (4, 7, 6, 5), (0, 3, 7, 4), (3, 2, 6, 7), (1, 5, 6, 2)], matiere("socle", hexa("#2a1a12"), .3, vernis=.5))
        coin.matrix_world = base
        arete = coin.modifiers.new("arrondi", "BEVEL")
        arete.width, arete.segments = .0012, 3
        motorise(base @ T((0, 0, montee / 2 + .004)) @ R(-pente) @ Matrix.Scale(k, 4) @ T((-VR_LONG / 2, 0, 0)), dossier)
        lampe((X(1307 if ETROIT else 1290) - .1, -1.0, .75), (X(1307 if ETROIT else 1290), .06, .03), .22, option("--devant", 5.0), (1, .95, .88))
    else:  # le tampon encreur, dans sa boîte de métal ouverte
        e = poser(1309 if ETROIT else 1290, 44, -8, .0055) @ Matrix.Scale(1.0 if ETROIT else 1.12, 4)
        boite((.098, .062, .011), matiere("boite", (.02, .024, .03), .3, .6, vernis=.4), .0035, e, 5)
        boite((.086, .050, .0012), matiere("feutre", hexa(option_texte("--encre", "#1d2f63")), .95, reflet=.1), .0006, e @ T((0, 0, .0058)), 2)
        boite((.090, .054, .0008), matiere("rebord", (.55, .56, .58), .3, 1), .0004, e @ T((0, 0, .0053)), 2)
    for o in modele("digital_wrist_watch"):
        o.matrix_world = poser(916 if ETROIT else 598, 104, -14, ep) @ Matrix.Scale(1.22, 4) @ o.matrix_world


if SCENE == "fond-vr":
    fond_vr()
    sys.exit()


# ---------- Paie : le coffre-fort ouvert, une enveloppe de paie par employé ----------
PHOTO_MOTORISE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "bandeaux", "calendrier-vr-large-0.webp")


def noyer(valeur=.3):
    """Le noyer des bureaux, un peu plus foncé que nature."""
    nom = "black_walnut_veneer_01"
    with bpy.data.libraries.load(os.path.join(OBJETS, nom, f"{nom}.blend")) as (source, voulu):
        voulu.materials = source.materials
    bois = next(m for m in voulu.materials if m and m.name.startswith(nom[:8]))
    arbre = bois.node_tree
    base = next(n for n in arbre.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
    teinte = arbre.nodes.new("ShaderNodeHueSaturation")
    teinte.inputs["Hue"].default_value, teinte.inputs["Saturation"].default_value, teinte.inputs["Value"].default_value = .49, 1.25, valeur
    arbre.links.new(base.links[0].from_socket, teinte.inputs["Color"])
    arbre.links.new(teinte.outputs[0], base)
    return bois


def panneau(x1, x2, y, z1, z2, bois, decale=0):
    """Une planche debout, son fil vertical."""
    o = maille([(x1, y, z1), (x2, y, z1), (x2, y, z2), (x1, y, z2)], [(0, 1, 2, 3)], bois)
    uv = o.data.uv_layers.new(name="UVMap")
    for i, (x, z) in enumerate(((x1, z1), (x2, z1), (x2, z2), (x1, z2))):
        uv.data[i].uv = (z * .9 + .31 + decale, x * .9 + .2 + decale * 1.7)
    return o


def coffre():
    # en pixels de l'image : la porte et la niche ; à l'étroite, le coffre se
    # referme sur deux enveloppes
    vr = SCENE.endswith("vr")
    g, g2, dr = (821, 945, 1212) if ETROIT else (552, 676, 1186)
    pxm, d = .0015, 2.6
    atelier(option("--tour", 150), option("--ciel", .42))
    camera((0, -d, 0), (0, 0, 0), 2 * math.atan(L / 2 * pxm / d), d - .02, 5.6)

    def P(x, y, avance=0):
        k = pxm * (d - avance) / d
        return ((x - L / 2) * k, -avance, (H / 2 - y) * k)
    taille = lambda px, avance=0: px * pxm * (d - avance) / d

    def bloc(x1, y1, x2, y2, avant, arriere, m, rayon=.002, seg=4):  # un bloc vu du pixel (x1, y1) au pixel (x2, y2)
        a, b = P(x1, y1, avant), P(x2, y2, avant)
        boite((b[0] - a[0], avant - arriere, a[2] - b[2]), m, rayon, T(((a[0] + b[0]) / 2, -(avant + arriere) / 2, (a[2] + b[2]) / 2)), seg)
    acier_peint = martelee("coffre", hexa(option_texte("--coffre", "#262c34")))
    dedans = matiere("dedans", hexa(option_texte("--dedans", "#3b434e")), .85, reflet=.2)
    laiton, chrome = matiere("laiton", (.80, .58, .25), .20, 1), matiere("chrome", (.76, .77, .79), .13, 1)
    noir, blanc = matiere("noir", (.012, .013, .015), .35, vernis=.5), matiere("blanc", (.85, .84, .80), .5)
    acier = matiere("acier", (.50, .52, .55), .32, 1)
    # le mur : des planches de noyer debout, une rainure entre chacune
    bois = noyer(option("--noyer", .17))
    for i in range(-8, 9):
        a, b = i * .205 + .06, (i + 1) * .205 + .06
        for x1, x2 in ((a + .0016, min(b - .0016, P(g + 8, 0)[0])), (max(a + .0016, P(dr + 4, 0)[0]), b - .0016)):  # le coffre est encastré
            if x2 > x1:
                panneau(x1, x2, 0, -.4, .4, bois, (i * .37) % 1)
    for x1, x2 in ((-2, P(g + 8, 0)[0]), (P(dr + 4, 0)[0], 2)):
        maille([(x1, .004, -.4), (x2, .004, -.4), (x2, .004, .4), (x1, .004, .4)], [(0, 1, 2, 3)], matiere("rainure", (.008, .006, .005), .9))
    # le corps du coffre : son cadre, puis la niche
    for x1, y1, x2, y2 in ((g - 14, -12, dr + 12, 11), (g - 14, 209, dr + 12, 232), (g - 14, 5, g - 2, 215), (g2 - 8, 5, g2 + 3, 215), (dr - 1, 5, dr + 12, 215)):
        bloc(x1, y1, x2, y2, .020, -.03, acier_peint, .003)
    fond = .24
    a, b = P(g2 - 6, 0), P(dr + 8, 0)
    maille([(a[0], fond, -.3), (b[0], fond, -.3), (b[0], fond, .3), (a[0], fond, .3)], [(0, 1, 2, 3)], dedans)
    for x in (a[0], b[0]):
        maille([(x, 0, -.3), (x, fond, -.3), (x, fond, .3), (x, 0, .3)], [(0, 1, 2, 3)], dedans)
    for y in (4, 212):
        z = P(0, y)[2]
        maille([(a[0], -.01, z), (b[0], -.01, z), (b[0], fond, z), (a[0], fond, z)], [(0, 1, 2, 3)], dedans)
    # la porte fermée, son filet d'or, le cadran et le volant
    av = .030
    bloc(g, 13, g2 - 10, 207, av, -.02, acier_peint, .006, 6)
    f = (g + 9, 22, g2 - 19, 198)
    for x1, y1, x2, y2 in ((f[0], f[1], f[2], f[1] + 1.4), (f[0], f[3] - 1.4, f[2], f[3]), (f[0], f[1], f[0] + 1.4, f[3]), (f[2] - 1.4, f[1], f[2], f[3])):
        bloc(x1, y1, x2, y2, av + .0009, av - .002, laiton, .0002, 1)
    xc = (g + g2 - 10) / 2
    q = T(P(xc, 60, av))
    r = taille(26, av)
    tournee([(r + .004, .002), (r + .004, -.004), (r + .0015, -.0075), (r - .001, -.0080), (r - .002, -.0070)], laiton, q, 96)
    tournee([(r - .002, -.0070), (r * .52, -.0090), (0, -.0090)], noir, q, 96)
    for i in range(50):
        long_ = .0068 if i % 5 == 0 else .0038
        boite((.0008 if i % 5 else .0012, .0006, long_), blanc, .0001, q @ R(0, i * 7.2, 0) @ T((0, -.0082, r - .0035 - long_ / 2)), 1)
    tournee([(r * .50, -.008), (r * .50, -.0200), (r * .44, -.0240), (0, -.0246)], chrome, q, 40)
    for i in range(20):
        boite((.0016, .0130, .0016), chrome, .0006, q @ R(0, i * 18, 0) @ T((0, -.0140, r * .50)), 2)
    boite((.0016, .0006, r * .3), noir, .0002, q @ R(0, -38, 0) @ T((0, -.0246, r * .22)), 1)
    q = T(P(xc, 147, av)) @ R(0, 11, 0)
    r = taille(31, av)
    tournee([(.012, .002), (.012, -.012), (.0085, -.016), (.0085, -.034), (.0125, -.036), (.0135, -.042), (.0095, -.050), (0, -.052)], laiton, q, 48)
    tore = .0042
    tournee([(r + tore * math.cos(t * math.pi / 8), -.042 + tore * math.sin(t * math.pi / 8)) for t in range(17)], laiton, q, 96)
    for i in range(5):
        k = q @ R(0, i * 72, 0)
        cylindre(k @ Vector((0, -.042, .006)), k @ Vector((0, -.042, r + .013)), .0030, laiton, 20)
        pommeau = k @ T((0, -.042, r + .015)) @ R(90)
        tournee([(0, -.0088), (.0040, -.0076), (.0064, -.0030), (.0062, .0020), (.0036, .0066), (0, .0070)], laiton, pommeau, 24)
    # les enveloppes, debout sur la tablette, le rabat en haut
    manille = matiere("manille", hexa(option_texte("--manille", "#dcb878")), .72, reflet=.25)
    a_ = manille.node_tree
    grain, melange = a_.nodes.new("ShaderNodeTexNoise"), a_.nodes.new("ShaderNodeValToRGB")
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 420, 8
    c1, c2 = hexa(option_texte("--manille", "#dcb878")), hexa("#cda565")
    melange.color_ramp.elements[0].color, melange.color_ramp.elements[1].color = (*c2, 1), (*c1, 1)
    melange.color_ramp.elements[0].position, melange.color_ramp.elements[1].position = .34, .56
    a_.links.new(a_.nodes.new("ShaderNodeNewGeometry").outputs["Position"], grain.inputs["Vector"])
    a_.links.new(grain.outputs[0], melange.inputs[0])
    a_.links.new(melange.outputs[0], a_.nodes["Principled BSDF"].inputs["Base Color"])
    x1, pas, lpx, hpx, prof = g2 + 68, 125, 117, 181, -.030
    zb = P(0, 212)[2]
    for i in range(N):
        al = random.Random(20 + i * 5)
        lm, hm = taille(lpx, prof), taille(hpx, prof)
        xm = P(x1 + i * pas, 0, prof)[0]
        for derriere in (1, 0):
            pose = T((xm + derriere * al.uniform(-.006, .006), -prof + derriere * .013, zb + .0005)) @ R(0, al.uniform(-1.0, 1.0) * (1.6 if derriere else 1), 0) @ R(-3.2, 0, 0) @ T((0, 0, hm / 2 + derriere * .004))
            boite((lm, .0042, hm), manille, .0014, pose, 3)
        # le rabat : une languette aux coins coupés, sa bordure en relief
        hr = hm * .135
        rabat = maille([(-lm / 2 + .0015, 0, 0), (lm / 2 - .0015, 0, 0), (lm / 2 - .010, 0, -hr), (-lm / 2 + .010, 0, -hr)], [(0, 3, 2, 1)], manille)
        rabat.matrix_world = pose @ T((0, -.0026, hm / 2 - .0008))
        e = rabat.modifiers.new("epaisseur", "SOLIDIFY")
        e.thickness, e.offset = .0009, 1
        bas = hm * .84
        PAPIERS.append(rectangle(pose @ T((0, -.0023, -(hm - bas) / 2)) @ R(90), lm, bas, 0))
    # la baguette qui les tient
    for y in (203,):
        z = P(0, y, .004)[2]
        cylindre((P(g2 + 2, 0, .004)[0], -.004, z), (P(dr, 0, .004)[0], -.004, z), .0030, laiton, 20)
    # la porte ouverte, vue par la tranche : ses pênes de chrome
    xd, ep, lp = P(dr + 6, 0)[0], .050, .172
    boite((ep, lp, .60), acier_peint, .004, T((xd + ep / 2, -lp / 2 - .012, 0)), 5)
    boite((.004, lp * .78, .50), acier, .0012, T((xd - .001, -lp / 2 - .012, 0)), 3)
    for y in (46, 110, 174):
        k = T((xd + ep / 2, -lp - .012, P(0, y, lp)[2]))
        tournee([(.0155, .001), (.0155, -.0014), (.0125, -.0022), (.0118, -.0022)], acier, k, 40)
        tournee([(.0112, 0), (.0112, -.0190), (.0092, -.0225), (0, -.0230)], chrome, k, 48)
    # à droite, sur la tablette : les registres, ou le motorisé en photo
    zt = P(0, 204, .05)[2]
    tab = maille([(P(dr + 40, 0)[0], -.16, zt), (2, -.16, zt), (2, 0, zt), (P(dr + 40, 0)[0], 0, zt)], [(0, 1, 2, 3)], bois)
    uv = tab.data.uv_layers.new(name="UVMap")
    for i, c in enumerate(((0, 0), (0, .8), (.1, .8), (.1, 0))):
        uv.data[i].uv = (c[1], c[0])
    x = P(dr + (98 if vr else 86), 0, .05)[0]
    for i, (larg, haut, teinte) in enumerate(((.040, 168, "#5a1f22"), (.036, 160, "#1f3350"), (.040, 168, "#23402f"))):
        h_ = taille(haut, .05)
        cuir_ = cuir(f"registre{i}", hexa(teinte), 900, .5, .4)
        incline = 0 if i < 2 else -4
        pose = T((x + larg / 2, -.045, zt)) @ R(0, incline, 0) @ T((0, .05, h_ / 2))
        boite((larg, .11, h_), cuir_, .0065, pose, 6)
        for z in (.36, .24, -.30, -.42):
            boite((larg * .99, .002, .0020), laiton, .0004, pose @ T((0, -.0548, h_ * z)), 1)
        boite((larg * .74, .0016, h_ * .17), papier(), .0006, pose @ T((0, -.0550, h_ * .05)), 2)
        x += larg + (.002 if i < 1 else .008)
    if vr:  # la photo du motorisé, encadrée, devant les registres
        from PIL import Image, ImageEnhance
        dossier = tempfile.mkdtemp()
        photo = Image.open(option_texte("--photo", PHOTO_MOTORISE)).convert("RGB")
        k = photo.width / L
        photo = photo.crop(tuple(int(v * k) for v in map(float, option_texte("--cadrage", "478,8,802,208").split(","))))
        for reglage, force in ((ImageEnhance.Brightness, option("--photo-clarte", 1.35)), (ImageEnhance.Color, 1.5), (ImageEnhance.Contrast, 1.12)):
            photo = reglage(photo).enhance(force)
        photo.save(os.path.join(dossier, "photo.png"))
        av = .135
        lc, hc = taille(96 if ETROIT else 108, av), taille(68 if ETROIT else 76, av)
        base = T((P(dr + (116 if ETROIT else 134), 0, av)[0], -av, zt)) @ R(0, 0, option("--tourne", 5)) @ R(-8, 0, 0) @ T((0, 0, hc / 2))
        fil_ = .0075
        for dx, dz, l_, h_ in ((0, hc / 2 - fil_ / 2, lc, fil_), (0, -hc / 2 + fil_ / 2, lc, fil_), (-lc / 2 + fil_ / 2, 0, fil_, hc), (lc / 2 - fil_ / 2, 0, fil_, hc)):
            boite((l_, .012, h_), laiton, .0022, base @ T((dx, 0, dz)), 4)
        lp_, hp_ = lc - 2 * fil_ + .001, hc - 2 * fil_ + .001
        im = maille([(-lp_ / 2, 0, -hp_ / 2), (lp_ / 2, 0, -hp_ / 2), (lp_ / 2, 0, hp_ / 2), (-lp_ / 2, 0, hp_ / 2)], [(0, 1, 2, 3)], texture_photo(os.path.join(dossier, "photo.png")))
        u_ = im.data.uv_layers.new(name="UVMap")
        for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            u_.data[i].uv = c
        im.matrix_world = base @ T((0, -.0004, 0))
    # lumières : le plafonnier de la niche, une lampe de bureau, un reflet froid
    lampe((P((g2 + dr) / 2, 0)[0], -.02, P(0, 8)[2]), (P((g2 + dr) / 2, 0)[0], -.005, -.2), .42, option("--niche", 2.6), (1, .90, .74))
    lampe((-.9, -1.9, 1.3), (.35, 0, 0), .6, option("--lampe", 44), (1, .94, .85))
    lampe((1.7, -1.5, .5), (.5, 0, 0), .7, 8, (.80, .88, 1))


# ---------- Comptabilité : les derniers mois en piles de pièces, sur un présentoir ----------
def comptoir():
    vr, pieces = SCENE.endswith("vr"), SCENE == "compta-pieces"
    u, d, el = .00066, 2.4, math.radians(option("--angle", 12))
    oeil, cible = Vector((0, -d * math.cos(el), d * math.sin(el))), Vector((0, 0, 0))
    atelier(option("--tour", 205), option("--ciel", .34))
    camera(tuple(oeil), tuple(cible), 2 * math.atan(L / 2 * u / d), d + option("--net", 0), option("--ouverture", 1.15))
    droite_, haut_ = Vector((1, 0, 0)), Vector((0, math.sin(el), math.cos(el)))

    def rayon(x, y):  # le point de l'image, sur le plan de netteté
        return droite_ * ((x - L / 2) * u) + haut_ * ((H / 2 - y) * u)

    def sur(x, y, z=0.0):  # le point de hauteur z vu au pixel (x, y)
        p = rayon(x, y)
        t = (z - oeil.z) / (p.z - oeil.z)
        return oeil + (p - oeil) * t

    def face(x, y, prof):  # le point du plan vertical « prof » vu au pixel (x, y)
        p = rayon(x, y)
        t = (prof - oeil.y) / (p.y - oeil.y)
        return oeil + (p - oeil) * t
    laiton = matiere("laiton", (.78, .55, .22), .24, 1)
    bois = noyer(option("--noyer", .27))
    # le présentoir : le dessus passe au pixel 172 devant, 140 derrière
    zt = -.034
    avant = sur(900, 173, zt).y
    prof, haut = .098, .060
    g, dr = sur(646, 173, zt).x, sur(1236, 173, zt).x
    planche = maille([(sx * (dr - g) / 2, y, z) for sx in (-1, 1) for y, z in ((0, -haut), (prof, -haut), (prof, 0), (0, 0))],
                     [(0, 1, 2, 3), (4, 7, 6, 5), (0, 3, 7, 4), (3, 2, 6, 7), (1, 5, 6, 2)], bois)
    uv = planche.data.uv_layers.new(name="UVMap")
    for p in planche.data.polygons:
        for i in p.loop_indices:
            v = planche.data.vertices[planche.data.loops[i].vertex_index].co
            uv.data[i].uv = ((v.x + v.z * .2) * 1.7 + .2, (v.y + v.z) * 1.7 + .35)
    planche.matrix_world = T(((g + dr) / 2, avant, zt))
    e = planche.modifiers.new("arrondi", "BEVEL")
    e.width, e.segments = .0022, 4
    # le bureau de cuir, derrière et de chaque côté
    zb = zt - option("--marche", .036)
    peau = cuir("sous-main", hexa(option_texte("--cuir", "#1d2f33")), 900, .5, .45)
    maille([(-3, -.6, zb), (3, -.6, zb), (3, 1.2, zb), (-3, 1.2, zb)], [(0, 1, 2, 3)], peau)
    # les vieux registres, debout au fond, flous
    al, x = random.Random(int(option("--graine", 8))), -1.35
    teintes = ["#4c1d1f", "#1f2e42", "#21382c", "#432c18", "#2a3038", "#4c1d1f", "#21382c"]
    vieux = matiere("vieux-papier", hexa("#a8966e"), .8, reflet=.2)
    yl = option("--fond", .24)
    k = 0
    while x < 1.35:
        larg, hauteur, teinte = al.uniform(.044, .074), al.uniform(.27, .33), teintes[k % len(teintes)]
        c = cuir(f"registre{k}", hexa(teinte), 700, .48, .5)
        recul = al.uniform(-.006, .014)
        pose = T((x + larg / 2, yl + recul + .11, zb + hauteur / 2))
        boite((larg, .22, hauteur), c, .012, pose, 6)
        bas, ecart, fin = al.uniform(.026, .040), al.uniform(.044, .062), al.choice((.0016, .0022, .0030))
        for z in (bas, bas + .0075, bas + ecart, bas + ecart + .0075)[al.choice((0, 0, 1)):]:
            boite((larg * .97, .003, fin), laiton, .0008, T((x + larg / 2, yl + recul - .0004, zb + z)), 1)
        for z in (bas + .0037, bas + ecart + .0037):  # les nerfs du dos
            boite((larg * .99, .008, .0052), c, .0024, T((x + larg / 2, yl + recul + .001, zb + z)), 3)
        if al.random() < .34:
            boite((larg * .70, .002, ecart * .52), vieux, .0008, T((x + larg / 2, yl + recul - .0008, zb + bas + ecart * .56)), 2)
        x += larg + .0035
        k += 1
    # les étiquettes : un cadre de laiton par mois, son carton
    n, pas, x1 = 6, 96, 701
    if not pieces:
        for i in range(n):
            xc, lc, hc, f = x1 + i * pas, 86, 38, .0021
            c = face(xc, 196.5, avant)
            lm, hm = lc * u, hc * u
            for dx, dz, l_, h_ in ((0, hm / 2 - f / 2, lm, f), (0, -hm / 2 + f / 2, lm, f), (-lm / 2 + f / 2, 0, f, hm), (lm / 2 - f / 2, 0, f, hm)):
                boite((l_, .0024, h_), laiton, .0007, T((c.x + dx, avant - .0012, c.z + dz)), 3)
            boite((lm - f, .0008, hm - f), papier(), .0002, T((c.x, avant - .0006, c.z)), 1)
            PAPIERS.append(rectangle(T((c.x, avant - .0011, c.z)) @ R(90), lm - 2 * f, hm - 2 * f, 0))
    # la lumière : une lampe de bureau à gauche, un reflet doux devant, un filet derrière
    lampe((-.55, -.62, .75), (.12, .0, -.02), .30, option("--lampe", 9.0), (1, .90, .76))
    lampe((.75, -1.3, .55), (.15, 0, 0), .55, option("--devant", 5.0), (.86, .92, 1))
    lampe((.55, .30, .42), (.12, .02, 0), .22, option("--contre", 2.2), (1, .86, .66))
    lampe((.13, .20, .125), (.13, 0, -.02), .52, option("--dessus", .34), (1, .93, .80))
    lampe((.42, -.75, .28), (.42, .02, -.03), .20, option("--coin", 1.3), (1, .95, .88))
    if not pieces:
        if vr:
            dossier, long = tempfile.mkdtemp(), option("--mini", .104)
            q = sur(1306, 198, zb)
            motorise(T((q.x, q.y + .02, zb)) @ R(0, 0, option("--tourne", 24)) @ Matrix.Scale(long / VR_LONG, 4) @ T((-VR_LONG / 2, 0, 0)), dossier)
        elif SCENE == "compta":
            bougie(T(tuple(sur(1278, 199, zb))) @ R(0, 0, 20))
            q = sur(1335, 210, zb)
            bougie(T((q.x + .010, q.y, zb + .0122)) @ R(0, 0, -62) @ R(-90) @ T((0, 0, -.040)))
        return
    # une pile seule, n pièces, sur le dessus du présentoir (le reste ne se voit pas)
    metaux = {"or": matiere("or", hexa(option_texte("--or", "#f2bd4a")), .27, 1), "argent": matiere("argent", hexa(option_texte("--argent", "#c3c9d1")), .22, 1)}
    for o in list(sc.objects):
        if o.type == "MESH":
            o.visible_camera = o.visible_shadow = False
    sol = maille([(g, avant, zt + .00004), (dr, avant, zt + .00004), (dr, avant + prof, zt + .00004), (g, avant + prof, zt + .00004)], [(0, 1, 2, 3)], matiere("ombre", (.25, .15, .09), .5))
    sol.is_shadow_catcher = True
    xc, yc = 960, 158
    pied, ep, rp = sur(xc, yc, zt), 6 * u / math.cos(el), 20 * u
    sc.render.film_transparent, sc.render.image_settings.color_mode = True, "RGBA"
    x_1, y_1, x_2, y_2 = xc - 30, 26, xc + 62, 176
    sc.render.use_border = sc.render.use_crop_to_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x_1 / L, x_2 / L, 1 - y_2 / H, 1 - y_1 / H
    from PIL import Image
    for nom, m in metaux.items():
        al = random.Random(3 if nom == "or" else 11)
        images = []
        sc.render.filepath = os.path.join(tempfile.gettempdir(), "pile-vide.png")
        bpy.ops.render.render(write_still=True)
        vide = Image.open(sc.render.filepath).convert("RGBA").getchannel("A").getextrema()[1]
        for k in range(20):
            o = piece(rp, ep, m)
            o.matrix_world = T((pied.x + al.uniform(-1.3, 1.3) * u, pied.y + al.uniform(-1.3, 1.3) * u, zt + k * ep)) @ R(0, 0, al.uniform(0, 360))
            sc.render.filepath = os.path.join(tempfile.gettempdir(), f"pile-{nom}-{k + 1}.png")
            if option("--une", 0) in (0, k + 1):
                bpy.ops.render.render(write_still=True)
                im = Image.open(sc.render.filepath).convert("RGBA")
                im.putalpha(im.getchannel("A").point(lambda a: max(0, round((a - vide - 3) * 255 / (252 - vide)))))  # l'ombre de la pile seulement
                images.append(im)
        l_, h_ = images[0].size
        feuille_ = Image.new("RGBA", (l_ * len(images), h_))
        for i, im in enumerate(images):
            feuille_.paste(im, (i * l_, 0))
        feuille_.save(SORTIE.replace(".webp", f"-{nom}.webp"), quality=88, method=6)
        for o in list(sc.objects):
            if o.name.startswith("piece"):
                bpy.data.objects.remove(o)
        print(json.dumps({"image": f"compta-pieces-{nom}", "cellule": [l_, h_], "pied": [xc - x_1, yc - y_1]}), flush=True)
    sys.exit()


def feutre(nom, couleur):
    """Le feutre d'un coffret : un duvet ras, des nuances à peine visibles."""
    m = matiere(nom, couleur, .95, reflet=.12)
    a = m.node_tree
    b = a.nodes["Principled BSDF"].inputs
    b["Sheen Weight"].default_value, b["Sheen Roughness"].default_value = .35, .45
    b["Sheen Tint"].default_value = (*[min(1, c * 5 + .08) for c in couleur], 1)
    pos = a.nodes.new("ShaderNodeNewGeometry").outputs["Position"]

    def bruit(echelle, detail):
        n = a.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = echelle, detail
        a.links.new(pos, n.inputs["Vector"])
        return n.outputs[0]
    relief = a.nodes.new("ShaderNodeBump")
    relief.inputs["Strength"].default_value, relief.inputs["Distance"].default_value = .45, .0005
    a.links.new(bruit(1500, 4), relief.inputs["Height"])
    a.links.new(relief.outputs[0], b["Normal"])
    plage = a.nodes.new("ShaderNodeMapRange")
    plage.inputs[1].default_value, plage.inputs[2].default_value, plage.inputs[3].default_value, plage.inputs[4].default_value = .3, .7, .90, 1.10
    a.links.new(bruit(26, 5), plage.inputs[0])
    teinte = a.nodes.new("ShaderNodeVectorMath")
    teinte.operation = "SCALE"
    teinte.inputs[0].default_value = couleur
    a.links.new(plage.outputs[0], teinte.inputs["Scale"])
    a.links.new(teinte.outputs[0], b["Base Color"])
    return m


# ---------- Productivité : le coffret du chronométreur ----------
def coffret():
    vr, seul = SCENE.endswith("vr"), SCENE == "productivite-chrono"
    u, d = .0005, 2.4  # mètres par pixel, au fond de feutre ; distance
    atelier(option("--tour", 150), option("--ciel", .42))
    camera((0, -d, 0), (0, 0, 0), 2 * math.atan(L / 2 * u / d), d - .012, option("--ouverture", 5.0))
    X = lambda x: (x - L / 2) * u
    Z = lambda y: (H / 2 - y) * u
    bois, laiton = noyer(option("--noyer", .30)), matiere("laiton", (.80, .57, .24), .22, 1)
    drap = feutre("feutre", hexa(option_texte("--feutre", "#1d3b33")))
    fond = maille([(-2, 0, -1), (2, 0, -1), (2, 0, 1), (-2, 0, 1)], [(0, 1, 2, 3)], drap)

    def planche(x1, x2, z1, z2, prof, sens):  # le fil du bois : 0, couché ; 1, debout
        o = maille([(x, y, z) for x in (x1, x2) for y in (-prof, .002) for z in (z1, z2)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], bois)
        uv = o.data.uv_layers.new(name="UVMap")
        for p in o.data.polygons:
            for i in p.loop_indices:
                v = o.data.vertices[o.data.loops[i].vertex_index].co
                a, b = v.x + v.y * .3, v.z + v.y
                uv.data[i].uv = (a * 1.6 + .2, b * 1.6 + .3) if not sens else (b * 1.6 + .6, a * 1.6 + .1)
        e = o.modifiers.new("arrondi", "BEVEL")
        e.width, e.segments = .0016, 4
        o.modifiers.new("normales", "WEIGHTED_NORMAL").keep_sharp = True
        return o
    pas, x1, n = 134, 648, 5
    prof = .024
    planche(X(-500), X(1900), Z(5), Z(-60), prof, 0)
    planche(X(-500), X(1900), Z(280), Z(213), prof, 0)
    planche(X(1254), X(1263), Z(216), Z(2), prof - .005, 1)
    acier = matiere("acier", (.66, .67, .69), .20, 1)
    cy = 139

    def crochet(x):  # une tige de laiton, le bout relevé
        tournee([(0, -.0030), (.0030, -.0026), (.0036, -.0010), (.0036, 0)], laiton, T((x, 0, Z(50))))
        cylindre((x, 0, Z(50)), (x, -.0150, Z(50.6)), .0011, laiton)
        cylindre((x, -.0147, Z(50.8)), (x, -.0172, Z(46.5)), .0011, laiton)
    for i in range(n):
        x = X(x1 + i * pas)
        crochet(x)
        # la plaque : un cadre de laiton, ses deux vis, un carton glissé dedans
        lm, hm, f, zc = 116 * u, 34 * u, .0012, Z(25)
        for dx, dz, l_, h_ in ((0, hm / 2 - f / 2, lm, f), (0, -hm / 2 + f / 2, lm, f), (-lm / 2 + f / 2, 0, f, hm), (lm / 2 - f / 2, 0, f, hm)):
            boite((l_, .0020, h_), laiton, .0005, T((x + dx, -.0010, zc + dz)), 3)
        boite((lm - f, .0007, hm - f), papier(), .0002, T((x, -.0005, zc)), 1)
        PAPIERS.append(rectangle(T((x, -.0009, zc)) @ R(90), lm - 2 * f, hm - 2 * f, 0))
    ECRANS["cadrans"] = [Vector((X(x1 + i * pas), -.0120, Z(cy))) for i in range(n)]

    def chrono(x):
        q, r = T((x, 0, Z(cy))) @ Matrix.Scale(u, 4), 61  # en pixels
        chrome = matiere("chrome", (.80, .81, .83), .09, 1)
        satin = matiere("satine", (.62, .63, .65), .30, 1)
        email = matiere("email", (.88, .88, .85), .30, vernis=.6)
        rouge = matiere("rouge", hexa("#b3231a"), .28, vernis=.5)
        # la boîte, sa lunette et le rehaut ; le cadran d'émail, vide
        tournee([(0, -1), (r - 9, -1), (r - 2, -5), (r + .5, -10), (r + 1, -15), (r + .4, -20)], satin, q, 128)
        tournee([(r + .4, -20), (r + 2.0, -21), (r + 2.4, -23.5), (r + 1.4, -26.5), (r - 1.6, -28.4), (r - 4.6, -28.6), (r - 6.6, -27.4), (r - 7.2, -25.6), (r - 7.6, -23.4)], chrome, q, 160)
        tournee([(r - 7.6, -23.4), (r - 9.2, -22.6)], satin, q, 160)
        tournee([(r - 9.0, -22.6), (0, -22.6)], email, q, 128)
        # le col, la couronne striée, l'anneau autour, le poussoir rouge à une heure
        haut = q @ T((0, -14, r)) @ R(90)
        tournee([(7.5, -2), (7.5, 5), (6.2, 6.2), (6.2, 8)], chrome, haut, 48)
        k = 30
        points, faces = [], []
        for h_, e_ in ((7.4, .86), (8.4, 1), (17.4, 1), (18.6, .9), (19.2, .7)):
            for i in range(k * 4):
                a = 2 * math.pi * i / (k * 4)
                ray = 9.4 * e_ * (1 - (.055 if i % 4 in (0, 1) and e_ == 1 else 0))
                points.append((ray * math.cos(a), h_, ray * math.sin(a)))
        m_ = k * 4
        faces = [(j * m_ + i, j * m_ + (i + 1) % m_, (j + 1) * m_ + (i + 1) % m_, (j + 1) * m_ + i) for j in range(4) for i in range(m_)] + [tuple(range(4 * m_, 5 * m_))]
        maille(points, faces, satin).matrix_world = haut
        anneau(15.5, 1.7, chrome, q @ T((0, -15, r + 13.5)))
        for s_ in (-1, 1):
            tournee([(0, -3.6), (2.6, -3.0), (3.0, -1.5), (3.0, 1.5), (2.6, 3.0), (0, 3.6)], chrome, q @ T((s_ * 12.4, -15, r + 4.4)) @ R(0, s_ * 40, 0) @ R(0, 0, 90), 24)
        p = q @ R(0, 33, 0) @ T((0, -14, r)) @ R(90)
        tournee([(4.4, -2), (4.4, 3.4), (3.6, 4.2)], chrome, p, 32)
        tournee([(3.6, 3.6), (4.6, 4.4), (4.8, 6.0), (4.8, 8.6), (4.2, 9.6), (0, 10)], rouge, p, 32)
        # le verre bombé : seulement ses reflets
        verre = matiere("verre", (1, 1, 1), .02, reflet=.5)
        a = verre.node_tree
        sortie = a.nodes["Material Output"]
        clair, brillant, mele, bord_ = a.nodes.new("ShaderNodeBsdfTransparent"), a.nodes.new("ShaderNodeBsdfGlossy"), a.nodes.new("ShaderNodeMixShader"), a.nodes.new("ShaderNodeFresnel")
        brillant.inputs["Roughness"].default_value, bord_.inputs["IOR"].default_value = .03, option("--verre", 1.32)
        a.links.new(bord_.outputs[0], mele.inputs[0]); a.links.new(clair.outputs[0], mele.inputs[1]); a.links.new(brillant.outputs[0], mele.inputs[2]); a.links.new(mele.outputs[0], sortie.inputs[0])
        rc = r - 6.8
        dome = [(rc * math.sin(t * math.pi / 24), -25.4 - 5.2 * (math.cos(t * math.pi / 24) ** .8 if t < 12 else 0)) for t in range(12, -1, -1)]
        tournee(dome, verre, q, 128)
    # la lumière : une lampe de table en haut à gauche, un reflet long devant, un filet froid
    lampe((-.42, -.95, .72), (.10, 0, -.01), .20, option("--lampe", 13.0), (1, .91, .78))
    lampe((.45, -1.6, .10), (.12, 0, 0), .60, option("--devant", 13.0), (.88, .93, 1))
    lampe((.62, -.55, .30), (.30, 0, 0), .16, option("--coin", 1.5), (1, .95, .88))
    if seul:
        for o in list(sc.objects):
            if o.type == "MESH":
                o.visible_camera = o.visible_shadow = False
        ombre = maille([(X(560), -.0001, Z(212)), (X(820), -.0001, Z(212)), (X(820), -.0001, Z(5)), (X(560), -.0001, Z(5))], [(0, 1, 2, 3)], matiere("ombre", hexa("#1d3b33"), .9))
        ombre.is_shadow_catcher = True
        chrono(X(L / 2))
        crochet(X(L / 2) + 0)
        sc.render.film_transparent, sc.render.image_settings.color_mode = True, "RGBA"
        x_1, x_2, y_1, y_2 = L / 2 - 70, L / 2 + 86, 42, 213
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x_1 / L, x_2 / L, 1 - y_2 / H, 1 - y_1 / H
        from PIL import Image, ImageChops
        sc.render.filepath = os.path.join(tempfile.gettempdir(), "chrono.png")
        bpy.ops.render.render(write_still=True)
        im = Image.open(sc.render.filepath).convert("RGBA")
        # l'ombre s'éteint avant le bord de l'image : rien ne se voit autour
        k_, voile = im.width / (x_2 - x_1), im.getchannel("A").getpixel((0, 0)) + 4
        bord = Image.new("L", im.size, 0)
        bord.putdata([min(255, round(255 * min(x, im.width - 1 - x, y * 9 + 99, im.height - 1 - y) / (11 * k_))) for y in range(im.height) for x in range(im.width)])
        im.putalpha(ImageChops.multiply(im.getchannel("A").point(lambda a: max(0, round((a - voile) * 255 / (255 - voile)))), bord))
        im.save(SORTIE, quality=90, method=6)
        print(json.dumps({"image": SCENE, "cellule": [x_2 - x_1, y_2 - y_1], "centre": [L / 2 - x_1, cy - y_1]}), flush=True)
        sys.exit()
    if option("--montre", 0):  # pour juger la scène : les montres en place
        for i in range(n):
            chrono(X(x1 + i * pas))
    # dans la case de droite : deux motorisés miniatures, ou trois clés pendues
    if vr:
        dossier, long = tempfile.mkdtemp(), option("--mini", .0505)
        planche(X(1262), X(1900), Z(111), Z(117), prof - .005, 0)
        for z, tourne in ((Z(111), 26), (Z(213), 154)):
            motorise(T((X(1321), -.0115, z)) @ R(0, 0, tourne) @ Matrix.Scale(long / VR_LONG, 4) @ T((-VR_LONG / 2, 0, 0)), dossier)
    else:
        for px_, haut_, penche in ((1290, 158, .8), (1326, 141, -.6), (1360, 124, .5)):
            crochet(X(px_))
            e = haut_ * u / .337
            for o in modele("combination_wrench"):
                o.matrix_world = T((X(px_), -.0120, Z(50.5))) @ R(0, penche, 0) @ Matrix.Scale(e, 4) @ T((0, 0, .009)) @ R(90, 0, 0) @ R(0, 0, 180) @ T((0, .161, 0))


def piece(r, ep, m):
    """Une pièce posée à plat (0, 0, 0) : tranche striée, listel, grain et étoile."""
    n, stries = 288, 72
    profil = [(0, .0), (.965, .0), (1, .10), (1, .90), (.965, 1), (.90, 1), (.875, .945), (0, .945)]
    points, faces = [(0, 0, 0)], []
    anneaux = profil[1:-1]
    for a, z in anneaux:
        for i in range(n):
            t = 2 * math.pi * i / n
            strie = 1 - (.012 * (.5 + .5 * math.cos(t * stries)) if a == 1 else 0)
            points.append((r * a * strie * math.cos(t), r * a * strie * math.sin(t), z * ep))
    points.append((0, 0, .945 * ep))
    k = len(anneaux)
    for i in range(n):
        j = (i + 1) % n
        faces.append((0, 1 + j, 1 + i))
        for q in range(k - 1):
            faces.append((1 + q * n + i, 1 + q * n + j, 1 + (q + 1) * n + j, 1 + (q + 1) * n + i))
        faces.append((1 + (k - 1) * n + i, 1 + (k - 1) * n + j, len(points) - 1))
    # le relief : une étoile et des perles
    depart = len(points)
    for i in range(10):
        a, q = math.pi / 5 * i + math.pi / 2, r * (.50 if i % 2 == 0 else .21)
        points.append((q * math.cos(a), q * math.sin(a), .95 * ep))
    points.append((0, 0, 1.0 * ep))
    faces += [(depart + i, depart + (i + 1) % 10, depart + 10) for i in range(10)]
    for i in range(40):
        a, c, b = 2 * math.pi * i / 40, .77 * r, .026 * r
        s_ = len(points)
        points += [(c * math.cos(a) + b * math.cos(t * math.pi / 3), c * math.sin(a) + b * math.sin(t * math.pi / 3), .945 * ep) for t in range(6)] + [(c * math.cos(a), c * math.sin(a), .99 * ep)]
        faces += [(s_ + t, s_ + (t + 1) % 6, s_ + 6) for t in range(6)]
    o = maille(points, faces, m, True)
    o.name = "piece"
    e = o.modifiers.new("aretes", "EDGE_SPLIT")
    e.split_angle = math.radians(28)
    return o


def bougie(pose):
    """Une bougie d'allumage debout, l'électrode en bas ; 80 mm."""
    q = pose @ R(90)
    acier, ceramique = matiere("acier", (.60, .61, .62), .26, 1), matiere("ceramique", (.86, .86, .83), .16, vernis=.7)
    filet = [(.0060, 0)]
    for i in range(14):
        filet += [(.0070, .0008 + i * .00125), (.0061, .0014 + i * .00125)]
    tournee([(0, 0)] + filet + [(.0066, .0195), (.0108, .0200), (.0108, .0222), (.0088, .0226), (.0088, .0260)], acier, q, 64)
    decoupe([(.0118 * math.cos(math.pi / 3 * i), .0118 * math.sin(math.pi / 3 * i)) for i in range(6)], .0105, acier, .0009, q @ T((0, .0312, 0)))
    tournee([(.0096, .0360), (.0098, .0385), (.0084, .0402), (.0068, .0406)], acier, q, 64)
    profil = [(.0066, .0400)]
    for i in range(5):
        z = .0450 + i * .0040
        profil += [(.0064 - i * .0002, z), (.0056 - i * .0002, z + .0010), (.0056 - i * .0002, z + .0022), (.0064 - i * .0002, z + .0034)]
    profil += [(.0054, .0665), (.0046, .0700), (.0034, .0706)]
    tournee(profil, ceramique, q, 64)
    tournee([(.0036, .0700), (.0036, .0722), (.0024, .0730), (.0024, .0745), (.0040, .0752), (.0042, .0790), (.0032, .0806), (0, .0808)], acier, q, 48)


def texture_photo(chemin):
    m = matiere("photo", (1, 1, 1), .6, lueur=(0, 0, 0), force=.35, reflet=.15)
    a = m.node_tree
    n = a.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(chemin)
    a.links.new(n.outputs[0], a.nodes["Principled BSDF"].inputs["Emission Color"])
    a.links.new(n.outputs[0], a.nodes["Principled BSDF"].inputs["Base Color"])
    return m


# ---------- Entreposage de pneus : les jeux empilés, une étiquette par jeu ----------
def pile_seule():
    """Une pile de quatre pneus, sur fond transparent : une place du plan de l'entrepôt."""
    atelier(150, .75)
    sc.render.resolution_x, sc.render.resolution_y = 300, 340
    camera((0, -8, 1.9), (0, 0, .42), math.radians(7.6), 8, 16)
    a = random.Random(3)
    objet("pneu", Matrix.Scale(.33, 4), "".join(f"roue(T(({a.uniform(-.05, .05)}, 0, {.31 + k * .62})) @ R(-90, 0, {a.uniform(0, 70)}));" for k in range(4)))
    lampe((-2.4, -4.4, 3.2), (0, 0, .4), 1.6, 420, (1, .97, .93)); lampe((3, -2, 2), (0, 0, .4), 1.2, 130, (.82, .9, 1))
    sc.render.film_transparent, sc.render.image_settings.color_mode = True, "RGBA"


def entrepot_pneus():
    """Quatre piles et leurs étiquettes ; derrière, les rayonnages ou, en VR, un motorisé."""
    vr = SCENE.endswith("vr")
    atelier(150, .42)
    d, sol_y = 6.0, 214
    px = .66 / (188 if ETROIT else 154)
    angle = 2 * math.atan(L * px / 2 / d)
    oeil = .06 if vr else .55
    c = camera((0, -d, 0), (0, 0, 0), angle, d - .3, .55)
    X = lambda x: (x - L / 2) * px
    Z = lambda y: (H / 2 - y) * px
    c.shift_y = oeil / d * L / 2 / math.tan(angle / 2) / L * -1
    sc.camera.location.z = oeil
    base = Z(sol_y)
    acier, montant = matiere("lisse", hexa("#c2571d"), .42, .1, .3), matiere("montant", hexa("#1f3f73"), .45, .1, .3)
    beton = matiere("beton", (.30, .30, .30), .5)
    maille([(-60, -3, base - .16), (60, -3, base - .16), (60, 60, base - .16), (-60, 60, base - .16)], [(0, 1, 2, 3)], beton)
    boite((9, 1.0, .03), matiere("tablette", (.42, .43, .45), .4, .7), .004, T((0, .42, base - .015)))
    boite((9, .05, .13), acier, .01, T((0, -.09, base - .065)))
    r = random.Random(8)
    def pile(x, y, z, rayon, n, graine=0):
        a = random.Random(graine)
        texte = "".join(f"roue(T(({a.uniform(-.05, .05)}, {a.uniform(-.04, .04)}, {.31 + k * .62})) @ R(-90, 0, {a.uniform(0, 70)}));" for k in range(n))
        objet("pneu", T((x, y, z)) @ Matrix.Scale(rayon, 4), texte)

    # derrière : l'autre rangée de l'entrepôt, dans le flou
    fond_y = 5.2
    if not vr:
        for z in (-1.35, -.2, .95, 2.1):
            boite((16, .06, .13), acier, .01, T((0, fond_y - .45, z - .065)), 2)
            boite((16, 1, .03), montant, .004, T((0, fond_y, z - .015)), 2)
        for x in range(-8, 9, 2):
            boite((.09, .09, 6), montant, .008, T((x + .3, fond_y - .5, 0)), 2)
        gomme = matiere("gomme", (.025, .025, .027), .7)
        flanc = matiere("jante", (.5, .51, .53), .35, .9)
        for z in (-1.35, -.2, .95):
            x = -7.6
            while x < 7.6:
                if abs((x - .3) % 2) > .3 and r.random() < .86:
                    for k in range(4):
                        q = T((x, fond_y - .02, z + .11 + k * .215)) @ R(90)
                        tournee([(.2, -.10), (.31, -.10), (.335, -.06), (.335, .06), (.31, .10), (.2, .10)], gomme, q, 32)
                    boite((.17, .004, .22), papier(), .001, T((x, fond_y - .37, z + .5)), 1)
                x += .74
        maille([(-16, 8, -4), (16, 8, -4), (16, 8, 6), (-16, 8, 6)], [(0, 1, 2, 3)], matiere("mur", (.36, .38, .41), .8))
    else:
        mur = matiere("tole", hexa("#5b6673"), .5, .3)
        maille([(p, 52 - (.09 if k % 4 in (1, 2) else 0), z) for k in range(700) for p in (-52 + k * .15,) for z in (-3, 14)], [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(699)], mur)
        focale = L / 2 / math.tan(angle / 2)
        loin = option("--loin", 33.0 if ETROIT else 41.0)
        motorise(T(((option("--place", 760 if ETROIT else 585) - L / 2) / focale * (loin + d), loin, base - .16)) @ R(0, 0, option("--angle", 28)) @ T((0, VR_DEMI, 0)), DOSSIER)
        lampe((-9, 20, 10), (-2, 34, 1), 7, 9000, (1, .95, .88)); lampe((6, 40, 9), (0, 52, 3), 8, 5000, (1, .92, .82))
    # devant : un jeu par pile, son étiquette pendue à un fil
    if ETROIT:
        el, eh, rayon = 138, 172, .33
        centres = [(1062, 1), (1266, 2)]
    else:
        el, eh, rayon = 112, 142, .33
        centres = [(812, 1), (974, 2), (1136, 3), (1298, 4)]
    fil = matiere("fil", (.75, .74, .70), .6)
    for i, (cx, g) in enumerate(centres):
        if i >= N and i % 2:  # sans étiquette : une pile sur deux, il reste de la place
            continue
        pile(X(cx), .33, base, rayon, 4, graine=g)
        if i < N:
            a = random.Random(g)
            zt = Z(44 if not ETROIT else 34)
            q = T((X(cx), -.045, zt - eh * px / 2)) @ R(a.uniform(-1, 1), a.uniform(-1.4, 1.4), a.uniform(-3, 3))
            boite((el * px, .003, eh * px), papier(), .012, q, 3)
            tournee([(.010, -.0022), (.017, -.0022)], matiere("oeillet", (.7, .5, .2), .3, 1), q @ T((0, 0, eh * px / 2 - .024)), 24)
            cylindre(q @ Vector((0, -.004, eh * px / 2 - .02)), (X(cx) + .01, .06, zt + .10), .0028, fil, 8)
            PAPIERS.append(rectangle(q @ R(90, 0, 0), el * px, eh * px, .0022))
    if ETROIT:
        if not vr:  # une pile de plus, plus basse : la place ne manque pas
            pile(X(858), .33, base, rayon, 3, graine=9)
    elif not vr:  # deux roues debout, sur leurs jantes
        objet("pneu", T((X(640), .30, base)) @ Matrix.Scale(.36, 4), "roue(T((0, 0, 1)) @ R(-6, 0, -24)); roue(T((-.62, 1.0, 1)) @ R(-4, 0, -18));")
    lampe((-2.4, -5.4, 3.2), (.9, 0, 0), 2.2, option("--lampe", 620), (1, .965, .92))
    lampe((4.6, -3.0, 2.4), (1.4, 0, 0), 1.6, 120, (.80, .89, 1))
    lampe((0, 1.6, 3.4), (.6, .5, -.4), 1.8, 90, (1, .93, .84))
    if not vr:
        lampe((-2.2, 2.6, 3.0), (-1.4, fond_y, 0), 2, 260, (1, .93, .84))
        lampe((2.6, 2.6, 3.0), (2.2, fond_y, 0), 2, 260, (1, .93, .84))


{"lettres": lettres, "rapports": rapports, "releves": releves, "reglages": console, "bareme": clients, "dossiers": dossiers, "ententes": ententes, "parc": tablettes, "rappels": cartes_rappel, "textos": telephones, "deplacements": route, "vente": cour, "notifications": babillard, "pneus": entrepot_pneus, "pneus-vr": entrepot_pneus, "pneus-pile": pile_seule, "compta": comptoir, "compta-vr": comptoir, "compta-livres": comptoir, "compta-pieces": comptoir, "paie": coffre, "paie-vr": coffre, "feuilles": feuilles_temps, "feuilles-vr": feuilles_temps, "bons": bons, "bons-vr": bons, "factures": factures, "soumissions": soumissions, "payer": payer, "inventaire": inventaire, "inventaire-vr": inventaire, "fournisseurs": fournisseurs, "fournisseurs-vr": fournisseurs, "fournisseurs-boites": fournisseurs, "clients": clients, "clients-vr": clients, "calendrier": places, "calendrier-vr": places, "employes": vestiaire, "ensemble": bord, "ensemble-vr": bord, "horodateur": pointeuse, "horodateur-vr": pointeuse, "productivite": coffret, "productivite-vr": coffret, "productivite-chrono": coffret}[SCENE]()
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
        if SCENE == "bons-vr":  # les planchettes seules, posées devant le motorisé
            sc.render.film_transparent, sc.render.image_settings.color_mode = True, "RGBA"
        bpy.ops.render.render(write_still=True)
        image = Image.open(sc.render.filepath)
        if SCENE == "bons-vr":
            planchettes, fond = image.convert("RGBA"), Image.open(FOND_VR)
            x = 0 if ETROIT else fond.width - planchettes.width
            image = fond.crop((x, 0, x + planchettes.width, planchettes.height)).convert("RGBA")
            image.alpha_composite(planchettes)
        image = image.crop(image.getbbox()) if SCENE == "pneus-pile" else image.convert("RGB")
        if SCENE.startswith(("bons", "calendrier", "ensemble", "horodateur", "deplacements", "vente")):  # l'atelier, un peu plus clair et plus vif
            for reglage, force in ((ImageEnhance.Brightness, 1.1), (ImageEnhance.Contrast, 1.08), (ImageEnhance.Color, 1.15)):
                image = reglage(image).enhance(force)
        image.save(SORTIE, quality=40 if SCENE == "notifications" else 82, method=6)  # les grains du liège pèsent lourd
