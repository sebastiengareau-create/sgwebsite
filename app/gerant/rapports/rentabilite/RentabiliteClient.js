"use client";

// Rentabilité par période (module Productivité) : en tête, la balance de
// chaque employé (BalancesRentabilite.js) — son revenu contre son coût —,
// puis le choix de la période (périodes rapides ou dates), les chiffres de
// l'équipe et une carte par employé, la meilleure marge d'abord
// (lib/rentabiliteVisuel.js).

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { couleurRole } from "@/lib/equipeVisuel";
import HeroRue from "../../../components/HeroRue";
import { CarteChiffre, TitreGroupe, Avatar, FOND_MARQUE } from "../../../components/StyleSection";
import BalancesRentabilite from "./BalancesRentabilite";
import {
  NIVEAUX_RENTABILITE, niveauRentabilite, tauxMarge, resumeRentabilite, balances, periodesRapides, periodeLisible, phraseRentabilite, heuresLisibles,
} from "@/lib/rentabiliteVisuel";

const ROLES = { MECANICIEN: "Mécanicien", SECRETAIRE: "Secrétaire", GERANT: "Gérant", NIVEAU4: "Niveau 4", DEVELOPPEUR: "Développeur" };
// « 48 % », « −18 % » (vrai signe moins), « — » sans revenu
const pourcent = (t) => (t === null ? "—" : `${String(Math.round(t)).replace("-", "−")} %`);

