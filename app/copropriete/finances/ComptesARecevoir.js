"use client";

// Comptes à recevoir de la copropriété (Charges communes → Comptes à
// recevoir) : le compte de chaque unité — en retard, à recevoir, payé
// d'avance ou à jour (etatCompteUnite, lib/coproprieteCalculs.js) —, le
// paiement du solde en un clic (« 💵 Payé ») ou un paiement partiel
// (montant, date, mode, référence, note, solde avant et après), et les
// paiements reçus des 12 derniers mois, groupés par mois.
import DeclarationsInterac from "@/app/components/DeclarationsInterac";
import PrelevementsGestion from "@/app/components/PrelevementsGestion";
import { useState } from "react";
import Link from "next/link";
import ChampArgent, { lireMontant } from "@/app/components/ChampArgent";
import {
  MODES_PAIEMENT, argent, libelle, dateLisible, periodeLisible, nomsProprietaires, categorieCompte, JOURS_RETARD_GRAVE,
} from "@/lib/coproprieteCalculs";
import { Section, Vide, BoutonSupprimer, Erreur, Statistique, EnvoiCourriel, champStyle, useApi, aujourdhui } from "../ui";

const lien = { color: "var(--accent)" };
const arrondi2 = (x) => Math.round(x * 100) / 100;

const FILTRES = [
  { code: "DUS", label: "À encaisser" },
  { code: "RETARD", label: "En retard" },
  { code: "AVANCE", label: "Payé d'avance" },
  { code: "TOUS", label: "Toutes les unités" },
];

// Nom du ou des propriétaires, sinon l'unité
const quiPaie = (u) => nomsProprietaires(u) || `l'unité ${u.numero}`;

