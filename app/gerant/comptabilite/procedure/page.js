import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { Section } from "../../../components/PiecesPage";
import { Icone } from "../../../components/StyleSection";
import PageCompta from "../PageCompta";

const C = "/gerant/comptabilite", ROUGE = "#c0392b", AMBRE = "#b7791f";
// oblige : vérifiée par l'appli, le mois ne se ferme pas sans elle
const ETAPES = [
  { titre: "Écritures qui manquent", texte: "Frais bancaires, intérêts, dépense oubliée, correction : ajoute ce qui est sur ton relevé et pas dans tes livres.", geste: ["ecriture-manuelle", "Ajouter une écriture"] },
  { titre: "Conciliation bancaire", texte: "Importe d'abord le fichier de ta banque : ce qui est relié arrive déjà coché. Coche le reste, puis entre le solde du relevé. Ce qui n'est pas coché est encore en circulation, comme un chèque pas encaissé.", geste: ["transactions-bancaires", "Importer le relevé"], autre: ["rapprochement", "Concilier"] },
  { titre: "Amortissement du mois", oblige: "si tu as de l'équipement", texte: "Inscris la part du mois de chaque équipement.", geste: ["immobilisations", "Équipements"] },
  { titre: "Paies traitées", oblige: true, texte: "Aucune paie du mois ne doit rester en préparation.", geste: ["/gerant/paie", "Paie"] },
  { titre: "Remises", texte: "Note le paiement de la TPS, de la TVQ et des retenues. L'appli ne l'exige pas, mais le mois suivant partira du bon montant.", geste: ["remise-gouvernementale", "Remises à payer"] },
  { titre: "Fermer le mois", texte: "L'appli montre ce qui manque et les chiffres du mois. Quand le nécessaire est fait, ferme.", geste: ["fermeture", "Fermer un mois"] },
];
const adresse = (vers) => (vers.startsWith("/") ? vers : `${C}/${vers}`);

export default async function ProcedureFermeture() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");
  const moduleComptabilite = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  if (moduleComptabilite?.valeur === "inactif") redirect("/gerant");

  const papiers = [["Avant", "Compléter", "écritures et relevé"], ["Pendant", "Vérifier", "paies, amortissement"], ["Après", "Fermer", "plus rien ne change"]].map(([entete, nom, detail], i) => ({ id: entete, href: "#etapes", entete, nom, detail, tampon: ["Étapes 1 et 2", "Étapes 3 à 5", "Étape 6"][i], couleur: "#1f5a9c", texte: `${nom} : ${detail}` }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PageCompta actif="fermeture" bandeau={{ titre: "Marche à suivre de la fin de mois", phrase: "Six étapes, dans l'ordre qui évite de recommencer. L'appli bloque seulement sur les obligatoires.", papiers }}
        boutons={<Link className="bouton-bandeau" href={`${C}/fermeture`}><Icone nom="cadenas" taille={17} /><span>Fermer un mois</span></Link>}>
        <div className="cadre-deux">
          <div>
            <Section id="etapes" icone="liste" titre="Les étapes">
              <ol className="cpt-suite">
                {ETAPES.map((e) => (
                  <li key={e.titre} style={{ "--c": e.oblige ? ROUGE : AMBRE }}>
                    <header><b>{e.titre}</b><em className="abo-etat" style={{ "--c": e.oblige ? ROUGE : AMBRE }}>{e.oblige ? `Obligatoire${typeof e.oblige === "string" ? ` ${e.oblige}` : ""}` : "Conseillé"}</em></header>
                    <p>{e.texte}</p>
                    <div className="bon-boutons">{[e.geste, e.autre].filter(Boolean).map(([vers, nom]) => <Link key={vers} className="bon-bouton" href={adresse(vers)}>{nom}</Link>)}</div>
                  </li>
                ))}
              </ol>
            </Section>
          </div>
          <div>
            <Section icone="cadenas" titre="Verrouiller ou fermer ?">
              <p><b>Verrouiller</b> : les écritures du mois ne se changent plus, mais on peut encore en ajouter.</p>
              <p><b>Fermer</b> : plus rien ne s&apos;y change ni ne s&apos;y ajoute.</p>
              <p><b>Rouvrir</b> : le gérant le peut en tout temps, avec une raison gardée au <Link href={`${C}/fermeture/historique`}>journal des fermetures</Link>.</p>
            </Section>
          </div>
        </div>
      </PageCompta>
    </div>
  );
}
