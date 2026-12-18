"use client";

import BoutonTexto from "../../components/BoutonTexto";
import { MESSAGES_TEXTO, quandRendezVous } from "@/lib/textos";
import { useState, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import HeroRue from "../../components/HeroRue";
import TuileVehicule from "../../components/TuileVehicule";
import StationnementDuJour from "./StationnementDuJour";
import { placesDuJour, phraseJour, plageRdv, heureRdv, motifCourt, etatBonRdv, ETATS_BON_RDV, initiales, libelleRoleCourt, colonnesEmployes, occupationJour, dinerDuJour, rdvDeplacable, heureDepot, dateLocaleDepot, libelleHeure } from "@/lib/calendrierVisuel";
import { dateHeureLocaleVersUTC } from "@/lib/temps";
import { couleurRole } from "@/lib/equipeVisuel";
import { CLIENT } from "@/lib/client";
import FichiersRendezVous from "../../components/FichiersRendezVous";
import { QUESTION_BON_NON_FACTURE } from "@/lib/bonsNonFactures";
import { Icone, BoutonPlein, BoutonContour, Panneau, Pastille, TitreGroupe, FOND_MARQUE } from "../../components/StyleSection";

const JOURS_LABEL = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const DEBUT_GRILLE = 7; // 7h — élargie au besoin selon les heures d'ouverture
const FIN_GRILLE = 19; // 19h
const HAUTEUR_HEURE = 72; // px — assez pour lire client, bon, service, véhicule
const HAUTEUR_GROUPE = 40; // px — bandeau d'un mécanicien (vue Par mécanicien, semaine)
const HAUTEUR_COLONNE = 46; // px — en-tête d'une colonne (jour ou mécanicien)

// Heure décimale (ex. 9.5 pour 9h30) d'une date, en heure du Québec — peu
// importe le fuseau horaire du navigateur qui affiche la page.
function heureQuebec(date) {
  const parties = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto", hourCycle: "h23", hour: "numeric", minute: "numeric",
  }).formatToParts(date);
  const h = Number(parties.find((p) => p.type === "hour").value);
  const m = Number(parties.find((p) => p.type === "minute").value);
  return h + m / 60;
}

// "YYYY-MM-DD" du jour civil au Québec d'une date.
function jourQuebec(date) {
  return new Date(date).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
}

function heureDecimale(heureStr) {
  const [h, m] = heureStr.split(":").map(Number);
  return h + m / 60;
}

// Portion [début, fin] (heures décimales) d'une période indisponible qui
// tombe dans le jour dateStr, ou null si elle ne le touche pas.
function portionDuJour(periode, dateStr) {
  const jourDebut = jourQuebec(periode.debut);
  const jourFin = jourQuebec(periode.fin);
  if (jourDebut > dateStr || jourFin < dateStr) return null;
  const debut = jourDebut < dateStr ? 0 : heureQuebec(new Date(periode.debut));
  const fin = jourFin > dateStr ? 24 : heureQuebec(new Date(periode.fin));
  return fin > debut ? { debut, fin } : null;
}

