"use client";

// Le cadre des écrans des abonnements : celui de toute l'appli
// (components/CadrePage.js), avec leur menu.

import { CLIENT } from "@/lib/client";
import { Page, Tuiles } from "../components/CadrePage";

export { Cote, Creation as CreationAbo, Fiche as FicheAbo, Liste as ListeAbo, Rang, RienIci, Suite, clic } from "../components/CadrePage";

const MENU = [
  ["", "grille", "Tableau de bord"], ["clients", "utilisateurs", "Clients"],
  // Le parc des installations : kontrolshop seulement (réglage du profil)
  CLIENT.parcInstallations && ["parc", "globe", "Parc"],
  ["factures", "document", "Factures"], ["documents", "livre", "Documents"], ["depenses", "etiquette", "Dépenses"],
  ["rentabilite", "tendance", "Rentabilité"], ["comptabilite", "balance", "Comptabilité"], ["reglages", "reglages", "Réglages"],
].filter(Boolean);
const adresse = (page) => `/abonnements${page && `/${page}`}`;

// actif : la page où l'on est (« » : le tableau de bord, qui n'a pas de tuile sur lui-même)
export const MenuAbo = ({ actif }) => <Tuiles nom="Abonnements" actif={adresse(actif)} liens={MENU.filter(([page]) => page || actif).map(([page, icone, nom]) => [adresse(page), icone, nom])} />;

export const PageAbo = ({ actif, ...page }) => <Page menu={<MenuAbo actif={actif} />} {...page} />;
