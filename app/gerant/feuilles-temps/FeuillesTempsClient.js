"use client";

// Feuilles de temps (module Pointage de quart, lib/quarts.js) : en tête,
// l'horodateur mural et le râtelier des cartes de pointage
// (HorodateurMural.js) ; la barre de la période (navigation, approbation,
// export), le ruban de ses jours, les chiffres, puis une carte par employé
// — ses jours en chronologie (travail, dîner, pause) une fois ouverte.

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TEINTES, CarteChiffre, Pastille, BoutonAction, stylePanneau, Avatar, TitrePanneau, FOND_MARQUE } from "../../components/StyleSection";
import HeroRue from "../../components/HeroRue";
import HorodateurMural from "./HorodateurMural";
import { couleurRole } from "@/lib/equipeVisuel";
import {
  etatPeriode, totauxFeuilles, rubanJours, cartesPointage, heuresNormales, phraseFeuilles, segmentsJour, fenetreChronologie, COULEURS_QUART, LIBELLES_QUART,
} from "@/lib/quartsVisuel";

const FUSEAU = "America/Toronto";
const LIBELLES_TYPE = { TRAVAIL: "Travail", DINER: "Dîner", PAUSE: "Pause" };
const DUREES_DINER = [[0, "Seulement le dîner pointé"], [15, "15 minutes"], [20, "20 minutes"], [30, "30 minutes"], [45, "45 minutes"], [60, "1 heure"]];
const ARRONDIS = [[0, "À la minute (aucun arrondi)"], [5, "Aux 5 minutes"], [6, "Aux 6 minutes (dixième d'heure)"], [10, "Aux 10 minutes"], [15, "Au quart d'heure"]];
const ACTIONS_JOURNAL = { AJOUT: "Ajout", MODIFICATION: "Correction", SUPPRESSION: "Suppression", VERROUILLAGE: "Verrouillage", REOUVERTURE: "Réouverture", PRIME: "Prime", PAYE: "Temps payé ajusté", ACCEPTATION: "Sortie confirmée" };

