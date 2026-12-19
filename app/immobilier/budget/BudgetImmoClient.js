"use client";

// Budget des immeubles (Immobilier → Budget) : un budget par immeuble et par
// année — loyers prévus d'après les baux, inoccupation, autres revenus,
// dépenses par poste, travaux majeurs à part —, prévu et réel à date.

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BandeauImmo from "@/app/immobilier/BandeauImmo";
import ChampArgent, { lireMontant } from "../../components/ChampArgent";
import { BoutonPlein, BoutonContour, CarteChiffre, Icone } from "../../components/StyleSection";
import { argent } from "@/lib/immobilierCalculs";
import { ETATS_ECART } from "@/lib/budgetCalculs";
import {
  previsionImmeuble, prevuReelImmo, budgetImmoDepuisReel, POSTES_BUDGET_IMMO, POSTE_INVESTISSEMENTS,
} from "@/lib/immobilierBudgetCalculs";
import { NavImmo, Panneau, TEINTE_IMMO, champStyle, lien, Tableau, cellule, celluleDroite, Vide } from "../ui";
import { ChoixPuces } from "../../copropriete/ui";

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const OR = "#C9A227";
const GRENAT = "#9E3B4B";
const zeros = () => Array(12).fill(0);
const vide = () => ({ loyers: zeros(), autres: zeros(), postes: {} });
const pc = (n) => (n === null || n === undefined ? "—" : `${n > 0 ? "+" : ""}${String(Math.round(n * 10) / 10).replace(".", ",")} %`);

async function envoyer(url, methode, corps) {
  const rep = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined });
  const data = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(data.erreur || "Erreur.");
  return data;
}

