"use client";

// Les aperçus de la Comptabilité pour un mois (vue « Résultats »), un compte
// (« Comptes ») et une écriture (« Écritures »). Styles : .cpt, .pai-apercu,
// globals.css.

import { useState } from "react";
import { decalerCleMois, ETATS_MOIS, jourEcrit, nomMois, partsDuMois, sourceEcriture, texteEcriture, titreMois } from "@/lib/comptaVisuel";
import { estVr } from "@/lib/client";
import { nombre } from "@/lib/format";
import { envoyer } from "../employes/SortieOubliee";
import { Icone } from "../../components/StyleSection";
import { BLEU, Cadre, GRIS, Lignes, M, Pli } from "../paie/MorceauxPaie";
import { Courbe, Etapes, Gros, Liste, Montant, Part, gesteFermer, useChargement, useEtapes } from "./MorceauxCompta";
import { GENRES } from "./VuesCompta";

const C = "/gerant/comptabilite", pct = (v, sur) => (sur > 0 ? `${v > 0 && v / sur < 0.005 ? "<\u00a01" : Math.round((v / sur) * 100)}\u00a0%` : "");
const chiffre = (v) => (v ? <M>{nombre(v)}</M> : "");

// m : le mois ; mois : tous (moisDesLivres) ; noms : { numéro: nom du compte } ;
// deja : les étapes déjà lues ; jour : aujourd'hui
export function ApercuMois({ m, mois, noms, periode, deja, banques, version, aujourdhui, ouvert, onFermer, avis, onFermerMois, onEcritures }) {
  const parts = partsDuMois(m, estVr), etat = ETATS_MOIS[m.etat], ouvrable = ["A_FERMER", "VERROUILLE"].includes(m.etat), { liste, erreur } = useEtapes(m, deja, banques, version), restent = liste?.filter((e) => !e.ok);
  const lignes = (revenu) => Object.entries(m.montants).filter(([n]) => noms[n].type === (revenu ? "REVENU" : "DEPENSE")).sort((a, b) => b[1] - a[1]).map(([n, v]) => [noms[n].nom, pct(v, m.revenus), <Montant key={n} v={v} />]);
  const autre = (cle) => mois.find((x) => x.cle === cle && (x.revenus || x.depenses)), prec = autre(decalerCleMois(m.cle, -1)), an = autre(decalerCleMois(m.cle, -12)), [annee, numero] = m.cle.split("-").map(Number);
  const imprimer = { icone: "imprimante", texte: "Imprimer ce mois", page: `${C}/rapports/etat-resultats?mois=${m.cle}` };
  return (
    <Cadre titre={titreMois(m.cle)} sous={m.etat === "COURS" ? (m.cle === aujourdhui.slice(0, 7) ? `Jusqu'au ${jourEcrit(aujourdhui)}` : "À venir") : m.etat === "FERME" && periode?.le ? `Fermé le ${jourEcrit(periode.le)}${periode.par ? ` par ${periode.par}` : ""}` : "Ses résultats"} statut={{ classe: etat.classe, icone: etat.icone, nom: etat.nom }}
      {...{ ouvert, onFermer, avis }} refus={erreur} principal={ouvrable ? gesteFermer(m, liste, onFermerMois) : imprimer}
      autres={[{ icone: "livre", texte: "Écritures", onClick: () => onEcritures(m.cle) }, ouvrable ? { ...imprimer, texte: "Imprimer" } : { icone: "balance", texte: "Bilan", page: `${C}/bilan` }, m.etat === "FERME" ? { icone: "crayon", texte: "Rouvrir", page: `${C}/fermeture/${annee}/${numero}` } : { icone: "tendance", texte: "Budget", page: `${C}/budget?annee=${annee}` }]}>
      <Gros v={m.benefice} note={m.benefice < 0 ? "de perte" : "de bénéfice"}>
        {parts.length > 0 && <><Part parts={parts} /><ul>{parts.map((p) => <li key={p.cle}><i style={{ "--c": p.couleur }} />{p.nom}<b><Montant v={p.montant} /></b><small>{pct(p.montant, m.revenus)}</small></li>)}</ul></>}
      </Gros>
      {ouvrable && restent?.length > 0 && <div className="bloc"><Etapes liste={restent} /></div>}
      {m.revenus || m.depenses ? (
        <div className="bloc">
          <Pli titre="Revenus" montant={<Montant v={m.revenus} />} depart><Lignes l={lignes(true)} /></Pli>
          <Pli titre="Dépenses" montant={<Montant v={m.depenses} />} depart><Lignes l={lignes(false)} /></Pli>
        </div>
      ) : <p className="avis"><Icone nom="calendrier" taille={16} /><span>Aucun revenu ni dépense dans ce mois.</span></p>}
      {(prec || an) && <div className="bloc"><Lignes l={[prec, an].filter(Boolean).map((x) => [x.cle.slice(0, 4) === m.cle.slice(0, 4) || x === prec ? `${x.benefice < 0 ? "Perte" : "Bénéfice"} de ${nomMois(x.cle)}`.replace(/de (?=[aào])/, "d'") : titreMois(x.cle), "", <Montant key="v" v={x.benefice} />])} /></div>}
    </Cadre>
  );
}

