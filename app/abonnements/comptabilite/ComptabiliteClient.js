"use client";

import BandeauPhoto from "../../components/BandeauPhoto";
import LienComptabilite from "../../components/LienComptabilite";
import { MenuAbo } from "../PageAbo";
import { Icone, Link } from "../ui";

const lien = { color: "var(--accent)" };

// Abonnements → Comptabilité (lib/abonnementsCompta.js), sur l'écran commun
export default function ComptabiliteClient(props) {
  const { etat, reglages, moduleCompta } = props, actif = reglages.actif && moduleCompta;
  // Ce qui est aux livres, un papier par sorte d'écriture
  const papiers = actif ? (etat?.ecritures || []).slice(0, 3).map((e) => ({ id: e.libelle, href: "/gerant/comptabilite?vue=ecritures", entete: "Aux livres", numero: "", nom: e.libelle, montant: String(e.nombre), tampon: e.nombre ? "Inscrit" : "Rien encore", couleur: e.nombre ? "#24713c" : "#4a5462", texte: `${e.libelle} : ${e.nombre}` })) : [];
  return (
    <LienComptabilite
      {...props}
      api="/api/abonnements/comptabilite"
      titre="Abonnements reliés à la comptabilité"
      module="les Abonnements"
      encaissements="Paiements des clients déposés dans"
      entete={<>
        <BandeauPhoto decor="ententes" titre="Lien avec la comptabilité" papiers={papiers} phrase={props.reglages.actif && props.moduleCompta ? "Factures, paiements et dépenses des abonnements vont aux livres tout seuls." : "Les abonnements sont autonomes : rien ne va aux livres."}>
          <div className="rangee"><Link className="bouton-bandeau" href="/gerant/comptabilite"><Icone nom="balance" taille={17} /><span>Ouvrir la comptabilité</span></Link></div>
        </BandeauPhoto>
        <MenuAbo actif="comptabilite" />
      </>}
      points={<>
        <li><strong>Factures</strong> (d&apos;abonnement et ponctuelles) : au compte « Comptes clients » et aux « Revenus d&apos;abonnements » ; la TPS et la TVQ, si tu en factures, aux comptes de taxes à payer — reprises dans le <Link href="/gerant/comptabilite" style={lien}>rapport de TPS et TVQ</Link>.</li>
        <li><strong>Paiements reçus</strong> : au compte choisi sur le paiement, sinon au compte ci-dessous, prêts pour la conciliation bancaire.</li>
        <li><strong>Dépenses pour les clients</strong> : une facture du fournisseur aux comptes à payer, au poste « Abonnements — … » de son genre.</li>
        <li><strong>Facture annulée</strong> : son écriture est retirée des livres.</li>
      </>}
      notes={[
        "Les Abonnements restent la source : une correction, un paiement retiré ou une facture annulée suit aux livres, sauf en période verrouillée ou fermée (l'écart est alors signalé).",
        "Les dépenses qui ne concernent pas les abonnements (loyer, salaires, téléphone…) s'inscrivent comme d'habitude aux comptes à payer de la Comptabilité.",
      ]}
    />
  );
}
