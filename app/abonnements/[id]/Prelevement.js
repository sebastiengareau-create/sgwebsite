"use client";

// Le prélèvement automatique d'un abonnement (lib/prelevements.js, module « ABO »)
// : chaque facture prise à son échéance dans le compte de banque du client, après
// son accord signé sur la page de Stripe.

import { useState } from "react";
import { argent, trouver } from "@/lib/abonnementsCalculs";
import { courte } from "@/lib/abonnementsVisuel";
import { STATUTS_DEBIT, STATUTS_PRELEVEMENT, libelleDebit } from "@/lib/prelevementCalculs";
import { Icone, Link, Message, Section, copier, dateHeure, envoyer, useAgir } from "../ui";

export default function Prelevement({ a, offert, adhesion, debits, lien: depart, courriel }) {
  const { agir, occupe, message, setMessage } = useAgir();
  const [lien, setLien] = useState(depart);
  const actif = adhesion?.statut === "ACTIF", verification = adhesion?.statut === "VERIFICATION", s = adhesion && trouver(STATUTS_PRELEVEMENT, adhesion.statut), api = `/api/abonnements/${a.id}/prelevement`;
  const reglages = <Link href="/abonnements/reglages#prelevement">Réglages</Link>;
  async function copierLien() {
    const l = lien || (await agir("lien", () => envoyer(api, "POST", { action: "lien" })))?.lien;
    if (!l) return;
    setLien(l);
    if (await copier(l)) setMessage({ texte: "Lien d'adhésion copié." });
  }
  const annuler = () => window.confirm(`Annuler le prélèvement automatique de ${a.client.nom} ? Aucun autre débit ne sera fait ; ses factures se paieront autrement.`) && agir("annuler", () => envoyer(`/api/prelevements/${adhesion.id}`, "POST", { action: "annuler" }), "Prélèvement annulé.");
  return (
    <Section id="prelevement" icone="banque" titre="Prélèvement automatique" droite={s && <em className="abo-etat" style={{ "--c": s.couleur }}>{s.label}</em>}>
      <Message m={message} />
      <p className="doux">
        {actif ? <>Accord signé par {adhesion.nom.replace(/\.+$/, "")}{adhesion.activeLe && ` le ${dateHeure(adhesion.activeLe)}`}{adhesion.banque && `, ${adhesion.banque}`}. Chaque facture est prise à son échéance. Une facture échue avant, ou dont le prélèvement a été refusé, se prélève d&apos;un clic sur sa fiche.</>
          : verification ? `Le compte de banque de ${adhesion.nom} se vérifie : deux petits dépôts à confirmer par le client, avec le lien reçu de Stripe.`
            : !offert && !adhesion ? <>Chaque facture prise à son échéance dans le compte de banque du client. Pas encore offert : active-le dans les {reglages} (exige le paiement en ligne, Stripe).</>
              : <>{adhesion && (adhesion.statut === "ANNULE" ? `Annulé${adhesion.annuleLe ? ` le ${dateHeure(adhesion.annuleLe)}` : ""}${adhesion.annulePar ? ` par ${adhesion.annulePar}` : ""}. ` : `Adhésion pas terminée${adhesion.erreur ? ` : ${adhesion.erreur}` : ""}. `)}{offert ? "Le client adhère en quelques minutes avec le lien, ou depuis la page de paiement d'une facture : son compte de banque et son accord, sur la page de Stripe." : <>Plus offert : voir les {reglages}.</>}</>}
      </p>
      {(offert || actif || verification) && (
        <div className="bon-boutons">
          {offert && courriel && !actif && !verification && <button type="button" className="bon-bouton plein" disabled={!!occupe || a.statut !== "ACTIF"} onClick={() => agir("inviter", () => envoyer(api, "POST", { action: "envoyer" }), (d) => `Invitation envoyée à ${d.a}.`)}><Icone nom="courriel" taille={15} />{occupe === "inviter" ? "Envoi…" : "Envoyer l'invitation"}</button>}
          {offert && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={copierLien}><Icone nom="document" taille={15} />Copier le lien d&apos;adhésion</button>}
          {(actif || verification) && <button type="button" className="bon-bouton danger" disabled={!!occupe} onClick={annuler}>Annuler le prélèvement</button>}
        </div>
      )}
      {debits.length > 0 && <ul className="abo-suivi">{debits.map((d) => { const x = trouver(STATUTS_DEBIT, d.statut); return <li key={d.id}><b>{d.factureAboId ? <Link href={`/abonnements/factures/${d.factureAboId}`}>{libelleDebit(d.periode)}</Link> : libelleDebit(d.periode)}</b><span>{argent(d.montant)}, {courte(d.creeLe)} <em className="abo-etat" style={{ "--c": x?.couleur }}>{x?.label}</em>{d.erreur && <small>{d.erreur}</small>}</span></li>; })}</ul>}
    </Section>
  );
}
