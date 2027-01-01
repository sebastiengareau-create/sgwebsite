"use client";

// Un mois à fermer : ses chiffres, les étapes qui restent, les soldes à la fin
// du mois, et à côté les gestes — verrouiller, fermer, rouvrir avec une raison.

import { useState } from "react";
import { argent } from "@/lib/format";
import { cleMois, decalerCleMois, nomMois, rond, titreMois } from "@/lib/comptaVisuel";
import CarteBarres from "../../../../../components/CarteBarres";
import { Cote } from "../../../../../components/CadrePage";
import { Champ, Details, Icone, Link, Section, dateHeure, envoyer, useAgir } from "../../../../../components/PiecesPage";
import { Etapes } from "../../../MorceauxCompta";
import PageCompta from "../../../PageCompta";
import { ETATS_PERIODE } from "../../FermetureClient";

const VERT = "#2f8f4f", ROUGE = "#c0392b", AMBRE = "#b7791f", C = "/gerant/comptabilite/fermeture";
const EXPLIQUE = { OUVERTE: "Tout peut encore se changer dans ce mois.", VERROUILLEE: "Les écritures du mois ne se changent plus. On peut encore y en ajouter.", FERMEE: "Plus rien ne se change ni ne s'ajoute dans ce mois." };

// etapes : etapesFermeture (lib/comptaVisuel.js) ; peutRouvrir : gérant
export default function AssistantFermetureClient({ annee, mois, statut, statutParNom, statutLe, resume, etapes, peutFermer, peutRouvrir }) {
  const cle = cleMois(annee, mois), nom = nomMois(cle), etat = ETATS_PERIODE[statut], perte = resume.beneficeNet < 0, reste = etapes.filter((e) => !e.ok).length;
  const { agir, occupe, message } = useAgir();
  const [motif, setMotif] = useState(null); // null : la boîte est fermée
  const adresse = (quoi) => `/api/comptabilite/periodes/${annee}/${mois}/${quoi}`, voisin = (n) => decalerCleMois(cle, n).split("-").map(Number).join("/");
  const fermer = () => window.confirm(`Fermer ${nom} ${annee} ? Plus aucune écriture ne pourra y être changée, supprimée ou ajoutée.`) && agir("fermer", () => envoyer(adresse("fermer"), "POST", {}), `${titreMois(cle)} est fermé.`);
  const verrouiller = () => agir("verrouiller", () => envoyer(adresse("verrouiller"), "POST", {}), `${titreMois(cle)} est verrouillé.`);
  async function rouvrir(e) {
    e.preventDefault();
    if (!window.confirm(`Rouvrir ${nom} ${annee} ? Des rapports déjà produits pourraient changer.`)) return;
    if (await agir("rouvrir", () => envoyer(adresse("reouvrir"), "POST", { motif }), `${titreMois(cle)} est rouvert.`)) setMotif(null);
  }
  const papiers = [
    { id: "revenus", href: "#etapes", entete: titreMois(cle), nom: "Revenus", montant: rond(resume.revenus), texte: `Revenus : ${argent(resume.revenus)}` },
    { id: "depenses", href: "#etapes", entete: titreMois(cle), nom: "Dépenses", montant: rond(resume.depenses), texte: `Dépenses : ${argent(resume.depenses)}` },
    { id: "net", href: "#etapes", entete: titreMois(cle), nom: perte ? "Perte" : "Bénéfice", montant: rond(Math.abs(resume.beneficeNet)), tampon: etat.nom, couleur: etat.encre, texte: `${perte ? "Perte" : "Bénéfice"} : ${argent(Math.abs(resume.beneficeNet))}` },
  ];
  return (
    <PageCompta actif="fermeture" message={message}
      bandeau={{ titre: titreMois(cle), phrase: statut === "FERMEE" ? `Ce mois est fermé${statutParNom ? ` depuis le ${dateHeure(statutLe)}, par ${statutParNom}` : ""}.` : peutFermer ? `${reste ? "Le nécessaire est fait" : "Tout est prêt"} : tu peux fermer ce mois.` : `Il reste ${etapes.filter((e) => e.requis && !e.ok).length > 1 ? "des étapes" : "une étape"} avant de pouvoir fermer ce mois.`, papiers }}
      boutons={<><Link className="bouton-bandeau second" href={`${C}/${voisin(-1)}`}><Icone nom="chevronGauche" taille={17} /><span>{titreMois(decalerCleMois(cle, -1)).split(" ")[0]}</span></Link><Link className="bouton-bandeau second" href={`${C}/${voisin(1)}`}><span>{titreMois(decalerCleMois(cle, 1)).split(" ")[0]}</span><Icone nom="chevron" taille={17} /></Link><Link className="bouton-bandeau second" href={`${C}?annee=${annee}`}><Icone nom="calendrier" taille={17} /><span>L&apos;année</span></Link></>}
      cartes={<>
        <CarteBarres icone="tendance" teinte={VERT} titre="Revenus" valeur={argent(resume.revenus)} note="du mois" barres={[]} />
        <CarteBarres icone="etiquette" teinte={ROUGE} titre="Dépenses" valeur={argent(resume.depenses)} note="du mois" barres={[]} />
        <CarteBarres icone="monnaie" teinte={perte ? ROUGE : VERT} titre={perte ? "Perte" : "Bénéfice"} valeur={argent(Math.abs(resume.beneficeNet))} note="revenus moins dépenses" barres={[]} />
        <CarteBarres icone={reste ? "liste" : "crochet"} teinte={peutFermer ? VERT : AMBRE} titre="Étapes" valeur={`${etapes.length - reste} sur ${etapes.length}`} note={peutFermer ? "prêt à fermer" : "à finir avant de fermer"} barres={[]} />
      </>}>
      <div className="cadre-deux">
        <div>
          <Section id="etapes" icone="liste" titre="Avant de fermer"><Etapes liste={etapes} /></Section>
          <Section icone="balance" titre="Les soldes à la fin du mois">
            <Details paires={[["TPS à remettre", argent(resume.tpsARemettre)], ["TVQ à remettre", argent(resume.tvqARemettre)], ["Clients à recevoir", argent(resume.clientsARecevoir)], ["Fournisseurs à payer", argent(resume.fournisseursAPayer)], ["En banque", argent(resume.soldeBancaire)]]} />
          </Section>
        </div>
        <Cote titre={etat.nom} sous={statutParNom && `par ${statutParNom}, le ${dateHeure(statutLe)}`} couleur={etat.couleur}>
          <div className="corps">
            <section><p>{EXPLIQUE[statut]}</p>{statut !== "FERMEE" && <p className="doux">Une fois le mois fermé, une correction se fait par une écriture dans un mois ouvert, ou en le rouvrant.</p>}</section>
            {motif !== null && <section><form id="rouvrir" onSubmit={rouvrir}><Champ label="Pourquoi le rouvrir ? (gardé au journal)"><textarea className="champ" required autoFocus rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} /></Champ></form></section>}
          </div>
          <div className="pied">
            {statut !== "FERMEE" && <button type="button" className="bon-bouton grand plein" disabled={!!occupe || !peutFermer} onClick={fermer}><Icone nom="cadenas" taille={17} />{occupe === "fermer" ? "Un instant…" : `Fermer ${nom}`}</button>}
            {statut === "OUVERTE" && <button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={verrouiller}>Seulement verrouiller</button>}
            {peutRouvrir && statut !== "OUVERTE" && (motif === null ? <button type="button" className="bon-bouton grand" onClick={() => setMotif("")}>Rouvrir {nom}</button> : <><button type="submit" form="rouvrir" className="bon-bouton grand plein" disabled={!!occupe || !motif.trim()}>{occupe === "rouvrir" ? "Un instant…" : "Rouvrir"}</button><button type="button" className="bon-bouton grand" onClick={() => setMotif(null)}>Annuler</button></>)}
          </div>
        </Cote>
      </div>
    </PageCompta>
  );
}
