import { ventesRecentes } from "@/lib/reapprovisionnement";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { quantitesEnCommande } from "@/lib/commandesFournisseurs";
import { CLE as CLE_SITES_PIECES, lireSites } from "@/lib/recherchePieces";
import { etatConnecteurs, paniersDeCommande } from "@/lib/paniersFournisseurs";
import EnTete from "../../../../components/EnTete";
import CommandeDetailClient from "./CommandeDetailClient";
import { voisinsFiche } from "@/lib/navigationFiches";
import NavigationFiches from "../../../../components/NavigationFiches";
import { livraisonsPassees } from "@/lib/tableauFournisseurs";
import { suivreCommande } from "@/lib/tableauCommandes";
import { vignetteFournisseur } from "@/lib/visuelBon";
import { estVr } from "@/lib/client";

// La fiche d'une commande de pièces. ?recevoir=1 : ouvre la réception ;
// ?panier=<id> : retour d'une source de pièces
export default async function DetailCommande(props) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) redirect("/mecanicien");

  const commande = await prisma.commandeFournisseur.findUnique({
    where: { id: params.id },
    include: {
      fournisseur: { include: { logo: { select: { ajouteLe: true } } } },
      lignes: { include: { piece: { include: { photo: { select: { ajouteeLe: true } } } } }, orderBy: { id: "asc" } },
      depenses: { orderBy: { creeLe: "asc" } },
      piecesACommander: { select: { qte: true, description: true, pieceId: true, bon: { select: { id: true, numero: true, client: { select: { nom: true } } } } }, orderBy: { creeLe: "asc" } },
    },
  });
  if (!commande) notFound();

  const [pieces, fournisseurs, parametres, enCommande, ventes, peutVoirDepenses, voirBons, connecteurs, paniers, categories, livraisonsDe] = await Promise.all([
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
    aAccesSection(session, "operations"),
    // Sources de pièces (PartsTech…) offertes et prêtes, paniers reçus pas
    // encore ajoutés, et la session d'où l'on revient (?panier=<id>, ou
    // ?partstech=<id> des sessions ouvertes avant) si son panier n'est pas
    // encore arrivé (lib/paniersFournisseurs.js)
    etatConnecteurs(),
    paniersDeCommande(commande.id, searchParams?.panier || searchParams?.partstech || null),
    prisma.categorieInventaire.findMany({ select: { code: true, nom: true } }),
    livraisonsPassees(commande.fournisseurId),
  ]);
  // Ordre par défaut de la liste : même groupe de statuts, plus récentes d'abord
  const groupes = [["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"], ["RECUE"], ["ANNULEE"]];
  const groupe = groupes.find((g) => g.includes(commande.statut));
  const ordre = await prisma.commandeFournisseur.findMany({ where: groupe ? { statut: { in: groupe } } : undefined, select: { id: true }, orderBy: { creeLe: "desc" }, take: 300 });
  const nomCategorie = new Map(categories.map((c) => [c.code, c.nom]));
  const { delai, livraisons } = livraisonsDe(commande.fournisseurId);
  const { logo, ...fournisseur } = commande.fournisseur;
  const siennes = pieces.filter((p) => p.fournisseurId === fournisseur.id || p.fournisseurs.some((f) => f.fournisseurId === fournisseur.id));
  const image = vignetteFournisseur({ nom: fournisseur.nom, pieces: siennes.map((p) => ({ nom: p.nom, categorie: nomCategorie.get(p.categorie) })), vendPieces: true }, estVr).image;
  const suivie = suivreCommande(commande, delai);
  const vendeurs = new Set(pieces.flatMap((p) => [p.fournisseurId, ...p.fournisseurs.map((f) => f.fournisseurId)]));
  const attentes = commande.piecesACommander;
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <CommandeDetailClient
        key={commande.id}
        commande={{
          ...suivie, fournisseur: { ...fournisseur, logoLe: logo?.ajouteLe.toISOString() || null, image },
          lignes: suivie.lignes.map(({ piece: { photo, ...piece }, ...l }) => ({ ...l, piece: { ...piece, photoLe: photo?.ajouteeLe.toISOString() || null, nomCategorie: nomCategorie.get(piece.categorie) || "" } })),
        }}
        attentes={voirBons ? attentes : attentes.map((a) => ({ ...a, bon: { ...a.bon, client: null } }))}
        voirBons={voirBons}
        livraisons={livraisons}
        nomsCategories={Object.fromEntries(nomCategorie)}
        pieces={pieces}
        fournisseurs={fournisseurs.map((f) => ({ ...f, vend: vendeurs.has(f.id) }))}
        enCommande={enCommande}
        ventes={ventes}
        tpsTaux={Number(dict.tps_taux || 5)}
        tvqTaux={Number(dict.tvq_taux || 9.975)}
        peutVoirDepenses={peutVoirDepenses}
        sitesPieces={lireSites(dict[CLE_SITES_PIECES])}
        connecteurs={connecteurs}
        paniers={paniers.recus}
        attentePanier={paniers.attente}
        recevoir={searchParams?.recevoir === "1"}
        heure={new Date().toISOString()}
      />
      <NavigationFiches cle="commandes" idCourant={commande.id} base="/secretaire/inventaire/commandes" voisinsParDefaut={voisinsFiche(ordre.map((c) => c.id), commande.id)} />
    </div>
  );
}
