"use client";

// Budget et réel de la Comptabilité : le budget de l'exercice comparé au
// réel des écritures, au mois, au cumul ou sur l'exercice complet avec la
// projection de fin d'exercice (lib/budgetCalculs.js).

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { NOMS_MOIS } from "@/lib/comptaVisuel";
import { budgetVsReel, courbesCumulees, plusGrandsEcarts, phraseBudget, csvBudget, utilisation, ETATS_ECART } from "@/lib/budgetCalculs";
import { Icone, TEINTES, TitrePanneau, stylePanneau, BoutonContour, BoutonPlein, FOND_MARQUE } from "../../../components/StyleSection";
import { HeroBudget, LegendeColonnes, CourseResultat, MiniMois, court } from "./GraphiquesBudget";
import EditeurBudget from "./EditeurBudget";

const pc = (p) => (p === null || p === undefined ? "—" : `${p > 0 ? "+" : p < 0 ? "−" : ""}${Math.abs(p).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} %`);
const signe = (v) => (v > 0 ? `+ ${argent(v)}` : v < 0 ? `− ${argent(-v)}` : argent(0));

const SENS_ECART = { FAVORABLE: "▲ favorable", CONFORME: "≈ dans la cible", ATTENTION: "▼ défavorable", DEFAVORABLE: "▼ défavorable", HORS_BUDGET: "▼ hors budget", A_VENIR: "" };

const VUES = [
  { cle: "mois", label: "Le mois" },
  { cle: "cumul", label: "Cumul à date" },
  { cle: "exercice", label: "Exercice complet" },
];

function Pastille({ etat }) {
  const e = ETATS_ECART[etat] || ETATS_ECART.VIDE;
  if (etat === "VIDE") return <span style={{ color: "var(--text-muted)" }}>—</span>;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "2px 8px", borderRadius: 999, fontSize: 11.5, fontWeight: 800, color: e.couleur, background: `color-mix(in srgb, ${e.couleur} 13%, transparent)`, whiteSpace: "nowrap" }}>{e.label}</span>;
}

