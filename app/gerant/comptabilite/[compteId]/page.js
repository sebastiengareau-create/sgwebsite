import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { rond, sourceEcriture, texteEcriture } from "@/lib/comptaVisuel";
import { dateCourte } from "@/lib/datesCourtes";
import CarteBarres from "../../../components/CarteBarres";
import EnTete from "../../../components/EnTete";
import { Section } from "../../../components/PiecesPage";
import { Icone } from "../../../components/StyleSection";
import { Tableau } from "../../../components/TableauPage";
import PageCompta from "../PageCompta";

const NORMAL_DEBIT = ["ACTIF", "DEPENSE"], BLEU = "#2563a8", VERT = "#2f8f4f", GRIS = "#7a828e";
const TYPES = { ACTIF: "Ce que tu as", PASSIF: "Ce que tu dois", CAPITAUX_PROPRES: "Capitaux propres", REVENU: "Revenu", DEPENSE: "Dépense" };

// Le grand livre d'un compte : chaque écriture et le solde qu'elle laisse, la
// plus récente d'abord
export default async function GrandLivre(props) {
  const { compteId } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");

  const compte = await prisma.compte.findUnique({
    where: { id: compteId },
    include: { lignes: { include: { ecriture: true }, orderBy: [{ ecriture: { date: "asc" } }, { ecriture: { creeLe: "asc" } }] } },
  });
  if (!compte) notFound();

  const augmente = NORMAL_DEBIT.includes(compte.type), total = (cle) => compte.lignes.reduce((s, l) => s + l[cle], 0);
  let solde = 0;
  const lignes = compte.lignes.map((l) => { solde += augmente ? l.debit - l.credit : l.credit - l.debit; return { ...l, solde }; }).reverse();
  const papiers = lignes.slice(0, 3).map((l) => ({ id: l.id, href: "#livre", entete: dateCourte(l.ecriture.date), nom: texteEcriture(l.ecriture.description), montant: rond(l.debit || l.credit), tampon: l.debit ? "Débit" : "Crédit", couleur: l.debit ? "#1f5a9c" : "#1f7a3d", texte: `${l.ecriture.numero} : ${l.ecriture.description}` }));
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <PageCompta bandeau={{ titre: compte.nom, phrase: `Compte ${compte.numero}, ${pluriel(lignes.length, "écriture")}. Son solde est de ${argent(solde)}.`, papiers }}
        boutons={<Link className="bouton-bandeau second" href="/gerant/comptabilite?vue=comptes"><Icone nom="chevronGauche" taille={18} /><span>Plan comptable</span></Link>}
        cartes={<>
          <CarteBarres icone="banque" teinte={BLEU} titre="Solde" valeur={argent(solde)} note={TYPES[compte.type]} barres={[]} />
          <CarteBarres icone="plus" teinte={augmente ? VERT : GRIS} titre="Débits" valeur={argent(total("debit"))} note={augmente ? "ce qui l'augmente" : "ce qui le diminue"} barres={[]} />
          <CarteBarres icone="echange" teinte={augmente ? GRIS : VERT} titre="Crédits" valeur={argent(total("credit"))} note={augmente ? "ce qui le diminue" : "ce qui l'augmente"} barres={[]} />
          <CarteBarres icone="calendrier" teinte={BLEU} titre="Dernière écriture" valeur={lignes[0] ? dateCourte(lignes[0].ecriture.date) : "Aucune"} note={lignes[0]?.ecriture.numero || "sur ce compte"} barres={[]} />
        </>}>
        <Section id="livre" icone="livre" titre="Grand livre" sous={lignes.length ? "La plus récente d'abord, avec le solde après chacune." : null}>
          <Tableau nom="Grand livre" vide="Aucune écriture sur ce compte." colonnes={[["Date", "texte"], ["Écriture", "texte"], ["Débit"], ["Crédit"], ["Solde"]]}
            lignes={lignes.map((l) => ({ cle: l.id, cases: [<span key="d" className="insecable">{dateCourte(l.ecriture.date)}</span>, <span key="e">{texteEcriture(l.ecriture.description)}<small>{[l.ecriture.numero, sourceEcriture(l.ecriture.source).nom, l.ecriture.creePar && `par ${l.ecriture.creePar}`].filter(Boolean).join(", ")}</small></span>, l.debit ? argent(l.debit) : "", l.credit ? argent(l.credit) : "", argent(l.solde)] }))} />
        </Section>
      </PageCompta>
    </div>
  );
}