function formatPeriode(p) {
  const debut = new Date(p.debut);
  const fin = new Date(p.fin);
  const optsDate = { timeZone: "America/Toronto", weekday: "short", day: "numeric", month: "short" };
  const optsHeure = { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit" };
  const journeeEntiere = heureQuebec(debut) === 0 && fin.getTime() - debut.getTime() >= 86400000 - 60000;
  if (journeeEntiere) {
    const d = debut.toLocaleDateString("fr-CA", optsDate);
    const f = new Date(fin.getTime() - 60000).toLocaleDateString("fr-CA", optsDate);
    return d === f ? `${d} · journée entière` : `Du ${d} au ${f}`;
  }
  const memeJour = jourQuebec(debut) === jourQuebec(fin);
  return memeJour
    ? `${debut.toLocaleDateString("fr-CA", optsDate)} · ${debut.toLocaleTimeString("fr-CA", optsHeure)}–${fin.toLocaleTimeString("fr-CA", optsHeure)}`
    : `Du ${debut.toLocaleDateString("fr-CA", optsDate)} ${debut.toLocaleTimeString("fr-CA", optsHeure)} au ${fin.toLocaleDateString("fr-CA", optsDate)} ${fin.toLocaleTimeString("fr-CA", optsHeure)}`;
}

// Provenance d'un rendez-vous (champ RendezVous.source)
const SOURCES = {
  WEB: { icone: "🌐", label: "Web", titre: "Réservé sur le site web" },
  LOCAL: { icone: "🏠", label: "Local", titre: "Entré au calendrier" },
  BON: { icone: "🔧", label: "Bon", titre: "Créé avec un bon de travail" },
};
function infosSource(rdv) {
  return SOURCES[rdv.source] || SOURCES.LOCAL;
}

// Rendez-vous qui se chevauchent : placés côte à côte plutôt qu'empilés.
// Retourne, par id, sa colonne et le nombre de colonnes de son groupe.
function disposerColonnes(rdvs) {
  const tries = [...rdvs].sort((a, b) => new Date(a.date) - new Date(b.date));
  const disposition = {};
  let groupe = [];
  let finGroupe = 0;
  let colonnesFin = []; // fin (ms) du dernier rendez-vous de chaque colonne
  const fermerGroupe = () => {
    for (const r of groupe) disposition[r.id].nbCols = colonnesFin.length;
    groupe = [];
    colonnesFin = [];
  };
  for (const r of tries) {
    const debut = new Date(r.date).getTime();
    const fin = debut + r.dureeMinutes * 60000;
    if (groupe.length && debut >= finGroupe) fermerGroupe();
    let col = colonnesFin.findIndex((f) => f <= debut);
    if (col === -1) { col = colonnesFin.length; colonnesFin.push(fin); } else colonnesFin[col] = fin;
    disposition[r.id] = { col, nbCols: 1 };
    finGroupe = groupe.length ? Math.max(finGroupe, fin) : fin;
    groupe.push(r);
  }
  if (groupe.length) fermerGroupe();
  return disposition;
}

function decaler(dateStr, jours) {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + jours);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Couleur par motif, distincte et stable pour la semaine affichée (angle
// d'or — garantit une bonne séparation visuelle entre les types de rendez-vous)
function construireCouleursMotifs(rendezVous) {
  const carte = new Map();
  let index = 0;
  for (const r of rendezVous) {
    const cle = motifCourt(r.motif); // groupe par service, ignore la partie courriel/remarque
    if (!carte.has(cle)) {
      carte.set(cle, `hsl(${(index * 137.508) % 360}, 62%, 55%)`);
      index++;
    }
  }
  return carte;
}

// Couleur de l'état d'un rendez-vous : celle de la plaque de sa place dans
// l'en-tête (StationnementDuJour.js)
const COULEURS_ETAT = { ARRIVE: "var(--success)", ATTENDU: "#d08a12", A_VENIR: "#3b74c9", ANNULE: "var(--danger)" };
const etatRdv = (r, maintenant) => (r.statut === "ANNULE" ? "ANNULE" : r.bonId ? "ARRIVE" : new Date(r.date) <= maintenant ? "ATTENDU" : "A_VENIR");

export default function CalendrierClient({ jours, rendezVous: rendezVousServeur, employes = [], indisponibles, heuresParJour, capacite, diner = null, dateSelectionnee, nomEntreprise = "", visuel = null }) {
  const router = useRouter();
  const [jourActif, setJourActif] = useState(jours.includes(dateSelectionnee) ? dateSelectionnee : jours[0]);
  const [vue, setVue] = useState("grille"); // "grille" | "equipe" | "liste"
  const [etendueEquipe, setEtendueEquipe] = useState("jour"); // vue Par mécanicien : "jour" | "semaine"
  const [relief, setRelief] = useState(false); // grille inclinée en perspective
  // Vue, étendue et relief retenus sur l'appareil
  useEffect(() => {
    try {
      const memo = JSON.parse(localStorage.getItem("calendrier-vue") || "{}");
      if (["grille", "equipe", "liste"].includes(memo.vue)) setVue(memo.vue);
      if (["jour", "semaine"].includes(memo.etendue)) setEtendueEquipe(memo.etendue);
      if (typeof memo.relief === "boolean") setRelief(memo.relief);
    } catch {}
  }, []);
  function retenir(changements) {
    try { localStorage.setItem("calendrier-vue", JSON.stringify({ vue, etendue: etendueEquipe, relief, ...changements })); } catch {}
  }
  const choisirVue = (v) => { setVue(v); retenir({ vue: v }); };
  const choisirEtendue = (e) => { setEtendueEquipe(e); retenir({ etendue: e }); };
  const basculerRelief = () => { setRelief(!relief); retenir({ relief: !relief }); };
  const [rdvSelectionneId, setRdvSelectionneId] = useState(null);
  const [afficherFormIndispo, setAfficherFormIndispo] = useState(false);
  // L'heure qui avance : places de l'en-tête (attendu, à venir) et ligne
  // « maintenant » de la grille, posée après le chargement seulement
  const [maintenant, setMaintenant] = useState(null);
  useEffect(() => {
    const maj = () => setMaintenant(new Date());
    maj();
    const minuterie = setInterval(maj, 60000);
    return () => clearInterval(minuterie);
  }, []);
  const instant = maintenant || new Date();

  // Glisser-déposer : le rendez-vous déplacé change de place tout de suite
  // (en attendant la réponse du serveur), puis la page se rafraîchit
  const [deplaces, setDeplaces] = useState({});
  useEffect(() => { setDeplaces({}); }, [rendezVousServeur]);
  const rendezVous = useMemo(
    () => rendezVousServeur.map((r) => (deplaces[r.id] ? { ...r, ...deplaces[r.id] } : r)),
    [rendezVousServeur, deplaces],
  );
  const [annonce, setAnnonce] = useState(null); // « Déplacé … · Annuler »
  useEffect(() => {
    if (!annonce) return;
    const minuterie = setTimeout(() => setAnnonce(null), 9000);
    return () => clearTimeout(minuterie);
  }, [annonce]);

  // rdv lâché à cible = { jour, heure, employeId } (employeId absent : même
  // employé) ; un créneau hors des disponibilités demande confirmation
  async function deplacerRdv(rdv, cible, { forcer = false, annulation = false } = {}) {
    const ancienJour = jourQuebec(rdv.date);
    const ancienneHeure = heureQuebec(new Date(rdv.date));
    const date = dateLocaleDepot(cible.jour, cible.heure);
    const employeAvant = rdv.employeId || null;
    const changeEmploye = cible.employeId !== undefined && cible.employeId !== employeAvant;
    if (date === dateLocaleDepot(ancienJour, ancienneHeure) && !changeEmploye) return;
    const corps = { date, ...(changeEmploye ? { employeId: cible.employeId } : {}), ...(forcer ? { forcer: true } : {}) };
    const nouvelEmploye = changeEmploye ? employes.find((e) => e.id === cible.employeId) || null : rdv.employe;
    const apres = { date: dateHeureLocaleVersUTC(date).toISOString(), ...(changeEmploye ? { employeId: cible.employeId, employe: nouvelEmploye } : {}) };
    setDeplaces((d) => ({ ...d, [rdv.id]: apres }));
    const revenir = () => setDeplaces((d) => { const { [rdv.id]: _, ...reste } = d; return reste; });
    const envoyer = (b) => fetch(`/api/rendezvous/${rdv.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    try {
      let rep = await envoyer(corps);
      if (rep.status === 409) {
        const info = await rep.json().catch(() => ({}));
        if (!info.horsDisponibilite || !window.confirm(`${info.erreur || "Ce créneau n'est pas disponible."}\n\nLe déplacer quand même ?`)) { revenir(); return; }
        rep = await envoyer({ ...corps, forcer: true });
      }
      if (!rep.ok) {
        const info = await rep.json().catch(() => ({}));
        revenir();
        window.alert(info.erreur || "Le rendez-vous n'a pas pu être déplacé.");
        return;
      }
    } catch {
      revenir();
      window.alert("Le rendez-vous n'a pas pu être déplacé (connexion).");
      return;
    }
    if (annulation) setAnnonce(null);
    else {
      const quand = new Date(`${cible.jour}T12:00:00`).toLocaleDateString("fr-CA", { weekday: "short", day: "numeric", month: "short" });
      setAnnonce({
        texte: `${rdv.clientNom} déplacé au ${quand}, ${libelleHeure(cible.heure)}${changeEmploye ? ` · ${nouvelEmploye ? nouvelEmploye.nom.trim().split(/\s+/)[0] : "non assigné"}` : ""}`,
        rdv: { ...rdv, ...apres },
        retour: { jour: ancienJour, heure: ancienneHeure, ...(changeEmploye ? { employeId: employeAvant } : {}) },
      });
    }
    router.refresh();
  }

  const rdvParJour = {};
  for (const j of jours) rdvParJour[j] = [];
  for (const r of rendezVous) {
    const cle = new Date(r.date).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
    if (rdvParJour[cle]) rdvParJour[cle].push(r);
  }
  const rdvDuJour = (rdvParJour[jourActif] || []).sort((a, b) => new Date(a.date) - new Date(b.date));
  const couleursMotifs = useMemo(() => construireCouleursMotifs(rendezVous), [rendezVous]);

  function changerSemaine(decalageJours) {
    router.push(`/secretaire/calendrier?date=${decaler(jours[0], decalageJours)}`);
  }

  // Chiffres de la semaine affichée (rendez-vous annulés exclus)
  const aujourdhui = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const actifsSemaine = rendezVous.filter((r) => r.statut !== "ANNULE");
  const nbAujourdhui = (rdvParJour[aujourdhui] || []).filter((r) => r.statut !== "ANNULE").length;
  const aTransformer = actifsSemaine.filter((r) => !r.bonId).length;
  const nbWeb = actifsSemaine.filter((r) => r.source === "WEB").length;
  const semaineCourante = jours.includes(aujourdhui);
  // « 2 au 8 novembre 2026 », ou « 30 oct. au 5 nov. 2026 » sur deux mois
  const debutSem = new Date(`${jours[0]}T12:00:00`);
  const finSem = new Date(`${jours[6]}T12:00:00`);
  const libelleSemaine = debutSem.getMonth() === finSem.getMonth()
    ? `${debutSem.getDate()} au ${finSem.toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" })}`
    : `${debutSem.toLocaleDateString("fr-CA", { day: "numeric", month: "short" })} au ${finSem.toLocaleDateString("fr-CA", { day: "numeric", month: "short", year: "numeric" })}`;

  // En-tête : les places réservées du jour affiché dans le stationnement
  const vr = CLIENT.typeVehicules === "vr";
  const rdvJourActif = rdvParJour[jourActif] || [];
  const places = placesDuJour(rdvJourActif, instant);
  const jourLabel = new Date(`${jourActif}T12:00:00`).toLocaleDateString("fr-CA", { weekday: "long", day: "numeric", month: "long" });
  function choisirRdv(id) {
    if (vue !== "liste") {
      setRdvSelectionneId(id);
      requestAnimationFrame(() => document.getElementById("detail-rdv")?.scrollIntoView({ behavior: "smooth", block: "center" }));
    } else {
      document.getElementById(`rdv-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  // Colonnes de la grille selon la vue (jours fermés sans rendez-vous
  // retirés) : les jours de la semaine ; un mécanicien par
  // colonne pour le jour choisi ; ou chaque mécanicien et ses jours ouverts
  const colonnesEquipe = colonnesEmployes(employes, rendezVous);
  const joursOuverts = jours.filter((j) => heuresParJour[j] || (rdvParJour[j] || []).some((r) => r.statut !== "ANNULE"));
  const groupesGrille = vue === "equipe"
    ? etendueEquipe === "jour"
      ? [{ cle: "jour", colonnes: colonnesEquipe.map((e) => ({ cle: e.id || "sans", jour: jourActif, employeId: e.id, entete: <EnteteEmploye employe={e} /> })) }]
      : colonnesEquipe.map((e) => ({
          cle: e.id || "sans", entete: <EnteteEmploye employe={e} grand />,
          colonnes: (joursOuverts.length ? joursOuverts : jours).map((j) => ({ cle: `${e.id}-${j}`, jour: j, employeId: e.id, entete: <EnteteJour jour={j} /> })),
        }))
    : [{ cle: "semaine", colonnes: (joursOuverts.length ? joursOuverts : jours).map((j) => ({ cle: j, jour: j, entete: <EnteteJour jour={j} /> })) }];

  return (
    <div style={{ padding: 16, maxWidth: vue === "liste" ? 560 : 1400, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
      {visuel && (
        <div style={{ marginBottom: 16 }}>
          <HeroRue
            visuel={visuel} badge="📅 CALENDRIER"
            phrase={phraseJour({ jour: jourActif, aujourdhui, places, rdvs: rdvJourActif })}
            puces={[
              semaineCourante && `📅 ${nbAujourdhui} aujourd'hui`,
              `🗓️ ${actifsSemaine.length} cette semaine`,
              aTransformer > 0 ? `🔧 ${aTransformer} à transformer en bon` : actifsSemaine.length > 0 && "✅ Tous ont leur bon",
              nbWeb > 0 && `🌐 ${nbWeb} réservé${nbWeb > 1 ? "s" : ""} en ligne`,
              indisponibles.length > 0 && `⛔ ${indisponibles.length} indisponibilité${indisponibles.length > 1 ? "s" : ""}`,
            ].filter(Boolean)}
            scene={<StationnementDuJour places={places} vr={vr} visuel={visuel} nomEntreprise={nomEntreprise} onChoisir={choisirRdv} />}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
              <span style={{ opacity: 0.9 }}>Places réservées · {jourLabel}</span>
              {[["ARRIVE", "Bon créé"], ["ATTENDU", "Attendu"], ["A_VENIR", "À venir"]].map(([e, l]) => (
                <span key={e} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 16, height: 10, borderRadius: 3, background: COULEURS_ETAT[e], border: "1px solid #fff" }} />{l}
                </span>
              ))}
            </div>
          </HeroRue>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
        <BoutonPlein href="/secretaire/calendrier/nouveau" icone="plus">Nouveau rendez-vous</BoutonPlein>
        <BoutonContour icone="bloque" actif={afficherFormIndispo} onClick={() => setAfficherFormIndispo((v) => !v)}>
          {afficherFormIndispo ? "Annuler" : "Indisponibilité"}
        </BoutonContour>
        <BoutonContour href="/secretaire/calendrier/parametres-web" icone="globe">Paramètres web</BoutonContour>
      </div>

      {afficherFormIndispo && (
        <div style={{ marginBottom: 18 }}>
          <FormulaireIndisponibilite dateParDefaut={jourActif} onCree={() => { setAfficherFormIndispo(false); router.refresh(); }} />
        </div>
      )}


      <Panneau
        titre={libelleSemaine}
        action={
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button onClick={() => changerSemaine(-7)} aria-label="Semaine précédente" style={boutonNav}><Icone nom="chevronGauche" taille={18} /></button>
            {!semaineCourante && (
              <button onClick={() => router.push("/secretaire/calendrier")} style={{ ...boutonNav, width: "auto", padding: "0 12px", fontSize: 13, fontWeight: 700 }}>Aujourd'hui</button>
            )}
            <button onClick={() => changerSemaine(7)} aria-label="Semaine suivante" style={boutonNav}><Icone nom="chevron" taille={18} /></button>
          </div>
        }
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 12, background: "var(--bg)" }}>
            {[["grille", "grille", "Semaine"], ["equipe", "utilisateurs", "Par mécanicien"], ["liste", "listePlate", "Liste"]].map(([cle, icone, label]) => (
              <button key={cle} onClick={() => choisirVue(cle)} style={{
                display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: vue === cle ? 700 : 600,
                padding: "7px 14px", borderRadius: 9, border: "none", cursor: "pointer",
                background: vue === cle ? FOND_MARQUE : "transparent", color: vue === cle ? "#fff" : "var(--text-muted)",
                boxShadow: vue === cle ? "0 3px 8px color-mix(in srgb, var(--marque, var(--accent)) 30%, transparent)" : "none",
              }}>
                <Icone nom={icone} taille={15} /> {label}
              </button>
            ))}
          </div>
          {vue !== "liste" && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              {vue === "equipe" && (
                <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 12, background: "var(--bg)" }}>
                  {[["jour", "Un jour"], ["semaine", "La semaine"]].map(([cle, label]) => (
                    <button key={cle} onClick={() => choisirEtendue(cle)} style={{ fontSize: 12.5, fontWeight: 700, padding: "6px 12px", borderRadius: 9, border: "none", cursor: "pointer", background: etendueEquipe === cle ? "var(--surface)" : "transparent", color: etendueEquipe === cle ? "var(--text)" : "var(--text-muted)", boxShadow: etendueEquipe === cle ? "0 1px 3px rgba(0,0,0,0.15)" : "none" }}>{label}</button>
                  ))}
                </div>
              )}
              <button onClick={basculerRelief} title="Incliner la grille en perspective" style={{
                fontSize: 12.5, fontWeight: 700, padding: "8px 12px", borderRadius: 10, cursor: "pointer",
                border: relief ? "1px solid transparent" : "1px solid var(--border)", background: relief ? FOND_MARQUE : "var(--bg)", color: relief ? "#fff" : "var(--text)",
                boxShadow: relief ? "0 3px 0 color-mix(in srgb, var(--marque, var(--accent)) 60%, #000), 0 6px 12px rgba(0,0,0,0.2)" : "0 2px 0 var(--border)",
              }}>🧊 Vue 3D</button>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
          {vue !== "liste" && Object.entries(ETATS_BON_RDV).map(([cle, e]) => (
            <span key={cle} style={{ ...legende, display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 4, height: 12, borderRadius: 2, background: e.couleur }} />{e.libelle}
            </span>
          ))}
          <div style={{ display: "contents" }}>
            {Object.values(SOURCES).map((s) => <span key={s.label} title={s.titre} style={legende}>{s.icone} {s.label}</span>)}
            <span title="Le client a joint un fichier — cliquer le rendez-vous pour l'ouvrir" style={legende}>📎 Pièce jointe</span>
            <span title="Un employé a un chrono en marche sur le bon" style={{ ...legende, display: "inline-flex", alignItems: "center", gap: 5 }}><span className="pastille-pulse" style={{ width: 7, height: 7, borderRadius: 999, background: "#3ee07a" }} />Chrono en marche</span>
          </div>
        </div>
        {capacite && (
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 12px" }}>
            Une case se ferme sur le site après {capacite} rendez-vous simultané{capacite > 1 ? "s" : ""}.
          </p>
        )}

        {vue !== "liste" ? (
          <>
            {vue === "equipe" && etendueEquipe === "jour" && (
              <div style={{ marginBottom: 12 }}><RubanJours jours={jours} jourActif={jourActif} onChoisir={setJourActif} rdvParJour={rdvParJour} aujourdhui={aujourdhui} /></div>
            )}
            <GrilleCalendrier
              groupes={groupesGrille}
              rdvParJour={rdvParJour}
              indisponibles={indisponibles}
              heuresParJour={heuresParJour}
              diner={diner}
              couleursMotifs={couleursMotifs}
              rdvSelectionneId={rdvSelectionneId}
              onSelectionner={(id) => { setRdvSelectionneId(id); if (id) requestAnimationFrame(() => document.getElementById("detail-rdv")?.scrollIntoView({ behavior: "smooth", block: "nearest" })); }}
              maintenant={maintenant}
              relief={relief}
              montrerEmploye={vue === "grille"}
              largeurMin={vue === "equipe" && etendueEquipe === "jour" ? 150 : 118}
              onDeplacer={deplacerRdv}
            />
            {!relief && (
              <p style={{ fontSize: 11.5, color: "var(--text-muted)", margin: "8px 2px 0" }}>
                ↕ Glissez un rendez-vous vers une autre heure, un autre jour{vue === "equipe" ? " ou un autre mécanicien" : ""} pour le déplacer (au téléphone : touchez-le d'abord). Un bon facturé ne se déplace plus.
              </p>
            )}
            {rdvSelectionneId && (() => {
              const rdvSelectionne = rendezVous.find((r) => r.id === rdvSelectionneId);
              if (!rdvSelectionne) return null;
              return (
                <div id="detail-rdv" style={{ marginTop: 16, scrollMarginTop: 90 }}>
                  <TitreGroupe couleur="var(--marque, var(--accent))" droite={
                    <button onClick={() => setRdvSelectionneId(null)} aria-label="Fermer" style={{ ...boutonNav, width: 32, height: 32 }}>✕</button>
                  }>
                    Détail du rendez-vous
                  </TitreGroupe>
                  <CarteRendezVous rdv={rdvSelectionne} nomEntreprise={nomEntreprise} onChange={() => router.refresh()} etat={etatRdv(rdvSelectionne, instant)} vr={vr} employes={employes} />
                </div>
              );
            })()}
          </>
        ) : (
          <>
            <div style={{ marginBottom: 14 }}><RubanJours jours={jours} jourActif={jourActif} onChoisir={setJourActif} rdvParJour={rdvParJour} aujourdhui={aujourdhui} /></div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
                <Icone nom="horloge" taille={15} />
                {heuresParJour[jourActif] ? `Ouvert de ${heuresParJour[jourActif].ouverture} à ${heuresParJour[jourActif].fermeture}${dinerDuJour(heuresParJour[jourActif], diner) ? ` · dîner de ${diner.debut} à ${diner.fin}` : ""}` : "Fermé ce jour-là"}
              </p>
              {indisponibles.filter((p) => portionDuJour(p, jourActif)).map((p) => (
                <div key={p.id} style={{ ...styleIndispo, borderRadius: 12, padding: "10px 12px", fontSize: 13 }}>
                  ⛔ {formatPeriode(p)}{p.motif ? ` — ${p.motif}` : ""}
                </div>
              ))}
              {rdvDuJour.length === 0 && <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>Aucun rendez-vous ce jour-là.</p>}
              {rdvDuJour.map((r) => (
                <CarteRendezVous key={r.id} rdv={r} nomEntreprise={nomEntreprise} onChange={() => router.refresh()} etat={etatRdv(r, instant)} vr={vr} employes={employes} />
              ))}
            </div>
          </>
        )}
      </Panneau>

      <SectionIndisponibilites
        indisponibles={indisponibles}
        onChange={() => router.refresh()}
      />

      {annonce && (
        <div role="status" style={{
          position: "fixed", left: "50%", bottom: 20, transform: "translateX(-50%)", zIndex: 60, maxWidth: "calc(100vw - 32px)",
          display: "flex", alignItems: "center", gap: 12, padding: "10px 12px 10px 16px", borderRadius: 12,
          background: "#1b2230", color: "#fff", fontSize: 13.5, fontWeight: 600, boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
        }}>
          <span>✅ {annonce.texte}</span>
          <button onClick={() => deplacerRdv(annonce.rdv, annonce.retour, { forcer: true, annulation: true })} style={{
            border: "none", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontWeight: 800, fontSize: 13, color: "#fff", background: FOND_MARQUE,
          }}>Annuler</button>
          <button onClick={() => setAnnonce(null)} aria-label="Fermer" style={{ border: "none", background: "transparent", color: "#fff", opacity: 0.7, cursor: "pointer", fontSize: 15 }}>✕</button>
        </div>
      )}
    </div>
  );
}

// Ruban des 7 jours de la semaine, avec leur nombre de rendez-vous
function RubanJours({ jours, jourActif, onChoisir, rdvParJour, aujourdhui }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, padding: 4, borderRadius: 12, background: "var(--bg)" }}>
      {jours.map((j) => {
        const actif = j === jourActif;
        const nbRdv = (rdvParJour[j] || []).filter((r) => r.statut !== "ANNULE").length;
        const jourNum = new Date(`${j}T12:00:00`).getDate();
        const estAujourdhui = j === aujourdhui;
        return (
          <button
            key={j}
            onClick={() => onChoisir(j)}
            style={{
              display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "8px 2px", borderRadius: 9, border: "none", cursor: "pointer",
              background: actif ? FOND_MARQUE : "transparent", boxShadow: actif ? "0 3px 8px color-mix(in srgb, var(--marque, var(--accent)) 30%, transparent)" : "none",
              color: actif ? "#fff" : estAujourdhui ? "var(--marque, var(--accent-ombre))" : "var(--text-muted)",
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 600 }}>{JOURS_LABEL[new Date(`${j}T12:00:00`).getDay()]}</span>
            <span style={{ fontSize: 16, fontWeight: 800 }}>{jourNum}</span>
            <span style={{ minHeight: 16, fontSize: 10.5, fontWeight: 700, padding: nbRdv ? "0 6px" : 0, borderRadius: 999, background: nbRdv ? (actif ? "rgba(255,255,255,0.25)" : "color-mix(in srgb, var(--marque, var(--accent)) 18%, transparent)") : "transparent", color: actif ? "#fff" : "var(--marque, var(--accent-ombre))" }}>
              {nbRdv > 0 ? nbRdv : ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// En-tête d'une colonne de jour : « LUN. 30 »
function EnteteJour({ jour }) {
  const d = new Date(`${jour}T12:00:00`);
  const estAujourdhui = jour === jourQuebec(new Date());
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 4, minWidth: 0 }}>
      <span style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", color: estAujourdhui ? "var(--marque, var(--accent-ombre))" : "var(--text-muted)" }}>{JOURS_LABEL[d.getDay()]}.</span>
      {estAujourdhui
        ? <span style={{ fontSize: 12.5, fontWeight: 800, color: "#fff", background: FOND_MARQUE, borderRadius: 999, minWidth: 22, height: 22, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 5px", boxSizing: "border-box", boxShadow: "0 2px 0 rgba(0,0,0,0.2)" }}>{d.getDate()}</span>
        : <span style={{ fontSize: 14, fontWeight: 800 }}>{d.getDate()}</span>}
    </span>
  );
}

// En-tête d'un mécanicien : pastille à ses initiales, à la couleur de son
// rôle (les mêmes que dans Employés), et son prénom
function EnteteEmploye({ employe, grand = false }) {
  const couleur = employe.id ? couleurRole(employe.role) : "#94a3b8";
  const taille = grand ? 26 : 22;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0 }}>
      <span style={{
        flexShrink: 0, width: taille, height: taille, borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center",
        fontSize: grand ? 11 : 10, fontWeight: 800, color: "#fff",
        background: `linear-gradient(160deg, color-mix(in srgb, ${couleur} 60%, #fff), ${couleur})`, boxShadow: `0 2px 0 color-mix(in srgb, ${couleur} 60%, #000)`,
      }}>{employe.id ? initiales(employe.nom) : "?"}</span>
      <span style={{ fontSize: grand ? 13 : 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: employe.id ? "var(--text)" : "var(--text-muted)" }}>
        {employe.id ? employe.nom.trim().split(/\s+/)[0] : employe.nom}
      </span>
      {grand && <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)" }}>· {employe.nb} rdv</span>}
    </span>
  );
}

const boutonNav = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", width: 38, height: 38, borderRadius: 10,
  border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", cursor: "pointer",
};
const legende = { padding: "3px 9px", borderRadius: 999, background: "var(--bg)", whiteSpace: "nowrap" };

