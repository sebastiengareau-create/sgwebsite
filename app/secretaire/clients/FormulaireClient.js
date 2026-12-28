"use client";

// Formulaires d'un client : « Nouveau client » (avec son véhicule, facultatif),
// « Corriger » dans son aperçu et « Modifier » sur sa fiche. Mêmes champs. Un homonyme ou le même
// téléphone : on demande avant de continuer.

import { useState } from "react";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { formaterTelephone } from "@/lib/telephone";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../../components/ChampsAdresse";
import ChampsVehicule, { VEHICULE_VIDE } from "../../components/ChampsVehicule";
import ModifierCoordonnees from "../../components/ModifierCoordonnees";
import SelectProvince from "../../components/SelectProvince";
import { TEINTES, TitrePanneau, stylePanneau } from "../../components/StyleSection";

const CHAMPS = ["nom", "telephone", "courriel", "adresse", "ville", "province", "codePostal", "garantieProlongee"];
const vide = { ...Object.fromEntries(CHAMPS.map((c) => [c, ""])), province: PROVINCE_DEFAUT };

function Champs({ valeurs: v, changer }) {
  const champ = (nom) => ({ id: `cli-${nom}`, value: v[nom], onChange: (e) => changer({ [nom]: e.target.value }), className: "champ" });
  const remplir = remplisseurAdresse({
    ville: v.ville, setAdresse: (adresse) => changer({ adresse }), setVille: (ville) => changer({ ville }), setProvince: (province) => changer({ province }), setCodePostal: (codePostal) => changer({ codePostal }),
  });
  return (
    <>
      <label className="etiquette" htmlFor="cli-nom">Nom complet *</label>
      <input required {...champ("nom")} placeholder="Ex. : Jean Tremblay" autoComplete="off" />
      <div className="grille-deux" style={{ gap: "0 12px" }}>
        <div>
          <label className="etiquette" htmlFor="cli-telephone">Téléphone</label>
          <input type="tel" {...champ("telephone")} onBlur={(e) => changer({ telephone: formaterTelephone(e.target.value) })} />
        </div>
        <div>
          <label className="etiquette" htmlFor="cli-courriel">Courriel</label>
          <input type="email" {...champ("courriel")} />
        </div>
      </div>
      <label className="etiquette">Adresse</label>
      <ChampAdresse valeur={v.adresse} onChange={(adresse) => changer({ adresse })} onChoisir={remplir.onChoisir} className="champ" />
      <label className="etiquette">Ville</label>
      <ChampVille valeur={v.ville} onChange={(ville) => changer({ ville })} codePostal={v.codePostal} className="champ" />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px", gap: 8 }}>
        <div>
          <label className="etiquette">Province</label>
          <SelectProvince valeur={v.province} onChange={(province) => changer({ province })} className="champ" />
        </div>
        <div>
          <label className="etiquette">Code postal</label>
          <ChampCodePostal valeur={v.codePostal} onChange={(codePostal) => changer({ codePostal })} onSecteur={remplir.onSecteur} className="champ" />
        </div>
      </div>
      <label className="etiquette" htmlFor="cli-garantieProlongee">Garantie prolongée : numéro de contrat</label>
      <input {...champ("garantieProlongee")} placeholder="Facultatif" autoComplete="off" />
    </>
  );
}

// Envoie les valeurs ; la réponse va à onFait. question : quand un client
// semblable existe déjà
function useEnvoi(adresse, methode, initiales, question, onFait) {
  const [valeurs, setValeurs] = useState(initiales);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  async function envoyer(e, confirmerDoublon = false) {
    e?.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch(adresse, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...valeurs, confirmerDoublon }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setEnCours(false);
    if (res?.ok) return onFait(data);
    if (data?.doublonPossible && window.confirm(`${data.erreur}\n\n${question}`)) return envoyer(null, true);
    setErreur(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  }
  return { valeurs, changer: (v) => setValeurs((avant) => ({ ...avant, ...v })), envoyer, erreur, enCours };
}
const Refus = ({ texte }) => (texte ? <p style={{ color: "var(--danger)", fontSize: 12.5, fontWeight: 600, margin: "0 0 10px" }} role="alert">{texte}</p> : null);

// onCree(client)
export function FormulaireCreation({ onCree, onAnnuler }) {
  const f = useEnvoi("/api/clients", "POST", { ...vide, vehicule: VEHICULE_VIDE }, "Créer quand même un nouveau client ?", onCree);
  return (
    <form onSubmit={f.envoyer} style={{ ...stylePanneau, border: "1.5px solid var(--marque)", marginBottom: 0 }}>
      <TitrePanneau icone="utilisateurPlus" titre="Nouveau client" />
      <Champs {...f} />
      <div style={{ margin: "18px 0 14px", paddingTop: 16, borderTop: "1px solid var(--border)" }}>
        <TitrePanneau icone="vehicule" teinte={TEINTES.bleu} titre="Son véhicule" sousTitre="Facultatif : d'autres s'ajoutent à sa fiche" />
        <ChampsVehicule valeur={f.valeurs.vehicule} onChange={(vehicule) => f.changer({ vehicule })} />
      </div>
      <Refus texte={f.erreur} />
      <div className="valider-depense">
        <button type="submit" disabled={f.enCours}>{f.enCours ? "Un instant…" : "Ajouter le client"}</button>
        <button type="button" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}

// client : ses coordonnées au complet ; onCorrige(client) : après l'enregistrement
const useCorrection = (client, onCorrige) => useEnvoi(`/api/clients/${client.id}`, "PATCH", Object.fromEntries(CHAMPS.map((c) => [c, client[c] || ""])), "Enregistrer quand même ?", onCorrige);

export function FormulaireCorrection({ client, onCorrige, onAnnuler }) {
  const f = useCorrection(client, onCorrige);
  return (
    <form onSubmit={f.envoyer} style={{ paddingTop: 14 }}>
      <Champs {...f} />
      <div style={{ height: 14 }} />
      <Refus texte={f.erreur} />
      <div className="valider-depense">
        <button type="submit" disabled={f.enCours}>{f.enCours ? "Un instant…" : "Enregistrer"}</button>
        <button type="button" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}

// Sur sa fiche complète
export function ModifierClient({ client, onCorrige, ...reste }) {
  return <ModifierCoordonnees titre="Modifier le client" garantie f={useCorrection(client, onCorrige)} {...reste} />;
}
