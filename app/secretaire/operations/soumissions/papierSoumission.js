import { numeroCourt } from "@/lib/bonsVisuel";
import { argent } from "@/lib/format";
import { ETATS_SOUMISSION } from "@/lib/soumissionsVisuel";

// Une soumission en attente (soumissionsOuvertes) sur un papier du bandeau
export function papierSoumission(c) {
  const { libelle, couleur } = ETATS_SOUMISSION[c.etat];
  return {
    id: c.id, href: `/secretaire/operations/soumissions?voir=${c.id}`, entete: "Soumission", numero: numeroCourt(c.numero), nom: c.client, detail: c.vehicule, montant: argent(c.montant),
    tampon: libelle, couleur, texte: `Soumission ${c.numero} · ${c.client} · ${argent(c.montant)} · ${libelle.toLowerCase()}`,
  };
}
