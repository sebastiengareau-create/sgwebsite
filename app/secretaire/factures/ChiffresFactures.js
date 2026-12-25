"use client";

// Onglet Factures : les quatre cartes de chiffres (à encaisser et en retard
// filtrent la liste) et la facturation des douze derniers mois
// (lib/facturesVisuel.js, chiffresFactures de lib/listeFactures.js).

import Link from "next/link";
import { argent, nombre } from "@/lib/format";
import { ORDRE_TRANCHES, RETARD_JOURS, TRANCHES_AGE, variation } from "@/lib/facturesVisuel";
import { Icone } from "../../components/StyleSection";

const nomMois = (cle, month) => new Intl.DateTimeFormat("fr-CA", { month, timeZone: "UTC" }).format(new Date(`${cle}-15T12:00:00Z`));
const enMois = (m) => `${nomMois(m.cle, "long")} : ${argent(m.total, 0)}`;
const AVANT = "color-mix(in srgb, var(--marque) 38%, var(--surface))"; // mois passés, à côté du mois en cours

// barres : [{ cle, total, couleur, titre }]
function Mini({ barres }) {
  const max = Math.max(...barres.map((b) => b.total), 1);
  return (
    <span className="mini" aria-hidden="true">
      {barres.map((b) => <i key={b.cle} title={b.titre} style={{ height: `${b.total > 0 ? Math.max(8, (b.total / max) * 100) : 4}%`, background: b.total > 0 ? b.couleur : "var(--border)" }} />)}
    </span>
  );
}

function Carte({ icone, teinte, titre, valeur, note, barres, actif, onClick, aide }) {
  const contenu = (
    <>
      <span className="rond" style={{ background: teinte }}><Icone nom={icone} taille={20} couleur="#fff" /></span>
      <span className="dit"><span className="titre">{titre}</span><b>{valeur}</b><span className="note">{note}</span></span>
      <Mini barres={barres} />
    </>
  );
  return onClick
    ? <button type="button" className="carte" aria-pressed={actif} title={aide} onClick={onClick}>{contenu}</button>
    : <div className="carte" title={aide}>{contenu}</div>;
}

function Variation({ valeur, precedent }) {
  const v = variation(valeur, precedent);
  if (v === null) return "rien le mois dernier";
  return <><b style={{ color: v >= 0 ? "var(--success)" : "var(--danger)" }}>{v >= 0 ? "▲" : "▼"} {nombre(Math.abs(v), 0)} %</b> vs mois dernier</>;
}

// annee : facturationAnnee ; chiffres : chiffresFactures ; vieille : jours de
// retard de la plus ancienne ; choix : ENCAISSER, RETARD ou null
export function CartesFactures({ resume: r, annee, chiffres, vieille, choix, onChoix }) {
  const mensuel = (mois) => mois.slice(-6).map((m, i, liste) => ({ ...m, couleur: i === liste.length - 1 ? "var(--marque)" : AVANT, titre: enMois(m) }));
  const tranches = (cles) => cles.map((t) => ({ cle: t, total: r.tranches[t].total, couleur: TRANCHES_AGE[t].couleur, titre: `${TRANCHES_AGE[t].libelle} : ${argent(r.tranches[t].total, 0)}` }));
  const facture = annee.mois[11].total, encaisse = chiffres.encaisse[5].total;
  const aEncaisser = r.IMPAYEE.n - r.retour.n;
  const compare = (n, mot) => `${argent(n, 0)} ${mot} le mois dernier à pareille date`;
  return (
    <div className="factures-cartes">
      <div className="grille">
        <Carte icone="document" teinte="var(--marque)" titre="Facturé ce mois" valeur={argent(facture, 0)} aide={compare(chiffres.facturePrec, "facturés")}
          note={<Variation valeur={facture} precedent={chiffres.facturePrec} />} barres={mensuel(annee.mois)} />
        <Carte icone="horloge" teinte="#c98a0c" titre="À encaisser" valeur={argent(r.IMPAYEE.total, 0)} aide="Voir toutes les factures impayées"
          note={aEncaisser ? `${aEncaisser} facture${aEncaisser > 1 ? "s" : ""}` : "tout est payé"} barres={tranches(ORDRE_TRANCHES)} actif={choix === "ENCAISSER"} onClick={() => onChoix("ENCAISSER")} />
        <Carte icone="alerte" teinte={r.retard.n ? "#cf4436" : "var(--text-muted)"} titre="En retard" valeur={argent(r.retard.total, 0)} aide={`Voir les factures impayées depuis plus de ${RETARD_JOURS} jours`}
          note={r.retard.n ? `${r.retard.n} facture${r.retard.n > 1 ? "s" : ""} · jusqu'à ${vieille} j` : "aucune facture"} barres={tranches(ORDRE_TRANCHES.slice(1))} actif={choix === "RETARD"} onClick={() => onChoix("RETARD")} />
        <Carte icone="crochet" teinte="var(--success)" titre="Encaissé ce mois" valeur={argent(encaisse, 0)} aide={compare(chiffres.encaissePrec, "encaissés")}
          note={<Variation valeur={encaisse} precedent={chiffres.encaissePrec} />} barres={mensuel(chiffres.encaisse)} />
      </div>
    </div>
  );
}

const delaiLisible = (jours) => (jours === null ? "—" : jours < 0.5 ? "le jour même" : `${nombre(jours, 0)} jour${Math.round(jours) > 1 ? "s" : ""}`);

export function AnneeFactures({ annee, delai }) {
  const max = Math.max(...annee.mois.map((m) => m.total));
  if (!(max > 0)) return null;
  // Montant écrit sur le mois en cours et le plus haut ; les autres au survol
  const plusHaut = annee.mois.findIndex((m) => m.total === max);
  return (
    <section className="factures-annee">
      <header><Icone nom="graphique" taille={18} couleur="var(--marque)" /><h2>12 derniers mois</h2><Link href="/secretaire/factures/rapport-ventes">Rapport de ventes</Link></header>
      <div className="corps">
        <div className="barres" role="img" aria-label={`Facturé par mois — ${annee.mois.map(enMois).join(", ")}`}>
          {annee.mois.map((m, i) => (
            <span key={m.cle} title={enMois(m)} className={i === 11 || i === plusHaut ? "montre" : undefined}>
              <em>{m.total >= 1000 ? `${nombre(m.total / 1000, 1)} k` : nombre(m.total, 0)}</em>
              <i style={{ height: Math.max(0, m.total / max) * 84, background: i === 11 ? "var(--marque)" : AVANT }} />
              <small>{nomMois(m.cle, "short").replace(".", "").slice(0, 4)}</small>
            </span>
          ))}
        </div>
        <dl>
          <div><dt>Total facturé</dt><dd>{argent(annee.total, 0)}</dd></div>
          <div><dt>Moyenne / mois</dt><dd>{argent(annee.moyenne, 0)}</dd></div>
          <div title="Entre l'émission et le dernier paiement, factures payées depuis un an"><dt>Délai de paiement</dt><dd>{delaiLisible(delai)}</dd></div>
        </dl>
      </div>
    </section>
  );
}
