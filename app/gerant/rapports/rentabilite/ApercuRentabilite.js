"use client";

// La rentabilité de quelqu'un sur la période, à côté de la liste : ce qu'il
// reste une fois son temps payé, où vont ses heures, et comment ça a évolué (jour
// par jour, semaine par semaine ou mois par mois). Styles : .fdt-apercu, .prd,
// globals.css.

import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { texteHeures } from "@/lib/employesVisuel";
import { argent } from "@/lib/format";
import { PARTS_JOUR } from "@/lib/productiviteVisuel";
import { NIVEAUX_RENTABILITE, niveauRentabilite, periodeDite, tauxMarge } from "@/lib/rentabiliteVisuel";
import { Cadre, Lignes, M, Pli } from "../../paie/MorceauxPaie";
import { Montant, PAGE, pourcent } from "../MorceauxProductivite";

const GENRES = { JOUR: "Jour par jour", SEMAINE: "Semaine par semaine", MOIS: "Mois par mois" };

export default function ApercuRentabilite({ d, taux, tranches, periode, aujourdhui, acces, nomsRoles, ouvert, onFermer }) {
  const e = d.employe, part = tauxMarge(d.marge, d.revenuGenere), niveau = NIVEAUX_RENTABILITE[niveauRentabilite(part)], reste = Math.round(d.revenuGenere) - Math.round(d.coutReel), perte = reste < 0; // au dollar, comme dans la liste
  const max = Math.max(d.revenuGenere, d.coutReel, 1), manque = Math.max(0, d.heuresPayees - d.heuresFacturables - d.heuresInternes), base = Math.max(d.heuresPayees, d.heuresFacturables + d.heuresInternes, 0.01);
  const heures = [["BONS", d.heuresFacturables], ["INTERNES", d.heuresInternes], ["NON_POINCONNE", manque]].filter(([, h]) => h > 0.02);
  const siennes = tranches.map((t, i) => ({ ...t, ...d.tranches[i] })).filter((t) => t.revenu > 0.005 || t.cout > 0.005), haut = Math.max(1, ...siennes.flatMap((t) => [t.revenu, t.cout])), dernier = siennes.filter((t) => t.genre === "JOUR").at(-1);
  const Tranche = ({ t }) => {
    const contenu = <><span>{t.nom}</span><span className="prd-deux" aria-hidden="true"><i className="revenu" style={{ width: `${(t.revenu / haut) * 100}%` }} /><i className="cout" style={{ width: `${(t.cout / haut) * 100}%` }} /></span><b className={t.revenu - t.cout < -0.5 ? "perte" : undefined}><Montant v={t.revenu - t.cout} plus /></b></>;
    return t.genre === "JOUR" ? <Link href={`${PAGE}?date=${t.debut}&employe=${e.id}`} title="Voir cette journée">{contenu}</Link> : <div>{contenu}</div>;
  };
  return (
    <Cadre titre={e.nom} sous={`${nomsRoles[e.role]}, ${periodeDite(periode, aujourdhui)}`} statut={{ ...niveau, nom: niveau.libelle }} {...{ ouvert, onFermer }}
      principal={{ icone: "horloge", texte: "Voir sa journée", page: `${PAGE}?date=${dernier?.debut || periode.fin}&employe=${e.id}` }} autres={[acces.employes && { icone: "personne", texte: "Sa fiche", page: `/gerant/employes?voir=${e.id}` }]}>
      <div className="bloc fdt-payer">
        <div className="gros"><b className={perte ? "perte" : "gain"}><M>{argent(Math.abs(reste), 0)}</M></b><span>{perte ? "de moins que son coût" : part === null ? "" : `reste, ${pourcent(part)} du revenu`}</span></div>
        <span className="prd-deux grosses" aria-hidden="true"><i className="revenu" style={{ width: `${(d.revenuGenere / max) * 100}%` }} /><i className="cout" style={{ width: `${(d.coutReel / max) * 100}%` }} /></span>
        <Lignes total={["Marge", d.marge]} l={[["Revenu", `${texteHeures(d.heuresFacturables)} sur les bons`, d.revenuGenere], ["Coût", `${texteHeures(d.heuresPayees)} à ${argent(taux.cout)}`, d.coutReel], d.heuresInternes > 0.005 && ["Dont l'interne", texteHeures(d.heuresInternes), d.coutInternes]]} />
      </div>
      <div className="bloc fdt-payer">
        <div className="gros petit">Ses heures<span><b>{pourcent((d.heuresFacturables / base) * 100)}</b> sur les bons</span></div>
        <div className="fdt-barre" aria-hidden="true">{heures.map(([cle, h]) => <i key={cle} style={{ flexGrow: h, "--c": PARTS_JOUR[cle].couleur }} />)}</div>
        <ul>
          {heures.map(([cle, h]) => <li key={cle}><i style={{ "--c": PARTS_JOUR[cle].couleur }} />{PARTS_JOUR[cle].nom}<b>{texteHeures(h)}</b></li>)}
        </ul>
        <p className="prd-manque">{pluriel(d.jours, "jour")} de travail{d.heuresEstimees > 0.02 && <>. {texteHeures(d.heuresEstimees)} sur des bons pas encore facturés, au taux client en attendant</>}.</p>
      </div>
      {siennes.length > 1 && <div className="bloc prd-tranches"><h3>{GENRES[siennes[0].genre]}</h3>{siennes.map((t) => <Tranche key={t.cle} t={t} />)}</div>}
      <div className="bloc"><Pli titre="Comment c'est calculé" montant="">
        <div className="prd-formules">
          <p><b>Revenu</b>Ses heures sur les bons, au taux de la facture ; tant que le bon n&apos;est pas facturé, à {argent(taux.client)} l&apos;heure.</p>
          <p><b>Coût</b>Ses jours poinçonnés, chacun pour l&apos;horaire de ce jour-là (ou ses heures réelles si tu les as entrées), à {argent(taux.cout)} l&apos;heure : le coût horaire des Paramètres, pas son salaire.</p>
          <p><b>Niveaux</b>Rentable à partir de 20{"\u00a0"}% du revenu, juste de 0 à 20{"\u00a0"}%, à perte en dessous.</p>
        </div>
      </Pli></div>
    </Cadre>
  );
}
