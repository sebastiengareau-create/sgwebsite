"use client";

// Fiche d'une assemblée des copropriétaires, en quatre étapes qui servent
// d'onglets : l'ordre du jour, l'avis de convocation (PDF avec procuration,
// envoyé par courriel ou remis à la main), le registre des présences et les
// votes le jour venu (voix selon les quotes-parts, quorum et majorités
// calculés en direct — lib/assembleesCalculs.js), puis le procès-verbal rangé
// dans les documents, visible au portail des copropriétaires.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import { TEINTES } from "../../../components/StyleSection";
import { Panneau, Alerte } from "../../../immobilier/ui";
import {
  TYPES_ASSEMBLEE, STATUTS_ASSEMBLEE, PRESENCES, CHOIX_VOTE, MAJORITES, A_JOINDRE_ANNUELLE, DELAI_MIN, DELAI_MAX, JOURS_PRIVE_VOTE,
  dateAssemblee, joursAvant, fenetreConvocation, electeurs, quorum, resultatVote, aFaireAssemblee, etatDistance,
} from "@/lib/assembleesCalculs";
import { libelle, trouver, dateLisible } from "@/lib/coproprieteCalculs";
import { NavCopro, Retour, Erreur, useApi, champStyle, labelStyle, Vide } from "../../ui";
import { quand, PucesAFaire } from "../ui";

const TEINTE_COPRO = { couleur: "var(--copro)", fond: "var(--copro-fond)" };
const s = (n) => (n > 1 ? "s" : "");
const pc = (x) => `${(Math.round((x || 0) * 100) / 100).toLocaleString("fr-CA")} %`;
const majuscule = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const lien = { color: "var(--accent)", fontWeight: 700, textDecoration: "none" };
const petitBouton = { padding: "8px 13px", borderRadius: 10, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", border: "none", background: "var(--fond-marque, var(--accent))", color: "#fff" };
const boutonDiscret = { ...petitBouton, background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" };
const note = { fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0 0", lineHeight: 1.5 };
const COULEURS_PRESENCE = { PRESENT: "var(--success)", DISTANCE: "#7a5cc4", PROCURATION: "var(--bleu)", ABSENT: "#8A8F98" };
const heureCourte = (d) => new Intl.DateTimeFormat("fr-CA", { hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(d));
const COULEURS_VOTE = Object.fromEntries(CHOIX_VOTE.map((c) => [c.code, c.couleur]));

export default function AssembleeClient({ a, points, unites, comptes, batiments, courriel }) {
  const api = useApi();
  const base = `/api/copropriete/assemblees/${a.id}`;
  const reste = joursAvant(a);
  const fermee = a.statut === "TENUE" || a.statut === "ANNULEE";

  // Registre des présences : modifié tout de suite à l'écran, enregistré ensuite
  const [presences, setPresences] = useState(a.presences || {});
  useEffect(() => setPresences(a.presences || {}), [a.presences]);
  const liste = useMemo(() => electeurs(unites, presences, comptes), [unites, presences, comptes]);
  const q = quorum(liste);

  const nbVotes = points.filter((p) => p.vote).length;
  const fenetre = fenetreConvocation(a);
  const etapes = [
    { code: "ODJ", label: "Ordre du jour", fait: Boolean(a.convoqueeLe) || a.statut === "TENUE", detail: `${points.length} point${s(points.length)} · ${nbVotes} à voter` },
    { code: "CONVOCATION", label: "Convocation", fait: Boolean(a.convoqueeLe), detail: a.convoqueeLe ? `Le ${dateLisible(a.convoqueeLe)}` : reste < 0 ? "Pas notée" : fenetre.etat === "EN_RETARD" ? "En retard" : fenetre.etat === "OUVERTE" ? `D'ici le ${dateLisible(fenetre.au)}` : `Dès le ${dateLisible(fenetre.du)}` },
    { code: "SEANCE", label: "Présences et votes", fait: a.statut === "TENUE", detail: reste > 0 ? majuscule(quand(reste)) : `Quorum ${q.atteint ? "atteint" : "non atteint"} · ${pc(q.pourcent)}` },
    { code: "PV", label: "Procès-verbal", fait: Boolean(a.pvDocumentId), detail: a.pvDocumentId ? "Rangé au dossier" : reste > 0 ? "Après l'assemblée" : "À ranger au dossier" },
  ];
  const [onglet, setOnglet] = useState(a.statut === "TENUE" ? "PV" : reste <= 0 ? "SEANCE" : a.statut === "PREPARATION" ? "ODJ" : "CONVOCATION");
  const aFaire = aFaireAssemblee(a, { nbPoints: points.length });

  function majPresence(uniteId, changements) {
    const ligne = { ...(presences[uniteId] || {}), ...changements };
    setPresences({ ...presences, [uniteId]: ligne });
    api.appeler(base, "PATCH", { presence: { uniteId, presence: ligne.presence || "ABSENT", mandataire: ligne.mandataire, voteRetabli: ligne.voteRetabli } });
  }

  return (
    <div className="conteneur-page">
      <Retour href="/copropriete/assemblees">Assemblées</Retour>
      <BandeauCopro
        icone="🗳️" titre={a.titre}
        sousTitre={[libelle(TYPES_ASSEMBLEE, a.type), majuscule(dateAssemblee(a)), a.lieu, a.batiment && `Bâtiment ${a.batiment.nom}`].filter(Boolean).join(" · ")}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
          <PuceBandeau>{libelle(STATUTS_ASSEMBLEE, a.statut)}</PuceBandeau>
          {!fermee && <PuceBandeau>{majuscule(quand(reste))}</PuceBandeau>}
          <PuceBandeau>{unites.length} unité{s(unites.length)} convoquée{s(unites.length)}</PuceBandeau>
          {(reste <= 0 || a.statut === "TENUE") && <PuceBandeau>Quorum {pc(q.pourcent)}{q.atteint ? " ✓" : ""}</PuceBandeau>}
        </div>
      </BandeauCopro>
      <NavCopro actif="/copropriete/assemblees" />

      {a.statut === "ANNULEE" && <Alerte>Cette assemblée est annulée. Rouvre-la dans Ordre du jour → Renseignements au besoin.</Alerte>}
      {aFaire.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}><PucesAFaire items={aFaire} /></div>}

      <nav aria-label="Étapes de l'assemblée" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", gap: 8, marginBottom: 14 }}>
        {etapes.map((e, i) => {
          const actif = onglet === e.code;
          return (
            <button
              key={e.code} type="button" onClick={() => setOnglet(e.code)} aria-pressed={actif}
              style={{
                display: "flex", gap: 10, alignItems: "center", textAlign: "left", padding: "10px 12px", borderRadius: 14, cursor: "pointer", fontFamily: "inherit",
                border: actif ? "1px solid transparent" : "1px solid var(--border)", background: actif ? "var(--fond-marque, var(--accent))" : "var(--surface)", color: actif ? "#fff" : "var(--text)",
                boxShadow: actif ? "0 6px 16px color-mix(in srgb, var(--copro-fort) 30%, transparent)" : "none",
              }}
            >
              <span style={{
                width: 28, height: 28, borderRadius: "50%", flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13,
                background: e.fait ? "var(--success)" : actif ? "rgba(255,255,255,0.22)" : "var(--surface-alt)", color: e.fait || actif ? "#fff" : "var(--text-muted)",
              }}>{e.fait ? "✓" : i + 1}</span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 13.5 }}>{e.label}</span>
                <span style={{ display: "block", fontSize: 11.5, opacity: 0.85 }}>{e.detail}</span>
              </span>
            </button>
          );
        })}
      </nav>

      <Erreur texte={api.erreur} />

      {onglet === "ODJ" && (
        <>
          <OrdreDuJour points={points} api={api} base={base} />
          <Renseignements a={a} batiments={batiments} unites={unites} api={api} base={base} />
        </>
      )}
      {onglet === "CONVOCATION" && <Convocation a={a} points={points} unites={unites} api={api} base={base} courriel={courriel} reste={reste} fenetre={fenetre} />}
      {onglet === "SEANCE" && (
        <>
          <Quorum q={q} reste={reste} a={a} />
          {a.voteDistance && <SeanceDistance a={a} points={points} reste={reste} />}
          <Registre liste={liste} presences={presences} majPresence={majPresence} reste={reste} a={a} api={api} base={base} setPresences={setPresences} />
          <Deliberations points={points} liste={liste} q={q} api={api} base={base} a={a} reste={reste} />
        </>
      )}
      {onglet === "PV" && <ProcesVerbal a={a} points={points} liste={liste} q={q} api={api} base={base} reste={reste} />}

      <p style={{ ...note, marginTop: 18 }}>
        Règles reprises du Code civil du Québec : quorum de la majorité des voix, présents ou représentés ; majorités des articles 1096 à 1098 ;
        droit de vote retiré au copropriétaire en retard de plus de trois mois dans ses charges communes (art. 1094). La déclaration de
        copropriété peut prévoir d'autres règles — notamment le délai de l'avis de convocation : vérifie-la, et au besoin un conseiller juridique.
      </p>
    </div>
  );
}

function PuceBandeau({ children }) {
  return <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "rgba(255,255,255,0.18)", color: "#fff", border: "1px solid rgba(255,255,255,0.32)" }}>{children}</span>;
}

