// Horaire des chaînes, demandé au fur et à mesure pour les seules chaînes à
// l'écran : pas de gros fichier XMLTV à télécharger avant d'ouvrir le guide,
// et un Fire Stick garde sa mémoire pour la vidéo.
import { maintenant, HEURE } from "./outils.js";

export function emissionA(liste, t) {
  for (let i = 0; i < (liste || []).length; i++) if (liste[i].d <= t && liste[i].f > t) return liste[i];
  return null;
}
export const suivante = (liste, t) => (liste || []).filter((p) => p.d > t)[0] || null;
export const avancement = (p, t) => (p ? Math.max(0, Math.min(1, (t - p.d) / (p.f - p.d))) : 0);

// Cases d'une ligne de la grille entre deux heures, sans trou : une case vide
// (p: null) là où le fournisseur n'a rien
export function casesGrille(liste, debut, fin) {
  const r = [];
  let t = debut;
  (liste || []).forEach((p) => {
    if (p.f <= debut || p.d >= fin) return;
    if (p.d > t) r.push({ d: t, f: p.d, p: null });
    const d = Math.max(p.d, debut), f = Math.min(p.f, fin);
    r.push({ d, f, p });
    t = f;
  });
  if (t < fin) r.push({ d: t, f: fin, p: null });
  return r;
}
// La case sous une heure donnée (pour monter et descendre tout droit)
export function caseA(cases, t) {
  for (let i = 0; i < cases.length; i++) if (cases[i].d <= t && cases[i].f > t) return i;
  return t < cases[0].d ? 0 : cases.length - 1;
}

const GARDE = 4 * HEURE, MAX = 400, A_LA_FOIS = 3;

export function creerGuide(source, quandRecu) {
  const garde = {}, ordre = [];
  let attente = [], enCours = 0;
  const frais = (e) => e && maintenant() - e.le < (e.erreur ? 120 : GARDE);
  function avancer() {
    while (enCours < A_LA_FOIS && attente.length) {
      const ch = attente.shift();
      if (frais(garde[ch.id]) || (garde[ch.id] && garde[ch.id].encours)) continue;
      const avant = garde[ch.id];
      garde[ch.id] = { l: avant ? avant.l : null, le: 0, encours: true };
      enCours++;
      const fini = (l, err) => {
        enCours--;
        garde[ch.id] = { l: l || (avant && avant.l) || [], le: maintenant(), erreur: err };
        ordre.push(ch.id);
        if (ordre.length > MAX) { const v = ordre.shift(); if (ordre.indexOf(v) < 0) delete garde[v]; }
        quandRecu(ch.id);
        avancer();
      };
      source.guide(ch).then((l) => fini(l), () => fini(null, true));
    }
  }
  return {
    // null : pas encore reçu ; [] : le fournisseur n'a pas d'horaire
    lire: (id) => (garde[id] ? garde[id].l : null),
    // Les chaînes à l'écran passent devant celles qu'on a déjà dépassées
    demander(chaines) { attente = chaines.filter((c) => c && !frais(garde[c.id])); avancer(); },
    vider() { attente = []; Object.keys(garde).forEach((k) => delete garde[k]); ordre.length = 0; },
  };
}