export default function BudgetImmoClient({
  annee, anneeCourante, courant, immeubles, budgets, logements, parLogement, parImmeuble, reel, reelPrecedent,
  avecBudgetPrecedent, compta, budgetComptable, immeubleInit,
}) {
  const router = useRouter();
  const [choix, setChoix] = useState(immeubles.some((i) => i.id === immeubleInit) ? immeubleInit : immeubles.length === 1 ? immeubles[0].id : "");
  const budgetDe = useMemo(() => Object.fromEntries(budgets.map((b) => [b.immeubleId, b])), [budgets]);
  const previsions = useMemo(
    () => Object.fromEntries(budgets.map((b) => [b.immeubleId, previsionImmeuble(b, parImmeuble[b.immeubleId])])),
    [budgets, parImmeuble],
  );
  const avecBudget = immeubles.filter((i) => budgetDe[i.id]);
  const choisis = choix ? avecBudget.filter((i) => i.id === choix) : avecBudget;
  const analyse = useMemo(
    () => prevuReelImmo(choisis.map((i) => previsions[i.id]), choisis.map((i) => reel[i.id] || vide()), courant),
    [choisis, previsions, reel, courant],
  );
  const immeuble = immeubles.find((i) => i.id === choix);
  const budget = choix ? budgetDe[choix] : null;
  const changerAnnee = (a) => router.push(`/immobilier/budget?annee=${a}${choix ? `&immeuble=${choix}` : ""}`);
  const libelleADate = courant < 0 ? "année à venir" : courant >= 12 ? "année complète" : `à la fin de ${MOIS[courant]}`;

  return (
    <div className="conteneur-page">
      <BandeauImmo icone="🎯" titre="Budget des immeubles" sousTitre="Loyers prévus d'après les baux, dépenses par poste et rendement visé — puis le réel, mois après mois." />
      <NavImmo actif="/immobilier/budget" />

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 12 }}>
        <select value={annee} onChange={(e) => changerAnnee(e.target.value)} style={{ ...champStyle, width: "auto", marginBottom: 0 }} aria-label="Année du budget">
          {Array.from({ length: 6 }, (_, i) => anneeCourante + 1 - i).map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <span style={{ flex: 1 }} />
        {compta && (
          <Link href={`/gerant/comptabilite/budget${budgetComptable ? `?annee=${budgetComptable.annee}` : ""}`} style={{ fontSize: 13.5, fontWeight: 700, ...lien }}>
            📚 {budgetComptable ? `Relié au budget comptable${budgetComptable.adopteLe ? " (adopté, figé)" : ""}` : "Budget comptable"} →
          </Link>
        )}
      </div>

      {immeubles.length === 0 ? <Vide>Ajoute d'abord un immeuble.</Vide> : (
        <>
          <ChoixPuces
            label="Immeuble"
            valeur={choix}
            onChange={setChoix}
            options={[
              ...(immeubles.length > 1 ? [{ code: "", label: "Tous les immeubles", nombre: `${avecBudget.length}/${immeubles.length}` }] : []),
              ...immeubles.map((i) => ({ code: i.id, label: `${budgetDe[i.id] ? "✓ " : ""}${i.nom}` })),
            ]}
          />

          {(choisis.length > 0) && <Chiffres analyse={analyse} libelleADate={libelleADate} courant={courant} />}
          {choisis.length > 0 && <MoisParMois analyse={analyse} courant={courant} />}

          {!choix && (
            <Panneau titre={`Les immeubles en ${annee}`} icone="immeuble" sousTitre="Un clic sur un immeuble ouvre son budget.">
              <TableauImmeubles immeubles={immeubles} budgetDe={budgetDe} previsions={previsions} reel={reel} courant={courant} onChoisir={setChoix} />
            </Panneau>
          )}

          {choix && !budget && (
            <CreerBudget annee={annee} immeuble={immeuble} loyers={parImmeuble[choix] || zeros()} avecReel={Boolean(reelPrecedent[choix])} avecBudget={avecBudgetPrecedent.includes(choix)} onCree={() => router.refresh()} />
          )}

          {choix && budget && (
            <>
              <Panneau titre={`Prévu et réel — ${immeuble.nom}`} icone="balance" teinte={TEINTE_IMMO} sousTitre={courant < 0 ? "L'année n'est pas commencée : voici ce qui est prévu." : `Prévu à date et réel, ${libelleADate}.`}>
                <TableauPrevuReel analyse={analyse} courant={courant} />
              </Panneau>
              <LoyersPrevus logements={logements.filter((l) => l.immeubleId === choix)} parLogement={parLogement} prevision={previsions[choix]} />
              <EditeurBudget key={budget.id + budget.majLe} budget={budget} immeuble={immeuble} loyersMois={parImmeuble[choix] || zeros()} reelPrecedent={reelPrecedent[choix]} annee={annee} onFini={() => router.refresh()} />
            </>
          )}

          <details style={{ fontSize: 13, color: "var(--text-muted)", margin: "8px 0 24px" }}>
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>Comment ça marche ?</summary>
            <p>Un budget par immeuble et par année civile. Les <strong>loyers</strong> se calculent tout seuls d'après les baux de chaque logement : le loyer du bail en vigueur ; à la fin d'un bail dont le locataire reste, le nouveau loyer accepté (ou le loyer actuel s'il a refusé la hausse) ; le bail du prochain locataire s'il est déjà signé ; sinon le logement est compté vacant. On peut aussi inscrire un montant annuel à la place. L'<strong>inoccupation et les mauvaises créances</strong> retranchent un pourcentage des loyers.</p>
            <p>Les dépenses suivent les postes des comptes à payer. Les <strong>travaux majeurs</strong> sont prévus à part : ils s'amortissent, ce ne sont pas des dépenses de l'année. Le réel vient de l'Immobilier : loyers et frais inscrits, dépenses à leur catégorie et factures des réparations à leur poste.</p>
            {compta && <p>L'Immobilier étant relié à la comptabilité, chaque budget alimente le <strong>budget comptable</strong> (Comptabilité → Rapports → Budget et réel) : loyers aux revenus de location mois par mois, dépenses à leur compte « Immeubles — … », réparties sur l'année ; ces comptes s'y modifient ici.</p>}
          </details>
        </>
      )}
    </div>
  );
}

// Revenus, dépenses, résultat d'exploitation et travaux majeurs
function Chiffres({ analyse, libelleADate, courant }) {
  const note = (l) => (courant < 0 ? "prévu pour l'année" : `réel ${argent(l.reelADate)} sur ${argent(l.aDate)} prévus ${libelleADate}`);
  const couleurEtat = (l) => (courant < 0 ? undefined : ETATS_ECART[l.etat]?.couleur);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 16 }}>
      <CarteChiffre titre="Revenus prévus" montant={argent(analyse.revenus.prevu)} teinte={OR} note={note(analyse.revenus)} couleur={couleurEtat(analyse.revenus)} />
      <CarteChiffre titre="Dépenses prévues" montant={argent(analyse.depenses.prevu)} teinte={GRENAT} note={note(analyse.depenses)} couleur={couleurEtat(analyse.depenses)} />
      <CarteChiffre titre="Résultat d'exploitation" montant={argent(analyse.resultat.prevu)} teinte="var(--immo)" note={note(analyse.resultat)} couleur={analyse.resultat.prevu < 0 ? "var(--danger)" : undefined} />
      <CarteChiffre titre="Travaux majeurs" montant={argent(analyse.investissements.prevu)} teinte="#5B8FD1" note={`réel ${argent(analyse.investissements.reel)} — à l'actif, amortis`} />
    </div>
  );
}