// Choix en segments (Présent / Procuration / Absent ; Pour / Contre / Abstention)
function Segmente({ options, valeur, onChange, couleurs = {}, label, disabled }) {
  return (
    <div role="group" aria-label={label} style={{ display: "inline-flex", border: "1px solid var(--border)", borderRadius: 999, overflow: "hidden", flexShrink: 0 }}>
      {options.map((o, i) => {
        const actif = o.code === valeur;
        return (
          <button
            key={o.code} type="button" aria-pressed={actif} disabled={disabled} onClick={() => onChange(actif && o.retirable ? null : o.code)}
            style={{
              border: "none", borderLeft: i ? "1px solid var(--border)" : "none", borderRadius: 0, padding: "6px 11px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
              background: actif ? couleurs[o.code] || "var(--fond-marque, var(--accent))" : "var(--surface)", color: actif ? "#fff" : "var(--text)",
            }}
          >{o.court || o.label}</button>
        );
      })}
    </div>
  );
}

// ---------- 1. Ordre du jour ----------

function OrdreDuJour({ points, api, base }) {
  const [edition, setEdition] = useState(null); // id du point, ou "nouveau"
  const nbVotes = points.filter((p) => p.vote).length;
  return (
    <Panneau icone="liste" teinte={TEINTE_COPRO} titre="Ordre du jour" sousTitre={`${points.length} point${s(points.length)} · ${nbVotes} à voter — il accompagne l'avis de convocation`}>
      {points.length === 0 && <Vide>Aucun point pour le moment.</Vide>}
      {points.map((p, i) => edition === p.id ? (
        <FormPoint key={p.id} point={p} api={api} url={`${base}/points/${p.id}`} methode="PATCH" onFini={() => setEdition(null)} />
      ) : (
        <div key={p.id} style={{ display: "flex", gap: 10, padding: "10px 0", borderTop: i ? "1px solid var(--border)" : "none", alignItems: "flex-start" }}>
          <span style={{ width: 26, height: 26, borderRadius: "50%", flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12.5, fontWeight: 800, background: "var(--copro-fond)", color: "var(--copro)" }}>{i + 1}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{p.titre}</div>
            {p.vote && (
              <span style={{ display: "inline-block", marginTop: 3, fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "var(--copro-fond)", color: "var(--copro)" }}>
                🗳️ Vote · {trouver(MAJORITES, p.majorite)?.court}
              </span>
            )}
            {p.description && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 4, whiteSpace: "pre-wrap" }}>{p.description}</div>}
          </div>
          <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
            <BoutonIcone titre="Monter" disabled={i === 0} onClick={() => api.appeler(`${base}/points/${p.id}`, "PATCH", { deplacer: "haut" })}>▲</BoutonIcone>
            <BoutonIcone titre="Descendre" disabled={i === points.length - 1} onClick={() => api.appeler(`${base}/points/${p.id}`, "PATCH", { deplacer: "bas" })}>▼</BoutonIcone>
            <BoutonIcone titre="Modifier" onClick={() => setEdition(p.id)}>✏️</BoutonIcone>
            <BoutonIcone titre="Retirer" onClick={() => window.confirm(`Retirer « ${p.titre} » de l'ordre du jour ?`) && api.appeler(`${base}/points/${p.id}`, "DELETE")}>✕</BoutonIcone>
          </div>
        </div>
      ))}
      {edition === "nouveau" ? (
        <FormPoint api={api} url={`${base}/points`} methode="POST" onFini={() => setEdition(null)} />
      ) : (
        <button type="button" onClick={() => setEdition("nouveau")} style={{ ...boutonDiscret, marginTop: 8 }}>＋ Ajouter un point</button>
      )}
      <details style={{ marginTop: 12 }}>
        <summary style={{ fontSize: 12.5, fontWeight: 700, color: "var(--accent)", cursor: "pointer" }}>Quelle majorité choisir ?</summary>
        <ul style={{ fontSize: 12.5, lineHeight: 1.6, margin: "8px 0 0 18px", padding: 0 }}>
          <li><strong>Majorité simple</strong> (art. 1096) : la plupart des décisions — élections, ordre du jour, procès-verbal, contrats et travaux d'entretien.</li>
          <li><strong>Trois quarts des voix des présents ou représentés</strong> (art. 1097) : acquisition ou aliénation d'un immeuble par le syndicat, travaux de transformation, d'agrandissement ou d'amélioration des parties communes et la répartition de leur coût, modification de l'acte constitutif.</li>
          <li><strong>Trois quarts des copropriétaires et 90 % des voix de tous</strong> (art. 1098) : changer la destination de l'immeuble, aliéner des parties communes nécessaires à sa destination.</li>
          <li><strong>Majorité des voix de tous les copropriétaires</strong> : quand la déclaration de copropriété l'exige.</li>
        </ul>
        <p style={note}>Résumé du Code civil du Québec : ta déclaration de copropriété peut prévoir d'autres règles.</p>
      </details>
    </Panneau>
  );
}