export default function ComptesARecevoir({ unites, comptes, paiements, duMois = {}, periode, courriel = false, derniersAvis = {}, interac = null, interacActif = false, prelevements = null, prelevementActif = false }) {
  const [filtre, setFiltre] = useState("DUS");
  // Avis de retard envoyés depuis l'ouverture de la page (un par unité)
  const [avisEnvoyes, setAvisEnvoyes] = useState({});
  const avisDe = (id) => avisEnvoyes[id] || derniersAvis[id] || null;
  const noterAvis = (id) => setAvisEnvoyes((a) => ({ ...a, [id]: new Date().toISOString() }));
  const [recherche, setRecherche] = useState("");
  // Paiements inscrits depuis l'ouverture de la page : la ligne reste
  // affichée (avec son reçu) même si le compte n'entre plus dans le filtre
  const [faits, setFaits] = useState({});
  const compteDe = (id) => comptes[id] || { solde: 0, enRetard: 0, aRecevoir: 0, joursRetard: 0 };
  const lignes = unites.map((u) => ({ ...u, compte: compteDe(u.id), categorie: categorieCompte(comptes[u.id]), mois: duMois[u.id] || 0 }));

  const enRetard = lignes.filter((l) => l.categorie === "RETARD");
  const aRecevoir = lignes.filter((l) => l.compte.solde > 0.005);
  const avance = lignes.filter((l) => l.categorie === "AVANCE");
  const graves = enRetard.filter((l) => l.compte.grave).length;
  const totalRetard = enRetard.reduce((s, l) => s + l.compte.enRetard, 0);
  const totalDu = aRecevoir.reduce((s, l) => s + l.compte.solde, 0);
  const recuMois = paiements.filter((p) => String(p.date).slice(0, 7) === periode).reduce((s, p) => s + p.montant, 0);
  const factureMois = Object.values(duMois).reduce((s, x) => s + x, 0);

  const nombre = { DUS: aRecevoir.length, RETARD: enRetard.length, AVANCE: avance.length, TOUS: lignes.length };
  const terme = recherche.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const correspond = (l) => !terme || `${l.numero} ${l.batiment?.nom || ""} ${nomsProprietaires(l)}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(terme);
  const dansFiltre = (l) => filtre === "TOUS" || (filtre === "DUS" ? l.compte.solde > 0.005 : l.categorie === filtre);
  const visibles = lignes
    .filter((l) => (dansFiltre(l) || faits[l.id]) && correspond(l))
    .sort((a, b) => filtre === "RETARD"
      ? b.compte.joursRetard - a.compte.joursRetard || b.compte.enRetard - a.compte.enRetard
      : (a.batiment?.nom || "").localeCompare(b.batiment?.nom || "", "fr") || a.numero.localeCompare(b.numero, "fr", { numeric: true }));
  const groupes = filtre === "RETARD" ? [[null, visibles]] : parBatiment(visibles);

  // Unités en retard qui n'ont pas encore eu d'avis pour ce retard (envoi groupé)
  const sansAvis = enRetard.filter((l) => l.proprietes.length > 0 && !avisAJour(avisDe(l.id), l.compte));

  return (
    <>
      <DeclarationsInterac donnees={interac} actif={interacActif} lienReglages="/copropriete/automatisations#interac" />
      <PrelevementsGestion donnees={prelevements} actif={prelevementActif} lienReglages="/copropriete/automatisations#prelevement" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={argent(totalDu)} label={`À encaisser (${aRecevoir.length} unité${aRecevoir.length > 1 ? "s" : ""})`} teinte="var(--avertissement)" />
        <Statistique valeur={argent(totalRetard)} label={`En retard (${enRetard.length})`} note={graves ? `${graves} depuis plus de ${JOURS_RETARD_GRAVE} jours` : undefined} teinte={enRetard.length ? "var(--danger)" : "var(--success)"} />
        <Statistique valeur={argent(recuMois)} label={`Reçu en ${periodeLisible(periode)}`} note={factureMois > 0 ? `sur ${argent(factureMois)} facturés ce mois-ci` : undefined} teinte="var(--success)" />
        <Statistique valeur={argent(-avance.reduce((s, l) => s + l.compte.solde, 0))} label={`Payé d'avance (${avance.length})`} teinte="var(--bleu)" />
      </div>

      <div role="group" aria-label="Comptes à afficher" style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
        {FILTRES.map((f) => {
          const actif = filtre === f.code;
          return (
            <button
              key={f.code} type="button" onClick={() => setFiltre(f.code)} aria-pressed={actif}
              style={{ padding: "7px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", border: actif ? "1px solid transparent" : "1px solid var(--border)", background: actif ? "var(--fond-marque, var(--accent))" : "var(--surface)", color: actif ? "#fff" : "var(--text)" }}
            >
              {f.label} <span style={{ opacity: 0.8, fontWeight: 600 }}>{nombre[f.code]}</span>
            </button>
          );
        })}
        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Unité, propriétaire…" aria-label="Chercher une unité ou un propriétaire" style={{ ...champStyle, width: "auto", flex: "1 1 160px", marginBottom: 0 }} />
      </div>

      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
        Une cotisation est payable le 1er de son mois : elle est « à recevoir » jusque-là, puis en retard dès le lendemain. « 💵 Payé » inscrit aujourd'hui un paiement du solde du compte ; « Partiel » inscrit un autre montant à la date voulue, et le reste demeure au compte de l'unité. Les paiements couvrent d'abord les montants les plus anciens.
      </p>

      {filtre === "RETARD" && courriel && enRetard.length > 0 && <AvisGroupes lignes={sansAvis} onAvis={noterAvis} />}

      <div className="carte" style={{ marginBottom: 14 }}>
        {visibles.length === 0 ? (
          <Vide>{terme ? "Aucune unité ne correspond à la recherche." : filtre === "RETARD" ? "Aucun retard. 🎉" : filtre === "DUS" ? "Rien à encaisser : tous les comptes sont à jour. 🎉" : "Aucune unité."}</Vide>
        ) : (
          <>
            <div className="ligne-loyer ligne-loyer-entete" aria-hidden="true">
              <span className="qui">Unité et propriétaires</span>
              <span className="loyer">Ce mois-ci</span>
              <span className="solde">Compte</span>
              <span className="action" />
            </div>
            {groupes.map(([nom, liste]) => (
              <section key={nom || "tous"} aria-label={nom || "Comptes"}>
                {nom && <div style={{ fontSize: 11.5, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700, padding: "12px 2px 2px" }}>{nom}</div>}
                {liste.map((l) => (
                  <LigneCompte
                    key={l.id} l={l} avecBatiment={filtre === "RETARD"} fait={faits[l.id]} courriel={courriel} dernierAvis={avisDe(l.id)} onAvis={() => noterAvis(l.id)}
                    onFait={(r) => setFaits((f) => ({ ...f, [l.id]: r }))}
                    onFermer={() => setFaits((f) => { const n = { ...f }; delete n[l.id]; return n; })}
                  />
                ))}
              </section>
            ))}
          </>
        )}
      </div>

      <PaiementsRecus paiements={paiements} />
    </>
  );
}

