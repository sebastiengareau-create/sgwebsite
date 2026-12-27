"use client";

// Modifier la fiche d'un employé : un seul panneau, comme pour un nouvel
// employé (.emp-nouveau, globals.css), avec en plus ses feuillets, ses impôts
// et son affichage. Fermé sans enregistrer, rien ne reste.

import { useEffect, useRef, useState } from "react";
import { formaterNas } from "@/lib/nas";
import { CODES_DENTAIRES, nomFamilleDe, prenomDe } from "@/lib/nomsFeuillets";
import { formaterTelephone } from "@/lib/telephone";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../../../components/ChampsAdresse";
import SelectProvince from "../../../components/SelectProvince";
import { Icone } from "../../../components/StyleSection";
import { Champ, Colonne, FREQUENCES } from "../FormulaireEmploye";
import { envoyer } from "../SortieOubliee";

const jour = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const EXEMPTIONS = [
  ["exemptionRRQ", "A choisi de cesser de cotiser au RRQ", "65 ans ou plus avec une rente de retraite : il t'a remis le formulaire RR-50."],
  ["exemptionAE", "Emploi non assurable à l'assurance-emploi", "Contrôle plus de 40 % des actions votantes, ou lien de dépendance avec l'employeur. Le RQAP continue de s'appliquer."],
  ["exemptionCNESST", "Dirigeant non couvert par la CNESST", "Sans protection personnelle : aucune prime sur son salaire."],
];

function Bascule({ nom, choix, valeur, onChange }) {
  return (
    <div className="large">
      <span className="etiquette">{nom}</span>
      <div className="bascule" role="group" aria-label={nom}>{choix.map(([code, libelle]) => <button key={code} type="button" aria-pressed={valeur === code} onClick={() => onChange(code)}>{libelle}</button>)}</div>
    </div>
  );
}

