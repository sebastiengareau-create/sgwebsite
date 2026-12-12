// ============================================================
// MARQUE DU LOGICIEL — kontrolshop
// ============================================================
// Le nom, le slogan et les couleurs du logiciel lui-même, pareils pour
// toutes les installations. À ne pas confondre avec le nom et le logo du
// client (lib/config.js, image("logo.png")), qui restent en vedette
// partout : la marque kontrolshop reste discrète (bas de la page de
// connexion, Paramètres → À propos), jamais sur les documents du client.
//
// Le secteur (badge GARAGE, FERME…) vient du profil : CLIENT.secteurMarque.
// ============================================================

import { CLIENT } from "./client";

export const NOM_LOGICIEL = "kontrolshop";
export const SLOGAN = "Tout est sous kontrol.";
export const COURRIEL_SOUTIEN = "info@kontrolshop.com";
// Site de vente (dépôt à part kontrolshop.com) : lien de la signature au bas
// de la page de connexion et de Paramètres → À propos
export const SITE_WEB = "https://www.kontrolshop.com";

// Couleur de l'aiguille et du badge, propre à chaque secteur. Les logos en
// fichiers (pages d'accueil, site de vente) sont dans public/marque/ :
// <secteur>[-horizontal]-<clair|sombre>.svg, et « kontrolshop-… » sans badge.
// Générés par scripts/logos-kontrolshop.py — garder les couleurs pareilles.
// Logo métal (aiguille, chrome) : public/marque/kontrolshop-metal-<secteur>.png,
// et kontrolshop-metal.png sans mot de secteur (le garage sans « GARAGE »)
// (garage, ferme, copropriete, immobilier, premium), déclinés avec
// scripts/logo-metal/. Version anglaise : même nom suivi de « -en »
// (FARM, CONDO, REAL ESTATE, RV ; GARAGE et BOUTIQUE pareils).
export const SECTEURS = {
  garage: { libelle: "Garage", couleur: "#e07338" },
  ferme: { libelle: "Ferme", couleur: "#457a3c" },
  copropriete: { libelle: "Copropriété", couleur: "#2f6db5" },
  immobilier: { libelle: "Immobilier", couleur: "#7c4dbd" },
  boutique: { libelle: "Boutique", couleur: "#c2416b" },
  premium: { libelle: "VR", couleur: "#b8902f" },
  // kontrolshop lui-même (profil kontrolshop) : l'orange de l'aiguille du
  // logo métal, assez foncé pour un texte blanc ; sans mot de secteur
  kontrolshop: { libelle: "", couleur: "#dd5410" },
};

export const SECTEUR = SECTEURS[CLIENT.secteurMarque] || SECTEURS.garage;
const cleSecteur = SECTEURS[CLIENT.secteurMarque] ? CLIENT.secteurMarque : "garage";

// Logo métal du secteur (PNG transparent, lisible en thème clair comme
// sombre), montré dans Paramètres → À propos ; null pour un secteur qui
// n'en a pas (boutique) : le logo dessiné (LogoKontrolshop) le remplace.
const SECTEURS_METAL = ["garage", "ferme", "copropriete", "immobilier", "premium"];
export const LOGO_METAL = CLIENT.marqueGenerique
  ? "/marque/kontrolshop-metal.png"
  : SECTEURS_METAL.includes(cleSecteur) ? `/marque/kontrolshop-metal-${cleSecteur}.png` : null;
// Ce que la marque montre après « kontrolshop » : le secteur, ou rien pour
// l'installation de kontrolshop elle-même (profil marqueGenerique)
export const LIBELLE_SECTEUR = CLIENT.marqueGenerique ? "" : SECTEUR.libelle;
