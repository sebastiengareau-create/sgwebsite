"use client";

// Charges → Fonds : le solde accumulé du fonds de prévoyance et du fonds
// d'autoassurance, mois par mois (soldeFonds, lib/coproprieteCalculs.js) —
// dernier solde de départ inscrit, + la part du fonds dans les cotisations
// facturées, + intérêts et autres mouvements, − les dépenses et les bons de
// travail à son poste.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BoutonPlein } from "../../components/StyleSection";
import { argent, libelle, dateLisible, periodeLisible, soldeFonds, seulGroupe, TYPES_MOUVEMENT_FONDS, FONDS_COPRO, POSTES_COPRO } from "@/lib/coproprieteCalculs";
import { Section, Formulaire, BoutonTexte, BoutonSupprimer, Vide, valeursDe, aujourdhui, champStyle, Statistique } from "../ui";

const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const moisCourt = (k) => `${MOIS_COURTS[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`;

function champsMouvement(batiments, seul) {
  return [
    { nom: "fonds", label: "Fonds", type: "choix", options: FONDS_COPRO, defaut: "PREVOYANCE" },
    { nom: "type", label: "Type", type: "choix", options: TYPES_MOUVEMENT_FONDS, defaut: "SOLDE_DEPART" },
    { nom: "date", label: "Date", type: "date" },
    { nom: "montant", label: "Montant ($)", type: "argent" },
    ...(!seul && batiments.length > 1 ? [{ nom: "batimentId", label: "Fonds du bâtiment", type: "choix", vide: "— toute la copropriété —", options: batiments.map((b) => ({ code: b.id, label: b.nom })) }] : []),
    { nom: "description", label: "Description (facultatif)", pleineLargeur: true, placeholder: "États financiers audités au 31 décembre, intérêts du placement…" },
  ];
}

