import { notFound, redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import BoutonImprimerRapport from "../../../comptabilite/rapports/BoutonImprimerRapport";
import TalonPaie from "../../TalonPaie";
import { cumulatifTalon } from "@/lib/cumulatifPaie";
import BoutonFermerPage from "@/app/components/BoutonFermerPage";

export default async function TalonDePaie(props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) redirect("/login");

  const entreprise = await obtenirInfosEntreprise();

  const paie = await prisma.paie.findUnique({ where: { id: params.id }, include: { employe: true } });
  if (!paie) notFound();

  // Cumulatifs de l'année du versement, jusqu'à et incluant cette paie
  const { anneeCourante, cumulatif } = await cumulatifTalon(paie);

  return (
    <div>
      <style>{`
        @media print { .cacher-impression { display: none !important; } body { background: white !important; } }
        body { background: #f2f0ea; margin: 0; }
      `}</style>
      <div className="cacher-impression" style={{ padding: 16, textAlign: "center" }}>
        <BoutonFermerPage retour={paie.lotId ? `/gerant/paie?lot=${paie.lotId}&paie=${paie.id}` : "/gerant/paie"} />
        <BoutonImprimerRapport />
      </div>

      <TalonPaie paie={paie} cumulatif={cumulatif} anneeCourante={anneeCourante} entreprise={entreprise} />
    </div>
  );
}
