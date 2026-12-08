"use client";

// Productivité par employés — rapport journalier (module Productivité) : en
// tête, le tableau de production de l'atelier (TableauProduction.js) ; la
// barre du jour, les poinçons oubliés, les chiffres de l'équipe, puis une
// carte par employé : sa journée répartie (bons, tâches internes, non
// poinçonné), son coût, son revenu, sa marge, sa frise et ses poinçons.
// Calculs : lib/productiviteVisuel.js.

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { Icone, CarteChiffre, BoutonContour, TitreGroupe, Avatar } from "../../components/StyleSection";
import HeroRue from "../../components/HeroRue";
import TableauProduction from "./TableauProduction";
import { couleurRole } from "@/lib/equipeVisuel";
import { statsEmploye, resumeEquipe, repartitionJour, phraseProductivite, jourLisible, COULEURS_RATIO, COULEURS_REPARTITION } from "@/lib/productiviteVisuel";

const ROLES = { MECANICIEN: "Mécanicien", SECRETAIRE: "Secrétaire", GERANT: "Gérant", NIVEAU4: "Niveau 4", DEVELOPPEUR: "Développeur" };
const LIBELLES_REPARTITION = { BONS: "Sur les bons", INTERNES: "Tâches internes", NON_POINCONNE: "Non poinçonné" };

function fmtHeures(h) {
  const heures = Math.floor(h);
  const min = Math.round((h - heures) * 60);
  return `${heures}h${String(min).padStart(2, "0")}`;
}

// Construit une couleur par bon, une seule fois pour toute la page — en
// utilisant l'angle d'or (137.5°) pour garantir que deux bons différents
// affichés le même jour ont toujours des couleurs bien distinctes (plutôt
// que de compter sur le hasard d'un calcul indépendant par bon, qui peut
// donner des teintes presque identiques par coïncidence).
function construireCarteCouleurs(parMecanicien) {
  const toutes = parMecanicien
    .flatMap((m) => m.entrees)
    .sort((a, b) => new Date(a.debut) - new Date(b.debut));
  const carte = new Map();
  let index = 0;
  for (const e of toutes) {
    const num = e.probleme.bon.numero;
    if (!carte.has(num)) {
      const teinte = (index * 137.508) % 360;
      carte.set(num, `hsl(${teinte}, 65%, 55%)`);
      index++;
    }
  }
  return carte;
}

function numeroTache(entree) {
  return entree.probleme.bon.problemes.findIndex((p) => p.id === entree.probleme.id) + 1;
}

// Échelle de la frise : 7h à 19h, élargie au besoin pour couvrir les heures
// d'ouverture du jour.
const DEBUT_ECHELLE = 7;
const FIN_ECHELLE = 19;