// Lignes regroupées par bâtiment, dans l'ordre du tri : [[nom, lignes], …]
function parBatiment(lignes) {
  const groupes = new Map();
  for (const l of lignes) {
    const nom = l.batiment?.nom || "";
    if (!groupes.has(nom)) groupes.set(nom, []);
    groupes.get(nom).push(l);
  }
  return [...groupes];
}

// Le compte d'une unité : en retard (depuis quand), à recevoir, crédit, à jour
function EtatCompte({ compte }) {
  const s = compte.solde;
  if (compte.enRetard > 0.005) {
    return (
      <span style={{ color: "var(--danger)", fontWeight: 700 }} title={`En retard depuis le ${dateLisible(compte.depuis)}`}>
        En retard {argent(compte.enRetard)}
        <span style={{ display: "block", fontSize: "0.85em", fontWeight: 700, color: compte.grave ? "var(--danger)" : "var(--avertissement)" }}>{compte.joursRetard} j{compte.grave ? ` · plus de ${JOURS_RETARD_GRAVE} j` : ""}</span>
        {compte.aRecevoir > 0.005 && <span style={{ display: "block", fontSize: "0.85em", fontWeight: 600, color: "var(--text-muted)" }}>+ {argent(compte.aRecevoir)} à recevoir</span>}
      </span>
    );
  }
  if (s > 0.005) return <span title="Cotisation inscrite, pas encore échue" style={{ color: "var(--avertissement)", fontWeight: 700 }}>À recevoir {argent(s)}</span>;
  if (s < -0.005) return <span style={{ color: "var(--success)", fontWeight: 700 }}>Crédit {argent(-s)}</span>;
  return <span style={{ color: "var(--success)", fontWeight: 700 }}>À jour</span>;
}

