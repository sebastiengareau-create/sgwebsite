import { ventesRecentes } from "@/lib/reapprovisionnement";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { quantitesEnCommande } from "@/lib/commandesFournisseurs";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { lireConfig as lireConfigPartsTech } from "@/lib/partstech";
import EnTete from "../../../../components/EnTete";
import CommandeDetailClient from "./CommandeDetailClient";
import { voisinsFiche } from "@/lib/navigationFiches";
import NavigationFiches from "../../../../components/NavigationFiches";
import { CLIENT } from "@/lib/client";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";

export default async function DetailCommande(props) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) redirect("/mecanicien");

  const commande = await prisma.commandeFournisseur.findUnique({
    where: { id: params.id },
    include: {
      fournisseur: true,
      lignes: { include: { piece: true }, orderBy: { id: "asc" } },
      depenses: { orderBy: { creeLe: "asc" } },
    },
  });
  if (!commande) notFound();

  const [pieces, fournisseurs, parametres, enCommande, ventes, peutVoirDepenses, configPartsTech, sessionsPartsTech, entreprise] = await Promise.all([
    prisma.piece.findMany({
      where: { actif: true, estKit: false },
      include: { fournisseurs: { include: { fournisseur: { select: { nom: true } } } } },
      orderBy: { nom: "asc" },
    }),
    prisma.fournisseur.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
    prisma.parametre.findMany({ where: { cle: { in: ["tps_taux", "tvq_taux", CLE_SITES_PIECES] } } }),
    quantitesEnCommande(prisma, undefined, { avecBrouillons: true }),
    ventesRecentes(prisma), // rythme des ventes (lib/reapprovisionnement.js)
    aAccesSection(session, "fournisseurs"),
    lireConfigPartsTech(),
    // Paniers PartsTech reçus pas encore ajoutés, et la session d'où l'on
    // revient (?partstech=<id>) si son panier n'est pas encore arrivé
    prisma.sessionPartsTech.findMany({ where: { commandeId: commande.id, importeLe: null }, orderBy: { creeLe: "asc" } }),
    obtenirInfosEntreprise(),
  ]);
  const paniersPartsTech = sessionsPartsTech.filter((s) => s.recuLe && s.panier).map((s) => ({ id: s.id, panier: s.panier, recuLe: s.recuLe }));
  const attentePanierPartsTech = sessionsPartsTech.some((s) => s.id === searchParams?.partstech && !s.recuLe);
  // Ordre par défaut de la liste : même groupe de statuts, plus récentes d'abord
  const groupes = [["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"], ["RECUE"], ["ANNULEE"]];
  const groupe = groupes.find((g) => g.includes(commande.statut));
  const ordre = await prisma.commandeFournisseur.findMany({ where: groupe ? { statut: { in: groupe } } : undefined, select: { id: true }, orderBy: { creeLe: "desc" }, take: 300 });
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CommandeDetailClient
        commande={commande}
        pieces={pieces}
        fournisseurs={fournisseurs}
        enCommande={enCommande}
        ventes={ventes}
        tpsTaux={Number(dict.tps_taux || 5)}
        tvqTaux={Number(dict.tvq_taux || 9.975)}
        peutVoirDepenses={peutVoirDepenses}
        sitesPieces={lireSites(dict[CLE_SITES_PIECES])}
        partstech={CLIENT.partstech ? configPartsTech : null}
        paniersPartsTech={paniersPartsTech}
        attentePanierPartsTech={attentePanierPartsTech}
        // En-tête illustré : ciel du moment au Québec
        visuel={momentQuebec()}
        nomEntreprise={entreprise.nomEntreprise}
      />
      <NavigationFiches cle="commandes" idCourant={commande.id} base="/secretaire/inventaire/commandes" voisinsParDefaut={voisinsFiche(ordre.map((c) => c.id), commande.id)} />
    </div>
  );
}
