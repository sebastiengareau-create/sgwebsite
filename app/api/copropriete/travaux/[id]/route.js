import { routesElement } from "@/lib/coproprieteRoutes";
import { suiteStatutTravail } from "@/lib/copropriete";
import { statutAutomatique, STATUTS_AUTO } from "@/lib/taxesTravaux";

// Un changement de statut est noté au suivi du bon, fait avancer la demande
// d'origine et l'entretien préventif (suiteStatutTravail). Sans changement à
// la main, le statut suit la date prévue : planifié, puis en cours le jour venu.
export const { PATCH, DELETE } = routesElement("travailCopro", "travail", {
  avant: (data, { element }) => {
    // Statut pas changé à la main : il suit la date prévue (lib/taxesTravaux.js)
    if (data.statut === undefined || data.statut === element.statut) {
      const auto = statutAutomatique({ ...element, ...data }, STATUTS_AUTO.copro);
      if (auto !== element.statut) data.statut = auto;
    }
    if (data.statut === "TERMINE" && element.statut !== "TERMINE" && data.dateFin === undefined && !element.dateFin) data.dateFin = new Date();
  },
  apres: async (t, { session, body, avant }) => {
    const note = typeof body.noteStatut === "string" ? body.noteStatut.trim().slice(0, 4000) : "";
    await suiteStatutTravail(t, avant.statut, { auteur: session.nom, note, publique: body.notePublique !== false });
  },
});
