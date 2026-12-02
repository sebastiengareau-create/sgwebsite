"use client";

// Haut de la fiche d'un bon : le véhicule du bon dessiné comme dans
// l'atelier de la Vue d'ensemble (même dessin, même couleur : la clé est
// l'identifiant du véhicule) sous le ciel du moment au Québec — à sa porte,
// monté sur le pont avec le mécanicien quand un chrono est en marche, sinon
// dans la cour avec sa pastille ; les étapes du bon (En attente, En cours,
// Prêt, Facturé) ; et ses chiffres (tâches, temps, pièces, total).

import { Vehicule, Mecanicien, Pastille } from "../components/AtelierIllustre";
import { CielIllustre, VOILES, cielDe, melanger, NEIGE } from "../components/RueIllustree";
import { Icone } from "../components/StyleSection";
import { argent } from "@/lib/format";

// Étape du bon : ATTENTE, COURS (ou TRAVAIL si un chrono tourne), PRET
// (« Marquer prêt » ou avis au client, avant la facturation), FACTURE
export function etapeBon(bon, chronoActif) {
  if (bon.facture) return "FACTURE";
  if (bon.statut === "EN_ATTENTE") return "ATTENTE";
  if (chronoActif) return "TRAVAIL";
  if (bon.pretLe) return "PRET";
  return "COURS";
}

export function SceneBon({ bon, visuel, vr, chronoActif, nomsAuTravail = [] }) {
  const etape = etapeBon(bon, chronoActif);
  const ciel = cielDe(visuel.moment, visuel.saison);
  const neige = NEIGE[ciel.moment];
  const teinte = (c) => melanger(c, ciel.ombre[0], ciel.ombre[1]);
  const SOL = vr ? 104 : 100;
  const v = { cle: bon.vehicule?.id || bon.id };
  const aLaPorte = etape === "TRAVAIL" || etape === "COURS";
  const lp = vr ? 128 : 96; // largeur de la porte
  const xPorte = 400 - lp - 34;
  const hPorte = vr ? 70 : 58;
  const leve = etape === "TRAVAIL" ? 12 : 0;
  const hauteurV = vr ? 48 : 30;
  const legende = {
    ATTENTE: "En attente : le véhicule est à l'atelier ou attendu",
    COURS: "Bon en cours",
    TRAVAIL: `Sur le pont${nomsAuTravail.length ? ` : ${nomsAuTravail.join(", ")} au travail` : ""}`,
    PRET: bon.avisPretLe ? "Prêt, client avisé" : "Prêt, client pas encore avisé",
    FACTURE: "Facturé",
  }[etape];
  const vehicule = [bon.vehicule?.annee, bon.vehicule?.marque, bon.vehicule?.modele].filter(Boolean).join(" ");
  return (
    <div style={{ position: "relative", overflow: "hidden", height: 120 }} aria-label={legende} role="img">
      <CielIllustre moment={visuel.moment} saison={visuel.saison} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: VOILES[visuel.moment] || VOILES.jour, opacity: 0.85 }} />
      <svg viewBox="0 0 400 120" preserveAspectRatio="xMaxYMax meet" style={{ position: "absolute", right: 0, bottom: 0, height: "100%", width: "auto", maxWidth: "100%", overflow: "visible" }} aria-hidden="true">
        {/* Sol */}
        <rect x={-800} y={SOL - 2} width={1600} height={40} fill={teinte("#5d5c63")} />
        {Array.from({ length: 40 }, (_, i) => -800 + i * 40).map((x) => <rect key={x} x={x} y={SOL + 9} width={20} height={2} fill="#e9e4d4" opacity={0.35} />)}
        {visuel.saison === "hiver" && <rect x={-800} y={SOL + 14} width={1600} height={6} fill={neige} opacity={0.9} />}
        {/* L'atelier : un pan de mur et sa porte */}
        <rect x={xPorte - 22} y={SOL - hPorte - 26} width={lp + 70} height={hPorte + 26} fill={teinte("#c9ced5")} />
        <rect x={xPorte - 25} y={SOL - hPorte - 32} width={lp + 76} height={7} fill={teinte("#7c838c")} />
        {visuel.saison === "hiver" && <rect x={xPorte - 26} y={SOL - hPorte - 36} width={lp + 78} height={5} rx={2.5} fill={neige} />}
        {aLaPorte ? (
          <g>
            <rect x={xPorte} y={SOL - hPorte} width={lp} height={hPorte} fill="#6a5f4c" />
            <rect x={xPorte + 4} y={SOL - hPorte + 6} width={lp - 8} height={hPorte - 10} fill="#ffd27a" opacity={0.3} />
            <rect x={xPorte} y={SOL - hPorte} width={lp} height={8} fill={teinte("#e4e6ea")} />
            {etape === "TRAVAIL" && (
              <g>
                <rect x={xPorte + 6} y={SOL - hPorte + 12} width={3} height={hPorte - 12} fill="#c7372f" />
                <rect x={xPorte + lp - 9} y={SOL - hPorte + 12} width={3} height={hPorte - 12} fill="#c7372f" />
                <rect x={xPorte + 9} y={SOL - leve - 1} width={lp - 18} height={3} fill="#7a7f87" />
              </g>
            )}
            <Vehicule v={v} x={xPorte + lp / 2} y={SOL - leve} vr={vr} ciel={ciel} saison={visuel.saison} neige={neige} />
            {etape === "TRAVAIL" && <Mecanicien x={xPorte + lp - 14} sol={SOL} />}
            <Pastille x={xPorte + lp / 2} y={SOL - hPorte + 18} etat={etape} />
          </g>
        ) : (
          <g>
            <rect x={xPorte} y={SOL - hPorte} width={lp} height={hPorte} fill={teinte("#e4e6ea")} stroke={teinte("#8d939b")} strokeWidth={1.5} />
            {Array.from({ length: Math.floor(hPorte / 9) }, (_, k) => <line key={k} x1={xPorte} y1={SOL - hPorte + 9 * (k + 1)} x2={xPorte + lp} y2={SOL - hPorte + 9 * (k + 1)} stroke={teinte("#9aa0a8")} strokeWidth={1} />)}
            <ellipse cx={xPorte - 70} cy={SOL + 1} rx={vr ? 52 : 30} ry={3} fill="#000" opacity={0.18} />
            <Vehicule v={v} x={xPorte - 70} y={SOL} sens={1} vr={vr} ciel={ciel} saison={visuel.saison} dehors neige={neige} />
            <Pastille x={xPorte - 70} y={SOL - hauteurV - 10} etat={etape === "FACTURE" ? "PRET" : etape} />
          </g>
        )}
      </svg>
      <div aria-hidden="true" className="scene-bon-legende">
        <strong>{legende}</strong>
        {vehicule && <span>{vehicule}</span>}
      </div>
    </div>
  );
}

