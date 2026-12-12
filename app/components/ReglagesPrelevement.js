"use client";

// Prélèvement bancaire offert ou non au portail (Automatisations de la
// Copropriété et de l'Immobilier, Réglages des Abonnements,
// lib/prelevements.js) ; points : explications propres au module
import { useState } from "react";
import { useRouter } from "next/navigation";
import { TEINTES } from "./StyleSection";
import { Panneau, Interrupteur } from "@/app/immobilier/ui";

export default function ReglagesPrelevement({ module, actif, stripe, qui = "copropriétaires", quoi = "les charges du mois", ou = "Charges → Comptes à recevoir", lieu = "à leur portail", points = null }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function basculer() {
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/prelevements/reglages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ module, actif: !actif }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(false);
    if (!res?.ok) return setErreur(data?.erreur || "Erreur.");
    router.refresh();
  }
  return (
    <Panneau
      icone="banque" teinte={TEINTES.bleu} titre="Prélèvement bancaire préautorisé"
      sousTitre={!stripe ? "Exige le paiement en ligne (Stripe) : Administrateur → Modules" : actif ? `Actif — offert aux ${qui} ${lieu}` : "Inactif"}
      droite={<Interrupteur actif={actif} libelle="Offrir le prélèvement bancaire" onClick={basculer} disabled={enCours || (!stripe && !actif)} />}
    >
      <ul style={{ fontSize: 13, margin: "0 0 0 18px", padding: 0, lineHeight: 1.65 }}>
        {points ? points.map((p) => <li key={p}>{p}</li>) : <>
        <li>Au portail, « Adhérer » ouvre la page sécurisée de Stripe : compte de banque vérifié, accord de débit préautorisé (DPA) signé en ligne. Stripe confirme l&apos;accord et avise de chaque débit.</li>
        <li>Chaque mois, le jour de l&apos;échéance, {quoi} sont prélevés, moins ce qui est déjà payé — jamais un ancien retard. Le débit prend quelques jours ouvrables.</li>
        <li>Reçu : le paiement s&apos;inscrit au compte (Prélèvement préautorisé), aux livres si le module y est relié, avec le reçu. Refusé par la banque : avis dans la cloche, le montant reste dû. Tout se suit dans {ou}.</li>
        <li>Les frais de Stripe de chaque débit (selon sa grille de prix) sont inscrits en dépense. Dans Stripe, active « Prélèvement automatique canadien » et les événements du guide.</li>
        </>}
      </ul>
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12, margin: "8px 0 0" }}>{erreur}</p>}
    </Panneau>
  );
}
