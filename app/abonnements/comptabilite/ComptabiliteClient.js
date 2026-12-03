"use client";

import BandeauSection from "../../components/BandeauSection";
import LienComptabilite from "../../components/LienComptabilite";
import { NavAbo, lien, Link } from "../ui";

// Abonnements → Comptabilité (lib/abonnementsCompta.js), sur l'écran commun
export default function ComptabiliteClient(props) {
  return (
    <LienComptabilite
      {...props}
      api="/api/abonnements/comptabilite"
      titre="Abonnements reliés à la comptabilité"
      module="les Abonnements"
      encaissements="Paiements des clients déposés dans"
      entete={<>
        <BandeauSection icone="📚" titre="Lien avec la comptabilité" sousTitre="Factures et paiements des abonnements aux livres." />
        <NavAbo actif="/abonnements/comptabilite" />
      </>}
      points={<>
        <li><strong>Factures</strong> (d&apos;abonnement et ponctuelles) : au compte « Comptes clients » et aux « Revenus d&apos;abonnements » ; la TPS et la TVQ, si vous en facturez, aux comptes de taxes à payer — reprises dans le <Link href="/gerant/comptabilite" style={lien}>rapport de TPS et TVQ</Link>.</li>
        <li><strong>Paiements reçus</strong> : au compte choisi sur le paiement, sinon au compte ci-dessous, prêts pour la conciliation bancaire.</li>
        <li><strong>Facture annulée</strong> : son écriture est retirée des livres.</li>
      </>}
      notes={[
        "Les Abonnements restent la source : une correction, un paiement retiré ou une facture annulée suit aux livres, sauf en période verrouillée ou fermée (l'écart est alors signalé).",
        "Vos dépenses (logiciels, hébergement, téléphone…) s'inscrivent comme d'habitude aux comptes à payer de la Comptabilité.",
      ]}
    />
  );
}
