"use client";

// À côté du tableau de bord des abonnements et des factures : une facture (l'envoyer,
// la rappeler) ou l'abonnement (son forfait, son entente, ses dernières
// factures). Tout le reste est sur leur fiche. Styles : .abo-*, globals.css.

import Link from "next/link";
import { ETATS_FACTURE, FREQUENCES, MODES_PAIEMENT, STATUTS_ABONNEMENT, argent, etatFacture, jourISO, joursRetard, libellePeriode, montantLigne, montantPeriode, noteFacturation, periodeDue, soldeFacture, trouver } from "@/lib/abonnementsCalculs";
import { C, courte, etatEntente } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import Panneau from "../components/PanneauApercu";
import { Icone } from "../components/StyleSection";

const CLASSES = { EN_RETARD: "retard", PARTIELLE: "retour", A_RECEVOIR: "attente", PAYEE: "payee", ANNULEE: "annulee" };
export const Composer = (tel) => `tel:${tel.replace(/[^\d+]/g, "")}`;

export const BadgeFacture = ({ f, aujourdhui }) => { const e = trouver(ETATS_FACTURE, etatFacture(f, aujourdhui)); return <span className={`facture-statut ${CLASSES[e?.code]}`}>{e?.label}</span>; };
export const BadgeStatut = ({ statut }) => <span className={`facture-statut ${{ ACTIF: "payee", SUSPENDU: "attente" }[statut] || "annulee"}`}>{trouver(STATUTS_ABONNEMENT, statut)?.label}</span>;

// lignes : chacune avec son id ou son rang
export const Lignes = ({ lignes, montant, total, libelle }) => (
  <dl className="veh-compte">
    {lignes.map((l, i) => <div key={l.id || i}><dt>{l.description}{l.quantite !== 1 && <small>{String(l.quantite).replace(".", ",")} × {argent(l.prixUnitaire)}</small>}</dt><dd>{argent(montant(l))}</dd></div>)}
    <div className="total"><dt>{libelle}</dt><dd>{argent(total)}</dd></div>
  </dl>
);

// f : avec client, lignes, a (où elle part) et, si elle est payée, ses paiements
export function ApercuFactureAbo({ f, ouvert, occupe, message, aujourdhui, courriel, onEnvoyer, onFermer }) {
  const etat = etatFacture(f, aujourdhui), retard = joursRetard(f, aujourdhui), solde = soldeFacture(f), ouverte = f.statut === "IMPAYEE", rappel = retard > 0 && !!f.envoyeeLe, peutEnvoyer = courriel && f.a && f.statut !== "ANNULEE";
  const fiche = `/abonnements/factures/${f.id}`, dernier = f.paiements?.[0];
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={f.client.nom} sous={`Facture ${f.numero}`} couleur={trouver(ETATS_FACTURE, etat)?.couleur} classe="abo-apercu" badge={<BadgeFacture f={f} aujourdhui={aujourdhui} />}>
      <div className="corps">
        <section className="abo-solde">
          <b>{argent(ouverte ? solde : f.total)}</b><span>{!ouverte ? (f.statut === "PAYEE" ? "payée" : "annulée") : solde < f.total - 0.005 ? `à recevoir sur ${argent(f.total)}` : "à recevoir"}</span>
          <p className={retard > 0 ? "tard" : undefined}>{ouverte ? (retard > 0 ? `Échue le ${courte(f.dateEcheance)}, ${pluriel(retard, "jour")} de retard` : `Échéance le ${courte(f.dateEcheance)}`) : f.statut === "ANNULEE" ? f.motifAnnulation || `Émise le ${courte(f.dateEmission)}` : dernier ? `${trouver(MODES_PAIEMENT, dernier.mode)?.label || dernier.mode}, le ${courte(dernier.date)}` : `Émise le ${courte(f.dateEmission)}`}</p>
        </section>
        <section>
          <h3>{f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "Facture ponctuelle"}</h3>
          <Lignes lignes={f.lignes} montant={(l) => l.montant} total={f.total} libelle={f.tpsMontant || f.tvqMontant ? "Total, taxes comprises" : "Total"} />
        </section>
        <section>
          <p>{f.envoyeeLe ? `Envoyée le ${courte(f.envoyeeLe)} à ${f.envoyeeA}` : f.statut === "ANNULEE" ? "Jamais envoyée au client" : "Pas encore envoyée au client"}</p>
          {f.rappelEnvoyeLe && <p>Rappel envoyé le {courte(f.rappelEnvoyeLe)}</p>}
          {courriel && ouverte && !f.a && <p>Aucun courriel à sa fiche.</p>}
        </section>
      </div>
      <div className="pied">
        {message?.alerte && <p className="refus" role="alert">{message.texte}</p>}
        {peutEnvoyer && ouverte ? <button type="button" className="principal" disabled={!!occupe} onClick={() => onEnvoyer(rappel)} title={`À ${f.a}`}><Icone nom="courriel" taille={18} />{occupe ? "Envoi…" : rappel ? (f.rappelEnvoyeLe ? "Envoyer un autre rappel" : "Envoyer un rappel") : f.envoyeeLe ? "Renvoyer la facture" : "Envoyer la facture"}</button>
          : <a className="principal" href={`/api/abonnements/factures/${f.id}/pdf`} target="_blank" rel="noreferrer"><Icone nom="document" taille={18} />Ouvrir le PDF</a>}
        {peutEnvoyer && ouverte && <p className="ntf-mot-pied">À {f.a}</p>}
        <div className="autres">
          {ouverte && <Link href={`${fiche}#paiements`}><Icone nom="crochet" taille={16} />Paiement</Link>}
          {peutEnvoyer && (ouverte ? <a href={`/api/abonnements/factures/${f.id}/pdf`} target="_blank" rel="noreferrer"><Icone nom="document" taille={16} />PDF</a> : <button type="button" disabled={!!occupe} onClick={() => onEnvoyer(false)}><Icone nom="courriel" taille={16} />Renvoyer</button>)}
          {dernier && !ouverte && <a href={`/api/abonnements/paiements/${dernier.id}/recu`} target="_blank" rel="noreferrer"><Icone nom="crochet" taille={16} />Reçu</a>}
          {f.client.telephone && <a href={Composer(f.client.telephone)}><Icone nom="telephone" taille={16} />Appeler</a>}
        </div>
        <div className="liens"><Link href={fiche}>Ouvrir la facture</Link><Link href={`/abonnements/clients/${f.client.id}`}>Fiche du client</Link></div>
      </div>
    </Panneau>
  );
}

