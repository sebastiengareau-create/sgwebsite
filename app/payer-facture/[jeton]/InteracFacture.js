"use client";

// Virement Interac sur la page de paiement d'une facture des Abonnements
// (lib/interac.js, module « ABO ») : le bloc commun des portails, avec les
// déclarations de cette facture.
import { useState } from "react";
import PayerInterac from "../../components/PayerInterac";

export default function InteracFacture({ jeton, interac, solde, message, declarations: depart = [] }) {
  const [declarations, setDeclarations] = useState(depart);
  return (
    <PayerInterac
      interac={interac} url={`/api/paiement-en-ligne/abonnement/${jeton}/interac`} cible={{}}
      solde={solde} message={message} declarations={declarations} onDeclarations={setDeclarations}
      textes={{
        merci: "Merci ! Le paiement sera inscrit sur votre facture dès que le virement sera reçu, et votre reçu vous sera envoyé par courriel.",
        avis: "Le virement se fait depuis votre banque ; cette déclaration nous avise seulement de l'envoyer.",
      }}
    />
  );
}