function BoutonIcone({ titre, onClick, disabled, children }) {
  return (
    <button type="button" title={titre} aria-label={titre} onClick={onClick} disabled={disabled}
      style={{ width: 30, height: 30, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text-muted)", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.35 : 1, fontSize: 12, padding: 0, fontFamily: "inherit" }}>
      {children}
    </button>
  );
}

function FormPoint({ point, api, url, methode, onFini }) {
  const [v, setV] = useState({ titre: point?.titre || "", description: point?.description || "", vote: point?.vote || false, majorite: point?.majorite || "SIMPLE" });
  async function enregistrer(e) {
    e.preventDefault();
    if (await api.appeler(url, methode, v)) onFini();
  }
  return (
    <form onSubmit={enregistrer} style={{ background: "var(--surface-alt)", borderRadius: 12, padding: 12, margin: "8px 0" }}>
      <label style={labelStyle} htmlFor="pt-titre">Point</label>
      <input id="pt-titre" style={champStyle} value={v.titre} onChange={(e) => setV({ ...v, titre: e.target.value })} required maxLength={200} placeholder="Ex. Remplacement de la toiture" autoFocus />
      <label style={labelStyle} htmlFor="pt-desc">{v.vote ? "Proposition soumise au vote" : "Présentation (facultatif)"}</label>
      <textarea id="pt-desc" style={{ ...champStyle, minHeight: 64, resize: "vertical" }} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} maxLength={4000}
        placeholder={v.vote ? "Il est proposé que le syndicat accorde le contrat de… au montant de…" : ""} />
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, fontWeight: 600, margin: "2px 0 8px" }}>
        <input type="checkbox" checked={v.vote} onChange={(e) => setV({ ...v, vote: e.target.checked })} /> Ce point est soumis au vote
      </label>
      {v.vote && (
        <>
          <label style={labelStyle} htmlFor="pt-maj">Majorité requise</label>
          <select id="pt-maj" style={champStyle} value={v.majorite} onChange={(e) => setV({ ...v, majorite: e.target.value })}>
            {MAJORITES.map((m) => <option key={m.code} value={m.code}>{m.label}{m.article ? ` (${m.article})` : ""}</option>)}
          </select>
        </>
      )}
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button type="submit" disabled={api.enCours} style={petitBouton}>{methode === "POST" ? "Ajouter" : "Enregistrer"}</button>
        <button type="button" onClick={onFini} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>Annuler</button>
      </div>
    </form>
  );
}

