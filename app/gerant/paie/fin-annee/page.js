import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { accesPaieActif } from "@/lib/accesPaie";
import { obtenirInfosEntreprise } from "@/lib/config";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { nasValide } from "@/lib/nas";
import { calculerFeuillets } from "@/lib/feuilletsFiscaux";
import { verifierPreparation, echeanceFeuillets, lireCodeDentaireDefaut, codePostalCanada, casesT4 } from "@/lib/finAnnee";
import { etatRl1 } from "@/lib/rl1";
import EnTete from "../../../components/EnTete";
import FinAnneeClient from "./FinAnneeClient";

export const metadata = { title: "T4 et RL-1" };

// Fin d'année de paie (?annee=AAAA) : vérifications, déclaration T4 en XML
// pour l'ARC, copies T4 des employés, RL-1 et relevés d'emploi
export default async function FinAnnee(props) {
  const session = await obtenirSession();
  if (!(await accesPaieActif(session))) redirect("/gerant");
  const { annee: anneeParam } = await props.searchParams;
  const aujourdhui = dateAujourdhuiQuebec(), [anCourant, moisCourant] = aujourdhui.split("-").map(Number);
  const annee = /^\d{4}$/.test(anneeParam || "") ? Number(anneeParam) : moisCourant <= 3 ? anCourant - 1 : anCourant;

  const [entreprise, { feuillets, totaux, nbBrouillons, maximumsAJour, anneeMaximums }, codeDentaireDefaut, nbRelevesBrouillon] = await Promise.all([
    obtenirInfosEntreprise(),
    calculerFeuillets(annee),
    lireCodeDentaireDefaut(),
    prisma.releveEmploi.count({ where: { statut: "BROUILLON" } }),
  ]);
  const { bloquants, aVerifier } = verifierPreparation({ entreprise, feuillets });
  if (nbBrouillons > 0) aVerifier.unshift(`${nbBrouillons} paie${nbBrouillons > 1 ? "s" : ""} de ${annee} encore en brouillon ne ${nbBrouillons > 1 ? "sont" : "est"} pas comptée${nbBrouillons > 1 ? "s" : ""}.`);
  if (!maximumsAJour) aVerifier.unshift(`Les gains admissibles (cases 24, 26, 56) utilisent les maximums de ${anneeMaximums}, pas ceux de ${annee}.`);
  const annees = [anCourant, anCourant - 1, anCourant - 2];
  const sommeT4 = (cle) => feuillets.reduce((s, f) => s + casesT4(f)[cle], 0);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FinAnneeClient
        key={annee} {...{ annee, aujourdhui, bloquants, aVerifier, codeDentaireDefaut, nbRelevesBrouillon }}
        annees={annees.includes(annee) ? annees : [annee, ...annees]} echeance={echeanceFeuillets(annee)}
        employes={feuillets.map((f) => ({
          id: f.employe.id, nom: f.employe.nom, prenom: f.employe.prenom || "", nomFamille: f.employe.nomFamille || "", revenus: casesT4(f).empt_incamt,
          codeDentaireT4: f.employe.codeDentaireT4 ?? "", nasOk: nasValide(f.employe.nas),
          adresseOk: !!(f.employe.adresse && f.employe.ville && codePostalCanada(f.employe.codePostal)),
        }))}
        t4={{ nb: feuillets.length, revenus: totaux.revenus, impot: totaux.impotFederal, ae: sommeT4("empe_eip_amt"), aeEmployeur: totaux.aeEmployeur }}
        rl1={{ ...etatRl1(annee, entreprise), numeroRq: entreprise.numeroEmployeurRq || "" }}
      />
    </div>
  );
}
