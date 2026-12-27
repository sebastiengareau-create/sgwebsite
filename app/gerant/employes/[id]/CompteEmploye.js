"use client";

// Le compte lui-même : le désactiver (il garde son historique) ou, sans
// historique, le supprimer

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icone } from "../../../components/StyleSection";
import { envoyer } from "../SortieOubliee";

export default function CompteEmploye({ e, estMoi, onChange }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  if (!e.gerable) return <p className="compte">Ton niveau d&apos;accès ne permet pas de modifier cette fiche.</p>;
  if (estMoi) return null;
  async function agir(geste) {
    setErreur("");
    setEnCours(true);
    try { await geste(); } catch (err) { setErreur(err.message); }
    setEnCours(false);
  }
  const basculer = () => agir(async () => {
    await envoyer(`/api/utilisateurs/${e.id}`, "PATCH", { actif: !e.actif });
    onChange({ texte: e.actif ? "Compte désactivé." : "Compte réactivé." });
  });
  const supprimer = () => window.confirm(`Supprimer définitivement le compte de ${e.nom} ? Irréversible.`) && agir(async () => {
    await envoyer(`/api/utilisateurs/${e.id}`, "DELETE");
    router.push("/gerant/employes");
  });
  return (
    <div className="compte">
      <p>{e.actif ? "Son départ ? Désactive le compte : son historique reste." : "Compte désactivé : son historique est gardé."}</p>
      <button type="button" className="bon-bouton" onClick={basculer} disabled={enCours}><Icone nom={e.actif ? "bloque" : "crochet"} taille={16} />{e.actif ? "Désactiver" : "Réactiver"}</button>
      <button type="button" className="bon-bouton danger" onClick={supprimer} disabled={enCours}><Icone nom="poubelle" taille={16} />Supprimer</button>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
    </div>
  );
}