function Renseignements({ a, batiments, unites, api, base }) {
  const router = useRouter();
  const [edition, setEdition] = useState(false);
  const [v, setV] = useState({ titre: a.titre, type: a.type, date: a.date.slice(0, 10), heure: a.heure || "", lieu: a.lieu || "", batimentId: a.batimentId || "", voteDistance: Boolean(a.voteDistance), lienVisio: a.lienVisio || "" });
  const maj = (k) => (e) => setV({ ...v, [k]: e.target.value });
  async function enregistrer(e) {
    e.preventDefault();
    if (await api.appeler(base, "PATCH", v)) setEdition(false);
  }
  async function supprimer() {
    if (!window.confirm(`Supprimer « ${a.titre} » avec son ordre du jour, son registre et ses votes ? Les documents déjà rangés (avis, procès-verbal) restent dans Documents.`)) return;
    if (await api.appeler(base, "DELETE")) router.push("/copropriete/assemblees");
  }
  const lignes = [
    ["Type", libelle(TYPES_ASSEMBLEE, a.type)],
    ["Date", majuscule(dateAssemblee(a))],
    ["Lieu", a.lieu || "À préciser"],
    ["À distance", a.voteDistance ? `Oui — participation et vote au portail${a.lienVisio ? ", avec la réunion en ligne" : ""}` : "Non"],
    ["Convoqués", `${a.batiment ? `Bâtiment ${a.batiment.nom}` : "Toute la copropriété"} — ${unites.length} unité${s(unites.length)}`],
    ["Statut", libelle(STATUTS_ASSEMBLEE, a.statut)],
  ];
  return (
    <Panneau
      icone="calendrier" teinte={TEINTES.neutre} titre="Renseignements"
      droite={!edition && <button type="button" onClick={() => setEdition(true)} style={{ background: "none", border: "none", color: "var(--accent)", fontWeight: 700, cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>Modifier</button>}
    >
      {edition ? (
        <form onSubmit={enregistrer}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))", gap: "0 10px" }}>
            <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle} htmlFor="r-titre">Titre</label><input id="r-titre" style={champStyle} value={v.titre} onChange={maj("titre")} required maxLength={200} /></div>
            <div><label style={labelStyle} htmlFor="r-type">Type</label>
              <select id="r-type" style={champStyle} value={v.type} onChange={maj("type")}>{TYPES_ASSEMBLEE.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}</select></div>
            <div><label style={labelStyle} htmlFor="r-date">Date</label><input id="r-date" type="date" style={champStyle} value={v.date} onChange={maj("date")} required /></div>
            <div><label style={labelStyle} htmlFor="r-heure">Heure</label><input id="r-heure" type="time" style={champStyle} value={v.heure} onChange={maj("heure")} /></div>
            <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle} htmlFor="r-lieu">Lieu</label><input id="r-lieu" style={champStyle} value={v.lieu} onChange={maj("lieu")} maxLength={300} /></div>
            <label style={{ gridColumn: "1 / -1", display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, margin: "2px 0 10px", cursor: "pointer" }}>
              <input type="checkbox" checked={v.voteDistance} onChange={(e) => setV({ ...v, voteDistance: e.target.checked })} style={{ marginTop: 3 }} />
              <span><strong>Participation et vote à distance</strong> (art. 1090 C.c.Q.) — le jour de l'assemblée, chaque copropriétaire s'inscrit et vote depuis son espace copropriétaire ; tu ouvres le vote de chaque point pendant la séance. Vérifie que ta déclaration de copropriété ne l'interdit pas.</span>
            </label>
            {v.voteDistance && <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle} htmlFor="r-visio">Lien de la réunion en ligne (facultatif : Zoom, Teams, Meet…)</label><input id="r-visio" type="url" placeholder="https://" style={champStyle} value={v.lienVisio} onChange={maj("lienVisio")} maxLength={500} /></div>}
            {batiments.length > 1 && (
              <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle} htmlFor="r-bat">Copropriétaires convoqués</label>
                <select id="r-bat" style={champStyle} value={v.batimentId} onChange={maj("batimentId")}>
                  <option value="">Toute la copropriété (tous les bâtiments)</option>
                  {batiments.map((b) => <option key={b.id} value={b.id}>Bâtiment {b.nom} seulement</option>)}
                </select></div>
            )}
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button type="submit" disabled={api.enCours} style={petitBouton}>Enregistrer</button>
            <button type="button" onClick={() => setEdition(false)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>Annuler</button>
          </div>
        </form>
      ) : (
        lignes.map(([k, x]) => <div key={k} className="ligne-info"><span>{k}</span><span style={{ textAlign: "right" }}>{x}</span></div>)
      )}
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 12 }}>
        {a.statut === "ANNULEE" || a.statut === "TENUE" ? (
          <button type="button" style={{ ...boutonDiscret }} onClick={() => api.appeler(base, "PATCH", { statut: a.convoqueeLe ? "CONVOQUEE" : "PREPARATION" })}>↺ Rouvrir l'assemblée</button>
        ) : (
          <button type="button" style={{ ...boutonDiscret, color: "var(--danger)" }} onClick={() => window.confirm("Annuler cette assemblée ? Préviens les copropriétaires déjà convoqués.") && api.appeler(base, "PATCH", { statut: "ANNULEE" })}>Annuler l'assemblée</button>
        )}
        <button type="button" style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }} onClick={supprimer}>Supprimer</button>
      </div>
    </Panneau>
  );
}

// ---------- 2. Avis de convocation ----------

