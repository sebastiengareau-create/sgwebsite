"use client";

// La fiche elle-même : retirer sa photo, la verser dans une autre quand la
// même pièce est entrée deux fois, la désactiver (elle garde son historique)
// ou la supprimer si elle n'a jamais servi

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pieceCorrespond } from "@/lib/codesBarres";
import { formaterQte } from "@/lib/quantites";
import { Icone } from "../../../components/StyleSection";
import { envoyer } from "../ApercuPiece";

export default function GestionPiece({ piece: p, autresPieces, photo, onChange }) {
  const router = useRouter();
  const [doublon, setDoublon] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const q = recherche.trim();
  const trouvees = q ? autresPieces.filter((x) => pieceCorrespond(x, q)).slice(0, 8) : [];

  async function agir(geste) {
    setErreur("");
    setEnCours(true);
    try { await geste(); } catch (e) { setErreur(e.message); }
    setEnCours(false);
  }
  const retirerPhoto = () => window.confirm("Retirer la photo de cette pièce ?") && agir(async () => {
    await envoyer(`/api/inventaire/${p.id}/photo`, "DELETE");
    onChange({ texte: "Photo retirée." });
  });
  const basculer = () => (!p.actif || window.confirm(`Désactiver « ${p.nom} » ? Elle n'apparaîtra plus dans les choix de pièces. Son historique reste, et tu pourras la réactiver.`)) && agir(async () => {
    await envoyer(`/api/inventaire/${p.id}`, "PATCH", { actif: !p.actif });
    onChange({ texte: p.actif ? "Pièce désactivée." : "Pièce réactivée." });
  });
  const supprimer = () => window.confirm(`Supprimer « ${p.nom} » de l'inventaire ?`) && agir(async () => {
    await envoyer(`/api/inventaire/${p.id}`, "DELETE");
    router.push("/secretaire/inventaire");
  });
  const verser = (cible) => window.confirm(`Fusionner « ${p.nom} » (${p.numero}) dans « ${cible.nom} » (${cible.numero}) ?\n\nLe stock (${formaterQte(p.qte)}) s'ajoute à celui de « ${cible.nom} », tout l'historique et les numéros fournisseurs suivent, puis la fiche ${p.numero} est supprimée. C'est irréversible.`) && agir(async () => {
    await envoyer(`/api/inventaire/${p.id}/fusionner`, "POST", { cibleId: cible.id });
    router.push(`/secretaire/inventaire/${cible.id}`);
  });

  return (
    <>
      {doublon && (
        <section className="bon-carte doublon">
          <header className="bon-tete"><i><Icone nom="echange" taille={17} /></i><h2>La même pièce, entrée deux fois ?</h2><button type="button" className="bon-bouton" onClick={() => setDoublon(false)}>Fermer</button></header>
          <p className="rien">Choisis la fiche à garder : le stock et l&apos;historique de celle-ci y seront versés.</p>
          <div className="chercher"><input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom ou numéro de la fiche à garder" aria-label="Fiche à garder" className="champ" autoFocus /></div>
          <ul>{trouvees.map((x) => <li key={x.id}><button type="button" onClick={() => verser(x)} disabled={enCours}><span>{x.nom}<small>{x.numero}{x.actif ? "" : ", désactivée"}</small></span><b>{formaterQte(x.qte)} en stock</b></button></li>)}</ul>
          {q && !trouvees.length && <p className="rien">Aucune autre pièce ne correspond.</p>}
        </section>
      )}
      <div className="compte">
        <p>{p.actif ? "Tu ne la vends plus ? Désactive-la : son historique reste." : "Pièce désactivée : son historique est gardé."}</p>
        {photo && <button type="button" className="bon-bouton" onClick={retirerPhoto} disabled={enCours}><Icone nom="camera" taille={16} />Retirer la photo</button>}
        <button type="button" className="bon-bouton" aria-expanded={doublon} onClick={() => setDoublon((v) => !v)}><Icone nom="echange" taille={16} />Fusionner</button>
        <button type="button" className="bon-bouton" onClick={basculer} disabled={enCours}><Icone nom={p.actif ? "bloque" : "crochet"} taille={16} />{p.actif ? "Désactiver" : "Réactiver"}</button>
        <button type="button" className="bon-bouton danger" onClick={supprimer} disabled={enCours}><Icone nom="poubelle" taille={16} />Supprimer</button>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </div>
    </>
  );
}