// c : le compte ; points : son solde (ou ce que le mois lui ajoute) aux derniers
// mois ; quand : « au 31 décembre » ; banque : le compte de banque, s'il en est un
export function ApercuCompte({ c, solde, points, quand, courant, banque, version, peutRenommer, ouvert, onFermer, avis, onFait, onModifier, onEcriture }) {
  const genre = GENRES.find(([cle]) => cle === c.type), resultat = ["REVENU", "DEPENSE"].includes(c.type), sens = ["ACTIF", "DEPENSE"].includes(c.type) ? 1 : -1, { donnees, erreur } = useChargement(c.nb ? `/api/comptabilite/ecritures?compte=${c.id}` : null, version), dernieres = donnees?.ecritures;
  const [charge, setCharge] = useState(c.typeCharge === "VARIABLE" ? "VARIABLE" : "FIXE"), [refus, setRefus] = useState("");
  async function changer(typeCharge) {
    if (typeCharge === charge) return;
    setCharge(typeCharge); setRefus("");
    try { await envoyer(`/api/comptabilite/comptes/${c.id}`, "PATCH", { typeCharge }); onFait(`« ${c.nom} » est maintenant une dépense ${typeCharge === "FIXE" ? "fixe" : "variable"}.`); } catch (err) { setCharge(charge); setRefus(err.message); }
  }
  return (
    <Cadre titre={c.nom} sous={`Compte ${c.numero}, ${genre[1].toLowerCase()}`} statut={c.actif ? null : { classe: "attente", icone: "bloque", nom: "Retiré" }} {...{ ouvert, onFermer, avis }} refus={refus || erreur}
      principal={{ icone: "livre", texte: "Voir tout son grand livre", page: `${C}/${c.id}` }}
      autres={[{ icone: "crayon", texte: "Écriture", page: `${C}/ecriture-manuelle?compte=${c.numero}` }, banque && { icone: "liste", texte: "Concilier", page: `${C}/rapprochement?compte=${banque.id}` }, (peutRenommer || (!c.nb && c.actif)) && { icone: "reglages", texte: "Modifier", onClick: () => onModifier(c) }]}>
      <Gros v={solde} note={quand}>{points.some((p) => p.v) && <><Courbe points={points} couleur={genre[3] || BLEU} courant={courant} />{resultat && <small className="cpt-legende">Ce que chaque mois lui ajoute</small>}</>}</Gros>
      {c.type === "DEPENSE" && <div className="bloc pai-mode"><b>Genre de dépense</b>{[["FIXE", "Fixe"], ["VARIABLE", "Variable"]].map(([cle, nom]) => <button key={cle} type="button" aria-pressed={charge === cle} onClick={() => changer(cle)}>{nom}</button>)}<small>Une dépense variable suit tes ventes, une fixe revient quand même. Sert au seuil de rentabilité de la Vue d&apos;ensemble.</small></div>}
      {!c.nb ? <p className="avis"><Icone nom="livre" taille={16} /><span>Aucune écriture encore dans ce compte.</span></p>
        : dernieres ? <Liste titre="Dernières écritures" lignes={dernieres.map((e) => ({ cle: e.id, titre: texteEcriture(e.description), montant: sens * e.montant, plus: true, sous: `${jourEcrit(e.date)}${e.date.slice(0, 4) === courant.slice(0, 4) ? "" : ` ${e.date.slice(0, 4)}`}, ${sourceEcriture(e.source).nom.toLowerCase()}`, onClick: () => onEcriture(e) }))} />
          : !erreur && <p className="cpt-attente">Ses dernières écritures arrivent…</p>}
    </Cadre>
  );
}

