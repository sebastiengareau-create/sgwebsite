"use client";

// En-tête de l'onglet Factures : les factures à encaisser, la plus ancienne
// d'abord, à côté du terminal qui affiche l'encaissé du mois (BandeauPhoto.js),
// qui relancer en premier, et « Nouvelle facture » — une facture se fait au
// comptoir ou depuis un bon.

import { argent } from "@/lib/format";
import { nomClientBon } from "@/lib/nomClient";
import { libelleVehicule } from "@/lib/vehicules";
import { FILTRE_PARTIEL, ageLisible, estPartielle, joursDepuis, joursRetard, phraseFactures, soldeFacture } from "@/lib/facturesVisuel";
import BandeauPhoto from "../../components/BandeauPhoto";
import MenuBandeau from "../../components/MenuBandeau";

const MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });

// aEncaisser : factures à encaisser, la plus ancienne d'abord ; bonsPrets :
// nombre de bons prêts, pas encore facturés
export default function BandeauFactures({ resume, aEncaisser, encaisse, bonsPrets }) {
  const premiere = aEncaisser[0];
  const papiers = aEncaisser.slice(0, 3).map((f) => {
    const retard = joursRetard(f);
    const montant = argent(soldeFacture(f));
    const age = ageLisible(joursDepuis(f.dateEmission));
    return {
      id: f.id, href: `/bons/${f.bon.id}`, entete: "Facture", numero: f.numero, nom: nomClientBon(f.bon) || "Sans client", montant,
      detail: libelleVehicule(f.bon.vehicule) || `Bon ${f.bon.numero}`,
      tampon: retard ? `En retard · ${retard} j` : estPartielle(f) ? "Solde à payer" : null, couleur: retard ? "#c02f2f" : FILTRE_PARTIEL.couleur,
      note: retard ? null : `Émise ${age}`,
      texte: `Facture ${f.numero} · ${nomClientBon(f.bon)} · ${montant} à encaisser · émise ${age}`,
    };
  });
  const terminal = <><span>Encaissé</span><b>{argent(encaisse, 0)}</b><span>en {MOIS.format(new Date())}</span></>;

  return (
    <MenuBandeau id="nouvelle-facture" libelle="Nouvelle facture" choix={[
      { href: "/secretaire/comptoir", icone: "panier", titre: "Facture comptoir", detail: "Une pièce ou un service, sans bon" },
      { href: "/secretaire", icone: "outils", titre: "Depuis un bon de commande", detail: "Ouvre le bon terminé, puis facture-le", pastille: bonsPrets > 0 && `${bonsPrets} prêt${bonsPrets > 1 ? "s" : ""}` },
    ]}>
      {(bouton) => (
        <BandeauPhoto decor="factures" titre="Factures" phrase={phraseFactures(resume, premiere, premiere && nomClientBon(premiere.bon))} papiers={papiers} ecrans={{ ecran: terminal }}>
          {bouton}
        </BandeauPhoto>
      )}
    </MenuBandeau>
  );
}
