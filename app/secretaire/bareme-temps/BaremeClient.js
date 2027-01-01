"use client";

// Le barème de l'atelier : le temps que chaque travail prend vraiment, appris
// des poinçons des bons facturés. La liste et, à côté, le travail choisi — sa
// fourchette, le temps proposé à la soumission, ses dernières fois.

import { useState } from "react";
import { MIN_TRAVAUX, fourchetteLisible, heuresLisibles } from "@/lib/baremeTemps";
import { pluriel } from "@/lib/bonsVisuel";
import { estVr } from "@/lib/client";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import { Liste, Page, Rang, RienIci, Suite, Tuiles, clic } from "../../components/CadrePage";
import Panneau from "../../components/PanneauApercu";
import { Icone, dateCourte } from "../../components/PiecesPage";

const BLEU = "#2563a8", VIOLET = "#7c5cc4", VERT = "#2f8f4f", AMBRE = "#d98b1c", PAGE = 40, ADRESSE = "/secretaire/bareme-temps";
const jour = (d) => dateCourte(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(d)));
// Écart du quart lent au quart rapide, sur le temps habituel : dit si le travail varie beaucoup
const varie = (t) => (t.haut - t.bas) / t.mediane;
const Image = ({ t }) => <span className="im bareme-im">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={imageTravail(vignetteTravail([t.libelle], estVr))} alt="" /></span>;

export default function BaremeClient({ types, nbTravaux }) {
  const [recherche, setRecherche] = useState("");
  const [vue, setVue] = useState("frequents");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [n, setN] = useState(PAGE);
  const mots = motsRecherche(recherche), trouves = mots.length ? types.filter((t) => correspondRecherche(mots, t.libelle, ...t.exemples.map((x) => x.description))) : types;
  const liste = vue === "longs" ? [...trouves].sort((a, b) => b.mediane - a.mediane) : trouves;
  const affiche = liste.find((t) => t.cle === choix) || liste[0], plusLong = Math.max(1, ...types.map((t) => t.haut));
  const couverts = types.reduce((s, t) => s + t.n, 0), longs = [...types].sort((a, b) => b.mediane - a.mediane), changeants = types.filter((t) => varie(t) > 1).sort((a, b) => varie(b) - varie(a));
  const ouvrir = (cle) => { setChoix(cle); setOuvert(true); };
  const fermer = () => { setOuvert(false); document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true }); };
  const phrase = types.length
    ? `${pluriel(types.length, "travail").replace("travails", "travaux")} dont ton atelier connaît le temps. Le plus fréquent, ${types[0].libelle}, prend ${heuresLisibles(types[0].mediane)}.`
    : `Le barème se remplit tout seul avec les poinçons des bons facturés. Un travail y paraît dès qu'il a été fait ${MIN_TRAVAUX} fois.`;
  const papiers = types.slice(0, 3).map((t) => ({ id: t.cle, genre: "fiche", href: ADRESSE, onClick: clic(() => { setRecherche(""); ouvrir(t.cle); }), nom: t.libelle, pied: [heuresLisibles(t.mediane), `${t.n} fois`], texte: `${t.libelle} : ${heuresLisibles(t.mediane)}, ${fourchetteLisible(t.bas, t.haut)}` }));
  const barres = (l, de, couleur, dit) => l.slice(0, 7).map((t) => ({ cle: t.cle, total: de(t), couleur, titre: `${t.libelle} : ${dit(t)}` }));

  return (
    <Page bandeau={{ decor: "bareme", titre: "Barème de l'atelier", phrase, papiers }}
      boutons={types.length > 0 && <a className="bouton-bandeau" href={`/api/bareme-temps/pdf${recherche.trim() ? `?q=${encodeURIComponent(recherche.trim())}` : ""}`} target="_blank" rel="noopener"><Icone nom="imprimante" taille={17} />PDF du barème</a>}
      menu={<Tuiles nom="Soumissions et bons" actif={ADRESSE} liens={[[ADRESSE, "horloge", "Barème"], ["/secretaire/operations/soumissions", "crayon", "Soumissions"], ["/secretaire", "liste", "Bons de commande"], ["/secretaire/factures", "document", "Factures"]]} />}
      cartes={<>
        <CarteBarres icone="outils" teinte={BLEU} titre="Travaux connus" valeur={String(types.length)} note={`faits au moins ${MIN_TRAVAUX} fois`} barres={barres(types, (t) => t.n, BLEU, (t) => `${t.n} fois`)} />
        <CarteBarres icone="crochet" teinte={VERT} titre="Tâches analysées" valeur={String(nbTravaux)} note={nbTravaux ? `${Math.round((couverts / nbTravaux) * 100)} % dans un travail connu` : "depuis deux ans"} barres={[]} />
        <CarteBarres icone="horloge" teinte={VIOLET} titre="Le plus long" valeur={longs[0] ? heuresLisibles(longs[0].mediane) : "–"} note={longs[0]?.libelle || "aucun encore"} barres={barres(longs, (t) => t.mediane, VIOLET, (t) => heuresLisibles(t.mediane))} actif={vue === "longs"} onClick={() => setVue(vue === "longs" ? "frequents" : "longs")} />
        <CarteBarres icone="tendance" teinte={AMBRE} titre="Temps qui varie" valeur={String(changeants.length)} note={changeants.length ? changeants[0].libelle : "des temps réguliers"} barres={barres(changeants, varie, AMBRE, (t) => fourchetteLisible(t.bas, t.haut))} />
      </>}>
      <Liste nom="Travaux" vue={vue} onVue={(v) => { setVue(v); setChoix(null); }} vues={[["frequents", "Les plus fréquents", types.length], ["longs", "Les plus longs"]]}
        recherche={types.length > 5 && <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setChoix(null); }} placeholder="Un travail…" label="Chercher un travail" />}
        apercu={affiche && <Apercu key={affiche.cle} t={affiche} ouvert={ouvert} onFermer={fermer} />}>
        {liste.slice(0, n).map((t) => <Rang key={t.cle} choisi={affiche.cle === t.cle} onClick={() => ouvrir(t.cle)} image={<Image t={t} />} titre={t.libelle} sous={`${t.n} fois, la dernière le ${jour(t.dernier)}`} jauge={<Fourchette t={t} max={plusLong} />} montant={heuresLisibles(t.mediane)} montantSous="d'habitude" />)}
        {!liste.length && <RienIci icone={mots.length ? "loupe" : "horloge"}>{mots.length ? `Rien ne correspond à « ${recherche.trim()} ».` : "Rien encore. Les bons facturés rempliront le barème."}</RienIci>}
        <Suite total={liste.length} montrees={n} onPlus={() => setN(n + PAGE)} />
      </Liste>
    </Page>
  );
}

