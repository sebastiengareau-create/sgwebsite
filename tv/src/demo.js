// Démonstration : chaînes, horaire, films et séries inventés, sans Internet ni
// abonnement. Même forme que la source Xtream (xtream.js).
import { HEURE, JOUR } from "./outils.js";

const GRILLES = {
  Nouvelles: ["Le matin en direct", "Point info", "Le tour du Québec", "Dossier de fond", "Le midi", "Économie et société", "Le téléjournal de 18 h", "Grand angle", "La soirée de l’info", "Météo et routes"],
  Sports: ["Hockey : Boréals c. Draveurs", "Avant-match", "La zone des buteurs", "Soccer : demi-finale", "Course en montagne", "Tennis : tableau principal", "Retour sur la ronde", "Golf : dernière journée", "Curling, finale mixte"],
  Divertissement: ["Cuisine de chalet", "Une maison, deux sœurs", "Le grand quiz", "Rénos à l’os", "Les voisins d’en face", "Tout le monde au jardin", "Soirée d’humour", "Brocante et trésors", "La route des marchés"],
  Cinéma: ["L’hiver des géants", "Dernier traversier", "La nuit du phare", "Les heures creuses", "Un été à Kamouraska", "Le dossier Mercier", "Deux trains", "La promesse du fleuve"],
  Jeunesse: ["Pirouette et compagnie", "Les bricoleurs", "Capitaine Flocon", "Zoé la curieuse", "Le club des cabanes", "Robot Rigolo", "Histoires sous la tente"],
  Découverte: ["Planète sauvage", "Les bâtisseurs", "Secrets des océans", "Trains du bout du monde", "L’atelier des inventeurs", "Ciel d’hiver", "Volcans", "La vie des loups"],
  Musique: ["Réveil acoustique", "Le palmarès", "Concert intime", "Country sur la route", "Nuit électro", "Grands orchestres", "Folk du Nord"],
};
const NOMS = {
  Nouvelles: ["Info Boréale", "Canal Actualité", "Nouvelles 24", "Info Régions", "Débats publics"],
  Sports: ["Sport Boréal", "Sport Boréal 2", "Glace TV", "Terrain", "Plein Air Sport", "Ligne d’arrivée"],
  Divertissement: ["Télé-Fleuve", "Canal Maison", "Le Salon", "Saveurs", "Rire TV", "Chez nous"],
  Cinéma: ["Ciné Nord", "Ciné Nord Action", "Ciné Classique", "Grand Écran"],
  Jeunesse: ["Ti-Loup", "Cabane", "Comète Jeunesse"],
  Découverte: ["Horizon", "Nature Boréale", "Histoire Vive", "Science Plus"],
  Musique: ["Rythme", "Country Nord", "Symphonia"],
};
const TEXTES = {
  Nouvelles: "L’actualité d’ici et d’ailleurs, avec nos journalistes sur le terrain et les analyses de la rédaction.",
  Sports: "Toute l’action en direct, les reprises et les commentaires de nos analystes.",
  Divertissement: "De bonnes idées, du monde attachant et quelques surprises.",
  Cinéma: "Une famille, un secret bien gardé et un hiver qui n’en finit plus. Drame.",
  Jeunesse: "Des aventures drôles et tendres pour les petits curieux.",
  Découverte: "Des images rares et des rencontres étonnantes, au plus près du sujet.",
  Musique: "Les pièces que tu aimes et les artistes à découvrir.",
};
const CATS = Object.keys(NOMS);
const hasard = (g) => { let x = Math.sin(g * 127.1 + 311.7) * 43758.5453; x -= Math.floor(x); return x; };

const chaines = [];
CATS.forEach((cat, c) => NOMS[cat].forEach((nom, i) => chaines.push({
  id: String(chaines.length + 1), num: (c + 1) * 100 + i + 1, nom, logo: "", cat: String(c + 1), reprise: i % 3 === 0 ? 3 : 0,
})));

