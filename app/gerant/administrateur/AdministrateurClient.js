"use client";

// Administrateur : les modules de l'installation (modules.js), chacun avec ce
// qu'il apporte et son interrupteur ; les données de démonstration ; qui est en
// ligne, l'affichage du développeur et le verrouillage de l'accès.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { COURRIEL_SOUTIEN } from "@/lib/marque";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { phraseAdministrateur } from "@/lib/reglagesVisuel";
import { ChampRecherche } from "../../components/BarreListe";
import BoutonEnLigne from "../../components/BoutonEnLigne";
import CarteBarres from "../../components/CarteBarres";
import { Liste, Page, Rang, RienIci, Tuiles } from "../../components/CadrePage";
import Panneau from "../../components/PanneauApercu";
import { Case, Icone, Link, Message, Section, envoyer, useAgir } from "../../components/PiecesPage";
import { LIENS_ADMIN } from "./menu";
import { DEMOS, MODULES } from "./modules";

const VERT = "#2f8f4f", GRIS = "#7a828e", BLEU = "#2563a8", VIOLET = "#7c5cc4", ROUGE = "#c0392b", ADRESSE = "/gerant/administrateur";

export default function AdministrateurClient({ actifs, demos, entreprise, verrouille, estDeveloppeur, theme, taille }) {
  const [vue, setVue] = useState("tous");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(MODULES[0].id);
  const [ouvert, setOuvert] = useState(false);
  const { agir, occupe, message } = useAgir();
  const mots = motsRecherche(recherche), nbActifs = MODULES.filter((m) => actifs[m.id]).length;
  const liste = MODULES.filter((m) => (vue === "tous" || actifs[m.id] === (vue === "actifs")) && (!mots.length || correspondRecherche(mots, m.nom, m.court, ...m.dit)));
  const affiche = liste.find((m) => m.id === choix) || liste[0];
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const basculer = (id, nom, oui) => agir(id, () => envoyer("/api/administrateur/modules", "PATCH", { module: id, actif: oui }), `${nom} : ${oui ? "activé" : "désactivé"}.`);

  const offertes = Object.keys(DEMOS).filter((c) => demos[c]), chargees = offertes.filter((c) => DEMOS[c].charge(demos[c]));
  const options = MODULES.filter((m) => actifs[m.id]).flatMap((m) => m.options || []), optionsActives = options.filter((o) => actifs[o.id]);
  const papiers = [
    { id: "modules", genre: "tablette", href: "#modules", nom: "Modules", detail: `${nbActifs} sur ${MODULES.length}`, tampon: "Actifs", couleur: "#1f7a3d", texte: `${nbActifs} modules actifs` },
    { id: "acces", genre: "tablette", href: "#acces", nom: "Accès", detail: entreprise, tampon: verrouille ? "Verrouillé" : "Ouvert", couleur: verrouille ? "#b3261e" : "#1f7a3d", texte: `Accès ${verrouille ? "verrouillé" : "ouvert"}` },
    { id: "demos", genre: "tablette", href: "#demos", nom: "Démo", detail: chargees.length ? chargees.map((c) => DEMOS[c].nom).join(", ") : "aucune donnée", tampon: chargees.length ? "Chargée" : "Vide", couleur: chargees.length ? "#1f5fa8" : "#5b6470", texte: pluriel(chargees.length, "démonstration") },
  ];

  return (
    <Page bandeau={{ decor: "reglages", titre: "Administrateur", phrase: phraseAdministrateur({ actifs: nbActifs, total: MODULES.length, verrouille, entreprise }), papiers }}
      menu={<Tuiles nom="Administrateur" actif={ADRESSE} liens={LIENS_ADMIN} />} message={message}
      cartes={<>
        <CarteBarres icone="grille" teinte={VERT} titre="Modules actifs" valeur={`${nbActifs} sur ${MODULES.length}`} note="dans cette installation" actif={vue === "actifs"} onClick={() => setVue(vue === "actifs" ? "tous" : "actifs")} barres={[{ cle: "a", total: nbActifs, couleur: VERT, titre: "Actifs" }, { cle: "i", total: MODULES.length - nbActifs, couleur: GRIS, titre: "Inactifs" }]} />
        <CarteBarres icone="banque" teinte={options.length ? VIOLET : GRIS} titre="Reliés à la comptabilité" valeur={options.length ? `${optionsActives.length} sur ${options.length}` : "–"} note="option du forfait" barres={[]} />
        <CarteBarres icone="utilisateurs" teinte={BLEU} titre="Démonstrations" valeur={pluriel(chargees.length, "chargée")} note={offertes.length ? `${offertes.length} offertes` : "aucune offerte"} href="#demos" barres={[]} />
        <CarteBarres icone={verrouille ? "cadenas" : "crochet"} teinte={verrouille ? ROUGE : VERT} titre="Accès à l'appli" valeur={verrouille ? "Verrouillé" : "Ouvert"} note={verrouille ? "sauf pour toi" : "pour tous les employés"} href="#acces" barres={[]} />
      </>}>
      <div id="modules" className="adm-ancre">
        <Liste nom="Modules" vue={vue} onVue={setVue} vues={[["tous", "Tous", MODULES.length], ["actifs", "Actifs", nbActifs], ["inactifs", "Inactifs", MODULES.length - nbActifs]]}
          recherche={<ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Un module…" label="Chercher un module" />}
          apercu={affiche && <Apercu key={affiche.id} m={affiche} {...{ actifs, occupe, basculer, ouvert }} onFermer={fermer} />}>
          {liste.map((m) => <Rang key={m.id} choisi={affiche.id === m.id} onClick={() => { setChoix(m.id); setOuvert(true); }} icone={m.icone} couleur={actifs[m.id] ? VERT : GRIS} titre={m.nom} sous={m.court} etat={actifs[m.id] ? "Actif" : "Inactif"} etatCouleur={actifs[m.id] ? VERT : GRIS} etatSous={actifs[m.id] && m.options?.some((o) => actifs[o.id]) ? "relié à la comptabilité" : ""} />)}
          {!liste.length && <RienIci>Rien ne correspond.</RienIci>}
        </Liste>
      </div>
      <div className="abo-colonnes adm-suite">
        <div>
          <Section id="demos" icone="utilisateurs" titre="Données de démonstration" sous="Pour présenter ou essayer l'appli. Elles se retirent d'un coup, sans toucher aux vrais dossiers.">
            {offertes.length ? <ul className="adm-demos">{offertes.map((c) => <Demo key={c} d={DEMOS[c]} etat={demos[c]} />)}</ul> : <p>Active un module pour charger ses données de démonstration.</p>}
          </Section>
        </div>
        <div>
          {estDeveloppeur && <BoutonEnLigne />}
          {estDeveloppeur && <Affichage theme={theme} taille={taille} />}
          <Acces verrouille={verrouille} />
        </div>
      </div>
    </Page>
  );
}

function Apercu({ m, actifs, occupe, basculer, ouvert, onFermer }) {
  const actif = actifs[m.id];
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={m.nom} sous={actif ? "Actif" : "Inactif"} couleur={actif ? VERT : GRIS} classe="abo-apercu">
      <div className="corps">
        <section><ul className="adm-points">{m.dit.map((x) => <li key={x}>{x}</li>)}</ul></section>
        {m.exige && <section><h3>Ce qu&apos;il faut</h3><p>{m.exige.replace(/^./, (c) => c.toUpperCase())}.</p></section>}
        {m.options?.map((o) => <section key={o.id}><Case coche={actifs[o.id]} disabled={!actif || !!occupe} onChange={(x) => basculer(o.id, o.nom, x)} aide={actif ? o.dit : "Offert quand le module est actif."}>{o.nom}</Case></section>)}
      </div>
      <div className="pied">
        <button type="button" className={`bon-bouton grand${actif ? "" : " plein"}`} disabled={!!occupe} onClick={() => basculer(m.id, m.nom, !actif)}>{occupe === m.id ? "Un instant…" : actif ? "Désactiver ce module" : "Activer ce module"}</button>
        {actif && m.page && <Link className="bon-bouton grand plein" href={m.page}>L&apos;ouvrir</Link>}
      </div>
    </Panneau>
  );
}

