"use client";

// Baux de l'Immobilier : la saison des renouvellements (avis de modification
// en lot, réponses, baux suivants) et la liste des baux en cours.
// Serveur : lib/immobilierRenouvellements.js, /api/immobilier/renouvellements.

import { useState } from "react";
import Link from "next/link";
import BandeauImmo from "@/app/immobilier/BandeauImmo";
import ChampArgent from "@/app/components/ChampArgent";
import { TEINTES } from "../../components/StyleSection";
import { ChoixPuces } from "../../copropriete/ui";
import {
  ETAPES_RENOUVELLEMENT, argent, dateLisible, nomLogement, nomsLocataires, hausseLisible, periodeTalLisible,
} from "@/lib/immobilierCalculs";
import { NavImmo, Panneau, Onglets, Vide, PastilleEtat, Solde, CarteListe, Recherche, useApi, Erreur, lien, TEINTE_IMMO } from "../ui";

const JOUR = 86400000;
const jourDe = (d) => Math.floor(new Date(d).getTime() / JOUR);
const joursAvant = (d) => jourDe(d) - jourDe(new Date());
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const montant = (v) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return v === "" || v == null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100;
};
const etape = (code) => ETAPES_RENOUVELLEMENT.find((e) => e.code === code);
const taux = (t) => String(t).replace(".", ",");

const caseStyle = { width: 18, height: 18, accentColor: "var(--immo-fort)", flexShrink: 0, cursor: "pointer", margin: "2px 0 0" };
const ligneStyle = { display: "flex", gap: 10, alignItems: "flex-start", padding: "12px 0", borderTop: "1px solid var(--border)" };
const petitBouton = { padding: "6px 10px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", color: "var(--text)" };
const boutonLien = { background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: "var(--accent)" };
const detail = { fontSize: 12.5, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.45 };

export default function BauxClient({ lignes, parEtape, tous, avisDe, comptes, onglet: ongletInitial, courriel }) {
  const [onglet, setOnglet] = useState(ongletInitial);
  return (
    <div className="conteneur-page">
      <BandeauImmo icone="📜" titre="Baux" sousTitre="Les baux en cours et la saison des renouvellements : avis de modification, réponses des locataires et baux suivants, en lot." />
      <NavImmo actif="/immobilier/baux" />
      <Onglets
        options={[{ code: "SAISON", label: "Renouvellements", nombre: lignes.length }, { code: "TOUS", label: "Baux en cours", nombre: tous.length }]}
        valeur={onglet} onChange={setOnglet}
      />
      {onglet === "SAISON"
        ? <Saison lignes={lignes} parEtape={parEtape} avisDe={avisDe} courriel={courriel} tous={tous} />
        : <BauxEnCours tous={tous} comptes={comptes} />}
    </div>
  );
}

// ---------- Saison des renouvellements ----------

