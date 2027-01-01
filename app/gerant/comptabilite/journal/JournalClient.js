"use client";

// Journal général : toutes les écritures, la plus récente d'abord. À côté, celle
// qu'on choisit, ses comptes et d'où elle vient. Une écriture faite à la main se
// corrige ou se copie ; les autres se corrigent dans leur pièce.

import { useState } from "react";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { rond, sourceEcriture } from "@/lib/comptaVisuel";
import { ChampRecherche } from "../../../components/BarreListe";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Rang, RienIci, Suite, clic } from "../../../components/CadrePage";
import Panneau from "../../../components/PanneauApercu";
import { Icone, Link, dateCourte, dateHeure, envoyer, useAgir } from "../../../components/PiecesPage";
import PageCompta from "../PageCompta";

const BLEU = "#2563a8", AMBRE = "#b7791f", VERT = "#2f8f4f", ROUGE = "#c0392b", PAR_PAGE = 50, C = "/gerant/comptabilite";

// ecritures : [{ id, numero, date, description, reference, source, creePar,
// creeLe, total, lignes: [{ id, numero, nom, compteId, debit, credit }] }] ; mois : « 2026-12 »
export default function JournalClient({ ecritures, mois, estDev }) {
  const [vue, setVue] = useState("toutes");
  const [recherche, setRecherche] = useState("");
  const [voir, setVoir] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [montrees, setMontrees] = useState(PAR_PAGE);
  const { agir, occupe, message } = useAgir();

  const main = ecritures.filter((e) => e.main), autos = ecritures.filter((e) => !e.main), duMois = ecritures.filter((e) => e.mois === mois), bancales = ecritures.filter((e) => e.ecart);
  const mots = motsRecherche(recherche);
  const liste = ({ toutes: ecritures, autos, main, bancales }[vue]).filter((e) => !mots.length || correspondRecherche(mots, e.numero, e.description, e.reference, e.creePar, e.nomSource, String(e.total), ...e.lignes.flatMap((l) => [l.numero, l.nom])));
  const choisie = liste.find((e) => e.id === voir) || liste[0];
  const ouvrir = (e) => { setVoir(e.id); setOuvert(true); };
  const changer = (v) => { setVue(v); setVoir(null); setMontrees(PAR_PAGE); };

  const papiers = ecritures.slice(0, 3).map((e) => ({ id: e.id, href: "#ecritures", entete: dateCourte(e.date), nom: e.description, montant: rond(e.total), tampon: e.nomSource, couleur: e.main ? "#8a5a10" : "#1f5a9c", texte: `${e.numero} : ${e.description}`, onClick: clic(() => ouvrir(e)) }));
  async function reinitialiser() {
    if (!window.confirm(`Supprimer les ${ecritures.length} écritures ? Seulement en période de test : ça ne s'annule pas.`) || !window.confirm("Toute la comptabilité repart à zéro. Continuer ?")) return;
    await agir("tout", () => envoyer("/api/comptabilite/ecritures", "DELETE"), "Le journal est vide.");
  }

  return (
    <PageCompta actif="journal" message={message}
      bandeau={{ titre: "Journal", phrase: ecritures.length ? `${pluriel(ecritures.length, "écriture")} aux livres, dont ${main.length || "aucune"} faite${main.length > 1 ? "s" : ""} à la main. Les autres viennent de tes factures, dépenses et paies.` : "Aucune écriture encore : elles s'inscrivent toutes seules avec tes factures.", papiers }}
      boutons={<Link className="bouton-bandeau" href={`${C}/ecriture-manuelle`}><Icone nom="plus" taille={17} /><span>Nouvelle écriture</span></Link>}
      cartes={<>
        <CarteBarres icone="livre" teinte={BLEU} titre="Écritures" valeur={ecritures.length} note={`${duMois.length} ce mois-ci`} actif={vue === "toutes"} onClick={() => changer("toutes")} barres={[]} />
        <CarteBarres icone="echange" teinte={BLEU} titre="Automatiques" valeur={autos.length} note="factures, dépenses, paies" actif={vue === "autos"} onClick={() => changer("autos")} barres={[]} />
        <CarteBarres icone="crayon" teinte={AMBRE} titre="À la main" valeur={main.length} note="corrections et ajustements" actif={vue === "main"} onClick={() => changer("main")} barres={[]} />
        <CarteBarres icone={bancales.length ? "alerte" : "crochet"} teinte={bancales.length ? ROUGE : VERT} titre="Équilibre" valeur={bancales.length || "Juste"} note={bancales.length ? "débits et crédits différents" : "débits = crédits partout"} actif={vue === "bancales"} onClick={bancales.length ? () => changer("bancales") : undefined} barres={[]} />
      </>}>
      <div id="ecritures" className="adm-ancre">
        <Liste nom="Écritures" vue={vue} onVue={changer} vues={[["toutes", "Toutes", ecritures.length], ["autos", "Automatiques", autos.length], ["main", "À la main", main.length]]}
          recherche={<ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setMontrees(PAR_PAGE); }} label="Chercher une écriture" placeholder="Numéro, description, compte…" />}
          apercu={choisie && <ApercuEcriture key={choisie.id} e={choisie} {...{ agir, occupe, ouvert }} onFermer={() => setOuvert(false)} />}>
          {liste.slice(0, montrees).map((e) => { const s = sourceEcriture(e.source); return <Rang key={e.id} choisi={e === choisie} onClick={() => ouvrir(e)} icone={s.icone} couleur={s.couleur} titre={e.description} sous={`${dateCourte(e.date)}, ${e.numero}`} etat={e.nomSource} montant={argent(e.total)} />; })}
          {!liste.length && <RienIci icone="livre">{recherche ? "Aucune écriture ne correspond." : "Aucune écriture encore."}</RienIci>}
          <Suite total={liste.length} montrees={montrees} onPlus={() => setMontrees(montrees + PAR_PAGE)} />
        </Liste>
      </div>
      {estDev && ecritures.length > 0 && <p className="abo-pied"><button type="button" className="bon-bouton" disabled={!!occupe} onClick={reinitialiser}>{occupe === "tout" ? "Un instant…" : "Vider le journal (test)"}</button></p>}
    </PageCompta>
  );
}

