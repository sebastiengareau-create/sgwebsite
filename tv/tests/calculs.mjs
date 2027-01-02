// Vérifie ce qui ne demande pas d'écran : adresse et réponses des
// fournisseurs, horaire, grille, adresses des flux, recherche.
//   npm run test:tv (à la racine) ou npm test (dans tv/)
import assert from "node:assert/strict";
import { lireAdresse, decoder64, lireCompte, lireChaines, lireGuide, lireDetailSerie, lireFilms, lireSeries, debutReprise, decalageServeur, creerXtream } from "../src/xtream.js";
import { casesGrille, caseA, emissionA, creerGuide } from "../src/guide.js";
import { creerJumelage, boite, chiffrer, dechiffrer, cleValide } from "../src/jumelage.js";
import { aPlat, prochain, restants } from "../src/suivi.js";
import { classer, deplacer, reporter, creerPorteur } from "../src/classement.js";
import { plusRecente, lireAnnonce } from "../src/versions.js";
import { qualite, chercher, fenetre, duree, chrono, heure, jourRelatif, maintenant } from "../src/outils.js";
// lecteur.js touche à l'écran : on lui en donne un faux
globalThis.window = {}; globalThis.document = { getElementById: () => null };
if (!globalThis.navigator) globalThis.navigator = { userAgent: "" };
const { formatsAEssayer, minuteReprise } = await import("../src/lecteur.js");

let n = 0;
const test = async (nom, f) => { try { await f(); n++; console.log("✓ " + nom); } catch (e) { console.error("✗ " + nom + "\n  " + e.message); process.exitCode = 1; } };
const b64 = (t) => Buffer.from(t).toString("base64");

