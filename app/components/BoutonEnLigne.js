"use client";

import { useState } from "react";
import { Avatar } from "./StyleSection";
import { Link, Refus, Section, envoyer } from "./PiecesPage";

// « Qui est en ligne ? » — la liste n'est demandée au serveur que lorsqu'on
// touche le bouton (pas à chaque ouverture de page, ni en temps réel).
// En ligne = actif dans le logiciel depuis 10 minutes ou moins.
export default function BoutonEnLigne() {
  const [etat, setEtat] = useState({ enCours: false, liste: null, erreur: "" });
  async function charger() {
    setEtat({ ...etat, enCours: true, erreur: "" });
    try {
      setEtat({ enCours: false, liste: (await envoyer("/api/presence", "GET")).enLigne, erreur: "" });
    } catch (e) {
      setEtat({ enCours: false, liste: null, erreur: e.message });
    }
  }
  return (
    <Section icone="personne" titre={etat.liste ? `${etat.liste.length} en ligne` : "Qui est en ligne"} droite={<button type="button" className="bon-bouton" disabled={etat.enCours} onClick={charger}>{etat.enCours ? "Un instant…" : etat.liste ? "Actualiser" : "Voir"}</button>}>
      <Refus texte={etat.erreur} />
      {!etat.liste && !etat.erreur && <p className="doux">Actif dans l&apos;appli depuis 10 minutes ou moins.</p>}
      {etat.liste?.length === 0 && <p className="doux">Personne depuis 10 minutes.</p>}
      {etat.liste?.length > 0 && <ul className="adm-ligne">{etat.liste.map((u) => <li key={u.id}><Link href={`/gerant/employes/${u.id}`}><Avatar nom={u.nom} taille={30} /><b>{u.nom}</b><small>{u.minutes < 2 ? "à l'instant" : `il y a ${u.minutes} min`}</small></Link></li>)}</ul>}
    </Section>
  );
}
