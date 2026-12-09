import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { coproprietaireParJeton, filtreDocumentsVisibles } from "@/lib/copropriete";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { SECTEURS } from "@/lib/marque";
import { batimentsPourRue } from "@/lib/coproprieteVisuel";
import { paiementEnLigneActif, modeTestStripe } from "@/lib/paiementEnLigne";
import { interacDuPortail, declarationsDuPortail } from "@/lib/interac";
import { prelevementOffert, prelevementsDuPortail } from "@/lib/prelevements";
import { assembleesDuPortail } from "@/lib/assemblees";
import { StylePortail } from "../../components/EnTetePortail";
import PortailClient from "./PortailClient";

// Portail d'un copropriétaire (module Copropriété) : page publique, protégée
// par le lien secret qui lui est propre (Copropriété → sa fiche → Portail).
// Jamais indexée par les moteurs de recherche.
export const metadata = { robots: { index: false, follow: false } };

export default async function PortailCopro(props) {
  const { jeton } = await props.params;
  // Retour de la page de paiement de Stripe : ?paiement=reussi | annule
  const { paiement, prelevement: retourPrelevement } = (await props.searchParams) || {};
  const entreprise = await obtenirInfosEntreprise();
  const c = await coproprietaireParJeton(jeton);
  if (!c) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
        <div style={{ maxWidth: 420, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
          <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>Ce lien n'est plus valide. Demandez un nouveau lien à l'administration{entreprise.telephone ? ` (${entreprise.telephone})` : ""}.</p>
        </div>
      </div>
    );
  }

  // Dernière visite, notée au plus une fois l'heure
  if (!c.dernierAccesPortail || Date.now() - c.dernierAccesPortail.getTime() > 3600000) {
    await prisma.coproprietaireCopro.update({ where: { id: c.id }, data: { dernierAccesPortail: new Date() } });
  }

  const proprietes = await prisma.proprieteCopro.findMany({
    where: { coproprietaireId: c.id, dateFin: null },
    include: {
      unite: {
        select: {
          id: true, numero: true, type: true, quotePart: true, etage: true,
          batiment: { select: { id: true, nom: true } },
          espaces: { select: { id: true, type: true, numero: true, emplacement: true } },
          charges: { select: { id: true, date: true, type: true, description: true, montant: true } },
          paiements: { select: { id: true, date: true, montant: true, mode: true, reference: true } },
        },
      },
    },
  });
  const uniteIds = proprietes.map((p) => p.unite.id);
  const [documents, demandes, batiments] = await Promise.all([
    prisma.documentCopro.findMany({
      where: filtreDocumentsVisibles(uniteIds),
      select: { id: true, titre: true, categorie: true, date: true, description: true, visibilite: true, nom: true, taille: true, creeLe: true, unite: { select: { numero: true } } },
      orderBy: [{ date: { sort: "desc", nulls: "last" } }, { creeLe: "desc" }],
    }),
    prisma.demandeCopro.findMany({
      where: { coproprietaireId: c.id },
      select: {
        id: true, numero: true, type: true, titre: true, description: true, statut: true, priorite: true, emplacement: true, reponse: true, creeLe: true,
        unite: { select: { numero: true, batiment: { select: { nom: true } } } },
        batiment: { select: { nom: true } },
        fichiers: { select: { id: true, nom: true, typeMime: true, taille: true } },
        travaux: { select: { statut: true, datePrevue: true, suivis: { where: { public: true }, select: { id: true, date: true, texte: true }, orderBy: { date: "desc" } } } },
      },
      orderBy: { creeLe: "desc" },
    }),
    prisma.batimentCopro.count(),
  ]);
  // Paiement en ligne du solde (module Paiement en ligne et Stripe configuré)
  const enLigne = await paiementEnLigneActif();
  // Assemblées où il est convoqué (participation et vote à distance)
  const assemblees = await assembleesDuPortail(c.id);
  // Virement Interac déclaré au portail (lib/interac.js)
  const [interac, declarationsInterac] = await Promise.all([interacDuPortail("COPRO"), declarationsDuPortail({ coproprietaireId: c.id })]);
  // Prélèvement bancaire préautorisé (lib/prelevements.js)
  const [prelevementPossible, prelevements] = await Promise.all([prelevementOffert("COPRO"), prelevementsDuPortail({ coproprietaireId: c.id })]);

  // Son bâtiment pour l'en-tête illustré (ses unités y sont marquées d'un 📍) :
  // les bâtiments de ses unités, ou les unités sans bâtiment
  const batimentIds = [...new Set(proprietes.map((p) => p.unite.batiment?.id).filter(Boolean))];
  const sansBatiment = proprietes.some((p) => !p.unite.batiment);
  const [batimentsRue, unitesRue] = await Promise.all([
    batimentIds.length ? prisma.batimentCopro.findMany({ where: { id: { in: batimentIds } }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }) : [],
    prisma.uniteCopro.findMany({
      where: { OR: [...(batimentIds.length ? [{ batimentId: { in: batimentIds } }] : []), ...(sansBatiment ? [{ batimentId: null }] : [])] },
      select: { id: true, numero: true, type: true, etage: true, batimentId: true },
    }),
  ]);
  const rue = batimentsPourRue(batimentsRue, unitesRue, "La copropriété");

  // Aux couleurs de la Copropriété, sous le ciel du moment au Québec
  return (
    <StylePortail variante="copropriete" couleur={SECTEURS.copropriete.couleur}>
      <PortailClient
        jeton={jeton}
        coproprietaire={{ nom: c.nom }}
        entreprise={{ nom: entreprise.nomEntreprise, telephone: entreprise.telephone, courriel: entreprise.courriel }}
        visuel={momentQuebec()}
        {...JSON.parse(JSON.stringify({ proprietes, documents, demandes, rue, assemblees, declarationsInterac, prelevements }))}
        prelevementPossible={prelevementPossible}
        interac={interac}
        plusieursBatiments={batiments > 1}
        paiementEnLigne={enLigne ? { modeTest: modeTestStripe() } : null}
        retourPaiement={["reussi", "annule"].includes(paiement) ? paiement : null}
        retourPrelevement={retourPrelevement === "reussi" ? "reussi" : null}
      />
    </StylePortail>
  );
}