// Colonnes des 12 mois : revenus en or, dépenses en grenat, le prévu en
// pointillé derrière le réel ; mois à venir pâles
function MoisParMois({ analyse, courant }) {
  const { revenus, depenses } = analyse;
  const max = Math.max(1, ...revenus.moisPrevu, ...revenus.moisReel, ...depenses.moisPrevu, ...depenses.moisReel);
  const H = 120;
  const h = (v) => Math.max(0, (v / max) * H);
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: "14px 16px 10px", marginBottom: 16, overflowX: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: 12.5, color: "var(--text-muted)", marginBottom: 6 }}>
        <strong style={{ color: "var(--text)", fontSize: 14 }}>Mois par mois</strong>
        <span><Carre c={OR} /> revenus <Carre c={GRENAT} /> dépenses <Carre c="transparent" pointille /> prévu</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(34px, 1fr))", gap: 6, alignItems: "end", minWidth: 460 }}>
        {MOIS.map((m, i) => {
          const passe = courant >= 12 || i <= courant;
          const net = revenus.moisReel[i] - depenses.moisReel[i];
          return (
            <div key={m} title={`${m} — revenus ${argent(revenus.moisReel[i])} (prévu ${argent(revenus.moisPrevu[i])}), dépenses ${argent(depenses.moisReel[i])} (prévu ${argent(depenses.moisPrevu[i])})`} style={{ textAlign: "center", opacity: passe ? 1 : 0.55 }}>
              <div style={{ display: "flex", gap: 3, justifyContent: "center", alignItems: "flex-end", height: H }}>
                {[[revenus, OR], [depenses, GRENAT]].map(([t, c], k) => (
                  <div key={k} style={{ position: "relative", width: 12, height: H }}>
                    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: h(t.moisPrevu[i]), border: `1.5px dashed ${c}`, borderRadius: 3, boxSizing: "border-box" }} />
                    {passe && <div className="bud-colonne" style={{ position: "absolute", bottom: 0, left: 2, right: 2, height: h(t.moisReel[i]), background: c, borderRadius: 2 }} />}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 11, marginTop: 4, color: "var(--text-muted)", fontWeight: i === courant ? 800 : 500 }}>{m}</div>
              {passe && <div style={{ width: 6, height: 6, borderRadius: 3, margin: "2px auto 0", background: net >= 0 ? "var(--success)" : "var(--danger)" }} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
const Carre = ({ c, pointille }) => <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: c, border: pointille ? "1.5px dashed var(--text-muted)" : "none", margin: "0 4px 0 8px", verticalAlign: "-1px" }} />;

function Jauge({ l }) {
  if (l.etat === "A_VENIR" || !(l.aDate > 0)) return <span style={{ fontSize: 12, fontWeight: 700, color: ETATS_ECART[l.etat]?.couleur }}>{ETATS_ECART[l.etat]?.label}</span>;
  const part = Math.min(100, (l.reelADate / l.aDate) * 100);
  const c = ETATS_ECART[l.etat]?.couleur;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }} title={ETATS_ECART[l.etat]?.label}>
      <div style={{ width: 80, height: 8, borderRadius: 4, background: "var(--surface-alt)", overflow: "hidden" }}>
        <div className="bud-jauge" style={{ height: 8, width: `${part}%`, background: c, borderRadius: 4 }} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 700, color: c, minWidth: 92, textAlign: "right" }}>{ETATS_ECART[l.etat]?.label}</span>
    </div>
  );
}

