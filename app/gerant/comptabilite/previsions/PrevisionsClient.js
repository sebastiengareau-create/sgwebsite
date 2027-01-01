// Prévisions de trésorerie : l'argent en banque si tout ce qui est déjà connu se
// réglait — pas une prédiction de nouvelles ventes (lib/previsions.js).

import { argent } from "@/lib/format";
import { rond } from "@/lib/comptaVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { Rang } from "../../../components/CadrePage";
import PageCompta from "../PageCompta";

const VERT = "#2f8f4f", ROUGE = "#c0392b", BLEU = "#2563a8", C = "/gerant/comptabilite";

export default function PrevisionsClient({ prevision: { soldeActuel, clientsARecevoir, fournisseursAPayer, paiePrevue, paiePrevueEstimee, taxesARemettre, liquiditesProjetees: reste } }) {
  const sorties = fournisseursAPayer + paiePrevue + taxesARemettre, manque = reste < 0;
  const lignes = [
    { nom: "En banque et en caisse", sous: "aujourd'hui, selon tes livres", icone: "banque", couleur: BLEU, montant: argent(soldeActuel), href: `${C}?vue=comptes` },
    { nom: "Tes clients te doivent", sous: "factures pas encore payées", icone: "personne", couleur: VERT, montant: `+ ${argent(clientsARecevoir)}`, href: `${C}/rapports/comptes-clients` },
    { nom: "Tu dois à tes fournisseurs", sous: "comptes à payer", icone: "camion", couleur: ROUGE, montant: `− ${argent(fournisseursAPayer)}`, href: `${C}/comptes-a-payer` },
    { nom: "Prochaine paie", sous: paiePrevueEstimee ? "estimée : la moyenne des trois dernières" : "en préparation", icone: "calculatrice", couleur: ROUGE, montant: `− ${argent(paiePrevue)}`, href: "/gerant/paie" },
    { nom: "Taxes et retenues à remettre", sous: "TPS, TVQ, retenues sur la paie", icone: "courriel", couleur: ROUGE, montant: `− ${argent(taxesARemettre)}`, href: `${C}/remise-gouvernementale` },
  ];
  const papiers = [
    { id: "banque", href: "#calcul", entete: "Aujourd'hui", nom: "En banque", montant: rond(soldeActuel), texte: `En banque : ${argent(soldeActuel)}` },
    { id: "sorties", href: "#calcul", entete: "À venir", nom: "Entre et sort", detail: `+\u00a0${rond(clientsARecevoir)}`, montant: `−\u00a0${rond(sorties)}`, texte: `Entrées ${argent(clientsARecevoir)}, sorties ${argent(sorties)}` },
    { id: "reste", href: "#calcul", entete: "Ensuite", nom: "Il resterait", montant: rond(reste), tampon: manque ? "Il manquerait" : "Ça passe", couleur: manque ? "#a5352a" : "#1f7a3d", texte: `Il resterait ${argent(reste)}` },
  ];
  return (
    <PageCompta actif="previsions" bandeau={{ titre: "Prévisions de trésorerie", phrase: `Si tout ce qui est déjà connu se réglait, ${manque ? `il te manquerait ${argent(-reste)}` : `il te resterait ${argent(reste)}`}. Les ventes à venir ne comptent pas.`, papiers }}
      cartes={<>
        <CarteBarres icone="banque" teinte={BLEU} titre="En banque" valeur={argent(soldeActuel)} note="et en caisse, aujourd'hui" barres={[]} />
        <CarteBarres icone="tendance" teinte={VERT} titre="À recevoir" valeur={argent(clientsARecevoir)} note="de tes clients" href={`${C}/rapports/comptes-clients`} barres={[]} />
        <CarteBarres icone="etiquette" teinte={ROUGE} titre="À payer" valeur={argent(sorties)} note="fournisseurs, paie, taxes" barres={[{ cle: "f", total: fournisseursAPayer, couleur: ROUGE, titre: "Fournisseurs" }, { cle: "p", total: paiePrevue, couleur: ROUGE, titre: "Paie" }, { cle: "t", total: taxesARemettre, couleur: ROUGE, titre: "Taxes et retenues" }]} />
        <CarteBarres icone={manque ? "alerte" : "crochet"} teinte={manque ? ROUGE : VERT} titre={manque ? "Il manquerait" : "Il resterait"} valeur={argent(Math.abs(reste))} note="une fois tout réglé" barres={[]} />
      </>}>
      <div id="calcul" className="adm-ancre">
        <section className="factures-liste bons-liste" aria-label="Le calcul">
          {lignes.map((l) => <Rang key={l.nom} href={l.href} icone={l.icone} couleur={l.couleur} titre={l.nom} sous={l.sous} montant={l.montant} />)}
          <Rang icone={manque ? "alerte" : "crochet"} couleur={manque ? ROUGE : VERT} titre={manque ? "Il manquerait" : "Il resterait"} sous="si tout se réglait maintenant" montant={argent(Math.abs(reste))} />
        </section>
      </div>
    </PageCompta>
  );
}
