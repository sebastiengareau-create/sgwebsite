"use client";

// Administrateur → Paiement en ligne (module Paiement en ligne,
// lib/paiementEnLigne.js) : ce qui a été payé, ce qui reste à inscrire à la main,
// le dépôt demandé et l'avis de Stripe. Sans atelier, pas de dépôt (ni
// soumission ni inspection).

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { argent } from "@/lib/format";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Page, Rang, RienIci, Tuiles } from "../../../components/CadrePage";
import { Champ, Section, copier, dateHeure, envoyer, useAgir } from "../../../components/PiecesPage";
import { LIENS_ADMIN } from "../menu";

const VERT = "#2f8f4f", ROUGE = "#c0392b", GRIS = "#7a828e", VIOLET = "#7c5cc4", AMBRE = "#b7791f";
const ETATS = { PAYE: ["Payé", VERT], A_TRAITER: ["À traiter", ROUGE], OUVERT: ["Page ouverte", AMBRE], EXPIRE: ["Abandonné", GRIS] };

export default function PaiementEnLigneSection({ atelier, modeTest, adresseAvis, depot, aTraiter, mois, paiements }) {
  const [pourcent, setPourcent] = useState(depot == null ? "" : String(depot).replace(".", ","));
  const [vue, setVue] = useState(aTraiter ? "A_TRAITER" : "tous");
  const { agir, occupe, message, setMessage } = useAgir();
  const de = (v) => paiements.filter((p) => v === "tous" || p.statut === v), liste = de(vue), payes = de("PAYE");
  const premier = de("A_TRAITER")[0];
  const papiers = [...de("A_TRAITER"), ...payes].slice(0, 3).map((p) => ({ id: p.id, href: "#paiements", entete: "Par carte", nom: p.libelle, montant: argent(p.montant), tampon: p.statut === "PAYE" ? "Payé" : "À traiter", couleur: p.statut === "PAYE" ? "#1f7a3d" : "#c02f2f", texte: `${p.libelle} : ${argent(p.montant)}` }));
  return (
    <Page message={message} menu={<Tuiles nom="Administrateur" actif="/gerant/administrateur/paiement-en-ligne" liens={LIENS_ADMIN} />}
      bandeau={{ decor: "factures", titre: "Paiement en ligne", papiers, ecrans: { ecran: <><span>En ligne</span><b>{argent(mois.total, 0)}</b><span>ce mois-ci</span></> },
        phrase: premier ? `${premier.libelle}, ${argent(premier.montant)} : payé, mais à inscrire à la main.` : modeTest ? "Stripe est en mode test : aucune carte n'est vraiment débitée." : mois.n ? `${pluriel(mois.n, "paiement")} par carte ce mois-ci, inscrits tout seuls.` : "Aucun paiement par carte ce mois-ci." }}
      cartes={<>
        <CarteBarres icone="monnaie" teinte={VERT} titre="Payé ce mois-ci" valeur={argent(mois.total, 0)} note={mois.n ? pluriel(mois.n, "paiement") : "aucun paiement"} barres={[]} />
        <CarteBarres icone="banque" teinte={GRIS} titre="Frais de Stripe" valeur={argent(mois.frais)} note={mois.total ? `${String(Math.round((mois.frais / mois.total) * 1000) / 10).replace(".", ",")} % des paiements` : "ce mois-ci"} barres={[]} />
        <CarteBarres icone="alerte" teinte={aTraiter ? ROUGE : VERT} titre="À traiter" valeur={aTraiter} note={aTraiter ? "à inscrire à la main" : "tout est inscrit"} actif={vue === "A_TRAITER"} onClick={() => setVue(vue === "A_TRAITER" ? "tous" : "A_TRAITER")} barres={[]} />
        <CarteBarres icone="carte" teinte={modeTest ? AMBRE : VIOLET} titre="Stripe" valeur={modeTest ? "Mode test" : "En service"} note={modeTest ? "aucune carte débitée" : "les cartes sont débitées"} href="#stripe" barres={[]} />
      </>}>
      <div className="abo-colonnes">
        <div id="paiements">
          <Liste nom="Paiements en ligne" vue={vue} onVue={setVue} vues={[["tous", "Tous", paiements.length], ["PAYE", "Payés", payes.length], ["A_TRAITER", "À traiter", de("A_TRAITER").length]]}>
            {liste.map((p) => { const [nom, couleur] = ETATS[p.statut] || ETATS.OUVERT; return <Rang key={p.id} icone="carte" couleur={couleur} titre={p.libelle} sous={p.erreur ? `${p.erreur} À inscrire à la main, ou à rembourser dans Stripe.` : dateHeure(p.payeLe || p.creeLe)} etat={nom} montant={argent(p.montant)} montantSous={p.fraisStripe != null ? `${argent(p.fraisStripe)} de frais` : ""} />; })}
            {!liste.length && <RienIci icone="carte">Aucun paiement ici.</RienIci>}
          </Liste>
        </div>
        <div>
          {atelier && (
            <Section id="depot" icone="monnaie" titre="Dépôt demandé" sous="Le client le verse en approuvant sa soumission, ou les travaux de son inspection. Vide : aucun dépôt.">
              <div className="abo-champs"><Champ label="Part du total (%)"><input className="champ" value={pourcent} onChange={(e) => setPourcent(e.target.value)} inputMode="decimal" placeholder="25" /></Champ></div>
              <div className="bon-boutons"><button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={() => agir("depot", () => envoyer("/api/administrateur/paiement-en-ligne", "PUT", { pourcentDepot: pourcent }), pourcent.trim() ? `Dépôt de ${pourcent} % demandé.` : "Aucun dépôt demandé.")}>{occupe ? "Un instant…" : "Enregistrer le dépôt"}</button></div>
            </Section>
          )}
          <Section id="stripe" icone="echange" titre="L'avis de Stripe" sous="Dans Stripe (Développeurs, Webhooks), cette adresse reçoit les paiements, qui s'inscrivent alors tout seuls.">
            <div className="par-adresse"><input className="champ" readOnly value={adresseAvis} aria-label="Adresse de l'avis" onFocus={(e) => e.target.select()} /><button type="button" className="bon-bouton" onClick={async () => (await copier(adresseAvis)) && setMessage({ texte: "Adresse copiée." })}>Copier</button></div>
            <details><summary>Événements à cocher dans Stripe</summary><p className="doux apres">checkout.session.completed, checkout.session.async_payment_succeeded et checkout.session.expired.</p></details>
            <p className="doux apres">Les paiements vont au compte « Paiements en ligne (Stripe) », les frais en frais bancaires.</p>
          </Section>
        </div>
      </div>
    </Page>
  );
}