function FriseHoraire({ entrees, entreesInternes, couleurs, heuresOuverture }) {
  const debutEchelle = Math.min(DEBUT_ECHELLE, heuresOuverture ? Math.floor(heuresOuverture.debut) : DEBUT_ECHELLE);
  const finEchelle = Math.max(FIN_ECHELLE, heuresOuverture ? Math.ceil(heuresOuverture.fin) : FIN_ECHELLE);
  const portee = finEchelle - debutEchelle;
  const pourcentage = (h) => Math.min(100, Math.max(0, ((h - debutEchelle) / portee) * 100));
  const pourcentagePourHeure = (date) => pourcentage(date.getHours() + date.getMinutes() / 60);
  const heures = Array.from({ length: portee + 1 }, (_, i) => debutEchelle + i);

  const bonsUniques = [];
  const vus = new Set();
  for (const e of entrees) {
    const num = e.probleme.bon.numero;
    if (!vus.has(num)) {
      vus.add(num);
      bonsUniques.push({ numero: num, client: e.probleme.bon.client.nom });
    }
  }
  const COULEUR_INTERNE = "#5c584f";

  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ position: "relative", height: 32, background: "var(--bg)", borderRadius: 6, overflow: "hidden" }}>
        {heures.map((h) => (
          <div key={h} style={{ position: "absolute", left: `${pourcentage(h)}%`, top: 0, bottom: 0, width: 1, background: "var(--border)" }} />
        ))}
        {entrees.map((e) => {
          const debut = new Date(e.debut);
          const fin = e.fin ? new Date(e.fin) : new Date();
          const gauche = pourcentagePourHeure(debut);
          const droite = pourcentagePourHeure(fin);
          return (
            <div
              key={e.id}
              title={`#${e.probleme.bon.numero} — ${numeroTache(e)}. ${e.probleme.description}`}
              style={{
                position: "absolute", left: `${gauche}%`, width: `${Math.max(droite - gauche, 0.5)}%`,
                top: 3, bottom: 3, background: couleurs.get(e.probleme.bon.numero), borderRadius: 3,
              }}
            />
          );
        })}
        {(entreesInternes || []).map((e) => {
          const debut = new Date(e.debut);
          const fin = e.fin ? new Date(e.fin) : new Date();
          const gauche = pourcentagePourHeure(debut);
          const droite = pourcentagePourHeure(fin);
          return (
            <div
              key={e.id}
              title={`🛠️ ${e.tacheInterne.nom} (interne)`}
              style={{
                position: "absolute", left: `${gauche}%`, width: `${Math.max(droite - gauche, 0.5)}%`,
                top: 3, bottom: 3, background: COULEUR_INTERNE, borderRadius: 3,
                backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0, rgba(255,255,255,0.08) 3px, transparent 3px, transparent 6px)",
              }}
            />
          );
        })}
        {heuresOuverture && (
          <div
            title={`Heures d'ouverture ${heuresOuverture.libelle}`}
            style={{
              position: "absolute", left: `${pourcentage(heuresOuverture.debut)}%`,
              width: `${pourcentage(heuresOuverture.fin) - pourcentage(heuresOuverture.debut)}%`,
              top: 0, bottom: 0, border: "2px solid var(--text)", borderRadius: 6,
              boxSizing: "border-box", pointerEvents: "none",
            }}
          />
        )}
      </div>
      <div style={{ position: "relative", height: 12, fontSize: 9, color: "var(--text-muted)", marginTop: 2 }}>
        {/* Une heure sur deux, pour que les repères tiennent sur un téléphone */}
        {heures.map((h, i) => i % 2 === 0 && (
          <span
            key={h}
            style={{
              position: "absolute", left: `${pourcentage(h)}%`,
              transform: i === 0 ? "none" : i === heures.length - 1 ? "translateX(-100%)" : "translateX(-50%)",
              fontWeight: heuresOuverture && (h === heuresOuverture.debut || h === heuresOuverture.fin) ? 700 : 400,
              color: heuresOuverture && h >= heuresOuverture.debut && h <= heuresOuverture.fin ? "var(--text)" : undefined,
            }}
          >
            {h}h
          </span>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
        {bonsUniques.map((b) => (
          <span key={b.numero} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "var(--text-muted)" }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: couleurs.get(b.numero) }} />
            #{b.numero} {b.client}
          </span>
        ))}
        {entreesInternes && entreesInternes.length > 0 && (
          <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "var(--text-muted)" }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: COULEUR_INTERNE }} />
            🛠️ Tâches internes
          </span>
        )}
      </div>
    </div>
  );
}

// Heure et jour au Québec, pour préremplir les champs d'ajustement
const FUSEAU = "America/Toronto";
const heureQuebec = (d) => new Intl.DateTimeFormat("en-GB", { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(d));
const jourQuebec = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));

const champPetit = { padding: "5px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12 };
const boutonPetit = { fontSize: 12, fontWeight: 600, color: "var(--text-muted)", background: "var(--bg)", border: "1px solid var(--border)", padding: "5px 10px", borderRadius: 8, cursor: "pointer", whiteSpace: "nowrap" };

// Heures réellement travaillées par l'employé ce jour-là : remplacent les
// heures prévues de l'horaire dans le coût, la présence et la marge (et dans
// la rentabilité par période). Vide = retour aux heures prévues.
function EditeurHeuresJour({ employeId, dateStr, heuresReelles, heuresPrevues, onFini }) {
  const [valeur, setValeur] = useState(String(heuresReelles ?? heuresPrevues));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function enregistrer(heures) {
    setEnCours(true);
    setErreur("");
    const res = await fetch("/api/heures-jour", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeId, date: dateStr, heures }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de l'enregistrement.");
      return;
    }
    onFini(true);
  }

  return (
    <div style={{ background: "var(--bg)", borderRadius: 6, padding: "8px 10px", marginTop: 6, fontSize: 12 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ color: "var(--text-muted)" }}>Heures travaillées ce jour :</span>
        <input
          type="number" inputMode="decimal" min="0" max="24" step="0.25" value={valeur}
          onChange={(e) => setValeur(e.target.value)}
          style={{ ...champPetit, width: 80 }}
        />
        <button onClick={() => enregistrer(valeur)} disabled={enCours || valeur === ""} style={{ ...boutonJour, padding: "5px 10px", color: "var(--text)" }}>
          {enCours ? "…" : "✓ Enregistrer"}
        </button>
        <button onClick={() => onFini(false)} disabled={enCours} style={boutonPetit}>Annuler</button>
      </div>
      {heuresReelles !== null && (
        <button onClick={() => enregistrer(null)} disabled={enCours} style={{ ...boutonPetit, border: "none", padding: "4px 0 0", textDecoration: "underline" }}>
          ↺ Revenir aux heures prévues ({heuresPrevues}h)
        </button>
      )}
      {erreur && <div style={{ color: "var(--danger)", fontSize: 11, marginTop: 4 }}>{erreur}</div>}
    </div>
  );
}

