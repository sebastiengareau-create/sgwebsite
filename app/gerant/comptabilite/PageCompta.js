"use client";

// Le cadre des pages de la Comptabilité : le bandeau et ses rapports posés à
// côté du grand livre, les chiffres, les tuiles vers les autres pages.

import { Page, Tuiles } from "../../components/CadrePage";

const C = "/gerant/comptabilite";
export const LIENS_COMPTA = [
  [C, "liste", "À faire"],
  [`${C}/transactions-bancaires`, "echange", "Banque"],
  [`${C}/rapprochement`, "crochet", "Concilier"],
  [`${C}/remise-gouvernementale`, "courriel", "Remises"],
  [`${C}/fermeture`, "cadenas", "Fermer"],
  [`${C}/etat-resultats`, "graphique", "Résultats"],
  [`${C}/bilan`, "balance", "Bilan"],
  [`${C}/budget`, "tendance", "Budget"],
  [`${C}/previsions`, "horloge", "Prévisions"],
  [`${C}/journal`, "livre", "Journal"],
  [`${C}/rapports`, "imprimante", "Rapports"],
];
export const MenuCompta = ({ actif }) => <Tuiles nom="Comptabilité" actif={actif && `${C}/${actif}`} liens={LIENS_COMPTA} />;

// actif : la fin de l'adresse de la tuile allumée
export default function PageCompta({ actif, bandeau, children, ...page }) {
  return <Page bandeau={{ decor: "rapports", ...bandeau }} menu={<MenuCompta actif={actif} />} {...page}>{children}</Page>;
}
