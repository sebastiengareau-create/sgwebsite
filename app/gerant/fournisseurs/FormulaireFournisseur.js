"use client";

// Formulaires d'un fournisseur : « Nouveau fournisseur », et « Corriger » dans
// son aperçu ou « Modifier » sur sa fiche. Mêmes champs.

import { useState } from "react";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { formaterTelephone } from "@/lib/telephone";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../../components/ChampsAdresse";
import ModifierCoordonnees from "../../components/ModifierCoordonnees";
import SelectProvince from "../../components/SelectProvince";
import { TitrePanneau, stylePanneau } from "../../components/StyleSection";

const CHAMPS = ["nom", "telephone", "courriel", "adresse", "ville", "province", "codePostal"];
const vide = { ...Object.fromEntries(CHAMPS.map((c) => [c, ""])), province: PROVINCE_DEFAUT };

function Champs({ valeurs: v, changer }) {
  const champ = (nom) => ({ value: v[nom], onChange: (e) => changer({ [nom]: e.target.value }) });
  const remplir = remplisseurAdresse({
    ville: v.ville, setAdresse: (adresse) => changer({ adresse }), setVille: (ville) => changer({ ville }), setProvince: (province) => changer({ province }), setCodePostal: (codePostal) => changer({ codePostal }),
  });
  return (
    <>
      <label className="etiquette" htmlFor="four-nom">Nom du fournisseur *</label>
      <input id="four-nom" required {...champ("nom")} className="champ" autoComplete="off" />
      <div className="grille-deux" style={{ gap: "0 12px" }}>
        <div>
          <label className="etiquette" htmlFor="four-telephone">Téléphone</label>
          <input id="four-telephone" type="tel" {...champ("telephone")} onBlur={(e) => changer({ telephone: formaterTelephone(e.target.value) })} className="champ" />
        </div>
        <div>
          <label className="etiquette" htmlFor="four-courriel">Courriel</label>
          <input id="four-courriel" type="email" {...champ("courriel")} className="champ" />
        </div>
      </div>
      <label className="etiquette">Adresse</label>
      <ChampAdresse valeur={v.adresse} onChange={(adresse) => changer({ adresse })} onChoisir={remplir.onChoisir} className="champ" />
      <label className="etiquette">Ville</label>
      <ChampVille valeur={v.ville} onChange={(ville) => changer({ ville })} codePostal={v.codePostal} className="champ" />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px", gap: 8, marginBottom: 14 }}>
        <div>
          <label className="etiquette">Province</label>
          <SelectProvince valeur={v.province} onChange={(province) => changer({ province })} className="champ" />
        </div>
        <div>
          <label className="etiquette">Code postal</label>
          <ChampCodePostal valeur={v.codePostal} onChange={(codePostal) => changer({ codePostal })} onSecteur={remplir.onSecteur} className="champ" />
        </div>
      </div>
    </>
  );
}

// Envoie les valeurs ; la réponse va à onFait
function useEnvoi(adresse, methode, initiales, onFait) {
  const [valeurs, setValeurs] = useState(initiales);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  async function envoyer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch(adresse, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(valeurs) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setEnCours(false);
    if (res?.ok) onFait(data);
    else setErreur(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  }
  return { valeurs, changer: (v) => setValeurs((avant) => ({ ...avant, ...v })), envoyer, erreur, enCours };
}

// onCree(fournisseur)
export function FormulaireCreation({ onCree, onAnnuler }) {
  const f = useEnvoi("/api/fournisseurs", "POST", vide, onCree);
  return (
    <form onSubmit={f.envoyer} style={{ ...stylePanneau, border: "1.5px solid var(--marque)", marginBottom: 0 }}>
      <TitrePanneau icone="immeuble" titre="Nouveau fournisseur" />
      <Champs {...f} />
      {f.erreur && <p style={{ color: "var(--danger)", fontSize: 12.5, margin: "0 0 10px" }} role="alert">{f.erreur}</p>}
      <div className="valider-depense">
        <button type="submit" disabled={f.enCours}>{f.enCours ? "Un instant…" : "Ajouter le fournisseur"}</button>
        <button type="button" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}

// onCorrige(fournisseur) : après l'enregistrement
const useCorrection = (fournisseur, onCorrige) => useEnvoi(`/api/fournisseurs/${fournisseur.id}`, "PATCH", Object.fromEntries(CHAMPS.map((c) => [c, fournisseur[c] || ""])), onCorrige);

export function FormulaireCorrection({ fournisseur, onCorrige, onAnnuler, children }) {
  const f = useCorrection(fournisseur, onCorrige);
  return (
    <form onSubmit={f.envoyer} style={{ paddingTop: 14 }}>
      <Champs {...f} />
      {children}
      {f.erreur && <p style={{ color: "var(--danger)", fontSize: 12.5, margin: "0 0 10px" }} role="alert">{f.erreur}</p>}
      <div className="valider-depense">
        <button type="submit" disabled={f.enCours}>{f.enCours ? "Un instant…" : "Enregistrer"}</button>
        <button type="button" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}

// Sur sa fiche complète
export function ModifierFournisseur({ fournisseur, onCorrige, ...reste }) {
  return <ModifierCoordonnees titre="Modifier le fournisseur" f={useCorrection(fournisseur, onCorrige)} {...reste} />;
}
