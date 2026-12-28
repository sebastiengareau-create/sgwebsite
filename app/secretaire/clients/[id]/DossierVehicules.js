"use client";

// Les véhicules d'un client : chacun en photo (ou le dessin de son genre), avec
// son bon ouvert ou son rendez-vous ; en ajouter, modifier ou retirer (refusé
// si le véhicule figure sur un bon)

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { ETATS_CLIENT as ETATS, etatTravaux, quandAttendu } from "@/lib/clientsVisuel";
import { identifiantsVehicule, libelleVehicule, valeursFormulaireVehicule } from "@/lib/vehicules";
import { CarteListe } from "../../../components/CarteDossier";
import ChampsVehicule, { VEHICULE_VIDE } from "../../../components/ChampsVehicule";
import { Icone } from "../../../components/StyleSection";
import { ImageVehicule } from "../VisuelClient";

// vehicules : au complet ; situation : le client, tel que chargerClients —
// les photos et les genres, ses bons ouverts et son rendez-vous
export default function DossierVehicules({ clientId, vehicules, situation: c }) {
  const router = useRouter();
  const [edition, setEdition] = useState(null); // null | "nouveau" | id du véhicule
  const [valeur, setValeur] = useState(VEHICULE_VIDE);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  function ouvrir(v) {
    setErreur("");
    setEdition(v ? v.id : "nouveau");
    setValeur(v ? valeursFormulaireVehicule(v) : VEHICULE_VIDE);
  }
  async function envoyer(adresse, options) {
    setErreur("");
    setEnCours(true);
    const res = await fetch(adresse, options).catch(() => null);
    const data = await res?.json().catch(() => null);
    setEnCours(false);
    if (!res?.ok) return setErreur(data?.erreur || "Pas de réponse du serveur. Réessaie.");
    setEdition(null);
    router.refresh();
  }
  function sauvegarder(e) {
    e.preventDefault();
    const nouveau = edition === "nouveau";
    envoyer(nouveau ? `/api/clients/${clientId}/vehicules` : `/api/vehicules/${edition}`, { method: nouveau ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(valeur) });
  }
  const retirer = (v) => window.confirm(`Retirer « ${libelleVehicule(v) || "ce véhicule"} » du dossier ?`) && envoyer(`/api/vehicules/${v.id}`, { method: "DELETE" });

  // Celui dont il est question d'abord
  const rang = (v) => (c.bons?.some((b) => b.vehiculeId === v.id) ? 0 : c.rdv?.vehiculeId === v.id ? 1 : 2);
  const ranges = [...vehicules].sort((a, b) => rang(a) - rang(b));
  const formulaire = (
    <form className="fiche-form" onSubmit={sauvegarder}>
      <b>{edition === "nouveau" ? "Nouveau véhicule" : "Modifier le véhicule"}</b>
      <ChampsVehicule valeur={valeur} onChange={setValeur} />
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="bon-boutons">
        <button type="submit" className="bon-bouton plein" disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer"}</button>
        <button type="button" className="bon-bouton" onClick={() => { setErreur(""); setEdition(null); }}>Annuler</button>
      </div>
    </form>
  );
  return (
    <CarteListe
      id="vehicules" icone="vehicule" titre="Véhicules" lignes={ranges} vide={edition === null && "Aucun véhicule au dossier."}
      action={edition === null && <button type="button" className="bon-bouton" onClick={() => ouvrir(null)}><Icone nom="plus" taille={15} />Ajouter</button>}
      avant={<>{edition === "nouveau" && formulaire}{erreur && edition === null && <p className="erreur" role="alert">{erreur}</p>}</>}
      ligne={(v) => {
        if (edition === v.id) return <li key={v.id}>{formulaire}</li>;
        const bon = c.bons?.find((b) => b.vehiculeId === v.id), attendu = !bon && c.rdv?.vehiculeId === v.id && c.rdv;
        return (
          <li key={v.id} className="veh">
            <i className="im"><ImageVehicule v={c.vehicules?.find((x) => x.id === v.id) || {}} /></i>
            <span>
              {libelleVehicule(v) || "Véhicule sans description"}
              {bon && <Link href={`/bons/${bon.id}`} style={{ "--c": ETATS.CHEZ.couleur }}>Chez nous, {etatTravaux(bon).toLowerCase()}</Link>}
              {attendu && <small className="attendu" style={{ "--c": ETATS.ATTENDU.couleur }}>Attendu {quandAttendu(attendu.date)}</small>}
              <small>{[identifiantsVehicule(v) || "Aucune plaque ni NIV", v._count?.bons > 0 && pluriel(v._count.bons, "bon")].filter(Boolean).join(" · ")}</small>
            </span>
            <div className="bon-boutons">
              <button type="button" className="bon-bouton" onClick={() => ouvrir(v)} disabled={enCours} aria-label={`Modifier ${libelleVehicule(v) || "ce véhicule"}`} title="Modifier"><Icone nom="crayon" taille={15} /></button>
              <button type="button" className="bon-bouton danger" onClick={() => retirer(v)} disabled={enCours} aria-label={`Retirer ${libelleVehicule(v) || "ce véhicule"}`} title="Retirer du dossier"><Icone nom="poubelle" taille={15} /></button>
            </div>
          </li>
        );
      }}
    />
  );
}