function SectionIndisponibilites({ indisponibles, onChange }) {
  const [enCours, setEnCours] = useState(null);

  async function supprimer(id) {
    if (!window.confirm("Retirer cette période indisponible ?")) return;
    setEnCours(id);
    await fetch(`/api/indisponibilites/${id}`, { method: "DELETE" });
    setEnCours(null);
    onChange();
  }

  return (
    <section style={{ marginBottom: 24 }}>
      <TitreGroupe couleur="var(--text-muted)">Périodes indisponibles de la semaine</TitreGroupe>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {indisponibles.map((p) => (
          <div key={p.id} style={{
            display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 14,
            background: "var(--surface)", border: "1px solid var(--border)", opacity: enCours === p.id ? 0.5 : 1,
          }}>
            <span style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 10, ...styleIndispo, border: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icone nom="bloque" taille={18} couleur="var(--text-muted)" />
            </span>
            <span style={{ flex: 1, fontSize: 13.5 }}>
              <span style={{ fontWeight: 700 }}>{formatPeriode(p)}</span>
              {p.motif && <span style={{ color: "var(--text-muted)" }}> — {p.motif}</span>}
            </span>
            <button onClick={() => supprimer(p.id)} disabled={enCours === p.id} aria-label="Retirer" style={{ ...boutonNav, color: "var(--danger)" }}>
              <Icone nom="poubelle" taille={17} />
            </button>
          </div>
        ))}
        {indisponibles.length === 0 && (
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>Aucune cette semaine. Utilise « Indisponibilité » pour bloquer des heures (congé, férié, formation…).</p>
        )}
      </div>
    </section>
  );
}

