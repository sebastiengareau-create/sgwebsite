"use client";

// À droite de la fiche d'un bon (par-dessus la page sur un petit écran) : le
// total, l'étape, le client et son véhicule, le détail du montant, et ce qu'on
// fait ensuite — marquer prêt, aviser, facturer, encaisser.
// Styles : .facture-apercu et .bon-panneau, globals.css.

import { useState } from "react";
import Link from "next/link";
import { ETATS_BON, duree, etapeDe, jourBon } from "@/lib/bonsVisuel";
import { CLIENT } from "@/lib/client";
import { libelleEscompte } from "@/lib/escompte";
import { etatFacture, soldeFacture } from "@/lib/facturesVisuel";
import { argent, nombre } from "@/lib/format";
import { LIBELLE_MATERIEL_ATELIER, TAUX_MATERIEL_ATELIER } from "@/lib/materielAtelier";
import { BoutonsAvisPret, etatAvisPret } from "../components/AvisPret";
import { piecesBo } from "../components/BanderoleBo";
import SectionDepots from "../components/SectionDepots";
import { Icone } from "../components/StyleSection";
import TableauRentabilite from "../components/TableauRentabilite";
import { usePanneauApercu } from "../components/usePanneauApercu";
import { ActionsBon } from "./BandeauBon";
import { EnvoiPhotos } from "./EnvoisBon";
import FicheBon from "./FicheBon";
import SuiteFacture from "./SuiteFacture";
import { appeler, nombreSaisi } from "./outilsBon";

const ETAPES = ["ATTENTE", "COURS", "PRET", "FACTURE"];
const PAIEMENT = { PAYEE: "Payée", A_PAYER: "À payer", RETARD: "En retard", RETOUR: "À remettre au client", ANNULEE: "Annulée" };
const pourcent = (n) => `${nombre(n, n % 1 ? 3 : 0)} %`;