// Solde à la fin de chaque mois, en colonnes ; survol : le détail du mois
function Courbe({ mois, couleur, nom }) {
  const [survol, setSurvol] = useState(null);
  const [tableau, setTableau] = useState(false);
  // Le dessin prend la largeur de son cadre : le texte garde sa taille au téléphone
  const cadre = useRef(null);
  const [L, setL] = useState(720);
  useEffect(() => {
    if (!cadre.current) return;
    const obs = new ResizeObserver(([e]) => setL(Math.max(260, Math.round(e.contentRect.width))));
    obs.observe(cadre.current);
    return () => obs.disconnect();
  }, [tableau]);
  const points = mois.slice(L < 500 ? -12 : -24);
  if (points.length < 2) return null;
  const H = 170, G = 44, B = 22; // hauteur, marge des montants, marge des mois
  // Un solde est un niveau : l'échelle va du plus bas au plus haut de la
  // période (pas de zéro), pour que les mouvements se voient
  const valeurs = points.map((p) => p.solde);
  const marge = Math.max(1, (Math.max(...valeurs) - Math.min(...valeurs)) * 0.12);
  const haut = Math.max(...valeurs) + marge;
  const bas = Math.min(...valeurs) - marge;
  const echelle = (H - B - 12) / (haut - bas || 1);
  const y = (v) => 10 + (haut - v) * echelle;
  const largeur = (L - G) / points.length;
  const cx = (i) => G + i * largeur + largeur / 2;
  const p = survol != null ? points[survol] : points.at(-1);
  const compact = (v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000).toLocaleString("fr-CA")} k$` : `${Math.round(v)} $`);
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", fontSize: 13, marginBottom: 6, minHeight: 20 }}>
        <span>
          <strong>{periodeLisible(p.mois)}</strong> : {argent(p.solde)}
          <span style={{ color: "var(--text-muted)" }}>
            {p.contributions ? ` · + ${argent(p.contributions)} cotisations` : ""}{p.autres ? ` · ${p.autres > 0 ? "+" : "−"} ${argent(Math.abs(p.autres))} autres` : ""}{p.retraits ? ` · − ${argent(p.retraits)} payé par le fonds` : ""}
          </span>
        </span>
        <span style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 4, background: "#D98A2B", marginRight: 4 }} />payé par le fonds</span>
          <BoutonTexte onClick={() => setTableau((v) => !v)}>{tableau ? "Voir le graphique" : "Voir en tableau"}</BoutonTexte>
        </span>
      </div>
      {tableau ? (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr>{["Mois", "Cotisations", "Autres", "Payé par le fonds", "Solde"].map((e, i) => <th key={e} style={{ textAlign: i ? "right" : "left", padding: "6px 8px", borderBottom: "2px solid var(--border)", fontSize: 12, color: "var(--text-muted)" }}>{e}</th>)}</tr></thead>
            <tbody>
              {[...points].reverse().map((m) => (
                <tr key={m.mois}>
                  <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)" }}>{periodeLisible(m.mois)}</td>
                  <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)", textAlign: "right" }}>{m.contributions ? argent(m.contributions) : "—"}</td>
                  <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)", textAlign: "right" }}>{m.autres ? argent(m.autres) : "—"}</td>
                  <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)", textAlign: "right" }}>{m.retraits ? `− ${argent(m.retraits)}` : "—"}</td>
                  <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)", textAlign: "right", fontWeight: 700 }}>{argent(m.solde)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={cadre}>
        <svg viewBox={`0 0 ${L} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label={`Solde du ${nom} à la fin de chaque mois, de ${periodeLisible(points[0].mois)} à ${periodeLisible(points.at(-1).mois)}`} onMouseLeave={() => setSurvol(null)}>
          {/* Repères : le plus haut et le plus bas de la période */}
          {[haut, bas].map((v, i) => (
            <g key={i}>
              <line x1={G} x2={L} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray="3 4" />
              <text x={G - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--text-muted)">{compact(v)}</text>
            </g>
          ))}
          <path d={points.map((m, i) => `${i ? "L" : "M"}${cx(i)},${y(m.solde)}`).join(" ")} fill="none" stroke={couleur} strokeWidth="2" strokeLinejoin="round" />
          {points.map((m, i) => {
            const actif = survol === i || (survol == null && i === points.length - 1);
            return (
              <g key={m.mois} onMouseEnter={() => setSurvol(i)} onClick={() => setSurvol(i)}>
                <rect x={G + i * largeur} y={0} width={largeur} height={H} fill="transparent" />
                {actif && <line x1={cx(i)} x2={cx(i)} y1={6} y2={H - B} stroke="var(--text-muted)" strokeOpacity="0.4" />}
                <circle cx={cx(i)} cy={y(m.solde)} r={actif ? 5 : m.retraits ? 3.5 : 0} fill={m.retraits ? "#D98A2B" : couleur} stroke="var(--surface)" strokeWidth="2" />
                {(i === 0 || i === points.length - 1 || (m.mois.endsWith("-01") && i >= 3 && i <= points.length - 4)) && (
                  <text x={cx(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--text-muted)">{moisCourt(m.mois)}</text>
                )}
              </g>
            );
          })}
        </svg>
        </div>
      )}
    </div>
  );
}

