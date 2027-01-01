"use client";

// Pièces communes de la page Notifications. Styles : .ntf, globals.css.

import { useState } from "react";
import { couleurRole } from "@/lib/equipeVisuel";
import { urlPhotoEmploye } from "@/lib/employesVisuel";
import { Icone } from "../components/StyleSection";

export async function envoyer(url, methode, corps) {
  const res = await fetch(url, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
  const data = await res?.json().catch(() => ({}));
  if (!res?.ok) throw new Error(data?.erreur || "Ça n'a pas fonctionné. Vérifie ta connexion, puis réessaie.");
  return data;
}

// Un choix ; coche : choix multiple, avec un crochet quand il est retenu
export function Puce({ actif, coche, onClick, disabled, children }) {
  return <button type="button" className="ntf-puce" aria-pressed={actif} disabled={disabled} onClick={onClick}>{coche && actif && <Icone nom="crochet" taille={14} />}{children}</button>;
}

const initiales = (nom) => nom.split(/\s+/).map((m) => m[0]).join("").slice(0, 2).toUpperCase();
export function Portrait({ e }) {
  return <i className="av" style={{ "--q": couleurRole(e.role) }} aria-hidden="true">{e.photoLe ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={urlPhotoEmploye(e)} alt="" /> : initiales(e.nom)}</i>;
}

// Toute l'équipe, des rôles ou des personnes ; valeur : { tous, roles,
// employeIds } ; personnes : [{ id, nom }]
export function Destinataires({ valeur, onChange, roles, personnes }) {
  const [precis, setPrecis] = useState(valeur.employeIds.length ? "personnes" : "roles");
  const basculer = (cle, x) => onChange({ [cle]: valeur[cle].includes(x) ? valeur[cle].filter((v) => v !== x) : [...valeur[cle], x] });
  const n = { roles: valeur.roles.length, personnes: valeur.employeIds.length };
  return (
    <fieldset>
      <legend>À qui</legend>
      <div className="ntf-puces">
        <Puce actif={valeur.tous} onClick={() => onChange({ tous: true })}>Toute l&apos;équipe</Puce>
        {[["roles", "Par rôle"], ["personnes", "Des personnes"]].map(([cle, nom]) => <Puce key={cle} actif={!valeur.tous && precis === cle} onClick={() => { setPrecis(cle); onChange({ tous: false }); }}>{nom}{!valeur.tous && n[cle] > 0 && ` (${n[cle]})`}</Puce>)}
      </div>
      {!valeur.tous && (
        <div className="ntf-puces choix">
          {precis === "roles"
            ? roles.map((r) => <Puce key={r.cle} coche actif={valeur.roles.includes(r.cle)} onClick={() => basculer("roles", r.cle)}>{r.nom}</Puce>)
            : personnes.map((e) => <Puce key={e.id} coche actif={valeur.employeIds.includes(e.id)} onClick={() => basculer("employeIds", e.id)}>{e.nom}</Puce>)}
          {precis === "personnes" && !personnes.length && <span>Aucun autre employé actif.</span>}
        </div>
      )}
    </fieldset>
  );
}
