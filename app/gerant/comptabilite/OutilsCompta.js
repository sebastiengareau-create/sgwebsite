"use client";

// Les commandes de la Comptabilité, au-dessus de la liste : à gauche, ce que
// montre la vue (les comptes de banque, l'année, la fin de mois ou le mois) ; à
// droite, les menus « Ajouter », « Fin de mois » et « Rapports », et l'œil qui
// cache les montants ; au téléphone, le tout derrière « … ». Styles :
// .fdt-periode, .pai, .cpt, globals.css.

import { useState } from "react";
import { decalerCleMois, jourAbrege, MOIS_COURTS, nomMois, titreMois } from "@/lib/comptaVisuel";
import { Icone } from "../../components/StyleSection";
import { Choix, Menu, Points } from "../feuilles-temps/OutilsFeuilles";
import { AMBRE, BLEU, GRIS, MAUVE, ORANGE, ROUGE, VERT } from "../paie/MorceauxPaie";
import { Montant } from "./MorceauxCompta";

const C = "/gerant/comptabilite";
const ICONES_BANQUE = { CAISSE: "monnaie", CARTE_CREDIT: "carte" };

// gauche : { genre: "banques" | "annee" | "mois", texte, icone, valeur, avant,
// apres (des fonctions, ou null), min, max } ; etat : { libelle, couleur } ;
// banques, soldes : les comptes de banque et leur solde ; aFermer : le mois à
// fermer (sa clé) et ses étapes qui restent
export default function OutilsCompta({ gauche, etat, banques, soldes, annees, remises, aFermer, resteEtapes, cache, onCache, onAnnee, onMois, onFermeture, onRemises, onCompte }) {
  const [menu, setMenu] = useState(""), fermer = () => setMenu(""), puis = (geste) => () => { fermer(); geste(); }, page = (chemin) => ({ page: `${C}/${chemin}`, onClick: fermer });
  const ajouter = (
    <>
      <Choix icone="crayon" titre="Écriture" sous="Une correction, un achat payé de ta poche…" couleur={ORANGE} {...page("ecriture-manuelle")} />
      <Choix icone="echange" titre="Relevé de banque" sous="Importer le fichier de ta banque" couleur={BLEU} {...page("transactions-bancaires")} />
      <Choix icone="livre" titre="Compte" sous="Au plan comptable, le numéro est proposé" couleur={MAUVE} onClick={puis(onCompte)} />
      <Choix icone="boite" titre="Équipement" sous="Immobilisation et amortissement" couleur={VERT} {...page("immobilisations")} />
      <Choix icone="drapeau" titre="Soldes d'ouverture" sous="Les montants au début de l'exercice" couleur={GRIS} {...page("ouverture")} />
    </>
  );
  const fin = (
    <>
      <Choix icone="liste" titre="Conciliation bancaire" sous="Comparer le relevé et tes livres" couleur={BLEU} {...page("rapprochement")} />
      <Choix icone="banque" titre="Remises à payer" sous={remises ? "Retenues, TPS et TVQ, REER" : "Rien à remettre pour l'instant"} couleur={ORANGE} {...(onRemises ? { onClick: puis(onRemises) } : page("remise-gouvernementale"))} />
      <Choix icone="cadenas" titre="Fermer un mois" sous={aFermer ? `${nomMois(aFermer)[0].toUpperCase()}${nomMois(aFermer).slice(1)} : ${resteEtapes === null ? "à vérifier" : resteEtapes ? `reste ${resteEtapes} étape${resteEtapes > 1 ? "s" : ""}` : "c'est prêt"}` : "Tous les mois, ouverts et fermés"} couleur={ROUGE} {...(onFermeture ? { onClick: puis(onFermeture) } : page("fermeture"))} />
      <Choix icone="presse" titre="Marche à suivre" sous="Les étapes de la fin de mois" couleur={GRIS} {...page("procedure")} />
    </>
  );
  const rapports = (
    <>
      <Choix icone="graphique" titre="État des résultats" sous="Revenus, dépenses et bénéfice" couleur={VERT} {...page("etat-resultats")} />
      <Choix icone="balance" titre="Bilan" sous="Ce que tu as, ce que tu dois" couleur={BLEU} {...page("bilan")} />
      <Choix icone="tendance" titre="Budget et réel" sous="Les écarts et la projection" couleur={MAUVE} {...page("budget")} />
      <Choix icone="horloge" titre="Prévisions de trésorerie" sous="Ce qui entre et ce qui sort" couleur={ORANGE} {...page("previsions")} />
      <Choix icone="livre" titre="Journal" sous="Toutes les écritures, de la plus récente" couleur={AMBRE} {...page("journal")} />
      <Choix icone="imprimante" titre="Tous les rapports" sous="Balance, taxes, retenues, export du comptable" couleur={GRIS} {...page("rapports")} />
    </>
  );
  const nom = { banques: "Tes comptes de banque", annee: "Choisir une année", mois: "Choisir un mois" }[gauche.genre];
  const fleche = (sens, geste) => <button type="button" className={`fdt-outil fleche${sens === "avant" ? " avant" : ""}`} aria-label={`${gauche.genre === "annee" ? "Année" : "Mois"} ${sens === "avant" ? `précédent${gauche.genre === "annee" ? "e" : ""}` : `suivant${gauche.genre === "annee" ? "e" : ""}`}`} disabled={!geste} onClick={geste || undefined}><Icone nom="chevron" taille={16} /></button>;
  return (
    <div className="fdt-periode">
      {gauche.genre !== "banques" && fleche("avant", gauche.avant)}
      <Menu nom={nom} classe="dates" ouvert={menu === nom} onOuvrir={setMenu} bouton={<><Icone nom={gauche.icone} taille={16} /><span>{gauche.texte}</span></>}>
        {gauche.genre === "annee" && <div className="fdt-menu pai-annees">{annees.map((a) => <button key={a} type="button" aria-pressed={a === gauche.valeur} onClick={puis(() => onAnnee(a))}>{a}</button>)}</div>}
        {gauche.genre === "mois" && <ChoixMois {...gauche} onMois={(cle) => { fermer(); onMois(cle); }} />}
        {gauche.genre === "banques" && (
          <div className="fdt-menu cpt-banques">
            {banques.map((b) => <Choix key={b.id} icone={ICONES_BANQUE[b.categorie] || "banque"} titre={<span className="deux"><span>{b.nom}</span><Montant v={soldes[b.numero] || 0} arrondi /></span>} sous={b.aClasser ? `${b.aClasser} à classer` : b.derniere ? `Concilié au ${jourAbrege(b.derniere)}` : "Jamais concilié"} couleur={b.aClasser ? AMBRE : BLEU} {...page(`transactions-bancaires?compte=${b.id}`)} />)}
            <Choix icone="plus" titre="Importer un relevé" sous="Le fichier de ta banque (OFX, CSV…)" couleur={VERT} {...page("transactions-bancaires")} />
          </div>
        )}
      </Menu>
      {gauche.genre !== "banques" && fleche("apres", gauche.apres)}
      <span className="etat" style={{ "--c": etat.couleur }}><i /><span>{etat.libelle}</span></span>
      <span className="fin">
        <Menu nom="Ajouter" classe="bureau" ouvert={menu === "Ajouter"} onOuvrir={setMenu} bouton={<><Icone nom="plus" taille={16} /><span className="mot">Ajouter</span></>}><div className="fdt-menu">{ajouter}</div></Menu>
        <Menu nom="Fin de mois" classe="bureau" ouvert={menu === "Fin de mois"} onOuvrir={setMenu} bouton={<><Icone nom="cadenas" taille={16} /><span className="mot">Fin de mois</span></>}><div className="fdt-menu">{fin}</div></Menu>
        <Menu nom="Rapports" classe="bureau" ouvert={menu === "Rapports"} onOuvrir={setMenu} bouton={<><Icone nom="graphique" taille={16} /><span className="mot">Rapports</span></>}><div className="fdt-menu">{rapports}</div></Menu>
        <button type="button" className="fdt-outil i-cache" title={cache ? "Montrer les montants" : "Cacher les montants"} aria-label="Cacher les montants" aria-pressed={cache} onClick={onCache}><Icone nom={cache ? "oeilBarre" : "oeil"} taille={17} /></button>
        <Menu nom="Autres commandes" classe="tout" ouvert={menu === "Autres commandes"} onOuvrir={setMenu} bouton={<Points />}><div className="fdt-menu long">{ajouter}{fin}{rapports}</div></Menu>
      </span>
    </div>
  );
}

// Les douze mois d'une année. valeur : le mois choisi ; min, max : le premier et
// le dernier offerts
function ChoixMois({ valeur, min, max, onMois }) {
  const [annee, setAnnee] = useState(Number(valeur.slice(0, 4)));
  return (
    <div className="fdt-menu pai-calendrier cpt-mois-menu">
      <div className="tete"><button type="button" aria-label="Année précédente" disabled={annee <= Number(min.slice(0, 4))} onClick={() => setAnnee(annee - 1)}><Icone nom="chevronGauche" taille={16} /></button><b>{annee}</b><button type="button" aria-label="Année suivante" disabled={annee >= Number(max.slice(0, 4))} onClick={() => setAnnee(annee + 1)}><Icone nom="chevron" taille={16} /></button></div>
      <div className="douze">{MOIS_COURTS.map((m, i) => { const cle = decalerCleMois(`${annee}-01`, i); return <button key={cle} type="button" aria-label={titreMois(cle)} aria-pressed={cle === valeur} disabled={cle < min || cle > max} onClick={() => onMois(cle)}>{m}</button>; })}</div>
    </div>
  );
}