function ApercuEcriture({ e, agir, occupe, ouvert, onFermer }) {
  const s = sourceEcriture(e.source);
  const supprimer = () => window.confirm(`Supprimer l'écriture ${e.numero} ? Ça ne s'annule pas.${e.main ? "" : " Elle vient d'une pièce : il vaut mieux corriger la pièce."}`) && agir(e.id, () => envoyer(`/api/comptabilite/ecritures/${e.id}`, "DELETE"), `Écriture ${e.numero} supprimée.`);
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={e.description} sous={`${e.numero}, le ${dateCourte(e.date)}`} couleur={s.couleur} classe="abo-apercu">
      <div className="corps">
        <section><div className="abo-solde"><b>{argent(e.total)}</b><span>{s.nom.toLowerCase()}</span></div>{e.ecart && <p className="abo-refus"><Icone nom="alerte" taille={16} />Les débits et les crédits diffèrent.</p>}</section>
        <section><table className="cpt-lignes"><thead><tr><th>Compte</th><th>Débit</th><th>Crédit</th></tr></thead><tbody>{e.lignes.map((l) => <tr key={l.id}><td><Link href={`${C}/${l.compteId}`}>{l.nom}</Link><small>{l.numero}</small></td><td>{l.debit > 0 && argent(l.debit)}</td><td>{l.credit > 0 && argent(l.credit)}</td></tr>)}</tbody></table></section>
        <section><p className="doux">{[e.reference && `Référence ${e.reference}`, `Inscrite ${e.creePar ? `par ${e.creePar} ` : ""}le ${dateHeure(e.creeLe)}`].filter(Boolean).join(". ")}</p></section>
      </div>
      <div className="pied">
        {e.main && <><Link className="bon-bouton grand" href={`${C}/ecriture-manuelle?corriger=${e.id}`}>Corriger</Link><Link className="bon-bouton grand" href={`${C}/ecriture-manuelle?copier=${e.id}`}>Copier</Link></>}
        <button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={supprimer}>{occupe === e.id ? "Un instant…" : "Supprimer"}</button>
      </div>
    </Panneau>
  );
}
