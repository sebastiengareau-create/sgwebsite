// Ouvre l'appli dans un navigateur et la conduit à la télécommande, contre le
// faux fournisseur : connexion, guide, direct, zapping, reprise, films,
// séries, recherche, réglages, panne de flux.
//   npm run test:parcours          (photos : --photos <dossier>)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { demarrerFauxServeur } from "./faux-serveur.mjs";

let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch (e) { ({ chromium } = createRequire("/opt/node22/lib/node_modules/")("playwright")); }
const photos = process.argv.includes("--photos") ? process.argv[process.argv.indexOf("--photos") + 1] : null;
const nav = await chromium.launch();
let reussies = 0;

// Quatre parcours indépendants, menés en même temps : chacun a son serveur et
// son navigateur (ses propres données).
async function parcours(groupe, etapes) {
  const s = await demarrerFauxServeur(0);
  const contexte = await nav.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await contexte.newPage();
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.stack || e.message));
  const touche = async (t, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(t); await page.waitForTimeout(40); } };
  const long = async () => { await page.keyboard.down("Enter"); await page.waitForTimeout(650); await page.keyboard.up("Enter"); };
  const voir = (sel, texte) => page.waitForFunction(([a, b]) => [...document.querySelectorAll(a)].some((e) => e.textContent.includes(b)), [sel, texte], { timeout: 8000 });
  const etat = () => page.evaluate(() => { const A = window.KT_APPLI, m = A.lecteur.media; return { nom: A.nom, etat: A.lecteur.etat, ch: m && m.chaine && m.chaine.num, direct: !!(m && m.direct), video: m && m.video && m.video.nom, pos: A.lecteur.pos }; });
  const joue = () => page.waitForFunction(() => window.KT_APPLI.lecteur.etat === "lecture" && window.KT_APPLI.lecteur.pos > 0, null, { timeout: 15000 });
  const photo = async (nom) => { if (photos) { await page.waitForTimeout(250); await page.screenshot({ path: `${photos}/${nom}.png` }); } };
  const etape = async (nom, f) => { try { await f(); assert.deepEqual(erreurs, []); reussies++; console.log("✓ " + nom); } catch (e) { console.error("✗ " + nom + "\n  " + e.message + "\n  " + JSON.stringify(await etat().catch(() => 0))); await photo("echec-" + groupe); throw new Error(nom); } };

  await page.goto(`http://localhost:${s.port}/appli/`);
  if (groupe !== "direct") {
    await page.evaluate((port) => window.KT_APPLI.ajouterCompte({ id: "c1", nom: "Maison", serveur: `http://localhost:${port}`, utilisateur: "essai", motDePasse: "1234" }), s.port);
    await voir(".g-chaines", "Chaîne 1");
  }
  try { await etapes({ s, page, etape, touche, long, voir, etat, joue, photo }); } finally { await contexte.close(); s.fermer(); }
}

const direct = async ({ s, page, etape, touche, long, voir, etat, joue, photo }) => {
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
    await photo("guide-serveur");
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
    await touche("Enter"); await voir(".l-barre", "Depuis le début"); await touche("Enter");
    await page.waitForTimeout(300);
    assert.ok(s.journal.some((u) => /^\/timeshift\/essai\/1234\/60\/\d{4}-\d\d-\d\d:\d\d-00\/5020\./.test(decodeURIComponent(u))), "adresse de reprise");
    await voir(".l-barre", "Reprise"); await touche("Escape"); await touche("Escape"); await voir(".g-chaines", "Chaîne 21");
    assert.equal((await etat()).direct, true);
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
    await touche("ArrowLeft"); await touche("ArrowDown", 2); await long(); await voir(".panneau", "Masquer cette"); await touche("ArrowDown", 2); await touche("Enter");
    assert.equal(await page.evaluate(() => window.KT_APPLI.perso.masquees.length), 1);
  });
};
const videos = async ({ page, etape, touche, voir, etat, joue, photo }) => {
  await etape("Films : fiche, lecture, reprise à la bonne place", async () => {
    await touche("ArrowLeft", 2); await touche("ArrowDown"); await touche("Enter"); await voir(".v-carte", "Film 1");
    await touche("ArrowRight", 2); await touche("ArrowDown"); await touche("Enter"); await voir(".v-fiche", "Une histoire d’essai");
    await touche("Enter"); await joue(); assert.equal((await etat()).video, "Film 8");
    await touche("ArrowRight"); await page.waitForTimeout(700); assert.ok((await etat()).pos > 8);
    await touche("Enter"); assert.equal((await etat()).etat, "pause"); await photo("film"); await touche("Enter");
    await page.evaluate(() => { window.KT_APPLI.perso.positions.film8 = { s: 2520, d: 5400 }; });
    await page.evaluate(() => window.KT_TOUCHE("arret")); await voir(".v-fiche h1", "Film 8");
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
const classement = async ({ page, etape, touche, long, voir, joue, photo }) => {
  const noms = () => page.$$eval(".g-ch .nom", (l) => l.map((e) => e.textContent));
  const choisir = async (texte) => {
    await touche("ArrowUp", 8);
    for (let n = 0; n < 14; n++) { if (await page.evaluate((x) => { const v = document.querySelector(".panneau .vise"); return !!v && v.textContent.includes(x); }, texte)) return touche("Enter"); await touche("ArrowDown"); }
    throw new Error("Absent du panneau : " + texte);
  };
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
const fins = await Promise.allSettled([parcours("direct", direct), parcours("videos", videos), parcours("reste", reste), parcours("classement", classement)]);
await nav.close();
const rates = fins.filter((f) => f.status === "rejected");
rates.forEach((f) => console.error("✗ " + f.reason.message));
console.log(reussies + " étapes réussies" + (rates.length ? ", " + rates.length + " parcours en échec." : "."));
process.exit(rates.length ? 1 : 0);
