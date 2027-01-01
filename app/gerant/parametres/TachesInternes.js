"use client";

// Les tâches internes de l'horodateur : ce qui se fait sans bon de travail.
// Chaque changement s'enregistre tout de suite.

import { useState } from "react";
import { CLIENT } from "@/lib/client";
import { argent } from "@/lib/format";
import { heuresMinutes } from "@/lib/reglagesVisuel";
import { Icone, Link, Message, Section, envoyer, useAgir } from "../../components/PiecesPage";

// Textes du panneau : ceux du garage, ou ceux de la Ferme (secteurMarque)
const TEXTES = {
  garage: { sous: "Nettoyage, formation, entretien de l'atelier : ces heures comptent comme présence, jamais comme heures facturables.", exemple: "Nettoyage de l'atelier" },
  ferme: { sous: "Soins du troupeau, foins, entretien des bâtiments : ce que les employés pointent à l'horodateur. Ces heures comptent pour la paie.", exemple: "Soins du troupeau" },
};

export default function TachesInternes({ taches }) {
  const textes = TEXTES[CLIENT.secteurMarque] || TEXTES.garage;
  const [nom, setNom] = useState("");
  const [corrige, setCorrige] = useState(null); // { id, nom }
  const { agir, occupe, message } = useAgir();
  const changer = (id, corps, suite) => agir(id, () => envoyer(`/api/taches-internes/${id}`, "PATCH", corps), suite);

  async function ajouter(e) {
    e.preventDefault();
    if (nom.trim() && await agir("ajout", () => envoyer("/api/taches-internes", "POST", { nom }), `« ${nom.trim()} » est à l'horodateur.`)) setNom("");
  }
  async function renommer(e) {
    e.preventDefault();
    if (corrige.nom.trim() && await changer(corrige.id, { nom: corrige.nom }, "Renommée.")) setCorrige(null);
  }

  return (
    <Section id="taches" icone="outils" titre="Tâches internes" sous={textes.sous} droite={<Link className="bon-bouton" href="/gerant/parametres/taches-internes/historique"><Icone nom="horloge" taille={16} />Heures</Link>}>
      <Message m={message} />
      <ul className="par-taches">
        {taches.map((t) => (corrige?.id === t.id ? (
          <li key={t.id}><form onSubmit={renommer}><input className="champ" value={corrige.nom} onChange={(e) => setCorrige({ ...corrige, nom: e.target.value })} aria-label="Nom de la tâche" autoFocus /><button className="bon-bouton plein" disabled={!!occupe}>Renommer</button><button type="button" className="bon-bouton" onClick={() => setCorrige(null)}>Annuler</button></form></li>
        ) : (
          <li key={t.id} className={t.actif ? "" : "retiree"}>
            <Link href={`/gerant/parametres/taches-internes/historique?tache=${t.id}`}><b>{t.nom}</b><small>{!t.actif ? "retirée de l'horodateur" : t.heuresMois > 0 ? `${heuresMinutes(t.heuresMois)} ce mois-ci, ${argent(t.coutMois)}` : "rien ce mois-ci"}</small></Link>
            <button type="button" className="bon-bouton" aria-label={`Renommer ${t.nom}`} title="Renommer" onClick={() => setCorrige({ id: t.id, nom: t.nom })}><Icone nom="crayon" taille={16} /></button>
            <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => changer(t.id, { actif: !t.actif }, t.actif ? "Retirée de l'horodateur. Ses heures restent." : "De retour à l'horodateur.")}>{t.actif ? "Retirer" : "Remettre"}</button>
          </li>
        )))}
      </ul>
      <form className="par-ajout" onSubmit={ajouter}><input className="champ" value={nom} onChange={(e) => setNom(e.target.value)} placeholder={textes.exemple} aria-label="Nouvelle tâche interne" /><button className="bon-bouton plein" disabled={!!occupe || !nom.trim()}><Icone nom="plus" taille={16} />Ajouter</button></form>
    </Section>
  );
}