// Une démonstration : chargée, à charger, ou refusée avec la raison
function Demo({ d, etat }) {
  const { agir, occupe, message } = useAgir(), chargee = d.charge(etat), refus = !chargee && d.refus(etat);
  const geste = (methode, suite) => agir("demo", () => envoyer(`/api/administrateur/${d.route}`, methode), suite);
  return (
    <li>
      <i style={{ "--c": chargee ? VERT : GRIS }}><Icone nom={d.icone} taille={18} /></i>
      <div>
        <b>{d.nom}</b>{chargee && <em className="abo-etat" style={{ "--c": VERT }}>{d.compte(etat)}</em>}
        <p>{refus || d.dit}</p>
        <Message m={message} />
      </div>
      {chargee ? (
        <span><Link className="bon-bouton" href={d.page}>Voir</Link><button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => window.confirm(`Retirer la démonstration « ${d.nom} » ? ${d.retirer} Les vrais dossiers ne sont pas touchés.`) && geste("DELETE", d.defait)}>{occupe ? "Un instant…" : "Retirer"}</button></span>
      ) : !refus && <span><button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={() => geste("POST", d.fait)}>{occupe ? "Chargement…" : "Charger"}</button></span>}
    </li>
  );
}

// L'affichage du compte développeur, qui n'a pas de fiche d'employé
function Affichage({ theme, taille }) {
  const { agir, occupe, message } = useAgir();
  const regler = (cle, valeur) => agir(cle, () => envoyer("/api/parametres", "PATCH", { [cle]: valeur }));
  const choix = (cle, actuel, options) => <div className="vues-bons" role="group">{options.map(([v, nom]) => <button key={v} type="button" aria-pressed={actuel === v} disabled={!!occupe} onClick={() => actuel !== v && regler(cle, v)}>{nom}</button>)}</div>;
  return (
    <Section icone="oeil" titre="Ton affichage" sous="Pour toi seulement.">
      <Message m={message} />
      <div className="adm-affichage">{choix("theme_developpeur", theme, [["clair", "Clair"], ["sombre", "Sombre"]])}{choix("taille_texte_developpeur", taille, [["normal", "Texte normal"], ["grand", "Texte plus gros"]])}</div>
    </Section>
  );
}