function LigneCompte({ l, avecBatiment, fait, courriel, dernierAvis, onAvis, onFait, onFermer }) {
  const [partiel, setPartiel] = useState(false);
  const solde = l.compte.solde;
  const telephones = [...new Set(l.proprietes.map((p) => p.coproprietaire.telephone).filter(Boolean))];
  return (
    <div className="ligne-loyer">
      <span className="qui">
        <Link href={`/copropriete/unites/${l.id}`} style={{ ...lien, fontWeight: 700 }}>Unité {l.numero}{avecBatiment && l.batiment?.nom ? ` — ${l.batiment.nom}` : ""}</Link>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>
          {l.proprietes.length === 0 ? "Sans propriétaire" : l.proprietes.map((p, i) => (
            <span key={p.coproprietaire.id}>{i > 0 && ", "}<Link href={`/copropriete/coproprietaires/${p.coproprietaire.id}`} style={{ color: "inherit", textDecoration: "none" }}>{p.coproprietaire.nom}</Link></span>
          ))}
        </span>
        {l.compte.enRetard > 0.005 && telephones.map((t) => <a key={t} href={`tel:${t}`} style={{ ...lien, display: "block", fontSize: 12.5, whiteSpace: "nowrap" }}>{t}</a>)}
        <DocumentsCompte l={l} courriel={courriel} dernierAvis={dernierAvis} onAvis={onAvis} />
      </span>
      <span className="loyer">
        <span style={{ fontWeight: 700 }}>{l.mois > 0 ? argent(l.mois) : "—"}</span>
        {l.mois <= 0 && <span style={{ display: "block", fontSize: 11, color: "var(--text-muted)" }}>rien d'inscrit</span>}
      </span>
      <span className="solde"><EtatCompte compte={l.compte} /></span>
      <span className="action">{solde > 0.005 && !partiel && <Encaisser unite={l} montant={solde} onPartiel={() => { onFermer(); setPartiel(true); }} onFait={onFait} />}</span>
      {(partiel || fait) && (
        <div className="partiel">
          {partiel
            ? <PaiementPartiel unite={l} solde={solde} mois={l.mois} onAnnuler={() => setPartiel(false)} onFait={(r) => { setPartiel(false); onFait(r); }} />
            : <PaiementInscrit {...fait} courriel={courriel} onFermer={onFermer} />}
        </div>
      )}
    </div>
  );
}

// Un avis de retard couvre-t-il le retard actuel ? (envoyé depuis
// l'échéance de la plus ancienne charge impayée)
const avisAJour = (date, compte) => Boolean(date && compte.depuis && new Date(date) >= new Date(compte.depuis));

// Relevé de compte et avis de retard de l'unité : PDF à ouvrir, ou envoyé
// par courriel à ses propriétaires (lib/coproprieteDocuments.js)
function DocumentsCompte({ l, courriel, dernierAvis, onAvis }) {
  const retard = l.compte.enRetard > 0.005;
  const envoi = courriel && l.proprietes.length > 0;
  const dejaAvise = retard && avisAJour(dernierAvis, l.compte);
  const lienDoc = { ...lien, fontWeight: 700, textDecoration: "none" };
  return (
    <span style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "2px 12px", fontSize: 12, marginTop: 4 }}>
      <a href={`/api/copropriete/unites/${l.id}/releve`} target="_blank" rel="noreferrer" style={lienDoc}>📄 Relevé</a>
      {envoi && <EnvoiCourriel url={`/api/copropriete/unites/${l.id}/releve`} taille={12}>✉️ Envoyer le relevé</EnvoiCourriel>}
      {retard && <a href={`/api/copropriete/unites/${l.id}/avis-retard`} target="_blank" rel="noreferrer" style={{ ...lienDoc, color: "var(--danger)" }}>⚠️ Avis de retard</a>}
      {retard && envoi && (
        <EnvoiCourriel url={`/api/copropriete/unites/${l.id}/avis-retard`} taille={12} onFait={onAvis} confirmation={`Envoyer l'avis de retard (${argent(l.compte.enRetard)}) par courriel à ${quiPaie(l)} ? Il sera aussi rangé dans les documents de l'unité.`}>
          {dejaAvise ? "✉️ Renvoyer l'avis" : "✉️ Envoyer l'avis"}
        </EnvoiCourriel>
      )}
      {dejaAvise && <span style={{ color: "var(--text-muted)" }}>avis envoyé le {dateLisible(dernierAvis)}</span>}
    </span>
  );
}