// donnees : une ligne par employé qui a travaillé sur des bons (page.js),
// la meilleure marge d'abord ; aujourdhui : "YYYY-MM-DD" au Québec ;
// visuel : ciel du moment et prénom
export default function RentabiliteClient({ donnees, debutStr, finStr, aujourdhui, visuel = null, nomEntreprise = "" }) {
  const router = useRouter();
  const [debut, setDebut] = useState(debutStr);
  const [fin, setFin] = useState(finStr);
  const [choisi, setChoisi] = useState(null);
  useEffect(() => { setDebut(debutStr); setFin(finStr); }, [debutStr, finStr]);

  const resume = useMemo(() => resumeRentabilite(donnees), [donnees]);
  const lesBalances = useMemo(() => balances(donnees), [donnees]);
  const rapides = periodesRapides(aujourdhui || finStr);
  const aller = (d, f) => router.push(`/gerant/rapports/rentabilite?debut=${d}&fin=${f}`);

  function changerPeriode(e) {
    e.preventDefault();
    if (debut && fin) aller(debut <= fin ? debut : fin, debut <= fin ? fin : debut);
  }
  function montrerEmploye(id) {
    setChoisi(id);
    setTimeout(() => document.getElementById(`rentabilite-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }

  const niveau = NIVEAUX_RENTABILITE[resume.niveau];
  const puces = resume.n ? [
    `💰 ${argent(resume.revenu, 0)} de revenu`,
    `💸 ${argent(resume.cout, 0)} de coût`,
    resume.marge >= 0 ? `📈 ${argent(resume.marge, 0)} de marge` : `🔻 ${argent(-resume.marge, 0)} de perte`,
    `👷 ${resume.rentables} sur ${resume.n} rentable${resume.rentables > 1 ? "s" : ""}`,
    resume.meilleur && resume.meilleur.marge > 0 && `🏆 ${resume.meilleur.nom.split(/\s+/)[0]} (+${argent(resume.meilleur.marge, 0)})`,
    resume.heuresEstimees > 0 && `⏳ ${heuresLisibles(resume.heuresEstimees)} pas encore facturées`,
  ].filter(Boolean) : [];

  return (
    <div className="conteneur-page">
      <Link href="/gerant/rapports" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← Rapport journalier</Link>
      {visuel && (
        <div style={{ marginTop: 8 }}>
          <HeroRue
            visuel={visuel} badge="📊 RENTABILITÉ" phrase={phraseRentabilite({ debut: debutStr, fin: finStr, resume })} puces={puces}
            jauge={resume.utilisation !== null ? { valeur: resume.utilisation, tout: resume.utilisation >= 0.85, libelle: `Heures sur les bons : ${Math.round(resume.utilisation * 100)} % des heures payées` } : null}
            scene={<BalancesRentabilite balances={lesBalances} visuel={visuel} nomEntreprise={nomEntreprise} onEmploye={montrerEmploye} />}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 14px", marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 12, height: 6, borderRadius: "50%", background: "#e9bd3c", border: "1px solid #fff" }} />Revenu (pièces d&apos;or)</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 12, height: 6, borderRadius: "50%", background: "#9b2c3a", border: "1px solid #fff" }} />Coût (jetons)</span>
              <span>Le plateau le plus lourd penche</span>
            </div>
          </HeroRue>
        </div>
      )}

      {/* La période : rapide, ou du … au … */}
      <div style={{ margin: "14px 0", padding: 10, borderRadius: 16, background: "var(--surface)", border: "1px solid var(--border)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
          {rapides.map((p) => {
            const actif = p.debut === debutStr && p.fin === finStr;
            return (
              <button key={p.cle} type="button" onClick={() => aller(p.debut, p.fin)} aria-pressed={actif} style={{
                padding: "7px 12px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700,
                border: `1px solid ${actif ? "transparent" : "var(--border)"}`, background: actif ? FOND_MARQUE : "var(--bg)", color: actif ? "#fff" : "var(--text)",
              }}>{p.libelle}</button>
            );
          })}
        </div>
        <form onSubmit={changerPeriode} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <label style={champPeriode}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)" }}>Du</span>
            <input type="date" max="9999-12-31" value={debut} onChange={(e) => setDebut(e.target.value)} style={champStyle} aria-label="Début de la période" />
          </label>
          <label style={champPeriode}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)" }}>Au</span>
            <input type="date" max="9999-12-31" value={fin} onChange={(e) => setFin(e.target.value)} style={champStyle} aria-label="Fin de la période" />
          </label>
          <button type="submit" style={{ flex: "1 1 100px", padding: "10px 16px", borderRadius: 10, fontSize: 14, fontWeight: 700, border: "none", background: FOND_MARQUE, color: "#fff", cursor: "pointer", fontFamily: "inherit" }}>
            Voir
          </button>
        </form>
        <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 8 }}>{periodeLisible(debutStr, finStr)}</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: 10, marginBottom: 18 }}>
        <CarteChiffre titre="Revenu généré" montant={argent(resume.revenu, 0)} couleur="var(--success)" teinte="var(--success)" note={`${heuresLisibles(resume.heuresFacturables)} sur les bons`} />
        <CarteChiffre
          titre="Coût réel" montant={argent(resume.cout, 0)} couleur="var(--danger)" teinte="var(--danger)"
          note={resume.heuresInternes > 0 ? `${heuresLisibles(resume.heuresPayees)} payées · internes ${argent(resume.coutInternes, 0)}` : `${heuresLisibles(resume.heuresPayees)} payées`}
        />
        <CarteChiffre
          titre="Marge" montant={argent(resume.marge, 0)}
          couleur={resume.marge >= 0 ? "var(--success)" : "var(--danger)"} teinte={resume.marge >= 0 ? "var(--success)" : "var(--danger)"}
          note="Revenu − coût réel"
        />
        <CarteChiffre
          titre="Rentabilité" montant={pourcent(resume.taux)}
          couleur={niveau.couleur} teinte={niveau.couleur} note={`${niveau.libelle} · marge ÷ revenu`}
        />
      </div>

      <TitreGroupe couleur="var(--marque, var(--accent))">Par employé</TitreGroupe>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 360px), 1fr))", gap: 12, alignItems: "start" }}>
        {donnees.map((d, i) => <CarteEmploye key={d.employe.id} d={d} rang={i + 1} surlignee={choisi === d.employe.id} />)}
      </div>
      {donnees.length === 0 && (
        <div style={{ textAlign: "center", padding: "30px 16px", background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16, color: "var(--text-muted)", fontSize: 14 }}>
          Aucune heure poinçonnée sur un bon pendant cette période — choisis une autre période.
        </div>
      )}
      <p style={{ fontSize: 11.5, color: "var(--text-muted)", margin: "14px 2px 0", lineHeight: 1.5 }}>
        Revenu&nbsp;: heures sur les bons au taux réel de la facture, ou au taux client tant que le bon n&apos;est pas facturé. Coût réel&nbsp;: heures payées (l&apos;horaire des jours poinçonnés, ou les heures entrées dans le rapport journalier) × le coût horaire du garage. Seuls les employés qui ont travaillé sur des bons sont listés.
      </p>
    </div>
  );
}

function Barre({ libelle, montant, detail, largeur, couleur }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, marginBottom: 4 }}>
        <span style={{ color: "var(--text-muted)", minWidth: 0 }}>{libelle}{detail && <span style={{ fontSize: 11.5 }}> · {detail}</span>}</span>
        <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{montant}</span>
      </div>
      <div style={{ height: 9, background: "var(--bg)", borderRadius: 999, overflow: "hidden" }}>
        <div style={{ width: `${largeur}%`, height: "100%", background: couleur, borderRadius: 999 }} />
      </div>
    </div>
  );
}

function CarteEmploye({ d, rang, surlignee }) {
  const taux = tauxMarge(d.marge, d.revenuGenere);
  const N = NIVEAUX_RENTABILITE[niveauRentabilite(taux)];
  const max = Math.max(d.revenuGenere, d.coutReel, 1);
  const utilisation = d.heuresPayees > 0 ? Math.min(1, d.heuresFacturables / d.heuresPayees) : null;
  return (
    <article id={`rentabilite-${d.employe.id}`} style={{
      position: "relative", overflow: "hidden", borderRadius: 16, padding: "14px 16px 14px 20px", minWidth: 0,
      background: `linear-gradient(160deg, color-mix(in srgb, ${N.couleur} 7%, var(--surface)) 0%, var(--surface) 55%)`,
      border: `1px solid ${surlignee ? N.couleur : "var(--border)"}`,
      boxShadow: surlignee ? `0 0 0 3px color-mix(in srgb, ${N.couleur} 30%, transparent)` : "0 1px 2px rgba(0,0,0,0.04)",
    }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: N.couleur }} />
      {/* Le nom garde sa place ; la marge passe dessous quand la carte est étroite */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px 10px", marginBottom: 12, flexWrap: "wrap" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: "1 1 190px" }}>
          <Avatar nom={d.employe.nom} taille={40} couleur={couleurRole(d.employe.role)} />
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontWeight: 800, fontSize: 15.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {rang === 1 && d.marge > 0 && <span title="Meilleure marge de la période" aria-label="Meilleure marge">🏆 </span>}{d.employe.nom}
            </span>
            <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{ROLES[d.employe.role] || d.employe.role} · n° {rang}</span>
          </span>
        </span>
        <span style={{ textAlign: "right", flexShrink: 0, marginLeft: "auto" }}>
          <span style={{ display: "block", fontSize: 21, fontWeight: 800, color: d.marge >= 0 ? "var(--success)" : "var(--danger)", fontVariantNumeric: "tabular-nums" }}>
            {d.marge > 0 ? "+" : ""}{argent(d.marge)}
          </span>
          <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>marge</span>
        </span>
      </div>

      <Barre libelle="Revenu généré" montant={argent(d.revenuGenere)} largeur={Math.max(2, (d.revenuGenere / max) * 100)} couleur="var(--success)" />
      <Barre libelle="Coût réel" detail={`${heuresLisibles(d.heuresPayees)} × ${argent(d.tauxCout)}/h`} montant={argent(d.coutReel)} largeur={Math.max(2, (d.coutReel / max) * 100)} couleur="var(--danger)" />

      {/* Heures sur les bons, sur les heures payées */}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, color: "var(--text-muted)", paddingTop: 8, borderTop: "1px solid var(--border)", flexWrap: "wrap" }}>
        <span>{heuresLisibles(d.heuresFacturables)} sur les bons sur {heuresLisibles(d.heuresPayees)} payées</span>
        {utilisation !== null && <span style={{ fontWeight: 700, color: "var(--text)" }}>{Math.round(utilisation * 100)} %</span>}
      </div>
      {d.heuresInternes > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--text-muted)", marginTop: 3 }}>
          <span>dont tâches internes ({heuresLisibles(d.heuresInternes)} × {argent(d.tauxCout)}/h)</span>
          <span>{argent(d.coutInternes)}</span>
        </div>
      )}
      {d.heuresEstimees > 0 && (
        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 3, fontStyle: "italic" }}>
          ⏳ {heuresLisibles(d.heuresEstimees)} au taux client — bon pas encore facturé
        </div>
      )}

      <div title="Marge ÷ revenu généré — 20 % et plus : rentable ; de 0 à 20 % : juste ; sous 0 % : à perte"
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 10, padding: "8px 12px", borderRadius: 12, background: `color-mix(in srgb, ${N.couleur} 10%, var(--bg))` }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: N.couleur }}>
          {N.libelle}
          <span style={{ display: "block", fontSize: 11.5, fontWeight: 400, color: "var(--text-muted)" }}>
            {taux === null ? "aucun revenu sur la période" : `${argent(d.marge)} de marge sur ${argent(d.revenuGenere)} de revenu`}
          </span>
        </span>
        <span style={{ fontSize: 20, fontWeight: 800, color: N.couleur, whiteSpace: "nowrap" }}>{pourcent(taux)}</span>
      </div>
    </article>
  );
}

const champStyle = {
  flex: 1, minWidth: 0, padding: "9px 10px", borderRadius: 10, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 14,
};
const champPeriode = { flex: "1 1 150px", display: "flex", alignItems: "center", gap: 6 };