function Convocation({ a, points, unites, api, base, courriel, reste, fenetre }) {
  const [resultat, setResultat] = useState(null);
  // Une fois par copropriétaire, avec ses unités
  const gens = [];
  const parId = new Map();
  for (const u of unites) for (const c of u.proprietaires) {
    if (!parId.has(c.id)) { const g = { ...c, unites: [] }; parId.set(c.id, g); gens.push(g); }
    parId.get(c.id).unites.push(u.libelle);
  }
  gens.sort((x, y) => x.nom.localeCompare(y.nom, "fr"));
  const valide = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.courriel || "");
  const avecCourriel = gens.filter(valide).length;
  const unitesSansProprio = unites.filter((u) => u.proprietaires.length === 0);
  const fermee = a.statut === "TENUE" || a.statut === "ANNULEE";

  async function envoyer() {
    if (!window.confirm(`Envoyer l'avis de convocation par courriel à ${avecCourriel} copropriétaire${s(avecCourriel)} ?`)) return;
    const d = await api.appeler(`${base}/convocation`, "POST");
    if (d) setResultat(d);
  }

  let fenetreBloc = null;
  if (a.convoqueeLe) fenetreBloc = { c: "var(--success)", t: `✅ Convoquée le ${dateLisible(a.convoqueeLe)} — ${a.convoqueeA || ""}` };
  else if (reste < 0) fenetreBloc = { c: "var(--text-muted)", t: "La date de l'assemblée est passée." };
  else if (fenetre.etat === "TROP_TOT") fenetreBloc = { c: "var(--bleu)", t: `À envoyer du ${dateLisible(fenetre.du)} au ${dateLisible(fenetre.au)} : au plus ${DELAI_MAX} et au moins ${DELAI_MIN} jours avant l'assemblée (délai usuel).` };
  else if (fenetre.etat === "OUVERTE") fenetreBloc = { c: "var(--avertissement)", t: `À envoyer d'ici le ${dateLisible(fenetre.au)} : au moins ${DELAI_MIN} jours avant l'assemblée (délai usuel).` };
  else fenetreBloc = { c: "var(--danger)", t: `L'assemblée a lieu ${quand(reste)} : le délai usuel de l'avis est d'au moins ${DELAI_MIN} jours. Vérifie le délai prévu à ta déclaration, ou reporte l'assemblée.` };

  return (
    <>
      <Panneau icone="courriel" teinte={TEINTE_COPRO} titre="Avis de convocation" sousTitre="Date, lieu, ordre du jour et une page de procuration, en PDF">
        <div style={{ borderLeft: `4px solid ${fenetreBloc.c}`, background: `color-mix(in srgb, ${fenetreBloc.c} 9%, var(--surface))`, borderRadius: 10, padding: "9px 12px", fontSize: 13, marginBottom: 12 }}>{fenetreBloc.t}</div>
        {points.length === 0 && <Alerte>Prépare d'abord l'ordre du jour : il accompagne l'avis.</Alerte>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <a href={`${base}/convocation`} target="_blank" rel="noreferrer" style={{ ...boutonDiscret, textDecoration: "none" }}>📄 Voir l'avis (PDF)</a>
          {courriel && !fermee && reste >= 0 && points.length > 0 && (
            <button type="button" onClick={envoyer} disabled={api.enCours || avecCourriel === 0} style={petitBouton}>
              {api.enCours ? "Envoi…" : `✉️ ${a.convoqueeLe ? "Renvoyer" : "Envoyer"} par courriel (${avecCourriel})`}
            </button>
          )}
          {!a.convoqueeLe && !fermee && points.length > 0 && (
            <button type="button" style={boutonDiscret} onClick={() => window.confirm("L'avis a été remis en main propre ou envoyé par la poste à chaque copropriétaire ? Il sera rangé dans Documents et l'assemblée sera « Convoquée ».") && api.appeler(`${base}/convocation`, "POST", { manuel: true })}>
              📮 Remis en main propre ou par la poste
            </button>
          )}
        </div>
        {resultat && (
          <p role="status" style={{ ...note, color: resultat.envoyes ? "var(--success)" : "var(--danger)", fontWeight: 700 }}>
            {resultat.envoyes ? `Avis envoyé à ${resultat.envoyes} copropriétaire${s(resultat.envoyes)} et rangé dans Documents.` : "Aucun courriel n'est parti."}
            {resultat.echecs?.length ? ` Refusés : ${resultat.echecs.map((x) => x.a).join(", ")}.` : ""}
            {resultat.sansCourriel?.length ? ` Sans courriel (à remettre autrement) : ${resultat.sansCourriel.join(", ")}.` : ""}
          </p>
        )}
        {!courriel && <p style={note}>L'envoi de courriel n'est pas configuré pour cette installation : imprime l'avis et remets-le en main propre ou par la poste, puis note-le ici.</p>}
        <p style={note}>L'avis rangé dans Documents (Avis et communications) est visible au portail des copropriétaires.</p>
      </Panneau>

      <Panneau icone="utilisateurs" teinte={TEINTES.neutre} titre="Copropriétaires convoqués" sousTitre={`${gens.length} copropriétaire${s(gens.length)} · ${avecCourriel} avec un courriel`}>
        {gens.length === 0 && <Vide>Aucun copropriétaire inscrit sur les unités convoquées.</Vide>}
        {gens.map((g) => (
          <div key={g.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "7px 0", borderTop: "1px solid var(--border)", fontSize: 13, flexWrap: "wrap" }}>
            <span style={{ minWidth: 0 }}><Link href={`/copropriete/coproprietaires/${g.id}`} style={{ ...lien, fontWeight: 700 }}>{g.nom}</Link> <span style={{ color: "var(--text-muted)" }}>· {g.unites.join(", ")}</span></span>
            <span style={{ color: valide(g) ? "var(--text-muted)" : "var(--danger)", fontWeight: valide(g) ? 400 : 700 }}>{valide(g) ? g.courriel : "sans courriel"}</span>
          </div>
        ))}
        {unitesSansProprio.length > 0 && <p style={{ ...note, color: "var(--danger)" }}>Sans propriétaire inscrit : {unitesSansProprio.map((u) => u.libelle).join(", ")}.</p>}
      </Panneau>

      {a.type === "ANNUELLE" && (
        <Panneau icone="document" teinte={TEINTES.neutre} titre="À joindre à l'avis de l'assemblée annuelle">
          <ul style={{ fontSize: 13, lineHeight: 1.7, margin: "0 0 0 18px", padding: 0 }}>{A_JOINDRE_ANNUELLE.map((x) => <li key={x}>{x}</li>)}</ul>
          <p style={note}>Dépose-les dans <Link href="/copropriete/documents" style={lien}>Documents</Link>, visibles au portail des copropriétaires, ou joins-les à l'envoi par la poste. Le courriel de l'avis joint l'avis seulement.</p>
        </Panneau>
      )}
    </>
  );
}

// ---------- 3. Présences et votes ----------

