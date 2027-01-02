// Connexion à un abonnement par « Xtream Codes » : adresse du serveur, nom
// d'utilisateur, mot de passe. Les panneaux des fournisseurs répondent tous à
// player_api.php, mais chacun à sa façon : nombres en texte, listes en objets,
// titres en base64, champs absents. Tout est ramené ici à une seule forme.
import { nombre, z2, JOUR } from "./outils.js";

export class ErreurXtream extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
export const MESSAGES = {
  adresse: "L’adresse du serveur n’est pas valide. Exemple : http://serveur.com:8080",
  injoignable: "Le serveur ne répond pas. Vérifie l’adresse et le port, puis la connexion Internet de la télé.",
  refuse: "Nom d’utilisateur ou mot de passe refusé par le fournisseur.",
  expire: "Cet abonnement est expiré. Communique avec ton fournisseur.",
  inactif: "Cet abonnement est désactivé. Communique avec ton fournisseur.",
  reponse: "Ce serveur répond, mais ce n’est pas un serveur Xtream Codes.",
};
const erreur = (code) => new ErreurXtream(code, MESSAGES[code]);

// Accepte « serveur.com:8080 », « http://serveur.com:8080/ », ou le lien
// complet envoyé par le fournisseur (…/get.php?username=…&password=…), dont le
// nom d'utilisateur et le mot de passe sont alors repris.
export function lireAdresse(texte) {
  let t = String(texte || "").trim();
  if (!t) throw erreur("adresse");
  if (!/^https?:\/\//i.test(t)) t = "http://" + t;
  let u;
  try { u = new URL(t); } catch (e) { throw erreur("adresse"); }
  if (!/^https?:$/.test(u.protocol) || !u.hostname || !/^[a-z0-9.\-[\]:]+$/i.test(u.hostname)) throw erreur("adresse");
  const chemin = u.pathname.replace(/\/(get|player_api|xmltv|panel_api)\.php$/i, "").replace(/\/+$/, "");
  return {
    serveur: u.protocol + "//" + u.host + chemin,
    utilisateur: u.searchParams.get("username") || "",
    motDePasse: u.searchParams.get("password") || "",
  };
}

// Titres et descriptions du guide : base64 d'un texte UTF-8, parfois du texte nu
export function decoder64(v) {
  const t = String(v || "").trim();
  if (!t || t.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(t)) return t;
  try {
    const o = atob(t);
    let h = "";
    for (let i = 0; i < o.length; i++) h += "%" + ("0" + o.charCodeAt(i).toString(16)).slice(-2);
    const r = decodeURIComponent(h);
    return /[\u0000-\u0008\u000e-\u001f]/.test(r) ? t : r.trim();
  } catch (e) { return t; }
}

// « 2027-01-02 20:00:00 » (heure du serveur) → secondes, comme si c'était UTC
function secondes(texte) {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T:](\d\d)[:-](\d\d)(?:[:-](\d\d))?/.exec(String(texte || ""));
  return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) / 1000 : 0;
}
// Écart entre l'heure du serveur et l'heure universelle
export function decalageServeur(infos) {
  const local = secondes(infos && infos.time_now), vrai = nombre(infos && infos.timestamp_now);
  return local && vrai ? Math.round((local - vrai) / 900) * 900 : 0;
}

