"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icone } from "../../../components/StyleSection";
import { argent } from "@/lib/format";

const TYPES = [
  ["REER", "REER ou retraite, réduit l'impôt"],
  ["APRES_IMPOT", "Assurance ou autre, après impôt"],
];

// Retenues propres à l'employé, appliquées à chaque paie régulière
// (lib/retenuesPaie.js). Enregistrées tout de suite, hors du formulaire de la fiche.
export default function RetenuesEmploye({ employeId, retenues }) {
  const router = useRouter();
  const [libelle, setLibelle] = useState("");
  const [type, setType] = useState("REER");
  const [montant, setMontant] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [ouvert, setOuvert] = useState(false); // le formulaire d'ajout

  async function appeler(methode, chemin, corps) {
    setErreur("");
    setEnCours(true);
    const res = await fetch(chemin, { method: methode, headers: { "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return false;
    }
    router.refresh();
    return true;
  }

  async function ajouter(e) {
    e.preventDefault();
    if (await appeler("POST", `/api/utilisateurs/${employeId}/retenues`, { libelle, type, montant })) {
      setLibelle("");
      setMontant("");
      setOuvert(false);
    }
  }

  return (
    <section className="bon-carte">
      <header className="bon-tete"><i><Icone nom="calculatrice" taille={17} /></i><h2>Retenues sur la paie</h2><button type="button" className="bon-bouton" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}><Icone nom="plus" taille={15} />Ajouter</button></header>
      {ouvert && (
        <form onSubmit={ajouter} className="retenue">
          <input required autoFocus maxLength={60} value={libelle} onChange={(e) => setLibelle(e.target.value)} placeholder="Ex. : REER, assurance collective" aria-label="Nom de la retenue" className="champ" />
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type de retenue" className="champ">{TYPES.map(([code, nom]) => <option key={code} value={code}>{nom}</option>)}</select>
          <input required type="number" min={0} step="0.01" value={montant} onChange={(e) => setMontant(e.target.value)} placeholder="$ par paie" aria-label="Montant par paie" className="champ champ-sans-fleches" />
          <button type="submit" disabled={enCours} className="bon-bouton plein">Ajouter la retenue</button>
          <p>La part de l&apos;employeur d&apos;une assurance collective (avantage imposable) n&apos;est pas calculée par le logiciel.</p>
        </form>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {retenues.length ? (
        <ul>
          {retenues.map((r) => (
            <li key={r.id}>
              <span>{r.libelle}<small>{r.type === "REER" ? "Réduit l'impôt retenu" : "Après impôt"}</small></span><b>{argent(r.montant)} / paie</b>
              <button type="button" className="bon-bouton danger" disabled={enCours} title="Retirer cette retenue" aria-label={`Retirer la retenue ${r.libelle}`}
                onClick={() => window.confirm(`Retirer la retenue « ${r.libelle} » ? Les paies déjà calculées ne changent pas.`) && appeler("DELETE", `/api/utilisateurs/${employeId}/retenues/${r.id}`)}><Icone nom="poubelle" taille={15} /></button>
            </li>
          ))}
        </ul>
      ) : <p className="rien">Aucune : seulement les retenues obligatoires. Ajoute ici un REER, une assurance collective ou un remboursement.</p>}
    </section>
  );
}
