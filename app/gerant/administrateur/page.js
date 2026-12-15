import { redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import AdministrateurClient from "./AdministrateurClient";
import { etatTroupeauDemo } from "@/lib/elevageDemo";
import { etatAtelierDemo } from "@/lib/atelierDemo";
import { etatCoproDemo } from "@/lib/coproprieteDemo";
import { etatImmoDemo } from "@/lib/immobilierDemo";
import { etatPaieDemo } from "@/lib/paieDemo";
import { etatQuartsDemo } from "@/lib/quartsDemo";
import { CLIENT } from "@/lib/client";

export default async function Administrateur() {
  const session = await obtenirSession();
  if (!session) redirect("/login");

  if (session.role !== "DEVELOPPEUR") {
    // Vérifié directement en base — jamais fait confiance au seul cookie de
    // session pour ce niveau d'accès, pour qu'un retrait de ce statut prenne
    // effet immédiatement, sans attendre une reconnexion.
    const utilisateur = await prisma.user.findUnique({ where: { id: session.id }, select: { estSuperAdmin: true } });
    if (!utilisateur?.estSuperAdmin) redirect("/gerant");
  }

  const parametres = await prisma.parametre.findMany({ where: { cle: { in: ["module_calendrier", "module_comptabilite", "module_paie", "module_jobs_deplacement", "module_notifications", "module_documents", "module_elevage", "module_copropriete", "module_immobilier", "module_immobilier_comptabilite", "module_copropriete_comptabilite", "module_elevage_comptabilite", "module_abonnements", "module_abonnements_comptabilite", "module_productivite", "module_quarts", "module_inspection", "module_pneus", "module_paiement_en_ligne", "module_textos", "module_portail_client", "module_double_verification", "compte_verrouille", "theme_developpeur", "taille_texte_developpeur"] } } });
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  // Troupeau de démonstration : offert seulement si le module Élevage est actif
  const troupeauDemo = dict.module_elevage === "actif" ? await etatTroupeauDemo() : null;
  // Copropriété de démonstration : offerte seulement si le module Copropriété est actif
  const coproDemo = dict.module_copropriete === "actif" ? await etatCoproDemo() : null;
  // Immobilier de démonstration : offert seulement si le module Immobilier est actif
  const immoDemo = dict.module_immobilier === "actif" ? await etatImmoDemo() : null;
  // Paie de démonstration : offerte seulement si le module Paie est actif
  const paieDemo = dict.module_paie === "actif" ? await etatPaieDemo() : null;
  // Pointage de démonstration : offert seulement si le module Pointage de quart est actif
  const quartsDemo = dict.module_quarts === "actif" ? await etatQuartsDemo() : null;

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <AdministrateurClient
        modules={[
          { id: "calendrier", label: "Calendrier", description: "Rendez-vous, réservations en ligne", actif: dict.module_calendrier !== "inactif" },
          { id: "comptabilite", label: "Comptabilité", description: "Plan comptable, écritures automatiques, journal général", actif: dict.module_comptabilite !== "inactif" },
          { id: "paie", label: "Paie", description: "Paie — retenues à la source, cotisations de l'employeur, heures supplémentaires, jours fériés, talons et sommaires T4 / RL-1", actif: dict.module_paie === "actif" },
          { id: "inspection", label: "Inspection numérique", description: "Inspection multipoint sur le bon (grille complète, rapide ou VR) : état de chaque point, mesures, constats et photos ; rapport envoyé au client par courriel ou texto, qui approuve et signe en ligne les travaux recommandés, ajoutés ensuite au bon", actif: dict.module_inspection !== "inactif" },
          { id: "paiement_en_ligne", label: "Paiement en ligne (Stripe)", description: "Le client paie le solde de sa facture par carte (lien dans le courriel de la facture ou par texto), ou verse un dépôt en approuvant sa soumission ou les travaux de son inspection ; le copropriétaire paie le solde de son unité depuis son portail (module Copropriété), le locataire son loyer depuis son espace (Immobilier), le client des Abonnements sa facture FA-… (lien dans le courriel et le PDF) ; le paiement s'inscrit tout seul sur la facture, en dépôt, au compte de l'unité ou du bail, frais de Stripe compris. Exige STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET (avis vers /api/stripe/webhook) dans Railway", actif: dict.module_paiement_en_ligne === "actif" },
          { id: "textos", label: "Textos automatiques (Twilio)", description: "Option payante (environ 10 $ par mois de textos) : les boutons « Texto » envoient depuis l'appli, texto « véhicule prêt » à la facturation, rappel la veille du rendez-vous, factures et rappels de retard des Abonnements par texto, réponses des clients dans la page Textos — chaque envoi se règle dans Paramètres → Textos automatiques. Exige TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN et TWILIO_NUMERO dans Railway", actif: dict.module_textos === "actif" },
          { id: "portail_client", label: "Portail client", description: "Un lien secret par client vers son dossier : solde à payer (paiement en ligne si actif), travaux en cours, soumissions et rapports d'inspection à approuver, rendez-vous, véhicules (points à surveiller, pneus entreposés), factures en PDF, choix des courriels de promotion. Le lien se crée et s'envoie depuis la fiche du client", actif: dict.module_portail_client !== "inactif" },
          { id: "pneus", label: "Entreposage de pneus", description: "Jeux de pneus des clients gardés à l'atelier : emplacements, étiquettes à code QR, historique, changement de saison sur le bon (pose du jeu entreposé, entreposage de celui qui sort, prix de l'entreposage ajouté au bon) et rappels aux clients avant le 1er décembre et au printemps", actif: dict.module_pneus === "actif" },
          { id: "productivite", label: "Productivité par employés", description: "Rapport de productivité (heures poinçonnées, facturables, poinçons oubliés) et rentabilité par employé", actif: dict.module_productivite !== "inactif" },
          { id: "quarts", label: "Pointage de quart et feuilles de temps", description: "Pointage d'arrivée, de dîner, de pause et de départ à l'horodateur ; feuilles de temps par période (heures supplémentaires à la semaine), efficacité (présence comparée au temps sur les bons), approbation du gérant avec journal des corrections, export CSV / Excel vers un logiciel de paie. La paie et la productivité prennent alors les heures de présence", actif: dict.module_quarts === "actif" },
          { id: "notifications", label: "Notifications", description: "Cloche 🔔, avis automatiques (rendez-vous, pièces reçues, stock bas…) et messages aux employés", actif: dict.module_notifications !== "inactif" },
          { id: "double_verification", label: "Double vérification à la connexion", description: "Gérants et niveau 4 : après le mot de passe, un code à 6 chiffres envoyé par courriel (une fois par appareil aux 30 jours). Exige l'envoi de courriel configuré", actif: dict.module_double_verification === "actif" },
          { id: "documents", label: "Documents", description: "Lettres (référence d'emploi, promotion…), envoi par courriel et envoi groupé aux clients", actif: dict.module_documents === "actif" },
          { id: "jobs_deplacement", label: "Jobs en déplacement", description: "Envoi de bons à des employés précis, avis par notification, suivi GPS des déplacements", actif: dict.module_jobs_deplacement === "actif" },
          { id: "elevage", label: "Élevage", description: "Troupeau (bœuf wagyu…) de la naissance à la table : pesées, coût de revient, abattage, découpe en paquets selon les rendements, vente en boutique et en ligne", actif: dict.module_elevage === "actif",
            options: [
              { id: "elevage_comptabilite", label: "Relié à la comptabilité", description: "Option du forfait : achats de bêtes, frais (alimentation, vétérinaire, transport) et frais d'abattage aux fournisseurs et aux comptes à payer ; ventes de viande et ventes sur pied aux livres. Le client choisit ensuite la date de départ et le compte de banque dans Élevage → Comptabilité. Exige le module Comptabilité", actif: dict.module_elevage_comptabilite === "actif" },
            ],
          },
          { id: "copropriete", label: "Copropriété", description: "Syndicat de copropriété : unités, copropriétaires, quotes-parts et charges communes, demandes de réparation, bons de travail, entretien préventif, documents et portail sécurisé des copropriétaires", actif: dict.module_copropriete === "actif" ,
            options: [
              { id: "copropriete_comptabilite", label: "Reliée à la comptabilité", description: "Option du forfait : cotisations (réparties entre le fonds d'exploitation, le fonds de prévoyance et le fonds d'autoassurance selon le budget), paiements et bons de travail aux livres du syndicat, aux fournisseurs et aux comptes à payer. Le client choisit ensuite la date de départ et le compte de banque dans Copropriété → Comptabilité. Exige le module Comptabilité", actif: dict.module_copropriete_comptabilite === "actif" },
            ],
          },
          { id: "immobilier", label: "Immobilier", description: "Propriétaire d'un ou de plusieurs immeubles locatifs : logements, locataires et baux (avis de modification selon les délais du TAL, renouvellement), loyers et retards, dépenses et rendement par immeuble, réparations, documents. Autonome, sauf l'option ci-dessous", actif: dict.module_immobilier === "actif",
            options: [
              { id: "immobilier_comptabilite", label: "Relié à la comptabilité", description: "Option du forfait : loyers, paiements, dépenses et réparations aux livres, aux fournisseurs et aux comptes à payer. Le client choisit ensuite la date de départ et le compte de banque dans Immobilier → Comptabilité. Exige le module Comptabilité", actif: dict.module_immobilier_comptabilite === "actif" },
            ],
          },
          { id: "abonnements", label: "Abonnements", description: "Facturation récurrente d'un forfait adapté à chaque client (lignes du forfait, mensuel ou annuel, prorata de la première période) : factures émises et envoyées toutes seules, paiements par virement ou comptant, rappels de retard, lettre d'entente signée en ligne. TPS et TVQ au choix (petit fournisseur)", actif: dict.module_abonnements === "actif",
            options: [
              { id: "abonnements_comptabilite", label: "Relié à la comptabilité", description: "Option du forfait : factures aux comptes clients et aux revenus d'abonnements (TPS et TVQ à payer si elles sont perçues), paiements au compte de banque. Le client choisit ensuite la date de départ et le compte de banque dans Abonnements → Comptabilité. Exige le module Comptabilité", actif: dict.module_abonnements_comptabilite === "actif" },
            ],
          },
        ]}
        atelierDemo={CLIENT.atelierDemo ? await etatAtelierDemo() : null}
        troupeauDemo={troupeauDemo}
        coproDemo={coproDemo}
        immoDemo={immoDemo}
        paieDemo={paieDemo}
        quartsDemo={quartsDemo}
        verrouilleInit={dict.compte_verrouille === "actif"}
        estDeveloppeur={session.role === "DEVELOPPEUR"}
        themeInit={dict.theme_developpeur === "sombre" ? "sombre" : "clair"}
        tailleTexteInit={dict.taille_texte_developpeur === "grand" ? "grand" : "normal"}
      />
    </div>
  );
}
