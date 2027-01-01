"use client";

// Ce que les pages des Documents ont en commun : leurs tuiles, la lettre
// imprimée sur le papier du bandeau et le rappel de ce qui reste à compléter.

import { DESTINATAIRES } from "@/lib/documents";
import { COULEURS_DESTINATAIRES, pluriel, quandLisible, resumeModele } from "@/lib/documentsVisuel";
import { Tuiles } from "../../components/CadrePage";
import { Icone } from "../../components/PiecesPage";

export const MenuDocuments = ({ actif }) => <Tuiles nom="Documents" actif={actif} liens={[["/gerant/documents", "document", "Lettres"], ["/gerant/documents/historique", "horloge", "Courriels envoyés"]]} />;

// u : son usage (usageDe)
export function papierLettre(m, u, href, onClick) {
  const r = resumeModele(m);
  return {
    id: m.id, href, onClick, entete: `Pour un ${DESTINATAIRES[m.destinataire]?.libelle.toLowerCase() || "destinataire"}`, nom: m.nom, detail: r.objet,
    note: u.courriels ? pluriel(u.courriels, "courriel") : null, tampon: u.courriels ? "Envoyée" : "Prête", couleur: COULEURS_DESTINATAIRES[m.destinataire],
    texte: `${m.nom}${u.dernier ? `, envoyée ${quandLisible(u.dernier)}` : ""}`,
  };
}

export const ACompleter = ({ passages, avant }) => (passages.length ? <p className="doc-completer"><Icone nom="crayon" taille={16} /><span>À compléter {avant} : {passages.join(", ")}</span></p> : null);
