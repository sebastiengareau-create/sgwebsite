"use client";

// La facture du fournisseur telle que reçue (photo ou PDF, une ou plusieurs
// pages), gardée avec la dépense — dans l'aperçu et sur la fiche : un clic
// l'ouvre en grand, ✕ la retire, « Autre page » en ajoute. Styles : .jointes,
// globals.css ; côté serveur : lib/fichiersDepense.js.

import { useState } from "react";
import { MAX_FICHIERS } from "@/lib/comptesAPayerVisuel";
import { allegerPhoto } from "@/lib/images";
import { useChoixPhoto } from "../../../components/ChoixPhoto";
import { Icone } from "../../../components/StyleSection";

// Envoie des fichiers à garder avec une dépense → message d'erreur ou null
export async function joindreFichiers(depenseId, fichiers) {
  const envoi = new FormData();
  for (const f of fichiers) envoi.append("fichier", f);
  const res = await fetch(`/api/depenses/${depenseId}/fichiers`, { method: "POST", body: envoi }).catch(() => null);
  if (res?.ok) return null;
  return (await res?.json().catch(() => null))?.erreur || "Pas de réponse du serveur. Réessaie.";
}

// Le haut de la page en petit ; src absent (PDF) ou illisible par le
// navigateur : une feuille avec le genre de fichier
export function Vignette({ src, nom }) {
  const [illisible, setIllisible] = useState(false);
  const genre = (/\.([a-z0-9]+)$/i.exec(nom)?.[1] || "Fichier").toUpperCase();
  // eslint-disable-next-line @next/next/no-img-element
  if (src && !illisible) return <img src={src} alt={nom} onError={() => setIllisible(true)} />;
  return <span className="feuille"><b>{genre}</b><small>{nom.replace(/\.[a-z0-9]+$/i, "")}</small></span>;
}

export default function FichiersDepense({ depenseId, fichiers, onChange }) {
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState(null);
  const choix = useChoixPhoto(ajouter, { multiple: true, pdf: true });
  const adresse = (f) => `/api/depenses/fichiers/${f.id}`;

  async function ajouter(recus) {
    setEnCours(true);
    const erreur = await joindreFichiers(depenseId, await Promise.all(recus.map(allegerPhoto)));
    setEnCours(false);
    setRefus(erreur);
    if (!erreur) onChange();
  }
  async function retirer(f) {
    if (!window.confirm(`Retirer « ${f.nom} » de cette facture ? Le fichier sera effacé.`)) return;
    setEnCours(true);
    const res = await fetch(adresse(f), { method: "DELETE" }).catch(() => null);
    setEnCours(false);
    setRefus(res?.ok ? null : "Le fichier n'a pas pu être retiré. Réessaie.");
    if (res?.ok) onChange();
  }

  return (
    <div className="jointes" role="group" aria-label="Photo ou PDF de la facture" aria-busy={enCours}>
      {fichiers.map((f) => (
        <span key={f.id} className="page">
          <a href={adresse(f)} target="_blank" rel="noopener noreferrer" title={`Ouvrir ${f.nom} en grand`}><Vignette src={f.typeMime.startsWith("image/") ? adresse(f) : null} nom={f.nom} /></a>
          <button type="button" onClick={() => retirer(f)} disabled={enCours} aria-label={`Retirer ${f.nom}`}>✕</button>
        </span>
      ))}
      {fichiers.length < MAX_FICHIERS && (
        <button type="button" className={`ajouter${fichiers.length ? "" : " seul"}`} onClick={choix.ouvrir} disabled={enCours}>
          <Icone nom={fichiers.length ? "plus" : "camera"} taille={18} />
          {enCours ? "Un instant…" : fichiers.length ? "Autre page" : "Joindre la photo ou le PDF de la facture"}
        </button>
      )}
      {refus && <p role="alert">{refus}</p>}
      {choix.element}
    </div>
  );
}