// partie : la colonne à montrer d'abord ; enCours, setEnCours : le bouton du
// bandeau enregistre aussi
export default function ModifierFiche({ id, employe: e, partie, estMoi, nomsRoles, rolesAssignables, peutModifierTheme, peutVoirNas, enCours, setEnCours, onAnnuler, onEnregistre }) {
  const [f, setF] = useState(() => ({
    nom: e.nom, courriel: e.courriel || "", role: e.role, telephone: e.telephone || "", adresse: e.adresse || "", ville: e.ville || "", province: e.province || "", codePostal: e.codePostal || "", assignation: e.assignation || "", dateEmbauche: jour(e.dateEmbauche),
    prenom: e.prenom || "", nomFamille: e.nomFamille || "", codeDentaireT4: e.codeDentaireT4 ?? "", typeRemuneration: e.typeRemuneration || "HORAIRE", tauxHoraireEmploye: e.tauxHoraireEmploye ?? "", salaireAnnuel: e.salaireAnnuel ?? "",
    frequencePaie: e.frequencePaie || "BIHEBDOMADAIRE", tauxVacances: e.tauxVacances ?? 4, montantTd1: e.montantTd1 ?? "", montantTp10153: e.montantTp10153 ?? "", dateNaissance: jour(e.dateNaissance),
    exemptionAE: !!e.exemptionAE, exemptionRRQ: !!e.exemptionRRQ, exemptionCNESST: !!e.exemptionCNESST,
  }));
  const [affichage, setAffichage] = useState({ theme: e.theme || "clair", tailleTexte: e.tailleTexte || "normal" });
  const [nas, setNas] = useState(formaterNas(e.nas || ""));
  const [motDePasse, setMotDePasse] = useState("");
  const [pin, setPin] = useState("");
  const [retirerPin, setRetirerPin] = useState(false);
  const [erreur, setErreur] = useState("");
  const cadre = useRef(null);
  const mettre = (cle) => (valeur) => setF((x) => ({ ...x, [cle]: valeur }));
  const champ = (cle, changer = mettre(cle), valeur = f[cle]) => ({ id: `emp-${cle}`, className: "champ", value: valeur, onChange: (ev) => changer(ev.target.value) });
  const remplir = remplisseurAdresse({ ville: f.ville, setAdresse: mettre("adresse"), setVille: mettre("ville"), setProvince: mettre("province"), setCodePostal: mettre("codePostal") });
  useEffect(() => { cadre.current.querySelector(`[data-partie="${partie}"] .champ`)?.focus({ preventScroll: window.innerWidth >= 1100 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function enregistrer(ev) {
    ev.preventDefault();
    setErreur("");
    setEnCours(true);
    try {
      await envoyer(`/api/utilisateurs/${e.id}`, "PATCH", { ...f, ...(peutModifierTheme && affichage), ...(peutVoirNas && { nas }), ...(motDePasse && { motDePasse }), ...(retirerPin ? { pin: "" } : pin && { pin }) });
      onEnregistre();
    } catch (err) {
      setErreur(err.message);
    }
    setEnCours(false);
  }
  const horaire = f.typeRemuneration === "HORAIRE";
  return (
    <form id={id} ref={cadre} onSubmit={enregistrer} className="bon-carte emp-nouveau">
      <header className="bon-tete"><i><Icone nom="crayon" taille={17} /></i><h2>Modifier sa fiche</h2><span>* obligatoire</span></header>
      <div className="colonnes trois">
        <Colonne icone="cadenas" titre="Emploi et accès" cle="connexion">
          <Champ id="nom" nom="Nom complet *" large><input required {...champ("nom")} /></Champ>
          <Champ id="courriel" nom="Courriel *" large><input required type="email" autoComplete="off" {...champ("courriel")} /></Champ>
          <Champ id="role" nom="Rôle"><select {...champ("role")}>{rolesAssignables.map((r) => <option key={r} value={r}>{nomsRoles[r]}</option>)}</select></Champ>
          <Champ id="assignation" nom="Assignation"><input {...champ("assignation")} placeholder="Poste, spécialité" /></Champ>
          <Champ id="mdp" nom="Nouveau mot de passe"><input type="password" autoComplete="new-password" minLength={4} maxLength={12} {...champ("mdp", setMotDePasse, motDePasse)} placeholder="Vide : inchangé" /></Champ>
          <Champ id="pin" nom={e.pin ? "Nouveau NIP" : "NIP"}><input inputMode="numeric" maxLength={4} disabled={retirerPin} {...champ("pin", (v) => setPin(v.replace(/\D/g, "")), pin)} placeholder={e.pin ? "Vide : inchangé" : "4 chiffres"} /></Champ>
          {e.pin && <label className="large case"><input type="checkbox" checked={retirerPin} onChange={(ev) => setRetirerPin(ev.target.checked)} /><span>Retirer son NIP</span></label>}
        </Colonne>
        <Colonne icone="personne" titre="Coordonnées" cle="coordonnees">
          <Champ id="telephone" nom="Téléphone"><input type="tel" {...champ("telephone")} onBlur={(ev) => mettre("telephone")(formaterTelephone(ev.target.value))} /></Champ>
          <Champ id="dateEmbauche" nom="Date d'embauche"><input type="date" max="9999-12-31" {...champ("dateEmbauche")} /></Champ>
          <Champ id="adresse" nom="Adresse" large><ChampAdresse id="emp-adresse" className="champ" valeur={f.adresse} onChange={mettre("adresse")} onChoisir={remplir.onChoisir} /></Champ>
          <Champ id="ville" nom="Ville" large><ChampVille id="emp-ville" className="champ" valeur={f.ville} onChange={mettre("ville")} codePostal={f.codePostal} /></Champ>
          <Champ id="province" nom="Province"><SelectProvince id="emp-province" className="champ" valeur={f.province} onChange={mettre("province")} /></Champ>
          <Champ id="cp" nom="Code postal"><ChampCodePostal id="emp-cp" className="champ" valeur={f.codePostal} onChange={mettre("codePostal")} onSecteur={remplir.onSecteur} /></Champ>
        </Colonne>
        <Colonne icone="banque" titre="Rémunération" cle="paie">
          <Bascule nom="Rémunération" choix={[["HORAIRE", "À l'heure"], ["SALAIRE", "Salarié"]]} valeur={f.typeRemuneration} onChange={mettre("typeRemuneration")} />
          {horaire
            ? <Champ id="tauxHoraireEmploye" nom="Taux horaire"><input type="number" min={0} step="0.01" {...champ("tauxHoraireEmploye")} placeholder="Vide : taux global" /></Champ>
            : <Champ id="salaireAnnuel" nom="Salaire annuel"><input type="number" min={0} step="0.01" {...champ("salaireAnnuel")} placeholder="$ par année" /></Champ>}
          <Champ id="tauxVacances" nom="Vacances (%)"><input type="number" min={0} step="0.1" {...champ("tauxVacances")} /></Champ>
          <Champ id="frequencePaie" nom="Fréquence de paie" large><select {...champ("frequencePaie")}>{FREQUENCES.map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}</select></Champ>
          <p className="large">Vacances : 4 % au minimum. Le 6 % après 3 ans s&apos;applique tout seul, d&apos;après la date d&apos;embauche.</p>
        </Colonne>
        <Colonne icone="document" titre="Feuillets (T4, RL-1, relevé d'emploi)" cle="feuillets">
          {peutVoirNas && <Champ id="nas" nom="NAS"><input inputMode="numeric" autoComplete="off" {...champ("nas", setNas, nas)} onBlur={(ev) => setNas(formaterNas(ev.target.value))} placeholder="123 456 789" /></Champ>}
          <Champ id="dateNaissance" nom="Date de naissance"><input type="date" max="9999-12-31" {...champ("dateNaissance")} /></Champ>
          <Champ id="nomFamille" nom="Nom de famille"><input {...champ("nomFamille")} placeholder={nomFamilleDe(f.nom) || "Nom de famille"} /></Champ>
          <Champ id="prenom" nom="Prénom"><input {...champ("prenom")} placeholder={prenomDe(f.nom) || "Prénom"} /></Champ>
          <Champ id="codeDentaireT4" nom="Assurance dentaire offerte (T4, case 45)" large><select {...champ("codeDentaireT4")}><option value="">Réglage de la paie (par défaut : aucun accès)</option>{Object.entries(CODES_DENTAIRES).map(([code, libelle]) => <option key={code} value={code}>{code}. {libelle}</option>)}</select></Champ>
          <p className="large">Pas de cotisation au RRQ avant la fin du mois de ses 18 ans, ni dès l&apos;année de ses 73 ans. Sans date de naissance, il cotise normalement.</p>
        </Colonne>
        <Colonne icone="calculatrice" titre="Impôts et cotisations" cle="impots">
          <Champ id="montantTd1" nom="TD1 fédéral"><input type="number" min={0} step="1" {...champ("montantTd1")} placeholder="Vide : de base" /></Champ>
          <Champ id="montantTp10153" nom="TP-1015.3, ligne 10"><input type="number" min={0} step="1" {...champ("montantTp10153")} placeholder="Vide : de base" /></Champ>
          <p className="large">Un montant inscrit ne s&apos;indexe pas tout seul : à revoir chaque année.</p>
          {EXEMPTIONS.map(([cle, titre, aide]) => <label key={cle} className="large case"><input type="checkbox" checked={f[cle]} onChange={(ev) => mettre(cle)(ev.target.checked)} /><span>{titre}<small>{aide}</small></span></label>)}
        </Colonne>
        {peutModifierTheme && (
          <Colonne icone="reglages" titre="Son affichage" cle="affichage">
            <Bascule nom="Couleurs" choix={[["clair", "Clair"], ["sombre", "Sombre"]]} valeur={affichage.theme} onChange={(theme) => setAffichage((x) => ({ ...x, theme }))} />
            <Bascule nom="Texte" choix={[["normal", "Normal"], ["grand", "Plus gros"]]} valeur={affichage.tailleTexte} onChange={(tailleTexte) => setAffichage((x) => ({ ...x, tailleTexte }))} />
            <p className="large">Réglé par un gérant, appliqué à {estMoi ? "ta" : "sa"} prochaine connexion.</p>
          </Colonne>
        )}
      </div>
      <footer>
        {erreur && <p role="alert"><Icone nom="alerte" taille={16} />{erreur}</p>}
        <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="bon-bouton plein" disabled={enCours}><Icone nom="crochet" taille={17} />{enCours ? "Un instant…" : "Enregistrer"}</button>
      </footer>
    </form>
  );
}
