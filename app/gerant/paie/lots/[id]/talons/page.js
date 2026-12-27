import { notFound, redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import BoutonImprimerRapport from "../../../../comptabilite/rapports/BoutonImprimerRapport";
import TalonPaie from "../../../TalonPaie";
import { cumulatifTalon } from "@/lib/cumulatifPaie";
import BoutonFermerPage from "@/app/components/BoutonFermerPage";

export default async function TalonsDuLot(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) redirect("/login");

  const entreprise = await obtenirInfosEntreprise();

  const lot = await prisma.lotPaie.findUnique({
    where: { id: params.id },
    include: { paies: { include: { employe: true } } },
  });
  if (!lot) notFound();

  // Seules les paies versées ont un talon — les brouillons n'ont rien à
  // imprimer et les corrigées sont remplacées par une nouvelle paie
  const paiesVersees = lot.paies
    .filter((p) => p.statut === "VERSEE")
    .sort((a, b) => a.employe.nom.localeCompare(b.employe.nom));
  if (paiesVersees.length === 0) notFound();

  // Même cumulatif annuel que le talon individuel, pour chaque employé du lot
  const cumulatifs = await Promise.all(paiesVersees.map((paie) => cumulatifTalon(paie)));

  return (
    <div>
      <style>{`
        @media print {
          .cacher-impression { display: none !important; }
          body { background: white !important; }
          .talon-page + .talon-page { break-before: page; }
        }
        body { background: #f2f0ea; margin: 0; }
      `}</style>
      <div className="cacher-impression" style={{ padding: 16, textAlign: "center" }}>
        <BoutonFermerPage retour={`/gerant/paie/lots/${params.id}`} />
        <BoutonImprimerRapport />
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 8 }}>
          {paiesVersees.length} talon{paiesVersees.length !== 1 ? "s" : ""} — 1 par page
        </p>
      </div>

      {paiesVersees.map((paie, i) => (
        <TalonPaie
          key={paie.id}
          className="talon-page"
          paie={paie}
          cumulatif={cumulatifs[i].cumulatif}
          anneeCourante={cumulatifs[i].anneeCourante}
          entreprise={entreprise}
        />
      ))}
    </div>
  );
}