// Barre « balle » : le réel plein, le budget en trait vertical
function Jauge({ budget, reel, etat, largeur = 110 }) {
  const e = ETATS_ECART[etat] || ETATS_ECART.VIDE;
  const u = utilisation(Math.abs(budget), Math.abs(reel));
  if (u === null) return <span style={{ fontSize: 11.5, color: e.couleur, fontWeight: 700 }}>{reel ? "sans budget" : ""}</span>;
  const echelle = Math.max(1.2, u);
  return (
    <span style={{ position: "relative", display: "inline-block", width: largeur, height: 10, borderRadius: 5, background: "var(--surface-alt)", verticalAlign: "middle" }} title={`${Math.round(u * 100)} % du budget`}>
      <span className="bud-jauge" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.min(100, (u / echelle) * 100)}%`, borderRadius: 5, background: e.couleur }} />
      <span style={{ position: "absolute", top: -3, bottom: -3, left: `${(1 / echelle) * 100}%`, width: 2, background: "var(--text)", opacity: 0.6, borderRadius: 1 }} />
    </span>
  );
}

// Tuile d'un total : réel, budget, jauge et écart
function TuileTotal({ titre, icone, teinte, e, type, note }) {
  const etat = ETATS_ECART[e.etat];
  const u = utilisation(Math.abs(e.budget), Math.abs(e.reel));
  return (
    <div style={{ position: "relative", overflow: "hidden", border: "1px solid var(--border)", borderRadius: 18, padding: "16px 18px", background: `linear-gradient(150deg, color-mix(in srgb, ${teinte} 11%, var(--surface)) 0%, var(--surface) 72%)` }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: teinte }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}><Icone nom={icone} taille={16} couleur={teinte} />{titre}</span>
        <Pastille etat={e.etat} />
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", margin: "6px 0 2px", fontVariantNumeric: "tabular-nums", color: type === "RESULTAT" && e.reel < 0 ? "var(--danger)" : "var(--text)" }}>{argent(e.reel, 0)}</div>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>sur un budget de <strong style={{ color: "var(--text)" }}>{argent(e.budget, 0)}</strong>{note ? ` · ${note}` : ""}</div>
      <div style={{ height: 8, borderRadius: 4, background: "var(--surface-alt)", margin: "10px 0 8px", overflow: "hidden" }}>
        <div className="bud-jauge" style={{ height: "100%", width: `${u === null ? 0 : Math.min(100, u * 100)}%`, background: etat.couleur, borderRadius: 4 }} />
      </div>
      <div style={{ fontSize: 13, fontWeight: 800, color: e.etat === "VIDE" ? "var(--text-muted)" : etat.couleur, fontVariantNumeric: "tabular-nums" }}>
        {e.etat === "VIDE" ? "Rien de prévu ni d'inscrit" : e.etat === "A_VENIR" ? "Mois pas encore commencé" : `${signe(e.ecart)} (${pc(e.pourcent)}) ${SENS_ECART[e.etat]}`}
      </div>
    </div>
  );
}

// Créer le budget de l'exercice
function CreerBudget({ annee, nom, moisDebut, avecBudgetPrecedent, avecReelPrecedent, modules = [], onCree }) {
  const [relier, setRelier] = useState(() => Object.fromEntries(modules.map((m) => [m.champ, true])));
  const [depart, setDepart] = useState(avecReelPrecedent ? "reel" : avecBudgetPrecedent ? "budget" : "vide");
  const [hausse, setHausse] = useState("3");
  const [debut, setDebut] = useState(String(moisDebut));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const choix = [
    { cle: "reel", titre: "D'après le réel de l'an passé", detail: "Chaque compte, mois par mois, avec la hausse choisie — la saisonnalité est gardée.", offert: avecReelPrecedent, icone: "tendance" },
    { cle: "budget", titre: "D'après le budget de l'an passé", detail: "On reprend le budget précédent, avec la hausse choisie.", offert: avecBudgetPrecedent, icone: "document" },
    { cle: "vide", titre: "Budget vide", detail: "On part de zéro, compte par compte.", offert: true, icone: "crayon" },
  ];
  async function creer() {
    setEnCours(true); setErreur("");
    const rep = await fetch("/api/comptabilite/budgets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ annee, depart, hausse: Number(String(hausse).replace(",", ".")) || 0, moisDebut: Number(debut), ...relier }) });
    const data = await rep.json().catch(() => ({}));
    setEnCours(false);
    if (!rep.ok) { setErreur(data.erreur || "Création impossible."); return; }
    onCree();
  }
  return (
    <div style={stylePanneau}>
      <TitrePanneau icone="plus" teinte={TEINTES.vert} titre={`Créer le budget ${nom}`} sousTitre="Un budget par exercice, fait compte par compte du plan comptable, mois par mois. Tu pourras tout ajuster ensuite." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, marginBottom: 14 }}>
        {choix.map((c) => (
          <button key={c.cle} type="button" disabled={!c.offert} onClick={() => setDepart(c.cle)} style={{
            textAlign: "left", cursor: c.offert ? "pointer" : "not-allowed", opacity: c.offert ? 1 : 0.45, font: "inherit", color: "inherit",
            border: `2px solid ${depart === c.cle ? "var(--marque, var(--accent))" : "var(--border)"}`, borderRadius: 14, padding: 14,
            background: depart === c.cle ? "color-mix(in srgb, var(--marque, var(--accent)) 8%, var(--surface))" : "var(--surface)",
          }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 14 }}><Icone nom={c.icone} taille={18} />{c.titre}</span>
            <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)", marginTop: 4 }}>{c.offert ? c.detail : "Rien à reprendre pour l'exercice précédent."}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", fontSize: 13.5 }}>
        {depart !== "vide" && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>Hausse
            <input value={hausse} onChange={(e) => setHausse(e.target.value)} inputMode="decimal" style={{ width: 60, padding: "8px", border: "1px solid var(--border)", borderRadius: 10, textAlign: "right", background: "var(--surface)", color: "var(--text)" }} /> %
          </label>
        )}
        {!avecBudgetPrecedent && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>L'exercice commence en
            <select value={debut} onChange={(e) => setDebut(e.target.value)} style={{ padding: "8px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", color: "var(--text)" }}>
              {NOMS_MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </label>
        )}
        {modules.map((m) => (
          <label key={m.cle} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
            <input type="checkbox" checked={relier[m.champ] !== false} onChange={(e) => setRelier((r) => ({ ...r, [m.champ]: e.target.checked }))} />
            {m.icone} Reprendre le budget {TEXTES_MODULES[m.cle].de} ({m.budgets ? `${m.budgets} budget${m.budgets > 1 ? "s" : ""} ${TEXTES_MODULES[m.cle].unite}` : "aucun budget pour cet exercice encore"})
          </label>
        ))}
        <span style={{ flex: 1 }} />
        <BoutonPlein onClick={creer}>{enCours ? "Création…" : `Créer le budget ${nom}`}</BoutonPlein>
      </div>
      {erreur && <p style={{ color: "var(--danger)", fontWeight: 700, fontSize: 13.5, margin: "10px 0 0" }}>{erreur}</p>}
    </div>
  );
}

export default function BudgetClient({ annee, moisDebut, nom, exercice, courant, annees, budget, avecBudgetPrecedent, modules = [], comptes, reel, precedent, visuel }) {
  const router = useRouter();
  const defaut = Math.min(11, Math.max(0, courant));
  const [mois, setMois] = useState(defaut);
  const [vue, setVue] = useState(courant < 0 ? "exercice" : "cumul");
  const [edition, setEdition] = useState(false);
  const [ouvert, setOuvert] = useState(null);
  const [filtre, setFiltre] = useState("tous");
  const [action, setAction] = useState("");

  const avecBudget = Boolean(budget);
  // Comptes tirés du budget d'un module relié → le module
  const relies = useMemo(() => {
    const r = new Map();
    for (const m of modules) if (budget?.[m.champ]) for (const id of m.ids) r.set(id, { ...m, ...TEXTES_MODULES[m.cle] });
    return r;
  }, [modules, budget]);
  const lignes = budget?.lignes || {};
  const analyse = useMemo(
    () => budgetVsReel({ comptes, lignes, reel, precedent, mois, courant }),
    [comptes, lignes, reel, precedent, mois, courant],
  );
  const points = useMemo(() => courbesCumulees(analyse.resultat, courant), [analyse, courant]);
  const ecarts = useMemo(() => plusGrandsEcarts(analyse.comptes, { vue: vue === "mois" ? "mois" : vue === "exercice" ? "projection" : "cumul" }), [analyse, vue]);

  const m = exercice[mois];
  const moisLabel = `la fin de ${NOMS_MOIS[m.mois - 1]} ${m.annee}`;
  const cle = vue === "mois" ? "mois" : vue === "exercice" ? "projection" : "cumul";
  const R = analyse.resultat;
  const avecReelPrecedent = Object.values(precedent).some((t) => t.some((v) => v !== 0));

  const puces = avecBudget
    ? [
        `Budget annuel : ${court(R.annuel.budget)} de résultat`,
        `Projection : ${court(R.projection.reel)}`,
        (() => {
          const n = analyse.comptes.filter((l) => ["DEFAVORABLE", "HORS_BUDGET", "ATTENTION"].includes(l.cumul.etat)).length;
          return n ? `${n} compte${n > 1 ? "s" : ""} à surveiller` : "Aucun compte à surveiller";
        })(),
        R.cumul.precedent ? `An passé à date : ${court(R.cumul.precedent)}` : null,
      ].filter(Boolean)
    : [`Réel de l'exercice : ${court(R.annuel.reel)}`];

  const statut = !avecBudget ? null
    : budget.adopteLe ? { texte: `✔ Adopté le ${new Date(budget.adopteLe).toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" })}`, fond: "rgba(47,158,91,0.75)" }
    : { texte: "✎ Brouillon", fond: "rgba(208,138,18,0.8)" };

  async function patch(corps, confirmation) {
    if (confirmation && !confirm(confirmation)) return;
    setAction("…");
    const rep = await fetch(`/api/comptabilite/budgets/${budget.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const data = await rep.json().catch(() => ({}));
    setAction(rep.ok ? "" : data.erreur || "Impossible.");
    if (rep.ok) router.refresh();
  }
  async function supprimer() {
    if (!confirm(`Supprimer le budget ${nom} ? Le réel des écritures n'est pas touché.`)) return;
    const rep = await fetch(`/api/comptabilite/budgets/${budget.id}`, { method: "DELETE" });
    const data = await rep.json().catch(() => ({}));
    if (!rep.ok) { setAction(data.erreur || "Impossible."); return; }
    router.refresh();
  }
  function exporter() {
    const blob = new Blob(["\uFEFF" + csvBudget(analyse, exercice)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `budget-${nom}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Comptes du tableau, filtrés
  const filtreLigne = (l) => {
    const e = l[cle];
    if (filtre === "defavorables") return ["DEFAVORABLE", "HORS_BUDGET", "ATTENTION"].includes(e.etat);
    if (filtre === "favorables") return e.etat === "FAVORABLE";
    return true;
  };

  const comptesEdition = comptes.filter((c) => c.actif || lignes[c.id]).map((c) => ({ ...c }));

  return (
    <div className="conteneur-page-large">
      <Link href="/gerant/comptabilite" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← Retour à la comptabilité</Link>
      <div style={{ marginTop: 8 }}>
        <HeroBudget
          visuel={visuel}
          titre={`Budget ${nom}`}
          phrase={phraseBudget({ resultat: R, moisLabel, avecBudget })}
          puces={puces}
          statut={statut}
          analyse={analyse}
          exercice={exercice}
          mois={mois}
          courant={courant}
          onMois={setMois}
          avecBudget={avecBudget}
        />
      </div>
      <LegendeColonnes />

      {/* Exercices */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-muted)", marginRight: 4 }}>Exercice</span>
        {annees.map((x) => (
          <Link key={x.annee} href={`/gerant/comptabilite/budget?annee=${x.annee}`} style={{
            padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, textDecoration: "none",
            background: x.annee === annee ? FOND_MARQUE : "var(--surface)", color: x.annee === annee ? "#fff" : "var(--text)",
            border: x.annee === annee ? "1px solid transparent" : "1px solid var(--border)",
          }}>{x.nom}{!x.avecBudget && <span style={{ fontWeight: 500, opacity: 0.75 }}> · à créer</span>}</Link>
        ))}
      </div>

      {!avecBudget && (
        <CreerBudget annee={annee} nom={nom} moisDebut={moisDebut} avecBudgetPrecedent={avecBudgetPrecedent} avecReelPrecedent={avecReelPrecedent} modules={modules} onCree={() => router.refresh()} />
      )}

      {avecBudget && edition && (
        <EditeurBudget budget={budget} relies={relies} comptes={comptesEdition} precedent={precedent} exercice={exercice} onAnnuler={() => setEdition(false)} onEnregistre={() => { setEdition(false); router.refresh(); }} />
      )}

      {avecBudget && !edition && (
        <>
          {/* Barre d'actions */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
            <div role="tablist" aria-label="Période comparée" style={{ display: "inline-flex", padding: 3, borderRadius: 999, background: "var(--surface-alt)", border: "1px solid var(--border)" }}>
              {VUES.map((v) => (
                <button key={v.cle} type="button" role="tab" aria-selected={vue === v.cle} onClick={() => setVue(v.cle)} style={{
                  border: "none", cursor: "pointer", font: "inherit", fontSize: 13, fontWeight: 700, padding: "7px 14px", borderRadius: 999,
                  background: vue === v.cle ? FOND_MARQUE : "transparent", color: vue === v.cle ? "#fff" : "var(--text)",
                }}>{v.label}</button>
              ))}
            </div>
            <select value={mois} onChange={(e) => setMois(Number(e.target.value))} aria-label="Mois" disabled={vue === "exercice"} style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontWeight: 700, fontSize: 13 }}>
              {exercice.map((x, i) => <option key={x.cle} value={i}>{vue === "cumul" ? `Jusqu'à ${NOMS_MOIS[x.mois - 1]} ${x.annee}` : `${NOMS_MOIS[x.mois - 1]} ${x.annee}`}{i === courant ? " (en cours)" : ""}</option>)}
            </select>
            <span style={{ flex: 1 }} />
            {!budget.adopteLe && <BoutonContour onClick={() => setEdition(true)} icone="crayon">Modifier le budget</BoutonContour>}
            {!budget.adopteLe
              ? <BoutonContour onClick={() => patch({ adopte: true }, `Adopter le budget ${nom} ? Il devient la référence et se verrouille ; on peut le remettre en brouillon au besoin.`)} icone="crochet">Adopter</BoutonContour>
              : <BoutonContour onClick={() => patch({ adopte: false }, "Remettre le budget en brouillon pour le modifier ?")} icone="cadenas">Remettre en brouillon</BoutonContour>}
            <BoutonContour onClick={exporter} icone="document">CSV</BoutonContour>
            <BoutonContour onClick={() => window.print()} icone="imprimante">Imprimer</BoutonContour>
            {!budget.adopteLe && <BoutonContour onClick={supprimer} icone="poubelle">Supprimer</BoutonContour>}
          </div>
          {action && action !== "…" && <p style={{ color: "var(--danger)", fontWeight: 700, fontSize: 13.5, margin: "-6px 0 12px" }}>{action}</p>}
          {modules.map((m) => <LienModule key={m.cle} budget={budget} module={m} onChanger={(relie) => patch({ [m.champ]: relie }, relie ? null : `Délier ${TEXTES_MODULES[m.cle].delier} ? Ils gardent les montants actuels, que tu pourras modifier à la main.`)} />)}
          {vue === "mois" && mois === courant && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "-6px 0 12px" }}>Mois en cours : le réel n'est pas encore complet, le budget est celui du mois entier.</p>}

          {/* Les trois totaux et la projection */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12, marginBottom: 16 }}>
            <TuileTotal titre="Revenus" icone="tendance" teinte="#6FA96B" e={analyse.revenus[cle]} note={vue === "exercice" ? "projection" : null} />
            <TuileTotal titre="Dépenses" icone="panier" teinte="#C15B4A" e={analyse.depenses[cle]} note={vue === "exercice" ? "projection" : null} />
            <TuileTotal titre="Résultat net" icone="balance" teinte="#4F82C0" e={R[cle]} type="RESULTAT" note={vue === "exercice" ? "projection" : null} />
            {vue !== "exercice" && <TuileTotal titre="Fin d'exercice (projection)" icone="drapeau" teinte="#9b6fd0" e={R.projection} type="RESULTAT" note="réel + budget restant" />}
          </div>

          <div className="bud-deux">
            <div style={stylePanneau}>
              <TitrePanneau icone="graphique" teinte={TEINTES.bleu} titre="La course du résultat net" sousTitre="Cumulé depuis le début de l'exercice : budget en pointillé, réel en trait plein, projection jusqu'à la fin." />
              <CourseResultat points={points} exercice={exercice} courant={courant} mois={mois} />
            </div>
            <div style={stylePanneau}>
              <TitrePanneau icone="alerte" teinte={TEINTES.ambre} titre="Plus grands écarts" sousTitre={vue === "mois" ? `En ${NOMS_MOIS[m.mois - 1]}` : vue === "exercice" ? "Projetés à la fin de l'exercice" : `Cumul jusqu'à ${NOMS_MOIS[m.mois - 1]}`} />
              <ListeEcarts titre="À surveiller" liste={ecarts.defavorables} couleur={ETATS_ECART.DEFAVORABLE.couleur} vide="Aucun écart défavorable. 👌" onChoisir={setOuvert} />
              <ListeEcarts titre="Bonnes nouvelles" liste={ecarts.favorables} couleur={ETATS_ECART.FAVORABLE.couleur} vide="Aucun écart favorable pour l'instant." onChoisir={setOuvert} />
            </div>
          </div>

          {/* Compte par compte */}
          <div style={stylePanneau}>
            <TitrePanneau
              icone="liste" teinte={TEINTES.vert} titre="Compte par compte"
              sousTitre="Un clic sur un compte montre ses 12 mois : budget en pointillé, réel en vert ou rouge, exercice précédent en point bleu."
              droite={
                <div style={{ display: "inline-flex", gap: 4 }}>
                  {[["tous", "Tous"], ["defavorables", "À surveiller"], ["favorables", "Favorables"]].map(([k, l]) => (
                    <button key={k} type="button" onClick={() => setFiltre(k)} style={{ border: "1px solid var(--border)", cursor: "pointer", font: "inherit", fontSize: 12, fontWeight: 700, padding: "5px 10px", borderRadius: 999, background: filtre === k ? FOND_MARQUE : "var(--surface)", color: filtre === k ? "#fff" : "var(--text)" }}>{l}</button>
                  ))}
                </div>
              }
            />
            <TableauComptes relies={relies} analyse={analyse} vue={vue} cle={cle} filtreLigne={filtreLigne} ouvert={ouvert} setOuvert={setOuvert} exercice={exercice} courant={courant} />
          </div>

          <NotesBudget budget={budget} onEnregistre={(notes) => patch({ notes })} />
        </>
      )}

      {!avecBudget && analyse.comptes.length > 0 && (
        <div style={stylePanneau}>
          <TitrePanneau icone="graphique" teinte={TEINTES.bleu} titre="Le réel de l'exercice, en attendant le budget" sousTitre="Résultat net cumulé depuis le début de l'exercice." />
          <CourseResultat points={points} exercice={exercice} courant={courant} mois={mois} />
        </div>
      )}
    </div>
  );
}