// Avis de retard à toutes les unités en retard qui n'en ont pas encore eu
// pour ce retard, un à la fois (limite du service de courriel)
function AvisGroupes({ lignes, onAvis }) {
  const [etat, setEtat] = useState(null); // { fait, total, envoyes, echecs: [] }
  async function envoyer() {
    if (!window.confirm(`Envoyer l'avis de retard par courriel aux propriétaires de ${lignes.length} unité${lignes.length > 1 ? "s" : ""} ? Chaque avis sera aussi rangé dans les documents de son unité.`)) return;
    const suivi = { fait: 0, total: lignes.length, envoyes: 0, echecs: [] };
    setEtat({ ...suivi });
    for (const l of lignes) {
      const res = await fetch(`/api/copropriete/unites/${l.id}/avis-retard`, { method: "POST" }).catch(() => null);
      const d = res ? await res.json().catch(() => ({})) : {};
      if (d.envoyes) { suivi.envoyes += 1; onAvis(l.id); } else suivi.echecs.push(`Unité ${l.numero} : ${d.erreur || "envoi impossible"}`);
      suivi.fait += 1;
      setEtat({ ...suivi, echecs: [...suivi.echecs] });
    }
  }
  const enCours = etat && etat.fait < etat.total;
  // Monté tant que le filtre « En retard » est choisi : le résultat reste
  // affiché une fois tous les avis partis
  if (!etat && lignes.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, padding: "10px 12px", marginBottom: 12, borderRadius: 12, border: "1px solid var(--danger)", background: "var(--danger-fond, #fdecea)" }}>
      <span style={{ flex: "1 1 240px", fontSize: 13 }}>
        {!etat ? <><strong>{lignes.length} unité{lignes.length > 1 ? "s" : ""}</strong> en retard sans avis pour ce retard.</>
          : enCours ? <>Envoi des avis… {etat.fait} sur {etat.total}</>
          : <><strong style={{ color: "var(--success)" }}>{etat.envoyes} avis envoyé{etat.envoyes > 1 ? "s" : ""}</strong>{etat.echecs.length > 0 && <> · {etat.echecs.length} à relancer autrement</>}</>}
        {etat?.echecs?.length > 0 && !enCours && <span style={{ display: "block", fontSize: 12, color: "var(--danger)" }}>{etat.echecs.join(" · ")}</span>}
      </span>
      {!etat && <button type="button" onClick={envoyer} className="bouton-3d" style={{ padding: "7px 12px", borderRadius: 9, fontSize: 13, fontWeight: 700 }}>✉️ Envoyer l'avis de retard aux {lignes.length}</button>}
    </div>
  );
}

