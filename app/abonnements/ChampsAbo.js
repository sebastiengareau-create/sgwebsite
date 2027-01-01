"use client";

// Les champs d'un abonnement, communs à sa création et à sa fiche : quand il se
// facture, et les premiers mois payés d'avance d'un nouveau contrat.

import { FREQUENCES, MOIS_AVANCE_MAX } from "@/lib/abonnementsCalculs";
import { Case, Champ } from "./ui";

const JOURS = Array.from({ length: 28 }, (_, i) => i + 1), MOIS = Array.from({ length: MOIS_AVANCE_MAX - 1 }, (_, i) => i + 2);

// v : valeurs telles que saisies ; maj(nom, valeur) ; children : d'autres champs
export function ChampsFacturation({ v, maj, children }) {
  return (
    <>
      <div className="abo-champs">
        <Champ label="Fréquence"><select className="champ" value={v.frequence} onChange={(e) => maj("frequence", e.target.value)}>{FREQUENCES.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}</select></Champ>
        {v.frequence === "MENSUEL" && <Champ label="Jour de facturation"><select className="champ" value={v.jourFacturation} onChange={(e) => maj("jourFacturation", e.target.value)}>{JOURS.map((j) => <option key={j} value={j}>{j === 1 ? "Le 1er du mois" : `Le ${j} du mois`}</option>)}</select></Champ>}
        <Champ label="Début du service"><input className="champ" type="date" value={v.dateDebut} onChange={(e) => maj("dateDebut", e.target.value)} /></Champ>
        <Champ label="Délai de paiement (jours)"><input className="champ" inputMode="numeric" value={v.delaiPaiement} onChange={(e) => maj("delaiPaiement", e.target.value)} /></Champ>
        {children}
      </div>
      {v.frequence === "MENSUEL" && <Case coche={v.proratiser} onChange={(x) => maj("proratiser", x)} aide="Si le service commence un autre jour que celui de la facturation.">Première période au prorata des jours</Case>}
    </>
  );
}

// Les N premiers mois payés d'avance sur la première facture, pour défrayer les
// coûts de création (mentionné dans l'entente)
export function ChoixNouveauContrat({ v, maj }) {
  return (
    <div className="abo-encadre">
      <Case coche={v.nouveauContrat} onChange={(x) => maj("nouveauContrat", x)} aide="Pour défrayer les coûts de création : la première facture couvre ces mois, puis la facturation reprend. L'entente à signer le mentionne.">Nouveau contrat : les premiers mois payés d&apos;avance</Case>
      {v.nouveauContrat && <Champ label="Combien de mois"><select className="champ" value={v.moisAvance} onChange={(e) => maj("moisAvance", e.target.value)}>{MOIS.map((n) => <option key={n} value={n}>{n} mois</option>)}</select></Champ>}
    </div>
  );
}

export function ChampsContact({ v, maj, client }) {
  return (
    <div className="abo-champs">
      <Champ label="Personne-ressource (signe l'entente)"><input className="champ" value={v.contactNom} onChange={(e) => maj("contactNom", e.target.value)} /></Champ>
      <Champ label="Courriel de facturation"><input className="champ" type="email" value={v.contactCourriel} onChange={(e) => maj("contactCourriel", e.target.value)} placeholder={client?.courriel || "Celui du client"} /></Champ>
      <Champ label="Cellulaire pour les textos"><input className="champ" type="tel" value={v.contactTelephone} onChange={(e) => maj("contactTelephone", e.target.value)} placeholder={client?.telephone || "Celui du client"} /></Champ>
    </div>
  );
}

export function ChampsNotes({ v, maj }) {
  return (
    <div className="abo-champs">
      <Champ label="Note imprimée sur chaque facture (facultatif)"><textarea className="champ" rows={2} value={v.note} onChange={(e) => maj("note", e.target.value)} /></Champ>
      <Champ label="Notes internes (jamais montrées au client)"><textarea className="champ" rows={2} value={v.notesInternes} onChange={(e) => maj("notesInternes", e.target.value)} /></Champ>
    </div>
  );
}