function Acces({ verrouille }) {
  const { agir, occupe, message } = useAgir();
  const basculer = () => (verrouille || window.confirm("Verrouiller l'appli maintenant ? Plus personne, sauf toi, ne pourra s'en servir avant que tu la déverrouilles."))
    && agir("acces", () => envoyer("/api/administrateur/verrouillage", "PATCH", { verrouille: !verrouille }), verrouille ? "L'appli est de nouveau ouverte." : "L'appli est verrouillée.");
  return (
    <Section id="acces" icone="cadenas" titre="Accès à l'appli" sous={`Verrouillée, l'appli est bloquée pour tout le monde sauf toi, avec un message pour écrire à ${COURRIEL_SOUTIEN}. Par exemple, si le client ne paie plus.`}>
      <Message m={message} />
      {verrouille && <p className="abo-avis" style={{ "--c": ROUGE }}><Icone nom="cadenas" taille={17} /><span>Verrouillée : personne d&apos;autre que toi ne peut s&apos;en servir.</span></p>}
      <div className="bon-boutons"><button type="button" className={`bon-bouton${verrouille ? " plein" : ""}`} disabled={!!occupe} onClick={basculer}>{occupe ? "Un instant…" : verrouille ? "Rouvrir l'accès" : "Verrouiller l'accès"}</button><Link className="bon-bouton" href="/gerant/administrateur/reinitialisation">Effacer des données…</Link></div>
    </Section>
  );
}
