"use client";

// Réglages du paiement par virement Interac d'un module (Automatisations de
// la Copropriété et de l'Immobilier, Réglages des Abonnements, lib/interac.js)
// lieu : où ils le voient (« Au portail », « Sur la page de paiement de leur facture »)
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TEINTES } from "./StyleSection";
import { Panneau, Interrupteur } from "@/app/immobilier/ui";
import { champStyle, Erreur } from "@/app/elevage/ui";

export default function ReglagesInterac({ module, reglages, qui = "copropriétaires", ou = "Comptes à recevoir", lieu = "Au portail", inactif }) {
  const router = useRouter();
  const [courriel, setCourriel] = useState(reglages.courriel || "");
  const [beneficiaire, setBeneficiaire] = useState(reglages.beneficiaire || "");
  const [instructions, setInstructions] = useState(reglages.instructions || "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const modifie = courriel !== (reglages.courriel || "") || beneficiaire !== (reglages.beneficiaire || "") || instructions !== (reglages.instructions || "");
  async function enregistrer(extra = {}) {
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/interac/reglages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ module, courriel, beneficiaire, instructions, ...extra }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(false);
    if (!res?.ok) return setErreur(data?.erreur || "Erreur.");
    router.refresh();
  }
  return (
    <Panneau
      icone="banque" teinte={TEINTES.vert} titre="Paiement par virement Interac"
      sousTitre={reglages.actif ? `Actif — virements à ${reglages.courriel}` : inactif || `Inactif — les ${qui} ne voient pas Interac à leur portail`}
      droite={<Interrupteur actif={reglages.actif} libelle="Offrir le paiement par Interac" onClick={() => enregistrer({ actif: !reglages.actif })} disabled={enCours} />}
    >
      <ul style={{ fontSize: 13, margin: "0 0 10px 18px", padding: 0, lineHeight: 1.65 }}>
        <li>{lieu}, les {qui} voient le courriel où envoyer le virement depuis leur banque, puis déclarent « J&apos;ai envoyé le virement » (montant, date, référence).</li>
        <li>Tu es avisé dans la cloche ; quand l&apos;argent est déposé, « ✓ Reçu » dans {ou} inscrit le paiement (mode Virement / Interac), aux livres si le module est relié à la comptabilité, et le reçu part par courriel.</li>
        <li>Sans frais par paiement. Active le dépôt automatique d&apos;Interac pour ce courriel à ta banque : les virements arrivent sans question de sécurité.</li>
      </ul>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Courriel où envoyer les virements<input type="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} placeholder="paiements@…" style={champStyle} /></label>
        <label style={{ fontSize: 12.5, fontWeight: 700 }}>Nom du bénéficiaire (facultatif)<input value={beneficiaire} onChange={(e) => setBeneficiaire(e.target.value)} style={champStyle} /></label>
      </div>
      <label style={{ fontSize: 12.5, fontWeight: 700 }}>Instructions (facultatif)<textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={2} placeholder="ex. Indiquez votre numéro d'unité dans le message du virement." style={{ ...champStyle, resize: "vertical" }} /></label>
      <Erreur texte={erreur} />
      {modifie && <button type="button" onClick={() => enregistrer()} disabled={enCours} className="bouton-3d" style={{ padding: "7px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : "Enregistrer"}</button>}
    </Panneau>
  );
}
