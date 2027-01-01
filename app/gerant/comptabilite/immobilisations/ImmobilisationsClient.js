"use client";

// Équipements : ce qui a coûté cher et dure plusieurs années — un pont
// élévateur, un véhicule. Le coût s'étale sur leur durée de vie : chaque mois,
// une seule écriture pour tous.

import { useState } from "react";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { jourEcrit, rond, titreMois } from "@/lib/comptaVisuel";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Rang, RienIci, clic } from "../../../components/CadrePage";
import Panneau from "../../../components/PanneauApercu";
import { Champ, Details, Icone, Section, envoyer, useAgir } from "../../../components/PiecesPage";
import { Parts } from "../../../components/TableauPage";
import PageCompta from "../PageCompta";

const VERT = "#2f8f4f", AMBRE = "#b7791f", BLEU = "#2563a8", GRIS = "#7a828e";
const part = (im) => { const base = Math.max(0, im.coutAcquisition - im.valeurResiduelle); return base > 0 ? Math.min(1, im.amortissementCumule / base) : 1; };
const pourcent = (im) => `${Math.round(part(im) * 100)} %`, le = (jour) => `${jourEcrit(jour)} ${jour.slice(0, 4)}`;
const etat = (im) => (!im.actif ? ["Retiré", GRIS] : part(im) >= 0.999 ? ["Amorti au complet", VERT] : [`${pourcent(im)} amorti`, AMBRE]);

export default function ImmobilisationsClient({ immobilisations, amortissements }) {
  const actifs = immobilisations.filter((im) => im.actif), retires = immobilisations.filter((im) => !im.actif);
  const [vue, setVue] = useState("actifs");
  const [voir, setVoir] = useState(actifs[0]?.id || "nouveau");
  const [ouvert, setOuvert] = useState(false);
  const outils = useAgir(), { agir, occupe, message } = outils;
  const [mois, setMois] = useState(() => dateAujourdhuiQuebec().slice(0, 7));

  const liste = vue === "actifs" ? actifs : retires, choisi = voir === "nouveau" ? null : immobilisations.find((im) => im.id === voir);
  const somme = (cle, l = actifs) => l.reduce((s, im) => s + im[cle], 0), enCours = actifs.filter((im) => part(im) < 0.999), fait = amortissements.some((a) => a.mois === mois);
  const ouvrir = (id) => { setVoir(id); setOuvert(true); };
  const amortir = () => window.confirm(`${titreMois(mois)} : inscrire l'amortissement de tous tes équipements ?`) && agir("amortir", () => envoyer("/api/immobilisations/amortir", "POST", { mois }), (d) => `${argent(d.montant)} d'amortissement aux livres pour ${titreMois(mois).toLowerCase()}.`);

  const papiers = actifs.slice(0, 3).map((im) => ({ id: im.id, href: "#equipements", entete: "Équipement", nom: im.nom, detail: `payé ${rond(im.coutAcquisition)}`, montant: rond(im.valeurNette), tampon: etat(im)[0], couleur: part(im) >= 0.999 ? "#1f7a3d" : "#8a5a10", texte: `${im.nom} : ${argent(im.valeurNette)}`, onClick: clic(() => ouvrir(im.id)) }));
  const plusGrand = Math.max(...amortissements.map((a) => a.montant), 1);
  return (
    <PageCompta actif="rapports" message={message} bandeau={{ titre: "Équipements", phrase: actifs.length ? `${pluriel(actifs.length, "équipement")} ${actifs.length > 1 ? "valent" : "vaut"} encore ${argent(somme("valeurNette"))} aux livres, sur ${argent(somme("coutAcquisition"))} payés.` : "Ce qui a coûté cher et dure des années : son coût s'étale, un peu chaque mois.", papiers }}
      boutons={<button type="button" className="bouton-bandeau" onClick={() => ouvrir("nouveau")}><Icone nom="plus" taille={17} /><span>Nouvel équipement</span></button>}
      cartes={<>
        <CarteBarres icone="outils" teinte={BLEU} titre="Valeur aujourd'hui" valeur={argent(somme("valeurNette"))} note="après amortissement" barres={[]} />
        <CarteBarres icone="etiquette" teinte={BLEU} titre="Prix payé" valeur={argent(somme("coutAcquisition"))} note={pluriel(actifs.length, "équipement")} barres={[]} />
        <CarteBarres icone="tendance" teinte={AMBRE} titre="Chaque mois" valeur={argent(somme("amortissementMensuel", enCours))} note={enCours.length ? `${enCours.length} en cours d'amortissement` : "rien à amortir"} barres={[]} />
        <CarteBarres icone="calendrier" teinte={amortissements[0] ? VERT : GRIS} titre="Dernier mois inscrit" valeur={amortissements[0] ? titreMois(amortissements[0].mois) : "Aucun"} note={amortissements[0] ? argent(amortissements[0].montant) : "pour l'instant"} href="#amortir" barres={[]} />
      </>}>
      <div id="equipements" className="adm-ancre">
        <Liste nom="Équipements" vue={vue} onVue={setVue} vues={[["actifs", "En service", actifs.length], ["retires", "Retirés", retires.length]]}
          apercu={choisi ? <Apercu key={choisi.id} im={choisi} {...{ outils, ouvert }} onFermer={() => setOuvert(false)} /> : <Nouveau {...{ outils, ouvert }} onFermer={() => { setOuvert(false); if (actifs[0]) setVoir(actifs[0].id); }} onCree={(id) => setVoir(id || "nouveau")} />}>
          {liste.map((im) => { const [nom, couleur] = etat(im); return <Rang key={im.id} choisi={im.id === voir} onClick={() => ouvrir(im.id)} icone="outils" couleur={im.actif ? BLEU : GRIS} titre={im.nom} sous={`Acheté le ${le(im.acheteeLe)}, ${argent(im.coutAcquisition)}`} etat={nom} etatCouleur={couleur} montant={argent(im.valeurNette)} />; })}
          {!liste.length && <RienIci icone="outils">{vue === "actifs" ? "Aucun équipement encore." : "Aucun équipement retiré."}</RienIci>}
        </Liste>
      </div>
      {actifs.length > 0 && (
        <div className="abo-colonnes">
          <div>
            <Section id="amortir" icone="calculatrice" titre="Amortissement du mois" sous="Une écriture par mois, pour tous les équipements. Il la faut pour fermer le mois.">
              <div className="par-adresse"><input className="champ" type="month" max="9999-12" value={mois} aria-label="Mois" onChange={(e) => setMois(e.target.value)} /><button type="button" className="bon-bouton plein" disabled={!!occupe || fait || !mois} onClick={amortir}>{occupe === "amortir" ? "Un instant…" : fait ? "Déjà inscrit" : "Inscrire"}</button></div>
            </Section>
          </div>
          <div><Section icone="calendrier" titre="Les derniers mois"><Parts lignes={amortissements.map((a) => ({ cle: a.id, nom: titreMois(a.mois), valeur: argent(a.montant), part: a.montant / plusGrand }))} vide="Aucun mois inscrit encore." /></Section></div>
        </div>
      )}
    </PageCompta>
  );
}