await test("Adresse : avec ou sans http, barre de trop, lien complet du fournisseur", () => {
  assert.equal(lireAdresse("serveur.com:8080/").serveur, "http://serveur.com:8080");
  assert.equal(lireAdresse(" HTTPS://Serveur.com ").serveur, "https://serveur.com");
  assert.deepEqual(lireAdresse("http://a.tv:80/get.php?username=jo&password=p%40s&type=m3u_plus"), { serveur: "http://a.tv", utilisateur: "jo", motDePasse: "p@s" });
  assert.equal(lireAdresse("http://a.tv/c/player_api.php").serveur, "http://a.tv/c");
  for (const x of ["", "pas une adresse", "http://"]) assert.throws(() => lireAdresse(x), { code: "adresse" });
});
await test("Titres en base64, en accents, ou en texte nu", () => {
  assert.equal(decoder64(b64("Téléjournal à 22 h")), "Téléjournal à 22 h");
  assert.equal(decoder64("Hockey du samedi"), "Hockey du samedi");
  for (const t of ["News", "Film", "Info", "Cops", "Télé"]) assert.equal(decoder64(t), t);
  assert.equal(decoder64(null), "");
});
await test("Compte : refusé, expiré, désactivé, mauvais serveur, valide", () => {
  assert.throws(() => lireCompte({ user_info: { auth: 0 } }), { code: "refuse" });
  assert.throws(() => lireCompte({ user_info: { auth: 1, status: "Expired" } }), { code: "expire" });
  assert.throws(() => lireCompte({ user_info: { auth: 1, status: "Active", exp_date: "1000" } }), { code: "expire" });
  assert.throws(() => lireCompte({ user_info: { auth: 1, status: "Banned" } }), { code: "inactif" });
  assert.throws(() => lireCompte([]), { code: "reponse" });
  const c = lireCompte({ user_info: { auth: "1", status: "Active", exp_date: null, max_connections: "2", allowed_output_formats: ["ts"] } });
  assert.deepEqual([c.expire, c.connexions, c.formats], [0, 2, ["ts"]]);
});
await test("Chaînes : liste ou objet, nombres en texte, reprise en jours", () => {
  const l = lireChaines({ 0: { stream_id: 7, name: " A ", num: "3", tv_archive: "1", tv_archive_duration: "5", stream_icon: "logo.png" }, 1: { name: "sans id" }, 2: { stream_id: "8", tv_archive: 0, tv_archive_duration: "5" } });
  assert.equal(l.length, 2);
  assert.deepEqual([l[0].id, l[0].nom, l[0].num, l[0].reprise, l[0].logo], ["7", "A", 3, 5, ""]);
  assert.equal(l[1].reprise, 0);
  assert.deepEqual(lireChaines(null), []);
});
await test("Horaire : heure du serveur, ordre, doublons et chevauchements", () => {
  const dec = decalageServeur({ time_now: "2027-01-02 15:00:07", timestamp_now: Date.UTC(2027, 0, 2, 20, 0, 5) / 1000 });
  assert.equal(dec, -18000);
  const l = lireGuide({ epg_listings: [
    { start: "2027-01-02 21:00:00", end: "2027-01-02 22:00:00", title: b64("Deux") },
    { start: "2027-01-02 20:00:00", end: "2027-01-02 21:10:00", title: b64("Un") },
    { start: "2027-01-02 20:00:00", end: "2027-01-02 21:00:00", title: b64("Un") },
    { start: "x", end: "y", title: "brisé" },
  ] }, dec);
  assert.deepEqual(l.map((p) => p.titre), ["Un", "Deux"]);
  assert.equal(l[0].d, Date.UTC(2027, 0, 3, 1) / 1000);
  assert.equal(l[0].f, l[1].d);
  assert.equal(debutReprise(l[0].d, dec), "2027-01-02:20-00");
});
await test("Adresses des flux : direct, reprise, film, épisode ; caractères spéciaux", () => {
  const s = creerXtream({ serveur: "http://a.tv:8080", utilisateur: "jo", motDePasse: "p/1", infos: { decalage: -18000 } }, null);
  const ch = { id: "12", reprise: 2 }, d = Date.UTC(2027, 0, 3, 1) / 1000;
  assert.equal(s.urlDirect(ch, "ts"), "http://a.tv:8080/live/jo/p%2F1/12.ts");
  assert.equal(s.urlReprise(ch, { d, f: d + 3600 }, "m3u8"), "http://a.tv:8080/timeshift/jo/p%2F1/60/2027-01-02:20-00/12.m3u8");
  assert.equal(s.urlVideo({ type: "film", id: "5", ext: "mkv" }), "http://a.tv:8080/movie/jo/p%2F1/5.mkv");
  assert.equal(s.urlVideo({ type: "episode", id: "6", ext: "mp4" }), "http://a.tv:8080/series/jo/p%2F1/6.mp4");
  assert.equal(s.revoyable(ch, { d }, d + 3600), true);
  assert.equal(s.revoyable(ch, { d }, d + 3 * 86400), false);
});
await test("Connexion : chaque panne a son message", async () => {
  const avec = (e) => creerXtream({ serveur: "http://a", utilisateur: "a", motDePasse: "b" }, () => Promise.reject(e)).connecter();
  await assert.rejects(avec({}), { code: "injoignable" });
  await assert.rejects(avec({ statut: 403 }), { code: "refuse" });
  await assert.rejects(avec({ statut: 404 }), { code: "reponse" });
  await assert.rejects(avec({ illisible: true }), { code: "reponse" });
});
await test("Horaire absent : l’horaire court prend la relève et reste choisi", async () => {
  const vus = [];
  const s = creerXtream({ serveur: "http://a", utilisateur: "a", motDePasse: "b" }, async (u) => { const a = /action=(\w+)/.exec(u)[1]; vus.push(a); if (a === "get_simple_data_table") throw { statut: 404 }; return { epg_listings: [{ start_timestamp: 10, stop_timestamp: 20, title: "x" }] }; });
  assert.equal((await s.guide({ id: 1 })).length, 1);
  await s.guide({ id: 2 });
  assert.deepEqual(vus, ["get_simple_data_table", "get_short_epg", "get_short_epg"]);
});
await test("Série : saisons et épisodes remis en ordre", () => {
  const s = lireDetailSerie({ info: {}, episodes: { 2: [{ id: 3, season: 2, episode_num: 1 }], 1: [{ id: 2, season: 1, episode_num: 2, info: [] }, { id: 1, season: 1, episode_num: 1 }] } }, { id: "9", nom: "S" });
  assert.deepEqual(s.saisons.map((x) => x.episodes.map((e) => e.id)), [["1", "2"], ["3"]]);
});
await test("Grille : sans trou, coupée à la fenêtre, et la bonne case sous l’heure", () => {
  const l = [{ d: 0, f: 50 }, { d: 50, f: 80 }, { d: 100, f: 200 }];
  const c = casesGrille(l, 20, 120);
  assert.deepEqual(c.map((x) => [x.d, x.f, !!x.p]), [[20, 50, true], [50, 80, true], [80, 100, false], [100, 120, true]]);
  assert.equal(caseA(c, 60), 1);
  assert.equal(caseA(c, 500), 3);
  assert.deepEqual(casesGrille(null, 0, 10), [{ d: 0, f: 10, p: null }]);
  assert.equal(emissionA(l, 80), null);
});
await test("Horaire demandé trois chaînes à la fois, une seule fois chacune", async () => {
  let encours = 0, max = 0, total = 0;
  const g = creerGuide({ guide: async () => { total++; max = Math.max(max, ++encours); await new Promise((r) => setTimeout(r, 2)); encours--; return [{ d: 1, f: 2 }]; } }, () => {});
  const ch = Array.from({ length: 10 }, (_, i) => ({ id: "c" + i }));
  g.demander(ch); g.demander(ch);
  await new Promise((r) => setTimeout(r, 60));
  g.demander(ch);
  assert.deepEqual([max, total, g.lire("c9").length, g.lire("x")], [3, 10, 1, null]);
});
await test("Formats : TS d’abord sur Fire TV et Samsung, selon ce que le fournisseur offre", () => {
  assert.deepEqual(formatsAEssayer("auto", [], "android"), ["ts", "m3u8"]);
  assert.deepEqual(formatsAEssayer("auto", ["ts"], "lg"), ["ts"]);
  assert.deepEqual(formatsAEssayer("m3u8", ["ts", "m3u8", "rtmp"], "android"), ["m3u8", "ts"]);
  assert.deepEqual(formatsAEssayer("auto", ["rtmp"], "web"), ["m3u8", "ts"]);
});
await test("Recherche, fenêtre de liste et textes d’heure", () => {
  const l = [{ nom: "FR: Télé-Québec HD" }, { nom: "Québec Sport" }, { nom: "Autre" }];
  assert.deepEqual(chercher(l, "quebec").map((x) => x.nom), ["Québec Sport", "FR: Télé-Québec HD"]);
  assert.deepEqual(chercher(l, "  "), []);
  assert.deepEqual([fenetre(0, 5, 100, 0), fenetre(5, 5, 100, 0), fenetre(99, 5, 100, 0), fenetre(2, 5, 3, 0)], [0, 2, 95, 0]);
  assert.deepEqual([duree(2520), duree(6120), duree(3600), chrono(3723), chrono(63)], ["42 min", "1 h 42", "1 h", "1:02:03", "1:03"]);
  const t = new Date(2027, 0, 2, 20, 5).getTime() / 1000;
  assert.equal(heure(t), "20 h 05");
  assert.deepEqual([jourRelatif(t, t), jourRelatif(t - 86400, t), jourRelatif(t + 3 * 86400, t)], ["Aujourd’hui", "Hier", "Mardi 5 janvier"]);
  assert.ok(maintenant() > 1.7e9);
});
await test("Mise à jour : versions comparées, annonce incomplète ignorée", () => {
  assert.deepEqual([plusRecente("0.10.0", "0.9.3"), plusRecente("1.0.0", "1.0.0"), plusRecente("0.2.0", "0.2.1")], [true, false, false]);
  const r = { version: "0.3.0", sha256: "a".repeat(64), nouveautes: ["Un", 2] };
  assert.deepEqual(lireAnnonce(r, "0.2.0").nouveautes, ["Un", "2"]);
  for (const x of [null, {}, { ...r, sha256: "x" }, { ...r, version: "3" }, { ...r, version: "0.2.0" }]) assert.equal(lireAnnonce(x, "0.2.0"), null);
});
await test("Classement : numéro, nom, mon ordre, chaînes masquées gardées à leur place", () => {
  const l = [["a", 3, "Télé 10"], ["b", 1, "Élan"], ["c", 2, "Télé 2"], ["d", 1, "abeille"]].map(([id, num, nom]) => ({ id, num, nom }));
  const ids = (x) => x.map((c) => c.id).join("");
  assert.deepEqual([ids(classer(l, "fournisseur")), ids(classer(l, "numero")), ids(classer(l, "nom")), ids(classer(l, "perso", ["c", "a"])), ids(classer(l, "perso"))], ["abcd", "bdca", "dbca", "cabd", "abcd"]);
  assert.equal(ids(l), "abcd");
  assert.deepEqual([deplacer([1, 2, 3, 4], 3, 0), deplacer([1, 2, 3, 4], 0, 2)], [[4, 1, 2, 3], [2, 3, 1, 4]]);
  assert.deepEqual(reporter(["a", "x", "b", "c", "n"], ["c", "a", "b", "disparue", "n"]), ["c", "x", "a", "b", "n"]);
});
await test("Films et séries : dates de sortie et d’ajout, peu importe le fournisseur", () => {
  const sortie = (x) => lireFilms([Object.assign({ stream_id: 1 }, x)])[0].sortie;
  assert.deepEqual([
    { releaseDate: "2024-05-01", year: "2023" }, { year: 2022 }, { name: "Le film (2019)" }, { name: "Le film - 2018" }, { name: "FR: 1917 [2020]", year: "0" }, { name: "Blade Runner 2049" }, { name: "Wonder Woman 1984", releasedate: null }, {},
  ].map(sortie), [20240501, 20220000, 20190000, 20180000, 20200000, 0, 0, 0]);
  const s = lireSeries([{ series_id: 1, name: "S", last_modified: "1700000000", releaseDate: "2020-01-15" }, { series_id: 2, name: "T" }]);
  assert.deepEqual(s.map((x) => [x.ajout, x.sortie]), [[1700000000, 20200115], [0, 0]]);
});
await test("Classement : dates récentes d’abord, sans date à la fin, autres alphabets", () => {
  const l = [["a", 0, 5], ["b", 20200000, 0], ["c", 20210501, 9], ["d", 20210000, 5]].map(([id, sortie, ajout]) => ({ id, sortie, ajout, nom: id }));
  const ids = (x) => x.map((c) => c.id).join("");
  assert.deepEqual([ids(classer(l, "sortie")), ids(classer(l, "ajout"))], ["cdba", "cadb"]);
  assert.deepEqual(classer(["ب", "Été 10", "L’ami", "ete 9", "ا"].map((nom) => ({ nom })), "nom").map((x) => x.nom), ["ete 9", "Été 10", "L’ami", "ا", "ب"]);
});
await test("Déplacer : liste, affiches, premières places gardées", () => {
  const p = creerPorteur(["fav", "a", "b", "c"], 3, { min: 1, page: 12 });
  p.touche("haut"); assert.deepEqual(p.liste, ["fav", "a", "c", "b"]);
  p.touche("gauche"); p.touche("haut"); assert.deepEqual([p.liste, p.i], [["fav", "c", "a", "b"], 1]);
  const g = creerPorteur([0, 1, 2, 3, 4], 0, { page: 4, colonnes: 2 });
  g.touche("bas"); g.touche("droite"); assert.deepEqual([g.liste, g.i], [[1, 2, 3, 0, 4], 3]);
  g.touche("bas"); assert.equal(g.i, 3); assert.deepEqual([g.touche("ok"), g.touche("retour")], ["depose", "annule"]);
});
await test("Connexion par téléphone : seule la télé qui montre le code peut lire", () => {
  const tele = creerJumelage(), autre = creerJumelage(), acces = { serveur: "http://a.com:8080", utilisateur: "é", motDePasse: "p&=\"ñ😀", nom: "" };
  const m = chiffrer(acces, tele.cle);
  assert.ok(cleValide(tele.cle) && /^[\w-]{80,4000}$/.test(m) && !m.includes(tele.cle));
  assert.deepEqual([dechiffrer(m, tele.secret), dechiffrer(m, autre.secret), dechiffrer("x" + m.slice(1), tele.secret), dechiffrer("!", tele.secret)], [acces, null, null, null]);
  assert.match(boite(tele.cle), /^[0-9a-f]{32}$/); assert.notEqual(boite(tele.cle), boite(autre.cle));
  const long = (n) => chiffrer({ motDePasse: "a".repeat(n) }, tele.cle).length; // la longueur ne trahit rien
  assert.equal(long(4), long(40)); assert.ok(chiffrer({ serveur: "s".repeat(400), utilisateur: "é".repeat(400), motDePasse: "é".repeat(400), nom: "é".repeat(100) }, tele.cle).length < 4000);
});
await test("Suivi d’une série : à voir, prochain épisode, nouveau en ligne", () => {
  const l = aPlat([{ episodes: [1, 2, 3].map((n) => ({ id: "a" + n, saison: 1, num: n })) }, { episodes: [{ id: "b1", saison: 2, num: 1 }] }]);
  const vu = (le) => ({ vu: true, le }), dit = (p) => { const e = prochain(l, p); return [restants(l, p), e && e[0]]; };
  assert.deepEqual([
    {}, { episodea1: vu(1) }, { episodea1: vu(1), episodea2: { s: 60, d: 900, le: 2 } }, { episodea3: vu(1) },
    { episodea1: vu(5), episodea2: vu(5), episodea3: vu(5) }, // marqués d'un coup
    { episodea1: vu(1), episodea2: vu(2), episodea3: vu(3), episodeb1: vu(4) }, { episodeb1: vu(4) },
    { episodea1: { vu: true, s: 60, d: 900, le: 9 }, episodea2: vu(2) }, { episodea1: vu(9), episodea2: vu(2) }, // un vieux qu'on réécoute
  ].map(dit), [[4, "a1"], [3, "a2"], [3, "a2"], [3, "b1"], [1, "b1"], [0, null], [3, null], [2, "a1"], [2, "a3"]]);
  assert.deepEqual([aPlat(undefined), prochain([], {}), restants([], {})], [[], null, 0]);
});
await test("Reprise : sauter à la minute près, jamais plus loin que ce qui est diffusé", () => {
  assert.deepEqual([[-50, 3600], [0, 3600], [650 + 60, 3600], [610 - 60, 3600], [9999, 3600], [1800, 600], [60, 30]].map((x) => minuteReprise(x[0], x[1])), [0, 0, 12, 9, 59, 9, 0]);
});
await test("Qualité de l’image", () => assert.deepEqual([[3840, 2160], [1920, 800], [1440, 1080], [1280, 720], [720, 576]].map(([a, b]) => qualite(a, b)), ["4K", "Full HD", "Full HD", "HD", "SD"]));
console.log(process.exitCode ? "Des vérifications ont échoué." : n + " vérifications réussies.");
