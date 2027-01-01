"use client";

// Le parc des installations : l'appli de chaque client sur les tablettes du
// bandeau, celles à voir d'abord ; les chiffres, la liste et, à côté, l'état
// complet de celle qu'on choisit. Calculs : lib/parcCalculs.js.

import { useRef, useState } from "react";
import { alertesInstallation, etatConnexion, etatSauvegarde, etatVersion, ilYa, niveauInstallation, phraseParc, resumeParc, trierParc } from "@/lib/parcCalculs";
import { C } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import Panneau from "../../components/PanneauApercu";
import { Avatar } from "../../components/StyleSection";
import { ListeAbo, PageAbo, Rang, RienIci, clic } from "../PageAbo";
import { Icone, Link } from "../ui";
import { BoutonVerifier, COULEURS_NIVEAU, COURTS, LignesSante, infosSuivi } from "./composants";

const CLASSES = { danger: "retard", attention: "attente", ok: "payee", info: "attente" };
const aVoir = (i, quand) => ["danger", "attention"].includes(niveauInstallation(i, quand));
const enRetard = (i, quand) => ["EN_RETARD", "DEPLOIEMENT"].includes(etatVersion(i, quand).code);

export default function ParcClient({ installations, maintenant, github }) {
  const quand = new Date(maintenant), grille = useRef(null);
  const [vue, setVue] = useState("tous");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);

  const tous = trierParc(installations, quand), r = resumeParc(installations, quand);
  const VUES = { tous: ["Toutes", tous], voir: ["À voir", tous.filter((i) => aVoir(i, quand))], retard: ["Version en retard", tous.filter((i) => enRetard(i, quand))], jour: ["À jour", tous.filter((i) => etatVersion(i, quand).code === "A_JOUR")] };
  const mots = motsRecherche(recherche), liste = mots.length ? tous.filter((i) => correspondRecherche(mots, i.nom, i.branche, i.sante?.details?.profil, i.adresseRailway)) : VUES[vue][1];
  const affiche = liste.find((i) => i.id === choix) || liste[0];
  const alertes = tous.flatMap((i) => alertesInstallation(i, quand).map((a) => ({ ...a, inst: i }))).sort((a, b) => (a.niveau !== "danger") - (b.niveau !== "danger"));
  const erreurGithub = installations.map((i) => i.sante?.github?.erreur).find((e) => e && /GITHUB_|Dépôt GitHub/.test(e));

  const choisir = (code, defiler) => { setVue(code); setRecherche(""); setChoix(null); setOuvert(false); if (defiler) requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" })); };
  const ouvrir = (id) => { setChoix(id); setOuvert(true); };
  const montrer = (i) => { if (!liste.includes(i)) { setRecherche(""); setVue("tous"); } ouvrir(i.id); };
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const papiers = tous.slice(0, 3).map((i) => {
    const c = etatConnexion(i, quand), v = etatVersion(i, quand), n = niveauInstallation(i, quand);
    return { id: i.id, href: `/abonnements/clients/${i.clientId}`, onClick: clic(() => montrer(i)), genre: "tablette", nom: i.nom, tampon: c.niveau === "ok" && ["danger", "attention"].includes(n) ? "À voir" : COURTS[c.code], detail: v.code === "INCONNUE" ? null : v.code === "DEPLOIEMENT" ? "Déploiement" : v.label.replace("modifications", "modif.").replace("modification ", "modif. "), couleur: COULEURS_NIVEAU[n], texte: `${i.nom} : ${c.label}` };
  });
  const barres = (l) => l.slice(0, 7).map((i) => ({ cle: i.id, total: 1, couleur: COULEURS_NIVEAU[niveauInstallation(i, quand)], titre: i.nom }));
  const ligne = tous.filter((i) => !["HORS_LIGNE", "INCONNU", "A_CONFIGURER"].includes(etatConnexion(i, quand).code));

  return (
    <PageAbo actif="parc"
      bandeau={{ decor: "parc", titre: "Parc des installations", phrase: phraseParc(r).replace(/ · /g, ", "), papiers }}
      boutons={<BoutonVerifier className="bouton-bandeau" taille={17} libelle="Vérifier tout le parc" />}
      cartes={<>
        <CarteBarres icone="globe" teinte={r.horsLigne ? C.ROUGE : C.VERT} titre="En ligne" valeur={`${r.enLigne} / ${r.total}`} note={r.horsLigne ? `${r.horsLigne} hors ligne` : "aucune panne"} actif={vue === "tous"} onClick={() => choisir("tous", true)} barres={barres(ligne)} />
        <CarteBarres icone="alerte" teinte={VUES.voir[1].length ? C.AMBRE : C.GRIS} titre="À voir" valeur={String(VUES.voir[1].length)} note={r.aConfigurer ? `${r.aConfigurer} à configurer` : VUES.voir[1].length ? "demandent une action" : "rien"} actif={vue === "voir"} onClick={() => choisir("voir", true)} barres={barres(VUES.voir[1])} />
        <CarteBarres icone="echange" teinte={r.enRetard ? C.BLEU : C.GRIS} titre="Version en retard" valeur={String(r.enRetard)} note={r.modifications ? `jusqu'à ${pluriel(r.modifications, "modification")}` : `${r.aJour} à jour`} actif={vue === "retard"} onClick={() => choisir("retard", true)} barres={VUES.retard[1].slice(0, 7).map((i) => ({ cle: i.id, total: etatVersion(i, quand).enAttente || 1, couleur: C.BLEU, titre: `${i.nom} : ${etatVersion(i, quand).label}` }))} />
        <CarteBarres icone="boite" teinte={r.sauvegardes ? C.ROUGE : C.VERT} titre="Sauvegardes à voir" valeur={String(r.sauvegardes)} note={r.sauvegardes ? "en échec ou en retard" : "aucune"} barres={barres(tous.filter((i) => ["ECHEC", "EN_RETARD"].includes(etatSauvegarde(i, quand)?.code)))} />
      </>}>
      {erreurGithub && <p className="abo-avis" style={{ "--c": C.AMBRE }}><Icone nom="alerte" taille={18} /><span><b>Modifications en attente invisibles.</b> {erreurGithub} Il faut un jeton GitHub à accès fin, limité au dépôt {github.depot || "du logiciel"}, en lecture seule sur « Contents », dans les variables Railway de kontrolshop.</span></p>}
      {alertes.length > 0 && <ul className="abo-alertes" aria-label="Ce qui demande une action">{alertes.slice(0, 8).map((a) => <li key={a.cle}><button type="button" style={{ "--c": COULEURS_NIVEAU[a.niveau] }} onClick={() => montrer(a.inst)}><i />{a.texte}</button></li>)}</ul>}
      <ListeAbo grille={grille} nom={mots.length ? "Résultats" : VUES[vue][0]} vue={mots.length ? null : vue} onVue={choisir} vues={Object.entries(VUES).map(([code, [nom, l]]) => [code, nom, l.length])}
        recherche={installations.length > 4 && <ChampRecherche valeur={recherche} onChange={(x) => { setRecherche(x); setChoix(null); }} placeholder="Client, branche, profil…" label="Chercher une installation" />}
        apercu={affiche && <ApercuInstallation key={affiche.id} inst={affiche} {...{ maintenant, ouvert }} onFermer={fermer} />}>
        {liste.map((i) => {
          const c = etatConnexion(i, quand), v = etatVersion(i, quand), { branche } = infosSuivi(i);
          return <Rang key={i.id} choisi={affiche.id === i.id} onClick={() => ouvrir(i.id)} image={<Avatar nom={i.nom} taille={40} alerte={niveauInstallation(i, quand) === "danger"} titreAlerte="Alerte" />} titre={i.nom} sous={branche || (i.client?.abonnements?.length ? "Branche à inscrire" : "Sans abonnement actif")} etat={COURTS[c.code]} etatCouleur={COULEURS_NIVEAU[c.niveau]} etatSous={i.sante?.le ? ilYa(i.sante.le, quand) : null} montant={v.code === "EN_RETARD" ? v.enAttente : v.code === "A_JOUR" ? <Icone nom="crochet" taille={18} couleur="var(--success)" /> : "–"} montantSous={v.code === "EN_RETARD" ? "en attente" : v.code === "A_JOUR" ? "à jour" : v.code === "DEPLOIEMENT" ? "déploiement" : null} />;
        })}
        {!liste.length && <RienIci icone={installations.length ? "loupe" : "globe"}>{installations.length ? "Aucune installation ici." : <>Aucune installation inscrite. Sur la fiche d&apos;un <Link href="/abonnements/clients">client</Link>, section « Son appli » : son adresse Railway, puis le jeton à copier dans la variable JETON_SANTE de son projet.</>}</RienIci>}
      </ListeAbo>
    </PageAbo>
  );
}

