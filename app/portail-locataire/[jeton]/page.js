import { prisma } from "@/lib/prisma";
import { infosLocateur as obtenirInfosEntreprise } from "@/lib/locateurImmo";
import { locataireParJeton, bauxDuLocataire, filtreDocumentsLocataire, filtreReparationsLocataire } from "@/lib/immobilier";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { SECTEURS } from "@/lib/marque";
import { StylePortail } from "../../components/EnTetePortail";
import { paiementEnLigneActif, modeTestStripe } from "@/lib/paiementEnLigne";
import PortailLocataireClient from "./PortailLocataireClient";
import { interacDuPortail, declarationsDuPortail } from "@/lib/interac";
import { prelevementOffert, prelevementsDuPortail } from "@/lib/prelevements";

// Portail d'un locataire (module Immobilier) : page publique, protégée par
// le lien secret qui lui est propre (Immobilier → sa fiche → Portail).
// Jamais indexée par les moteurs de recherche.
export const metadata = { robots: { index: false, follow: false } };

export default async function PortailLocataire(props) {
  const { jeton } = await props.params;
  // Retour de la page de paiement de Stripe : ?paiement=reussi | annule
  const { paiement, prelevement: retourPrelevement } = (await props.searchParams) || {};
  const entreprise = await obtenirInfosEntreprise();
  const l = await locataireParJeton(jeton);
  if (!l) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
        <div style={{ maxWidth: 420, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
          <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>Ce lien n'est plus valide. Demandez un nouveau lien à votre propriétaire{entreprise.telephone ? ` (${entreprise.telephone})` : ""}.</p>
        </div>
      </div>
    );
  }

  // Dernière visite, notée au plus une fois l'heure
  if (!l.dernierAccesPortail || Date.now() - l.dernierAccesPortail.getTime() > 3600000) {
    await prisma.locataireImmo.update({ where: { id: l.id }, data: { dernierAccesPortail: new Date() } });
  }

  const resume = await bauxDuLocataire(l.id);
  const [baux, documents, reparations, aSigner, releves31] = await Promise.all([
    prisma.bailImmo.findMany({
      where: { id: { in: resume.map((b) => b.id) } },
      select: {
        id: true, statut: true, dateDebut: true, dateFin: true, loyer: true, jourPaiement: true, services: true, nouveauLoyer: true, avisEnvoyeLe: true, reponseAvis: true, reponseAvisLe: true, reponseAvisPar: true,
        logement: { select: { id: true, numero: true, type: true, pieces: true, adresseCivique: true, immeuble: { select: { id: true, nom: true, adresse: true, ville: true, codePostal: true } } } },
        locataires: { select: { id: true, nom: true } },
        charges: { select: { id: true, date: true, type: true, description: true, montant: true } },
        paiements: { select: { id: true, date: true, montant: true, mode: true, reference: true } },
      },
      orderBy: { dateDebut: "desc" },
    }),
    prisma.documentImmo.findMany({
      where: filtreDocumentsLocataire(l.id, resume),
      select: { id: true, titre: true, categorie: true, date: true, description: true, taille: true, creeLe: true, signeLe: true, genre: true },
      orderBy: [{ date: { sort: "desc", nulls: "last" } }, { creeLe: "desc" }],
    }),
    prisma.reparationImmo.findMany({
      where: filtreReparationsLocataire(l.id, resume),
      select: {
        id: true, numero: true, titre: true, description: true, statut: true, priorite: true, datePrevue: true, dateFin: true, reponse: true, creeLe: true, locataireId: true,
        logement: { select: { numero: true, type: true } },
        fichiers: { select: { id: true, nom: true, typeMime: true } },
      },
      orderBy: { creeLe: "desc" },
    }),
    // Documents qu'il doit signer (lib/signatureImmo.js)
    prisma.signatureImmo.findMany({
      where: { locataireId: l.id, statut: "EN_ATTENTE" },
      select: { id: true, jeton: true, demandeLe: true, document: { select: { titre: true, genre: true, bailId: true } } },
      orderBy: { demandeLe: "desc" },
    }),
    // Relevés 31 produits par le propriétaire (Immobilier → Relevé 31)
    prisma.releve31Immo.findMany({
      where: { bailId: { in: resume.map((b) => b.id) }, produitLe: { not: null } },
      select: { id: true, annee: true, produitLe: true, bail: { select: { logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } } } } },
      orderBy: { annee: "desc" },
    }),
  ]);

  // Son immeuble pour l'en-tête illustré (son logement y est marqué d'un 📍)
  const immeubleIds = [...new Set(baux.filter((b) => b.statut === "ACTIF").map((b) => b.logement.immeuble.id))];
  const immeubles = immeubleIds.length
    ? await prisma.immeubleImmo.findMany({
      where: { id: { in: immeubleIds } },
      select: { id: true, nom: true, type: true, logements: { select: { id: true, numero: true, type: true, etage: true }, orderBy: { numero: "asc" } } },
    })
    : [];

  // Aux couleurs de l'Immobilier, sous le ciel du moment au Québec
  return (
    <StylePortail variante="immobilier" couleur={SECTEURS.immobilier.couleur}>
      <PortailLocataireClient
        jeton={jeton}
        locataire={{ id: l.id, nom: l.nom }}
        entreprise={{ nom: entreprise.nomEntreprise, telephone: entreprise.telephone, courriel: entreprise.courriel }}
        visuel={momentQuebec()}
        paiementEnLigne={(await paiementEnLigneActif()) ? { modeTest: modeTestStripe() } : null}
        // Virement Interac déclaré à l'espace locataire (lib/interac.js)
        interac={await interacDuPortail("IMMO")}
        declarationsInterac={JSON.parse(JSON.stringify(await declarationsDuPortail({ locataireId: l.id })))}
        // Prélèvement bancaire préautorisé (lib/prelevements.js)
        prelevementPossible={await prelevementOffert("IMMO")}
        prelevements={JSON.parse(JSON.stringify(await prelevementsDuPortail({ locataireId: l.id })))}
        retourPaiement={["reussi", "annule"].includes(paiement) ? paiement : null}
        retourPrelevement={retourPrelevement === "reussi" ? "reussi" : null}
        {...JSON.parse(JSON.stringify({ baux, documents, reparations, aSigner, releves31, immeubles }))}
      />
    </StylePortail>
  );
}