function TableauPrevuReel({ analyse, courant }) {
  const ligne = (l, gras) => (
    <tr key={l.code} style={{ fontWeight: gras ? 800 : undefined, background: gras ? "var(--surface-alt)" : undefined }}>
      <td style={cellule}>{l.label}</td>
      <td style={celluleDroite}>{argent(l.prevu)}</td>
      <td style={{ ...celluleDroite, color: "var(--text-muted)" }}>{courant < 0 ? "—" : argent(l.aDate)}</td>
      <td style={celluleDroite}>{courant < 0 ? "—" : argent(l.reelADate)}</td>
      <td style={{ ...celluleDroite, color: l.etat === "A_VENIR" ? undefined : l.favorable ? "var(--success)" : l.ecart ? "var(--danger)" : undefined }}>
        {courant < 0 ? "—" : <>{argent(l.ecart)} <span style={{ fontSize: 11.5, opacity: 0.8 }}>{pc(l.pourcent)}</span></>}
      </td>
      <td style={celluleDroite}><Jauge l={l} /></td>
    </tr>
  );
  const revenus = analyse.lignes.filter((l) => l.groupe === "revenus");
  const depenses = analyse.lignes.filter((l) => l.groupe === "depenses");
  return (
    <Tableau entetes={["", "Prévu (année)", "Prévu à date", "Réel à date", "Écart", "État"]} alignDroite={[1, 2, 3, 4, 5]}>
      {revenus.map((l) => ligne(l))}
      {ligne(analyse.revenus, true)}
      {depenses.length ? depenses.map((l) => ligne(l)) : <tr><td style={cellule} colSpan={6}>Aucune dépense prévue.</td></tr>}
      {ligne(analyse.depenses, true)}
      {ligne(analyse.resultat, true)}
      <tr style={{ color: "var(--text-muted)" }}>
        <td style={cellule}>{POSTE_INVESTISSEMENTS.label} <span style={{ fontSize: 11.5 }}>(à l'actif)</span></td>
        <td style={celluleDroite}>{argent(analyse.investissements.prevu)}</td>
        <td style={celluleDroite} />
        <td style={celluleDroite}>{argent(analyse.investissements.reel)}</td>
        <td style={celluleDroite} colSpan={2} />
      </tr>
    </Tableau>
  );
}

// Les immeubles et leur budget de l'année
function TableauImmeubles({ immeubles, budgetDe, previsions, reel, courant, onChoisir }) {
  return (
    <Tableau entetes={["Immeuble", "Revenus prévus", "Dépenses prévues", "Résultat prévu", "Résultat réel à date", "État"]} alignDroite={[1, 2, 3, 4, 5]}>
      {immeubles.map((i) => {
        const p = previsions[i.id];
        if (!p) {
          return (
            <tr key={i.id} onClick={() => onChoisir(i.id)} style={{ cursor: "pointer" }}>
              <td style={{ ...cellule, fontWeight: 700 }}>{i.nom}</td>
              <td style={{ ...celluleDroite, color: "var(--text-muted)" }} colSpan={5}>Pas de budget — <span style={{ ...lien, fontWeight: 700 }}>créer</span></td>
            </tr>
          );
        }
        const r = prevuReelImmo([p], [reel[i.id] || vide()], courant).resultat;
        return (
          <tr key={i.id} onClick={() => onChoisir(i.id)} style={{ cursor: "pointer" }}>
            <td style={{ ...cellule, fontWeight: 700 }}>{i.nom}</td>
            <td style={celluleDroite}>{argent(p.revenus)}</td>
            <td style={celluleDroite}>{argent(p.depenses)}</td>
            <td style={{ ...celluleDroite, fontWeight: 700, color: p.resultat < 0 ? "var(--danger)" : undefined }}>{argent(p.resultat)}</td>
            <td style={celluleDroite}>{courant < 0 ? "—" : `${argent(r.reelADate)} / ${argent(r.aDate)}`}</td>
            <td style={celluleDroite}><Jauge l={r} /></td>
          </tr>
        );
      })}
    </Tableau>
  );
}

// Loyers prévus logement par logement : bail, reconduit, vacant
const ETATS_LOYER = {
  BAIL: { label: "Bail en vigueur", fond: "color-mix(in srgb, var(--immo) 22%, var(--surface))" },
  RECONDUIT: { label: "Reconduit (nouveau loyer)", fond: "color-mix(in srgb, var(--immo) 10%, var(--surface))" },
  VACANT: { label: "Vacant", fond: "repeating-linear-gradient(45deg, var(--surface-alt), var(--surface-alt) 4px, var(--surface) 4px, var(--surface) 8px)" },
};
function LoyersPrevus({ logements, parLogement, prevision }) {
  if (!logements.length) return null;
  return (
    <Panneau
      titre="Loyers prévus d'après les baux" icone="banque" teinte={TEINTE_IMMO}
      sousTitre={prevision.auto ? `Total ${argent(prevision.loyersBruts)}, moins ${argent(prevision.inoccupation)} d'inoccupation.` : "Un montant annuel est inscrit à la place dans le budget : ce tableau est à titre indicatif."}
    >
      <div style={{ overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(70px, auto) repeat(12, minmax(54px, 1fr)) minmax(80px, auto)", gap: 3, minWidth: 820, fontSize: 11.5 }}>
          <div />
          {MOIS.map((m) => <div key={m} style={{ textAlign: "center", fontWeight: 700, color: "var(--text-muted)" }}>{m}</div>)}
          <div style={{ textAlign: "right", fontWeight: 700, color: "var(--text-muted)" }}>Année</div>
          {logements.map((l) => {
            const mois = parLogement[l.id] || [];
            return [
              <div key={`${l.id}n`} style={{ fontWeight: 800, alignSelf: "center" }}>{l.numero}</div>,
              ...mois.map((m, i) => (
                <div key={`${l.id}${i}`} title={ETATS_LOYER[m.etat].label} style={{ background: ETATS_LOYER[m.etat].fond, borderRadius: 6, padding: "6px 2px", textAlign: "center", fontWeight: 600, color: m.etat === "VACANT" ? "var(--text-muted)" : "var(--text)" }}>
                  {m.etat === "VACANT" ? "—" : Math.round(m.loyer)}{m.etat === "RECONDUIT" && <span style={{ color: "var(--immo)" }}>↻</span>}
                </div>
              )),
              <div key={`${l.id}t`} style={{ textAlign: "right", fontWeight: 800, alignSelf: "center" }}>{argent(mois.reduce((s, m) => s + m.loyer, 0))}</div>,
            ];
          })}
        </div>
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: "var(--text-muted)", marginTop: 10 }}>
        {Object.entries(ETATS_LOYER).map(([k, e]) => <span key={k}><span style={{ display: "inline-block", width: 14, height: 10, borderRadius: 3, background: e.fond, border: "1px solid var(--border)", marginRight: 5, verticalAlign: "-1px" }} />{e.label}{k === "RECONDUIT" && " ↻"}</span>)}
      </div>
    </Panneau>
  );
}

// Créer le budget d'un immeuble
function CreerBudget({ annee, immeuble, loyers, avecReel, avecBudget, onCree }) {
  const [depart, setDepart] = useState(avecReel ? "reel" : avecBudget ? "budget" : "vide");
  const [hausse, setHausse] = useState("3");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const choix = [
    { cle: "reel", titre: `D'après le réel de ${annee - 1}`, detail: "Chaque poste de dépense de l'an passé, avec la hausse choisie.", offert: avecReel, icone: "tendance" },
    { cle: "budget", titre: `D'après le budget ${annee - 1}`, detail: "On reprend le budget précédent, avec la hausse choisie.", offert: avecBudget, icone: "document" },
    { cle: "vide", titre: "Budget vide", detail: "On part de zéro, poste par poste.", offert: true, icone: "crayon" },
  ];
  async function creer() {
    setEnCours(true); setErreur("");
    try {
      await envoyer("/api/immobilier/budgets", "POST", { immeubleId: immeuble.id, annee, depart, hausse });
      onCree();
    } catch (e) { setErreur(e.message); setEnCours(false); }
  }
  return (
    <Panneau titre={`Créer le budget ${annee} — ${immeuble.nom}`} icone="plus" teinte={TEINTE_IMMO} sousTitre={`Loyers d'après les baux : ${argent(loyers.reduce((s, v) => s + v, 0))} pour l'année. Tu ajusteras tout ensuite.`}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10, marginBottom: 14 }}>
        {choix.map((c) => (
          <button key={c.cle} type="button" disabled={!c.offert} onClick={() => setDepart(c.cle)} style={{
            textAlign: "left", cursor: c.offert ? "pointer" : "not-allowed", opacity: c.offert ? 1 : 0.45, font: "inherit", color: "inherit",
            border: `2px solid ${depart === c.cle ? "var(--immo)" : "var(--border)"}`, borderRadius: 14, padding: 14,
            background: depart === c.cle ? "color-mix(in srgb, var(--immo) 8%, var(--surface))" : "var(--surface)",
          }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 14 }}><Icone nom={c.icone} taille={18} />{c.titre}</span>
            <span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)", marginTop: 4 }}>{c.offert ? c.detail : "Rien à reprendre pour l'an passé."}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", fontSize: 13.5 }}>
        {depart !== "vide" && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>Hausse
            <input value={hausse} onChange={(e) => setHausse(e.target.value)} inputMode="decimal" style={{ ...champStyle, width: 64, marginBottom: 0, textAlign: "right" }} /> %
          </label>
        )}
        <span style={{ flex: 1 }} />
        <BoutonPlein onClick={creer}>{enCours ? "Création…" : "Créer le budget"}</BoutonPlein>
      </div>
      {erreur && <p style={{ color: "var(--danger)", fontWeight: 700, fontSize: 13.5, margin: "10px 0 0" }}>{erreur}</p>}
    </Panneau>
  );
}

