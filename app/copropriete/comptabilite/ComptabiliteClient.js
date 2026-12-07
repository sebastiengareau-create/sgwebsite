"use client";

import Link from "next/link";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import LienComptabilite from "../../components/LienComptabilite";
import { NavCopro, Retour } from "../ui";

const lien = { color: "var(--accent)" };

// Copropriété → Comptabilité (lib/coproprieteCompta.js), sur l'écran commun
export default function ComptabiliteClient(props) {
  return (
    <LienComptabilite
      {...props}
      api="/api/copropriete/comptabilite"
      titre="Copropriété reliée à la comptabilité"
      module="la Copropriété"
      encaissements="Paiements des copropriétaires déposés dans"
      postes="Copropriété — …"
      exempte="Un syndicat de copropriété résidentiel n'est généralement pas inscrit : il ne récupère pas ces taxes — elles demeurent dans le coût des travaux. Un syndicat inscrit (locaux commerciaux, par exemple) règle ici sa part récupérable."
      entete={<>
        <div style={{ marginBottom: 10 }}><Retour href="/copropriete/finances">Charges</Retour></div>
        <BandeauCopro icone="📚" titre="Lien avec la comptabilité" sousTitre="Cotisations, paiements et travaux aux livres du syndicat, aux fournisseurs et aux comptes à payer." />
        <NavCopro actif="/copropriete/finances" />
      </>}
      points={<>
        <li><strong>Cotisations aux charges communes</strong> : au compte « Cotisations à recevoir », réparties entre le <strong>fonds d'exploitation</strong>, le <strong>fonds de prévoyance</strong> et le <strong>fonds d'autoassurance</strong> dans la proportion du budget de l'exercice.</li>
        <li><strong>Cotisations spéciales</strong>, frais de stationnement et de rangement, et autres frais : chacun à son compte de revenus.</li>
        <li><strong>Paiements des copropriétaires</strong> : au compte de banque choisi ci-dessous, prêts pour la conciliation bancaire.</li>
        <li><strong>Bons de travail</strong> terminés avec un coût réel, ou dont la facture est inscrite : facture du fournisseur aux <Link href="/gerant/comptabilite/comptes-a-payer" style={lien}>comptes à payer</Link> — au poste du fonds de prévoyance si le bon est coché « payé par le fonds de prévoyance ».</li>
        <li><strong>Autres dépenses du syndicat</strong> (assurances, électricité, déneigement, ménage, gestion…) : entrées dans <Link href="/copropriete/finances?onglet=DEPENSES" style={lien}>Charges → Dépenses</Link>, elles vont aux comptes à payer, aux postes « Copropriété — … ».</li>
      </>}
      notes={[
        "Un syndicat de copropriété résidentiel ne récupère pas la TPS ni la TVQ : elles restent dans le montant des factures. Un bon sans fournisseur va à « Divers — copropriété ».",
        "La Copropriété reste la source : une correction ou un retrait dans la Copropriété suit aux livres. Une facture de travaux ou de dépense se paie aux comptes à payer, mais se modifie dans son bon de travail ou dans Charges → Dépenses.",
      ]}
    />
  );
}