// compte : le détail du montant, { …detailTotalBon, tps, tvq, totalTaxes } ;
// taxes : { tps, tvq, tpsNumero, tvqNumero } ; couts : pour la rentabilité, ou
// null ; actions : useActionsBon ; autres : les choix de « ••• »
export default function PanneauBon({ bon, etat, compte, taxes, couts, chrono, ouvert, onFermer, encaisse, setEncaisse, actions, droits, autres, nomEntreprise, comptesTresorerie, creditClient, clients, tauxDefaut, paiementEnLigne, onRechercher, onRafraichir }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const f = bon.facture;
  const comptoir = !!bon.comptoir, interne = !!bon.vehiculeVente;
  const rang = Math.max(0, ETAPES.indexOf(etapeDe(etat)));
  const total = f ? f.totalAvecTaxes : compte.totalTaxes;
  const { message } = actions;

  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu bon-panneau${ouvert ? " ouvert" : ""}`} aria-label="Client et facturation" {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div>
            <h2>{f ? `Facture ${f.numero}` : "Total estimé"}</h2>
            <span>{f ? `Émise le ${jourBon(f.dateEmission)} ${new Date(f.dateEmission).getFullYear()} · ${PAIEMENT[etatFacture(f)] || ""}` : chrono ? "Un chrono tourne, le total va monter" : "Taxes comprises"}</span>
          </div>
          <b>{argent(total)}</b>
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer">✕</button>
        </header>

        <div className="corps">
          {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} />{message.texte}</p>}
          <div className="bon-actions-tel"><ActionsBon bon={bon} peutModifier={droits.modifier} autres={autres} classe="bon-bouton" /></div>
          {!comptoir && (
            <ol className="etapes" aria-label="Étapes du bon">
              {ETAPES.map((e, i) => {
                const fait = i < rang || etat === "FACTURE";
                return <li key={e} className={fait ? "fait" : i === rang ? "ici" : undefined} aria-current={i === rang ? "step" : undefined}><i>{fait ? "✓" : ""}</i>{ETATS_BON[i === 0 && etat === "PLANIFIE" ? etat : e].libelle}</li>;
              })}
            </ol>
          )}
          {(bon.pretLe || (f && bon.avisPretLe)) && !interne && !comptoir && (
            <p className={`avis${bon.avisPretLe ? " fait" : ""}`}><Icone nom={bon.avisPretLe ? "crochet" : "cloche"} taille={15} /><span>{etatAvisPret(bon)}</span></p>
          )}
          <FicheBon bon={bon} clients={clients} modifiable={droits.modifier && !f} onRechercher={onRechercher} onRafraichir={onRafraichir} />
          {interne && (
            <p className="bon-note">Bon interne sur le véhicule à vendre <Link href={`/secretaire/inventaire/vehicules/${bon.vehiculeVente.id}`}>{bon.vehiculeVente.numero}</Link> : facturé sans taxes, la facture se paie en ajoutant son montant au coûtant du véhicule.</p>
          )}
          {f ? <TotauxFacture f={f} comptoir={comptoir} taxes={taxes} /> : <TotauxEstimes bon={bon} compte={compte} taxes={taxes} chrono={chrono} modifiable={droits.modifier} tauxDefaut={tauxDefaut} comptesTresorerie={comptesTresorerie} onRafraichir={onRafraichir} />}
          {f && <SuiteFacture bon={bon} actions={actions} droits={droits} encaisse={encaisse} setEncaisse={setEncaisse} nomEntreprise={nomEntreprise} comptesTresorerie={comptesTresorerie} creditClient={creditClient} paiementEnLigne={paiementEnLigne} />}
          {couts && (
            <TableauRentabilite
              titre={f ? "Rentabilité de cette facture" : "Rentabilité du bon"} document={f ? "de la facture" : "du bon"} avantTaxes={f ? f.totalFacture : compte.total}
              coutPieces={couts.pieces} coutMainOeuvre={couts.mainOeuvre} style={{ margin: "14px 16px 0" }}
              libelleMainOeuvre={!couts.fixe ? "Coût réel main-d'œuvre (taux employés)" : comptoir ? "Coût main-d'œuvre (heures × coûtant horaire)" : "Coût main-d'œuvre (heures estimées × coûtant horaire)"}
            />
          )}
        </div>
        {droits.modifier && <Pied bon={bon} etat={etat} total={total} actions={actions} droits={droits} nomEntreprise={nomEntreprise} encaisse={encaisse} setEncaisse={setEncaisse} />}
      </aside>
    </>
  );
}

// Le bouton principal d'un bon, selon l'étape : { icone, texte, action, inactif,
// attente (texte pendant l'envoi) } ou null
export function actionPrincipale({ bon, etat, total, actions, onEncaisser }) {
  const { enCours } = actions;
  if (etat === "FACTURE") {
    const solde = bon.facture ? soldeFacture(bon.facture) : 0;
    return bon.facture?.statut === "IMPAYEE" && solde >= 0 && bon.facture.totalAvecTaxes > -0.005
      ? { icone: "banque", texte: solde > 0.005 ? `Encaisser ${argent(solde)}` : "Marquer payée", action: onEncaisser, inactif: !!enCours } : null;
  }
  if (etat === "PRET" || bon.comptoir) return { icone: "document", texte: `Facturer ${argent(total)}`, attente: enCours === "facturer" && "Facture en préparation…", action: actions.facturer, inactif: !!enCours || piecesBo(bon).length > 0 };
  return { icone: "crochet", texte: "Marquer prêt", attente: enCours === "marquer" && "Un instant…", action: () => actions.pret({ action: "marquer" }, "marquer"), inactif: !!enCours || etat === "TRAVAIL" };
}

function Pied({ bon, etat, total, actions, droits, nomEntreprise, encaisse, setEncaisse }) {
  const [aviser, setAviser] = useState(false);
  const { enCours, refus } = actions;
  const f = bon.facture;
  const interne = !!bon.vehiculeVente, comptoir = !!bon.comptoir;
  const enBo = f ? [] : piecesBo(bon);
  const principal = encaisse && f ? null : actionPrincipale({ bon, etat, total, actions, onEncaisser: () => setEncaisse(true) });
  const aFacturer = etat === "PRET" || comptoir;
  const aide = f ? null : etat === "TRAVAIL" ? "Un chrono tourne : arrête-le quand les travaux sont finis."
    : enBo.length ? `Pièce commandée pas encore reçue : la facture s'émet une fois la commande reçue.` : null;
  const avisable = !interne && !comptoir && f?.modePaiement !== "COUTANT_VEHICULE";
  // Pas encore facturé : l'avis marque aussi le bon prêt
  const envois = f ? { envoyerCourriel: actions.aviser, onTextoEnvoye: actions.relire } : {
    envoyerCourriel: (courriel) => actions.pret({ action: "marquer", courriel }, "courriel"),
    onTextoEnvoye: () => actions.pret({ action: "marquer" }, "texto"),
    onTextoOuvert: () => actions.pret({ action: "marquer", avisTexto: true }, "texto"),
  };

  return (
    <div className="pied">
      {refus && <p className="refus" role="alert">{refus}</p>}
      {aide && <p className="aide">{aide}</p>}
      {principal && <button type="button" className="principal" onClick={principal.action} disabled={principal.inactif}><Icone nom={principal.icone} taille={18} />{principal.attente || principal.texte}</button>}
      {aviser && (
        <div className="aviser">
          {!f && etat !== "PRET" && <p>Marque le bon prêt et avise le client :</p>}
          <BoutonsAvisPret bon={bon} nomEntreprise={nomEntreprise} enCours={enCours} {...envois} envoyerCourriel={async (courriel) => { const fait = await envois.envoyerCourriel(courriel); if (fait) setAviser(false); return fait; }} />
        </div>
      )}
      <div className="autres">
        {avisable && <button type="button" aria-expanded={aviser} disabled={etat === "TRAVAIL"} onClick={() => { actions.oublier(); setAviser((a) => !a); }}><Icone nom="cloche" taille={16} />Aviser</button>}
        {!f && !aFacturer && <button type="button" onClick={actions.facturer} disabled={!!enCours || enBo.length > 0}><Icone nom="document" taille={16} />{enCours === "facturer" ? "Un instant…" : "Facturer"}</button>}
        {f?.statut === "PAYEE" && f.modePaiement !== "COUTANT_VEHICULE" && <button type="button" onClick={actions.marquerImpayee} disabled={!!enCours}>Marquer impayée</button>}
        {CLIENT.envoiPhotosCourriel && !comptoir && !interne && f?.modePaiement !== "COUTANT_VEHICULE" && <EnvoiPhotos bon={bon} />}
      </div>
      {etat === "PRET" && <button type="button" className="revenir" disabled={!!enCours} onClick={() => actions.pret({ action: "annuler" }, "annuler")}>Pas fini ? Remettre en cours</button>}
      {f && droits.gerant && <button type="button" className="revenir" disabled={!!enCours} onClick={actions.annulerFacture}>Une erreur ? Annuler la facture pour corriger le bon</button>}
    </div>
  );
}

