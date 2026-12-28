"use client";

// Le dossier d'un client, en cartes : ses bons et ses soumissions, les plus
// récents d'abord, année par année

import { Fragment } from "react";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { ETATS_SOUMISSION, etatSoumission } from "@/lib/soumissionsVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import { CarteListe } from "../../../components/CarteDossier";

const annee = (b) => cleJourQuebec(b.creeLe).slice(0, 4);

// Payé ou non, sinon où en est le travail
function etatBon(b) {
  if (b.facture) return { IMPAYEE: ["À payer", "danger"], PAYEE: ["Payé", "vert"] }[b.facture.statut] || ["Facture annulée"];
  return { EN_ATTENTE: ["En attente", "bleu"], EN_COURS: ["En cours", "bleu"] }[b.statut] || ["Terminé"];
}

export function CarteBons({ bons, maintenant }) {
  const totaux = new Map();
  for (const b of bons) {
    const t = totaux.get(annee(b)) || { nb: 0, total: 0 };
    totaux.set(annee(b), { nb: t.nb + 1, total: t.total + (b.facture && b.facture.statut !== "ANNULEE" ? b.facture.totalAvecTaxes || 0 : 0) });
  }
  return (
    <CarteListe
      icone="outils" titre="Bons de travail" lignes={bons} vide="Aucun bon encore."
      ligne={(b, i, montres) => {
        const an = annee(b), { nb, total } = totaux.get(an), [texte, ton] = etatBon(b);
        return (
          <Fragment key={b.id}>
            {(i === 0 || annee(montres[i - 1]) !== an) && <li className="annee"><b>{an}</b><span>{pluriel(nb, "bon")}{total ? `, ${argent(total)}` : ""}</span></li>}
            <li><Link href={`/bons/${b.id}`}>
              <span>Bon {b.numero}<em className={ton}>{texte}</em><small>{[dateFacture(b.creeLe, maintenant), b.vehicule && (libelleVehicule(b.vehicule) || b.vehicule.plaque)].filter(Boolean).join(", ")}</small></span>
              {b.facture && <b>{argent(b.facture.totalAvecTaxes)}</b>}
            </Link></li>
          </Fragment>
        );
      }}
    />
  );
}

export function CarteSoumissions({ soumissions, bons, maintenant }) {
  return (
    <CarteListe
      icone="document" titre="Soumissions" lignes={soumissions}
      ligne={(s) => {
        const facture = bons.find((b) => b.id === s.bonId)?.facture;
        const etat = ETATS_SOUMISSION[etatSoumission({ ...s, factureEnVigueur: facture ? facture.statut !== "ANNULEE" : s.statut === "FACTUREE" }, maintenant)];
        return (
          <li key={s.id}><Link href={s.bonId ? `/bons/${s.bonId}` : `/secretaire/operations/soumissions/${s.id}/modifier`}>
            <span>Soumission {s.numero}<small>{[dateFacture(s.creeLe, maintenant), s.vehiculeInfo].filter(Boolean).join(", ")}</small></span>
            <em style={{ "--c": etat.couleur }}>{etat.libelle}</em>
          </Link></li>
        );
      }}
    />
  );
}