// Paiement du solde en un clic, ou « Partiel » pour un autre montant
function Encaisser({ unite, montant, onPartiel, onFait }) {
  const { appeler, enCours, erreur } = useApi();
  const [mode, setMode] = useState("VIREMENT");
  async function payer() {
    if (!window.confirm(`Inscrire un paiement de ${argent(montant)} reçu aujourd'hui de ${quiPaie(unite)} (unité ${unite.numero}, ${libelle(MODES_PAIEMENT, mode).toLowerCase()}) ?`)) return;
    const r = await appeler("/api/copropriete/paiements", "POST", { uniteId: unite.id, date: aujourdhui(), montant: montant.toFixed(2), mode });
    if (r) onFait({ id: r.id, montant, reste: 0 });
  }
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
      <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label={`Mode de paiement — unité ${unite.numero}`} style={{ ...champStyle, width: "auto", marginBottom: 0, padding: "6px 6px", fontSize: 12.5 }}>
        {MODES_PAIEMENT.map((m) => <option key={m.code} value={m.code}>{m.label.split(" ")[0]}</option>)}
      </select>
      <button type="button" onClick={payer} disabled={enCours} aria-label={`Payé : ${argent(montant)} pour l'unité ${unite.numero}`} className="bouton-3d" style={{ padding: "7px 11px", borderRadius: 9, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : "💵 Payé"}</button>
      <button type="button" onClick={onPartiel} disabled={enCours} aria-label={`Paiement partiel — unité ${unite.numero}`} title="Inscrire un autre montant : le reste demeure au compte" style={{ padding: "7px 10px", borderRadius: 9, fontSize: 12.5, fontWeight: 700, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>Partiel</button>
      {erreur && <span style={{ color: "var(--danger)", fontSize: 12, flexBasis: "100%", textAlign: "right" }}>{erreur}</span>}
    </span>
  );
}

// Ce que le compte devient après le paiement (fait : déjà inscrit)
function phraseReste(reste, fait = false) {
  if (reste > 0.005) return <>{fait ? "il reste" : "il restera"} <strong style={{ color: "var(--danger)" }}>{argent(reste)}</strong> au compte</>;
  if (reste < -0.005) return <>{fait ? "le compte a" : "le compte aura"} un crédit de <strong style={{ color: "var(--success)" }}>{argent(-reste)}</strong> (payé d'avance)</>;
  return <>{fait ? "le compte est" : "le compte sera"} <strong style={{ color: "var(--success)" }}>à jour</strong></>;
}

// Paiement partiel : montant, date, mode, référence et note, avec le solde
// du compte avant et après. Le reste demeure au compte de l'unité.
function PaiementPartiel({ unite, solde, mois, onAnnuler, onFait }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [v, setV] = useState({ montant: "", date: aujourdhui(), mode: "VIREMENT", reference: "", note: "" });
  const maj = (nom) => (e) => setV((o) => ({ ...o, [nom]: e.target.value }));
  const montant = lireMontant(v.montant);
  const valide = Number.isFinite(montant) && montant > 0;
  const reste = valide ? arrondi2(solde - montant) : null;
  async function inscrire(e) {
    e.preventDefault();
    if (!valide) { setErreur("Indique le montant reçu."); return; }
    const r = await appeler("/api/copropriete/paiements", "POST", { uniteId: unite.id, date: v.date, montant: montant.toFixed(2), mode: v.mode, reference: v.reference, note: v.note });
    if (r) onFait({ id: r.id, montant, reste });
  }
  const petit = { ...champStyle, marginBottom: 0 };
  const etiquette = { display: "block", fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)", marginBottom: 3 };
  return (
    <form onSubmit={inscrire} aria-label={`Paiement partiel — unité ${unite.numero}`} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, background: "var(--surface)" }}>
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>Paiement partiel — unité {unite.numero}{nomsProprietaires(unite) ? ` (${nomsProprietaires(unite)})` : ""}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8 }}>
        <label><span style={etiquette}>Montant reçu</span><ChampArgent value={v.montant} onChange={maj("montant")} placeholder={argent(mois > 0 ? Math.min(solde, mois) : solde)} negatif={false} style={petit} autoFocus /></label>
        <label><span style={etiquette}>Date</span><input type="date" value={v.date} onChange={maj("date")} style={petit} /></label>
        <label><span style={etiquette}>Mode</span>
          <select value={v.mode} onChange={maj("mode")} style={petit}>{MODES_PAIEMENT.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}</select>
        </label>
        <label><span style={etiquette}>Référence</span><input value={v.reference} onChange={maj("reference")} placeholder="n° de chèque, de virement…" style={petit} /></label>
      </div>
      <label style={{ display: "block", marginTop: 8 }}><span style={etiquette}>Note</span><input value={v.note} onChange={maj("note")} placeholder="Entente de paiement, reste promis le…" style={petit} /></label>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "10px 0 8px" }}>
        Solde du compte : <strong style={{ color: "var(--text)" }}>{argent(solde)}</strong>
        {valide && <> · après ce paiement, {phraseReste(reste)}.</>}
      </p>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
        <button type="button" onClick={onAnnuler} disabled={enCours} style={{ padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700, background: "none", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>Annuler</button>
        <button type="submit" disabled={enCours || !valide} className="bouton-3d" style={{ padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : valide ? `💵 Inscrire ${argent(montant)}` : "💵 Inscrire le paiement"}</button>
      </div>
    </form>
  );
}

// Paiement inscrit : montant, ce qui reste au compte, le reçu (et son envoi)
function PaiementInscrit({ id, montant, reste, courriel, onFermer }) {
  return (
    <div role="status" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 12.5, padding: "8px 10px", borderRadius: 10, background: "color-mix(in srgb, var(--success) 10%, transparent)" }}>
      <span style={{ flex: 1, minWidth: 0 }}>✓ Paiement de <strong>{argent(montant)}</strong> inscrit — {phraseReste(reste, true)}.</span>
      {id && <a href={`/api/copropriete/paiements/${id}/recu`} target="_blank" rel="noreferrer" style={{ ...lien, fontWeight: 700 }}>🧾 Reçu</a>}
      {id && courriel && <EnvoiCourriel url={`/api/copropriete/paiements/${id}/recu`}>✉️ Envoyer le reçu</EnvoiCourriel>}
      <button type="button" onClick={onFermer} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: 14 }}>✕</button>
    </div>
  );
}