function Saison({ lignes, parEtape, avisDe, courriel, tous = [] }) {
  const [resultats, setResultats] = useState(null); // dernier envoi d'avis en lot
  const [annonce, setAnnonce] = useState(""); // baux renouvelés (le panneau peut disparaître)
  const dans = (codes) => lignes.filter((l) => !l.renouvelable && codes.includes(l.code));
  // Les avis dont la période est ouverte d'abord
  const avis = dans(["A_ENVOYER", "A_PREPARER"]).sort((a, b) => (a.code === "A_ENVOYER" ? 0 : 1) - (b.code === "A_ENVOYER" ? 0 : 1));
  const attente = dans(["EN_ATTENTE", "REPUTE"]);
  const recues = dans(["ACCEPTE", "REFUSE", "QUITTE"]);
  const reconduits = dans(["RECONDUIT"]);
  const aRenouveler = lignes.filter((l) => l.renouvelable);

  return (
    <>
      <Aide />
      {lignes.length === 0 ? (
        <Panneau titre="Saison des renouvellements" icone="echange" teinte={TEINTES.bleu}>
          <Vide>Aucun bail n'approche de sa fin : la période d'avis d'aucun bail ne s'ouvre d'ici 120 jours.</Vide>
        </Panneau>
      ) : (
        <Frise parEtape={parEtape} renouvelables={aRenouveler.length} />
      )}
      {annonce && (
        <div role="status" style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12, padding: "10px 14px", borderRadius: 12, background: "var(--success-fond)", color: "var(--success)", fontSize: 13.5, fontWeight: 700 }}>
          <span style={{ flex: 1 }}>✓ {annonce}</span>
          <button type="button" style={boutonLien} onClick={() => setAnnonce("")}>Fermer</button>
        </div>
      )}
      {resultats && <ResultatsEnvoi resultats={resultats} onFermer={() => setResultats(null)} />}
      {avis.length > 0 && <PanneauAvis lignes={avis} courriel={courriel} onResultats={setResultats} />}
      {attente.length > 0 && <PanneauReponses lignes={attente} avisDe={avisDe} />}
      {aRenouveler.length > 0 && <PanneauRenouveler lignes={aRenouveler} onFait={setAnnonce} />}
      {recues.length > 0 && <PanneauRecues lignes={recues} avisDe={avisDe} tous={tous} />}
      {reconduits.length > 0 && <PanneauReconduits lignes={reconduits} />}
    </>
  );
}

function Aide() {
  return (
    <details style={{ marginBottom: 12, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "10px 14px", fontSize: 13, lineHeight: 1.5 }}>
      <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--accent-ombre)" }}>Comment ça marche ?</summary>
      <ul style={{ margin: "8px 0 2px", paddingLeft: 18, color: "var(--text-muted)" }}>
        <li><strong>Avis de modification</strong> : pour un bail de 12 mois ou plus, il se donne de 6 à 3 mois avant la fin (de 2 à 1 mois pour un bail plus court). Inscris le nouveau loyer — le pourcentage de base du TAL est proposé, le calcul complet (taxes, assurances, travaux) se fait par immeuble —, coche les baux et envoie les avis d'un coup.</li>
        <li><strong>Réponse</strong> : le locataire a un mois pour accepter, refuser (il reste) ou annoncer son départ. Sans réponse, il est réputé accepter la modification.</li>
        <li><strong>Refus</strong> : pour garder la hausse, demande au TAL de fixer le loyer dans le mois qui suit le refus ; sinon le bail se renouvelle au loyer actuel.</li>
        <li><strong>Sans avis</strong> dans la période, le bail se reconduit aux mêmes conditions.</li>
        <li><strong>Renouveler</strong> : dans les 30 derniers jours, le bail suivant se crée en un clic — mêmes locataires, services et mentions, au nouveau loyer accepté.</li>
      </ul>
    </details>
  );
}

// Les étapes de la saison, en ruban
function Frise({ parEtape, renouvelables }) {
  const etapes = ETAPES_RENOUVELLEMENT.filter((e) => parEtape[e.code]);
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }} aria-label="Où en sont les renouvellements">
      {etapes.map((e) => (
        <span key={e.code} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, background: "var(--surface)", border: `1px solid ${e.couleur}55`, fontSize: 12.5, fontWeight: 700 }}>
          <span style={{ width: 9, height: 9, borderRadius: 99, background: e.couleur }} aria-hidden="true" />
          {e.label} <span style={{ color: e.couleur }}>{parEtape[e.code]}</span>
        </span>
      ))}
      {renouvelables > 0 && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, background: "var(--fond-marque)", color: "#fff", fontSize: 12.5, fontWeight: 700 }}>
          🔁 À renouveler {renouvelables}
        </span>
      )}
    </div>
  );
}

