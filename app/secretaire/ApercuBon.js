"use client";

// Aperçu d'un bon à côté du tableau (par-dessus la page au téléphone et à la
// tablette) : le véhicule, l'étape, le temps, les travaux et les pièces, le
// total que donnera la facture (lib/tableauBons.js), et ce qu'on en fait —
// marquer prêt, aviser le client, facturer, imprimer, ouvrir le bon.
// Styles : .facture-apercu et .bon-apercu, globals.css.

import { useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { compresserImage } from "@/lib/images";
import { POSITIONS_ARRIVEE } from "@/lib/photosArrivee";
import { ETATS_BON, colonneDe, duree, heuresFaites, jourBon, quandLisible } from "@/lib/bonsVisuel";
import { GENRES_VEHICULE, imageGenre } from "@/lib/visuelBon";
import { etatFacture, soldeFacture } from "@/lib/facturesVisuel";
import { BoutonsAvisPret, etatAvisPret } from "../components/AvisPret";
import { useChoixPhoto } from "../components/ChoixPhoto";
import { useDetailApercu, usePanneauApercu } from "../components/usePanneauApercu";
import { Icone } from "../components/StyleSection";
import { usePhotoModele } from "./usePhotoModele";

const CLASSES = { PLANIFIE: "planifie", ATTENTE: "attente", COURS: "retour", TRAVAIL: "retour", PRET: "payee", FACTURE: "annulee" };
export function StatutBon({ etat }) {
  const { icone, libelle } = ETATS_BON[etat];
  return <span className={`facture-statut ${CLASSES[etat]}`}><Icone nom={icone} taille={13} />{libelle}</span>;
}

const ETAPES = ["ATTENTE", "COURS", "PRET", "FACTURE"];
const pourcent = (n) => String(n).replace(".", ",");
const liste = (noms) => (noms.length < 2 ? noms.join("") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`);

// bon : la carte choisie ; initial : son aperçu, déjà chargé avec la page ;
// ouvert : montré par-dessus la page, sur un petit écran ; version : augmente
// après une action ; onChange(texte, alerte) : une action a changé le bon
export default function ApercuBon({ bon, initial, ouvert, version, maintenant, nomEntreprise, message, onChange, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail: d, erreur, reessayer } = useDetailApercu(bon.id, `/api/bons/${bon.id}`, initial, version);
  const etat = d?.etat || bon.etat;
  const quand = d && (etat === "PRET" ? `prêt ${quandLisible(d.pretLe, maintenant)}` : etat === "FACTURE" ? d.facture && `facturé le ${jourBon(d.facture.dateEmission)}`
    : d.datePrevue && `prévu ${quandLisible(d.datePrevue, maintenant)}${quandLisible(d.datePrevue, maintenant).startsWith("le") ? "" : " aujourd'hui"}`);

  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu${ouvert ? " ouvert" : ""}`} aria-label={`Bon ${bon.numero}`} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>Bon {bon.numero}</h2><span>{d ? [`Créé ${quandLisible(d.creeLe, maintenant)}`, quand].filter(Boolean).join(" · ") : bon.client}</span></div>
          <StatutBon etat={etat} />
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer le bon">✕</button>
        </header>
        {d ? <Contenu key={d.id} d={d} message={message} maintenant={maintenant} nomEntreprise={nomEntreprise} onChange={onChange} /> : (
          <div className="corps">
            <p className="attente" role="status">
              {erreur ? <>Le bon n&apos;a pas pu être chargé. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement du bon…"}
            </p>
          </div>
        )}
      </aside>
    </>
  );
}

