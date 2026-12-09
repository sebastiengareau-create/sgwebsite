"use client";

// Assemblées au portail du copropriétaire : date, lieu et ordre du jour des
// assemblées où il est convoqué, et, quand l'assemblée se tient aussi à
// distance (art. 1090 C.c.Q.), le jour même : « Je participe à distance »,
// puis le vote de chaque point dès que l'administration en ouvre le vote.
// L'état est relu toutes les quelques secondes pendant la séance
// (/api/portail-copro/<jeton>/assemblees ; serveur : lib/assemblees.js).

import { useEffect, useState } from "react";
import { CHOIX_VOTE, MAJORITES, TYPES_ASSEMBLEE, dateAssemblee, joursAvant } from "@/lib/assembleesCalculs";
import { libelle } from "@/lib/coproprieteCalculs";
import { boutonPrincipal } from "@/app/copropriete/ui";
import { TEINTES, TitrePanneau, Pastille, stylePanneau } from "@/app/components/StyleSection";

const s = (n) => (n > 1 ? "s" : "");
const COULEURS = Object.fromEntries(CHOIX_VOTE.map((c) => [c.code, c.couleur]));
const RELIRE_MS = 8000;

export default function AssembleesPortail({ jeton, assemblees: depart }) {
  const [assemblees, setAssemblees] = useState(depart || []);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState("");
  const enSeance = assemblees.some((a) => a.distance?.ouvert);

  // Pendant la séance : relire pour voir les votes qui s'ouvrent et se ferment
  useEffect(() => {
    if (!enSeance) return undefined;
    const t = setInterval(async () => {
      const r = await fetch(`/api/portail-copro/${jeton}/assemblees`, { cache: "no-store" }).catch(() => null);
      const d = await r?.json().catch(() => null);
      if (d?.assemblees) setAssemblees(d.assemblees);
    }, RELIRE_MS);
    return () => clearInterval(t);
  }, [enSeance, jeton]);

  async function envoyer(a, corps, cle) {
    setErreur("");
    setEnCours(cle);
    const r = await fetch(`/api/portail-copro/${jeton}/assemblees/${a.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setEnCours("");
    if (!r?.ok) return setErreur(d?.erreur || "Envoi impossible. Vérifiez votre connexion et réessayez.");
    if (d.assemblees) setAssemblees(d.assemblees);
  }

  if (assemblees.length === 0) {
    return (
      <div style={stylePanneau}>
        <TitrePanneau icone="urne" teinte={TEINTES.bleu} titre="Assemblées" />
        <p style={{ fontSize: 13.5, color: "var(--text-muted)", margin: 0 }}>Aucune assemblée à venir. Les avis de convocation et les procès-verbaux sont dans vos documents.</p>
      </div>
    );
  }

  return (
    <>
      {erreur && <div role="alert" style={{ border: "1px solid var(--danger)", borderRadius: 12, padding: "10px 14px", marginBottom: 12, fontSize: 13.5, color: "var(--danger)", fontWeight: 700 }}>{erreur}</div>}
      {assemblees.map((a) => <Assemblee key={a.id} a={a} envoyer={envoyer} enCours={enCours} />)}
    </>
  );
}

function Assemblee({ a, envoyer, enCours }) {
  const reste = joursAvant(a);
  const ouvert = a.distance?.ouvert;
  const aDistance = a.unites.filter((u) => u.presence === "DISTANCE");
  const ailleurs = a.unites.filter((u) => u.presence === "PRESENT" || u.presence === "PROCURATION");
  const quand = reste === 0 ? "Aujourd'hui" : reste === 1 ? "Demain" : `Dans ${reste} jours`;
  return (
    <div style={{ ...stylePanneau, border: ouvert ? "1.5px solid var(--marque)" : stylePanneau.border }}>
      <TitrePanneau
        icone="urne" teinte={TEINTES.bleu} titre={a.titre}
        sousTitre={[libelle(TYPES_ASSEMBLEE, a.type), dateAssemblee(a), a.lieu].filter(Boolean).join(" · ")}
        droite={<Pastille couleur={reste === 0 ? "var(--success)" : TEINTES.bleu.couleur} fond={reste === 0 ? "var(--success-fond)" : TEINTES.bleu.fond}>{a.statut === "TENUE" ? "Terminée" : quand}</Pastille>}
      />

      {a.voteDistance && (
        <div style={{ borderRadius: 12, padding: "10px 12px", marginBottom: 12, background: "var(--surface-alt)", fontSize: 13.5 }}>
          <strong>🌐 Participation à distance</strong>
          {!ouvert && <div style={{ color: "var(--text-muted)", marginTop: 2 }}>{a.distance?.raison}</div>}
          {ouvert && aDistance.length === 0 && ailleurs.length < a.unites.length && (
            <div style={{ marginTop: 8 }}>
              <p style={{ margin: "0 0 8px" }}>Inscrivez-vous pour être compté présent{a.unites.length > 1 ? ` (vos ${a.unites.length} unités)` : ""}. Vous voterez ensuite chaque point ici, quand son vote sera ouvert.</p>
              <button type="button" className="bouton-3d" disabled={enCours === `p:${a.id}`} onClick={() => envoyer(a, { action: "participer" }, `p:${a.id}`)} style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14 }}>
                {enCours === `p:${a.id}` ? "Inscription…" : "✋ Je participe à distance"}
              </button>
            </div>
          )}
          {ouvert && aDistance.length > 0 && <div style={{ color: "var(--success)", fontWeight: 700, marginTop: 2 }}>✓ Vous êtes inscrit à distance : vous êtes compté présent.</div>}
          {ailleurs.map((u) => (
            <div key={u.uniteId} style={{ color: "var(--text-muted)", marginTop: 2 }}>
              {u.libelle} : {u.presence === "PRESENT" ? "inscrite présente en salle" : `représentée par procuration${u.mandataire ? ` (${u.mandataire})` : ""}`}.
            </div>
          ))}
          {a.lienVisio && (
            <a href={a.lienVisio} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, fontWeight: 700, color: "var(--accent)" }}>🎥 Rejoindre la réunion en ligne</a>
          )}
        </div>
      )}

      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--text-muted)", margin: "4px 0 6px" }}>Ordre du jour</div>
      {a.points.map((p, i) => <Point key={p.id} p={p} i={i} a={a} envoyer={envoyer} enCours={enCours} />)}
      {a.voteDistance && ouvert && aDistance.length > 0 && !a.points.some((p) => p.voteOuvert) && (
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0 0" }}>Aucun vote n'est ouvert en ce moment. Cette page se met à jour toute seule.</p>
      )}
    </div>
  );
}

function Point({ p, i, a, envoyer, enCours }) {
  const regle = MAJORITES.find((m) => m.code === p.majorite);
  const peut = a.unites.filter((u) => p.permis?.[u.uniteId]?.ok);
  const raisons = [...new Set(a.unites.map((u) => p.permis?.[u.uniteId]).filter((x) => x && !x.ok).map((x) => x.raison))];
  const ouvertIci = p.vote && p.voteOuvert && a.distance?.ouvert;
  return (
    <div style={{ padding: "10px 2px", borderTop: i ? "1px solid var(--border)" : "none" }}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>
        {i + 1}. {p.titre}
        {p.vote && <span style={{ marginLeft: 8, fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: TEINTES.bleu.fond, color: TEINTES.bleu.couleur }}>🗳️ {regle?.court || "Vote"}</span>}
        {ouvertIci && <span style={{ marginLeft: 6, fontSize: 11.5, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "var(--success-fond)", color: "var(--success)" }}>Vote ouvert</span>}
      </div>
      {p.description && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 3, whiteSpace: "pre-wrap" }}>{p.description}</div>}
      {ouvertIci && peut.map((u) => (
        <div key={u.uniteId} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 }}>
          {a.unites.length > 1 && <span style={{ fontSize: 13, fontWeight: 700, minWidth: 110 }}>{u.libelle}</span>}
          {CHOIX_VOTE.map((c) => {
            const choisi = p.mesVotes?.[u.uniteId] === c.code;
            const cle = `v:${p.id}:${u.uniteId}:${c.code}`;
            return (
              <button
                key={c.code} type="button" aria-pressed={choisi} disabled={Boolean(enCours)}
                onClick={() => envoyer(a, { pointId: p.id, votes: { [u.uniteId]: c.code } }, cle)}
                style={{ padding: "9px 14px", borderRadius: 10, fontSize: 14, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", border: `1.5px solid ${COULEURS[c.code]}`, background: choisi ? COULEURS[c.code] : "var(--surface)", color: choisi ? "#fff" : COULEURS[c.code] }}
              >
                {enCours === cle ? "…" : `${choisi ? "✓ " : ""}${c.label}`}
              </button>
            );
          })}
        </div>
      ))}
      {ouvertIci && peut.length > 0 && Object.keys(p.mesVotes || {}).length > 0 && (
        <div style={{ fontSize: 12, color: "var(--success)", fontWeight: 700, marginTop: 6 }}>Vote enregistré{Object.keys(p.mesVotes).length > 1 ? `s (${Object.keys(p.mesVotes).length} unité${s(Object.keys(p.mesVotes).length)})` : ""}. Vous pouvez le changer tant que le vote est ouvert.</div>
      )}
      {ouvertIci && peut.length === 0 && raisons.length > 0 && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 6 }}>{raisons.join(" ")}</div>}
      {!ouvertIci && p.vote && Object.keys(p.mesVotes || {}).length > 0 && (
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Votre vote : {Object.values(p.mesVotes).map((v) => libelle(CHOIX_VOTE, v)).join(", ")}</div>
      )}
    </div>
  );
}