// Immeuble · logement, locataires et fin du bail
function TeteBail({ b, pastille, children }) {
  return (
    <div style={{ minWidth: 0, flex: 1 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Link href={`/immobilier/baux/${b.id}`} style={{ fontWeight: 800, fontSize: 14.5, color: "inherit", textDecoration: "none" }}>
          {b.logement.immeuble.nom} · {nomLogement(b.logement)}
        </Link>
        {pastille}
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{nomsLocataires(b) || "Sans locataire"} · fin le {dateLisible(b.dateFin)}</div>
      {children}
    </div>
  );
}

function CaseTout({ ids, coches, setCoches, label }) {
  if (ids.length < 2) return null;
  const tous = ids.every((id) => coches.has(id));
  return (
    <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12.5, fontWeight: 700, cursor: "pointer", color: "var(--text-muted)", marginBottom: 2 }}>
      <input type="checkbox" checked={tous} onChange={() => setCoches(tous ? new Set() : new Set(ids))} style={{ ...caseStyle, margin: 0 }} aria-label={label} />
      Tout cocher
    </label>
  );
}

function basculer(setCoches, id) {
  setCoches((c) => {
    const n = new Set(c);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
}

// ---------- Avis de modification à préparer et à envoyer ----------

const MODES_AVIS = [
  { code: "SIGNATURE", label: "Par courriel, réponse signée en ligne" },
  { code: "COURRIEL", label: "Par courriel, avis en PDF" },
  { code: "PDF", label: "PDF à imprimer et remettre" },
];

function PanneauAvis({ lignes, courriel, onResultats }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const depart = Object.fromEntries(lignes.map((l) => [l.bail.id, l.bail.nouveauLoyer ?? ""]));
  const [loyers, setLoyers] = useState(depart);
  const [coches, setCoches] = useState(new Set());
  const [mode, setMode] = useState(courriel ? "SIGNATURE" : "PDF");
  const [message, setMessage] = useState("");
  const modifies = lignes.filter((l) => montant(loyers[l.bail.id]) !== montant(depart[l.bail.id]));
  const aEnvoyer = lignes.filter((l) => l.code === "A_ENVOYER");
  const cochables = aEnvoyer.filter((l) => montant(loyers[l.bail.id]) > 0).map((l) => l.bail.id);
  const choisis = cochables.filter((id) => coches.has(id));
  const sansNouveau = lignes.filter((l) => l.suggere?.montant && montant(loyers[l.bail.id]) == null);

  async function enregistrer() {
    if (modifies.length === 0) return true;
    for (const l of modifies) {
      const m = montant(loyers[l.bail.id]);
      if (loyers[l.bail.id] !== "" && !(m > 0)) { setErreur(`Nouveau loyer invalide pour ${nomLogement(l.bail.logement)}.`); return false; }
    }
    const r = await appeler("/api/immobilier/renouvellements", "POST", { action: "LOYERS", loyers: modifies.map((l) => ({ bailId: l.bail.id, nouveauLoyer: loyers[l.bail.id] })) });
    if (r) setMessage(`${pluriel(r.enregistres, "nouveau loyer enregistré", "nouveaux loyers enregistrés")}.`);
    return Boolean(r);
  }

  async function envoyer() {
    const n = choisis.length;
    const quoi = mode === "PDF" ? "préparer" : "préparer et envoyer par courriel";
    if (!window.confirm(`${n > 1 ? `Les ${n} avis de modification vont` : "L'avis de modification va"} se ${quoi}, avec le nouveau loyer inscrit. Continuer ?`)) return;
    if (!(await enregistrer())) return;
    const noms = Object.fromEntries(lignes.map((l) => [l.bail.id, `${l.bail.logement.immeuble.nom} · ${nomLogement(l.bail.logement)}`]));
    const r = await appeler("/api/immobilier/renouvellements", "POST", { action: "AVIS", ids: choisis, mode });
    if (!r) return;
    setCoches(new Set());
    setMessage("");
    onResultats({ mode, prepares: r.prepares, envoyes: r.envoyes, lignes: r.resultats.map((x) => ({ ...x, nom: noms[x.bailId] })) });
  }

  return (
    <Panneau
      id="avis" titre="Avis de modification" icone="courriel" teinte={TEINTES.ambre}
      sousTitre={aEnvoyer.length > 0
        ? `${pluriel(aEnvoyer.length, "avis à envoyer", "avis à envoyer")}${lignes.length > aEnvoyer.length ? ` · ${lignes.length - aEnvoyer.length} dont la période s'ouvre bientôt` : ""}`
        : `La période d'avis s'ouvre bientôt pour ${pluriel(lignes.length, "bail", "baux")} : inscris les nouveaux loyers d'avance.`}
      droite={sansNouveau.length > 0 && (
        <button type="button" style={boutonLien} onClick={() => setLoyers((x) => ({ ...x, ...Object.fromEntries(sansNouveau.map((l) => [l.bail.id, String(l.suggere.montant)])) }))}>
          Proposer le % du TAL ({sansNouveau.length})
        </button>
      )}
    >
      <CaseTout ids={cochables} coches={coches} setCoches={setCoches} label="Cocher tous les avis à envoyer" />
      {lignes.map((l) => (
        <LigneAvis
          key={l.bail.id} l={l} valeur={loyers[l.bail.id]} onValeur={(v) => setLoyers((x) => ({ ...x, [l.bail.id]: v }))}
          cochable={cochables.includes(l.bail.id)} coche={coches.has(l.bail.id)} onCocher={() => basculer(setCoches, l.bail.id)}
        />
      ))}
      <Erreur texte={erreur} />
      {message && <p role="status" style={{ fontSize: 12.5, color: "var(--success)", margin: "6px 0 0", fontWeight: 700 }}>✓ {message}</p>}
      {modifies.length > 0 && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <button type="button" onClick={enregistrer} disabled={enCours} className="bouton-3d" style={{ padding: "9px 14px", borderRadius: 11, fontSize: 13.5, fontWeight: 800 }}>
            {enCours ? "…" : `Enregistrer ${pluriel(modifies.length, "nouveau loyer", "nouveaux loyers")}`}
          </button>
        </div>
      )}
      {choisis.length > 0 && (
        <div className="barre-lot" role="region" aria-label="Envoyer les avis cochés">
          <span style={{ flex: 1, minWidth: 0 }}>
            <strong>{pluriel(choisis.length, "avis coché", "avis cochés")}</strong>
            <span style={{ display: "block", fontSize: 12, opacity: 0.85 }}>Chacun avec son nouveau loyer et la durée de son bail</span>
          </span>
          <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Façon de remettre les avis" style={{ padding: "8px 6px", borderRadius: 10, border: "none", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: "var(--immo-fort)", background: "#fff", maxWidth: 230 }}>
            {MODES_AVIS.filter((m) => courriel || m.code === "PDF").map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}
          </select>
          <button type="button" onClick={() => setCoches(new Set())} disabled={enCours} style={{ background: "none", border: "none", color: "inherit", opacity: 0.85, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>Décocher</button>
          <button type="button" onClick={envoyer} disabled={enCours} className="bouton-3d" style={{ padding: "10px 16px", borderRadius: 12, fontSize: 14, fontWeight: 800 }}>
            {enCours ? "…" : mode === "PDF" ? "📄 Préparer" : "✉️ Préparer et envoyer"}
          </button>
        </div>
      )}
    </Panneau>
  );
}

function LigneAvis({ l, valeur, onValeur, cochable, coche, onCocher }) {
  const b = l.bail;
  const ouvert = l.code === "A_ENVOYER";
  const m = montant(valeur);
  const s = l.suggere;
  return (
    <div style={ligneStyle}>
      {ouvert
        ? <input type="checkbox" checked={coche} disabled={!cochable} onChange={onCocher} title={cochable ? undefined : "Inscris d'abord le nouveau loyer"} aria-label={`Cocher l'avis de ${nomsLocataires(b) || nomLogement(b.logement)}`} style={caseStyle} />
        : <span style={{ width: 18, flexShrink: 0 }} aria-hidden="true" />}
      <TeteBail b={b} pastille={<PastilleEtat etat={ouvert ? { label: `Reste ${l.etat.reste} j`, couleur: l.etat.reste <= 15 ? "#C2453B" : "#D98A2B" } : { label: `S'ouvre dans ${joursAvant(l.fenetre.debut)} j`, couleur: "#6FA96B" }} />}>
        <div style={detail}>
          Période d'avis : du {dateLisible(l.fenetre.debut)} au {dateLisible(l.fenetre.fin)}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
          <span style={{ fontSize: 13 }}>Loyer {argent(b.loyer)} →</span>
          <ChampArgent
            value={valeur} onChange={(e) => onValeur(e.target.value)} negatif={false} placeholder="Nouveau loyer"
            aria-label={`Nouveau loyer proposé, ${nomLogement(b.logement)}`}
            style={{ width: 130, padding: "7px 9px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13.5, fontWeight: 700, fontFamily: "inherit" }}
          />
          {m > 0 && <span style={{ fontSize: 12.5, fontWeight: 700, color: m >= b.loyer ? "var(--accent-ombre)" : "var(--success)" }}>{hausseLisible(b.loyer, m)}</span>}
        </div>
        <div style={detail}>
          {s?.montant
            ? <>Suggéré : <strong>{argent(s.montant)}</strong> (+{taux(s.taux)} %, pourcentage de base du TAL{s.officiel ? "" : " inscrit"}){m !== s.montant && <> · <button type="button" style={boutonLien} onClick={() => onValeur(String(s.montant))}>Utiliser</button></>}</>
            : <>Pourcentage du TAL pour les baux qui commencent {periodeTalLisible(s?.periode)} pas encore publié (vers la mi-janvier).</>}
          {" · "}<Link href={`/immobilier/immeubles/${b.logement.immeuble.id}/hausses?bail=${b.id}`} style={lien}>Calcul complet du TAL</Link>
        </div>
      </TeteBail>
    </div>
  );
}

// Résultat du dernier envoi d'avis en lot, avec le lien de chaque PDF
function ResultatsEnvoi({ resultats, onFermer }) {
  const { mode, prepares, envoyes, lignes } = resultats;
  const titre = mode === "PDF" ? `${pluriel(prepares, "avis préparé", "avis préparés")}` : `${pluriel(envoyes, "avis envoyé", "avis envoyés")} sur ${lignes.length}`;
  return (
    <Panneau titre={titre} icone="courriel" teinte={TEINTES.vert} sousTitre={mode === "PDF" ? "Imprime chaque avis et remets-le au locataire (main propre ou poste) : la date d'envoi est notée au bail." : "La date d'envoi est notée au bail et l'avis est rangé dans ses documents."} droite={<button type="button" style={boutonLien} onClick={onFermer}>Fermer</button>}>
      <div role="status">
        {lignes.map((x) => (
          <div key={x.bailId} style={{ display: "flex", gap: 8, alignItems: "baseline", padding: "6px 0", borderTop: "1px solid var(--border)", fontSize: 13 }}>
            <span aria-hidden="true">{x.ok ? "✅" : "⚠️"}</span>
            <span style={{ flex: 1, minWidth: 0 }}><strong>{x.nom || "Bail"}</strong> — {x.texte}</span>
            {x.documentId && <a href={`/api/immobilier/documents/${x.documentId}`} target="_blank" rel="noreferrer" style={{ ...lien, fontWeight: 700, whiteSpace: "nowrap" }}>📄 Ouvrir</a>}
          </div>
        ))}
      </div>
    </Panneau>
  );
}

// ---------- Réponses attendues ----------

function PanneauReponses({ lignes, avisDe }) {
  const { appeler, enCours, erreur } = useApi();
  const reputes = lignes.filter((l) => l.code === "REPUTE");
  async function repondre(ids, reponse, question) {
    if (question && !window.confirm(question)) return;
    await appeler("/api/immobilier/renouvellements", "POST", { action: "REPONSE", ids, reponse });
  }
  return (
    <Panneau
      id="reponses" titre="Réponses attendues" icone="horloge" teinte={TEINTES.bleu}
      sousTitre="Le locataire a un mois pour répondre ; sans réponse, il est réputé accepter."
      droite={reputes.length > 0 && (
        <button type="button" style={boutonLien} disabled={enCours} onClick={() => repondre(reputes.map((l) => l.bail.id), "REPUTE", `Inscrire « Accepte » pour ${pluriel(reputes.length, "bail resté", "baux restés")} sans réponse après le délai d'un mois ?`)}>
          Inscrire « Accepte » ({reputes.length} sans réponse)
        </button>
      )}
    >
      {lignes.map((l) => {
        const b = l.bail;
        const a = avisDe[b.id];
        const e = etape(l.code);
        return (
          <div key={b.id} style={ligneStyle}>
            <TeteBail b={b} pastille={<PastilleEtat etat={l.code === "REPUTE" ? e : { label: `Réponse d'ici le ${dateLisible(l.finReponse)}`, couleur: e.couleur }} />}>
              <div style={detail}>
                Avis du {dateLisible(b.avisEnvoyeLe)}
                {a && <> · <a href={`/api/immobilier/documents/${a.id}`} target="_blank" rel="noreferrer" style={lien}>📄 avis</a>{a.signature && " · réponse à signer en ligne"}</>}
                {b.nouveauLoyer != null && <> · {argent(b.loyer)} → <strong>{argent(b.nouveauLoyer)}</strong> · {hausseLisible(b.loyer, b.nouveauLoyer)}</>}
                {l.code === "REPUTE" && <> · délai passé le {dateLisible(l.finReponse)}</>}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                <button type="button" style={petitBouton} disabled={enCours} onClick={() => repondre([b.id], "ACCEPTE")}>✓ Accepte</button>
                <button type="button" style={petitBouton} disabled={enCours} onClick={() => repondre([b.id], "REFUSE", "Le locataire refuse la modification et reste ?")}>✗ Refuse (reste)</button>
                <button type="button" style={petitBouton} disabled={enCours} onClick={() => repondre([b.id], "QUITTE", `Le locataire quitte le logement le ${dateLisible(b.dateFin)} ?`)}>🚪 Quitte</button>
              </div>
            </TeteBail>
          </div>
        );
      })}
      <Erreur texte={erreur} />
    </Panneau>
  );
}

// ---------- Baux à renouveler dans l'appli ----------

function PanneauRenouveler({ lignes, onFait }) {
  const { appeler, enCours, erreur } = useApi();
  const ids = lignes.map((l) => l.bail.id);
  const [coches, setCoches] = useState(new Set());
  const choisis = ids.filter((id) => coches.has(id));

  async function renouveler() {
    if (!window.confirm(`Renouveler ${pluriel(choisis.length, "bail", "baux")} ? Chaque bail actuel passe à « Terminé » et le bail suivant commence le lendemain de sa fin.`)) return;
    const r = await appeler("/api/immobilier/renouvellements", "POST", { action: "RENOUVELER", ids: choisis });
    if (!r) return;
    setCoches(new Set());
    onFait(`${pluriel(r.renouveles, "bail renouvelé", "baux renouvelés")} : le bail suivant est dans la fiche de chaque logement.${r.erreurs?.length ? ` ${r.erreurs.join(" · ")}` : ""}`);
  }

  return (
    <Panneau id="renouveler" titre="À renouveler" icone="echange" teinte={TEINTE_IMMO} sousTitre="Fin dans 30 jours ou moins : le bail suivant reprend les mêmes locataires, services et mentions.">
      <CaseTout ids={ids} coches={coches} setCoches={setCoches} label="Cocher tous les baux à renouveler" />
      {lignes.map((l) => {
        const b = l.bail;
        const e = etape(l.code);
        const note = { REFUSE: "loyer actuel, en attendant la décision du TAL", REPUTE: "réputé accepté", RECONDUIT: "mêmes conditions", ACCEPTE: "nouveau loyer accepté" }[l.code];
        return (
          <div key={b.id} style={ligneStyle}>
            <input type="checkbox" checked={coches.has(b.id)} onChange={() => basculer(setCoches, b.id)} aria-label={`Cocher le bail de ${nomsLocataires(b) || nomLogement(b.logement)}`} style={caseStyle} />
            <TeteBail b={b} pastille={<PastilleEtat etat={e} />}>
              <div style={detail}>
                {l.joursAvantFin < 0 && <strong style={{ color: "var(--danger)" }}>Fin dépassée de {-l.joursAvantFin} j · </strong>}
                Bail suivant du {dateLisible(l.suivant.dateDebut)} au {dateLisible(l.suivant.dateFin)} à <strong>{argent(l.loyerSuivant)}</strong>
                {l.loyerSuivant !== b.loyer && <> · {hausseLisible(b.loyer, l.loyerSuivant)}</>}
                {note && <> — {note}</>}
              </div>
            </TeteBail>
          </div>
        );
      })}
      <Erreur texte={erreur} />
      {choisis.length > 0 && (
        <div className="barre-lot" role="region" aria-label="Renouveler les baux cochés">
          <span style={{ flex: 1, minWidth: 0 }}>
            <strong>{pluriel(choisis.length, "bail coché", "baux cochés")}</strong>
            <span style={{ display: "block", fontSize: 12, opacity: 0.85 }}>Chacun à son loyer suivant</span>
          </span>
          <button type="button" onClick={() => setCoches(new Set())} disabled={enCours} style={{ background: "none", border: "none", color: "inherit", opacity: 0.85, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>Décocher</button>
          <button type="button" onClick={renouveler} disabled={enCours} className="bouton-3d" style={{ padding: "10px 16px", borderRadius: 12, fontSize: 14, fontWeight: 800 }}>{enCours ? "…" : "🔁 Renouveler"}</button>
        </div>
      )}
    </Panneau>
  );
}

// ---------- Réponses reçues (pas encore à renouveler) ----------

function PanneauRecues({ lignes, avisDe, tous }) {
  // Logement déjà reloué (À louer) : le bail suivant, signé avant le départ
  const suivantDe = (b) => tous.filter((x) => x.id !== b.id && x.logement.id === b.logement.id && new Date(x.dateDebut) > new Date(b.dateDebut)).sort((x, y) => new Date(x.dateDebut) - new Date(y.dateDebut))[0];
  return (
    <Panneau id="recues" titre="Réponses reçues" icone="crochet" teinte={TEINTES.vert}>
      {lignes.map((l) => {
        const b = l.bail;
        const a = avisDe[b.id];
        const des = new Date(new Date(b.dateFin).getTime() - 30 * JOUR);
        return (
          <div key={b.id} style={ligneStyle}>
            <TeteBail b={b} pastille={<PastilleEtat etat={etape(l.code)} />}>
              <div style={detail}>
                {l.code === "ACCEPTE" && <>Nouveau loyer de <strong>{argent(b.nouveauLoyer ?? b.loyer)}</strong> accepté · à renouveler ici dès le {dateLisible(des)}</>}
                {l.code === "REFUSE" && (joursAvant(l.limiteRefus) >= 0
                  ? <>Pour garder la hausse, demande au TAL de fixer le loyer <strong>d'ici le {dateLisible(l.limiteRefus)}</strong> ; sinon le bail se renouvelle au loyer actuel.</>
                  : <>Délai pour demander au TAL passé le {dateLisible(l.limiteRefus)} : sans demande, le bail se renouvelle au loyer actuel.</>)}
                {l.code === "QUITTE" && (suivantDe(b)
                  ? <>Départ le <strong>{dateLisible(b.dateFin)}</strong> · reloué : <Link href={`/immobilier/baux/${suivantDe(b).id}`} style={{ ...lien, fontWeight: 700 }}>🔑 {nomsLocataires(suivantDe(b)) || "bail suivant"} dès le {dateLisible(suivantDe(b).dateDebut)}</Link></>
                  : <>Départ le <strong>{dateLisible(b.dateFin)}</strong> · <Link href={`/immobilier/location?logement=${b.logement.id}`} style={{ ...lien, fontWeight: 700 }}>📌 Relouer le logement</Link></>)}
                {a && <> · <a href={`/api/immobilier/documents/${a.id}`} target="_blank" rel="noreferrer" style={lien}>📄 avis</a></>}
              </div>
            </TeteBail>
          </div>
        );
      })}
    </Panneau>
  );
}

function PanneauReconduits({ lignes }) {
  return (
    <Panneau id="reconduits" titre="Reconduits aux mêmes conditions" icone="echange" teinte={TEINTES.neutre} sousTitre="Délai d'avis passé sans avis de modification : même loyer, même durée.">
      {lignes.map((l) => (
        <div key={l.bail.id} style={ligneStyle}>
          <TeteBail b={l.bail}>
            <div style={detail}>Loyer {argent(l.bail.loyer)} · à renouveler ici dès le {dateLisible(new Date(new Date(l.bail.dateFin).getTime() - 30 * JOUR))}</div>
          </TeteBail>
        </div>
      ))}
    </Panneau>
  );
}

// ---------- Baux en cours ----------

const FILTRES = [
  { code: "TOUS", label: "Tous" },
  { code: "FIN", label: "Fin d'ici 6 mois", garde: (b) => b.dateFin && joursAvant(b.dateFin) <= 183 },
  { code: "INDETERMINEE", label: "Durée indéterminée", garde: (b) => !b.dateFin },
  { code: "RETARD", label: "Loyer en retard", garde: (b, c) => c?.enRetard > 0.005 },
];

function BauxEnCours({ tous, comptes }) {
  const [filtre, setFiltre] = useState("TOUS");
  const [texte, setTexte] = useState("");
  const garde = (b) => FILTRES.find((f) => f.code === filtre)?.garde?.(b, comptes[b.id]) ?? true;
  const cherche = sansAccents(texte.trim());
  const trouve = (b) => !cherche || sansAccents(`${b.logement.immeuble.nom} ${nomLogement(b.logement)} ${b.logement.numero} ${nomsLocataires(b)}`).includes(cherche);
  const visibles = tous.filter((b) => garde(b) && trouve(b));
  // Par immeuble, puis par numéro de logement
  const parImmeuble = {};
  for (const b of visibles) (parImmeuble[b.logement.immeuble.nom] ||= []).push(b);
  const immeubles = Object.keys(parImmeuble).sort((a, b) => a.localeCompare(b, "fr"));
  return (
    <>
      <ChoixPuces
        label="Filtrer les baux" valeur={filtre} onChange={setFiltre}
        options={FILTRES.map((f) => ({ ...f, nombre: f.garde ? tous.filter((b) => f.garde(b, comptes[b.id])).length : tous.length }))}
      />
      <Recherche valeur={texte} onChange={setTexte} placeholder="Chercher un immeuble, un logement, un locataire…" />
      {visibles.length === 0 && <Vide>Aucun bail{texte || filtre !== "TOUS" ? " ne correspond" : " en cours"}.</Vide>}
      {immeubles.map((nom) => (
        <div key={nom} style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 13, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em", margin: "6px 0 8px" }}>
            {nom} <span style={{ fontWeight: 600 }}>· {pluriel(parImmeuble[nom].length, "bail", "baux")}</span>
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 380px), 1fr))", gap: 8 }}>
            {parImmeuble[nom].sort((a, b) => a.logement.numero.localeCompare(b.logement.numero, "fr", { numeric: true })).map((b) => (
              <CarteListe
                key={b.id} href={`/immobilier/baux/${b.id}`} couleur={b.fin.couleur}
                titre={`${nomLogement(b.logement)} · ${nomsLocataires(b) || "Sans locataire"}`}
                sousTitre={b.dateFin ? `Du ${dateLisible(b.dateDebut)} au ${dateLisible(b.dateFin)}` : `Depuis le ${dateLisible(b.dateDebut)}, durée indéterminée`}
                droite={<><div style={{ fontWeight: 800, fontSize: 14 }}>{argent(b.loyer)}<span style={{ fontWeight: 600, color: "var(--text-muted)", fontSize: 11.5 }}> /mois</span></div><Solde compte={comptes[b.id]} court /></>}
                bas={b.fin.code !== "PLUS_TARD" && b.fin.code !== "INDETERMINEE" ? <PastilleEtat etat={b.fin} /> : null}
              />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