// Modifier le budget d'un immeuble
const texte = (v) => (v === null || v === undefined || v === 0 ? "" : String(v));
function EditeurBudget({ budget, immeuble, loyersMois, reelPrecedent, annee, onFini }) {
  const initial = () => ({
    auto: budget.loyers === null,
    loyers: texte(budget.loyers),
    vacance: String(budget.vacance || 0).replace(".", ","),
    autresRevenus: texte(budget.autresRevenus),
    postes: Object.fromEntries([...POSTES_BUDGET_IMMO, POSTE_INVESTISSEMENTS].map((p) => [p.code, texte(budget.postes?.[p.code])])),
    notes: budget.notes || "",
  });
  const [v, setV] = useState(initial);
  const [ouvert, setOuvert] = useState(false);
  const [etat, setEtat] = useState("");
  const loyersCalcules = loyersMois.reduce((s, x) => s + x, 0);
  const poste = (code, valeur) => setV((x) => ({ ...x, postes: { ...x.postes, [code]: valeur } }));
  const apercu = previsionImmeuble({
    loyers: v.auto ? null : lireMontant(v.loyers) || 0,
    vacance: Number(String(v.vacance).replace(",", ".")) || 0,
    autresRevenus: lireMontant(v.autresRevenus) || 0,
    postes: Object.fromEntries(Object.entries(v.postes).map(([k, x]) => [k, lireMontant(x) || 0])),
  }, loyersMois);

  function partirDuReel() {
    const d = budgetImmoDepuisReel(reelPrecedent, 0);
    setV((x) => ({ ...x, autresRevenus: texte(d.autresRevenus), postes: Object.fromEntries(Object.keys(x.postes).map((k) => [k, texte(d.postes[k])])) }));
  }
  async function enregistrer() {
    setEtat("…");
    try {
      await envoyer(`/api/immobilier/budgets/${budget.id}`, "PATCH", {
        loyers: v.auto ? null : lireMontant(v.loyers) ?? 0,
        vacance: v.vacance, autresRevenus: lireMontant(v.autresRevenus) ?? 0,
        postes: Object.fromEntries(Object.entries(v.postes).map(([k, x]) => [k, lireMontant(x) ?? ""])),
        notes: v.notes,
      });
      setEtat("Enregistré."); setOuvert(false); onFini();
    } catch (e) { setEtat(e.message); }
  }
  async function supprimer() {
    if (!window.confirm(`Supprimer le budget ${annee} de ${immeuble.nom} ?`)) return;
    try { await envoyer(`/api/immobilier/budgets/${budget.id}`, "DELETE"); onFini(); } catch (e) { setEtat(e.message); }
  }

  const champ = { ...champStyle, marginBottom: 0, textAlign: "right" };
  const ligne = (label, controle, aide) => (
    <label style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 150px", gap: 10, alignItems: "center", padding: "6px 0", borderBottom: "1px solid var(--border)", fontSize: 13.5 }}>
      <span>{label}{aide && <span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>{aide}</span>}</span>
      {controle}
    </label>
  );

  return (
    <Panneau
      titre="Le budget de l'immeuble" icone="crayon" teinte={TEINTE_IMMO}
      sousTitre={ouvert ? "Montants annuels. Les loyers se calculent d'après les baux, sauf si tu inscris un montant." : `Résultat prévu ${argent(previsionImmeuble(budget, loyersMois).resultat)}${budget.notes ? ` · ${budget.notes.slice(0, 90)}` : ""}`}
      droite={!ouvert && <BoutonContour onClick={() => setOuvert(true)} icone="crayon">Modifier</BoutonContour>}
    >
      {ouvert && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "0 28px" }}>
            <div>
              <h4 style={{ margin: "4px 0 6px", fontSize: 14 }}>Revenus</h4>
              {ligne("Loyers", (
                <select value={v.auto ? "auto" : "montant"} onChange={(e) => setV((x) => ({ ...x, auto: e.target.value === "auto" }))} style={{ ...champStyle, marginBottom: 0 }}>
                  <option value="auto">D'après les baux</option>
                  <option value="montant">Montant annuel</option>
                </select>
              ), v.auto ? `${argent(loyersCalcules)} d'après les baux` : null)}
              {!v.auto && ligne("Loyers de l'année", <ChampArgent value={v.loyers} onChange={(e) => setV((y) => ({ ...y, loyers: e.target.value }))} negatif={false} style={champ} />)}
              {ligne("Inoccupation et mauvaises créances", (
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}><input value={v.vacance} onChange={(e) => setV((x) => ({ ...x, vacance: e.target.value }))} inputMode="decimal" style={champ} /> %</span>
              ), `− ${argent(apercu.inoccupation)}`)}
              {ligne("Autres revenus", <ChampArgent value={v.autresRevenus} onChange={(e) => setV((y) => ({ ...y, autresRevenus: e.target.value }))} negatif={false} style={champ} />, "stationnements, buanderie, frais")}
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, padding: "8px 0", fontSize: 14 }}><span>Revenus prévus</span><span>{argent(apercu.revenus)}</span></div>
              <h4 style={{ margin: "14px 0 6px", fontSize: 14 }}>Hors exploitation</h4>
              {ligne(POSTE_INVESTISSEMENTS.label, <ChampArgent value={v.postes.IMMOBILISATION} onChange={(e) => poste("IMMOBILISATION", e.target.value)} negatif={false} style={champ} />, "à l'actif, amortis — pas une dépense de l'année")}
              {ligne("Notes", <span />)}
              <textarea value={v.notes} onChange={(e) => setV((x) => ({ ...x, notes: e.target.value }))} rows={3} placeholder="Ex. : hausse de taxes de 4 %, toiture en juin…" style={{ ...champStyle, marginTop: 6 }} />
            </div>
            <div>
              <h4 style={{ margin: "4px 0 6px", fontSize: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Dépenses
                {reelPrecedent && <button type="button" onClick={partirDuReel} style={{ font: "inherit", fontSize: 12, fontWeight: 700, background: "none", border: "none", cursor: "pointer", ...lien }}>↺ partir du réel {annee - 1}</button>}
              </h4>
              {POSTES_BUDGET_IMMO.map((p) => <div key={p.code}>{ligne(p.label, <ChampArgent value={v.postes[p.code]} onChange={(e) => poste(p.code, e.target.value)} negatif={false} style={champ} />)}</div>)}
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, padding: "8px 0", fontSize: 14 }}><span>Dépenses prévues</span><span>{argent(apercu.depenses)}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, padding: "8px 0", fontSize: 15, color: apercu.resultat < 0 ? "var(--danger)" : "var(--success)" }}><span>Résultat d'exploitation prévu</span><span>{argent(apercu.resultat)}</span></div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
            <BoutonPlein onClick={enregistrer} icone="crochet">{etat === "…" ? "Enregistrement…" : "Enregistrer le budget"}</BoutonPlein>
            <BoutonContour onClick={() => { setV(initial()); setOuvert(false); setEtat(""); }}>Annuler</BoutonContour>
            <span style={{ flex: 1 }} />
            <BoutonContour onClick={supprimer} icone="poubelle">Supprimer</BoutonContour>
          </div>
        </>
      )}
      {etat && etat !== "…" && <p style={{ fontSize: 13, fontWeight: 700, margin: "10px 0 0", color: etat === "Enregistré." ? "var(--success)" : "var(--danger)" }}>{etat}</p>}
    </Panneau>
  );
}