function ListeEcarts({ titre, liste, couleur, vide, onChoisir }) {
  const max = Math.max(1, ...liste.map((l) => Math.abs(l.impact)));
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: couleur, marginBottom: 6 }}>{titre}</div>
      {liste.length === 0 && <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>{vide}</p>}
      {liste.map((l) => (
        <button key={l.id} type="button" onClick={() => onChoisir(l.id)} style={{ display: "block", width: "100%", textAlign: "left", font: "inherit", color: "inherit", background: "none", border: "none", padding: "5px 0", cursor: "pointer" }}>
          <span style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span style={{ color: "var(--text-muted)" }}>{l.numero}</span> {l.nom}</span>
            <strong style={{ color: couleur, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{l.impact > 0 ? "+" : "−"} {argent(Math.abs(l.impact), 0)}</strong>
          </span>
          <span style={{ display: "block", height: 6, borderRadius: 3, background: "var(--surface-alt)", marginTop: 4 }}>
            <span className="bud-jauge" style={{ display: "block", height: "100%", width: `${(Math.abs(l.impact) / max) * 100}%`, background: couleur, borderRadius: 3, opacity: 0.8 }} />
          </span>
        </button>
      ))}
    </div>
  );
}

const th = { padding: "8px 8px", fontSize: 11.5, fontWeight: 700, color: "var(--text-muted)", textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid var(--border)" };
const td = { padding: "9px 8px", fontSize: 13, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", borderBottom: "1px solid var(--border)" };

function TableauComptes({ relies = new Map(), analyse, vue, cle, filtreLigne, ouvert, setOuvert, exercice, courant }) {
  const exo = vue === "exercice";
  const entetes = exo
    ? ["Budget annuel", "Réel à date", "Reste", "Projection", "Écart projeté", "%", "", "État"]
    : ["Budget", "Réel", "Écart", "%", "An passé", "", "État"];

  const rangee = (l, { total, couleur } = {}) => {
    const e = l[cle];
    const ouvre = !total && ouvert === l.id;
    const etat = ETATS_ECART[e.etat];
    const cellules = exo
      ? [argent(l.annuel.budget, 0), argent(l.annuel.reel, 0), argent(l.annuel.reste, 0), argent(e.reel, 0), signe(Math.round(e.ecart)), pc(e.pourcent)]
      : [argent(e.budget, 0), argent(e.reel, 0), signe(Math.round(e.ecart)), pc(e.pourcent), argent(vue === "mois" ? l.precedent[analyse.mois] : l.cumul.precedent, 0)];
    const colEcart = exo ? 4 : 2;
    return [
      <tr key={l.id || l.titre} onClick={total ? undefined : () => setOuvert(ouvre ? null : l.id)} style={{ cursor: total ? undefined : "pointer", background: total ? `color-mix(in srgb, ${couleur} 9%, var(--surface))` : ouvre ? "var(--surface-alt)" : undefined, fontWeight: total ? 800 : undefined }}>
        <td style={{ ...td, textAlign: "left", whiteSpace: "normal", minWidth: 180 }}>
          {total ? l.titre : <><span style={{ color: "var(--text-muted)", marginRight: 6 }}>{l.numero}</span>{l.nom}{relies.has(l.id) && <span title={`Tiré du budget ${relies.get(l.id).de}`} style={{ marginLeft: 6, fontSize: 11, fontWeight: 700 }}>{relies.get(l.id).icone}</span>}<span style={{ color: "var(--text-muted)", marginLeft: 6, fontSize: 11 }}>{ouvre ? "▾" : "▸"}</span></>}
        </td>
        {cellules.map((c, i) => (
          <td key={i} style={{ ...td, color: i === colEcart || i === colEcart + 1 ? (e.etat === "VIDE" ? "var(--text-muted)" : etat.couleur) : undefined, fontWeight: i === colEcart ? 700 : undefined }}>{c}</td>
        ))}
        <td style={td}><Jauge budget={e.budget} reel={e.reel} etat={e.etat} /></td>
        <td style={td}><Pastille etat={e.etat} /></td>
      </tr>,
      ouvre && (
        <tr key={`${l.id}-mois`}>
          <td colSpan={entetes.length + 1} style={{ padding: "10px 8px 14px", borderBottom: "1px solid var(--border)", background: "var(--surface-alt)" }}>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "flex-end" }}>
              <MiniMois ligne={l} exercice={exercice} courant={courant} />
              <div style={{ fontSize: 12.5, lineHeight: 1.7, fontVariantNumeric: "tabular-nums" }}>
                <div>Budget annuel : <strong>{argent(l.annuel.budget)}</strong></div>
                <div>Réel à date : <strong>{argent(l.annuel.reel)}</strong></div>
                <div>Projection : <strong style={{ color: ETATS_ECART[l.projection.etat].couleur }}>{argent(l.projection.reel)}</strong></div>
                <div>Exercice précédent : {argent(l.annuel.precedent)}</div>
                <Link href={`/gerant/comptabilite/${l.id}`} style={{ fontWeight: 700, color: "var(--marque, var(--accent))", textDecoration: "none" }}>Voir les écritures du compte →</Link>
              </div>
            </div>
          </td>
        </tr>
      ),
    ];
  };

  const section = (type, titre, couleur, totalLigne) => {
    const liste = analyse.comptes.filter((l) => l.type === type);
    const visibles = liste.filter(filtreLigne);
    return [
      <tr key={`t-${type}`}><td colSpan={entetes.length + 1} style={{ padding: "14px 8px 6px", fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: couleur }}>{titre}</td></tr>,
      ...visibles.flatMap((l) => rangee(l)),
      visibles.length === 0 && <tr key={`v-${type}`}><td colSpan={entetes.length + 1} style={{ ...td, textAlign: "left", color: "var(--text-muted)" }}>{liste.length ? "Aucun compte avec ce filtre." : "Aucun compte."}</td></tr>,
      ...rangee({ ...totalLigne, titre: `Total des ${titre.toLowerCase()}` }, { total: true, couleur }),
    ];
  };

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: "left" }}>Compte</th>
            {entetes.map((h, i) => <th key={i} style={th}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {section("REVENU", "Revenus", "#6FA96B", analyse.revenus)}
          {section("DEPENSE", "Dépenses", "#C15B4A", analyse.depenses)}
          {rangee({ ...analyse.resultat, titre: "Résultat net" }, { total: true, couleur: "#4F82C0" })}
        </tbody>
      </table>
    </div>
  );
}