// Étapes du bon, l'étape actuelle en évidence ; une étape franchie est pleine
const ETAPES = [
  { code: "ATTENTE", label: "En attente", icone: "horloge" },
  { code: "COURS", label: "En cours", icone: "outils" },
  { code: "PRET", label: "Prêt", icone: "crochet" },
  { code: "FACTURE", label: "Facturé", icone: "document" },
];

export function EtapesBon({ bon, chronoActif }) {
  const etape = etapeBon(bon, chronoActif);
  const actuelle = ETAPES.findIndex((e) => e.code === (etape === "TRAVAIL" ? "COURS" : etape));
  return (
    <ol className="etapes-bon" aria-label="Étapes du bon">
      {ETAPES.map((e, i) => {
        const etat = i < actuelle ? "faite" : i === actuelle ? "actuelle" : "a-venir";
        return (
          <li key={e.code} className={`etape-bon ${etat}`} aria-current={etat === "actuelle" ? "step" : undefined}>
            <span className={`etape-bon-pastille${etat === "actuelle" && chronoActif ? " en-marche" : ""}`}>
              <Icone nom={e.icone} taille={14} couleur={etat === "a-venir" ? "var(--text-muted)" : "#fff"} />
            </span>
            <span className="etape-bon-texte">
              {e.label}
              {e.code === "COURS" && etat === "actuelle" && chronoActif && <small>chrono en marche</small>}
              {e.code === "PRET" && (etat === "actuelle" || etat === "faite") && <small>{bon.avisPretLe ? "client avisé" : "client pas avisé"}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// Les chiffres du bon en tuiles : tâches, temps, pièces, total (estimé ou facturé)
export function ChiffresBon({ taches, heures, pieces, total, facture, solde }) {
  const fmtH = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
  const tuiles = [
    { icone: "liste", libelle: "Tâches", valeur: String(taches), couleur: "#3b82f6" },
    { icone: "horloge", libelle: "Temps", valeur: fmtH(heures), couleur: "#10b981" },
    { icone: "boite", libelle: "Pièces", valeur: argent(pieces), couleur: "#f59e0b" },
    { icone: "banque", libelle: facture ? "Total facturé" : "Total estimé", valeur: argent(total), note: solde > 0.005 ? `Solde ${argent(solde)}` : facture ? "Payée" : "avec taxes", marque: true },
  ];
  return (
    <div className="chiffres-bon">
      {tuiles.map((t) => (
        <div key={t.libelle} className={`chiffre-bon${t.marque ? " marque" : ""}`} style={t.marque ? undefined : { "--teinte": t.couleur }}>
          <span className="chiffre-bon-tuile"><Icone nom={t.icone} taille={16} couleur="#fff" /></span>
          <span style={{ minWidth: 0 }}>
            <span className="chiffre-bon-libelle">{t.libelle}</span>
            <span className="chiffre-bon-valeur">{t.valeur}</span>
            {t.note && <span className="chiffre-bon-note">{t.note}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}
