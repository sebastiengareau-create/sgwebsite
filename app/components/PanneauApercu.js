"use client";

// Le panneau à côté d'une liste (par-dessus la page au téléphone et à la
// tablette) : son titre, son état et sa croix. Notifications, Rappels
// d'entretien, Textos, Jobs en déplacement, Véhicules à vendre, Abonnements.
// Dedans : un .corps qui défile et un .pied. Styles : .facture-apercu et
// .ntf-apercu, globals.css.

import { usePanneauApercu } from "./usePanneauApercu";

export default function PanneauApercu({ ouvert, onFermer, titre, sous, label, couleur, badge, classe = "", children }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu ntf-apercu${classe && ` ${classe}`}${ouvert ? " ouvert" : ""}`} aria-label={label || titre} style={{ "--c": couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{titre}</h2>{sous && <span>{sous}</span>}</div>
          {badge}
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer">✕</button>
        </header>
        {children}
      </aside>
    </>
  );
}

// Une requête à l'appli, son refus en clair
export async function envoyer(adresse, methode = "POST", corps) {
  const res = await fetch(adresse, { method: methode, ...(corps !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }) }).catch(() => null);
  const data = (await res?.json().catch(() => null)) || {};
  if (!res?.ok) throw Object.assign(new Error(data.erreur || "Pas de réponse du serveur. Réessaie."), { data });
  return data;
}
