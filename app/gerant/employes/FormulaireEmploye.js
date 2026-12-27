"use client";

// Nouveau compte d'employé : sa connexion, ses coordonnées et sa paie, côte à
// côte pour tout voir sans défiler. Styles : .emp-nouveau, globals.css

import { useState } from "react";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { formaterTelephone } from "@/lib/telephone";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../../components/ChampsAdresse";
import SelectProvince from "../../components/SelectProvince";
import { Icone } from "../../components/StyleSection";

export const FREQUENCES = [["HEBDOMADAIRE", "Chaque semaine"], ["BIHEBDOMADAIRE", "Aux 2 semaines"], ["BIMENSUEL", "2 fois par mois"], ["MENSUEL", "Chaque mois"]];
export const Champ = ({ id, nom, large, children }) => <div className={large ? "large" : undefined}><label className="etiquette" htmlFor={`emp-${id}`}>{nom}</label>{children}</div>;
// cle : pour y arriver tout droit (ModifierFiche.js)
export const Colonne = ({ icone, titre, cle, children }) => <fieldset data-partie={cle}><legend><Icone nom={icone} taille={16} />{titre}</legend><div>{children}</div></fieldset>;

export function FormulaireCreation({ onCree, onAnnuler, nomsRoles, rolesAssignables }) {
  const [nom, setNom] = useState("");
  const [courriel, setCourriel] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [role, setRole] = useState("MECANICIEN");
  const [pin, setPin] = useState("");
  const [telephone, setTelephone] = useState("");
  const [adresse, setAdresse] = useState("");
  const [ville, setVille] = useState("");
  const [province, setProvince] = useState(PROVINCE_DEFAUT);
  const [codePostal, setCodePostal] = useState("");
  const remplir = remplisseurAdresse({ ville, setAdresse, setVille, setProvince, setCodePostal });
  const [assignation, setAssignation] = useState("");
  const [dateEmbauche, setDateEmbauche] = useState("");
  const [typeRemuneration, setTypeRemuneration] = useState("HORAIRE");
  const [tauxHoraireEmploye, setTauxHoraireEmploye] = useState("");
  const [salaireAnnuel, setSalaireAnnuel] = useState("");
  const [frequencePaie, setFrequencePaie] = useState("BIHEBDOMADAIRE");
  const [tauxVacances, setTauxVacances] = useState(4);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/utilisateurs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom, courriel, motDePasse, role, pin: pin || undefined,
        telephone, adresse, ville, province, codePostal, assignation, dateEmbauche,
        typeRemuneration, tauxHoraireEmploye, salaireAnnuel, frequencePaie, tauxVacances,
      }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de la création.");
      return;
    }
    onCree({ id: (await res.json()).id, nom });
  }

  const champ = (id, valeur, changer) => ({ id: `emp-${id}`, className: "champ", value: valeur, onChange: (e) => changer(e.target.value) });
  const horaire = typeRemuneration === "HORAIRE";
  return (
    <form onSubmit={creer} className="bon-carte emp-nouveau">
      <header className="bon-tete"><i><Icone nom="utilisateurPlus" taille={18} /></i><h2>Nouvel employé</h2><span>* obligatoire, le reste peut attendre</span></header>
      <div className="colonnes">
        <Colonne icone="cadenas" titre="Connexion">
          <Champ id="nom" nom="Nom complet *" large><input required autoFocus {...champ("nom", nom, setNom)} placeholder="Ex. : Marc Lévesque" /></Champ>
          <Champ id="courriel" nom="Courriel *" large><input required type="email" autoComplete="off" {...champ("courriel", courriel, setCourriel)} /></Champ>
          <Champ id="mdp" nom="Mot de passe *"><input required type="password" autoComplete="new-password" minLength={4} maxLength={12} {...champ("mdp", motDePasse, setMotDePasse)} placeholder="4 à 12 caractères" /></Champ>
          <Champ id="pin" nom="NIP"><input inputMode="numeric" maxLength={4} {...champ("pin", pin, (v) => setPin(v.replace(/\D/g, "")))} placeholder="4 chiffres" /></Champ>
          <Champ id="role" nom="Rôle"><select {...champ("role", role, setRole)}>{rolesAssignables.map((r) => <option key={r} value={r}>{nomsRoles[r]}</option>)}</select></Champ>
          <Champ id="assignation" nom="Assignation"><input {...champ("assignation", assignation, setAssignation)} placeholder="Poste, spécialité" /></Champ>
        </Colonne>
        <Colonne icone="personne" titre="Coordonnées">
          <Champ id="tel" nom="Téléphone"><input type="tel" {...champ("tel", telephone, setTelephone)} onBlur={(e) => setTelephone(formaterTelephone(e.target.value))} /></Champ>
          <Champ id="embauche" nom="Date d'embauche"><input type="date" max="9999-12-31" {...champ("embauche", dateEmbauche, setDateEmbauche)} /></Champ>
          <Champ id="adresse" nom="Adresse" large><ChampAdresse id="emp-adresse" className="champ" valeur={adresse} onChange={setAdresse} onChoisir={remplir.onChoisir} /></Champ>
          <Champ id="ville" nom="Ville" large><ChampVille id="emp-ville" className="champ" valeur={ville} onChange={setVille} codePostal={codePostal} /></Champ>
          <Champ id="province" nom="Province"><SelectProvince id="emp-province" className="champ" valeur={province} onChange={setProvince} /></Champ>
          <Champ id="cp" nom="Code postal"><ChampCodePostal id="emp-cp" className="champ" valeur={codePostal} onChange={setCodePostal} onSecteur={remplir.onSecteur} /></Champ>
        </Colonne>
        <Colonne icone="banque" titre="Paie">
          <div className="large">
            <span className="etiquette">Rémunération</span>
            <div className="bascule" role="group" aria-label="Rémunération">
              {[["HORAIRE", "À l'heure"], ["SALAIRE", "Salarié"]].map(([code, libelle]) => <button key={code} type="button" aria-pressed={typeRemuneration === code} onClick={() => setTypeRemuneration(code)}>{libelle}</button>)}
            </div>
          </div>
          {horaire
            ? <Champ id="taux" nom="Taux horaire"><input type="number" min={0} step="0.01" {...champ("taux", tauxHoraireEmploye, setTauxHoraireEmploye)} placeholder="Vide : taux global" /></Champ>
            : <Champ id="salaire" nom="Salaire annuel"><input type="number" min={0} step="0.01" {...champ("salaire", salaireAnnuel, setSalaireAnnuel)} placeholder="$ par année" /></Champ>}
          <Champ id="vacances" nom="Vacances (%)"><input type="number" min={0} step="0.1" {...champ("vacances", tauxVacances, setTauxVacances)} /></Champ>
          <Champ id="frequence" nom="Fréquence de paie" large><select {...champ("frequence", frequencePaie, setFrequencePaie)}>{FREQUENCES.map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}</select></Champ>
          <p className="large">Vacances, minimum au Québec : 4 %, ou 6 % après 3 ans. Tout se modifie ensuite dans sa fiche.</p>
        </Colonne>
      </div>
      <footer>
        {erreur && <p role="alert"><Icone nom="alerte" taille={16} />{erreur}</p>}
        {onAnnuler && <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>}
        <button type="submit" className="bon-bouton plein" disabled={enCours}><Icone nom="crochet" taille={17} />{enCours ? "Création…" : "Créer le compte"}</button>
      </footer>
    </form>
  );
}