function ApercuInstallation({ inst, maintenant, ouvert, onFermer }) {
  const quand = new Date(maintenant), niveau = niveauInstallation(inst, quand), c = etatConnexion(inst, quand), { adresse, branche, surveillance } = infosSuivi(inst);
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={inst.nom} sous={[branche, surveillance && `vérifiée ${surveillance.charAt(0).toLowerCase()}${surveillance.slice(1)}`].filter(Boolean).join(", ")} couleur={COULEURS_NIVEAU[niveau]} classe="abo-apercu" badge={<span className={`facture-statut ${CLASSES[c.niveau] || "annulee"}`}>{COURTS[c.code]}</span>}>
      <div className="corps"><section><LignesSante inst={inst} maintenant={maintenant} lienGithub={inst.lienGithub} /></section>{!inst.client?.abonnements?.length && <section><p>Sans abonnement actif.</p></section>}</div>
      <div className="pied">
        {adresse ? <BoutonVerifier className="principal" taille={18} clientId={inst.clientId} libelle="Vérifier maintenant" /> : <Link className="principal" href={`/abonnements/clients/${inst.clientId}#installation`}><Icone nom="crayon" taille={18} />Inscrire son adresse</Link>}
        <div className="autres">
          {adresse && <a href={adresse} target="_blank" rel="noreferrer"><Icone nom="globe" taille={16} />Son appli</a>}
          <Link href={`/abonnements/clients/${inst.clientId}`}><Icone nom="personne" taille={16} />Sa fiche</Link>
          {inst.lienGithub && <a href={inst.lienGithub} target="_blank" rel="noreferrer"><Icone nom="echange" taille={16} />Comparer</a>}
        </div>
      </div>
    </Panneau>
  );
}
