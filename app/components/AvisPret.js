"use client";

// Aviser le client que son véhicule est prêt : sur la fiche du bon
// (BonDetailClient.js) et dans l'aperçu de l'accueil (ApercuBon.js)

import { dateCourteQuebec, heureQuebec } from "@/lib/regroupementDates";
import { MESSAGES_TEXTO } from "@/lib/textos";
import { libelleVehicule } from "@/lib/vehicules";
import BoutonsEnvoi from "./BoutonsEnvoi";

// Ligne d'état sous la carte « Véhicule prêt » : à qui et comment le client a
// été avisé (BonTravail.avisPretLe / avisPretA — courriel, « texto au … »,
// « texto du téléphone »).
export function etatAvisPret(bon) {
  if (!bon.avisPretLe) return "Client pas encore avisé";
  const a = bon.avisPretA || "";
  const parTexto = /^texto/i.test(a);
  const moyen = parTexto ? " par texto" : a ? " par courriel" : "";
  const detail = parTexto ? a.replace(/^texto\s*/i, "") : a;
  return `Client avisé${moyen} le ${dateCourteQuebec(bon.avisPretLe)} à ${heureQuebec(bon.avisPretLe)}${detail ? ` (${detail})` : ""}`;
}

// « Par courriel » et « Par texto » (BoutonsEnvoi.js), pour aviser le client
// que son véhicule est prêt
export function BoutonsAvisPret({ bon, nomEntreprise, ...reste }) {
  return (
    <BoutonsEnvoi
      courriel={bon.client.courriel} telephone={bon.client.telephone} titreCourriel="Courriel au client : son véhicule est prêt"
      texto={{ message: MESSAGES_TEXTO.vehiculePret({ nom: bon.clientNomAffiche || bon.client.nom, vehicule: bon.vehicule ? libelleVehicule(bon.vehicule) : "", nomEntreprise }), type: "VEHICULE_PRET", bonId: bon.id, clientId: bon.clientId }}
      {...reste}
    />
  );
}
