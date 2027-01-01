"use client";

// À côté de la liste des Jobs en déplacement : l'envoi choisi (où l'employé en
// est, l'adresse, les travaux), ou le bon à envoyer et à qui.
// Styles : .dep-* et .ntf-*, globals.css.

import { useState } from "react";
import Link from "next/link";
import { COULEURS_ENVOI, adresseClient, estActif, estAvise, etapesEnvoi, itineraire, nomEtape, nomVehicule } from "@/lib/deplacementsVisuel";
import { quandLong } from "@/lib/notificationsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { resumeAvis } from "@/lib/statutsEnvoi";
import Panneau, { envoyer } from "../../components/PanneauApercu";
import { Icone } from "../../components/StyleSection";

const Composer = (tel) => `tel:${tel.replace(/[^\d+]/g, "")}`;

export function ApercuEnvoi({ e, ouvert, occupe, message, ouvreBons, maintenant, onAviser, onAnnuler, onTrajet, onFermer }) {
  const [sur, setSur] = useState(false);
  const { client, vehicule, problemes, datePrevue } = e.bon, adresse = adresseClient(client), actif = estActif(e), prenom = e.employe.nom.split(/\s+/)[0];
  const canaux = { PUSH: "une notification", COURRIEL: "un courriel", SMS: "un texto" };
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={e.employe.nom} sous={`Bon ${e.bon.numero}, ${client.nom}`} couleur={COULEURS_ENVOI[e.statut]} classe="dep-apercu"
      badge={<span className={`facture-statut ${{ ENVOYE: "attente", VU: "retour", TERMINE: "payee", ANNULE: "annulee" }[e.statut] || "planifie"}`}>{nomEtape(e)}</span>}>
      {e.statut !== "ANNULE" && <ol className="etapes dep-etapes">{etapesEnvoi(e, maintenant).map((s) => <li key={s.cle} className={s.fait ? "fait" : s.ici ? "ici" : undefined} aria-current={s.ici ? "step" : undefined}><i>{s.fait ? "✓" : ""}</i>{s.nom}<small>{s.quand}</small></li>)}</ol>}
      <div className="corps">
        <section>
          <h3>{client.nom}</h3>
          <p>{adresse || "Aucune adresse à sa fiche."}</p>
          <p>{nomVehicule(vehicule)}{vehicule?.plaque && `, ${vehicule.plaque}`}</p>
          {datePrevue && <p>Prévu {quandLong(datePrevue, maintenant)}</p>}
          <div className="ntf-liens">
            {itineraire(client) && <a href={itineraire(client)} target="_blank" rel="noreferrer">Itinéraire</a>}
            {client.telephone && <a href={Composer(client.telephone)}>Appeler le client</a>}
          </div>
        </section>
        {problemes.length > 0 && <section><h3>À faire</h3><ul className="dep-travaux">{problemes.map((p, i) => <li key={i}>{p.description}</li>)}</ul></section>}
        {e.message && <section><h3>Note envoyée</h3><p>{e.message}</p></section>}
        <section>
          <h3>{estAvise(e) ? "Avisé" : "Pas avisé"}</h3>
          <p>{estAvise(e) ? `${prenom} a reçu ${e.avisPar.map((c) => canaux[c]).join(" et ") || canaux.SMS}, envoyé ${quandLong(e.envoyeLe, maintenant)}${e.envoyePar ? ` par ${e.envoyePar}` : ""}.` : `Envoyé ${quandLong(e.envoyeLe, maintenant)}, mais ${prenom} n'a pas activé les notifications et aucun courriel n'est parti. Appelle-le ou demande-lui d'ouvrir Mes tâches.`}</p>
        </section>
      </div>
      <div className="pied">
        {message?.alerte && <p className="refus" role="alert">{message.texte}</p>}
        {sur ? (
          <div className="ntf-sur"><p>Annuler cet envoi ? Le bon disparaît des tâches de {prenom}.</p><div className="autres"><button type="button" onClick={() => setSur(false)}>Non</button><button type="button" className="rouge" onClick={onAnnuler} disabled={occupe}>Oui, annuler</button></div></div>
        ) : (
          <>
            {actif && e.employe.telephone ? <a className="principal" href={Composer(e.employe.telephone)}><Icone nom="telephone" taille={18} />Appeler {prenom}</a>
              : ouvreBons && <Link className="principal" href={`/bons/${e.bon.id}`}><Icone nom="presse" taille={17} />Ouvrir le bon</Link>}
            <div className="autres">
              {actif && <button type="button" onClick={onAviser} disabled={occupe}><Icone nom="cloche" taille={16} />{occupe ? "Un instant…" : "Aviser"}</button>}
              <button type="button" onClick={onTrajet}><Icone nom="epingle" taille={16} />Trajet</button>
            </div>
            <div className="liens">
              {actif && e.employe.telephone && ouvreBons && <Link href={`/bons/${e.bon.id}`}>Ouvrir le bon</Link>}
              {actif && <button type="button" onClick={() => setSur(true)}>Annuler l&apos;envoi</button>}
            </div>
          </>
        )}
      </div>
    </Panneau>
  );
}