function FormulaireIndisponibilite({ dateParDefaut, onCree }) {
  const [dateDebut, setDateDebut] = useState(dateParDefaut);
  const [dateFin, setDateFin] = useState(dateParDefaut);
  const [journeeEntiere, setJourneeEntiere] = useState(true);
  const [heureDebut, setHeureDebut] = useState("12:00");
  const [heureFin, setHeureFin] = useState("13:00");
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/indisponibilites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dateDebut, dateFin, journeeEntiere, heureDebut, heureFin, motif }),
    });
    setEnCours(false);
    if (!res.ok) {
      setErreur((await res.json().catch(() => ({}))).erreur || "Erreur lors de l'enregistrement.");
      return;
    }
    onCree();
  }

  return (
    <form onSubmit={enregistrer} style={{ background: "var(--surface)", border: "1px solid var(--accent)", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
        <input type="checkbox" checked={journeeEntiere} onChange={(e) => setJourneeEntiere(e.target.checked)} />
        Journée(s) entière(s)
      </label>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={styleEtiquette}>Du</span>
        <input type="date" max="9999-12-31" required value={dateDebut} onChange={(e) => { setDateDebut(e.target.value); if (e.target.value > dateFin) setDateFin(e.target.value); }} style={styleChamp} />
        {!journeeEntiere && <input type="time" required value={heureDebut} onChange={(e) => setHeureDebut(e.target.value)} style={{ ...styleChamp, width: 100, flex: "none" }} />}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={styleEtiquette}>Au</span>
        <input type="date" max="9999-12-31" required value={dateFin} min={dateDebut} onChange={(e) => setDateFin(e.target.value)} style={styleChamp} />
        {!journeeEntiere && <input type="time" required value={heureFin} onChange={(e) => setHeureFin(e.target.value)} style={{ ...styleChamp, width: 100, flex: "none" }} />}
      </div>
      <input placeholder="Motif (ex : Férié, formation, vacances)" value={motif} onChange={(e) => setMotif(e.target.value)} style={styleChamp} />
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12, margin: 0 }}>{erreur}</p>}
      <button type="submit" disabled={enCours} style={{ padding: 11, borderRadius: 12, fontSize: 14, fontWeight: 700, border: "none", cursor: "pointer", background: "var(--accent)", color: "#221f18" }}>
        {enCours ? "Enregistrement…" : "Bloquer cette période"}
      </button>
    </form>
  );
}