export default function FondsCopro({ budgets, unites, batiments, depenses, travaux, mouvements, cotisations }) {
  const seul = seulGroupe(unites);
  const [batimentId, setBatimentId] = useState("");
  const [code, setCode] = useState("PREVOYANCE");
  const F = FONDS_COPRO.find((x) => x.code === code);
  const nomF = F.label.charAt(0).toLowerCase() + F.label.slice(1); // « fonds de prévoyance »
  const [formulaire, setFormulaire] = useState(null); // null, ou les valeurs de départ du formulaire
  const [edition, setEdition] = useState(null);
  const [tout, setTout] = useState(false);
  const nomBatiment = Object.fromEntries(batiments.map((b) => [b.id, b.nom]));
  const champs = champsMouvement(batiments, seul);
  const commun = { budgets, cotisations, mouvements, depenses, travaux, batimentId: batimentId || null, seul, jusqua: aujourdhui().slice(0, 7) };
  const tous = Object.fromEntries(FONDS_COPRO.map((x) => [x.code, soldeFonds({ ...commun, fonds: x.code })]));
  const f = tous[code];
  const visibles = tout ? f.journal : f.journal.slice(0, 30);
  const nomFonds = (id) => (id ? nomBatiment[id] || "bâtiment" : "la copropriété");

  function ligne(j) {
    switch (j.genre) {
      case "depart": return { titre: "🏁 Solde de départ", detail: j.mouvement.description };
      case "contributions": return { titre: `💰 Part du fonds dans les cotisations de ${periodeLisible(j.mois)}`, detail: "Selon le budget de l'exercice" };
      case "mouvement": return { titre: libelle(TYPES_MOUVEMENT_FONDS, j.mouvement.type), detail: j.mouvement.description };
      case "depense": return { titre: `🧾 ${j.depense.description || libelle(POSTES_COPRO, j.depense.poste)}`, detail: j.depense.payeA };
      default: return { titre: `🛠️ Bon ${j.travail.numero} — ${j.travail.titre}`, detail: j.travail.fournisseur, lien: `/copropriete/travaux/${j.travail.id}` };
    }
  }

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <BoutonPlein icone={formulaire ? null : "plus"} onClick={() => setFormulaire((v) => (v ? null : { fonds: code, type: f.depart ? "INTERETS" : "SOLDE_DEPART" }))}>{formulaire ? "Annuler" : "Inscrire un mouvement"}</BoutonPlein>
        {!seul && batiments.length > 1 && (
          <select value={batimentId} onChange={(e) => { setBatimentId(e.target.value); setTout(false); }} style={{ ...champStyle, width: "auto", maxWidth: "100%", marginBottom: 0 }} aria-label="Fonds">
            <option value="">🏙️ Toute la copropriété</option>
            {batiments.map((x) => <option key={x.id} value={x.id}>🏢 {x.nom}</option>)}
          </select>
        )}
      </div>
      {formulaire && (
        <Formulaire
          key={`${formulaire.fonds}-${formulaire.type}`}
          champs={champs}
          initial={{ date: aujourdhui(), ...(batimentId ? { batimentId } : {}), ...formulaire }}
          url="/api/copropriete/fonds" bouton="Inscrire" onFini={() => setFormulaire(null)}
        >
          {({ valeurs }) => <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>{TYPES_MOUVEMENT_FONDS.find((t) => t.code === valeurs.type)?.aide || "Les cotisations et les travaux payés par le fonds s'ajoutent tout seuls : n'inscris ici que ce qui n'y est pas."}</p>}
        </Formulaire>
      )}
      {edition && (
        <Formulaire key={edition.id} champs={champs} initial={valeursDe(edition, champs)} url={`/api/copropriete/fonds/${edition.id}`} methode="PATCH" bouton="Enregistrer" onFini={() => setEdition(null)} />
      )}

      {/* Les deux fonds du syndicat : un clic choisit celui à suivre */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginBottom: 14 }}>
        {FONDS_COPRO.map((x) => {
          const t = tous[x.code];
          const actif = x.code === code;
          return (
            <button
              key={x.code} type="button" aria-pressed={actif} onClick={() => { setCode(x.code); setTout(false); setFormulaire(null); setEdition(null); }}
              style={{ textAlign: "left", cursor: "pointer", background: actif ? x.couleur : "var(--surface)", color: actif ? "#fff" : "var(--text)", border: `2px solid ${x.couleur}`, borderRadius: 16, padding: "12px 16px", font: "inherit" }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.9 }}>{x.icone} {x.label}</div>
              <div style={{ fontSize: 24, fontWeight: 800, fontVariantNumeric: "tabular-nums", marginTop: 2 }}>{argent(t.solde)}</div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>{t.sansDepart.length ? "Solde de départ à inscrire" : t.depart ? `depuis ${dateLisible(t.depart.date)}` : ""}</div>
            </button>
          );
        })}
      </div>

      {f.sansDepart.length > 0 && (
        <div style={{ background: "var(--surface)", border: "1px solid #D98A2B", borderLeft: "4px solid #D98A2B", borderRadius: 12, padding: "12px 14px", marginBottom: 14, fontSize: 13.5 }}>
          <strong>Inscris le solde de départ du {nomF}{f.sansDepart.length > 1 || (batimentId === "" && !seul) ? ` (${f.sansDepart.map(nomFonds).join(", ")})` : ""}.</strong>{" "}
          Prends le solde du fonds aux derniers états financiers (ou à l'étude du fonds), à leur date : le suivi en repart. Sans lui, le solde ne compte que ce que la Copropriété a vu passer.
          <div style={{ marginTop: 8 }}><BoutonTexte onClick={() => setFormulaire({ fonds: code, type: "SOLDE_DEPART", ...(f.sansDepart.length === 1 && f.sansDepart[0] ? { batimentId: f.sansDepart[0] } : {}) })}>🏁 Inscrire le solde de départ</BoutonTexte></div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={f.depart ? argent(f.depart.montant) : "—"} label={f.depart ? `Solde de départ au ${dateLisible(f.depart.date)}` : "Solde de départ à inscrire"} teinte="var(--border)" />
        <Statistique valeur={`+\u00a0${argent(f.contributions + f.autres)}`} label="Cotisations, intérêts et autres" note={f.autres ? `dont ${argent(f.autres)} inscrits à la main` : null} teinte="var(--success)" />
        <Statistique valeur={`−\u00a0${argent(f.retraits)}`} label="Payé par le fonds (travaux, dépenses)" teinte="#D98A2B" />
      </div>

      <Section titre="Solde à la fin de chaque mois">
        {f.mois.length < 2 ? <Vide>Le graphique paraît dès qu'il y a deux mois de suivi.</Vide> : <Courbe key={code} mois={f.mois} couleur={F.couleur} nom={nomF} />}
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "10px 0 0" }}>
          Contributions : la part du {nomF} dans les cotisations facturées, dans la proportion du budget de l'exercice (comme aux livres). Payé par le fonds : dépenses et bons de travail au poste « {libelle(POSTES_COPRO, F.poste)} »{code === "PREVOYANCE" ? ", et bons cochés « payé par le fonds de prévoyance »" : ""}.
        </p>
      </Section>

      <Section titre={`Journal du ${nomF}`}>
        {f.journal.length === 0 ? <Vide>Rien encore. Commence par le solde de départ.</Vide> : visibles.map((j, i) => {
          const l = ligne(j);
          const modifiable = j.genre === "depart" || j.genre === "mouvement";
          return (
            <div key={`${j.genre}-${j.mouvement?.id || j.depense?.id || j.travail?.id || j.mois}-${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
              <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{l.titre}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{[dateLisible(j.date), !seul && batimentId === "" && nomFonds(j.batimentId), l.detail].filter(Boolean).join(" · ")}</div>
                {(modifiable || l.lien) && (
                  <div style={{ marginTop: 4, display: "flex", gap: 12, flexWrap: "wrap" }}>
                    {l.lien && <Link href={l.lien} style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>Voir le bon de travail</Link>}
                    {modifiable && <BoutonTexte onClick={() => { setEdition(j.mouvement); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Modifier</BoutonTexte>}
                    {modifiable && <BoutonSupprimer url={`/api/copropriete/fonds/${j.mouvement.id}`} confirmation={`Retirer ce mouvement du ${nomF} ?`}>✕ Retirer</BoutonSupprimer>}
                  </div>
                )}
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, fontVariantNumeric: "tabular-nums", color: j.genre !== "depart" && j.montant < 0 ? "var(--danger)" : undefined }}>
                  {j.genre === "depart" ? argent(j.montant) : `${j.montant < 0 ? "−" : "+"} ${argent(Math.abs(j.montant))}`}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>solde {argent(j.solde)}</div>
              </div>
            </div>
          );
        })}
        {f.journal.length > visibles.length && <div style={{ marginTop: 10 }}><BoutonTexte onClick={() => setTout(true)}>Afficher les {f.journal.length - visibles.length} autres</BoutonTexte></div>}
      </Section>
    </>
  );
}