// Paiements reçus des 12 derniers mois, groupés par mois : le plus récent
// ouvert, les autres repliés avec leur total
function PaiementsRecus({ paiements }) {
  const mois = groupesParMois(paiements);
  const [ouverts, setOuverts] = useState(() => new Set(mois.slice(0, 1).map((m) => m.cle)));
  const basculer = (cle) => setOuverts((o) => { const n = new Set(o); if (n.has(cle)) n.delete(cle); else n.add(cle); return n; });
  return (
    <Section titre="Paiements reçus — 12 derniers mois">
      {mois.length === 0 ? <Vide>Aucun paiement reçu ces 12 derniers mois.</Vide> : mois.map((m) => {
        const ouvert = ouverts.has(m.cle);
        return (
          <div key={m.cle} style={{ borderTop: "1px solid var(--border)" }}>
            <button
              type="button" onClick={() => basculer(m.cle)} aria-expanded={ouvert} aria-controls={`paiements-${m.cle}`}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "12px 2px", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", color: "var(--text)", textAlign: "left" }}
            >
              <span style={{ display: "inline-block", width: 12, color: "var(--text-muted)", transition: "transform 0.15s", transform: ouvert ? "rotate(90deg)" : "none" }} aria-hidden="true">›</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 800, textTransform: "capitalize" }}>{periodeLisible(m.cle)}</span>
              <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 800 }}>{argent(m.total)}</span>
                <span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>{m.paiements.length} paiement{m.paiements.length > 1 ? "s" : ""}</span>
              </span>
            </button>
            {ouvert && (
              <div id={`paiements-${m.cle}`} style={{ paddingLeft: 22, paddingBottom: 6 }}>
                {m.paiements.map((p) => (
                  <div key={p.id} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "9px 2px", borderTop: "1px solid var(--border)", fontSize: 13.5 }}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <Link href={`/copropriete/unites/${p.unite.id}`} style={{ ...lien, fontWeight: 700 }}>Unité {p.unite.numero}</Link>
                      {p.unite.batiment?.nom && <span style={{ fontSize: 12, color: "var(--text-muted)" }}> · {p.unite.batiment.nom}</span>}
                      <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{[dateLisible(p.date), p.mode && libelle(MODES_PAIEMENT, p.mode), p.reference, p.note].filter((x) => x && x !== "—").join(" · ")}</span>
                    </span>
                    <span style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                      <span style={{ display: "block", fontWeight: 700 }}>{argent(p.montant)}</span>
                      <a href={`/api/copropriete/paiements/${p.id}/recu`} target="_blank" rel="noreferrer" title="Reçu en PDF" style={{ ...lien, fontSize: 12, fontWeight: 700, marginRight: 8 }}>🧾 Reçu</a>
                      <BoutonSupprimer url={`/api/copropriete/paiements/${p.id}`} confirmation={`Supprimer ce paiement de ${argent(p.montant)} (unité ${p.unite.numero}) ?`}>✕</BoutonSupprimer>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </Section>
  );
}

// [{ cle: "2026-11", total, paiements }] du mois le plus récent au plus ancien
// (dates enregistrées à midi UTC : le jour UTC est le bon)
function groupesParMois(paiements) {
  const groupes = new Map();
  for (const p of paiements) {
    const cle = String(p.date).slice(0, 7);
    if (!groupes.has(cle)) groupes.set(cle, { cle, total: 0, paiements: [] });
    const g = groupes.get(cle);
    g.total = arrondi2(g.total + p.montant);
    g.paiements.push(p);
  }
  return [...groupes.values()].sort((a, b) => b.cle.localeCompare(a.cle));
}
