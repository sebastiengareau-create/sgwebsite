// Ouvre l'appli dans un navigateur et la conduit à la télécommande, contre le
// faux fournisseur : connexion, guide, direct, zapping, reprise, films,
// séries, recherche, réglages, panne de flux.
//   npm run test:parcours          (photos : --photos <dossier>)
//   npm run test:parcours -- --seul rayons      un seul parcours
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { demarrerFauxServeur } from "./faux-serveur.mjs";
import { boite } from "../src/jumelage.js";

let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { ({ chromium } = createRequire("/opt/node22/lib/node_modules/")("playwright")); }
const photos = process.argv.includes("--photos") ? process.argv[process.argv.indexOf("--photos") + 1] : null;
const nav = await chromium.launch();
let reussies = 0;

// kontrolshop.com/tv/ : la vraie page du téléphone et le vrai relais, en PHP
const portLibre = () => new Promise((ok) => { const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const SITE = `http://127.0.0.1:${await portLibre()}/`;
const php = spawn("php", ["-S", SITE.slice(7, -1), "-t", fileURLToPath(new URL("../dist/site", import.meta.url))], { stdio: "ignore" });
php.on("error", () => { console.error("PHP est nécessaire (relais du téléphone)."); process.exit(1); });
process.on("exit", () => php.kill());

// Sept parcours indépendants, menés en même temps : chacun a son serveur et
// son navigateur (ses propres données).
// L'horloge des essais part toujours de 10 minutes après l'heure : l'émission en
// cours ne change pas au beau milieu d'un parcours.
const decalage = 600000 - Date.now() % 3600000;
async function parcours(groupe, etapes) {
  const s = await demarrerFauxServeur(0, { decalage });
  const contexte = await nav.newContext({ viewport: { width: 1920, height: 1080 } });
  await contexte.addInitScript((s) => { window.KT_SITE = s; }, SITE);
  await contexte.addInitScript((d) => { const vrai = Date.now; Date.now = () => vrai() + d; }, decalage);
  const page = await contexte.newPage();
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.stack || e.message));
  const touche = async (t, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(t); await page.waitForTimeout(40); } };
  const long = async (t = "Enter") => { await page.keyboard.down(t); await page.waitForTimeout(650); await page.keyboard.up(t); };
  // Choisit dans le panneau ouvert la ligne qui contient ce texte
  const choisir = async (texte) => {
    await touche("ArrowUp", 8);
    for (let n = 0; n < 14; n++) { if (await page.evaluate((x) => { const v = document.querySelector(".panneau .vise"); return !!v && v.textContent.includes(x); }, texte)) return touche("Enter"); await touche("ArrowDown"); }
    throw new Error("Absent du panneau : " + texte);
  };
  const voir = (sel, texte) => page.waitForFunction(([a, b]) => [...document.querySelectorAll(a)].some((e) => e.textContent.includes(b)), [sel, texte], { timeout: 8000 });
  const etat = () => page.evaluate(() => { const A = window.KT_APPLI, m = A.lecteur.media; return { nom: A.nom, etat: A.lecteur.etat, ch: m && m.chaine && m.chaine.num, direct: !!(m && m.direct), video: m && m.video && m.video.nom, pos: A.lecteur.pos }; });
  const joue = () => page.waitForFunction(() => window.KT_APPLI.lecteur.etat === "lecture" && window.KT_APPLI.lecteur.pos > 0, null, { timeout: 15000 });
  const photo = async (nom) => { if (photos) { await page.waitForTimeout(250); await page.screenshot({ path: `${photos}/${nom}.png` }); } };
  const etape = async (nom, f) => { try { await f(); assert.deepEqual(erreurs, []); reussies++; console.log("✓ " + nom); } catch (e) { console.error("✗ " + nom + "\n  " + e.message + "\n  " + JSON.stringify(await etat().catch(() => 0))); await photo("echec-" + groupe); throw new Error(nom); } };

  await page.goto(`http://localhost:${s.port}/appli/`);
  if (groupe !== "direct" && groupe !== "telephone") {
    await page.evaluate((port) => window.KT_APPLI.ajouterCompte({ id: "c1", nom: "Maison", serveur: `http://localhost:${port}`, utilisateur: "essai", motDePasse: "1234" }), s.port);
    await voir(".g-chaines", "Chaîne 1");
  }
  try { await etapes({ s, contexte, page, etape, touche, long, choisir, voir, etat, joue, photo }); } finally { await contexte.close(); s.fermer(); }
}