const Ligne = ({ nom, montant, classe }) => <div className={classe}><span>{nom}</span><span>{typeof montant === "number" ? argent(montant) : montant}</span></div>;
const LigneTaxe = ({ nom, taux, numero, montant }) => <Ligne classe="discrete" nom={<>{nom}{taux != null && ` (${pourcent(taux)})`}{numero && <small> n° {numero}</small>}</>} montant={montant} />;

function TotauxFacture({ f, comptoir, taxes }) {
  const auTaux = Math.abs(f.totalMainOeuvre - f.heuresFacturees * f.tauxHoraireUtilise) < 0.01; // à prix fixe : les heures seulement
  return (
    <div className="totaux">
      {!(comptoir && f.totalMainOeuvre <= 0.005) && <Ligne nom={`Main-d'œuvre, ${duree(f.heuresFacturees)}${auTaux ? ` à ${argent(f.tauxHoraireUtilise)}` : ""}`} montant={f.totalMainOeuvre} />}
      {f.totalAutresRevenus > 0 && <Ligne nom="Autres services" montant={f.totalAutresRevenus} />}
      <Ligne nom="Pièces" montant={f.totalPieces} />
      {f.totalMaterielAtelier > 0 && <Ligne nom={LIBELLE_MATERIEL_ATELIER} montant={f.totalMaterielAtelier} />}
      {f.escompteApplique > 0 && <Ligne nom="Escompte" montant={`−${argent(f.escompteApplique)}`} />}
      <Ligne classe="sous-total" nom="Sous-total" montant={f.totalFacture} />
      <LigneTaxe nom="TPS" numero={taxes.tpsNumero} montant={f.tpsMontant} />
      <LigneTaxe nom="TVQ" numero={taxes.tvqNumero} montant={f.tvqMontant} />
      <Ligne classe="total" nom="Total" montant={f.totalAvecTaxes} />
    </div>
  );
}