function Contenu({ d, message, maintenant, nomEntreprise, onChange }) {
  const [enCours, setEnCours] = useState(null); // action demandée au serveur
  const [refus, setRefus] = useState(null);
  const [aviser, setAviser] = useState(false);
  const { etat } = d;
  const rang = Math.max(0, ETAPES.indexOf(colonneDe(etat))); // planifié : la première étape, à venir
  const fait = heuresFaites(d.temps, maintenant);
  const { prevu, qui } = d.temps;
  const montreTemps = !d.comptoir && rang < 2 && (fait > 0 || prevu);

  async function envoyer(chemin, corps, quoi) {
    setEnCours(quoi);
    setRefus(null);
    const res = await fetch(`/api/bons/${d.id}/${chemin}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps || {}) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) || {};
    setEnCours(null);
    if (res?.ok) return data;
    setRefus(data.erreur || "Pas de réponse du serveur. Réessaie.");
    return null;
  }
  async function pret(corps, quoi) {
    const data = await envoyer("pret", corps, quoi);
    if (!data) return false;
    setAviser(false);
    onChange(corps.action === "annuler" ? "Le bon est remis en cours." : data.destinataire ? `Bon prêt, client avisé à ${data.destinataire}.` : "Le bon est prêt.");
    return true;
  }
  async function facturer() {
    if (!window.confirm(`Émettre la facture de ${argent(d.totaux.total)} pour ${d.client.nom} ? Le bon ne sera plus modifiable ensuite (tu pourras toujours annuler la facture pour le débloquer).`)) return;
    const data = await envoyer("facturer", null, "facturer");
    if (data) onChange(data.avertissementComptable ? `Facture ${data.numero} émise, mais aucune écriture comptable créée : ${data.avertissementComptable}.` : `Facture ${data.numero} émise.`, !!data.avertissementComptable);
  }

  const aFacturer = etat === "PRET" || (d.comptoir && etat !== "FACTURE");
  const aide = etat === "TRAVAIL" ? "Un chrono tourne : arrête-le quand les travaux sont finis." : aFacturer && d.bo.length ? `À recevoir avant de facturer : ${d.bo.join(", ")}.` : null;
  const solde = d.facture ? soldeFacture(d.facture) : 0;

  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} />{message.texte}</p>}
        <Vehicule d={d} onChange={onChange} />
        {!d.comptoir && (
          <ol className="etapes" aria-label="Étapes du bon">
            {ETAPES.map((e, i) => {
              const fait = i < rang || etat === "FACTURE";
              return <li key={e} className={fait ? "fait" : i === rang ? "ici" : undefined} aria-current={i === rang ? "step" : undefined}><i>{fait ? "✓" : ""}</i>{ETATS_BON[i === 0 && etat === "PLANIFIE" ? etat : e].libelle}</li>;
            })}
          </ol>
        )}
        {montreTemps && (
          <div className="avance" title={prevu ? (d.soumission ? `Temps prévu : soumission ${d.soumission} et temps habituel de l'atelier` : "Temps prévu : temps habituel de l'atelier pour ces travaux") : undefined}>
            <div><b>{duree(fait || prevu)}</b> {!fait ? "prévues pour ces travaux" : prevu ? <>sur {duree(prevu)} prévues<span style={fait > prevu ? { color: "var(--danger)" } : undefined}>{Math.round((fait / prevu) * 100)} %</span></> : "de travail"}</div>
            {fait > 0 && prevu > 0 && <i><u style={{ width: `${Math.min(100, (fait / prevu) * 100)}%`, background: fait > prevu ? "var(--danger)" : undefined }} /></i>}
            {qui.length > 0 && <small><em />{liste(qui)} y {qui.length > 1 ? "travaillent" : "travaille"} en ce moment</small>}
          </div>
        )}
        {etat === "PRET" && !d.interne && !d.comptoir && (
          <p className={`avis${d.avis.avisPretLe ? " fait" : ""}`}><Icone nom={d.avis.avisPretLe ? "crochet" : "cloche"} taille={15} /><span>{etatAvisPret(d.avis)}</span></p>
        )}
        <Travaux d={d} maintenant={maintenant} />
        <Totaux d={d} />
        {d.derniere && <p className="derniere"><Icone nom="horloge" taille={14} /><span>Dernière visite : <Link href={`/bons/${d.derniere.id}`}>{jourBon(d.derniere.date)} {new Date(d.derniere.date).getFullYear()}</Link>{d.derniere.travail && ` — ${d.derniere.travail}`}</span></p>}
      </div>

      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {aide && <p className="aide">{aide}</p>}
        {aFacturer ? (
          <button type="button" className="principal" onClick={facturer} disabled={!!enCours || d.bo.length > 0}><Icone nom="document" taille={18} />{enCours === "facturer" ? "Facture en préparation…" : `Facturer ${argent(d.totaux.total)}`}</button>
        ) : etat === "FACTURE" ? (
          d.facture && etatFacture(d.facture) !== "PAYEE" && solde > 0.005 && <Link href={`/bons/${d.id}`} className="principal"><Icone nom="banque" taille={18} />Encaisser {argent(solde)}</Link>
        ) : (
          <button type="button" className="principal" onClick={() => pret({ action: "marquer" }, "marquer")} disabled={!!enCours || etat === "TRAVAIL"}><Icone nom="crochet" taille={18} />{enCours === "marquer" ? "Un instant…" : "Marquer prêt"}</button>
        )}
        {aviser && (
          <div className="aviser">
            {etat !== "PRET" && <p>Marque le bon prêt et avise le client :</p>}
            <BoutonsAvisPret
              bon={d.avis} nomEntreprise={nomEntreprise} enCours={enCours}
              envoyerCourriel={(courriel) => pret({ action: "marquer", courriel }, "courriel")}
              onTextoEnvoye={() => pret({ action: "marquer" }, "texto")}
              onTextoOuvert={() => pret({ action: "marquer", avisTexto: true }, "texto")}
            />
          </div>
        )}
        <div className="autres">
          {!d.comptoir && !d.interne && etat !== "FACTURE" && <button type="button" aria-expanded={aviser} disabled={etat === "TRAVAIL"} onClick={() => setAviser((a) => !a)}><Icone nom="courriel" taille={16} />Aviser</button>}
          <Link href={`/bons/${d.id}/imprimer`} target="_blank"><Icone nom="imprimante" taille={16} />Imprimer</Link>
          <Link href={`/bons/${d.id}`}><Icone nom="outils" taille={16} />Ouvrir le bon</Link>
        </div>
        {etat === "PRET" && <button type="button" className="revenir" disabled={!!enCours} onClick={() => pret({ action: "annuler" }, "annuler")}>Pas fini ? Remettre en cours</button>}
      </div>
    </>
  );
}

