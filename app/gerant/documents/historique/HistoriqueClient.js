"use client";

// Les courriels envoyés depuis Documents : la liste et, à côté, celui qu'on a
// choisi — à qui il s'est rendu, à qui non et pourquoi, et son texte.

import { useState } from "react";
import { COULEURS_DESTINATAIRES, barresMois, pluriel, quandLisible } from "@/lib/documentsVisuel";
import { motsRecherche, correspondRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../../components/BarreListe";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Page, Rang, RienIci, Suite, clic } from "../../../components/CadrePage";
import Panneau from "../../../components/PanneauApercu";
import { Icone, dateHeure } from "../../../components/PiecesPage";
import { MenuDocuments } from "../ui";

const BLEU = "#2563a8", VERT = "#2f8f4f", ROUGE = "#c0392b", VIOLET = "#7c5cc4", PAGE = 30;
const rendus = (e) => e.destinataires.filter((d) => !d.erreur).length, aQui = (e) => (e.groupe ? pluriel(e.destinataires.length, "client") : e.destinataires[0]?.nom || "Un envoi");

export default function HistoriqueClient({ envois, max }) {
  const [vue, setVue] = useState("tous");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [n, setN] = useState(PAGE);
  const mots = motsRecherche(recherche), groupes = envois.filter((e) => e.groupe), echecs = envois.filter((e) => e.nbEchecs > 0);
  const liste = { tous: envois, groupes, echecs }[vue].filter((e) => !mots.length || correspondRecherche(mots, e.sujet, e.modeleNom, ...e.destinataires.flatMap((d) => [d.nom, d.a])));
  const affiche = liste.find((e) => e.id === choix) || liste[0], total = envois.reduce((s, e) => s + rendus(e), 0), perdus = envois.reduce((s, e) => s + (e.nbEchecs || 0), 0);
  const ouvrir = (id) => { setChoix(id); setOuvert(true); }, filtrer = (v) => { setVue(vue === v ? "tous" : v); setChoix(null); };
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const papiers = envois.slice(0, 3).map((e) => ({ id: e.id, href: "/gerant/documents/historique", onClick: clic(() => { setVue("tous"); setRecherche(""); ouvrir(e.id); }), entete: quandLisible(e.creeLe), nom: aQui(e), detail: e.sujet, note: e.modeleNom, tampon: !e.nbEchecs ? "Rendu" : rendus(e) ? "En partie" : "Pas rendu", couleur: e.nbEchecs ? "#b3261e" : "#24713c", texte: `${e.sujet}, à ${aQui(e)}` }));
  return (
    <Page menu={<MenuDocuments actif="/gerant/documents/historique" />}
      bandeau={{ decor: "lettres", titre: "Courriels envoyés", phrase: envois.length ? `${pluriel(total, "courriel")} rendu${total > 1 ? "s" : ""}${envois.length === max ? ` dans les ${max} derniers envois` : ""}. Dernier envoi ${quandLisible(envois[0].creeLe)}, à ${aQui(envois[0])}.` : "Aucun courriel envoyé depuis les Documents encore.", papiers }}
      cartes={<>
        <CarteBarres icone="courriel" teinte={BLEU} titre="Envois" valeur={String(envois.length)} note={envois.length === max ? `les ${max} derniers` : "en tout"} barres={barresMois(envois, () => 1, BLEU)} />
        <CarteBarres icone="crochet" teinte={VERT} titre="Courriels rendus" valeur={String(total)} note="chez leur destinataire" barres={barresMois(envois, rendus, VERT)} />
        <CarteBarres icone="utilisateurs" teinte={VIOLET} titre="Envois à plusieurs" valeur={String(groupes.length)} note={groupes.length ? `dernier ${quandLisible(groupes[0].creeLe)}` : "aucun encore"} barres={barresMois(groupes, () => 1, VIOLET)} actif={vue === "groupes"} onClick={() => filtrer("groupes")} />
        <CarteBarres icone="alerte" teinte={perdus ? ROUGE : VERT} titre="Pas rendus" valeur={String(perdus)} note={perdus ? "adresse refusée ou invalide" : "tout s'est rendu"} barres={barresMois(envois, (e) => e.nbEchecs, ROUGE)} actif={vue === "echecs"} onClick={() => filtrer("echecs")} />
      </>}>
      <Liste nom="Courriels envoyés" vue={vue} onVue={(v) => { setVue(v); setChoix(null); }} vues={[["tous", "Tous", envois.length], ["groupes", "À plusieurs", groupes.length], ["echecs", "Pas rendus", echecs.length]]}
        recherche={<ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setChoix(null); }} placeholder="Sujet, nom ou courriel…" label="Chercher un courriel" />}
        apercu={affiche && <Apercu key={affiche.id} e={affiche} ouvert={ouvert} onFermer={fermer} />}>
        {liste.slice(0, n).map((e) => <Rang key={e.id} choisi={affiche.id === e.id} onClick={() => ouvrir(e.id)} icone={e.groupe ? "utilisateurs" : "courriel"} couleur={e.nbEchecs ? ROUGE : COULEURS_DESTINATAIRES[e.destinataire]} titre={e.sujet} sous={aQui(e)} etat={!e.nbEchecs ? "Rendu" : `${e.nbEchecs} pas rendu${e.nbEchecs > 1 ? "s" : ""}`} etatCouleur={e.nbEchecs ? ROUGE : VERT} etatSous={e.modeleNom} montant={e.groupe ? `${rendus(e)} sur ${e.destinataires.length}` : ""} montantSous={quandLisible(e.creeLe)} />)}
        {!liste.length && <RienIci icone={mots.length ? "loupe" : "courriel"}>{mots.length ? `Rien ne correspond à « ${recherche.trim()} ».` : vue === "echecs" ? "Tout s'est rendu." : "Aucun courriel encore."}</RienIci>}
        <Suite total={liste.length} montrees={n} onPlus={() => setN(n + PAGE)} />
      </Liste>
    </Page>
  );
}

function Apercu({ e, ouvert, onFermer }) {
  const tries = [...e.destinataires].sort((a, b) => !!b.erreur - !!a.erreur);
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={e.sujet} sous={`${dateHeure(e.creeLe)}${e.envoyePar ? `, par ${e.envoyePar}` : ""}`} label="Courriel envoyé" couleur={e.nbEchecs ? ROUGE : COULEURS_DESTINATAIRES[e.destinataire]} classe="abo-apercu">
      <div className="corps">
        <section><h3>À qui</h3><ul className="abo-sante doc-rendus">{tries.map((d, i) => <li key={i} style={{ "--c": d.erreur ? ROUGE : VERT }}><Icone nom={d.erreur ? "alerte" : "crochet"} taille={16} /><span><b>{d.nom}</b><small>{d.a}{d.erreur && `. ${d.erreur}`}</small></span></li>)}</ul></section>
        <section><h3>{e.groupe ? "Le texte, rempli pour chacun" : "Le texte"}</h3><div className="doc-lettre">{e.texte}</div></section>
      </div>
    </Panneau>
  );
}