function Quorum({ q, reste, a }) {
  const atteint = q.atteint;
  const c = atteint ? "var(--success)" : "var(--avertissement)";
  return (
    <Panneau icone="balance" teinte={atteint ? TEINTES.vert : TEINTES.ambre} titre={atteint ? "Quorum atteint" : "Quorum non atteint"}
      sousTitre={`${pc(q.voixPresentes)} des voix présentes ou représentées — il faut plus de 50 %`}>
      <div role="img" aria-label={`Voix présentes ou représentées : ${pc(q.pourcent)}`} style={{ position: "relative", height: 16, borderRadius: 999, background: "var(--surface-alt)", overflow: "hidden", border: "1px solid var(--border)" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.min(100, q.pourcent)}%`, background: c, transition: "width 0.25s" }} />
        <div style={{ position: "absolute", left: "50%", top: -2, bottom: -2, width: 2, background: "var(--text)" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}><span>0 %</span><span>50 %</span><span>100 %</span></div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
        <Puce c="var(--success)">{q.presents} présent{s(q.presents)}</Puce>
        {q.distance > 0 && <Puce c={COULEURS_PRESENCE.DISTANCE}>{q.distance} à distance</Puce>}
        <Puce c="var(--bleu)">{q.procurations} procuration{s(q.procurations)}</Puce>
        {q.prives > 0 && <Puce c="var(--danger)">{q.prives} sans droit de vote</Puce>}
      </div>
      {reste > 0 && a.statut !== "TENUE" && <p style={note}>Le registre se remplit le jour de l'assemblée ; note déjà les procurations reçues.</p>}
      {a.statut === "TENUE" && <p style={note}>Assemblée tenue : le droit de vote est figé au jour de l'assemblée. Après une correction, range de nouveau le procès-verbal.</p>}
    </Panneau>
  );
}

// Séance à distance : où en est la participation, et la page relue toute
// seule pendant la séance pour voir arriver les inscriptions et les votes
function SeanceDistance({ a, points, reste }) {
  const router = useRouter();
  const etat = etatDistance(a);
  const inscrits = Object.keys(a.distance || {}).length;
  const ouverts = points.filter((p) => p.voteOuvert);
  useEffect(() => {
    if (!etat.ouvert) return undefined;
    const t = setInterval(() => router.refresh(), 8000);
    return () => clearInterval(t);
  }, [etat.ouvert, router]);
  return (
    <Panneau icone="globe" teinte={{ couleur: COULEURS_PRESENCE.DISTANCE, fond: "color-mix(in srgb, #7a5cc4 14%, var(--surface))" }} titre="Participation à distance"
      sousTitre={etat.ouvert ? `${inscrits} unité${s(inscrits)} inscrite${s(inscrits)} à distance · ${ouverts.length ? `vote ouvert : ${ouverts.map((p) => p.titre).join(", ")}` : "aucun vote ouvert"}` : etat.raison}>
      <p style={{ ...note, marginTop: 0 }}>
        Le jour de l'assemblée, chaque copropriétaire choisit « Je participe à distance » dans son espace copropriétaire (le lien est dans le courriel de l'avis de convocation) : il est compté présent.
        Pendant la séance, ouvre le vote de chaque point avec « 🌐 Ouvrir le vote à distance », puis ferme-le avant d'annoncer le résultat. Le vote exprimé à distance l'emporte pour son unité ; il est noté avec le nom de la personne et l'heure.
        {etat.ouvert && " Cette page se met à jour toute seule."}
      </p>
      {a.lienVisio && <a href={a.lienVisio} target="_blank" rel="noreferrer" style={{ ...lien, display: "inline-block", marginTop: 8 }}>🎥 Ouvrir la réunion en ligne</a>}
      {reste > 0 && !a.convoqueeLe && <p style={note}>Envoie l'avis de convocation par courriel : chacun y reçoit le lien de son espace copropriétaire.</p>}
    </Panneau>
  );
}

function Puce({ c, children }) {
  return <span style={{ fontSize: 12, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: `color-mix(in srgb, ${c} 13%, var(--surface))`, border: `1px solid color-mix(in srgb, ${c} 38%, transparent)` }}>{children}</span>;
}

function Registre({ liste, presences, majPresence, api, base, setPresences, a }) {
  const [filtre, setFiltre] = useState("");
  const f = filtre.trim().toLowerCase();
  const affiches = f ? liste.filter((e) => `${e.libelle} ${e.proprietaires.map((x) => x.nom).join(" ")} ${e.mandataire}`.toLowerCase().includes(f)) : liste;
  function tousAbsents() {
    if (!window.confirm("Remettre tout le registre à « Absent » ? Les procurations notées et les inscriptions à distance seront effacées.")) return;
    setPresences({});
    api.appeler(base, "PATCH", { presences: {} });
  }
  return (
    <Panneau icone="liste" teinte={TEINTE_COPRO} titre="Registre des présences" sousTitre={`${liste.length} unité${s(liste.length)} — chacune vote selon sa quote-part`}
      droite={<button type="button" onClick={tousAbsents} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 12.5, fontFamily: "inherit", fontWeight: 700 }}>Tous absents</button>}>
      {liste.length > 8 && <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder="Chercher une unité ou un nom" style={{ ...champStyle, marginBottom: 6 }} />}
      {affiches.map((e) => (
        <div key={e.uniteId} style={{ display: "flex", flexWrap: "wrap", gap: "6px 12px", alignItems: "center", padding: "10px 0", borderTop: "1px solid var(--border)" }}>
          <div style={{ flex: "1 1 210px", minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
              <span style={{ display: "inline-block", width: 9, height: 9, borderRadius: "50%", marginRight: 7, background: COULEURS_PRESENCE[e.presence] }} />
              {e.libelle} <span style={{ color: "var(--text-muted)", fontWeight: 600, fontSize: 12 }}>· {pc(e.voix)} des voix</span>
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{e.proprietaires.map((x) => x.nom).join(", ") || "Aucun propriétaire inscrit"}</div>
            {a.distance?.[e.uniteId] && (
              <div style={{ fontSize: 12, marginTop: 2, color: COULEURS_PRESENCE.DISTANCE, fontWeight: 700 }}>
                🌐 Inscrit à distance par {a.distance[e.uniteId].nom} à {heureCourte(a.distance[e.uniteId].le)}{e.presence !== "DISTANCE" ? " (le registre de la salle l'emporte)" : ""}
              </div>
            )}
            {e.retardGrave && (
              <div style={{ fontSize: 12, marginTop: 3, color: e.prive ? "var(--danger)" : "var(--success)", fontWeight: 700 }}>
                ⚠️ {e.joursRetard} jours de retard (plus de {JOURS_PRIVE_VOTE}) — {e.prive ? "sans droit de vote" : "vote rétabli"}
                {" "}<button type="button" onClick={() => majPresence(e.uniteId, { voteRetabli: e.prive })} style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontSize: 12, fontWeight: 700, padding: 0, fontFamily: "inherit" }}>
                  {e.prive ? "Rétablir (payé avant l'assemblée)" : "Retirer le vote"}
                </button>
              </div>
            )}
          </div>
          <Segmente label={`Présence — ${e.libelle}`} options={PRESENCES} valeur={e.presence} couleurs={COULEURS_PRESENCE} onChange={(presence) => majPresence(e.uniteId, { presence })} />
          {e.presence === "PROCURATION" && (
            <input
              key={`${e.uniteId}:${presences[e.uniteId]?.mandataire || ""}`} defaultValue={presences[e.uniteId]?.mandataire || ""} placeholder="Nom du mandataire (procuration)" maxLength={120}
              onBlur={(ev) => ev.target.value.trim() !== (presences[e.uniteId]?.mandataire || "") && majPresence(e.uniteId, { mandataire: ev.target.value.trim() })}
              style={{ ...champStyle, marginBottom: 0, flex: "1 1 100%" }}
            />
          )}
        </div>
      ))}
    </Panneau>
  );
}

function Deliberations({ points, liste, q, api, base, a, reste }) {
  return (
    <Panneau icone="balance" teinte={TEINTE_COPRO} titre="Délibérations" sousTitre="Votes et décisions de chaque point, repris au procès-verbal">
      {!q.atteint && <Alerte couleur="var(--avertissement)" fond="color-mix(in srgb, var(--avertissement) 10%, var(--surface))">Quorum non atteint : l'assemblée ne peut pas délibérer valablement. Elle est ajournée à une autre date (voir la déclaration de copropriété).</Alerte>}
      {points.length === 0 && <Vide>Aucun point à l'ordre du jour.</Vide>}
      {points.map((p, i) => <PointSeance key={p.id} p={p} i={i} liste={liste} api={api} base={base} distanceOuverte={a.voteDistance && a.statut === "CONVOQUEE" && reste === 0} />)}
    </Panneau>
  );
}

function PointSeance({ p, i, liste, api, base, distanceOuverte }) {
  const url = `${base}/points/${p.id}`;
  // Votes de la salle (modifiés ici) ; ceux exprimés à distance l'emportent
  // pour leur unité et ne se modifient pas d'ici
  const [votes, setVotes] = useState(p.votesSalle || {});
  useEffect(() => setVotes(p.votesSalle || {}), [p.votesSalle]);
  const distance = p.distance || {};
  const effectifs = { ...votes, ...Object.fromEntries(Object.entries(distance).map(([u, v]) => [u, v.choix])) };
  const [detail, setDetail] = useState(false);
  const votants = liste.filter((e) => e.votant);
  const r = p.vote ? resultatVote({ ...p, votes: effectifs }, liste) : null;
  const aVote = r && r.pour + r.contre + r.abstention > 0;
  const nbDistance = Object.keys(distance).length;

  function enregistrer(nouveaux, extra = {}) {
    setVotes(nouveaux);
    api.appeler(url, "PATCH", { votes: nouveaux, ...extra });
  }
  const tous = (choix) => enregistrer({ ...votes, ...Object.fromEntries(votants.filter((e) => !distance[e.uniteId]).map((e) => [e.uniteId, choix])) });

  return (
    <div style={{ padding: "12px 0", borderTop: i ? "1px solid var(--border)" : "none" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
        <strong style={{ fontSize: 14 }}>{i + 1}. {p.titre}</strong>
        {p.vote && <span style={{ fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "var(--copro-fond)", color: "var(--copro)" }}>🗳️ {r.regle.court}</span>}
      </div>
      {p.description && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 3, whiteSpace: "pre-wrap" }}>{p.description}</div>}

      {p.vote && (
        <div style={{ marginTop: 8 }}>
          <BarreVote r={r} />
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
            {aVote ? (
              <span style={{ fontWeight: 800, fontSize: 13.5, color: r.adopte ? "var(--success)" : "var(--danger)" }}>{r.adopte ? "✓ Adoptée" : "✕ Rejetée"}</span>
            ) : <span style={{ fontWeight: 700, fontSize: 13, color: "var(--text-muted)" }}>Aucun vote inscrit</span>}
            {p.voteOuvert && <span style={{ fontSize: 12, fontWeight: 800, color: COULEURS_PRESENCE.DISTANCE }}>🌐 Vote à distance ouvert</span>}
            {nbDistance > 0 && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{nbDistance} vote{s(nbDistance)} à distance</span>}
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Il faut {r.seuilTexte}{r.regle.nombre ? ` — ${r.nombrePour} sur ${r.nombreTotal} en nombre` : ""}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <button type="button" style={boutonDiscret} disabled={!votants.length} onClick={() => tous("POUR")}>Tous pour</button>
            <button type="button" style={boutonDiscret} disabled={!votants.length} onClick={() => tous("CONTRE")}>Tous contre</button>
            {aVote && <button type="button" style={{ ...boutonDiscret, color: "var(--text-muted)" }} onClick={() => window.confirm(`Effacer les votes de ce point${nbDistance ? `, y compris les ${nbDistance} vote${s(nbDistance)} exprimé${s(nbDistance)} à distance` : ""} ?`) && enregistrer({}, { effacerDistance: true })}>Effacer</button>}
            {distanceOuverte && (
              <button
                type="button" disabled={api.enCours}
                style={p.voteOuvert ? { ...petitBouton, background: "var(--danger)" } : { ...petitBouton, background: COULEURS_PRESENCE.DISTANCE }}
                onClick={() => api.appeler(url, "PATCH", { voteOuvert: !p.voteOuvert })}
              >
                {p.voteOuvert ? "⏹ Fermer le vote à distance" : "🌐 Ouvrir le vote à distance"}
              </button>
            )}
            <button type="button" style={{ ...boutonDiscret, borderColor: "var(--copro)" }} onClick={() => setDetail(!detail)} aria-expanded={detail}>{detail ? "▲ Masquer" : "▼ Unité par unité"} ({votants.length})</button>
          </div>
          {detail && (
            <div style={{ marginTop: 8, background: "var(--surface-alt)", borderRadius: 12, padding: "4px 12px" }}>
              {votants.length === 0 && <Vide>Personne n'est présent ou représenté avec le droit de vote : remplis d'abord le registre.</Vide>}
              {votants.map((e) => (
                <div key={e.uniteId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "7px 0", borderTop: "1px solid var(--border)", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13, minWidth: 0 }}><strong>{e.libelle}</strong> <span style={{ color: "var(--text-muted)", fontSize: 12 }}>· {pc(e.voix)}{e.presence === "PROCURATION" ? ` · procuration${e.mandataire ? ` (${e.mandataire})` : ""}` : ""}{e.presence === "DISTANCE" ? " · à distance" : ""}</span></span>
                  {distance[e.uniteId] ? (
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: COULEURS_VOTE[distance[e.uniteId].choix] }}>
                      🌐 {libelle(CHOIX_VOTE, distance[e.uniteId].choix)} <span style={{ fontWeight: 600, color: "var(--text-muted)" }}>— {distance[e.uniteId].nom}, {heureCourte(distance[e.uniteId].le)}</span>
                    </span>
                  ) : (
                    <Segmente
                      label={`Vote — ${e.libelle}`} options={CHOIX_VOTE.map((c) => ({ ...c, court: c.code === "ABSTENTION" ? "Abst." : c.label, retirable: true }))} valeur={votes[e.uniteId]} couleurs={COULEURS_VOTE}
                      onChange={(choix) => { const n = { ...votes }; if (choix) n[e.uniteId] = choix; else delete n[e.uniteId]; enregistrer(n); }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <textarea
        key={p.decision || ""} defaultValue={p.decision || ""} maxLength={8000} aria-label={`Décision — ${p.titre}`}
        placeholder={p.vote ? "Résolution au procès-verbal (ex. Il est résolu d'accorder le contrat à… pour…)" : "Notes au procès-verbal (facultatif)"}
        onBlur={(ev) => ev.target.value.trim() !== (p.decision || "") && api.appeler(url, "PATCH", { decision: ev.target.value })}
        style={{ ...champStyle, marginTop: 8, marginBottom: 0, minHeight: 44, resize: "vertical" }}
      />
    </div>
  );
}

// Barre du vote : pour, contre, abstention et sans vote, sur la base de la
// majorité (présents ou tous), avec le seuil à franchir
function BarreVote({ r }) {
  const base = r.base || 1;
  const parts = [
    ["pour", r.pour, COULEURS_VOTE.POUR], ["contre", r.contre, COULEURS_VOTE.CONTRE], ["abstention", r.abstention, COULEURS_VOTE.ABSTENTION],
    ["sans vote", r.sansVote, "color-mix(in srgb, var(--text-muted) 30%, transparent)"],
  ];
  return (
    <div>
      <div role="img" aria-label={`Pour ${pc(r.pourcentPour)}`} style={{ position: "relative", display: "flex", height: 14, borderRadius: 999, overflow: "hidden", background: "var(--surface-alt)", border: "1px solid var(--border)" }}>
        {parts.map(([k, v, c]) => v > 0 && <div key={k} title={`${k} : ${pc((v / base) * 100)}`} style={{ width: `${(v / base) * 100}%`, background: c, transition: "width 0.25s" }} />)}
        <div style={{ position: "absolute", left: `${r.regle.seuil * 100}%`, top: -2, bottom: -2, width: 2, background: "var(--text)" }} />
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}>
        {parts.slice(0, 3).map(([k, v, c]) => <span key={k}><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: c, marginRight: 4 }} />{majuscule(k)} {pc(r.base > 0 ? (v / r.base) * 100 : 0)}</span>)}
        <span>│ seuil de {Math.round(r.regle.seuil * 100)} %</span>
      </div>
    </div>
  );
}

// ---------- 4. Procès-verbal ----------

function ProcesVerbal({ a, points, liste, q, api, base, reste }) {
  const [v, setV] = useState({ president: a.president || "", secretaire: a.secretaire || "", ouverteA: a.ouverteA || "", leveeA: a.leveeA || "", notes: a.notes || "" });
  const [range, setRange] = useState(null);
  const maj = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const modifie = Object.entries(v).some(([k, x]) => x !== (a[k] || ""));
  async function enregistrer(e) {
    e.preventDefault();
    await api.appeler(base, "PATCH", v);
  }
  async function ranger() {
    if (modifie && !(await api.appeler(base, "PATCH", v))) return;
    const d = await api.appeler(`${base}/proces-verbal`, "POST");
    if (d) setRange(d);
  }
  const avant = reste > 0;
  return (
    <>
      <Panneau icone="crayon" teinte={TEINTE_COPRO} titre="Procès-verbal" sousTitre="Présidence, heures et notes ; les présences, le quorum et les votes y sont repris tout seuls">
        <form onSubmit={enregistrer}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))", gap: "0 10px" }}>
            <div><label style={labelStyle} htmlFor="pv-pres">Président d'assemblée</label><input id="pv-pres" style={champStyle} value={v.president} onChange={maj("president")} maxLength={120} /></div>
            <div><label style={labelStyle} htmlFor="pv-sec">Secrétaire d'assemblée</label><input id="pv-sec" style={champStyle} value={v.secretaire} onChange={maj("secretaire")} maxLength={120} /></div>
            <div><label style={labelStyle} htmlFor="pv-ouv">Ouverture</label><input id="pv-ouv" type="time" style={champStyle} value={v.ouverteA} onChange={maj("ouverteA")} /></div>
            <div><label style={labelStyle} htmlFor="pv-lev">Levée</label><input id="pv-lev" type="time" style={champStyle} value={v.leveeA} onChange={maj("leveeA")} /></div>
            <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle} htmlFor="pv-notes">Notes (questions, varia…)</label>
              <textarea id="pv-notes" style={{ ...champStyle, minHeight: 80, resize: "vertical" }} value={v.notes} onChange={maj("notes")} maxLength={8000} /></div>
          </div>
          <button type="submit" disabled={api.enCours || !modifie} style={petitBouton}>Enregistrer</button>
        </form>
      </Panneau>

      <Panneau icone="livre" teinte={TEINTES.neutre} titre="Résumé" sousTitre={`Quorum ${q.atteint ? "atteint" : "non atteint"} — ${pc(q.pourcent)} des voix · ${q.presents} présent${s(q.presents)}, ${q.procurations} par procuration`}>
        {points.map((p, i) => {
          const r = p.vote ? resultatVote(p, liste) : null;
          const aVote = r && r.pour + r.contre + r.abstention > 0;
          return (
            <div key={p.id} style={{ display: "flex", gap: 10, justifyContent: "space-between", padding: "7px 0", borderTop: i ? "1px solid var(--border)" : "none", fontSize: 13, flexWrap: "wrap" }}>
              <span style={{ minWidth: 0, flex: "1 1 220px" }}>{i + 1}. {p.titre}{p.decision ? <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{p.decision.length > 140 ? `${p.decision.slice(0, 140)}…` : p.decision}</span> : null}</span>
              {p.vote && <span style={{ fontWeight: 700, color: !aVote ? "var(--text-muted)" : r.adopte ? "var(--success)" : "var(--danger)" }}>{!aVote ? "Pas de vote" : r.adopte ? `Adoptée · ${pc(r.pourcentPour)}` : `Rejetée · ${pc(r.pourcentPour)}`}</span>}
            </div>
          );
        })}
      </Panneau>

      <Panneau icone="document" teinte={a.pvDocumentId ? TEINTES.vert : TEINTE_COPRO} titre="Ranger au dossier" sousTitre={a.pvDocumentId ? "Rangé dans Documents (Procès-verbaux des assemblées), visible au portail" : "Le procès-verbal va dans Documents, visible au portail des copropriétaires"}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <a href={`${base}/proces-verbal`} target="_blank" rel="noreferrer" style={{ ...boutonDiscret, textDecoration: "none" }}>📄 Aperçu (PDF)</a>
          {a.statut !== "ANNULEE" && (
            <button type="button" onClick={ranger} disabled={api.enCours || avant} style={petitBouton}>
              🗄️ {a.pvDocumentId ? "Mettre à jour le procès-verbal rangé" : "Ranger au dossier — assemblée tenue"}
            </button>
          )}
          {a.pvDocumentId && <a href={`/api/copropriete/documents/${a.pvDocumentId}`} target="_blank" rel="noreferrer" style={lien}>Ouvrir le procès-verbal rangé</a>}
        </div>
        {avant && <p style={note}>À ranger après l'assemblée ({quand(reste)}).</p>}
        {range && <p role="status" style={{ ...note, color: "var(--success)", fontWeight: 700 }}>Procès-verbal rangé dans Documents.</p>}
      </Panneau>
    </>
  );
}