// Le client et son véhicule. La photo : celle prise à l'arrivée (ou à une
// visite précédente), sinon celle du même modèle, sinon le dessin de son genre
function Vehicule({ d, onChange }) {
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const { photo, vehicule: v } = d;
  const modele = usePhotoModele(photo ? null : v);
  const modifiable = d.etat !== "FACTURE" && !d.comptoir;
  const choisir = useChoixPhoto(async ([fichier]) => {
    setErreur("");
    setEnvoi(true);
    try {
      const position = POSITIONS_ARRIVEE.find((p) => p.cle.startsWith("COIN") && !d.photosPrises.includes(p.cle)).cle;
      const res = await fetch(`/api/bons/${d.id}/photos-arrivee`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ position, dataUrl: await compresserImage(fichier, 800, 0.6) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.erreur || "Le serveur a refusé la photo.");
      onChange("Photo du véhicule ajoutée.");
    } catch (e) {
      setErreur(e.message);
    } finally {
      setEnvoi(false);
    }
  });
  const bouton = (texte) => <button type="button" className={texte ? "ajout" : "prendre"} onClick={choisir.ouvrir} disabled={envoi} aria-label="Ajouter une photo du véhicule" title="Ajouter une photo du véhicule"><Icone nom="camera" taille={texte ? 13 : 15} couleur="#fff" />{texte && (envoi ? "Envoi…" : texte)}</button>;
  const tel = d.client.telephone;

  /* eslint-disable @next/next/no-img-element */
  return (
    <>
      <div className={`vehicule${photo || v ? "" : " sans-photo"}`}>
        {(photo || v) && (
          <span className="cliche">
            {photo ? (
              <a href={photo.src} target="_blank" rel="noopener noreferrer" title="Voir la photo en grand"><img src={photo.src} alt="Véhicule du client" /><small>{photo.ici ? "Photo d'arrivée" : `Photo du ${jourBon(photo.prise)}`}</small></a>
            ) : modele.photo ? (
              <><img src={modele.photo.src} alt="" referrerPolicy="no-referrer" onError={modele.oublier} /><small>Photo du modèle</small></>
            ) : (
              <img className="genre" src={imageGenre(v.genre)} alt="" title={`Dessin générique : ${GENRES_VEHICULE[v.genre]}`} />
            )}
            {modifiable && !photo?.ici && bouton(photo || modele.photo ? null : "Ajouter une photo")}
          </span>
        )}
        <div>
          <b>{d.client.nom}</b>
          {tel && <a href={`tel:${tel.replace(/[^\d+]/g, "")}`}>{tel}</a>}
          <b>{v ? v.libelle || "Véhicule à préciser" : d.comptoir ? "Facture comptoir" : "Sans véhicule"}</b>
          {v?.detail && <span>{v.detail}</span>}
          {d.interne && <span>Bon interne, véhicule à vendre</span>}
        </div>
      </div>
      {!photo && modele.photo && <p className="credit">Un véhicule du même modèle, pas celui du client. Photo : <a href={modele.photo.page} target="_blank" rel="noopener noreferrer">{modele.photo.auteur}</a>, {modele.photo.licence}, Wikimedia Commons</p>}
      {erreur && <p className="refus" role="alert" style={{ margin: "0 16px 10px" }}>{erreur}</p>}
      {choisir.element}
    </>
  );
  /* eslint-enable @next/next/no-img-element */
}