// Ce que donnerait la facture aujourd'hui, avec de quoi changer l'escompte et
// le taux horaire, et les dépôts reçus (lib/depots.js)
function TotauxEstimes({ bon, compte: c, taxes, chrono, modifiable, tauxDefaut, comptesTresorerie, onRafraichir }) {
  const [volet, setVolet] = useState(null); // depot | escompte | taux
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const comptoir = !!bon.comptoir;
  const basculer = (nom) => { setErreur(""); setVolet((v) => (v === nom ? null : nom)); };
  const lien = (nom, texte) => <button type="button" className="bon-lien" aria-expanded={volet === nom} onClick={() => basculer(nom)}>{texte}</button>;

  async function enregistrer(chemin, corps) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(`/api/bons/${bon.id}/${chemin}`, "PATCH", corps);
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    setVolet(null);
    onRafraichir();
  }
  // Un ancien escompte en dollars : montré en pourcentage équivalent
  const escompte = bon.escomptePourcent || (bon.escompteMontant > 0 && c.sousTotal > 0 ? Math.round((bon.escompteMontant / c.sousTotal) * 10000) / 100 : 0);
  const heures = c.heures + c.heuresFixes;
  // Facture comptoir : pas de main-d'œuvre, sauf du temps entré quand même
  const avecMainOeuvre = !(comptoir && c.mainOeuvre <= 0.005 && !chrono);
  const mainFixe = c.mainOeuvre - c.heures * c.tauxHoraire > 0.005;

  return (
    <>
      <div className="totaux">
        {avecMainOeuvre && <Ligne nom={`Main-d'œuvre, ${duree(heures)}${mainFixe ? "" : ` à ${argent(c.tauxHoraire)}`}`} montant={c.mainOeuvre} />}
        {c.autres > 0 && <Ligne nom="Autres services" montant={c.autres} />}
        <Ligne nom="Pièces" montant={c.piecesInventaire} />
        {Math.abs(c.piecesFixes) > 0.005 && <Ligne nom="Pièces hors inventaire" montant={c.piecesFixes} />}
        {TAUX_MATERIEL_ATELIER > 0 && c.fournitures > 0.005 && <Ligne nom={LIBELLE_MATERIEL_ATELIER} montant={c.fournitures} />}
        {c.escompte > 0 && <Ligne nom={libelleEscompte(bon)} montant={`−${argent(c.escompte)}`} />}
        <Ligne classe="sous-total" nom="Sous-total" montant={c.total} />
        <LigneTaxe nom="TPS" taux={taxes.tps} numero={taxes.tpsNumero} montant={c.tps} />
        <LigneTaxe nom="TVQ" taux={taxes.tvq} numero={taxes.tvqNumero} montant={c.tvq} />
        <Ligne classe="total" nom="Total" montant={c.totalTaxes} />
      </div>
      {!bon.vehiculeVente && <SectionDepots depots={bon.depots} totalEstime={c.totalTaxes} peutModifier={modifiable} />}
      {modifiable && (
        <div className="liens">
          {!bon.vehiculeVente && lien("depot", "+ Dépôt")}
          {lien("escompte", c.escompte > 0 ? "Escompte" : "+ Escompte")}
          {avecMainOeuvre && lien("taux", "Taux horaire")}
        </div>
      )}
      {volet === "escompte" && (
        <form className="volet bon-formulaire" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget); enregistrer("escompte", { pourcent: v.get("pourcent"), raison: v.get("raison") }); }}>
          <div className="deux">
            <label>Escompte (%)<input name="pourcent" className="champ" type="number" min={0} max={100} step="0.01" inputMode="decimal" defaultValue={escompte || ""} placeholder="0" autoFocus /></label>
            <label>Raison, au besoin<input name="raison" className="champ" defaultValue={bon.escompteRaison || ""} /></label>
          </div>
          <div className="bon-boutons"><button type="submit" className="bon-bouton plein" disabled={enCours}>Enregistrer</button><button type="button" className="bon-bouton" onClick={() => setVolet(null)}>Annuler</button></div>
        </form>
      )}
      {volet === "taux" && (
        <form className="volet bon-formulaire" onSubmit={(e) => { e.preventDefault(); enregistrer("taux-horaire", { taux: nombreSaisi(new FormData(e.currentTarget).get("taux")) }); }}>
          <label>Taux horaire de ce bon ($ l&apos;heure)<input name="taux" className="champ" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={c.tauxHoraire} required autoFocus /></label>
          <div className="bon-boutons">
            <button type="submit" className="bon-bouton plein" disabled={enCours}>Enregistrer</button>
            {bon.tauxHoraireOverride != null && <button type="button" className="bon-bouton" disabled={enCours} onClick={() => enregistrer("taux-horaire", { taux: null })}>Revenir à {argent(tauxDefaut)}</button>}
            <button type="button" className="bon-bouton" onClick={() => setVolet(null)}>Annuler</button>
          </div>
        </form>
      )}
      {erreur && <p role="alert" className="bon-erreur volet">{erreur}</p>}
      {/* Le formulaire d'un nouveau dépôt, sous son lien */}
      {!bon.vehiculeVente && <SectionDepots totalEstime={c.totalTaxes - (bon.depots || []).reduce((s, d) => s + d.montant, 0)} comptesTresorerie={comptesTresorerie} cible={{ bonId: bon.id }} peutModifier={modifiable} encaisse={volet === "depot"} onFini={() => setVolet(null)} />}
    </>
  );
}
