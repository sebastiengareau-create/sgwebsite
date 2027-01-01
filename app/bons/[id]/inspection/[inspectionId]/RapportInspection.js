"use client";

// Une inspection terminée : les travaux recommandés et leur prix, l'envoi du
// rapport, puis la réponse du client et l'ajout des travaux au bon.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { argent } from "@/lib/format";
import { ETATS_POINT, avecUnite, estARecommander, pointsRecommandes, totauxRecommandes } from "@/lib/grillesInspection";
import { nomClientBon } from "@/lib/nomClient";
import { MESSAGES_TEXTO } from "@/lib/textos";
import BoutonEnvoiCourriel from "@/app/components/BoutonEnvoiCourriel";
import BoutonTexto from "@/app/components/BoutonTexto";
import { Cote } from "@/app/components/CadrePage";
import { Details, Icone, Refus, dateHeure } from "@/app/components/PiecesPage";
import { COULEURS_ETAT, ChampEnregistre } from "./PointsInspection";

export default function RapportInspection({ insp, points, bon, vehicule, lien, comptoir, verrouille, taux, nomEntreprise, enCours, etape, onMajPoint, onAjouterAuBon, onLien, onRouvrir }) {
  const [refus, setRefus] = useState("");
  const travaux = pointsRecommandes(points), repondu = !!insp.reponseClient, approuves = travaux.filter((p) => p.approbation === "APPROUVE"), retenus = repondu ? approuves : travaux, totaux = totauxRecommandes(retenus, taux);
  const sansTravail = points.filter((p) => estARecommander(p) && !p.recommandation?.trim()).length, aAjouter = approuves.filter((p) => !p.problemeId), sansPrix = totaux.aPrixAConfirmer;
  const couleur = insp.reponseClient === "APPROUVEE" ? "#2f8f4f" : insp.reponseClient === "REFUSEE" ? "#c0392b" : insp.envoyeeLe ? "#2563a8" : "#b7791f";
  const quoi = repondu ? (insp.reponseClient === "APPROUVEE" ? `Approuvé par ${insp.signataireNom || "le client"} le ${dateHeure(insp.reponseLe)} : ${approuves.length} sur ${travaux.length} travaux.` : `Le client a répondu « pas maintenant »${insp.reponseLe ? ` le ${dateHeure(insp.reponseLe)}` : ""}.`)
    : !travaux.length ? "Aucun travail recommandé : le client reçoit le rapport pour information." : comptoir ? "Vérifie les prix, puis envoie le rapport. Le client coche ce qu'il accepte et signe en ligne." : "Le comptoir met les prix et envoie le rapport.";
  return (
    <Cote titre="Rapport au client" sous={insp.envoyeeLe && !repondu ? `envoyé le ${dateHeure(insp.envoyeeLe)}` : nomClientBon(bon)} couleur={couleur} badge={<span className="abo-etat" style={{ "--c": couleur }}>{etape.libelle.replace(/ (par le|au) client/, "")}</span>}>
      <div className="corps">
        <section><p className="doux">{quoi}</p>{insp.noteClient && <p>« {insp.noteClient} »</p>}</section>
        {travaux.length > 0 && <section>{travaux.map((p) => <Travail key={p.id} p={p} {...{ repondu, enCours, onMajPoint }} prixModifiable={comptoir && !repondu && !verrouille} onAjouter={comptoir && !verrouille && !p.problemeId && (!repondu || p.approbation === "APPROUVE") ? () => onAjouterAuBon([p.id]) : null} />)}</section>}
        {sansTravail > 0 && !repondu && <section><p className="doux">{pluriel(sansTravail, "point")} à voir, sans travail recommandé : dans le détail du rapport seulement.</p></section>}
        {retenus.length > 0 && <section><Details paires={[[repondu ? "Approuvés" : "Recommandés", argent(totaux.sousTotal)], ["Avec les taxes", <b key="t">{argent(totaux.total)}</b>]]} />{sansPrix > 0 && <p className="doux">{sansPrix > 1 ? `${sansPrix} travaux sont` : "Un travail est"} sans prix : {repondu ? "à confirmer avec le client." : "le client lira « prix à confirmer »."}</p>}</section>}
        {insp.reponseClient === "APPROUVEE" && insp.signatureClient && <section><p className="doux">Signature de {insp.signataireNom}</p>{/* eslint-disable-next-line @next/next/no-img-element */}<img className="insp-signature" src={insp.signatureClient} alt="Signature du client" /></section>}
      </div>
      <div className="pied">
        <Refus texte={refus} />
        {comptoir && !verrouille && aAjouter.length > 1 && <button type="button" className="bon-bouton grand plein" disabled={enCours} onClick={() => onAjouterAuBon(null)}><Icone nom="plus" taille={17} />Ajouter les {aAjouter.length} travaux au bon</button>}
        {comptoir && <>
          <BoutonEnvoiCourriel url={`/api/inspections/${insp.id}/envoyer`} courrielDefaut={bon.client.courriel || ""} libelle={insp.envoyeeLe ? "Renvoyer par courriel" : "Envoyer par courriel"} className={`bon-bouton grand${repondu || insp.envoyeeLe ? "" : " plein"}`} />
          <BoutonTexto telephone={bon.client.telephone} message={async () => MESSAGES_TEXTO.inspection({ nom: nomClientBon(bon), vehicule, lien: await onLien(true), nomEntreprise })} libelle="Par texto" type="LIEN" bonId={bon.id} className="bon-bouton grand" />
          {lien ? <a className="bon-bouton grand" href={lien} target="_blank" rel="noopener noreferrer">Voir ce que le client voit</a> : <button type="button" className="bon-bouton grand" onClick={() => onLien(false).catch((e) => setRefus(e.message))}>Préparer le lien</button>}
        </>}
        {onRouvrir && <button type="button" className="bon-lien" disabled={enCours} onClick={onRouvrir}>Rouvrir l&apos;inspection pour la modifier</button>}
      </div>
    </Cote>
  );
}

function Travail({ p, repondu, enCours, prixModifiable, onMajPoint, onAjouter }) {
  return (
    <div className="insp-travail" style={{ "--c": COULEURS_ETAT[p.etat] }}>
      <div>
        <span><b>{p.recommandation}</b><small><em>{ETATS_POINT[p.etat].libelle}</em> : {p.libelle}{p.mesure ? `, ${avecUnite(p.mesure, p.unite)}` : ""}</small></span>
        {prixModifiable ? <label className="prix"><ChampEnregistre valeur={p.prixEstime ?? ""} inputMode="decimal" placeholder="Prix" aria-label={`Prix : ${p.recommandation}`} onEnregistrer={(prixEstime) => onMajPoint(p.id, { prixEstime })} />$</label> : <b>{p.prixEstime != null ? argent(p.prixEstime) : "À confirmer"}</b>}
      </div>
      {(repondu || p.problemeId || onAjouter) && <p>{repondu && <span style={{ color: p.approbation === "APPROUVE" ? "var(--success)" : "var(--text-muted)" }}>{p.approbation === "APPROUVE" ? "Approuvé" : "Pas maintenant"}</span>}{p.problemeId && <span style={{ color: "var(--success)" }}>Sur le bon</span>}{onAjouter && <button type="button" className="bon-bouton" disabled={enCours} onClick={onAjouter}><Icone nom="plus" taille={15} />Ajouter au bon</button>}</p>}
    </div>
  );
}
