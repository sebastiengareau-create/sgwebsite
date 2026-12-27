"use client";

// Étiquettes à code QR d'un ou de plusieurs jeux : une par pneu, ouvertes en
// PDF dans un nouvel onglet (/api/pneus/etiquettes). Fiche d'un jeu, aperçu et
// liste de l'entreposage.

import { useEffect, useState } from "react";
import { FORMATS_ETIQUETTES_PNEUS } from "@/lib/pneusCalculs";
import AvisFeuilleEntamee from "../components/AvisFeuilleEntamee";
import { Icone } from "../components/StyleSection";

const CLE_FORMAT = "pneus_format_etiquettes";

export default function EtiquettesPneus({ jeux }) {
  const seul = jeux.length === 1 ? jeux[0] : null;
  const [format, setFormat] = useState(FORMATS_ETIQUETTES_PNEUS[0].code);
  const [copies, setCopies] = useState(String(seul?.quantite || ""));
  const [depart, setDepart] = useState("1");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const parFeuille = FORMATS_ETIQUETTES_PNEUS.find((f) => f.code === format)?.parFeuille || 1;
  const total = jeux.reduce((t, j) => t + j.quantite, 0);

  // Le format choisi est retenu sur cet appareil
  useEffect(() => {
    try {
      const retenu = localStorage.getItem(CLE_FORMAT);
      if (FORMATS_ETIQUETTES_PNEUS.some((f) => f.code === retenu)) setFormat(retenu);
    } catch { /* préférence illisible */ }
  }, []);

  async function imprimer() {
    setErreur("");
    setEnCours(true);
    try { localStorage.setItem(CLE_FORMAT, format); } catch { /* préférence non gardée */ }
    // Onglet ouvert au clic : ouvert après la réponse, il serait bloqué
    const onglet = window.open("", "_blank");
    const res = await fetch("/api/pneus/etiquettes", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jeuIds: jeux.map((j) => j.id), ...(seul && { copies }), format, depart: parFeuille > 1 ? Math.min(parFeuille, Math.max(1, parseInt(depart) || 1)) : 1, origine: window.location.origin }),
    }).catch(() => null);
    setEnCours(false);
    if (!res?.ok) {
      onglet?.close();
      const data = await res?.json().catch(() => ({}));
      return setErreur(data?.erreur || "Les étiquettes n'ont pas pu être créées.");
    }
    const url = URL.createObjectURL(await res.blob());
    if (onglet) onglet.location.href = url;
    else { const lien = document.createElement("a"); lien.href = url; lien.download = `etiquettes-${seul?.numero || "pneus"}.pdf`; lien.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  return (
    <div className="pn-etiquettes">
      <p>{seul ? "Une par pneu, avec un code QR : la caméra du téléphone ouvre la fiche du jeu." : `${total} étiquettes, une par pneu, avec un code QR qui ouvre la fiche du jeu.`}</p>
      <div>
        <label className="format">Format
          <select value={format} onChange={(e) => setFormat(e.target.value)} className="champ">
            {FORMATS_ETIQUETTES_PNEUS.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
          </select>
        </label>
        {seul && <label>Copies<input value={copies} onChange={(e) => setCopies(e.target.value)} inputMode="numeric" className="champ" /></label>}
        {parFeuille > 1 && <label title="Première étiquette libre d'une feuille déjà entamée">Début<input value={depart} onChange={(e) => setDepart(e.target.value)} inputMode="numeric" className="champ" /></label>}
        <button type="button" onClick={imprimer} disabled={enCours}><Icone nom="imprimante" taille={16} />{enCours ? "Un instant…" : "Imprimer"}</button>
      </div>
      {parFeuille > 1 && <AvisFeuilleEntamee depart={depart} />}
      {erreur && <p role="alert" className="refus">{erreur}</p>}
    </div>
  );
}