// e : l'écriture (lib/ecrituresCompta.js) ; ferme : son mois est fermé
export function ApercuEcriture({ e, ferme, ouvert, onFermer, avis, onCompte, onSupprimer }) {
  const source = sourceEcriture(e.source), page = `${C}/ecriture-manuelle`, credit = e.lignes.reduce((t, l) => t + l.credit, 0), egale = Math.abs(credit - e.total) < 0.02;
  const corriger = source.main && !e.conciliee && !ferme && { icone: "crayon", texte: "Corriger", page: `${page}?corriger=${e.id}` }, copier = { icone: "livre", texte: "Copier", page: `${page}?copier=${e.id}` };
  return (
    <Cadre titre={texteEcriture(e.description)} sous={`Écriture ${e.numero}, ${jourEcrit(e.date)} ${e.date.slice(0, 4)}`} statut={egale ? { classe: "payee", icone: "balance", nom: "Équilibrée" } : { classe: "retard", icone: "alerte", nom: "Déséquilibrée" }} {...{ ouvert, onFermer, avis }}
      principal={corriger || (e.lien ? { icone: "document", ...e.lien } : { ...copier, texte: "Copier cette écriture" })}
      autres={[(corriger || e.lien) && copier, { icone: "liste", texte: "Journal", page: `${C}/journal` }, !ferme && { icone: "poubelle", texte: "Supprimer", onClick: () => onSupprimer(e) }]}>
      <Gros v={e.total} note={source.main ? "entrée à la main" : `${source.nom.toLowerCase()}, automatique`} />
      <div className="bloc">
        <table className="cpt-ecr">
          <thead><tr><th>Compte</th><th>Débit</th><th>Crédit</th></tr></thead>
          <tbody>{e.lignes.map((l, i) => <tr key={i}><td><button type="button" onClick={() => onCompte(l.numero)}>{l.nom}<small>{l.numero}</small></button></td><td>{chiffre(l.debit)}</td><td>{chiffre(l.credit)}</td></tr>)}</tbody>
          <tfoot><tr><td>Total</td><td><M>{nombre(e.total)}</M></td><td><M>{nombre(credit)}</M></td></tr></tfoot>
        </table>
      </div>
      {(e.reference || e.creePar || e.conciliee || ferme) && <div className="bloc"><Lignes l={[e.reference && ["Référence", "", e.reference], e.creePar && ["Entrée par", "", e.creePar], e.conciliee && ["Relevé de banque", "", "Reliée"], ferme && ["Son mois", "", "Fermé"]]} /></div>}
      {!source.main && e.lien && <p className="avis"><Icone nom="document" taille={16} couleur={GRIS} /><span>Elle s&apos;est faite toute seule. Pour la changer, corrige plutôt la pièce d&apos;où elle vient.</span></p>}
    </Cadre>
  );
}