function NotesBudget({ budget, onEnregistre }) {
  const [notes, setNotes] = useState(budget.notes || "");
  const change = notes !== (budget.notes || "");
  return (
    <div style={stylePanneau}>
      <TitrePanneau icone="crayon" teinte={TEINTES.neutre} titre="Hypothèses et notes" sousTitre={budget.adoptePar ? `Adopté par ${budget.adoptePar}.` : "Ce sur quoi repose le budget : hausses de prix, embauches, projets…"} />
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Ex. : hausse des loyers de 3 %, un mécanicien de plus en avril, nouvelle enseigne en juin…" style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", font: "inherit", fontSize: 13.5 }} />
      {change && <div style={{ marginTop: 8 }}><BoutonPlein onClick={() => onEnregistre(notes)} icone="crochet">Enregistrer les notes</BoutonPlein></div>}
    </div>
  );
}

// Textes de chaque module dont le budget peut alimenter le budget comptable
const TEXTES_MODULES = {
  copro: {
    de: "de la Copropriété", unite: "de bâtiment", delier: "les comptes du syndicat", lien: "/copropriete/finances", ou: "Copropriété → Charges → Budget",
    teinte: "59,125,216",
    quoi: "les cotisations (fonds d'exploitation, de prévoyance et d'autoassurance) et les postes de dépenses du syndicat suivent le budget adopté dans la Copropriété.",
    detail: "chaque montant annuel réparti sur ses 12 mois.",
  },
  immo: {
    de: "de l'Immobilier", unite: "d'immeuble", delier: "les comptes des immeubles", lien: "/immobilier/budget", ou: "Immobilier → Budget",
    teinte: "124,77,189",
    quoi: "les loyers prévus d'après les baux (moins l'inoccupation), les autres revenus et les postes de dépenses de chaque immeuble suivent le budget de l'Immobilier.",
    detail: "loyers mois par mois selon les baux, dépenses réparties sur l'année ; les travaux majeurs n'y sont pas (ils vont à l'actif).",
  },
};

