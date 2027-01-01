"use client";

// La fiche d'une facture de fournisseur : son enveloppe et les autres du même
// fournisseur, ce qu'on en fait à droite (la payer, la corriger — le même
// aperçu que dans les Comptes à payer), et à gauche la facture reçue, ses dates
// et ce qu'on lui a déjà payé.

import { useRouter } from "next/navigation";
import { argent, nombre } from "@/lib/format";
import { jourBon, pluriel } from "@/lib/bonsVisuel";
import { ORIGINES_DEPENSE, TRANCHES_ECHEANCE, etatDepense, joursAvant, texteDelai, texteEcheance, totalDepenses, trancheDepense } from "@/lib/comptesAPayerVisuel";
import { NOMS_COURTS_MODE } from "@/lib/modesPaiement";
import CarteBarres from "../../../../components/CarteBarres";
import { Fiche, Rang } from "../../../../components/CadrePage";
import { Details, Icone, Link, Section, dateCourte, useAgir } from "../../../../components/PiecesPage";
import { CoteDepense } from "../ApercuDepense";
import FichiersDepense from "../FichiersDepense";

const PAGE = "/gerant/comptabilite/comptes-a-payer", BLEU = "#2563a8", VERT = "#2f8f4f", ROUGE = "#c0392b";
const MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" }), JOUR = new Intl.DateTimeFormat("fr-CA", { day: "numeric", timeZone: "America/Toronto" });

export default function DepenseDetailClient({ depense: d, impayees, payees, achats, heure, comptesTresorerie, formulaires }) {
  const router = useRouter(), maintenant = new Date(heure);
  const { message, setMessage } = useAgir();
  const etat = etatDepense(d, maintenant), payee = d.statut !== "IMPAYEE", jours = joursAvant(d.dateEcheance, maintenant), origine = ORIGINES_DEPENSE[d.origine];
  const du = totalDepenses(impayees) + (payee ? 0 : d.montant), taxes = d.tpsPayee + d.tvqPayee, f = d.fournisseur;
  const change = (texte) => { setMessage(texte ? { texte } : null); router.refresh(); };

  const papier = (x) => ({
    id: x.id, href: x.id === d.id ? "#facture" : `${PAGE}/${x.id}`, genre: "enveloppe", nom: f.nom, detail: x.description, montant: argent(x.montant, x.montant >= 10000 ? 0 : 2),
    tampon: x.statut === "IMPAYEE" ? texteEcheance(x, maintenant) : "Payée", couleur: x.statut === "IMPAYEE" ? TRANCHES_ECHEANCE[trancheDepense(x, maintenant)].couleur : "#1f7a3d", texte: `${x.description}, ${argent(x.montant)}`,
  });
  const date = new Date(payee ? d.datePaiement || d.dateFacture : d.dateEcheance || maintenant);
  const ecrans = { calendrier: <><span className="mois">{MOIS.format(date)}</span><b>{JOUR.format(date)}</b><span>{payee ? "Payée" : d.dateEcheance ? "Échéance" : "Aujourd'hui"}</span></>, lcd: nombre(d.montant, 2) };

  return (
    <Fiche retour={[PAGE, "Comptes à payer"]} message={message}
      bandeau={{ decor: "payer", titre: f.nom, phrase: `${d.description}. ${texteDelai(d, maintenant).replace(/\.$/, "")}.`, papiers: [papier(d), ...impayees.slice(0, 3).map(papier)], ecrans }}
      boutons={<Link className="bouton-bandeau" href={`/gerant/fournisseurs/${f.id}`}><Icone nom="immeuble" taille={17} /><span>Ce fournisseur</span></Link>}
      cartes={<>
        <CarteBarres icone={payee ? "crochet" : "document"} teinte={etat.couleur} titre={payee ? "Payée" : "À payer"} valeur={argent(d.montant)} note={taxes > 0.005 ? `dont ${argent(taxes)} de taxes` : "aucune taxe à récupérer"} barres={[]} />
        <CarteBarres icone="calendrier" teinte={etat.couleur} titre={payee ? "Payée le" : jours < 0 ? "En retard" : "Échéance"} valeur={payee ? (d.datePaiement ? jourBon(d.datePaiement) : "Date inconnue") : jours === null ? "Aucune" : jours < 0 ? pluriel(-jours, "jour") : jourBon(d.dateEcheance)} note={payee ? [NOMS_COURTS_MODE[d.modePaiement], d.referenceVersement].filter(Boolean).join(", ") || "mode pas inscrit" : jours === null ? "rien d'inscrit" : jours < 0 ? `due le ${jourBon(d.dateEcheance)}` : jours === 0 ? "aujourd'hui" : `dans ${pluriel(jours, "jour")}`} barres={[]} />
        <CarteBarres icone="immeuble" teinte={du > 0 ? ROUGE : VERT} titre="Dû à ce fournisseur" valeur={argent(du)} note={du > 0 ? pluriel(impayees.length + (payee ? 0 : 1), "facture") : "rien à payer"} href={`${PAGE}?fournisseur=${f.id}`} barres={[]} />
        <CarteBarres icone="tendance" teinte={BLEU} titre="Achats cette année" valeur={argent(achats.total)} note={pluriel(achats.nombre, "facture")} barres={[]} />
      </>}
      cote={<CoteDepense depense={d} autres={impayees} {...{ maintenant, comptesTresorerie, formulaires }} onChange={change} onSupprimee={() => { router.push(PAGE); router.refresh(); }} onVoir={(x) => router.push(`${PAGE}/${x.id}`)} />}>
      <div id="facture" className="adm-ancre">
        <Section icone="camera" titre="Facture reçue" sous={d.fichiers.length ? "Un clic l'ouvre en grand." : "La photo ou le PDF du fournisseur reste avec la dépense."}>
          <FichiersDepense depenseId={d.id} fichiers={d.fichiers} onChange={() => change(null)} />
        </Section>
      </div>
      <Section icone="calendrier" titre="Ses dates">
        <Details paires={[["Facture du", dateCourte(d.dateFacture)], ["Échéance", d.dateEcheance && dateCourte(d.dateEcheance)], ["Entrée le", dateCourte(d.creeLe)], ["Payée le", d.datePaiement && dateCourte(d.datePaiement)], ["Payée du compte", payee && d.compteTresorerie?.nom], ["Vient de", origine && origine.de]]} />
      </Section>
      <Section icone="liste" titre={`Les dernières factures de ${f.nom}`} droite={<Link className="bon-bouton" href={`${PAGE}?fournisseur=${f.id}`}>Toutes</Link>}>
        {!payees.length && <p className="doux">Aucune autre facture payée chez lui.</p>}
        <div className="abo-rangs">
          {payees.map((x) => <Rang key={x.id} href={`${PAGE}/${x.id}`} icone="crochet" couleur={VERT} titre={x.description} sous={`Facture du ${dateCourte(x.dateFacture)}`} etat={x.datePaiement ? `Payée le ${jourBon(x.datePaiement)}` : "Payée"} etatCouleur={VERT} montant={argent(x.montant)} />)}
        </div>
      </Section>
    </Fiche>
  );
}