export function ApercuAbonnement({ a, ouvert, occupe, message, aujourdhui, auto, onFacturer, onFermer }) {
  const statut = trouver(STATUTS_ABONNEMENT, a.statut), entente = etatEntente(a), note = noteFacturation(a, auto, aujourdhui), due = periodeDue(a, aujourdhui), telephone = a.contactTelephone || a.client.telephone;
  const fiche = `/abonnements/${a.id}`;
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={a.client.nom} sous={a.titre} couleur={statut?.couleur} classe="abo-apercu"
      badge={<BadgeStatut statut={a.statut} />}>
      <div className="corps">
        <section><Lignes lignes={a.lignes} montant={montantLigne} total={montantPeriode(a.lignes)} libelle={`Par ${trouver(FREQUENCES, a.frequence)?.court}`} /></section>
        {note && <section><h3>Facturation</h3><p>{note.texte}</p></section>}
        {a.statut === "ACTIF" && <section><h3>Entente</h3><p className="abo-entente"><i style={{ background: entente.couleur }} />{entente.texte}</p></section>}
        {a.factures.length > 0 && (
          <section>
            <h3>Dernières factures</h3>
            <ul className="abo-factures">{a.factures.map((f) => { const e = trouver(ETATS_FACTURE, etatFacture(f, aujourdhui)); return <li key={f.id}><Link href={`/abonnements/factures/${f.id}`}>{f.numero}</Link><span>{courte(f.dateEmission)}</span><em style={{ "--c": e?.code === "PAYEE" ? C.VERT : e?.couleur }}>{e?.label}</em><b>{argent(f.total)}</b></li>; })}</ul>
          </section>
        )}
      </div>
      <div className="pied">
        {message?.alerte && <p className="refus" role="alert">{message.texte}</p>}
        {due ? <button type="button" className="principal" disabled={occupe} onClick={onFacturer}><Icone nom="document" taille={18} />{occupe ? "Un instant…" : "Facturer la période"}</button>
          : <Link className="principal" href={fiche}><Icone nom={entente.code === "SIGNEE" || a.statut !== "ACTIF" ? "crayon" : "document"} taille={18} />{entente.code === "SIGNEE" || a.statut !== "ACTIF" ? "Ouvrir l'abonnement" : "Préparer l'entente"}</Link>}
        <div className="autres">
          <Link href={`/abonnements/clients/${a.client.id}`}><Icone nom="personne" taille={16} />Client</Link>
          {telephone && <a href={Composer(telephone)}><Icone nom="telephone" taille={16} />Appeler</a>}
        </div>
        {(due || (entente.code !== "SIGNEE" && a.statut === "ACTIF")) && <div className="liens"><Link href={fiche}>Ouvrir l&apos;abonnement</Link></div>}
      </div>
    </Panneau>
  );
}