// Du quart le plus rapide au quart le plus lent, le temps habituel marqué
const Fourchette = ({ t, max }) => <span className="bareme-jauge" title={fourchetteLisible(t.bas, t.haut)}><i style={{ left: `${(t.bas / max) * 100}%`, width: `${Math.max(1.5, ((t.haut - t.bas) / max) * 100)}%` }} /><b style={{ left: `${(t.mediane / max) * 100}%` }} /></span>;

function Apercu({ t, ouvert, onFermer }) {
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={t.libelle} sous={`${t.n} fois depuis deux ans`} couleur={BLEU} classe="abo-apercu">
      <div className="corps">
        <section><div className="abo-solde"><b>{heuresLisibles(t.mediane)}</b><span>d&apos;habitude</span></div><Fourchette t={t} max={t.haut * 1.15} /><p>{fourchetteLisible(t.bas, t.haut).replace(/^./, (c) => c.toUpperCase())}.</p></section>
        <section><h3>À la soumission</h3><p>L&apos;appli propose {String(t.propose).replace(".", ",")} h pour ce travail.{t.variantes > 1 && ` Il est écrit de ${t.variantes} façons : elles comptent ensemble.`}</p></section>
        <section><h3>Les dernières fois</h3><ul className="abo-factures bareme-fois">{t.exemples.map((x, i) => <li key={i}><span>{x.description}<small>{jour(x.date)}</small></span><b>{heuresLisibles(x.heures)}</b></li>)}</ul></section>
        <section><h3>D&apos;où viennent ces temps</h3><p>Des poinçons de ton équipe sur les bons facturés, pas d&apos;un guide. Le temps habituel est celui du milieu des 30 dernières fois ; les poinçons de moins de 3 minutes sont écartés.</p></section>
      </div>
    </Panneau>
  );
}
