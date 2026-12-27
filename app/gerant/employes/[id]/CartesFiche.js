"use client";

// Son dossier, en quatre cartes : coordonnées, rémunération, emploi et accès,
// impôts et feuillets. Ce qui manque s'ajoute d'un clic, à la bonne place du
// formulaire. onModifier(partie) : null sans le niveau requis.

import { ligneVille } from "@/lib/adresse";
import { anciennete } from "@/lib/employesVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { masquerNas } from "@/lib/nas";
import { CODES_DENTAIRES } from "@/lib/nomsFeuillets";
import { TAUX_LEGAL_ANCIENNETE, debutTauxAnciennete, tauxVacancesApplique } from "@/lib/vacances";
import { Icone } from "../../../components/StyleSection";
import { FREQUENCES } from "../FormulaireEmploye";

const pct = (n) => `${String(n).replace(".", ",")} %`;
const jourDe = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

// lignes : [nom, valeur, manque (offre de l'ajouter)]
function Carte({ icone, titre, partie, lignes, onModifier, children }) {
  return (
    <section className="bon-carte">
      <header className="bon-tete"><i><Icone nom={icone} taille={17} /></i><h2>{titre}</h2>{onModifier && <button type="button" className="bon-bouton" onClick={() => onModifier(partie)} aria-label={`Modifier : ${titre.toLowerCase()}`} title="Modifier"><Icone nom="crayon" taille={15} /></button>}</header>
      {children}
      <dl>
        {lignes.filter(Boolean).map(([nom, valeur, manque]) => (
          <div key={nom}><dt>{nom}</dt><dd>{valeur || (manque && onModifier ? <button type="button" onClick={() => onModifier(partie)}>Ajouter</button> : <span>Non inscrit</span>)}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export default function CartesFiche({ employe: e, aujourdhui, maintenant, nomsRoles, peutVoirNas, activite, onModifier }) {
  const embauche = jourDe(e.dateEmbauche), date = (cle) => dateFacture(`${cle}T12:00:00Z`, maintenant).replace(/^1 /, "1er "), tel = e.telephone?.replace(/[^\d+]/g, "");
  // Taux de vacances appliqué aujourd'hui : celui de la fiche, ou 6 % selon
  // l'ancienneté s'il est plus élevé (lib/vacances.js)
  const v = tauxVacancesApplique(e, aujourdhui), six = debutTauxAnciennete(e.dateEmbauche);
  const suiteVacances = v.selonAnciennete ? `selon l'ancienneté (fiche : ${pct(v.tauxFiche)})` : v.taux >= TAUX_LEGAL_ANCIENNETE ? "" : !embauche ? "inscris sa date d'embauche pour le 6 % après 3 ans" : six ? `${TAUX_LEGAL_ANCIENNETE} % à partir du ${date(six)}` : "";
  const salarie = e.typeRemuneration === "SALAIRE";
  const [montant, unite] = salarie ? [e.salaireAnnuel ? argent(e.salaireAnnuel) : "À inscrire", "par année"] : e.tauxHoraireEmploye ? [argent(e.tauxHoraireEmploye), "l'heure"] : ["Taux global", "celui des Paramètres"];
  const exemptions = [e.exemptionRRQ && "RRQ", e.exemptionAE && "assurance-emploi", e.exemptionCNESST && "CNESST"].filter(Boolean).join(", ");
  const commun = { onModifier };
  return (
    <div className="paires">
      <Carte {...commun} icone="personne" titre="Coordonnées" partie="coordonnees" lignes={[
        ["Téléphone", tel && <a href={`tel:${tel}`}>{e.telephone}</a>, true],
        ["Courriel", e.courriel && <a href={`mailto:${e.courriel}`}>{e.courriel}</a>, true],
        ["Adresse", (e.adresse || e.ville) && <>{e.adresse}{e.adresse && <br />}{ligneVille(e)}</>, true],
        activite && ["Dernière activité", activite],
      ]} />
      <Carte {...commun} icone="banque" titre="Rémunération" partie="paie" lignes={[
        ["Fréquence", (FREQUENCES.find(([code]) => code === e.frequencePaie) || [])[1]],
        ["Vacances", <>{pct(v.taux)}{suiteVacances && <small>{suiteVacances}</small>}</>],
      ]}><p className="gros"><b>{montant}</b>{unite}</p></Carte>
      <Carte {...commun} icone="cadenas" titre="Emploi et accès" partie="connexion" lignes={[
        ["Rôle", nomsRoles[e.role] || e.role],
        ["Assignation", e.assignation, true],
        ["Numéro", e.numeroEmploye],
        ["Embauche", embauche && <>{date(embauche)}{anciennete(embauche, aujourdhui) && <small>{anciennete(embauche, aujourdhui)}</small>}</>, true],
        ["NIP", e.pin && "Défini", true],
        ["Affichage", `${e.theme === "sombre" ? "Sombre" : "Clair"}, ${e.tailleTexte === "grand" ? "texte plus gros" : "texte normal"}`],
      ]} />
      <Carte {...commun} icone="calculatrice" titre="Impôts et feuillets" partie="feuillets" lignes={[
        peutVoirNas && ["NAS", masquerNas(e.nas), true],
        ["Naissance", e.dateNaissance && date(jourDe(e.dateNaissance)), true],
        ["TD1 fédéral", e.montantTd1 != null ? argent(e.montantTd1) : "Montant de base"],
        ["TP-1015.3 Québec", e.montantTp10153 != null ? argent(e.montantTp10153) : "Montant de base"],
        ["Exemptions", exemptions || "Aucune"],
        (e.nomFamille || e.prenom) && ["Nom sur les feuillets", [e.nomFamille, e.prenom].filter(Boolean).join(", ")],
        e.codeDentaireT4 && ["Assurance dentaire", CODES_DENTAIRES[e.codeDentaireT4]],
      ]} />
    </div>
  );
}
