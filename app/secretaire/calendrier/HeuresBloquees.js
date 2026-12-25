"use client";

// Bloquer des heures (congé, férié, formation) : le site de réservation ne les
// offre plus, et le calendrier les montre hachurées. Celles à venir s'enlèvent
// ici. Styles : .cal-panneau et .cal-form, globals.css.

import { useState } from "react";
import { libellePeriode } from "@/lib/calendrierVisuel";
import { Icone } from "../../components/StyleSection";

// periodes : celles en cours et à venir ; jour : proposé (« AAAA-MM-JJ »)
export default function HeuresBloquees({ periodes, jour, onChange, onFermer }) {
  const [choix, setChoix] = useState({ dateDebut: jour, dateFin: jour, journeeEntiere: true, heureDebut: "13:00", heureFin: "17:00", motif: "" });
  const [enCours, setEnCours] = useState(null); // « bloquer », ou l'id de celle qu'on retire
  const [erreur, setErreur] = useState("");
  const changer = (champ) => (e) => setChoix((c) => ({ ...c, [champ]: e.target.value, ...(champ === "dateDebut" && e.target.value > c.dateFin && { dateFin: e.target.value }) }));
  const { journeeEntiere } = choix;

  async function envoyer(quoi, adresse, options) {
    setErreur("");
    setEnCours(quoi);
    const res = await fetch(adresse, options).catch(() => null);
    setEnCours(null);
    if (!res?.ok) {
      setErreur((await res?.json().catch(() => null))?.erreur || "Pas de réponse du serveur. Réessaie.");
      return false;
    }
    onChange();
    return true;
  }
  async function bloquer(e) {
    e.preventDefault();
    if (await envoyer("bloquer", "/api/indisponibilites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(choix) })) setChoix((c) => ({ ...c, motif: "" }));
  }

  return (
    <section className="cal-panneau" aria-label="Heures bloquées">
      <header><h2>Bloquer des heures</h2><button type="button" onClick={onFermer} aria-label="Fermer">✕</button></header>
      <form className="cal-form" onSubmit={bloquer}>
        <label className="large">Raison<input value={choix.motif} onChange={changer("motif")} placeholder="Congé, férié, formation…" maxLength={80} /></label>
        <label>Du<input type="date" required max="9999-12-31" value={choix.dateDebut} onChange={changer("dateDebut")} /></label>
        {!journeeEntiere && <label>De<input type="time" required value={choix.heureDebut} onChange={changer("heureDebut")} /></label>}
        <label>Au<input type="date" required max="9999-12-31" min={choix.dateDebut} value={choix.dateFin} onChange={changer("dateFin")} /></label>
        {!journeeEntiere && <label>À<input type="time" required value={choix.heureFin} onChange={changer("heureFin")} /></label>}
        <label className="coche"><input type="checkbox" checked={journeeEntiere} onChange={(e) => setChoix((c) => ({ ...c, journeeEntiere: e.target.checked }))} />Toute la journée</label>
        <button type="submit" disabled={!!enCours}>{enCours === "bloquer" ? "Un instant…" : "Bloquer"}</button>
      </form>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {periodes.length ? (
        <ul>
          {periodes.map((p) => (
            <li key={p.id}>
              <Icone nom="bloque" taille={16} /><span><b>{p.motif || "Bloqué"}</b> {libellePeriode(p)}</span>
              <button type="button" disabled={enCours === p.id} onClick={() => window.confirm("Rouvrir ces heures ?") && envoyer(p.id, `/api/indisponibilites/${p.id}`, { method: "DELETE" })}>Rouvrir</button>
            </li>
          ))}
        </ul>
      ) : <p>Rien de bloqué pour l&apos;instant. Le site de réservation n&apos;offre pas les heures bloquées.</p>}
    </section>
  );
}
