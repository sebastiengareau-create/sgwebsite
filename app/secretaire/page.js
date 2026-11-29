import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { bonsDuQuotidien, moisAnciensBons } from "@/lib/listeBons";
import EnTete from "../components/EnTete";
import OperationsTabs from "../components/OperationsTabs";
import FacturationPeriodes from "../components/FacturationPeriodes";
import ListeBonsClient from "./ListeBonsClient";
import HeroRue from "../components/HeroRue";
import ComptoirBons from "./ComptoirBons";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "@/lib/temps";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { fichesDuRail, phraseComptoir, ETATS_FICHE } from "@/lib/bonsVisuel";
import { argent } from "@/lib/format";

export default async function EspaceSecretaire(props) {
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await aAccesSection(session, "operations"))) redirect(`/${session.role.toLowerCase()}`);
  const filtre = searchParams?.statut;

  // Bons du quotidien, plus le nombre de bons facturés de chaque mois passé
  // (leurs dossiers se chargent à l'ouverture — voir lib/listeBons.js). Le
  // filtre (?statut=…) est appliqué côté client pour afficher le compte de
  // chaque catégorie, dont « Planifiés ».
  // En-tête : le comptoir, chaque bon ouvert accroché au rail
  // (lib/bonsVisuel.js) et la caisse avec la facturation du jour
  const { debut: debutJour, fin: finJour } = limitesJourQuebec(dateAujourdhuiQuebec());
  const [bons, moisAnciens, ouverts, chronos, factureJour, impayees, soumissions, entreprise] = await Promise.all([
    bonsDuQuotidien(),
    moisAnciensBons(),
    prisma.bonTravail.findMany({
      where: { statut: { in: ["EN_ATTENTE", "EN_COURS"] }, comptoir: false },
      select: { id: true, numero: true, statut: true, avisPretLe: true, datePrevue: true, clientNomAffiche: true, client: { select: { nom: true } } },
      orderBy: { creeLe: "asc" },
    }),
    prisma.entreeTemps.findMany({ where: { fin: null }, select: { probleme: { select: { bonId: true } } } }),
    prisma.facture.aggregate({ where: { dateEmission: { gte: debutJour, lte: finJour }, statut: { not: "ANNULEE" } }, _sum: { totalAvecTaxes: true } }),
    prisma.facture.findMany({ where: { statut: "IMPAYEE" }, select: { totalAvecTaxes: true, montantPaye: true } }),
    prisma.soumission.count({ where: { statut: "EN_ATTENTE" } }),
    obtenirInfosEntreprise(),
  ]);
  const fiches = fichesDuRail(ouverts, new Set(chronos.map((c) => c.probleme?.bonId).filter(Boolean)), finJour);
  const factureAujourdhui = factureJour._sum.totalAvecTaxes || 0;
  const impaye = impayees.reduce((s, f) => s + Math.max(0, f.totalAvecTaxes - f.montantPaye), 0); // facture de retour (négative) : rien à encaisser
  const compte = (...etats) => fiches.filter((f) => etats.includes(f.etat)).length;
  const visuel = { ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" };

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <HeroRue
          visuel={visuel} badge="🔧 BONS DE COMMANDE" phrase={phraseComptoir({ fiches, factureAujourdhui })}
          puces={[
            compte("TRAVAIL", "COURS") > 0 && `🔵 ${compte("TRAVAIL", "COURS")} en cours`,
            compte("PRET") > 0 && `🟢 ${compte("PRET")} prêt${compte("PRET") > 1 ? "s" : ""}`,
            compte("ATTENTE") > 0 && `🟠 ${compte("ATTENTE")} en attente`,
            compte("PLANIFIE") > 0 && `🟣 ${compte("PLANIFIE")} planifié${compte("PLANIFIE") > 1 ? "s" : ""}`,
            impaye > 0.005 && `💳 ${argent(impaye, 0)} impayé`,
            soumissions > 0 && `📝 ${soumissions} soumission${soumissions > 1 ? "s" : ""} en attente`,
          ].filter(Boolean)}
          scene={<ComptoirBons fiches={fiches} factureAujourdhui={factureAujourdhui} visuel={visuel} nomEntreprise={entreprise.nomEntreprise} />}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
            {Object.entries(ETATS_FICHE).filter(([e]) => e !== "TRAVAIL").map(([e, { libelle, couleur }]) => (
              <span key={e} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 14, height: 9, borderRadius: 2, background: couleur, border: "1px solid #fff" }} />{libelle}
              </span>
            ))}
          </div>
        </HeroRue>
      </div>
      <OperationsTabs bandeau={false} />
      <FacturationPeriodes />
      <ListeBonsClient bons={bons} moisAnciens={moisAnciens} filtreActuel={filtre} />
    </div>
  );
}