// Les travaux et leurs pièces, comme sur la facture. Un travail est coché
// quand le bon est prêt ; avant, son point dit s'il est commencé ou en marche
function Travaux({ d, maintenant }) {
  const fini = d.etat === "PRET" || d.etat === "FACTURE";
  return (
    <div className="lignes">
      <div className="tete"><span>{d.comptoir ? "Articles" : "Travaux"}</span><span>{d.comptoir ? "Qté" : "Temps"}</span><span>Montant</span></div>
      {!d.lignes.length && <div className="note"><span>Aucun travail inscrit encore.</span></div>}
      {d.lignes.map((l, i) => {
        if (l.note) return <div key={i} className="note"><span>{l.libelle}</span></div>;
        if (!l.titre) return <div key={i}><span>{l.libelle}{l.bo && <em className="bo">à recevoir</em>}</span><span>{d.comptoir || !l.qte ? l.qte : `× ${l.qte}`}</span><span>{argent(l.montant)}</span></div>;
        const heures = l.actifs ? heuresFaites(l, maintenant) : 0;
        const enMarche = l.actifs?.length > 0;
        const [classe, dit] = enMarche ? ["vif", "Au travail"] : fini ? ["ok", "Terminé"] : heures > 0 ? ["commence", "Commencé"] : ["", "À faire"];
        return (
          <div key={i} className="titre">
            <span className={l.actifs && !d.comptoir ? "tache" : undefined}>{l.actifs && !d.comptoir && <i className={classe} title={dit}>{classe === "ok" ? "✓" : ""}</i>}{l.titre}</span>
            <span>{heures > 0 ? duree(heures) : l.qte || (l.actifs && !fini && !d.comptoir ? <small>à faire</small> : "")}</span>
            <span>{l.montant == null ? "" : argent(l.montant)}</span>
          </div>
        );
      })}
    </div>
  );
}

function Totaux({ d }) {
  const { totaux: t, facture, depots } = d;
  const Ligne = ({ nom, montant, classe }) => <div className={classe}><span>{nom}</span><span>{argent(montant)}</span></div>;
  const definitif = d.etat === "PRET" || d.etat === "FACTURE" || d.comptoir;
  const total = !definitif && t.estime !== null ? t.estime : t.total;
  const reste = total - depots.reduce((s, x) => s + x.montant, 0);
  return (
    <div className="totaux">
      {definitif ? (
        <>
          <Ligne nom="Sous-total" montant={t.sousTotal} />
          {t.escompte && <Ligne nom={t.escompte.libelle} montant={-t.escompte.montant} />}
          {t.taxes && <><Ligne nom={`TPS (${pourcent(t.tauxTps)} %)`} montant={t.tps} /><Ligne nom={`TVQ (${pourcent(t.tauxTvq)} %)`} montant={t.tvq} /></>}
          {(depots.length > 0 || facture) && <Ligne nom="Total" montant={t.total} classe="total" />}
        </>
      ) : (
        <>
          {t.estime !== null && t.total > 0.005 && <Ligne nom={`À ce jour${t.taxes ? ", avec taxes" : ""}`} montant={t.total} />}
          {depots.length > 0 && <Ligne nom={`${t.estime !== null ? "Total prévu" : "Total à ce jour"}${t.taxes ? ", avec taxes" : ""}`} montant={total} classe="total" />}
        </>
      )}
      {depots.map((x) => <Ligne key={x.id} nom={`Dépôt reçu · ${jourBon(x.datePaiement)}`} montant={-x.montant} />)}
      {facture ? (
        facture.statut === "PAYEE" ? <div className="solde payee"><span>Payée au complet</span><Icone nom="crochet" taille={19} /></div> : (
          <>{facture.montantPaye > 0.005 && <Ligne nom="Déjà payé" montant={-facture.montantPaye} />}{facture.statut === "IMPAYEE" && <Ligne nom={soldeFacture(facture) < 0 ? "À remettre au client" : "Solde à payer"} montant={Math.abs(soldeFacture(facture))} classe="solde" />}</>
        )
      ) : (
        <Ligne nom={reste < -0.005 ? "À remettre au client" : definitif ? (depots.length ? "Reste à payer" : "Total à facturer") : depots.length ? "Reste à payer" : t.estime !== null ? `Total prévu${t.taxes ? ", avec taxes" : ""}` : `À ce jour${t.taxes ? ", avec taxes" : ""}`} montant={Math.abs(reste)} classe="solde" />
      )}
    </div>
  );
}