// Grille du calendrier, en relief : une colonne par jour (vue Semaine), par
// mécanicien (vue Par mécanicien, un jour) ou par mécanicien et par jour
// (Par mécanicien, semaine). groupes : [{ cle, entete, colonnes: [{ cle,
// jour, employeId (undefined : tous), entete }] }]
function GrilleCalendrier({ groupes, rdvParJour, indisponibles, heuresParJour, diner = null, couleursMotifs, rdvSelectionneId, onSelectionner, maintenant, relief, montrerEmploye, largeurMin = 110, onDeplacer = null }) {
  // La grille couvre au moins 7h–19h, élargie si l'atelier ouvre plus tôt ou ferme plus tard.
  const plages = Object.values(heuresParJour).filter(Boolean);
  const debutGrille = Math.min(DEBUT_GRILLE, ...plages.map((h) => Math.floor(heureDecimale(h.ouverture))));
  const finGrille = Math.max(FIN_GRILLE, ...plages.map((h) => Math.ceil(heureDecimale(h.fermeture))));
  const heures = Array.from({ length: finGrille - debutGrille }, (_, i) => debutGrille + i);
  const hauteurTotale = heures.length * HAUTEUR_HEURE;
  const avecGroupes = groupes.some((g) => g.entete);
  const hauteurEntete = (avecGroupes ? HAUTEUR_GROUPE : 0) + HAUTEUR_COLONNE;
  const aujourdhui = jourQuebec(new Date());

  const positionPourDate = (date) => Math.max(0, (heureQuebec(new Date(date)) - debutGrille) * HAUTEUR_HEURE);
  // Bande [début, fin] en heures décimales, bornée à la grille, en px.
  function bande(debut, fin) {
    const d = Math.max(debut, debutGrille);
    const f = Math.min(fin, finGrille);
    return f > d ? { top: (d - debutGrille) * HAUTEUR_HEURE, height: (f - d) * HAUTEUR_HEURE } : null;
  }

  // Glisser-déposer : on attrape un bloc (à la souris tout de suite, au
  // toucher le bloc choisi seulement — un premier toucher le choisit), on le
  // lâche dans un autre jour, une autre heure ou la colonne d'un autre
  // mécanicien ; heure arrondie au quart d'heure. Pas en vue 3D (la
  // perspective fausse la position du pointeur), ni pour un bon facturé.
  const [glisse, setGlisse] = useState(null); // { rdvId, cible: { jour, employeId, heure } | null }
  const glisseRef = useRef(null);
  const finGlisse = useRef(0); // instant du dernier dépôt, pour ignorer le clic qui le suit
  const defilementRef = useRef(null);
  const glisserPermis = !!onDeplacer && !relief;

  function commencerGlisse(e, r, selectionne) {
    if (!glisserPermis || e.button !== 0 || !rdvDeplacable(r)) return;
    if (e.pointerType !== "mouse" && !selectionne) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const g = { rdv: r, x0: e.clientX, y0: e.clientY, decalage: e.clientY - rect.top, actif: false, cible: null, pointerId: e.pointerId };
    glisseRef.current = g;
    const nettoyer = () => {
      window.removeEventListener("pointermove", bouger);
      window.removeEventListener("pointerup", lacher);
      window.removeEventListener("pointercancel", annuler);
      window.removeEventListener("keydown", touche);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
    function bouger(ev) {
      if (glisseRef.current !== g || ev.pointerId !== g.pointerId) return;
      if (!g.actif) {
        if (Math.hypot(ev.clientX - g.x0, ev.clientY - g.y0) < 5) return;
        g.actif = true;
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
      }
      ev.preventDefault();
      const col = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.dataset?.colJour);
      let cible = null;
      if (col) {
        const rc = col.getBoundingClientRect();
        const heure = heureDepot({ y: ev.clientY - rc.top - g.decalage, debutGrille, finGrille, hauteurHeure: HAUTEUR_HEURE, dureeMinutes: g.rdv.dureeMinutes });
        const emp = col.dataset.colEmploye;
        cible = { jour: col.dataset.colJour, employeId: emp === "*" ? undefined : emp || null, heure };
      }
      g.cible = cible;
      setGlisse({ rdvId: g.rdv.id, cible });
      // Défilement près des bords : la page en hauteur, la grille en largeur
      if (ev.clientY < 60) window.scrollBy(0, -16);
      else if (ev.clientY > window.innerHeight - 60) window.scrollBy(0, 16);
      const boite = defilementRef.current;
      if (boite) {
        const rb = boite.getBoundingClientRect();
        if (ev.clientX < rb.left + 70) boite.scrollLeft -= 16;
        else if (ev.clientX > rb.right - 40) boite.scrollLeft += 16;
      }
    }
    function terminer(deposer) {
      if (glisseRef.current !== g) return;
      nettoyer();
      glisseRef.current = null;
      setGlisse(null);
      if (!g.actif) return;
      finGlisse.current = Date.now();
      if (deposer && g.cible) onDeplacer(g.rdv, g.cible);
    }
    function lacher(ev) { if (ev.pointerId === g.pointerId) terminer(true); }
    function annuler(ev) { if (ev.pointerId === g.pointerId) terminer(false); }
    function touche(ev) { if (ev.key === "Escape") terminer(false); }
    window.addEventListener("pointermove", bouger, { passive: false });
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", annuler);
    window.addEventListener("keydown", touche);
  }
  const rdvGlisse = glisse && Object.values(rdvParJour).flat().find((r) => r.id === glisse.rdvId);

  return (
    <div style={{ perspective: relief ? 1800 : "none", perspectiveOrigin: "50% 0%" }}>
      <div style={{
        transform: relief ? "rotateX(13deg) rotateY(-3deg) scale(0.97)" : "none", transformOrigin: "50% 0%", transition: "transform .5s ease",
        borderRadius: 16, padding: 6,
        background: "linear-gradient(180deg, color-mix(in srgb, var(--marque, var(--accent)) 22%, #2b3442), #1b2230)",
        boxShadow: relief
          ? "0 2px 0 rgba(255,255,255,0.12) inset, 0 30px 50px -18px rgba(0,0,0,0.55), 0 12px 0 -4px rgba(0,0,0,0.25)"
          : "0 2px 0 rgba(255,255,255,0.12) inset, 0 10px 24px -10px rgba(0,0,0,0.4)",
      }}>
        <div ref={defilementRef} style={{ display: "flex", borderRadius: 11, overflowX: "auto", background: "var(--surface)", boxShadow: "inset 0 2px 6px rgba(0,0,0,0.18)" }}>
          {/* Colonne des heures, collée à gauche pendant le défilement */}
          <div style={{ width: 48, flexShrink: 0, position: "sticky", left: 0, zIndex: 5, background: "var(--surface-alt)", borderRight: "1px solid var(--border)", boxShadow: "3px 0 6px -3px rgba(0,0,0,0.18)" }}>
            <div style={{ height: hauteurEntete, borderBottom: "1px solid var(--border)", boxSizing: "border-box" }} />
            {heures.map((h) => (
              <div key={h} style={{ height: HAUTEUR_HEURE, borderBottom: "1px solid var(--border)", boxSizing: "border-box", paddingRight: 6, textAlign: "right", color: "var(--text-muted)", position: "relative" }}>
                <span style={{ fontSize: 14, fontWeight: 800, color: "var(--text)" }}>{String(h).padStart(2, "0")}</span>
                <sup style={{ fontSize: 8.5, fontWeight: 700 }}>00</sup>
                <span style={{ position: "absolute", right: 6, top: HAUTEUR_HEURE / 2 - 6, fontSize: 9 }}>30</span>
              </div>
            ))}
          </div>

          {groupes.map((g, gi) => (
            <div key={g.cle} style={{ display: "flex", flexDirection: "column", flex: `${g.colonnes.length} 1 0`, minWidth: g.colonnes.length * largeurMin, borderLeft: gi ? "3px solid color-mix(in srgb, var(--marque, var(--accent)) 35%, var(--border))" : "none" }}>
              {avecGroupes && (
                <div style={{ height: HAUTEUR_GROUPE, boxSizing: "border-box", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "var(--surface-alt)", position: "sticky", top: 0 }}>
                  {g.entete}
                </div>
              )}
              <div style={{ display: "flex", flex: 1 }}>
                {g.colonnes.map((c) => {
                  const rdvsJour = (rdvParJour[c.jour] || []).filter((r) => r.statut !== "ANNULE");
                  const rdvs = c.employeId === undefined ? rdvsJour : rdvsJour.filter((r) => (r.employeId || null) === c.employeId);
                  const disposition = disposerColonnes(rdvs);
                  const estAujourdhui = c.jour === aujourdhui;
                  const occupation = occupationJour(rdvs, heuresParJour[c.jour], diner);
                  const pauseDiner = dinerDuJour(heuresParJour[c.jour], diner);
                  const bandeDiner = pauseDiner && bande(pauseDiner.debut, pauseDiner.fin);
                  const couleurOcc = occupation >= 90 ? "#e5484d" : occupation >= 70 ? "#d08a12" : "var(--success)";
                  return (
                    <div key={c.cle} style={{ flex: "1 1 0", minWidth: largeurMin, borderRight: "1px solid var(--border)", position: "relative" }}>
                      <div style={{
                        height: HAUTEUR_COLONNE, boxSizing: "border-box", padding: "5px 6px 6px", display: "flex", flexDirection: "column", justifyContent: "space-between",
                        borderBottom: estAujourdhui ? "2px solid var(--marque, var(--accent))" : "1px solid var(--border)",
                        background: estAujourdhui
                          ? "linear-gradient(180deg, color-mix(in srgb, var(--marque, var(--accent)) 22%, var(--surface)), color-mix(in srgb, var(--marque, var(--accent)) 8%, var(--surface)))"
                          : "linear-gradient(180deg, var(--surface), var(--surface-alt))",
                      }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4, minWidth: 0 }}>
                          {c.entete}
                          <span title={`${rdvs.length} rendez-vous`} style={{ flexShrink: 0, fontSize: 10.5, fontWeight: 800, minWidth: 20, height: 18, padding: "0 5px", borderRadius: 999, boxSizing: "border-box", display: "inline-flex", alignItems: "center", justifyContent: "center", background: rdvs.length ? FOND_MARQUE : "var(--bg)", color: rdvs.length ? "#fff" : "var(--text-muted)" }}>{rdvs.length}</span>
                        </div>
                        {heuresParJour[c.jour] ? (
                          <div title={`${occupation} % des heures d'ouverture réservées`} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                            <span style={{ flex: 1, height: 5, borderRadius: 999, background: "var(--bg)", overflow: "hidden", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.2)" }}>
                              <span style={{ display: "block", width: `${Math.min(100, occupation)}%`, height: "100%", background: couleurOcc, borderRadius: 999 }} />
                            </span>
                            <span style={{ fontSize: 9.5, fontWeight: 700, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{occupation} %</span>
                          </div>
                        ) : <span style={{ fontSize: 9.5, color: "var(--text-muted)" }}>Fermé</span>}
                      </div>
                      <div data-col-jour={c.jour} data-col-employe={c.employeId === undefined ? "*" : c.employeId || ""} style={{ position: "relative", height: hauteurTotale, background: estAujourdhui ? "color-mix(in srgb, var(--marque, var(--accent)) 4%, transparent)" : "transparent" }}>
                        {heures.map((h, i) => (
                          <div key={h}>
                            <div style={{ position: "absolute", top: i * HAUTEUR_HEURE, left: 0, right: 0, borderBottom: "1px solid var(--border)" }} />
                            <div style={{ position: "absolute", top: i * HAUTEUR_HEURE + HAUTEUR_HEURE / 2, left: 0, right: 0, borderBottom: "1px dashed color-mix(in srgb, var(--border) 60%, transparent)" }} />
                          </div>
                        ))}
                        {/* Heures de fermeture — grisées */}
                        {(heuresParJour[c.jour]
                          ? [bande(0, heureDecimale(heuresParJour[c.jour].ouverture)), bande(heureDecimale(heuresParJour[c.jour].fermeture), 24)]
                          : [bande(0, 24)]
                        ).filter(Boolean).map((b, i) => (
                          <div key={`ferme-${i}`} style={{ position: "absolute", left: 0, right: 0, ...b, background: "rgba(128,128,128,0.2)", pointerEvents: "none" }} />
                        ))}
                        {/* Dîner : bande hachurée des jours ouverts, sous les rendez-vous */}
                        {bandeDiner && (
                          <div aria-hidden="true" style={{
                            position: "absolute", left: 0, right: 0, ...bandeDiner, pointerEvents: "none",
                            background: "repeating-linear-gradient(135deg, color-mix(in srgb, var(--text-muted) 22%, transparent) 0 5px, color-mix(in srgb, var(--text-muted) 10%, transparent) 5px 10px)",
                            borderTop: "1px solid color-mix(in srgb, var(--text-muted) 35%, transparent)", borderBottom: "1px solid color-mix(in srgb, var(--text-muted) 35%, transparent)",
                            boxShadow: "inset 0 2px 4px rgba(0,0,0,0.08)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                          }}>
                            <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: "var(--text-muted)", background: "var(--surface)", padding: "1px 8px", borderRadius: 999, boxShadow: "0 1px 2px rgba(0,0,0,0.12)" }}>🍽 Dîner</span>
                          </div>
                        )}
                        {/* Périodes indisponibles */}
                        {indisponibles.map((p) => {
                          const portion = portionDuJour(p, c.jour);
                          const b = portion && bande(portion.debut, portion.fin);
                          if (!b) return null;
                          return (
                            <div key={p.id} title={p.motif || "Indisponible"} style={{ position: "absolute", left: 0, right: 0, ...b, ...styleIndispo, borderRadius: 0, padding: "3px 5px", overflow: "hidden", fontSize: 10, fontWeight: 700, textAlign: "center", pointerEvents: "none" }}>
                              ⛔ {p.motif || "Indisponible"}
                            </div>
                          );
                        })}
                        {/* Maintenant : une ligne dans la colonne d'aujourd'hui */}
                        {estAujourdhui && maintenant && (() => {
                          const h = heureQuebec(maintenant);
                          if (h < debutGrille || h > finGrille) return null;
                          return (
                            <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: (h - debutGrille) * HAUTEUR_HEURE, height: 0, borderTop: "2px solid #e5484d", boxShadow: "0 0 6px rgba(229,72,77,0.7)", zIndex: 4, pointerEvents: "none" }}>
                              <span style={{ position: "absolute", left: -5, top: -6, width: 10, height: 10, borderRadius: 999, background: "#e5484d" }} />
                            </div>
                          );
                        })()}
                        {rdvs.map((r) => (
                          <BlocRendezVous
                            key={r.id} rdv={r} top={positionPourDate(r.date)} disposition={disposition[r.id]}
                            couleur={couleursMotifs.get(motifCourt(r.motif)) || "var(--accent)"}
                            selectionne={rdvSelectionneId === r.id} montrerEmploye={montrerEmploye}
                            deplacable={glisserPermis && rdvDeplacable(r)} enGlisse={glisse?.rdvId === r.id}
                            onPointerDown={(e) => commencerGlisse(e, r, rdvSelectionneId === r.id)}
                            onClick={() => { if (Date.now() - finGlisse.current < 400) return; onSelectionner(rdvSelectionneId === r.id ? null : r.id); }}
                          />
                        ))}
                        {/* Où le rendez-vous tombera si on le lâche ici */}
                        {rdvGlisse && glisse.cible && glisse.cible.jour === c.jour && glisse.cible.employeId === c.employeId && (() => {
                          const h = glisse.cible.heure;
                          const fin = h + (rdvGlisse.dureeMinutes || 60) / 60;
                          return (
                            <div aria-hidden="true" style={{
                              position: "absolute", top: (h - debutGrille) * HAUTEUR_HEURE, height: Math.max(24, (fin - h) * HAUTEUR_HEURE - 3), left: 3, right: 5,
                              borderRadius: 7, border: "2px dashed var(--marque, var(--accent))", boxSizing: "border-box",
                              background: "color-mix(in srgb, var(--marque, var(--accent)) 16%, var(--surface))",
                              boxShadow: "0 10px 22px rgba(0,0,0,0.28)", zIndex: 6, pointerEvents: "none",
                              display: "flex", flexDirection: "column", gap: 2, padding: "3px 6px", overflow: "hidden",
                            }}>
                              <span style={{ alignSelf: "flex-start", fontSize: 10.5, fontWeight: 800, color: "#fff", background: FOND_MARQUE, borderRadius: 5, padding: "1px 6px", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                {libelleHeure(h)} – {libelleHeure(fin)}
                              </span>
                              <span style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{rdvGlisse.clientNom}</span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Un rendez-vous dans la grille : bloc en relief (biseau, tranche et ombre
// portée), à la couleur de son service, avec le maximum de renseignements
// selon sa hauteur — heure de début et de fin, client, n° de bon et où il
// en est, service, véhicule et plaque, tâches, téléphone, employé assigné,
// chrono en marche.
function BlocRendezVous({ rdv: r, top, disposition, couleur, selectionne, montrerEmploye, deplacable = false, enGlisse = false, onPointerDown, onClick }) {
  const [survol, setSurvol] = useState(false);
  const hauteur = Math.max(24, (r.dureeMinutes / 60) * HAUTEUR_HEURE - 3);
  const { col, nbCols } = disposition;
  const source = infosSource(r);
  const etat = etatBonRdv(r);
  const v = r.bon?.vehicule;
  const vehicule = v ? [v.annee, v.marque, v.modele].filter(Boolean).join(" ") : r.vehiculeInfo;
  const plaque = v?.plaque;
  const taches = r.bon?.taches?.length ? r.bon.taches : r.taches || [];
  const telephone = r.clientTelephone;
  const chronos = r.bon?.chronos || [];
  const sombre = `color-mix(in srgb, ${couleur} 62%, #000)`;
  const leve = survol || selectionne;
  // Lignes selon la place disponible (environ 13 px chacune)
  const lignes = Math.floor((hauteur - 8) / 13);
  const etroit = nbCols > 2;
  const titre = [
    plageRdv(r.date, r.dureeMinutes), r.clientNom, r.bon?.numero && `Bon ${r.bon.numero} — ${etat.libelle}`,
    motifCourt(r.motif), vehicule && `${vehicule}${plaque ? ` · ${plaque}` : ""}`, telephone,
    r.employe && `Assigné à ${r.employe.nom}`, chronos.length && `🔧 ${chronos.join(", ")} au travail`,
    taches.length && `Tâches : ${taches.join(" · ")}`, source.titre, r.pieceJointe && "📎 Pièce jointe", r.note,
  ].filter(Boolean).join("\n");
  return (
    <button
      type="button" title={deplacable ? `${titre}\n\n↕ Glisser pour déplacer${selectionne ? "" : " (au toucher : choisir d'abord)"}` : titre} onClick={onClick}
      onPointerDown={onPointerDown}
      onMouseEnter={() => setSurvol(true)} onMouseLeave={() => setSurvol(false)}
      style={{
        position: "absolute", top, height: hauteur,
        left: `calc(${(col / nbCols) * 100}% + 3px)`, width: `calc(${100 / nbCols}% - 8px)`,
        padding: 0, overflow: "hidden", cursor: deplacable ? "grab" : "pointer", textAlign: "left", fontFamily: "inherit",
        // Au toucher, le bloc choisi se glisse au lieu de faire défiler la page
        touchAction: deplacable && selectionne ? "none" : "auto",
        opacity: enGlisse ? 0.35 : 1,
        borderRadius: 7, border: `1px solid ${sombre}`,
        background: `linear-gradient(165deg, color-mix(in srgb, ${couleur} 55%, #fff) 0%, ${couleur} 45%, color-mix(in srgb, ${couleur} 85%, #000) 100%)`,
        transform: leve ? "translate(-2px, -3px)" : "none", transition: "transform .15s ease, box-shadow .15s ease",
        boxShadow: [
          "inset 0 1px 0 rgba(255,255,255,0.55)", "inset 0 -2px 0 rgba(0,0,0,0.18)",
          // Tranche du bloc (extrusion vers le bas à droite) puis ombre portée
          `1px 1px 0 ${sombre}`, `2px 2px 0 ${sombre}`, `3px 3px 0 ${sombre}`, leve ? `4px 4px 0 ${sombre}, 5px 5px 0 ${sombre}` : null,
          leve ? "8px 12px 18px rgba(0,0,0,0.35)" : "5px 6px 10px rgba(0,0,0,0.25)",
        ].filter(Boolean).join(", "),
        outline: selectionne ? "2px solid var(--text)" : "none", outlineOffset: 2,
        zIndex: leve ? 3 : 1, color: "#fff",
      }}
    >
      {/* Bande de l'état du bon */}
      <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: etat.couleur, boxShadow: "1px 0 0 rgba(255,255,255,0.4)" }} />
      <span style={{ display: "flex", flexDirection: "column", gap: 1, padding: "3px 4px 3px 8px", height: "100%", boxSizing: "border-box", textShadow: "0 1px 1px rgba(0,0,0,0.45)", lineHeight: 1.18 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 9.5, fontWeight: 700, opacity: 0.95, whiteSpace: "nowrap", overflow: "hidden" }}>
          {chronos.length > 0 && <span className="pastille-pulse" style={{ width: 7, height: 7, borderRadius: 999, background: "#3ee07a", boxShadow: "0 0 0 2px rgba(62,224,122,0.35)", flexShrink: 0 }} />}
          <span style={{ fontVariantNumeric: "tabular-nums" }}>{etroit ? heureRdv(r.date) : plageRdv(r.date, r.dureeMinutes)}</span>
          {!etroit && <span style={{ marginLeft: "auto", display: "inline-flex", gap: 2 }}>{r.pieceJointe && "📎"}{source.icone}</span>}
        </span>
        <span style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {r.clientNom}{r.bon?.numero && !etroit ? ` (${r.bon.numero})` : ""}
        </span>
        {lignes >= 3 && (
          <span style={{ display: "flex", gap: 3, overflow: "hidden" }}>
            <span style={{ fontSize: 8.5, fontWeight: 800, textTransform: "uppercase", whiteSpace: "nowrap", padding: "1px 5px", borderRadius: 4, background: etat.couleur, color: "#fff", textShadow: "none", boxShadow: "0 1px 0 rgba(0,0,0,0.25)" }}>{etat.libelle}</span>
            {montrerEmploye && r.employe && (
              <span title={r.employe.nom} style={{ fontSize: 8.5, fontWeight: 800, padding: "1px 5px", borderRadius: 4, background: "rgba(255,255,255,0.92)", color: couleurRole(r.employe.role), textShadow: "none" }}>{initiales(r.employe.nom)}</span>
            )}
          </span>
        )}
        {lignes >= 4 && <span style={{ fontSize: 10, fontWeight: 600, textTransform: "uppercase", opacity: 0.95, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{motifCourt(r.motif)}</span>}
        {lignes >= 5 && vehicule && <span style={{ fontSize: 10, opacity: 0.9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>🚗 {vehicule}{plaque ? ` · ${plaque}` : ""}</span>}
        {lignes >= 6 && chronos.length > 0 && <span style={{ fontSize: 10, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>🔧 {chronos.join(", ")} au travail</span>}
        {lignes >= 7 && taches.slice(0, Math.max(0, lignes - 7)).map((t, i) => (
          <span key={i} style={{ fontSize: 9.5, opacity: 0.88, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>• {t}</span>
        ))}
        {lignes >= 7 && telephone && <span style={{ fontSize: 9.5, opacity: 0.85, marginTop: "auto", whiteSpace: "nowrap" }}>📞 {telephone}</span>}
      </span>
    </button>
  );
}

function CarteRendezVous({ rdv, onChange, compact, nomEntreprise, etat = "A_VENIR", vr = false, employes = [] }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  const heure = new Date(rdv.date).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" });
  const annule = rdv.statut === "ANNULE";
  const converti = !!rdv.bonId;

  async function annuler() {
    if (!window.confirm("Annuler ce rendez-vous ?")) return;
    setEnCours(true);
    await fetch(`/api/rendezvous/${rdv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut: "ANNULE" }),
    });
    setEnCours(false);
    onChange();
  }

  // Assigner (ou retirer) un mécanicien : sa colonne dans la vue Par mécanicien
  async function assigner(employeId) {
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/rendezvous/${rdv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeId: employeId || null }),
    });
    setEnCours(false);
    if (!res.ok) { setErreur((await res.json().catch(() => ({}))).erreur || "Erreur."); return; }
    onChange();
  }

  async function supprimer() {
    if (!window.confirm("Supprimer définitivement ce rendez-vous ?")) return;
    setEnCours(true);
    await fetch(`/api/rendezvous/${rdv.id}`, { method: "DELETE" });
    setEnCours(false);
    onChange();
  }

  async function convertir(confirmerBonNonFacture = false) {
    if (!confirmerBonNonFacture && !window.confirm(`Créer un bon de travail pour ce rendez-vous ?`)) return;
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/rendezvous/${rdv.id}/convertir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmerBonNonFacture }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      // Le client a déjà un bon non facturé : continuer ou non
      if (data.bonNonFacture) {
        if (window.confirm(`${data.erreur}\n\n${QUESTION_BON_NON_FACTURE}`)) return convertir(true);
        return;
      }
      setErreur(data.erreur || "Erreur.");
      return;
    }
    const { bonId } = await res.json();
    router.push(`/bons/${bonId}`);
  }

  const teinte = COULEURS_ETAT[etat] || "var(--accent)";
  const source = infosSource(rdv);
  return (
    <div id={`rdv-${rdv.id}`} style={{
      position: "relative", overflow: "hidden", border: "1px solid var(--border)", borderRadius: 16, scrollMarginTop: 90,
      background: `linear-gradient(110deg, color-mix(in srgb, ${teinte} 8%, var(--surface)), var(--surface) 60%)`,
      padding: "14px 16px 14px 20px", opacity: annule ? 0.6 : 1, boxShadow: compact ? "0 6px 16px rgba(0,0,0,0.5)" : "none",
    }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: teinte }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          {rdv.bon?.vehiculeId && <TuileVehicule cle={rdv.bon.vehiculeId} vr={vr} taille={40} />}
          <span style={{ fontSize: 18, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{heure}</span>
          {etat === "ATTENDU" && <Pastille couleur="#b0700a" fond="rgba(224,165,38,0.16)">Attendu</Pastille>}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span title={source.titre} style={{ fontSize: 11.5, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: "var(--bg)", color: "var(--text-muted)" }}>
            {source.icone} {source.label}
          </span>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{rdv.dureeMinutes} min</span>
        </span>
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>{rdv.clientNom}</div>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{plageRdv(rdv.date, rdv.dureeMinutes)}</div>
      {rdv.bon && (() => {
        const e = etatBonRdv(rdv);
        const v = rdv.bon.vehicule;
        return (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 6, fontSize: 12.5 }}>
            <Pastille couleur="#fff" fond={e.couleur}>Bon {rdv.bon.numero} · {e.libelle}</Pastille>
            {rdv.bon.chronos?.length > 0 && <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 700, color: "var(--success)" }}><span className="pastille-pulse" style={{ width: 8, height: 8, borderRadius: 999, background: "#3ee07a" }} />{rdv.bon.chronos.join(", ")} au travail</span>}
            {rdv.bon.facture && rdv.bon.facture.statut !== "ANNULEE" && <span style={{ color: "var(--text-muted)" }}>Facture {rdv.bon.facture.numero} · {rdv.bon.facture.totalFacture.toLocaleString("fr-CA", { style: "currency", currency: "CAD" })}</span>}
            {v?.plaque && <span style={{ color: "var(--text-muted)" }}>Plaque {v.plaque}</span>}
            {rdv.bon.kilometrage != null && <span style={{ color: "var(--text-muted)" }}>{rdv.bon.kilometrage.toLocaleString("fr-CA")} km</span>}
          </div>
        );
      })()}
      {rdv.vehiculeInfo && <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{rdv.vehiculeInfo}</div>}
      {rdv.note && <div style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>{rdv.note}</div>}
      <div style={{ fontSize: 14, marginTop: 6 }}>{rdv.motif}</div>
      {rdv.bon?.taches?.length > 0 && (
        <ul style={{ fontSize: 13, margin: "2px 0 0", paddingLeft: 18 }}>
          {rdv.bon.taches.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      )}
      {!rdv.bon?.taches?.length && rdv.taches?.length > 0 && (
        <ul style={{ fontSize: 13, margin: "2px 0 0", paddingLeft: 18 }}>
          {rdv.taches.map((t, i) => <li key={i}>{t}</li>)}
        </ul>
      )}
      {rdv.fichiers?.length > 0 ? (
        <FichiersRendezVous fichiers={rdv.fichiers} style={{ marginTop: 6 }} />
      ) : rdv.pieceJointe && (
        // Fichier gardé par le site seulement (réservation d'avant le transfert
        // des fichiers, ou transfert échoué) ou déjà effacé après 12 mois
        <div style={{ fontSize: 13, marginTop: 4 }}>
          📎 {rdv.piecesJointes?.length ? rdv.piecesJointes.join(", ") : "Pièce jointe"} <span style={{ color: "var(--text-muted)" }}>— voir le courriel de confirmation</span>
        </div>
      )}
      {(rdv.clientTelephone || rdv.clientAdresse || rdv.clientVille) && (
        <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 6 }}>
          {[rdv.clientTelephone, [rdv.clientAdresse, [rdv.clientVille, rdv.clientCodePostal].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
        </div>
      )}

      {!annule && employes.length > 0 && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 13 }}>
          <span style={{ fontWeight: 700, color: "var(--text-muted)" }}>Assigné à</span>
          <select value={rdv.employeId || ""} disabled={enCours} onChange={(e) => assigner(e.target.value)} style={{ ...styleChamp, flex: "0 1 220px" }}>
            <option value="">— Non assigné —</option>
            {employes.map((e) => <option key={e.id} value={e.id}>{e.nom}{e.role === "MECANICIEN" ? "" : ` (${libelleRoleCourt(e.role)})`}</option>)}
          </select>
        </label>
      )}

      {erreur && <p style={{ fontSize: 12, color: "var(--danger)", marginTop: 6 }}>{erreur}</p>}

      {converti ? (
        <Link href={`/bons/${rdv.bonId}`} style={{ display: "inline-flex", alignItems: "center", gap: 4, marginTop: 10, fontSize: 13, fontWeight: 700, color: "var(--success)", textDecoration: "none" }}>
          {rdv.source === "BON" ? "Voir le bon de travail" : "Transformé en bon de travail"} <Icone nom="chevron" taille={15} />
        </Link>
      ) : annule ? (
        <div style={{ marginTop: 10 }}><Pastille couleur="var(--danger)" fond="var(--danger-fond)">Annulé</Pastille></div>
      ) : (
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button onClick={() => convertir()} disabled={enCours} style={{ ...boutonAction, background: FOND_MARQUE, borderColor: "transparent", color: "#fff" }}>
            <Icone nom="presse" taille={16} /> Créer le bon
          </button>
          {/* Rappel par texto, sans abonnement (lib/textos.js) */}
          <BoutonTexto
            telephone={rdv.clientTelephone || rdv.client?.telephone}
            message={MESSAGES_TEXTO.rappelRendezVous({ nom: rdv.clientNom, quand: quandRendezVous(rdv.date), nomEntreprise })}
            libelle="💬 Rappel" style={boutonAction} type="RAPPEL_RDV" rendezVousId={rdv.id} clientId={rdv.clientId || undefined} title="Texto de rappel au client — ouvre Messages avec le message déjà écrit"
          />
          <button onClick={annuler} disabled={enCours} style={boutonAction}>
            Annuler
          </button>
          <button onClick={supprimer} disabled={enCours} aria-label="Supprimer" style={{ ...boutonAction, color: "var(--danger)" }}>
            <Icone nom="poubelle" taille={16} />
          </button>
        </div>
      )}
    </div>
  );
}

const boutonAction = {
  display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, padding: "8px 14px", borderRadius: 10,
  border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", cursor: "pointer",
};

// Hachures grises, utilisées pour les périodes indisponibles dans la grille et les listes.
const styleIndispo = {
  background: "repeating-linear-gradient(45deg, rgba(128,128,128,0.22) 0 6px, rgba(128,128,128,0.08) 6px 12px)",
  border: "1px dashed var(--border)",
  color: "var(--text-muted)",
};

const styleEtiquette = { fontSize: 12, color: "var(--text-muted)", width: 22 };

const styleChamp = {
  flex: 1, minWidth: 0, padding: "8px 9px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 13, boxSizing: "border-box",
};
