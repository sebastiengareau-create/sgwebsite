"use client";

// Le cadre des pages de la Paie autres que le coffre : journal, T4 et RL-1,
// relevés d'emploi — celui de toute l'appli (components/CadrePage.js).

import { Page, Tuiles } from "../../components/CadrePage";

const P = "/gerant/paie";
export const MenuPaie = ({ actif }) => <Tuiles nom="Paie" actif={`${P}/${actif}`} liens={[[P, "calculatrice", "Les paies"], [`${P}/journal`, "livre", "Journal"], [`${P}/fin-annee`, "document", "T4 et RL-1"], [`${P}/releves-emploi`, "sortie", "Relevés d'emploi"]]} />;

export default function PagePaie({ actif, bandeau, children, ...page }) {
  return <Page bandeau={{ decor: "rapports", ...bandeau }} menu={<MenuPaie actif={actif} />} {...page}>{children}</Page>;
}