// Lien avec le budget d'un module (relié à la comptabilité)
function LienModule({ budget, module: m, onChanger }) {
  const t = TEXTES_MODULES[m.cle];
  const relie = Boolean(budget[m.champ]);
  const fige = Boolean(budget.adopteLe);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "12px 14px", borderRadius: 14, marginBottom: 14, border: "1px solid var(--border)", background: relie ? `linear-gradient(120deg, rgba(${t.teinte},0.12), var(--surface) 70%)` : "var(--surface)" }}>
      <span aria-hidden="true" style={{ fontSize: 22 }}>{m.icone}</span>
      <span style={{ flex: 1, minWidth: 240, fontSize: 13.5 }}>
        <strong>{relie ? `Relié au budget ${t.de}` : `Budget ${t.de} non relié`}</strong>
        <span style={{ display: "block", color: "var(--text-muted)", fontSize: 12.5 }}>
          {!relie
            ? `Relié, ${t.quoi}`
            : fige
              ? `Figé à l'adoption : remets le budget en brouillon pour reprendre les changements faits dans ${m.nom === "Copropriété" ? "la Copropriété" : "l'Immobilier"}.`
              : `${m.budgets ? `${m.budgets} budget${m.budgets > 1 ? "s" : ""} ${t.unite} pour cet exercice` : `Aucun budget ${t.de} pour cet exercice encore`} — ${t.detail} Les comptes marqués ${m.icone} se modifient dans ${t.ou}.`}
        </span>
      </span>
      <Link href={t.lien} style={{ fontSize: 13, fontWeight: 700, color: "var(--marque, var(--accent))", textDecoration: "none" }}>Budget {t.de} →</Link>
      {!fige && <BoutonContour onClick={() => onChanger(!relie)}>{relie ? "Délier" : "Relier"}</BoutonContour>}
    </div>
  );
}