// Ajout à la main d'un poinçon terminé (début et fin) pour la journée
// affichée — sur une tâche interne seulement, jamais sur un bon
function AjoutPoinconInterne({ employeId, dateStr, tachesInternes, onFini }) {
  const [tacheId, setTacheId] = useState(tachesInternes.length === 1 ? tachesInternes[0].id : "");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function enregistrer() {
    setEnCours(true);
    setErreur("");
    const res = await fetch("/api/entrees-temps-internes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeId, tacheInterneId: tacheId, date: dateStr, debut, fin }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de l'ajout.");
      return;
    }
    onFini(true);
  }

  if (tachesInternes.length === 0) {
    return (
      <div style={{ background: "var(--bg)", borderRadius: 6, padding: "8px 10px", marginTop: 6, fontSize: 12, color: "var(--text-muted)" }}>
        Aucune tâche interne active — crée-en une dans Paramètres → Tâches internes.{" "}
        <button onClick={() => onFini(false)} style={boutonPetit}>Fermer</button>
      </div>
    );
  }

  return (
    <div style={{ background: "var(--bg)", borderRadius: 6, padding: "8px 10px", marginTop: 6, fontSize: 12 }}>
      <div style={{ color: "var(--text-muted)", marginBottom: 6 }}>🛠️ Ajouter un poinçon de tâche interne</div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <select value={tacheId} onChange={(ev) => setTacheId(ev.target.value)} style={{ ...champPetit, maxWidth: "100%" }}>
          <option value="">Tâche interne…</option>
          {tachesInternes.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
        </select>
        <span style={{ color: "var(--text-muted)", fontSize: 11 }}>De</span>
        <input type="time" value={debut} onChange={(ev) => setDebut(ev.target.value)} style={champPetit} />
        <span style={{ color: "var(--text-muted)", fontSize: 11 }}>à</span>
        <input type="time" value={fin} onChange={(ev) => setFin(ev.target.value)} style={champPetit} />
        <button onClick={enregistrer} disabled={enCours || !tacheId || !debut || !fin} style={{ ...boutonJour, padding: "5px 10px", color: "var(--text)" }}>
          {enCours ? "…" : "✓ Ajouter"}
        </button>
        <button onClick={() => onFini(false)} disabled={enCours} style={boutonPetit}>Annuler</button>
      </div>
      {erreur && <div style={{ color: "var(--danger)", fontSize: 11, marginTop: 4 }}>{erreur}</div>}
    </div>
  );
}