const direct = async ({ s, page, etape, touche, long, choisir, voir, etat, joue, photo }) => {
  await etape("Connexion : mot de passe refusé, puis accepté", async () => {
    await photo("connexion");
    await touche("Enter"); await page.keyboard.type(`localhost:${s.port}`); await touche("Enter");
    await page.keyboard.type("essai"); await touche("Enter"); await page.keyboard.type("mauvais"); await touche("Enter");
    await touche("ArrowDown"); await touche("Enter");
    await voir(".c-message", "refusé");
    await touche("ArrowUp", 2); await touche("Enter");
    await page.evaluate(() => { document.activeElement.value = ""; });
    await page.keyboard.type("1234"); await touche("Enter"); await touche("ArrowDown"); await touche("Enter");
    await voir(".g-chaines", "Chaîne 1");
  });
  await etape("Guide : horaire reçu, chaîne dans le coin, nom du fournisseur affiché tel quel", async () => {
    await voir(".g-info h1", "Émission 72"); await joue();
    await touche("ArrowDown"); await voir(".g-info", "Télé <b>Québec</b> & cie");
    assert.equal((await etat()).ch, 1);
    const enCours = () => page.$$eval(".g-ch.joue", (l) => l.map((e) => e.querySelectorAll(".num .ic").length + " " + e.querySelector(".num").textContent)); // pas celle qu'on vise
    assert.deepEqual(await enCours(), ["1 1"]);
    await touche("Enter"); await joue(); await touche("ArrowLeft"); await photo("liste-en-cours"); assert.deepEqual(await page.$$eval(".l-ch.joue .num", (l) => l.map((e) => e.textContent)), ["2"]);
    await touche("Backspace", 2); await voir(".g-chaines", "Chaîne 1"); assert.deepEqual(await enCours(), ["1 2"]); await photo("guide-en-cours-vise");
    await touche("ArrowUp"); await touche("Enter"); await joue(); await touche("Backspace", 2); await voir(".g-info h1", "Émission 72"); await touche("ArrowDown");
    await photo("guide-serveur");
  });
  await etape("Retour tenu : le plein écran, du guide, d’un panneau, du menu et des films", async () => {
    const plein = async (ch) => { await long("Backspace"); await joue(); const e = await etat(); assert.deepEqual([e.nom, e.ch], ["lecture", ch]); assert.equal(await page.locator(".panneau, .ouverte.l-liste, .ouvert#menu").count(), 0); };
    await plein(1); await touche("ArrowLeft"); await voir(".l-liste.ouverte", "Chaîne 1"); await plein(1); // la liste se ferme, on reste là
    await page.waitForTimeout(100); await touche("Backspace"); await voir(".g-chaines", "Chaîne 1"); await touche("ArrowDown", 3); await long(); await voir(".panneau", "favoris"); await plein(1);
    await touche("Backspace", 2); await touche("ArrowLeft", 2); await voir("#menu.ouvert", "Films"); await touche("ArrowDown"); await touche("Enter"); await voir(".v-titre", "Films"); assert.equal((await etat()).etat, "arret"); await plein(1);
    await touche("Backspace", 2); await voir(".g-info h1", "Émission 72"); await touche("ArrowDown"); assert.equal((await etat()).nom, "guide");
  });
  await etape("Guide : une chaîne sur 3000 ne charge que l’horaire à l’écran", async () => {
    const avant = s.journal.length;
    await touche("PageDown", 30); await page.waitForTimeout(700);
    const n = s.journal.slice(avant).filter((u) => u.includes("simple_data")).length;
    assert.ok(n > 0 && n <= 40, n + " demandes");
  });
  await etape("Guide : émission à venir, rappel", async () => {
    await touche("ArrowDown"); await voir(".g-info h1", "Émission 72"); await touche("ArrowRight", 2); await voir(".g-info h1", "Émission 74");
    await touche("Enter"); await voir(".panneau", "Me le rappeler"); await touche("Enter");
    assert.equal(await page.evaluate(() => window.KT_APPLI.perso.rappels.length), 1);
    await touche("Backspace");
  });
  await etape("Plein écran : zapper, liste, chaîne d’avant, numéro", async () => {
    await touche("Enter"); await joue();
    const a = (await etat()).ch;
    await touche("ArrowUp"); assert.equal((await etat()).ch, a + 1);
    await touche("ArrowRight"); assert.equal((await etat()).ch, a);
    await touche("ArrowLeft"); await touche("ArrowDown", 3); await touche("Enter"); assert.equal((await etat()).ch, a + 3);
    await page.keyboard.type("21"); await voir(".numero", "Chaîne 21"); await page.waitForTimeout(1800);
    assert.equal((await etat()).ch, 21); await joue();
  });
  await etape("Une seule connexion à la fois chez le fournisseur", async () => {
    const avant = s.journal.length;
    await page.waitForTimeout(5000);
    assert.deepEqual([...new Set(s.journal.slice(avant).filter((u) => u.startsWith("/live")))], ["/live/essai/1234/5020.m3u8"]);
  });
  await etape("Reprise : depuis le début, puis revenir au direct", async () => {
    await touche("Enter"); await voir(".l-barre", "Depuis le début"); await touche("ArrowRight"); await touche("Enter");
    await page.waitForTimeout(300);
    assert.ok(s.journal.some((u) => /^\/timeshift\/essai\/1234\/60\/\d{4}-\d\d-\d\d:\d\d-00\/5020\./.test(decodeURIComponent(u))), "adresse de reprise");
    await voir(".l-barre", "Reprise"); const demandes = () => s.journal.filter((u) => u.startsWith("/timeshift/")).map((u) => decodeURIComponent(u).split("/").slice(4, 6)), minute = (i) => Number(demandes().slice(i)[0][1].slice(-2));
    // L'émission dure depuis 10 minutes : on avance de 3, puis au plus loin, puis on recule de 1
    await touche("Escape", 1); await touche("ArrowUp"); await voir(".l-jauge .vise", ""); await touche("ArrowDown"); assert.equal(await page.locator(".l-jauge .vise").count(), 0); await touche("ArrowUp"); assert.equal(await page.locator(".l-jauge .vise").count(), 1);
    await touche("ArrowRight", 3); await voir(".l-jauge .vise b", "3:00"); await photo("reprise-avancer"); await page.waitForTimeout(1100); assert.deepEqual([minute(-1), demandes().slice(-1)[0][0]], [3, "57"]); await joue(); assert.ok((await etat()).pos >= 180);
    await touche("ArrowRight", 15); await page.waitForTimeout(1100); assert.equal(minute(-1), 9); await joue(); await touche("ArrowLeft"); await page.waitForTimeout(1100); assert.equal(minute(-1), 8); await joue();
    await page.evaluate(() => window.KT_TOUCHE("arret")); await voir(".g-chaines", "Chaîne 21");
    assert.equal((await etat()).direct, true);
  });
  await etape("Direct : reculer, avancer jusqu’au direct, pause courte et longue", async () => {
    const reprises = () => s.journal.filter((u) => u.startsWith("/timeshift/")).map((u) => decodeURIComponent(u).split("/").slice(4, 6)), avant = reprises().length;
    const pauseFinie = async (secondes) => { await touche("Enter"); await touche("Enter"); await page.waitForFunction(() => window.KT_APPLI.lecteur.etat === "pause"); await voir(".l-barre", "En pause"); await page.evaluate((x) => { const v = Date.now; Date.now = () => v() + x * 1000; }, secondes); };
    const reculDe = (min) => { const [duree, debut] = reprises().slice(-1)[0]; return [Number(debut.slice(-2)), Number(duree)].join() === [10 - min, 50 + min].join(); };
    await touche("Enter"); await joue();
    // Haut, de la barre aux boutons, puis sur la barre ; 2 minutes au premier appui, 1 de plus ensuite
    await touche("Enter"); await touche("ArrowUp"); assert.equal(await page.locator(".l-jauge .vise").count(), 1);
    await touche("ArrowLeft", 3); assert.match(await page.textContent(".l-jauge .vise b"), /^\d+ h 0?6$/); await photo("direct-reculer"); await page.waitForTimeout(1100);
    assert.ok(reculDe(4), JSON.stringify(reprises().slice(-1))); await joue(); await voir(".l-barre", "En différé"); await photo("direct-differe");
    await touche("ArrowRight", 2); await page.waitForTimeout(1100); assert.ok(reculDe(2)); await joue();
    await touche("ArrowRight", 3); await voir(".l-jauge b", "En direct"); await page.waitForTimeout(1100); assert.equal((await etat()).direct, true); await joue();
    // Pause courte : le même flux continue. Longue : le rattrapage, un peu avant l'arrêt
    const n = reprises().length; assert.equal(n, avant + 2);
    await pauseFinie(20); await photo("direct-pause"); await touche("Enter"); await joue(); assert.equal((await etat()).direct, true); assert.equal(reprises().length, n);
    await touche("Escape"); await pauseFinie(300); await touche("Enter"); await page.waitForTimeout(300); assert.equal(reprises().length, n + 1); await joue();
    assert.ok([9, 10].includes(Number(reprises().slice(-1)[0][1].slice(-2))), "là où on était"); await voir(".l-barre", "En différé");
    await touche("ArrowDown"); await touche("ArrowRight"); await touche("Enter"); await joue(); assert.equal((await etat()).direct, true);
    // Fin d'une émission en différé : la suivante s'enchaîne, depuis son début
    await page.evaluate(() => { const A = window.KT_APPLI, c = A.lecteur.media.chaine; A.allerA(c, A.emissionDe(c, A.instant()).d - 300); }); await joue(); assert.deepEqual(reprises().slice(-1)[0][1].slice(-2), "55");
    await page.evaluate(() => { const A = window.KT_APPLI, L = A.lecteur; L.pos = L.duree - 5; L.etat = "fin"; A.ecran.lecteurChange("etat"); });
    await page.waitForTimeout(300); assert.ok(reculDe(10), JSON.stringify(reprises().slice(-1))); await joue(); await page.evaluate(() => window.KT_APPLI.jouerChaine(window.KT_APPLI.lecteur.media.chaine)); await joue();
    // Sans rattrapage : pause seulement, et on le dit
    await touche("PageDown"); await joue(); await touche("Enter"); await touche("ArrowUp"); await voir("body", "n’offre pas le rattrapage");
    await page.evaluate(() => window.KT_TOUCHE("arret")); await voir(".g-chaines", "Chaîne 21"); await touche("ArrowDown"); // de la 20 à la 21
  });
  await etape("Flux qui tombe : relancé tout seul", async () => {
    s.panne.flux = 2; await touche("ArrowDown"); await touche("Enter"); await joue(); assert.equal((await etat()).ch, 22);
    await touche("Escape", 2);
  });
  await etape("Favori, catégorie Favoris, catégorie masquée", async () => {
    await long(); await voir(".panneau", "Ajouter aux favoris"); await touche("Enter");
    await touche("ArrowLeft"); await voir(".g-cats", "Favoris"); await photo("categories");
    await touche("PageUp", 3); await touche("Enter"); await voir(".g-ch", "Chaîne 22");
    assert.equal(await page.locator(".g-ch").count(), 1);
    await touche("ArrowLeft"); await touche("ArrowDown", 2); await long(); await choisir("Masquer cette");
    assert.equal(await page.evaluate(() => window.KT_APPLI.perso.masquees.length), 1);
  });
};
const videos = async ({ page, etape, touche, long, voir, etat, joue, photo }) => {
  await etape("Films : fiche, lecture, reprise à la bonne place", async () => {
    await touche("ArrowLeft", 2); await touche("ArrowDown"); await touche("Enter"); await voir(".v-carte", "Film 1");
    await touche("ArrowRight", 2); await touche("ArrowDown"); await touche("Enter"); await voir(".v-fiche", "Une histoire d’essai");
    await touche("Enter"); await joue(); assert.equal((await etat()).video, "Film 8");
    await touche("ArrowRight"); await page.waitForTimeout(700); assert.ok((await etat()).pos > 8);
    await touche("Enter"); assert.equal((await etat()).etat, "pause"); await photo("film"); await touche("Enter");
    await page.evaluate(() => { window.KT_APPLI.perso.positions.film8 = { s: 2520, d: 5400 }; });
    await page.evaluate(() => window.KT_TOUCHE("arret")); await voir(".v-fiche h1", "Film 8");
    await long("Backspace"); await joue(); assert.equal((await etat()).video, "Film 8"); await page.evaluate(() => window.KT_TOUCHE("arret")); await voir(".v-fiche h1", "Film 8"); // Retour tenu : on y revient
    await touche("Backspace"); await touche("Backspace");
  });
  await etape("Séries : saisons, épisodes", async () => {
    await touche("ArrowLeft"); await touche("ArrowDown"); await touche("Enter"); await voir(".v-carte", "Série 1");
    await touche("ArrowRight"); await touche("Enter"); await voir(".v-fiche", "Saison 2"); await voir(".v-fiche", "Regarder S1 É1");
    await touche("ArrowDown", 3); await touche("Enter"); await joue(); assert.equal((await etat()).video, "Épisode 2");
    await page.evaluate(() => window.KT_TOUCHE("arret")); await touche("Backspace"); await touche("Backspace");
  });
};
const reste = async ({ page, etape, touche, voir, etat, joue, photo }) => {
  await etape("Recherche : clavier à l’écran, chaînes et films", async () => {
    await touche("ArrowLeft", 2); await touche("ArrowUp"); await touche("Enter"); await voir(".r-t", "a");
    await page.keyboard.type("film 71"); await voir(".r-res", "Film 71"); await photo("recherche-serveur");
    await touche("Backspace", 7); await page.keyboard.type("quebec"); await voir(".r-res", "Télé <b>Québec</b>");
    await touche("ArrowRight", 6); await touche("Enter"); await joue(); assert.equal((await etat()).ch, 2);
    await touche("Escape", 2);
  });
  await etape("Réglages : abonnement, catégories, puis rouvrir l’appli", async () => {
    await touche("ArrowLeft", 2); await touche("ArrowDown", 3); await touche("Enter"); await voir(".s-lignes", "Jusqu’au"); await voir(".s-lignes", "20 sur 20");
    await photo("reglages");
    await page.reload(); await voir(".g-chaines", "Chaîne"); assert.equal((await etat()).ch, 2);
  });
  await etape("Abonnement expiré : message clair", async () => {
    await page.evaluate(() => { const c = JSON.parse(localStorage["kontrolshoptv:comptes"]); c[0].utilisateur = "expire"; localStorage["kontrolshoptv:comptes"] = JSON.stringify(c); });
    await page.reload(); await voir(".avis", "expiré");
  });
};
const classement = async ({ page, etape, touche, long, choisir, voir, joue, photo }) => {
  const noms = () => page.$$eval(".g-ch .nom", (l) => l.map((e) => e.textContent));
  await etape("Déplacer une chaîne, annuler, déposer", async () => {
    const avant = await noms();
    await touche("ArrowDown", 3); await long(); await choisir("Déplacer"); await voir(".g-info h1", "Place 4 sur 3000");
    await touche("ArrowUp", 2); await voir(".g-info h1", "Place 2"); await photo("deplacer"); await touche("Backspace");
    assert.deepEqual(await noms(), avant);
    await long(); await choisir("Déplacer"); await touche("ArrowUp", 2); await touche("Enter");
    assert.deepEqual((await noms()).slice(0, 4), [avant[0], avant[3], avant[1], avant[2]]);
  });
  await etape("Masquer une chaîne : partie du guide, l’ordre reste", async () => {
    const avant = await noms();
    await touche("ArrowDown"); await long(); await photo("options-chaine"); await choisir("Masquer cette chaîne");
    assert.deepEqual((await noms()).slice(0, 3), [avant[0], avant[1], avant[3]]); await photo("masquee");
  });
  await etape("Classer par nom, puis revenir à mon ordre", async () => {
    const moi = await noms();
    await long(); await choisir("Classer"); await photo("classer"); await choisir("Par nom"); assert.notDeepEqual(await noms(), moi);
    await touche("PageUp", 400); assert.deepEqual((await noms()).slice(0, 2), ["FR: Chaîne 1", "FR: Chaîne 3"]);
    await long(); await choisir("Classer"); await choisir("Mon ordre"); await touche("PageUp", 2); assert.deepEqual(await noms(), moi);
  });
  await etape("Options d’une catégorie : chaînes à montrer", async () => {
    await touche("ArrowLeft"); await touche("ArrowDown"); const nb = () => page.$eval(".g-cats .vise small", (e) => Number(e.textContent)); const n = await nb();
    await long(); await choisir("Choisir les chaînes"); await touche("ArrowDown", 2); await touche("Enter"); await touche("ArrowDown"); await touche("Enter"); await photo("chaines-a-montrer"); await touche("Backspace");
    assert.equal(await nb(), n - 2);
  });
  await etape("Rouvrir l’appli : ordre et chaînes masquées gardés ; les remettre", async () => {
    await page.reload(); await voir(".g-chaines", "Chaîne 1");
    assert.equal(await page.evaluate(() => window.KT_APPLI.perso.cachees.length), 3);
    assert.equal((await page.evaluate(() => window.KT_APPLI.chainesDe("toutes").map((c) => c.num)))[1], 4);
    await touche("ArrowLeft", 2); await touche("ArrowDown", 3); await touche("Enter"); await voir(".s-lignes", "Chaînes masquées"); await photo("reglages-classement");
    await touche("ArrowDown", 3); await touche("Enter"); await voir(".panneau", "Tout remettre"); await touche("Enter"); await touche("Backspace"); 
    assert.equal(await page.evaluate(() => window.KT_APPLI.perso.cachees.length), 2);
  });
  await etape("Plein écran : l’heure et la résolution, le temps des options", async () => {
    await touche("ArrowLeft"); await touche("ArrowUp", 3); await touche("Enter"); await voir(".g-chaines", "Chaîne"); await touche("Enter"); await joue();
    await touche("Enter"); await voir(".l-horloge", " h"); await voir(".l-image", " × "); await photo("plein-ecran-options");
    await touche("Backspace"); await page.waitForTimeout(100);
    assert.equal(await page.$eval(".l-horloge", (e) => e.textContent), ""); assert.equal(await page.isVisible(".l-image"), false);
    await touche("Enter"); await touche("ArrowRight", 9); await touche("Enter"); await voir(".panneau", "Format de l’image"); await photo("plein-ecran-panneau");
  });
};
const rayons = async ({ s, page, etape, touche, long, choisir, voir, photo }) => {
  const cartes = () => page.$$eval(".v-carte > span", (l) => l.map((e) => e.textContent));
  const petits = () => page.$$eval(".v-carte > small", (l) => l.map((e) => e.textContent));
  const rangs = () => page.$$eval(".v-cats .rangee", (l) => l.map((e) => e.textContent));
  const jour = (film) => (Number(film.slice(5)) - 1) * 37 % 90;
  await etape("Films : classer par date d’ajout, de sortie, par nom", async () => {
    await touche("ArrowLeft", 2); await touche("ArrowDown"); await touche("Enter"); await voir(".v-carte", "Film 1");
    await photo("films"); await long(); await photo("films-categorie"); await choisir("Classer les films"); await photo("films-classer"); await choisir("Date d’ajout");
    const l = await cartes(); assert.equal(jour(l[0]), 89); assert.deepEqual(l.map(jour), l.map((x, i) => 89 - i)); assert.match((await petits())[0], /^\d+(er)? \S+ 20\d\d$/); await photo("films-ajout");
    await long(); await choisir("Classer"); await choisir("Date de sortie"); const an = await petits(); assert.equal(an[0], "2024"); assert.deepEqual(an, an.slice().sort().reverse());
    await long(); await choisir("Classer"); await choisir("Par nom"); assert.deepEqual((await cartes()).slice(0, 3), ["Film 1", "Film 2", "Film 3"]);
  });
  await etape("Films : déplacer, masquer, ajouter à ma liste", async () => {
    await touche("ArrowRight", 2); await long(); await photo("film-options"); await choisir("Déplacer"); await voir(".v-pied", "Place 2 sur 90");
    await touche("ArrowDown"); await photo("film-deplacer"); await touche("Backspace"); assert.equal((await cartes())[1], "Film 2");
    await long(); await choisir("Déplacer"); await touche("ArrowLeft"); await touche("Enter"); assert.deepEqual((await cartes()).slice(0, 3), ["Film 2", "Film 1", "Film 3"]);
    await touche("ArrowRight"); await long(); await choisir("Masquer ce film"); assert.deepEqual((await cartes()).slice(0, 2), ["Film 2", "Film 3"]);
    await long(); await choisir("Ajouter à ma liste"); assert.equal((await rangs())[0], "Ma liste");
  });
  await etape("Films : tout l’abonnement, seulement sur demande, sans le film masqué", async () => {
    await touche("ArrowLeft", 2); await touche("ArrowUp"); await voir(".v-message", "Appuie sur OK"); await page.waitForTimeout(500);
    const tous = () => s.journal.filter((u) => /get_vod_streams$/.test(u)).length; assert.equal(tous(), 0);
    await touche("Enter"); await voir(".v-carte", "Film 2"); assert.equal(tous(), 1); assert.ok(!(await cartes()).includes("Film 1")); await photo("films-tous"); await touche("Backspace");
  });
  await etape("Films : déplacer et masquer une catégorie", async () => {
    await touche("ArrowDown", 2); await long(); await choisir("Déplacer cette"); await touche("ArrowDown"); await photo("films-ranger"); await touche("Enter");
    assert.deepEqual((await rangs()).slice(2, 5), ["Films 1", "Films 3", "Films 2"]);
    await long(); await choisir("Masquer cette"); assert.deepEqual((await rangs()).slice(2, 5), ["Films 1", "Films 3", "Films 4"]);
  });
  await etape("Séries : dernier épisode ajouté ; puis les Réglages", async () => {
    await touche("ArrowLeft"); await touche("ArrowDown"); await touche("Enter"); await voir(".v-carte", "Série 1");
    await long(); await photo("series-options"); await choisir("Classer"); await photo("series-classer"); await choisir("Dernier épisode"); assert.equal((await cartes())[0], "Série 20"); await photo("series-episode");
    await touche("ArrowRight"); await long(); await choisir("Masquer cette série"); assert.notEqual((await cartes())[0], "Série 20");
    await page.reload(); await voir(".g-chaines", "Chaîne 1");
    await touche("ArrowLeft", 2); await touche("ArrowDown", 3); await touche("Enter"); await voir(".s-lignes", "Abonnements"); await touche("ArrowDown", 7); await voir(".s-lignes", "7 sur 8"); await photo("reglages-films");
    await touche("Enter"); await voir(".panneau", "Remettre l’ordre"); await photo("reglages-films-categories"); await choisir("Remettre"); await voir(".panneau", "Films 2"); await choisir("Tout montrer"); await touche("Backspace"); await voir(".s-lignes", "8 sur 8");
    await touche("ArrowDown"); await touche("Enter"); await voir(".panneau", "Film 1"); await choisir("Tout remettre");
    await touche("ArrowDown", 3); await touche("Enter"); await choisir("Série 20"); await touche("ArrowDown"); await touche("Enter"); await choisir("Dernier épisode");
    assert.deepEqual(await page.evaluate(() => { const p = window.KT_APPLI.perso; return [p.film.cachees.length, p.serie.cachees.length, p.film.masquees.length, p.serie.tri]; }), [0, 0, 0, "ajout"]);
  });
  await etape("Guide : déplacer une catégorie, gardée en rouvrant", async () => {
    await touche("ArrowLeft"); await touche("ArrowUp", 3); await touche("Enter"); await voir(".g-chaines", "Chaîne 1"); await touche("ArrowLeft"); await touche("ArrowDown", 3); await long(); await photo("guide-categorie"); await choisir("Déplacer cette");
    await touche("ArrowLeft"); await photo("guide-ranger"); await touche("Enter");
    const noms = () => page.evaluate(() => window.KT_APPLI.categoriesVues().slice(0, 3).map((c) => c.nom)); assert.deepEqual(await noms(), ["Groupe 3", "Groupe 1", "Groupe 2"]);
    await page.reload(); await voir(".g-chaines", "Chaîne 1"); assert.deepEqual(await noms(), ["Groupe 3", "Groupe 1", "Groupe 2"]);
  });
};
const suivi = async ({ s, contexte, page, etape, touche, long, choisir, voir, etat, joue, photo }) => {
  const rangs = () => page.$$eval(".v-cats .rangee", (l) => l.map((e) => e.textContent));
  const carte = (nom) => page.$$eval(".v-carte", (l, nom) => l.map((e) => [e.querySelector("span").textContent, (e.querySelector(".v-nb") || {}).textContent, e.querySelector("small").textContent]).filter((x) => x[0] === nom)[0], nom);
  const attendre = (nom, nb) => page.waitForFunction(([nom, nb]) => [...document.querySelectorAll(".v-carte")].some((e) => e.querySelector("span").textContent === nom && (e.querySelector(".v-nb") || {}).textContent === nb), [nom, nb], { timeout: 8000 });
  const details = () => s.journal.filter((u) => u.includes("get_series_info")).length;
  const auxSeries = async () => { await touche("ArrowLeft", 2); await touche("ArrowDown", 2); await touche("Enter"); await voir(".v-titre", "Séries"); };
  await etape("Suivi : épisodes à voir sur les pochettes à l’écran seulement", async () => {
    s.ajouts[2] = 3; await auxSeries(); await attendre("Série 1", "3"); await attendre("Série 2", "6"); await attendre("Série 18", "3");
    await page.waitForTimeout(600); assert.equal(details(), 18); assert.deepEqual((await rangs()).slice(0, 2), ["Toutes les séries", "Séries 1"]); await photo("suivi-pochettes");
  });
  await etape("Suivi : un épisode écouté, le nombre baisse et la série paraît dans À suivre", async () => {
    await touche("ArrowRight"); await touche("Enter"); await voir(".v-fiche", "Regarder S1 É1"); await touche("Enter"); await joue();
    await touche("ArrowDown"); await voir(".l-boutons", "Épisode suivant"); await touche("ArrowRight"); await touche("Enter"); await page.waitForTimeout(300); assert.equal((await etat()).video, "Épisode 2"); await joue();
    await page.evaluate(() => window.KT_TOUCHE("arret")); await voir(".v-fiche", "Regarder S1 É2"); await voir(".v-fiche", "Suivie"); await photo("suivi-fiche");
    await touche("Backspace"); await attendre("Série 1", "2"); assert.equal((await rangs())[0], "À suivre");
    await touche("Backspace"); await touche("ArrowUp", 3); await voir(".v-carte small", "S1 É2"); assert.equal(await page.locator(".v-carte").count(), 1); await photo("suivi-a-suivre");
  });
  await etape("Suivi : marquer des épisodes comme vus, puis à jour", async () => {
    await touche("ArrowRight"); await touche("Enter"); await voir(".v-fiche", "Regarder S1 É2"); await touche("ArrowDown"); await touche("ArrowRight"); await touche("ArrowDown"); await long(); await photo("suivi-episode"); await choisir("Vu jusqu’ici");
    assert.equal(await page.locator(".v-ep .ic").count(), 1); await touche("Backspace"); await voir(".v-message", "Tu es à jour"); await photo("suivi-a-jour");
    await touche("ArrowDown", 2); await page.waitForTimeout(400); assert.equal((await carte("Série 1"))[1], "");
  });
  await etape("Suivi : nouvel épisode en ligne, l’appli rouverte", async () => {
    s.ajouts[1] = 1; await page.waitForTimeout(2200); await page.reload(); await voir(".g-chaines", "Chaîne 1");
    const avant = details(); await auxSeries(); await attendre("Série 1", "1"); await page.waitForTimeout(600);
    assert.equal(details() - avant, 1, "une seule série redemandée"); // les autres étaient gardées
    await touche("ArrowUp", 3); await voir(".v-carte small", "S2 É2 · nouveau"); await photo("suivi-nouveau");
  });
  await etape("Suivi : suivre à la main, liste des séries suivies, ne plus suivre", async () => {
    await touche("ArrowDown", 2); await touche("ArrowRight", 2); await long(); await photo("suivi-options"); await choisir("Suivre cette série");
    await touche("ArrowRight"); await long(); await choisir("série comme vue"); await attendre("Série 3", "");
    await touche("ArrowLeft", 3); await touche("ArrowUp", 2); await voir(".v-carte small", "S1 É1"); assert.deepEqual([(await carte("Série 2"))[1], await carte("Série 3")], ["6", undefined]);
    await long(); await voir(".panneau", "Série 3À jour"); await photo("suivi-liste"); await choisir("Série 1"); await touche("Backspace");
    assert.equal(await page.locator(".v-carte").count(), 1);
    await touche("ArrowRight"); await long(); await choisir("Ne plus suivre"); await voir(".v-message", "Tu es à jour");
  });
  await etape("Suivi : vu et non vu, de la pochette et de la fiche", async () => {
    await touche("ArrowDown", 2); await touche("ArrowRight", 3); await long(); await photo("suivi-non-vue"); await choisir("série comme non vue"); await attendre("Série 3", "3");
    await touche("Enter"); await voir(".v-fiche", "Regarder S1 É1"); const vus = () => page.locator(".v-ep .ic").count();
    await touche("ArrowDown"); await long(); await photo("suivi-saison"); await choisir("saison comme vue"); assert.equal(await vus(), 2);
    await touche("ArrowDown"); await long(); await choisir("Marquer comme non vu"); assert.equal(await vus(), 1);
    await touche("ArrowUp", 2); await long(); await choisir("série comme vue"); await voir(".v-fiche", "Revoir S1 É1"); await long(); await choisir("série comme non vue"); await voir(".v-fiche", "Regarder S1 É1"); assert.equal(await vus(), 0);
    await touche("Backspace"); await attendre("Série 3", "3");
  });
};
const telephone = async ({ s, page, etape, touche, voir, photo }) => {
  const mobile = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const tel = await mobile.newPage(), defauts = [];
  tel.on("pageerror", (e) => defauts.push(e.message)); tel.on("console", (m) => { if (m.type() === "error") defauts.push(m.text()); });
  const photoTel = async (nom) => { if (photos) await tel.screenshot({ path: `${photos}/tel-${nom}.png`, fullPage: true }); };
  const dit = (sel, texte) => tel.waitForFunction(([a, b]) => (document.querySelector(a) || {}).textContent?.includes(b), [sel, texte], { timeout: 15000 });
  // Le code est lu à l'écran, comme par l'appareil photo
  const scanner = async () => {
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve("jsqr") });
    const image = (await page.screenshot()).toString("base64");
    return page.evaluate(async (b) => {
      const i = new Image(); i.src = "data:image/png;base64," + b; await i.decode();
      const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0);
      const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); return r && r.data;
    }, image);
  };
  let lien;
  await etape("Téléphone : le code de la télé se scanne et ouvre la page", async () => {
    await photo("connexion-code"); lien = await scanner();
    assert.match(lien, /^http:\/\/127\.0\.0\.1:\d+\/tv\/#[\w-]{43}$/);
    await tel.goto(SITE + "tv/"); await dit("h1", "Scanne le code"); await photoTel("sans-code");
    await tel.goto(lien); await dit("h1", "Connecte ta télé"); await photoTel("formulaire");
  });
  await etape("Téléphone : accès refusés, dit sur la télé et sur le téléphone", async () => {
    await tel.click("button"); await dit(".message", "adresse du serveur");
    await tel.fill("[name=serveur]", `localhost:${s.port}`); await tel.click("button"); await dit(".message", "Entre le nom");
    await tel.fill("[name=utilisateur]", "essai"); await tel.fill("[name=motDePasse]", "mauvais"); await tel.click("button");
    await voir(".c-message", "refusé"); await photo("connexion-recu"); await dit(".message", "refusé"); await photoTel("refuse");
  });
  await etape("Téléphone : lien complet du fournisseur, puis les chaînes", async () => {
    await tel.fill("[name=serveur]", `http://localhost:${s.port}/get.php?username=essai&password=1234&type=m3u_plus`);
    await tel.fill("[name=nom]", "Chalet"); assert.deepEqual(await tel.$$eval("input", (l) => l.map((i) => i.value)), [`http://localhost:${s.port}`, "essai", "1234", "Chalet"]);
    await tel.click("button"); await voir(".g-chaines", "Chaîne 1"); await dit("h1", "C’est connecté"); await photoTel("fini");
    assert.equal(await page.evaluate(() => window.KT_APPLI.compte.nom), "Chalet"); assert.deepEqual(defauts, []);
  });
  await etape("Téléphone : rien de lisible au passage, message effacé, autre code à chaque fois", async () => {
    const c = boite(lien.split("#")[1]), lire = (q, o) => fetch(SITE + "tv/relais.php?" + q, o).then(async (r) => [r.status, await r.json(), r.headers.get("access-control-allow-origin")]);
    assert.deepEqual(await lire("c=" + c), [200, {}, "*"]);
    const poster = (corps) => fetch(SITE + "tv/relais.php", { method: "POST", body: new URLSearchParams(corps) }).then((r) => r.status);
    assert.deepEqual([await poster({ c: "../x", m: "a".repeat(90) }), await poster({ c, m: "<b>" }), await poster({ c, m: "a".repeat(4001) }), (await lire("c[]=1"))[0]], [400, 400, 400, 400]);
    const un = "a".repeat(90), deux = "b".repeat(90);
    await poster({ c, m: un }); assert.deepEqual((await lire(`c=${c}&suivi=1`))[1], {}); await poster({ c, m: deux });
    await lire(`c=${c}&e=refuse&d=${un.slice(0, 20)}`); assert.deepEqual((await lire("c=" + c))[1], { m: deux }); // réponse à l'ancien : le nouveau reste
    await lire(`c=${c}&e=refuse&d=${deux.slice(0, 20)}`); assert.deepEqual([(await lire("c=" + c))[1], (await lire(`c=${c}&suivi=1`))[1]], [{}, { e: "refuse" }]);
    await page.evaluate(() => window.KT_APPLI.aller("connexion")); await touche("ArrowDown"); assert.notEqual(await scanner(), lien);
  });
  await mobile.close();
};
const PARCOURS = { direct, videos, reste, classement, rayons, suivi, telephone };
const seul = process.argv.includes("--seul") ? process.argv[process.argv.indexOf("--seul") + 1] : null;
const fins = await Promise.allSettled(Object.keys(PARCOURS).filter((n) => !seul || n === seul).map((n) => parcours(n, PARCOURS[n])));
await nav.close();
const rates = fins.filter((f) => f.status === "rejected");
rates.forEach((f) => console.error("✗ " + f.reason.message));
console.log(reussies + " étapes réussies" + (rates.length ? ", " + rates.length + " parcours en échec." : "."));
process.exit(rates.length ? 1 : 0);