function Apercu({ im, outils: { agir, occupe }, ouvert, onFermer }) {
  const [, couleur] = etat(im);
  const retirer = () => window.confirm(`Retirer « ${im.nom} », vendu ou jeté ? Son historique reste.`) && agir(im.id, () => envoyer(`/api/immobilisations/${im.id}`, "PATCH", { actif: false }), `« ${im.nom} » est retiré.`);
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={im.nom} sous={im.description || etat(im)[0]} couleur={couleur} classe="abo-apercu">
      <div className="corps">
        <section><div className="abo-solde"><b>{argent(im.valeurNette)}</b><span>aujourd&apos;hui</span></div><Parts couleur={couleur} lignes={[{ cle: "a", nom: "Amorti", valeur: pourcent(im), note: argent(im.amortissementCumule), part: part(im) }]} /></section>
        <section><Details paires={[["Acheté le", le(im.acheteeLe)], ["Prix payé", argent(im.coutAcquisition)], ["Durée de vie", pluriel(im.dureeVieAns, "an")], ["Valeur à la fin", im.valeurResiduelle > 0 && argent(im.valeurResiduelle)], ["Chaque mois", argent(im.amortissementMensuel)]]} /></section>
      </div>
      {im.actif && <div className="pied"><button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={retirer}>{occupe === im.id ? "Un instant…" : "Vendu ou jeté"}</button></div>}
    </Panneau>
  );
}

function Nouveau({ outils: { agir, occupe }, ouvert, onFermer, onCree }) {
  const [f, setF] = useState(() => ({ nom: "", description: "", dateAcquisition: dateAujourdhuiQuebec(), coutAcquisition: "", valeurResiduelle: "0", dureeVieAns: "5" }));
  const champ = (cle, props) => <input className="champ" value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })} {...props} />;
  const parMois = Math.max(0, (Number(f.coutAcquisition) || 0) - (Number(f.valeurResiduelle) || 0)) / (Number(f.dureeVieAns) || 1) / 12;
  async function creer(e) {
    e.preventDefault();
    const d = await agir("creer", () => envoyer("/api/immobilisations", "POST", f), `« ${f.nom.trim()} » est aux livres.`);
    if (d) onCree(d.id);
  }
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre="Nouvel équipement" sous={parMois ? `${argent(parMois)} par mois` : "Son achat s'inscrit aux livres"} couleur={BLEU} classe="abo-apercu">
      <div className="corps"><section><form id="equipement" className="abo-champs deux" onSubmit={creer}>
          <Champ label="Équipement" large>{champ("nom", { required: true, placeholder: "Pont élévateur 2 colonnes" })}</Champ>
          <Champ label="Description, au besoin" large>{champ("description")}</Champ>
          <Champ label="Acheté le">{champ("dateAcquisition", { type: "date", max: "9999-12-31" })}</Champ>
          <Champ label="Prix payé ($)">{champ("coutAcquisition", { required: true, type: "number", min: 0, step: "0.01", inputMode: "decimal" })}</Champ>
          <Champ label="Durée de vie (ans)">{champ("dureeVieAns", { required: true, type: "number", min: 1 })}</Champ>
          <Champ label="Valeur à la fin ($)">{champ("valeurResiduelle", { type: "number", min: 0, step: "0.01", inputMode: "decimal" })}</Champ>
      </form></section></div>
      <div className="pied"><button type="submit" form="equipement" className="bon-bouton grand plein" disabled={!!occupe}>{occupe === "creer" ? "Un instant…" : "Ajouter l'équipement"}</button></div>
    </Panneau>
  );
}
