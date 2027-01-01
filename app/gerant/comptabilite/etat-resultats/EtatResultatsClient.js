// État des résultats, depuis le début des livres : d'où vient l'argent, où il
// va. Un clic sur un compte ouvre son grand livre. Mois par mois : la vue
// Résultats de la Comptabilité.

import Link from "next/link";
import { argent, nombre } from "@/lib/format";
import { rond } from "@/lib/comptaVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { RienIci } from "../../../components/CadrePage";
import { Section } from "../../../components/PiecesPage";
import { Icone } from "../../../components/StyleSection";
import { Parts } from "../../../components/TableauPage";
import { lignesComptes } from "../bilan/BilanClient";
import PageCompta from "../PageCompta";

const VERT = "#2f8f4f", ROUGE = "#c0392b", BLEU = "#2563a8";

export default function EtatResultatsClient({ lignes }) {
  const genre = (type) => lignes.filter((l) => l.type === type && l.solde !== 0).sort((a, b) => b.solde - a.solde), somme = (liste) => liste.reduce((s, l) => s + l.solde, 0);
  const revenus = genre("REVENU"), depenses = genre("DEPENSE"), entre = somme(revenus), sort = somme(depenses), net = entre - sort, marge = entre > 0 ? (net / entre) * 100 : 0, perte = net < 0;
  const papiers = [
    { id: "revenus", href: "#revenus", entete: "Résultats", nom: "Revenus", detail: pluriel(revenus.length, "compte"), montant: rond(entre), texte: `Revenus : ${argent(entre)}` },
    { id: "depenses", href: "#depenses", entete: "Résultats", nom: "Dépenses", detail: pluriel(depenses.length, "compte"), montant: rond(sort), texte: `Dépenses : ${argent(sort)}` },
    { id: "net", href: "#revenus", entete: "Résultats", nom: perte ? "Perte" : "Bénéfice", detail: `${nombre(marge, 1)} % des revenus`, montant: rond(Math.abs(net)), tampon: perte ? "Perte" : "Bénéfice", couleur: perte ? "#a5352a" : "#1f7a3d", texte: `${perte ? "Perte" : "Bénéfice"} : ${argent(Math.abs(net))}` },
  ];
  return (
    <PageCompta actif="etat-resultats" bandeau={{ titre: "État des résultats", phrase: revenus.length || depenses.length ? `Depuis le début de tes livres, ${argent(entre)} sont entrés et ${argent(sort)} sont sortis : ${perte ? "une perte" : "un bénéfice"} de ${argent(Math.abs(net))}.` : "Rien aux livres encore.", papiers }}
      boutons={<><Link className="bouton-bandeau" href="/gerant/comptabilite?vue=mois"><Icone nom="calendrier" taille={17} /><span>Mois par mois</span></Link><Link className="bouton-bandeau second" href="/gerant/comptabilite/rapports/etat-resultats" target="_blank"><Icone nom="imprimante" taille={17} /><span>Imprimer une période</span></Link></>}
      cartes={<>
        <CarteBarres icone="tendance" teinte={VERT} titre="Revenus" valeur={argent(entre)} note={pluriel(revenus.length, "compte")} href="#revenus" barres={[]} />
        <CarteBarres icone="etiquette" teinte={ROUGE} titre="Dépenses" valeur={argent(sort)} note={pluriel(depenses.length, "compte")} href="#depenses" barres={[]} />
        <CarteBarres icone="monnaie" teinte={perte ? ROUGE : VERT} titre={perte ? "Perte" : "Bénéfice"} valeur={argent(Math.abs(net))} note="revenus moins dépenses" barres={[]} />
        <CarteBarres icone="graphique" teinte={perte ? ROUGE : BLEU} titre="Marge" valeur={`${nombre(marge, 1)} %`} note="sur chaque dollar facturé" barres={[]} />
      </>}>
      {revenus.length || depenses.length ? (
        <div className="abo-colonnes">
          <div><Section id="revenus" icone="tendance" titre="Revenus" droite={<b>{argent(entre)}</b>}><Parts lignes={lignesComptes(revenus, entre)} couleur={VERT} /></Section></div>
          <div><Section id="depenses" icone="etiquette" titre="Dépenses" droite={<b>{argent(sort)}</b>}><Parts lignes={lignesComptes(depenses, sort)} couleur={ROUGE} /></Section></div>
        </div>
      ) : <section className="bon-carte"><RienIci icone="graphique">Ta première facture fera paraître les chiffres ici.</RienIci></section>}
    </PageCompta>
  );
}
