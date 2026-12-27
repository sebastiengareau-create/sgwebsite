"use client";

// Temps habituel d'un travail, appris des travaux semblables déjà faits à
// l'atelier (lib/baremeTemps.js, GET /api/bareme-temps) — sous le temps
// estimé d'une tâche de soumission : médiane et fourchette, le même chiffre
// sur la marque du véhicule quand il y a assez d'exemples, « Utiliser » pour
// reprendre le temps proposé, et un mot quand le temps saisi s'en écarte.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icone } from "./StyleSection";
import { heuresLisibles, fourchetteLisible, ecartEstime } from "@/lib/baremeTemps";

const DELAI_MS = 500;

export default function IndiceBareme({ description, marque = "", valeur, onUtiliser }) {
  const [estimation, setEstimation] = useState(null);
  const texte = String(description || "").trim();

  useEffect(() => {
    if (texte.length < 3) { setEstimation(null); return; }
    let annule = false;
    const minuterie = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: texte });
        if (marque) params.set("marque", marque);
        const res = await fetch(`/api/bareme-temps?${params}`);
        const data = await res.json().catch(() => ({}));
        if (!annule) setEstimation(res.ok ? data.estimation : null);
      } catch {
        if (!annule) setEstimation(null);
      }
    }, DELAI_MS);
    return () => { annule = true; clearTimeout(minuterie); };
  }, [texte, marque]);

  if (!estimation) return null;
  if (!estimation.suffisant) {
    return (
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "6px 0 0" }}>
        Barème de l&apos;atelier : {estimation.n} travail semblable seulement — pas encore assez pour proposer un temps.
      </p>
    );
  }
  const e = estimation;
  const propose = e.marque?.propose ?? e.propose;
  const saisi = Number(valeur) || 0;
  const ecart = ecartEstime(saisi, e);
  const couleurEcart = ecart === "bas" ? "var(--danger)" : ecart === "haut" ? "#d08a12" : "var(--success)";
  const exemples = e.exemples.map((x) => `• ${x.description} — ${heuresLisibles(x.heures)}`).join("\n");
  return (
    <div title={`Derniers travaux semblables :\n${exemples}`} style={{
      display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", marginTop: 8, padding: "8px 10px", borderRadius: 10,
      background: "color-mix(in srgb, var(--marque, var(--accent)) 8%, var(--surface))", border: "1px solid color-mix(in srgb, var(--marque, var(--accent)) 25%, var(--border))",
    }}>
      <span style={{ fontSize: 12.5, lineHeight: 1.4, flex: "1 1 220px", minWidth: 0 }}>
        <span style={{ display: "inline-block", verticalAlign: -3, marginRight: 6, color: "var(--marque, var(--accent))" }}><Icone nom="horloge" taille={15} /></span><strong>Barème de l&apos;atelier : {heuresLisibles(e.mediane)}</strong>
        <span style={{ color: "var(--text-muted)" }}> · {e.n} travaux semblables, {fourchetteLisible(e.bas, e.haut)}</span>
        {e.marque && <span style={{ color: "var(--text-muted)" }}> · sur {e.marque.nom} : <strong style={{ color: "var(--text)" }}>{heuresLisibles(e.marque.mediane)}</strong> ({e.marque.n})</span>}
        {ecart && ecart !== "proche" && (
          <span style={{ display: "block", color: couleurEcart, fontWeight: 700 }}>
            {ecart === "bas" ? "Le temps estimé est sous ce que l'atelier prend d'habitude." : "Le temps estimé dépasse ce que l'atelier prend d'habitude."}
          </span>
        )}
      </span>
      {onUtiliser && Math.abs(saisi - propose) > 0.001 && (
        <button type="button" onClick={() => onUtiliser(propose)} style={{
          flexShrink: 0, padding: "6px 12px", borderRadius: 999, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 800,
          background: "var(--marque, var(--accent))", color: "#fff",
        }}>
          Utiliser {String(propose).replace(".", ",")} h
        </button>
      )}
      <Link href="/secretaire/bareme-temps" style={{ fontSize: 11.5, color: "var(--text-muted)", flexBasis: "100%" }}>Voir le barème de l&apos;atelier →</Link>
    </div>
  );
}
