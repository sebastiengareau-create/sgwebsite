"use client";

import { useState } from "react";
import { compresserImage } from "@/lib/images";
import { POSITIONS_ARRIVEE, urlPhotoArrivee } from "@/lib/photosArrivee";
import { useChoixPhoto } from "./ChoixPhoto";
import { Icone } from "./StyleSection";

// Photos du véhicule à l'arrivée (voir lib/photosArrivee.js) : 4 coins et
// tableau de bord, compressées fort avant l'envoi (simple référence de l'état
// du véhicule : 800 px, JPEG qualité 0,5 — environ 50 à 80 Ko chacune).
const compresser = (file) => compresserImage(file, 800, 0.5);

// Nouveau bon : les photos sont prises avant que le bon existe, gardées ici
// (valeurs : { position: dataUrl }) et envoyées après sa création.
export function PrisePhotosArrivee({ valeurs, onChange }) {
  const [enCours, setEnCours] = useState("");
  const [erreur, setErreur] = useState("");

  async function prendre(position, file) {
    setErreur("");
    setEnCours(position);
    try {
      onChange({ ...valeurs, [position]: await compresser(file) });
    } catch (e) {
      setErreur("Impossible de traiter cette photo : " + e.message);
    } finally {
      setEnCours("");
    }
  }

  return (
    <>
      <GrillePhotos
        cases={POSITIONS_ARRIVEE.map((p) => ({ ...p, src: valeurs[p.cle] || null }))}
        enCours={enCours}
        modifiable
        onFichier={prendre}
      />
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12, marginTop: 6 }}>{erreur}</p>}
    </>
  );
}

// Fiche d'un bon (app/bons/BandeauBon.js) : chaque photo s'ouvre en grand dans
// un nouvel onglet ; une photo manquante peut s'ajouter tant que le bon n'est
// pas facturé. onChange : une photo a été ajoutée
export function PhotosArriveeBon({ bonId, photos, modifiable, onChange }) {
  const [liste, setListe] = useState(photos);
  const [enCours, setEnCours] = useState("");
  const [erreur, setErreur] = useState("");

  async function prendre(position, file) {
    setErreur("");
    setEnCours(position);
    try {
      const res = await fetch(`/api/bons/${bonId}/photos-arrivee`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position, dataUrl: await compresser(file) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErreur(data.erreur || `Le serveur a refusé la photo (code ${res.status}).`);
        return;
      }
      setListe((l) => [...l.filter((p) => p.position !== position), data]);
      onChange?.();
    } catch (e) {
      setErreur("Impossible de traiter cette photo : " + e.message);
    } finally {
      setEnCours("");
    }
  }

  const cases = POSITIONS_ARRIVEE.map((p) => {
    const photo = liste.find((x) => x.position === p.cle);
    return { ...p, src: photo ? urlPhotoArrivee(bonId, p.cle, String(photo.ajouteeLe)) : null };
  });

  return (
    <>
      <GrillePhotos cases={cases} enCours={enCours} modifiable={modifiable} onFichier={prendre} lienAgrandir hauteur="clamp(56px, 11vw, 118px)" />
      {erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 12.5, margin: "8px 0 0" }}>{erreur}</p>}
    </>
  );
}

function GrillePhotos({ cases, enCours, modifiable, onFichier, lienAgrandir = false, hauteur = 48 }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 4 }}>
      {cases.map((c) => (
        <CasePhoto key={c.cle} {...c} enCours={enCours === c.cle} modifiable={modifiable} onFichier={(f) => onFichier(c.cle, f)} lienAgrandir={lienAgrandir} hauteur={hauteur} />
      ))}
    </div>
  );
}

function CasePhoto({ libelle, libelleCourt, src, enCours, modifiable, onFichier, lienAgrandir, hauteur }) {
  const photo = useChoixPhoto(([f]) => onFichier(f));
  const choisirPhoto = photo.ouvrir;
  const image = src && <img src={src} alt={libelle} style={{ width: "100%", height: hauteur, objectFit: "cover", borderRadius: 6, display: "block" }} />;

  return (
    <div style={{ background: "var(--surface)", border: `1px solid ${src ? "var(--accent)" : "var(--border)"}`, borderRadius: 6, padding: 4, fontSize: 12, minWidth: 0 }}>
      <div style={{ fontWeight: 700, marginBottom: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={libelle}>{libelleCourt}</div>
      {src ? (
        lienAgrandir ? <a href={src} target="_blank" rel="noopener noreferrer" title="Ouvrir en grand">{image}</a> : image
      ) : (
        <button
          type="button" onClick={choisirPhoto} disabled={enCours || !modifiable} aria-label={`${libelle} : ajouter une photo`}
          style={{ width: "100%", height: hauteur, borderRadius: 6, border: "1px dashed var(--border)", background: "var(--bg)", color: "var(--text-muted)", fontSize: 16, padding: 0, cursor: modifiable ? "pointer" : "default" }}
        >
          {enCours ? "…" : modifiable ? <Icone nom="camera" taille={17} /> : "—"}
        </button>
      )}
      {src && modifiable && (
        <button type="button" onClick={choisirPhoto} disabled={enCours} style={{ marginTop: 2, width: "100%", fontSize: 12, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
          {enCours ? "…" : "Reprendre"}
        </button>
      )}
      {photo.element}
    </div>
  );
}