const enListe = (v) => (Array.isArray(v) ? v : v && typeof v === "object" ? Object.keys(v).map((k) => v[k]) : []);
const image = (v) => (/^https?:\/\//i.test(v || "") ? v : "");

export function lireCompte(rep) {
  const u = rep && rep.user_info;
  if (!u || typeof u !== "object") throw erreur("reponse");
  if (!nombre(u.auth) && u.auth !== true) throw erreur("refuse");
  const statut = String(u.status || "Active").toLowerCase();
  const expire = nombre(u.exp_date);
  if (statut === "expired" || (expire && expire < Date.now() / 1000)) throw erreur("expire");
  if (statut === "banned" || statut === "disabled") throw erreur("inactif");
  return {
    expire, // 0 : sans date de fin
    connexions: nombre(u.max_connections),
    actives: nombre(u.active_cons),
    essai: nombre(u.is_trial) === 1,
    formats: enListe(u.allowed_output_formats).map(String),
    decalage: decalageServeur(rep.server_info),
  };
}

export const lireCategories = (rep) => enListe(rep)
  .filter((c) => c && c.category_id != null)
  .map((c) => ({ id: String(c.category_id), nom: String(c.category_name || "Sans nom").trim() }));

export const lireChaines = (rep) => enListe(rep)
  .filter((c) => c && c.stream_id != null)
  .map((c, i) => ({
    id: String(c.stream_id),
    num: nombre(c.num) || i + 1,
    nom: String(c.name || "Chaîne " + c.stream_id).trim(),
    logo: image(c.stream_icon),
    cat: String(c.category_id == null ? "" : c.category_id),
    reprise: nombre(c.tv_archive) ? nombre(c.tv_archive_duration) || 1 : 0, // en jours
  }));

// Date de sortie en nombre (20240501), pour classer : la date, sinon l'année,
// sinon celle du titre — « Le film (2024) », « Le film - 2024 », mais pas
// « Blade Runner 2049 ». 0 : inconnue.
export function dateSortie(x, titre) {
  const dates = [x.releaseDate, x.release_date, x.releasedate, x.year];
  for (let i = 0; i < dates.length; i++) {
    const m = /((?:19|20)\d\d)(?:-(\d\d)-(\d\d))?/.exec(String(dates[i] || ""));
    if (m) return m[1] * 10000 + (m[2] || 0) * 100 + Number(m[3] || 0);
  }
  const t = /[([]((?:19|20)\d\d)[)\]]|\s[-–|]\s*((?:19|20)\d\d)\s*$/.exec(titre);
  return t ? (t[1] || t[2]) * 10000 : 0;
}
const moment = (v) => nombre(v) || secondes(v);

export const lireFilms = (rep) => enListe(rep)
  .filter((f) => f && f.stream_id != null)
  .map((f) => ({
    id: String(f.stream_id), type: "film", nom: String(f.name || "Sans titre").trim(), image: image(f.stream_icon),
    cat: String(f.category_id == null ? "" : f.category_id), note: nombre(f.rating), ext: f.container_extension || "mp4",
    sortie: dateSortie(f, String(f.name || "")), ajout: moment(f.added),
  }));

export const lireSeries = (rep) => enListe(rep)
  .filter((s) => s && s.series_id != null)
  .map((s) => ({
    id: String(s.series_id), type: "serie", nom: String(s.name || "Sans titre").trim(), image: image(s.cover),
    cat: String(s.category_id == null ? "" : s.category_id), note: nombre(s.rating),
    // last_modified bouge quand un épisode est ajouté
    sortie: dateSortie(s, String(s.name || "")), ajout: moment(s.last_modified || s.added),
  }));

const annee = (v) => { const m = /(19|20)\d\d/.exec(String(v || "")); return m ? m[0] : ""; };
const fond = (i) => image(Array.isArray(i.backdrop_path) ? i.backdrop_path[0] : i.backdrop_path);

export function lireDetailFilm(rep, film) {
  const i = (rep && rep.info) || {}, m = (rep && rep.movie_data) || {};
  return Object.assign({}, film, {
    resume: i.plot || i.description || "", annee: annee(i.releasedate || i.release_date), duree: nombre(i.duration_secs),
    genre: i.genre || "", acteurs: i.cast || i.actors || "", fond: fond(i),
    note: nombre(i.rating) || film.note, image: film.image || image(i.movie_image), ext: m.container_extension || film.ext,
  });
}

export function lireDetailSerie(rep, serie) {
  const i = (rep && rep.info) || {}, e = (rep && rep.episodes) || {};
  const saisons = {};
  enListe(e).forEach((groupe) => enListe(groupe).forEach((ep) => {
    if (!ep || ep.id == null) return;
    const s = nombre(ep.season) || 1, d = ep.info && !Array.isArray(ep.info) ? ep.info : {};
    (saisons[s] = saisons[s] || []).push({
      id: String(ep.id), type: "episode", serie: serie.id, saison: s, num: nombre(ep.episode_num),
      nom: String(ep.title || "Épisode " + ep.episode_num).trim(), ext: ep.container_extension || "mp4",
      duree: nombre(d.duration_secs), resume: d.plot || "", image: image(d.movie_image),
    });
  }));
  return Object.assign({}, serie, {
    resume: i.plot || "", annee: annee(i.releaseDate || i.release_date || i.releasedate), genre: i.genre || "", acteurs: i.cast || "", fond: fond(i),
    saisons: Object.keys(saisons).map(Number).sort((a, b) => a - b)
      .map((n) => ({ num: n, episodes: saisons[n].sort((a, b) => a.num - b.num) })),
  });
}

// Émissions d'une chaîne, en ordre et sans chevauchement : { d, f, titre, texte }
export function lireGuide(rep, decalage) {
  const l = enListe(rep && rep.epg_listings).map((p) => ({
    d: nombre(p.start_timestamp) || (secondes(p.start) ? secondes(p.start) - decalage : 0),
    f: nombre(p.stop_timestamp) || (secondes(p.end || p.stop) ? secondes(p.end || p.stop) - decalage : 0),
    titre: decoder64(p.title) || "Sans titre", texte: decoder64(p.description),
  })).filter((p) => p.d && p.f > p.d).sort((a, b) => a.d - b.d);
  const r = [];
  l.forEach((p) => {
    const avant = r[r.length - 1];
    if (avant && p.d === avant.d) return; // doublon
    if (avant && p.d < avant.f) avant.f = p.d;
    r.push(p);
  });
  return r;
}

// Début d'une émission à revoir, à l'heure du serveur : 2027-01-02:20-00
export function debutReprise(ts, decalage) {
  const d = new Date((ts + decalage) * 1000);
  return d.getUTCFullYear() + "-" + z2(d.getUTCMonth() + 1) + "-" + z2(d.getUTCDate()) + ":" + z2(d.getUTCHours()) + "-" + z2(d.getUTCMinutes());
}

// lireJson(url, delai) → objet ; lève { statut } sur une réponse en erreur
export function creerXtream(compte, lireJson) {
  const e = encodeURIComponent;
  const id = "/" + e(compte.utilisateur) + "/" + e(compte.motDePasse) + "/";
  const base = compte.serveur + "/player_api.php?username=" + e(compte.utilisateur) + "&password=" + e(compte.motDePasse);
  const api = (action, p) => lireJson(base + "&action=" + action + (p || ""), 60000);
  const dec = () => (compte.infos && compte.infos.decalage) || 0;
  let actionGuide = "get_simple_data_table";
  return {
    async connecter() {
      let r;
      try { r = await lireJson(base, 20000); } catch (x) {
        throw erreur(x.statut === 401 || x.statut === 403 ? "refuse" : x.statut || x.illisible ? "reponse" : "injoignable");
      }
      return lireCompte(r);
    },
    categories: async (type) => lireCategories(await api({ direct: "get_live_categories", film: "get_vod_categories", serie: "get_series_categories" }[type])),
    chaines: async () => lireChaines(await api("get_live_streams")),
    films: async (cat) => lireFilms(await api("get_vod_streams", cat ? "&category_id=" + e(cat) : "")),
    series: async (cat) => lireSeries(await api("get_series", cat ? "&category_id=" + e(cat) : "")),
    detailFilm: async (f) => lireDetailFilm(await api("get_vod_info", "&vod_id=" + e(f.id)), f),
    detailSerie: async (s) => lireDetailSerie(await api("get_series_info", "&series_id=" + e(s.id)), s),
    // Certains panneaux n'ont pas l'horaire complet : l'horaire court prend la relève
    async guide(ch) {
      const p = "&stream_id=" + e(ch.id);
      if (actionGuide === "get_simple_data_table") {
        let l = null;
        try { l = lireGuide(await api(actionGuide, p), dec()); } catch (x) { if (!x.statut && !x.illisible) throw x; }
        if (l && l.length) return l;
        const court = lireGuide(await api("get_short_epg", p + "&limit=24"), dec());
        if (!l && court.length) actionGuide = "get_short_epg";
        return court;
      }
      return lireGuide(await api(actionGuide, p + "&limit=24"), dec());
    },
    urlDirect: (ch, format) => compte.serveur + "/live" + id + e(ch.id) + "." + format,
    urlReprise: (ch, p, format) => compte.serveur + "/timeshift" + id + Math.ceil((p.f - p.d) / 60) + "/" + debutReprise(p.d, dec()) + "/" + e(ch.id) + "." + format,
    urlVideo: (v) => compte.serveur + (v.type === "episode" ? "/series" : "/movie") + id + e(v.id) + "." + e(v.ext),
    // Le fournisseur garde-t-il encore cette émission ?
    revoyable: (ch, p, t) => !!ch.reprise && p.d < t && p.d > t - ch.reprise * JOUR,
  };
}