const FILMS = [["L’hiver des géants", "Drame"], ["Dernier traversier", "Suspense"], ["La nuit du phare", "Suspense"], ["Les heures creuses", "Drame"], ["Un été à Kamouraska", "Romance"], ["Le dossier Mercier", "Policier"], ["Deux trains", "Drame"], ["La promesse du fleuve", "Aventure"], ["Sous la poudrerie", "Action"], ["Rang 7", "Horreur"], ["Cap au nord", "Aventure"], ["Mémoire vive", "Science-fiction"], ["Le chalet d’à côté", "Comédie"], ["Mon oncle Gérard", "Comédie"], ["Noces de sucre", "Comédie"], ["Orbite basse", "Science-fiction"], ["Le silence des érables", "Drame"], ["Route 138", "Aventure"], ["La draveuse", "Historique"], ["Zone blanche", "Action"]];
const SERIES = [["Les Îles", "Drame"], ["Brigade de nuit", "Policier"], ["Chez Ginette", "Comédie"], ["Station Arctique", "Science-fiction"], ["La traversée", "Historique"], ["Quartier Sud", "Policier"], ["Les petits matins", "Comédie"]];
const genres = (l) => l.map((x) => x[1]).filter((g, i, t) => t.indexOf(g) === i).map((g) => ({ id: g, nom: g }));
const sortie = { film: (id) => 2015 + Math.floor(hasard(id * 3) * 11), serie: (id) => 2017 + Math.floor(hasard(id * 4) * 8) };
const video = (l, type) => l.map((x, i) => ({ id: String(i + 1), type, nom: x[0], image: "", cat: x[1], note: Math.round((6 + hasard(i + 5) * 3) * 10) / 10, ext: "mp4",
  sortie: sortie[type](i + 1) * 10000 + 100 * (1 + i % 12) + 5, ajout: Math.floor(Date.now() / 1000) - Math.floor(hasard(i * 7 + 2) * 90) * JOUR }));
const films = video(FILMS, "film"), series = video(SERIES, "serie");
const SUJET = "Dans un village où tout le monde se connaît, une arrivée inattendue vient brouiller les cartes. Une histoire de loyauté, de secrets et de deuxièmes chances.";
const donner = (v) => new Promise((ok) => setTimeout(() => ok(v), 120));

export function creerDemo() {
  return {
    connecter: () => donner({ expire: 0, connexions: 1, actives: 0, essai: false, formats: [], decalage: 0 }),
    categories: (type) => donner(type === "direct" ? CATS.map((nom, i) => ({ id: String(i + 1), nom })) : genres(type === "film" ? FILMS : SERIES)),
    chaines: () => donner(chaines),
    films: (cat) => donner(films.filter((f) => !cat || f.cat === cat)),
    series: (cat) => donner(series.filter((s) => !cat || s.cat === cat)),
    detailFilm: (f) => donner(Object.assign({}, f, { resume: SUJET, annee: String(sortie.film(f.id)), duree: 5400 + Math.floor(hasard(f.id * 9) * 40) * 60, genre: f.cat, acteurs: "", fond: "" })),
    detailSerie: (s) => donner(Object.assign({}, s, {
      resume: SUJET, annee: String(sortie.serie(s.id)), genre: s.cat, acteurs: "", fond: "",
      saisons: [1, 2].map((n) => ({ num: n, episodes: [1, 2, 3, 4, 5, 6, 7, 8].map((e) => ({ id: s.id * 1000 + n * 100 + e + "", type: "episode", serie: s.id, saison: n, num: e, nom: ["Le retour", "Marée basse", "Ce qu’on ne dit pas", "L’invité", "Panne générale", "Les absents", "Sur la glace", "Dernière chance"][(e + n * 3) % 8], ext: "mp4", duree: 2640, resume: SUJET, image: "" })) })),
    })),
    // Le même horaire toute la journée : il se calcule, chaîne par chaîne
    guide(ch) {
      const cat = CATS[ch.cat - 1], titres = GRILLES[cat], r = [];
      const jour = new Date(); jour.setHours(0, 0, 0, 0);
      let t = jour.getTime() / 1000 - 3 * JOUR, n = ch.id * 31;
      const fin = t + 6 * JOUR;
      while (t < fin) {
        const x = hasard(n++);
        const d = cat === "Cinéma" ? (x < 0.5 ? 1.5 : 2) * HEURE : x < 0.45 ? HEURE / 2 : x < 0.9 ? HEURE : 1.5 * HEURE;
        r.push({ d: t, f: t + d, titre: titres[Math.floor(hasard(n * 7) * titres.length)], texte: TEXTES[cat] });
        t += d;
      }
      return donner(r);
    },
    urlDirect: (ch) => "demo:" + ch.id,
    urlReprise: (ch) => "demo:" + ch.id,
    urlVideo: (v) => "demo:" + v.id,
    revoyable: (ch, p, t) => !!ch.reprise && p.d < t && p.d > t - ch.reprise * JOUR,
  };
}