// envois : ceux en cours (un employé qui a déjà le bon est seulement ravisé)
export function EnvoyerBon({ bons, employes, envois, initial, ouvert, onFermer, onEnvoye }) {
  const [bonId, setBonId] = useState(initial);
  const [recherche, setRecherche] = useState("");
  const [choisis, setChoisis] = useState([]);
  const [message, setMessage] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState("");
  const [resultats, setResultats] = useState(null);
  const bon = bons.find((b) => b.id === bonId);
  const mots = motsRecherche(recherche);
  const trouves = bons.filter((b) => correspondRecherche(mots, b.numero, b.client.nom, nomVehicule(b.vehicule)));
  const dejaA = new Set(envois.filter((e) => e.bon.id === bonId).map((e) => e.employe.id));
  const basculer = (id) => setChoisis((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  async function soumettre(ev) {
    ev.preventDefault();
    setOccupe(true);
    setErreur("");
    try {
      const r = await envoyer("/api/envois", "POST", { bonId, employeIds: choisis, message });
      setResultats(r.resultats);
      setChoisis([]);
      setMessage("");
      onEnvoye();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setOccupe(false);
    }
  }

  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre="Envoyer un bon" sous="L'employé le reçoit sur son téléphone">
      <form className="ntf-form" onSubmit={soumettre}>
        <div className="corps">
          {resultats ? (
            <ul className="dep-resultats">{resultats.map((r, i) => <li key={i} className={resumeAvis(r).ok ? undefined : "non"}><Icone nom={resumeAvis(r).ok ? "crochet" : "alerte"} taille={17} /><span><b>{r.employe}</b>{resumeAvis(r).ok ? `${r.dejaEnvoye ? "Avait déjà ce bon, avisé de nouveau" : "Avisé"} par ${r.avisPar.includes("PUSH") ? "notification" : "courriel"}.` : "Le bon est dans ses tâches, mais il n'a pas pu être avisé : ni notification, ni courriel."}</span></li>)}</ul>
          ) : (
            <>
              {bon ? (
                <div className="dep-bon">
                  <div><b>Bon {bon.numero}, {bon.client.nom}</b><button type="button" onClick={() => setBonId("")}>Changer</button></div>
                  <small>{[nomVehicule(bon.vehicule), adresseClient(bon.client) || "aucune adresse à sa fiche"].filter(Boolean).join(" · ")}</small>
                  {bon.problemes.length > 0 && <ul className="dep-travaux">{bon.problemes.map((p, i) => <li key={i}>{p.description}</li>)}</ul>}
                </div>
              ) : (
                <>
                  <label>Quel bon
                    <input className="champ" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Numéro, client ou véhicule" autoComplete="off" />
                  </label>
                  <div className="dep-choix">
                    {trouves.slice(0, 30).map((b) => <button key={b.id} type="button" onClick={() => setBonId(b.id)}><b>{b.client.nom}</b><small>Bon {b.numero}{b.vehicule && `, ${nomVehicule(b.vehicule)}`}</small></button>)}
                    {!trouves.length && <p>{bons.length ? "Aucun bon ouvert ne correspond." : "Aucun bon ouvert à envoyer."}</p>}
                  </div>
                </>
              )}
              <fieldset className="dep-employes">
                <legend>À qui</legend>
                {employes.map((e) => (
                  <label key={e.id}>
                    <input type="checkbox" checked={choisis.includes(e.id)} onChange={() => basculer(e.id)} />
                    <span><b>{e.nom}</b><small className={e.joignable ? undefined : "non"}>{dejaA.has(e.id) ? "A déjà ce bon" : e.joignable ? "Par notification" : "Par courriel, pas de notification"}</small></span>
                  </label>
                ))}
              </fieldset>
              <label>Note <i>(facultative)</i>
                <textarea className="champ" rows={2} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. : client disponible après 13 h" />
              </label>
            </>
          )}
        </div>
        <div className="pied">
          {erreur && <p className="refus" role="alert">{erreur}</p>}
          {resultats ? <><button type="button" className="principal" onClick={onFermer}>C&apos;est bon</button><button type="button" className="ntf-second" onClick={() => { setResultats(null); setBonId(""); setRecherche(""); }}>Envoyer un autre bon</button></>
            : <button type="submit" className="principal" disabled={occupe || !bon || !choisis.length}><Icone nom="camion" taille={18} />{occupe ? "Envoi…" : !bon ? "Choisis un bon" : !choisis.length ? "Choisis à qui l'envoyer" : choisis.length > 1 ? `Envoyer à ${choisis.length} personnes` : `Envoyer à ${employes.find((e) => e.id === choisis[0]).nom}`}</button>}
        </div>
      </form>
    </Panneau>
  );
}