// Ligne d'un poinçon de tâche interne, avec ajustement du début et de la fin
// (les heures d'origine sont gardées et montrées dans l'historique des tâches
// internes, Paramètres)
function LigneTacheInterne({ e, coutHoraire, onModifie }) {
  const [edition, setEdition] = useState(false);
  const [debut, setDebut] = useState(heureQuebec(e.debut));
  const [fin, setFin] = useState(e.fin ? heureQuebec(e.fin) : "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const duree = e.fin ? (new Date(e.fin) - new Date(e.debut)) / 3600000 : null;
  const jourDebut = jourQuebec(e.debut);
  const jourFin = e.fin ? jourQuebec(e.fin) : jourDebut;

  async function enregistrer() {
    setEnCours(true);
    setErreur("");
    const res = await fetch(`/api/entrees-temps-internes/${e.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ debut: `${jourDebut}T${debut}`, fin: fin ? `${jourFin}T${fin}` : null }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de l'ajustement.");
      return;
    }
    setEdition(false);
    onModifie();
  }

  return (
    <div style={{ fontSize: 12, background: "var(--bg)", borderRadius: 6, padding: "6px 8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <div>
          <div>🛠️ {e.tacheInterne.nom} <span style={{ color: "var(--text-muted)", fontSize: 10 }}>(interne, non facturable)</span></div>
          <div style={{ color: "var(--text-muted)", fontSize: 10.5 }}>
            {heureQuebec(e.debut)}–{e.fin ? heureQuebec(e.fin) : "en cours"}
            {duree !== null && ` · coût ${argent((duree * coutHoraire))}`}
            {e.ajouteLe && <span title={`Ajouté à la main par ${e.ajoutePar || "?"}`}> · ✍️ ajouté à la main</span>}
            {e.modifieLe && <span title={`Ajusté par ${e.modifiePar || "?"}`}> · ✏️ ajusté</span>}
            <MentionAccepte e={e} />
          </div>
        </div>
        <span style={{ display: "flex", gap: 6, alignItems: "center", whiteSpace: "nowrap" }}>
          <span style={{ fontWeight: 600, color: e.fin ? "var(--text)" : "var(--accent)" }}>{duree !== null ? fmtHeures(duree) : "●"}</span>
          {!edition && <button onClick={() => setEdition(true)} title="Ajuster le temps" style={boutonPetit}>✏️</button>}
        </span>
      </div>
      {edition && (
        <div style={{ marginTop: 6 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ color: "var(--text-muted)", fontSize: 11 }}>De</span>
            <input type="time" value={debut} onChange={(ev) => setDebut(ev.target.value)} style={champPetit} />
            <span style={{ color: "var(--text-muted)", fontSize: 11 }}>à</span>
            <input type="time" value={fin} onChange={(ev) => setFin(ev.target.value)} style={champPetit} />
            <button onClick={enregistrer} disabled={enCours || !debut || (e.fin && !fin)} style={{ ...boutonJour, padding: "5px 10px", color: "var(--text)" }}>
              {enCours ? "…" : "✓"}
            </button>
            <button onClick={() => { setEdition(false); setErreur(""); }} disabled={enCours} style={boutonPetit}>Annuler</button>
          </div>
          {!e.fin && <div style={{ color: "var(--text-muted)", fontSize: 10.5, marginTop: 3 }}>Fin vide : le poinçon reste en cours.</div>}
          {erreur && <div style={{ color: "var(--danger)", fontSize: 11, marginTop: 4 }}>{erreur}</div>}
        </div>
      )}
    </div>
  );
}

// Poinçon long ou sur deux jours accepté par le gérant (« C'est correct » ou
// « Corriger » des poinçons oubliés) : qui et quand, en info-bulle
function MentionAccepte({ e }) {
  if (!e.accepteLe) return null;
  return <span title={`Accepté par ${e.acceptePar || "?"} le ${fmtDateHeure(e.accepteLe)}`}> · ✓ vérifié</span>;
}

const fmtDateHeure = (d) => new Date(d).toLocaleString("fr-CA", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Poinçons oubliés (lib/poinconsOublies.js) : encore ouverts depuis trop
// longtemps, ou qui débordent sur un autre jour. Le gérant entre la vraie
// heure de fin directement ici (« Corriger »), ou garde le poinçon tel quel
// s'il est correct (« C'est correct » : longue job, soirée de travail) —
// dans les deux cas, il ne revient plus.
function PoinconsOublies({ poincons }) {
  const router = useRouter();
  if (!poincons || poincons.length === 0) return null;
  return (
    <div style={{ position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--danger)", borderRadius: 16, padding: "14px 16px 14px 20px", marginBottom: 20 }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: "var(--danger)" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <span style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 10, background: "var(--danger-fond)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <Icone nom="alerte" taille={18} couleur="var(--danger)" />
        </span>
        <span style={{ fontSize: 15, fontWeight: 700, color: "var(--danger)" }}>
          {poincons.length} poinçon{poincons.length > 1 ? "s" : ""} oublié{poincons.length > 1 ? "s" : ""} ?
        </span>
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 10 }}>
        Encore ouvert trop longtemps ou terminé un autre jour. Corrige l'heure de fin pour que la paie et les rapports soient justes — ou, si le temps est vrai, garde-le tel quel avec « C'est correct ».
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {poincons.map((p) => <LignePoinconOublie key={`${p.type}-${p.id}`} p={p} onCorrige={() => router.refresh()} />)}
      </div>
    </div>
  );
}

function LignePoinconOublie({ p, onCorrige }) {
  const [fin, setFin] = useState(p.finProposee);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const duree = ((p.fin ? new Date(p.fin) : new Date()) - new Date(p.debut)) / 3600000;

  // accepter : « C'est correct », le poinçon reste tel quel ; sinon la
  // vraie heure de fin
  async function envoyer(accepter) {
    setEnCours(true);
    setErreur("");
    const res = await fetch("/api/poincons-oublies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(accepter ? { type: p.type, id: p.id, accepter: true } : { type: p.type, id: p.id, fin }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de la correction.");
      return;
    }
    onCorrige();
  }

  return (
    <div style={{ background: "var(--bg)", borderRadius: 12, padding: "10px 12px", fontSize: 13 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <strong>{p.employe}</strong>
        <span style={{ color: "var(--danger)", fontWeight: 600, whiteSpace: "nowrap" }}>{fmtHeures(duree)}{p.fin ? "" : " · en cours"}</span>
      </div>
      <div>
        {p.bonId ? <Link href={`/bons/${p.bonId}`} style={{ color: "inherit" }}>{p.libelle}</Link> : p.libelle}
      </div>
      <div style={{ color: "var(--text-muted)", fontSize: 10.5 }}>
        Début {fmtDateHeure(p.debut)} · {p.fin ? `fin ${fmtDateHeure(p.fin)}` : "jamais arrêté"}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 6, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Vraie fin :</span>
        <input
          type="datetime-local" value={fin} onChange={(e) => setFin(e.target.value)}
          style={{ flex: 1, minWidth: 0, padding: "5px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12 }}
        />
        <button onClick={() => envoyer(false)} disabled={enCours || !fin} style={{ ...boutonJour, padding: "6px 10px", color: "var(--text)" }}>
          {enCours ? "…" : "Corriger"}
        </button>
        <button
          onClick={() => envoyer(true)} disabled={enCours}
          title={p.fin ? "Le poinçon est correct : le garder tel quel" : "Il y travaille encore : garder le poinçon ouvert jusqu'à ce soir"}
          style={{ ...boutonJour, padding: "6px 10px", color: "var(--success)", border: "1px solid var(--success)" }}
        >
          {enCours ? "…" : "✓ C'est correct"}
        </button>
      </div>
      {!p.fin && (
        <div style={{ color: "var(--text-muted)", fontSize: 10.5, marginTop: 3 }}>
          « C'est correct » le laisse ouvert : s'il l'est encore demain, il reviendra ici.
        </div>
      )}
      {erreur && <div style={{ color: "var(--danger)", fontSize: 11, marginTop: 4 }}>{erreur}</div>}
    </div>
  );
}

// visuel : ciel du moment et prénom ; nomEntreprise : l'enseigne
export default function RapportsClient({ dateStr, parMecanicien, heuresAttendues, coutHoraire, tauxHoraireClient, heuresOuverture, poinconsOublies, tachesInternes = [], visuel, nomEntreprise }) {
  const router = useRouter();

  function changerDate(nouvelleDate) {
    router.push(`/gerant/rapports?date=${nouvelleDate}`);
  }

  // Heures réelles (« ✏️ ») et poinçon interne ajouté à la main : un employé à la fois
  const [editionHeures, setEditionHeures] = useState(null); // id de l'employé
  const [ajoutPoincon, setAjoutPoincon] = useState(null); // id de l'employé
  const [choisi, setChoisi] = useState(null); // carte montrée depuis le tableau
  const finEdition = (modifie) => { setEditionHeures(null); if (modifie) router.refresh(); };

  const params = { heuresAttendues, coutHoraire, tauxHoraireClient };
  const stats = parMecanicien.map((m) => statsEmploye(m, params));
  const statsDe = Object.fromEntries(stats.map((x) => [x.id, x]));
  const resume = resumeEquipe(stats);
  const couleurs = construireCarteCouleurs(parMecanicien);
  // Le tableau : les présents d'abord
  const tableau = [...stats].sort((a, b) => (a.absent ? 1 : 0) - (b.absent ? 1 : 0));

  function montrerEmploye(id) {
    setChoisi(id);
    setTimeout(() => document.getElementById(`employe-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  const puces = [
    `👷 ${resume.presents} présent${resume.presents > 1 ? "s" : ""}${resume.absents ? ` · ${resume.absents} absent${resume.absents > 1 ? "s" : ""}` : ""}`,
    resume.auTravail > 0 && `🟢 ${resume.auTravail} au travail`,
    `🔧 ${heuresMinutesTexte(resume.bons)} sur des bons`,
    // Ce que l'équipe a rapporté : la marge (revenu − coût)
    resume.marge >= 0 ? `💰 ${argent(resume.marge, 0)} rapportés` : `🔻 ${argent(-resume.marge, 0)} de perte`,
    resume.margePct != null && `📈 marge ${Math.round(resume.margePct)} %`,
    poinconsOublies.length > 0 && `⚠️ ${poinconsOublies.length} poinçon${poinconsOublies.length > 1 ? "s" : ""} oublié${poinconsOublies.length > 1 ? "s" : ""}`,
  ].filter(Boolean);

  return (
    <div className="conteneur-page">
      {visuel && (
        <HeroRue
          visuel={visuel} badge="📈 PRODUCTIVITÉ" phrase={phraseProductivite({ dateStr, resume, total: stats.length, poinconsOublies: poinconsOublies.length })} puces={puces}
          jauge={resume.ratio != null ? { valeur: Math.min(1, resume.ratio / 100), tout: resume.ratio >= 90, libelle: `Présence de l'équipe : ${Math.round(resume.ratio)} %` } : null}
          scene={<TableauProduction stats={tableau} visuel={visuel} nomEntreprise={nomEntreprise} onEmploye={montrerEmploye} />}
        />
      )}

      {/* Le jour : veille, date, lendemain — et la rentabilité par période */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", margin: "10px 0 16px", padding: 6, borderRadius: 14, background: "var(--surface)", border: "1px solid var(--border)", borderTop: "4px solid var(--marque, var(--accent))" }}>
        <button onClick={() => changerDate(decaler(dateStr, -1))} aria-label="Jour précédent" style={boutonJour}>
          <Icone nom="chevronGauche" taille={18} /> <span>Veille</span>
        </button>
        <input
          type="date" max="9999-12-31"
          value={dateStr}
          onChange={(e) => changerDate(e.target.value)}
          aria-label="Jour du rapport"
          style={{ flex: "1 1 150px", minWidth: 0, padding: "9px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 14, textAlign: "center" }}
        />
        <button onClick={() => changerDate(decaler(dateStr, 1))} aria-label="Jour suivant" style={boutonJour}>
          <span>Lendemain</span> <Icone nom="chevron" taille={18} />
        </button>
        <BoutonContour href="/gerant/rapports/rentabilite" icone="graphique" style={{ marginLeft: "auto", padding: "9px 14px" }}>Rentabilité par période</BoutonContour>
        <span style={{ flexBasis: "100%", fontSize: 12, color: "var(--text-muted)", padding: "0 6px 2px" }}>
          {jourLisible(dateStr)} · {heuresAttendues} h prévues{heuresOuverture ? ` · ouvert ${heuresOuverture.libelle}` : " · fermé"}
        </span>
      </div>

      <PoinconsOublies poincons={poinconsOublies} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: 12, marginBottom: 20 }}>
        <CarteChiffre titre="Revenu du jour" montant={argent(resume.revenu)} couleur="var(--success)" teinte="var(--success)" note="Heures sur les bons × taux client" />
        <CarteChiffre
          titre="Coût du jour" montant={argent(resume.cout)} couleur="var(--danger)" teinte="var(--danger)"
          note={resume.internes > 0
            ? `Dont tâches internes ${argent(resume.coutInternes)} (${heuresMinutesTexte(resume.internes)})`
            : `Heures travaillées des ${resume.presents} présent${resume.presents > 1 ? "s" : ""}`}
        />
        <CarteChiffre
          titre="Marge de l'équipe" montant={resume.margePct === null ? "—" : `${Math.round(resume.margePct)} %`}
          couleur={resume.marge >= 0 ? "var(--success)" : "var(--danger)"} teinte={resume.marge >= 0 ? "var(--success)" : "var(--danger)"}
          note={`${argent(resume.marge)} · marge ÷ revenu du jour`}
        />
        <CarteChiffre
          titre="Présence de l'équipe" montant={resume.ratio == null ? "—" : `${Math.round(resume.ratio)} %`}
          couleur={COULEURS_RATIO[resume.niveau]} teinte={COULEURS_RATIO[resume.niveau]}
          note="Bons et tâches internes ÷ heures du jour"
        />
      </div>

      <TitreGroupe couleur="var(--marque, var(--accent))">Équipe</TitreGroupe>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
        {[...parMecanicien].sort((a, b) => (statsDe[a.employe.id].absent ? 1 : 0) - (statsDe[b.employe.id].absent ? 1 : 0)).map((m) => {
          const { employe, entrees, entreesInternes, heuresReelles } = m;
          const st = statsDe[employe.id];
          const couleurEmploye = couleurRole(employe.role);
          const surligne = choisi === employe.id;
          const editeur = editionHeures === employe.id && (
            <EditeurHeuresJour
              key={`${employe.id}-${dateStr}`}
              employeId={employe.id} dateStr={dateStr}
              heuresReelles={heuresReelles} heuresPrevues={heuresAttendues}
              onFini={finEdition}
            />
          );
          const ajout = ajoutPoincon === employe.id && (
            <AjoutPoinconInterne
              key={`ajout-${employe.id}-${dateStr}`}
              employeId={employe.id} dateStr={dateStr} tachesInternes={tachesInternes}
              onFini={(ajoute) => { setAjoutPoincon(null); if (ajoute) router.refresh(); }}
            />
          );
          const boutonAjout = ajoutPoincon !== employe.id && (
            <button onClick={() => setAjoutPoincon(employe.id)} title="Ajouter à la main un poinçon de tâche interne (début et fin)" style={boutonPetit}>+ Poinçon interne</button>
          );
          const cadre = { ...carteEmploye, scrollMarginTop: 80, border: `1px solid ${surligne ? couleurEmploye : "var(--border)"}`, boxShadow: surligne ? `0 0 0 3px color-mix(in srgb, ${couleurEmploye} 22%, transparent)` : "none" };

          if (st.absent) {
            return (
              <div key={employe.id} id={`employe-${employe.id}`} style={{ ...cadre, background: "var(--surface-alt)" }}>
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: "var(--border)" }} />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 10, opacity: 0.7, minWidth: 0 }}>
                    <Avatar nom={employe.nom} couleur="#9aa0a8" taille={40} />
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: "block", fontWeight: 800, fontSize: 15 }}>{employe.nom}</span>
                      <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{ROLES[employe.role] || employe.role} · absent, aucun poinçon</span>
                    </span>
                  </span>
                  <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                    {editionHeures !== employe.id && (
                      <button onClick={() => setEditionHeures(employe.id)} title="A travaillé sans poinçonner : entrer ses heures" style={boutonPetit}>✏️ Heures</button>
                    )}
                    {boutonAjout}
                  </span>
                </div>
                {editeur}
                {ajout}
              </div>
            );
          }

          const couleurRatio = COULEURS_RATIO[st.niveau];
          const repartition = repartitionJour(st);

          return (
            <div key={employe.id} id={`employe-${employe.id}`} style={cadre}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: couleurRatio }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", minWidth: 0 }}>
                  <span style={{ position: "relative" }}>
                    <Avatar nom={employe.nom} couleur={couleurEmploye} taille={44} />
                    {st.auTravail && <span title="Poinçonne en ce moment" style={{ position: "absolute", right: -1, bottom: -1, width: 13, height: 13, borderRadius: "50%", background: "var(--success)", border: "2px solid var(--surface)" }} />}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{employe.nom}</div>
                    <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                      {ROLES[employe.role] || employe.role}{st.auTravail ? " · au travail" : ""} · {heuresMinutesTexte(st.bons)} sur les bons{st.internes > 0 ? ` + ${heuresMinutesTexte(st.internes)} internes` : ""} / {heuresMinutesTexte(st.heuresJour)}
                    </div>
                  </div>
                </div>
                <div title="Ratio de présence : (heures sur les bons + tâches internes) ÷ heures travaillées de la journée" style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  <div style={{ fontSize: 26, fontWeight: 800, color: couleurRatio, lineHeight: 1.05, fontVariantNumeric: "tabular-nums" }}>
                    {st.ratio === null ? "—" : `${Math.round(st.ratio)} %`}
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Présence</div>
                </div>
              </div>

              {/* La journée répartie : sur les bons, tâches internes, non poinçonné */}
              {repartition.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div aria-hidden="true" style={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden", background: "color-mix(in srgb, var(--text-muted) 12%, transparent)" }}>
                    {repartition.map((r) => (
                      <span key={r.cle} title={`${LIBELLES_REPARTITION[r.cle]} : ${heuresMinutesTexte(r.heures)}`} style={{
                        width: `${r.pour}%`, background: r.cle === "NON_POINCONNE" ? `repeating-linear-gradient(45deg, ${COULEURS_REPARTITION[r.cle]}, ${COULEURS_REPARTITION[r.cle]} 4px, color-mix(in srgb, ${COULEURS_REPARTITION[r.cle]} 55%, #fff) 4px, color-mix(in srgb, ${COULEURS_REPARTITION[r.cle]} 55%, #fff) 8px)` : COULEURS_REPARTITION[r.cle],
                      }} />
                    ))}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 12px", marginTop: 4, fontSize: 11.5, color: "var(--text-muted)" }}>
                    {repartition.map((r) => (
                      <span key={r.cle} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <span style={{ width: 10, height: 7, borderRadius: 2, background: COULEURS_REPARTITION[r.cle] }} />{LIBELLES_REPARTITION[r.cle]} {heuresMinutesTexte(r.heures)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {st.nonPoinconne > 0.05 && (
                <div style={{ fontSize: 12.5, color: "var(--avertissement)", marginTop: 8, background: "var(--avertissement-fond)", borderRadius: 10, padding: "6px 10px" }}>
                  ⚠ {heuresMinutesTexte(st.nonPoinconne)} non poinçonnées du tout — coûte {argent(st.nonPoinconne * coutHoraire)} sans revenu associé
                </div>
              )}

              {/* Coût, revenu, marge */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 10 }}>
                <div style={{ ...caseArgent, borderTopColor: "var(--danger)" }}>
                  <div style={etiquetteArgent}>
                    Coût
                    {editionHeures !== employe.id && (
                      <button onClick={() => setEditionHeures(employe.id)} title="Modifier les heures travaillées de la journée" style={{ ...boutonPetit, padding: "1px 6px", marginLeft: 6, fontSize: 11 }}>✏️</button>
                    )}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{argent(st.cout)}</div>
                  <div style={noteArgent}>{heuresMinutesTexte(st.heuresJour)} × {argent(coutHoraire)}{heuresReelles !== null ? " · heures réelles" : ""}</div>
                </div>
                <div style={{ ...caseArgent, borderTopColor: "var(--success)" }}>
                  <div style={etiquetteArgent}>Revenu</div>
                  <div style={{ fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{argent(st.revenu)}</div>
                  <div style={noteArgent}>{heuresMinutesTexte(st.bons)} × {argent(tauxHoraireClient)}</div>
                </div>
                <div style={{ ...caseArgent, borderTopColor: st.marge >= 0 ? "var(--success)" : "var(--danger)", background: `color-mix(in srgb, ${st.marge >= 0 ? "var(--success)" : "var(--danger)"} 8%, var(--bg))` }}>
                  <div style={etiquetteArgent}>Marge</div>
                  <div style={{ fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: st.marge >= 0 ? "var(--success)" : "var(--danger)" }}>{argent(st.marge)}</div>
                  {st.internes > 0 && <div style={noteArgent}>internes {argent(st.coutInternes)}</div>}
                </div>
              </div>
              {editeur}

              {(entrees.length > 0 || entreesInternes.length > 0) && <FriseHoraire entrees={entrees} entreesInternes={entreesInternes} couleurs={couleurs} heuresOuverture={heuresOuverture} />}

              {(entrees.length > 0 || entreesInternes.length > 0) && (
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                  {entrees.map((e) => {
                    const debut = new Date(e.debut);
                    const heureDebut = debut.toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" });
                    const heureFin = e.fin ? new Date(e.fin).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit" }) : "en cours";
                    const duree = e.fin ? (new Date(e.fin) - debut) / 3600000 : null;
                    return (
                      <Link
                        key={e.id}
                        href={`/bons/${e.probleme.bon.id}`}
                        title={`Ouvrir le bon #${e.probleme.bon.numero}`}
                        style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, background: "var(--bg)", borderRadius: 10, padding: "8px 10px", textDecoration: "none", color: "inherit", borderLeft: `4px solid ${couleurs.get(e.probleme.bon.numero)}` }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div><strong style={{ color: "var(--text-muted)" }}>{numeroTache(e)}.</strong> {e.probleme.description}</div>
                          <div style={{ color: "var(--text-muted)", fontSize: 12 }}>
                            #{e.probleme.bon.numero} · {e.probleme.bon.client.nom} · {heureDebut}–{heureFin}
                            <MentionAccepte e={e} />
                          </div>
                        </div>
                        <span style={{ fontWeight: 600, alignSelf: "center", whiteSpace: "nowrap", color: e.fin ? "var(--text)" : "var(--success)" }}>
                          {duree !== null ? fmtHeures(duree) : "● en cours"} <span style={{ color: "var(--text-muted)" }}>›</span>
                        </span>
                      </Link>
                    );
                  })}
                  {entreesInternes.map((e) => (
                    <LigneTacheInterne key={`${e.id}-${e.debut}-${e.fin}`} e={e} coutHoraire={coutHoraire} onModifie={() => router.refresh()} />
                  ))}
                </div>
              )}
              <div style={{ marginTop: 8 }}>{boutonAjout}</div>
              {ajout}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const heuresMinutesTexte = (h) => fmtHeures(h);
const caseArgent = { minWidth: 0, background: "var(--bg)", borderRadius: 10, padding: "7px 10px", borderTop: "3px solid var(--border)" };
const etiquetteArgent = { fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.3, display: "flex", alignItems: "center" };
const noteArgent = { fontSize: 11, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

function decaler(dateStr, jours) {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + jours);
  // Construit la date à partir des valeurs LOCALES (pas toISOString, qui
  // reconvertit toujours en UTC et peut décaler d'un jour en soirée)
  const an = d.getFullYear();
  const mois = String(d.getMonth() + 1).padStart(2, "0");
  const jour = String(d.getDate()).padStart(2, "0");
  return `${an}-${mois}-${jour}`;
}

const boutonJour = {
  display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 700, padding: "9px 12px", borderRadius: 10, whiteSpace: "nowrap",
  background: "var(--bg)", color: "var(--text)", border: "1px solid var(--border)", cursor: "pointer",
};

const carteEmploye = {
  position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--border)",
  borderRadius: 16, padding: "14px 16px 14px 20px",
};

function Initiale({ nom, couleur, fond }) {
  return (
    <span style={{ flexShrink: 0, width: 38, height: 38, borderRadius: "50%", background: fond, color: couleur, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800 }}>
      {nom.charAt(0).toUpperCase()}
    </span>
  );
}