const nombre = (n) => (Number(n) || 0).toLocaleString("fr-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const heures = (n) => `${nombre(n)} h`;
// « 30 min », « 1 h 15 »
const minutesLisibles = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${String(n % 60).padStart(2, "0")}` : ""}`);
const pourcent = (ratio) => (ratio == null ? "—" : `${Math.round(ratio * 100)} %`);
const heure = (iso) => (iso ? new Date(iso).toLocaleTimeString("fr-CA", { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).replace(" h ", ":") : "en cours");
// Champ <input type="datetime-local">, en heure du Québec
const pourChamp = (iso) => new Date(iso).toLocaleString("sv-SE", { timeZone: FUSEAU }).slice(0, 16).replace(" ", "T");
const dateDe = (dateStr) => new Date(`${dateStr}T12:00:00Z`);
const jourLong = (dateStr) => dateDe(dateStr).toLocaleDateString("fr-CA", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const jourCourt = (dateStr) => dateDe(dateStr).toLocaleDateString("fr-CA", { timeZone: "UTC", day: "numeric", month: "short" });
const decaler = (dateStr, jours) => new Date(dateDe(dateStr).getTime() + jours * 86400000).toISOString().slice(0, 10);
const horodatage = (iso) => new Date(iso).toLocaleString("fr-CA", { timeZone: FUSEAU, dateStyle: "medium", timeStyle: "short" });
// Efficacité : vert à partir de 80 %, ambre à partir de 60 %, rouge en dessous
const teinteEfficacite = (ratio) => (ratio == null ? TEINTES.neutre : ratio >= 0.8 ? TEINTES.vert : ratio >= 0.6 ? TEINTES.ambre : TEINTES.rouge);

const styleCellule = { padding: "9px 8px", fontSize: 13.5, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
const styleEntete = { ...styleCellule, fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.3 };
const styleBouton = { padding: "6px 10px", borderRadius: 9, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", background: "var(--bg)", color: "var(--text)", border: "1px solid var(--border)" };

async function envoyer(url, methode, corps) {
  const res = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  const data = await res.json().catch(() => ({}));
  return res.ok ? null : data.erreur || `Erreur (code ${res.status}).`;
}

const CLES_JOUR = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const FOND_BOUTON = FOND_MARQUE;

const ROLES = { MECANICIEN: "Mécanicien", SECRETAIRE: "Secrétaire", GERANT: "Gérant", NIVEAU4: "Niveau 4", DEVELOPPEUR: "Développeur" };

// visuel : ciel du moment et prénom ; heure : « 14:05 » au chargement
// (renommée heureChargement : « heure » est aussi la fonction qui formate
// les heures — la masquer empêchait Corriger et Supprimer de s'ouvrir)
export default function FeuillesTempsClient({ periode, verrou, reglages, feuilles, journal, employes, horaires, aujourdhui, visuel, heure: heureChargement, nomEntreprise, employeInitial = null }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(null); // employé déployé
  const [formulaire, setFormulaire] = useState(null); // quart en correction ou en ajout
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [debut, setDebut] = useState(periode.debut);
  const [fin, setFin] = useState(periode.fin);
  // Envoi du rapport de temps par courriel (dernier courriel retenu sur l'appareil)
  const [envoi, setEnvoi] = useState(null); // { destinataires, vue, message, etat, texte }

  const nbJours = Math.round((dateDe(periode.fin) - dateDe(periode.debut)) / 86400000) + 1;
  const allerA = (d, f) => router.push(`/gerant/feuilles-temps?debut=${d}&fin=${f}`);
  const total = totauxFeuilles(feuilles);
  const efficacite = total.efficacite;
  const terminee = periode.fin < aujourdhui;
  const etat = etatPeriode({ verrou, terminee, bloquantes: total.bloquantes });
  const normales = heuresNormales(periode.debut, periode.fin);
  const ruban = rubanJours(feuilles, periode, aujourdhui);

  // ?employe=<id>, depuis l'accueil des Employés : sa feuille s'ouvre
  useEffect(() => { if (employeInitial) ouvrirEmploye(employeInitial); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Une carte du râtelier : la feuille de l'employé, ouverte et en vue
  function ouvrirEmploye(id) {
    setOuvert(id);
    setTimeout(() => document.getElementById(`feuille-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  async function agir(url, methode, corps) {
    setErreur(""); setOccupe(true);
    const probleme = await envoyer(url, methode, corps);
    setOccupe(false);
    if (probleme) { setErreur(probleme); return false; }
    router.refresh();
    return true;
  }
  const actionPeriode = (corps) => agir("/api/feuilles-temps/periode", "POST", { debut: periode.debut, fin: periode.fin, ...corps });

  function ouvrirEnvoi() {
    if (envoi) { setEnvoi(null); return; }
    let destinataires = "";
    try { destinataires = localStorage.getItem("feuilles-temps-courriel") || ""; } catch {}
    setEnvoi({ destinataires, vue: "sommaire", message: "", etat: "", texte: "" });
  }
  async function envoyerRapport(e) {
    e.preventDefault();
    setEnvoi((v) => ({ ...v, etat: "envoi", texte: "" }));
    try {
      const reponse = await fetch("/api/feuilles-temps/pdf", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ debut: periode.debut, fin: periode.fin, vue: envoi.vue, destinataires: envoi.destinataires, message: envoi.message }),
      });
      const donnees = await reponse.json().catch(() => ({}));
      if (!reponse.ok) throw new Error(donnees.erreur || "Courriel non envoyé.");
      try { localStorage.setItem("feuilles-temps-courriel", envoi.destinataires.trim()); } catch {}
      setEnvoi((v) => ({ ...v, etat: "ok", texte: `✅ Rapport envoyé à ${donnees.destinataires.join(", ")}.` }));
    } catch (err) {
      setEnvoi((v) => ({ ...v, etat: "erreur", texte: err.message }));
    }
  }
  async function verrouiller() {
    const avertissement = total.anomalies > 0 ? `Il reste ${total.anomalies} anomalie${total.anomalies > 1 ? "s" : ""} signalée${total.anomalies > 1 ? "s" : ""}. ` : "";
    if (!window.confirm(`${avertissement}Approuver et verrouiller la période du ${jourCourt(periode.debut)} au ${jourCourt(periode.fin)} ? Les pointages ne pourront plus être corrigés.`)) return;
    await actionPeriode({ action: "verrouiller" });
  }
  async function rouvrir() {
    const raison = window.prompt("Raison de la réouverture (consignée au journal) :");
    if (raison) await actionPeriode({ action: "rouvrir", raison });
  }
  // Suppression : dans la fenêtre de l'appli (window.prompt est bloqué ou
  // ignoré par certains navigateurs — tablette, appli installée)
  function supprimer(quart) {
    setErreur("");
    setFormulaire({
      id: quart.id, employeId: quart.employeId, type: quart.type, raison: "", suppression: true,
      resume: `${LIBELLES_TYPE[quart.type]} ${jourLong(pourChamp(quart.debut).slice(0, 10))}, ${heure(quart.debut)} – ${heure(quart.fin)}`,
      debut: pourChamp(quart.debut), fin: quart.fin ? pourChamp(quart.fin) : pourChamp(quart.debut),
    });
  }
  // Temps payé d'un quart, sans toucher au pointage ; `finProposee` : la fin
  // de la dernière tâche, sinon le temps payé actuel
  function ajusterPaye(quart, jour, finProposee = null) {
    setErreur("");
    setFormulaire({
      id: quart.id, employeId: quart.employeId, type: quart.type, paye: true, dejaAjuste: quart.payeAjuste,
      avant: { debut: pourChamp(quart.debutPaye), fin: pourChamp(quart.finPaye) },
      derniereTache: quart.derniereTache ? pourChamp(quart.derniereTache) : null,
      resume: `${jourLong(jour)}, pointé ${heure(quart.debut)} – ${heure(quart.fin)}`,
      debut: pourChamp(quart.debutPaye), fin: pourChamp(finProposee || quart.finPaye),
      raison: finProposee ? "Payé jusqu'à la fin de la dernière tâche" : "",
    });
  }
  async function revenirAuCalcul() {
    if (!formulaire.raison.trim()) { setErreur("Inscris la raison."); return; }
    if (await agir(`/api/quarts/${formulaire.id}`, "PATCH", { paye: null, raison: formulaire.raison })) setFormulaire(null);
  }
  async function enregistrerQuart(e) {
    e.preventDefault();
    const { id, employeId, type, debut: d, fin: f, raison, suppression, paye } = formulaire;
    if (!employeId) { setErreur("Choisis l'employé."); return; }
    const reussi = paye
      ? await agir(`/api/quarts/${id}`, "PATCH", { paye: { debut: d, fin: f }, raison })
      : suppression
      ? await agir(`/api/quarts/${id}`, "DELETE", { raison })
      : id
        ? await agir(`/api/quarts/${id}`, "PATCH", { debut: d, fin: f, raison })
        : await agir("/api/quarts", "POST", { employeId, type, debut: d, fin: f, raison });
    if (reussi) setFormulaire(null);
  }
  const fermerFormulaire = () => { setFormulaire(null); setErreur(""); };
  // Heures proposées dans le formulaire : l'horaire du commerce ce jour-là
  // (Paramètres → heures d'ouverture). Jour fermé : celui du premier jour
  // ouvert de la semaine.
  const horaireDu = (jour) => horaires?.[CLES_JOUR[dateDe(jour).getUTCDay()]]
    || ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((cle) => horaires?.[cle]).find(Boolean)
    || { ouverture: "08:00", fermeture: "17:00" };
  const corriger = (quart, jour) => {
    const debut = pourChamp(quart.debut);
    // Départ non pointé : la fermeture du commerce, si elle suit le début
    const fermeture = `${jour}T${horaireDu(jour).fermeture}`;
    setErreur("");
    setFormulaire({
      id: quart.id, employeId: quart.employeId, type: quart.type, raison: "", perdAjustement: quart.payeAjuste,
      resume: `${LIBELLES_TYPE[quart.type]} ${jourLong(jour)}, ${heure(quart.debut)} – ${heure(quart.fin)}`,
      debut, fin: quart.fin ? pourChamp(quart.fin) : fermeture > debut ? fermeture : debut,
    });
  };
  // Ajout à la main : depuis le jour d'un employé, ou depuis le bouton
  // général (employé et date à choisir). Aujourd'hui, la fin proposée ne
  // dépasse pas l'heure actuelle (une fin future est refusée).
  const ajouter = (employeId, jour, choisirEmploye = false) => {
    const { ouverture, fermeture } = horaireDu(jour);
    let fin = `${jour}T${fermeture}`;
    const maintenant = pourChamp(new Date().toISOString());
    if (fin > maintenant) fin = maintenant > `${jour}T${ouverture}` ? maintenant : `${jour}T${ouverture}`;
    setErreur("");
    setFormulaire({ id: null, employeId, type: "TRAVAIL", debut: `${jour}T${ouverture}`, fin, raison: "", choisirEmploye });
  };
  const ajouterGeneral = () => ajouter("", aujourdhui >= periode.debut && aujourdhui <= periode.fin ? aujourdhui : periode.fin, true);
  // Changer la date d'un ajout garde les heures choisies
  const changerDate = (jour) => {
    if (!jour) return;
    setFormulaire({ ...formulaire, debut: `${jour}T${formulaire.debut.slice(11)}`, fin: `${jour}T${formulaire.fin.slice(11)}` });
  };

  const lienExport = (format) => `/api/feuilles-temps/export?debut=${periode.debut}&fin=${periode.fin}&format=${format}`;

  const puces = [
    `🕒 ${nombre(total.payees)} h payées`,
    total.sup > 0 && `⏫ ${nombre(total.sup)} h supp.`,
    efficacite != null && `🔧 ${pourcent(efficacite)} sur des bons`,
    total.enCours > 0 && `🟢 ${total.enCours} au travail`,
    total.anomalies > 0 && `⚠️ ${total.anomalies} anomalie${total.anomalies > 1 ? "s" : ""}`,
    `${etat.icone} ${etat.court}`,
  ].filter(Boolean);

  return (
    <div className="conteneur-page" style={{ maxWidth: 1400 }}>
      {visuel && (
        <HeroRue
          visuel={visuel} badge="🕒 FEUILLES DE TEMPS" phrase={phraseFeuilles({ debut: periode.debut, fin: periode.fin, totaux: total, nbEmployes: feuilles.length, etat })} puces={puces}
          scene={<HorodateurMural cartes={cartesPointage(feuilles, normales)} etat={etat} heure={heureChargement} visuel={visuel} nomEntreprise={nomEntreprise} onEmploye={ouvrirEmploye} />}
        />
      )}

      {/* Période : navigation, état, approbation et export */}
      <div style={{ ...stylePanneau, marginTop: 10, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, borderTop: `4px solid ${etat.couleur}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <button type="button" style={styleBouton} aria-label="Période précédente" onClick={() => allerA(decaler(periode.debut, -nbJours), decaler(periode.debut, -1))}>←</button>
          <input type="date" className="champ" style={{ width: "auto", marginBottom: 0 }} value={debut} onChange={(e) => setDebut(e.target.value)} aria-label="Début de la période" />
          <span style={{ color: "var(--text-muted)" }}>au</span>
          <input type="date" className="champ" style={{ width: "auto", marginBottom: 0 }} value={fin} onChange={(e) => setFin(e.target.value)} aria-label="Fin de la période" />
          <button type="button" style={styleBouton} aria-label="Période suivante" onClick={() => allerA(decaler(periode.fin, 1), decaler(periode.fin, nbJours))}>→</button>
          {(debut !== periode.debut || fin !== periode.fin) && <button type="button" style={{ ...styleBouton, background: FOND_BOUTON, color: "#fff", border: "none" }} disabled={!debut || !fin || fin < debut} onClick={() => allerA(debut, fin)}>Afficher</button>}
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, maxWidth: "100%", fontSize: 12, fontWeight: 700, padding: "4px 11px", borderRadius: 999, color: etat.couleur, background: `color-mix(in srgb, ${etat.couleur} 14%, transparent)` }}>
          {etat.icone} {verrou ? `Approuvée par ${verrou.par}${verrou.le ? ` le ${horodatage(verrou.le)}` : ""}` : etat.libelle}
        </span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {!verrou && <BoutonAction icone="plus" onClick={ajouterGeneral} disabled={occupe} style={{ padding: "10px 14px" }}>Ajouter un pointage</BoutonAction>}
          {verrou
            ? <BoutonAction icone="cadenas" onClick={rouvrir} disabled={occupe}>Rouvrir</BoutonAction>
            : <BoutonAction icone="cadenas" couleur="#fff" fond="var(--success)" bordure="var(--success)" onClick={verrouiller} disabled={occupe || !terminee} style={{ padding: "10px 16px" }} >Approuver et verrouiller</BoutonAction>}
          <BoutonAction icone="document" href={`/api/feuilles-temps/pdf?debut=${periode.debut}&fin=${periode.fin}&vue=sommaire`} target="_blank" style={{ padding: "10px 14px" }}>PDF sommaire</BoutonAction>
          <BoutonAction icone="document" href={`/api/feuilles-temps/pdf?debut=${periode.debut}&fin=${periode.fin}`} target="_blank" style={{ padding: "10px 14px" }}>PDF détaillé</BoutonAction>
          <BoutonAction icone="courriel" onClick={ouvrirEnvoi} style={{ padding: "10px 14px" }}>Courriel</BoutonAction>
          <BoutonAction icone="document" href={lienExport("csv")} target="_blank" style={{ padding: "10px 14px" }}>CSV</BoutonAction>
          <BoutonAction icone="document" href={lienExport("xlsx")} target="_blank" style={{ padding: "10px 14px" }}>Excel</BoutonAction>
        </span>
        {envoi && (
          <form onSubmit={envoyerRapport} style={{ flexBasis: "100%", display: "grid", gap: 8, padding: 12, borderRadius: 12, background: "var(--bg)", border: "1px solid var(--border)" }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Envoyer le rapport de temps du {jourCourt(periode.debut)} au {jourCourt(periode.fin)}</div>
            <label style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              Courriel du destinataire (plusieurs : séparés par une virgule)
              <input type="text" inputMode="email" autoComplete="email" className="champ" style={{ marginBottom: 0, marginTop: 4 }} required placeholder="paie@exemple.ca"
                value={envoi.destinataires} onChange={(e) => setEnvoi({ ...envoi, destinataires: e.target.value, etat: "", texte: "" })} />
            </label>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13.5 }}>
              {[["sommaire", "Sommaire"], ["detail", "Détaillé"]].map(([cle, libelle]) => (
                <label key={cle} style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                  <input type="radio" name="vue-rapport" checked={envoi.vue === cle} onChange={() => setEnvoi({ ...envoi, vue: cle, etat: "", texte: "" })} /> {libelle}
                </label>
              ))}
            </div>
            <label style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              Message (facultatif)
              <textarea className="champ" rows={2} style={{ marginBottom: 0, marginTop: 4 }} value={envoi.message} onChange={(e) => setEnvoi({ ...envoi, message: e.target.value })} />
            </label>
            {!verrou && <div style={{ fontSize: 12.5, color: "var(--warning, #b26a00)" }}>La période n'est pas encore approuvée : le courriel le mentionne.</div>}
            {envoi.texte && <div role="status" style={{ fontSize: 13, fontWeight: 600, color: envoi.etat === "erreur" ? "var(--danger)" : "var(--success)" }}>{envoi.texte}</div>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" disabled={envoi.etat === "envoi" || !envoi.destinataires.trim()} style={{ ...styleBouton, padding: "9px 16px", background: FOND_BOUTON, color: "#fff", border: "none" }}>{envoi.etat === "envoi" ? "Envoi…" : "Envoyer"}</button>
              <button type="button" onClick={() => setEnvoi(null)} style={{ ...styleBouton, padding: "9px 14px" }}>Fermer</button>
            </div>
          </form>
        )}
        {!verrou && !terminee && <span style={{ flexBasis: "100%", fontSize: 12.5, color: "var(--text-muted)" }}>La période s'approuve et se verrouille une fois terminée, le {jourCourt(periode.fin)} passé.</span>}
      </div>

      {/* Les jours de la période : heures payées de l'équipe */}
      <div style={stylePanneau}>
        <TitrePanneau icone="calendrier" teinte={TEINTES.bleu} titre="Les jours de la période" sousTitre={`${nbJours} jours · heures payées de l'équipe, jour par jour`} />
        <RubanJours jours={ruban} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: 12, marginBottom: 16 }}>
        <CarteChiffre titre="Présence payée" montant={heures(total.payees)} teinte="var(--accent)" note={`${feuilles.length} employé${feuilles.length > 1 ? "s" : ""} · ${heures(normales)} normales chacun`} />
        <CarteChiffre titre="Heures supplémentaires" montant={heures(total.sup)} teinte={total.sup > 0 ? "#e07a1f" : "var(--success)"} couleur={total.sup > 0 ? "#c9661a" : "var(--text)"} note={total.sup > 0 ? "Au-delà de 40 h dans la semaine" : "Aucune heure supplémentaire"} />
        <CarteChiffre
          titre="Efficacité" montant={pourcent(efficacite)} teinte={teinteEfficacite(efficacite).couleur} couleur={teinteEfficacite(efficacite).couleur}
          note={`${heures(total.bons)} sur des bons · ${heures(total.internes)} internes · ${heures(Math.max(0, total.payees - total.bons - total.internes))} non attribuées`}
        />
        <CarteChiffre
          titre="Anomalies" montant={String(total.anomalies)} teinte={total.anomalies > 0 ? "var(--danger)" : "var(--success)"} couleur={total.anomalies > 0 ? "var(--danger)" : "var(--text)"}
          note={total.bloquantes > 0 ? `${total.bloquantes} à corriger avant d'approuver` : total.anomalies > 0 ? "À vérifier" : "Rien à signaler"}
        />
      </div>

      {erreur && !formulaire && <div role="alert" style={{ ...stylePanneau, borderColor: "var(--danger)", color: "var(--danger)", fontSize: 13.5, fontWeight: 600 }}>{erreur}</div>}

      {/* Une carte par employé */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, marginBottom: 16 }}>
        {feuilles.length === 0 && (
          <div style={{ ...stylePanneau, textAlign: "center", color: "var(--text-muted)", fontSize: 13.5, marginBottom: 0 }}>Aucun pointage dans cette période.</div>
        )}
        {feuilles.map((f) => (
          <CarteEmploye
            key={f.employe.id} feuille={f} periode={periode} aujourdhui={aujourdhui} normales={normales} ouverte={ouvert === f.employe.id}
            basculer={() => setOuvert(ouvert === f.employe.id ? null : f.employe.id)}
            verrou={verrou} occupe={occupe} actionPeriode={actionPeriode} corriger={corriger} supprimer={supprimer} ajouter={ajouter} ajusterPaye={ajusterPaye}
          />
        ))}
      </div>

      <Reglages reglages={reglages} agir={agir} occupe={occupe} />

      {/* Journal des corrections */}
      <details style={stylePanneau}>
        <summary style={{ cursor: "pointer", fontSize: 15, fontWeight: 800 }}>Journal des corrections ({journal.length})</summary>
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0" }}>Chaque correction de pointage, prime, verrouillage et réouverture de la période : qui, quand, ancienne et nouvelle valeur. Rien ne s'efface.</p>
        {journal.length === 0 && <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>Aucune correction dans cette période.</p>}
        {journal.map((c) => (
          <div key={c.id} style={{ borderTop: "1px solid var(--border)", padding: "8px 0", fontSize: 13 }}>
            <div style={{ fontWeight: 700 }}>
              {ACTIONS_JOURNAL[c.action] || c.action}{c.employeNom ? ` — ${c.employeNom}` : ""}
              <span style={{ fontWeight: 400, color: "var(--text-muted)" }}> · par {c.parNom}, {horodatage(c.creeLe)}</span>
            </div>
            {c.ancienne && <div style={{ color: "var(--text-muted)" }}>Avant : {c.ancienne}</div>}
            {c.nouvelle && <div>Après : {c.nouvelle}</div>}
            {c.raison && <div style={{ fontStyle: "italic" }}>Raison : {c.raison}</div>}
          </div>
        ))}
      </details>

      {/* Correction, ajout ou suppression d'un quart */}
      {formulaire && (
        <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }} onClick={fermerFormulaire}>
          <form onSubmit={enregistrerQuart} onClick={(e) => e.stopPropagation()} style={{ ...stylePanneau, marginBottom: 0, width: "100%", maxWidth: 420, maxHeight: "calc(100vh - 32px)", overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: formulaire.suppression ? "var(--danger)" : "var(--text)" }}>
              {formulaire.paye ? "Ajuster le temps payé" : formulaire.suppression ? "Supprimer ce pointage ?" : formulaire.id ? `Corriger — ${LIBELLES_TYPE[formulaire.type]}` : "Ajouter un pointage"}
            </div>
            {formulaire.choisirEmploye ? (
              <label style={{ fontSize: 12.5, fontWeight: 700 }}>Employé
                <select className="champ" required value={formulaire.employeId} onChange={(e) => setFormulaire({ ...formulaire, employeId: e.target.value })}>
                  <option value="">— Choisir —</option>
                  {employes.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}
                </select>
              </label>
            ) : (
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                {employes.find((e) => e.id === formulaire.employeId)?.nom || feuilles.find((f) => f.employe.id === formulaire.employeId)?.employe.nom}
                {formulaire.resume ? ` · ${formulaire.resume}` : ""}
              </div>
            )}
            {formulaire.paye && (
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Le pointage reste tel quel : seul le temps payé change, à la minute près. Le dîner se déduit comme d'habitude.</div>
            )}
            {formulaire.perdAjustement && !formulaire.suppression && (
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--accent-ombre)" }}>⚠ Le temps payé de ce quart a été ajusté : corriger le pointage le recalcule.</div>
            )}
            {!formulaire.suppression && (
              <>
                {!formulaire.id && (
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>Type
                    <select className="champ" value={formulaire.type} onChange={(e) => setFormulaire({ ...formulaire, type: e.target.value })}>
                      {Object.entries(LIBELLES_TYPE).map(([cle, libelle]) => <option key={cle} value={cle}>{libelle}</option>)}
                    </select>
                  </label>
                )}
                {formulaire.choisirEmploye && (
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>Date
                    <input type="date" className="champ" required max={aujourdhui} value={formulaire.debut.slice(0, 10)} onChange={(e) => changerDate(e.target.value)} />
                  </label>
                )}
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>{formulaire.paye ? "Payé à partir de" : "Début"}
                  <input type="datetime-local" className="champ" required value={formulaire.debut} onChange={(e) => setFormulaire({ ...formulaire, debut: e.target.value })} />
                </label>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>{formulaire.paye ? "Payé jusqu'à" : "Fin"}
                  <input type="datetime-local" className="champ" required value={formulaire.fin} onChange={(e) => setFormulaire({ ...formulaire, fin: e.target.value })} />
                </label>
                {formulaire.paye && <BilanPaye formulaire={formulaire} setFormulaire={setFormulaire} />}
              </>
            )}
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>Raison (consignée au journal)
              <input
                type="text" className="champ" required maxLength={200}
                placeholder={formulaire.paye ? "Ex. aucune tâche après 15:30" : formulaire.suppression ? "Ex. pointage en double" : formulaire.id ? "Ex. départ non pointé, confirmé avec l'employé" : "Ex. oubli de pointer, horaire confirmé"}
                value={formulaire.raison} onChange={(e) => setFormulaire({ ...formulaire, raison: e.target.value })}
              />
            </label>
            {erreur && <div role="alert" style={{ color: "var(--danger)", fontSize: 13 }}>{erreur}</div>}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
              {formulaire.paye && formulaire.dejaAjuste && (
                <button type="button" disabled={occupe} style={{ ...styleBouton, marginRight: "auto" }} onClick={revenirAuCalcul}>Revenir au calcul</button>
              )}
              {formulaire.id && !formulaire.suppression && !formulaire.paye && (
                <button type="button" disabled={occupe} style={{ ...styleBouton, color: "var(--danger)", marginRight: "auto" }} onClick={() => { setErreur(""); setFormulaire({ ...formulaire, suppression: true }); }}>Supprimer</button>
              )}
              <button type="button" style={styleBouton} onClick={fermerFormulaire}>Annuler</button>
              {formulaire.suppression
                ? <button type="submit" disabled={occupe} style={{ ...styleBouton, background: "var(--danger)", borderColor: "var(--danger)", color: "#fff" }}>{occupe ? "…" : "Supprimer"}</button>
                : <button type="submit" disabled={occupe} style={{ ...styleBouton, background: "var(--accent)", borderColor: "var(--accent)", color: "#221f18" }}>{occupe ? "…" : "Enregistrer"}</button>}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// Dans la fenêtre du temps payé : la fin de la dernière tâche d'un clic, et
// ce que l'ajustement change
function BilanPaye({ formulaire, setFormulaire }) {
  const { debut, fin, avant, derniereTache } = formulaire;
  const minutes = (d, f) => Math.round((new Date(`${f}:00Z`) - new Date(`${d}:00Z`)) / 60000);
  const duree = debut && fin ? minutes(debut, fin) : 0;
  const ecart = duree - minutes(avant.debut, avant.fin);
  const heureDe = (champ) => champ.slice(11, 16);
  return (
    <>
      {derniereTache && derniereTache !== fin && derniereTache > debut && (
        <button type="button" style={{ ...styleBouton, alignSelf: "flex-start" }} onClick={() => setFormulaire({ ...formulaire, fin: derniereTache })}>Fin de la dernière tâche : {heureDe(derniereTache)}</button>
      )}
      {duree > 0 && (
        <div role="status" style={{ fontSize: 13, padding: "8px 10px", borderRadius: 9, background: "var(--bg)", border: "1px solid var(--border)" }}>
          Payé {heureDe(debut)} – {heureDe(fin)}{" "}
          <strong>{ecart === 0 ? "(même durée)" : `(${minutesLisibles(Math.abs(ecart))} de ${ecart < 0 ? "moins" : "plus"})`}</strong>
          <span style={{ color: "var(--text-muted)" }}> · actuellement {heureDe(avant.debut)} – {heureDe(avant.fin)}</span>
          {derniereTache && fin < derniereTache && <div style={{ color: "var(--danger)", fontWeight: 600 }}>⚠ Une tâche se termine à {heureDe(derniereTache)}, après la fin payée.</div>}
        </div>
      )}
    </>
  );
}

// Ruban des jours : une colonne par jour, la barre à la hauteur des heures
// payées (verte, ou bleue pour un employé), point rouge s'il y a une
// anomalie, aujourd'hui encadré, fin de semaine sur fond pâle
function RubanJours({ jours, couleur = "var(--success)", hauteur = 64, compact = false }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${jours.length}, minmax(${compact ? 14 : 18}px, 1fr))`, gap: compact ? 2 : 3, minWidth: jours.length * (compact ? 16 : 21) }}>
        {jours.map((j) => {
          const texte = `${jourLong(j.dateStr)} : ${j.futur ? "à venir" : `${heures(j.heures)} payées${j.employes > 1 ? ` (${j.employes} employés)` : ""}${j.enCours ? " · en cours" : ""}${j.anomalies ? ` · ${j.anomalies} anomalie${j.anomalies > 1 ? "s" : ""}` : ""}`}`;
          return (
            <div key={j.dateStr} title={texte} aria-label={texte} style={{
              display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: compact ? "2px 0" : "4px 0 3px", borderRadius: 8, minWidth: 0,
              background: j.aujourdhui ? "color-mix(in srgb, var(--marque, var(--accent)) 12%, transparent)" : j.finDeSemaine ? "var(--surface-alt)" : "transparent",
              outline: j.aujourdhui ? "1.5px solid var(--marque, var(--accent))" : "none", opacity: j.futur ? 0.45 : 1,
            }}>
              <div style={{ position: "relative", height: hauteur, width: compact ? 8 : 14, borderRadius: 4, background: "color-mix(in srgb, var(--text-muted) 12%, transparent)", display: "flex", alignItems: "flex-end", overflow: "visible" }}>
                <div style={{ width: "100%", height: `${Math.round(j.ratio * 100)}%`, minHeight: j.heures > 0 ? 3 : 0, borderRadius: 4, background: j.enCours ? `repeating-linear-gradient(45deg, ${couleur}, ${couleur} 4px, color-mix(in srgb, ${couleur} 60%, #fff) 4px, color-mix(in srgb, ${couleur} 60%, #fff) 8px)` : couleur }} />
                {j.anomalies > 0 && <span style={{ position: "absolute", top: -4, right: -4, width: 8, height: 8, borderRadius: "50%", background: j.bloquantes ? "var(--danger)" : "var(--avertissement)", border: "1.5px solid var(--surface)" }} />}
              </div>
              {!compact && <span style={{ fontSize: 10.5, fontWeight: 800, color: j.finDeSemaine ? "var(--text-muted)" : "var(--text)" }}>{j.lettre}</span>}
              <span style={{ fontSize: compact ? 9 : 10.5, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{j.numero}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Carte d'un employé : son avatar à la couleur de son rôle, ses heures de la
// période et sa jauge vers les heures normales, ses jours en ruban, ses
// chiffres (régulières, supplémentaires, fériés, bons, internes, efficacité,
// prime) ; ouverte, chaque jour en chronologie
function CarteEmploye({ feuille: f, periode, aujourdhui, normales, ouverte, basculer, verrou, occupe, actionPeriode, corriger, supprimer, ajouter, ajusterPaye }) {
  const couleur = couleurRole(f.employe.role);
  const teinte = teinteEfficacite(f.total.efficacite);
  const enCours = f.jours.some((j) => j.enCours);
  const ratio = normales > 0 ? Math.min(1.25, f.total.payees / normales) : 0;
  const ruban = rubanJours([f], periode, aujourdhui);
  const chiffre = (libelle, valeur, mis) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.3 }}>{libelle}</div>
      <div style={{ fontSize: 14, fontWeight: mis ? 800 : 600, fontVariantNumeric: "tabular-nums", color: mis || "var(--text)" }}>{valeur}</div>
    </div>
  );
  return (
    <article id={`feuille-${f.employe.id}`} style={{
      ...stylePanneau, marginBottom: 0, position: "relative", overflow: "hidden", padding: "14px 16px 14px 20px", scrollMarginTop: 80,
      border: `1px solid ${ouverte ? couleur : "var(--border)"}`, boxShadow: ouverte ? `0 0 0 3px color-mix(in srgb, ${couleur} 20%, transparent)` : "none",
    }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: f.nbBloquantes > 0 ? "var(--danger)" : couleur }} />
      <button type="button" onClick={basculer} aria-expanded={ouverte} style={{ all: "unset", display: "flex", alignItems: "center", gap: 12, width: "100%", cursor: "pointer", boxSizing: "border-box" }}>
        <span style={{ position: "relative" }}>
          <Avatar nom={f.employe.nom} couleur={couleur} taille={44} />
          {enCours && <span title="Au travail" style={{ position: "absolute", right: -1, bottom: -1, width: 13, height: 13, borderRadius: "50%", background: "var(--success)", border: "2px solid var(--surface)" }} />}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 16, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.employe.nom}</span>
          <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>
            {[ROLES[f.employe.role] || f.employe.role, f.employe.numeroEmploye && `n° ${f.employe.numeroEmploye}`, enCours && "au travail"].filter(Boolean).join(" · ")}
          </span>
          <span style={{ display: "block", width: "min(100%, 220px)", height: 6, borderRadius: 999, background: "color-mix(in srgb, var(--text-muted) 14%, transparent)", marginTop: 6, overflow: "hidden" }}>
            <span title={`${heures(f.total.payees)} sur ${heures(normales)} normales`} style={{ display: "block", height: "100%", width: `${Math.round(Math.min(1, ratio) * 100)}%`, background: ratio > 1 ? "linear-gradient(90deg, var(--success) 70%, #e07a1f)" : "var(--success)", borderRadius: 999 }} />
          </span>
        </span>
        <span style={{ textAlign: "right", flexShrink: 0 }}>
          <span style={{ display: "block", fontSize: 22, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{heures(f.total.payees)}</span>
          <span style={{ display: "flex", gap: 4, justifyContent: "flex-end", flexWrap: "wrap" }}>
            {f.heuresSupplementaires > 0 && <Pastille couleur="#c9661a" fond="rgba(224,122,31,0.14)">+{nombre(f.heuresSupplementaires)} h supp.</Pastille>}
            {f.nbAnomalies > 0
              ? <Pastille couleur={f.nbBloquantes ? "var(--danger)" : "var(--avertissement)"} fond={f.nbBloquantes ? "var(--danger-fond)" : "rgba(224,165,38,0.14)"}>⚠ {f.nbAnomalies}</Pastille>
              : <Pastille couleur="var(--success)" fond="var(--success-fond)">✓</Pastille>}
          </span>
        </span>
        <span aria-hidden="true" style={{ color: "var(--text-muted)", fontSize: 14, transform: ouverte ? "rotate(90deg)" : "none", transition: "transform 0.15s" }}>▸</span>
      </button>

      <div style={{ marginTop: 10 }}>
        <RubanJours jours={ruban} couleur={couleur} hauteur={30} compact />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(92px, 1fr))", gap: "8px 12px", marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
        {chiffre("Régulières", nombre(f.heuresRegulieres))}
        {chiffre("Supp.", nombre(f.heuresSupplementaires), f.heuresSupplementaires > 0 ? "#c9661a" : null)}
        {chiffre("Fériés", nombre(f.heuresFeries))}
        {chiffre("Sur bons", nombre(f.total.bons))}
        {chiffre("Internes", nombre(f.total.internes))}
        {chiffre("Non attr.", nombre(f.total.nonAttribue))}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.3 }}>Efficacité</div>
          <Pastille couleur={teinte.couleur} fond={teinte.fond}>{pourcent(f.total.efficacite)}</Pastille>
        </div>
        <label style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.3 }}>Prime ($)</div>
          {verrou ? <div style={{ fontSize: 14, fontWeight: 600 }}>{nombre(f.prime)}</div> : (
            <input
              type="number" min="0" step="0.01" defaultValue={f.prime || ""} placeholder="0,00" aria-label={`Prime de ${f.employe.nom}`}
              className="champ champ-sans-fleches" style={{ width: "100%", maxWidth: 110, textAlign: "right", padding: "5px 8px", marginBottom: 0 }}
              onBlur={(e) => { if ((Number(e.target.value) || 0) !== f.prime) actionPeriode({ action: "prime", employeId: f.employe.id, prime: e.target.value }); }}
            />
          )}
        </label>
      </div>

      {ouverte && (
        <div style={{ marginTop: 12, padding: "4px 12px 12px", borderRadius: 12, background: "var(--bg)" }}>
          <DetailEmploye feuille={f} verrou={verrou} occupe={occupe} corriger={corriger} supprimer={supprimer} ajouter={ajouter} ajusterPaye={ajusterPaye} />
        </div>
      )}
    </article>
  );
}

// Chronologie d'une journée : la barre des heures (graduée chaque heure), le
// travail en vert, le dîner en ambre, les pauses en bleu ; un pointage
// encore ouvert finit en pointillé
function Chronologie({ jour, fenetre }) {
  const segments = segmentsJour(jour);
  if (!segments.length) return null;
  const etendue = fenetre.max - fenetre.min;
  const pos = (m) => `${((Math.min(Math.max(m, fenetre.min), fenetre.max) - fenetre.min) / etendue) * 100}%`;
  const largeur = (s) => `${(Math.max(0, Math.min(s.fin, fenetre.max) - Math.max(s.debut, fenetre.min)) / etendue) * 100}%`;
  const heuresGraduees = [];
  for (let m = fenetre.min; m <= fenetre.max; m += 60) heuresGraduees.push(m);
  return (
    <div aria-hidden="true" style={{ position: "relative", height: 22, margin: "4px 0 2px" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 6, height: 10, borderRadius: 5, background: "color-mix(in srgb, var(--text-muted) 12%, transparent)" }} />
      {heuresGraduees.map((m) => (
        <span key={m} style={{ position: "absolute", left: pos(m), top: 4, width: 1, height: 14, background: "color-mix(in srgb, var(--text-muted) 25%, transparent)" }} />
      ))}
      {segments.map((s) => (
        <span key={s.id} title={`${LIBELLES_QUART[s.type]}`} style={{
          position: "absolute", left: pos(s.debut), width: largeur(s), top: s.type === "TRAVAIL" ? 6 : 8, height: s.type === "TRAVAIL" ? 10 : 6, borderRadius: 5,
          background: s.ouvert && !jour.enCours ? `repeating-linear-gradient(90deg, ${COULEURS_QUART[s.type]}, ${COULEURS_QUART[s.type]} 4px, transparent 4px, transparent 7px)` : COULEURS_QUART[s.type],
          boxShadow: s.type === "TRAVAIL" ? "none" : "0 0 0 1.5px var(--bg)",
        }} />
      ))}
      <span style={{ position: "absolute", left: 0, top: 17, fontSize: 9.5, color: "var(--text-muted)" }}>{Math.floor(fenetre.min / 60)} h</span>
      <span style={{ position: "absolute", right: 0, top: 17, fontSize: 9.5, color: "var(--text-muted)" }}>{Math.floor(fenetre.max / 60)} h</span>
    </div>
  );
}

// Détail d'un employé : chaque jour de la période en chronologie, ses
// pointages à corriger, puis ses semaines
function DetailEmploye({ feuille, verrou, occupe, corriger, supprimer, ajouter, ajusterPaye }) {
  const fenetre = fenetreChronologie(feuille.jours);
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 12, color: "var(--text-muted)", padding: "8px 0 2px" }}>
        {Object.entries(COULEURS_QUART).map(([type, c]) => (
          <span key={type} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 14, height: 7, borderRadius: 4, background: c }} />{LIBELLES_QUART[type]}</span>
        ))}
      </div>
      {feuille.jours.map((j) => {
        const vide = j.quarts.length === 0 && j.segments.length === 0 && j.anomalies.length === 0 && j.bons + j.internes === 0;
        const teinte = teinteEfficacite(j.efficacite);
        return (
          <div key={j.dateStr} style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", alignItems: "baseline", padding: "8px 0", borderTop: "1px solid var(--border)", opacity: vide ? 0.55 : 1 }}>
            <div style={{ width: 96, fontSize: 13, fontWeight: 700, textTransform: "capitalize" }}>{jourLong(j.dateStr)}</div>
            <div style={{ flex: "1 1 320px", minWidth: 0, fontSize: 13 }}>
              {vide && <span style={{ color: "var(--text-muted)" }}>—</span>}
              <Chronologie jour={j} fenetre={fenetre} />
              {[...j.quarts, ...j.segments].sort((a, b) => a.debut.localeCompare(b.debut)).map((q) => (
                <div key={q.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 2 }}>
                  <span style={{ fontWeight: q.type === "TRAVAIL" ? 700 : 400, color: q.type === "TRAVAIL" ? "var(--text)" : "var(--text-muted)" }}>
                    {LIBELLES_TYPE[q.type]} {heure(q.debut)} – {heure(q.fin)}
                  </span>
                  {q.type === "TRAVAIL" && q.payeAjuste && (
                    <span style={{ color: "var(--accent-ombre)", fontSize: 12, fontWeight: 700 }}>payé {heure(q.debutPaye)} – {heure(q.finPaye)} · ajusté par {q.payeAjustePar}</span>
                  )}
                  {q.type === "TRAVAIL" && !q.payeAjuste && q.debutPaye && (heure(q.debutPaye) !== heure(q.debut) || (q.fin && heure(q.finPaye) !== heure(q.fin))) && (
                    <span style={{ color: "var(--text-muted)", fontSize: 12 }}>payé {heure(q.debutPaye)} – {heure(q.finPaye)}</span>
                  )}
                  {q.ouvertAuto && <span style={{ color: "var(--text-muted)", fontSize: 12 }}>arrivée non pointée (ouvert par une tâche)</span>}
                  {q.ajoutePar && <span style={{ color: "var(--text-muted)", fontSize: 12 }}>ajouté par {q.ajoutePar}</span>}
                  {q.modifiePar && <span style={{ color: "var(--text-muted)", fontSize: 12 }}>corrigé par {q.modifiePar}{q.debutOriginal || q.finOriginal ? ` (pointé ${heure(q.debutOriginal || q.debut)} – ${heure(q.finOriginal)})` : ""}</span>}
                  {!verrou && (
                    <>
                      {q.type === "TRAVAIL" && q.fin && <button type="button" style={{ ...styleBouton, padding: "3px 8px", fontSize: 12 }} disabled={occupe} onClick={() => ajusterPaye(q, j.dateStr)}>Ajuster le temps payé</button>}
                      <button type="button" style={{ ...styleBouton, padding: "3px 8px", fontSize: 12 }} disabled={occupe} onClick={() => corriger(q, j.dateStr)}>Corriger</button>
                      <button type="button" style={{ ...styleBouton, padding: "3px 8px", fontSize: 12, color: "var(--danger)" }} disabled={occupe} onClick={() => supprimer(q)}>Supprimer</button>
                    </>
                  )}
                  {!verrou && q.payeApresTaches > 0 && !q.payeAjuste && (
                    <span style={{ flexBasis: "100%", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-muted)" }}>
                      Dernière tâche terminée à {heure(q.derniereTache)}, payé {minutesLisibles(q.payeApresTaches)} après.
                      <button type="button" style={{ ...styleBouton, padding: "3px 8px", fontSize: 12 }} disabled={occupe} onClick={() => ajusterPaye(q, j.dateStr, q.derniereTache)}>Payer jusqu'à {heure(q.derniereTache)}</button>
                    </span>
                  )}
                </div>
              ))}
              {j.selonTaches && j.tranchesTaches?.length > 0 && (
                <div style={{ marginBottom: 2 }}>
                  <span style={{ fontWeight: 700 }}>Poinçons des tâches </span>
                  <span>{j.tranchesTaches.map((t) => `${heure(t.debut)} – ${heure(t.fin)}`).join(", ")}</span>
                  <span style={{ color: "var(--text-muted)", fontSize: 12 }}> · payés sans quart (ajoute le quart pour payer l'arrivée et le départ réels)</span>
                </div>
              )}
              {j.anomalies.map((a, i) => (
                <div key={i} style={{ color: a.bloquante ? "var(--danger)" : "var(--accent-ombre)", fontSize: 12.5, fontWeight: 600 }}>⚠ {a.texte}</div>
              ))}
              {!verrou && <button type="button" style={{ ...styleBouton, padding: "3px 8px", fontSize: 12, marginTop: 2 }} disabled={occupe} onClick={() => ajouter(feuille.employe.id, j.dateStr)}>+ Ajouter</button>}
            </div>
            <div style={{ fontSize: 13, textAlign: "right", flex: "0 1 250px", minWidth: 190, fontVariantNumeric: "tabular-nums" }}>
              {!vide && (
                <>
                  <strong>{heures(j.payees)}</strong>{j.enCours && <span style={{ color: "var(--success)" }}> · en cours</span>}
                  <div style={{ color: "var(--text-muted)", fontSize: 12 }}>
                    {heures(j.bons)} sur bons{j.internes > 0 ? ` · ${heures(j.internes)} internes` : ""}{j.dinerDeduit > 0 ? ` · dîner déduit ${heures(j.dinerDeduit)}` : j.diner > 0 ? ` · dîner ${heures(j.diner)}` : ""}
                    {j.efficacite != null && <> · <span style={{ color: teinte.couleur, fontWeight: 700 }}>{pourcent(j.efficacite)}</span></>}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })}
      <div style={{ borderTop: "1px solid var(--border)", paddingTop: 8, fontSize: 12.5, color: "var(--text-muted)" }}>
        {feuille.semaines.map((s) => (
          <div key={s.dimanche}>
            Semaine du {jourCourt(s.dimanche)} au {jourCourt(s.samedi)} : <strong style={{ color: "var(--text)" }}>{heures(s.heures)}</strong>
            {s.supplementaires > 0 && <span style={{ color: "var(--accent-ombre)", fontWeight: 700 }}> · {heures(s.supplementaires)} supplémentaires (au-delà de 40 h)</span>}
            {!s.complete && " · semaine à cheval : ses heures supplémentaires se règlent à la période suivante"}
          </div>
        ))}
        {feuille.feries.map((f) => (
          <div key={f.dateStr}>Jour férié — {f.nom} ({jourCourt(f.dateStr)}) : indemnité de {heures(f.heures)}{f.travaille ? ", en plus des heures travaillées" : ""}</div>
        ))}
      </div>
    </div>
  );
}

function Reglages({ reglages, agir, occupe }) {
  const [valeurs, setValeurs] = useState(reglages);
  const change = JSON.stringify(valeurs) !== JSON.stringify(reglages);
  const ligne = { display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13.5, marginTop: 10 };
  return (
    <details style={stylePanneau}>
      <summary style={{ cursor: "pointer", fontSize: 15, fontWeight: 800 }}>Règles de calcul</summary>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0 0" }}>Les heures pointées sont toujours gardées telles quelles : ces règles ne touchent que le temps payé (sauf celui que tu as ajusté toi-même). À choisir au départ, et à annoncer aux employés.</p>
      <label style={{ ...ligne, flexDirection: "column", gap: 4 }}>
        <span style={{ fontWeight: 700 }}>Arrondi des pointages</span>
        <select className="champ" style={{ maxWidth: 320 }} value={valeurs.arrondiMinutes} onChange={(e) => setValeurs({ ...valeurs, arrondiMinutes: Number(e.target.value) })}>
          {ARRONDIS.map(([minutes, libelle]) => <option key={minutes} value={minutes}>{libelle}</option>)}
        </select>
        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Toujours au plus proche (7 h 53 → 8 h, 8 h 08 → 8 h 15) : l'arrondi joue autant pour l'employé que contre lui.</span>
      </label>
      <label style={ligne}>
        <input type="checkbox" checked={valeurs.calerOuverture} onChange={(e) => setValeurs({ ...valeurs, calerOuverture: e.target.checked })} />
        <span><strong>Arrivée avant l'ouverture : payer à partir de l'ouverture du commerce</strong><br /><span style={{ fontSize: 12, color: "var(--text-muted)" }}>Sauf si une tâche a été poinçonnée plus tôt (le temps payé part alors de cette tâche), ou si le gérant a corrigé le quart. Heures d'ouverture : Paramètres.</span></span>
      </label>
      <label style={ligne}>
        <input type="checkbox" checked={valeurs.dinerPaye} onChange={(e) => setValeurs({ ...valeurs, dinerPaye: e.target.checked })} />
        <span><strong>Dîner payé</strong><br /><span style={{ fontSize: 12, color: "var(--text-muted)" }}>Décoché : le dîner est retranché du temps payé des employés à l'heure, pointé ou pas (durée ci-dessous). Les pauses, elles, sont toujours payées.</span></span>
      </label>
      {!valeurs.dinerPaye && (
        <label style={{ ...ligne, flexDirection: "column", gap: 4 }}>
          <span style={{ fontWeight: 700 }}>Durée du dîner déduite</span>
          <select className="champ" style={{ maxWidth: 320 }} value={valeurs.dureeDinerMinutes} onChange={(e) => setValeurs({ ...valeurs, dureeDinerMinutes: Number(e.target.value) })}>
            {DUREES_DINER.map(([minutes, libelle]) => <option key={minutes} value={minutes}>{libelle}</option>)}
          </select>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Déduite chaque jour de plus de 5 heures de travail, même si l'employé ne pointe que son arrivée et son départ. Un dîner pointé plus long est déduit en entier.</span>
        </label>
      )}
      {change && <button type="button" disabled={occupe} style={{ ...styleBouton, marginTop: 12, background: "var(--accent)", borderColor: "var(--accent)", color: "#221f18" }} onClick={() => agir("/api/feuilles-temps/reglages", "PUT", valeurs)}>Enregistrer les règles</button>}
    </details>
  );
}
