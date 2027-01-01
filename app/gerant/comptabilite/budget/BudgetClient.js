"use client";

// Budget : ce qui était prévu, à côté de ce qui s'est passé. Un mois, l'année
// jusqu'à un mois, ou l'année complète avec sa projection (lib/budgetCalculs.js).
// En tête, revenus, dépenses et résultat ; puis les comptes, et à côté les douze
// mois de celui qu'on choisit.

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { NOMS_MOIS, rond } from "@/lib/comptaVisuel";
import { ETATS_ECART, budgetVsReel, courbesCumulees, csvBudget, phraseBudget, plusGrandsEcarts, utilisation } from "@/lib/budgetCalculs";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Rang, RienIci } from "../../../components/CadrePage";
import Panneau from "../../../components/PanneauApercu";
import { Details, Icone, Link, Section, dateCourte, envoyer, useAgir } from "../../../components/PiecesPage";
import { Tableau } from "../../../components/TableauPage";
import PageCompta from "../PageCompta";
import CreerBudget, { TEXTES_MODULES } from "./CreerBudget";
import EditeurBudget from "./EditeurBudget";
import { COULEURS, ColonnesMois, CourseResultat, MiniMois } from "./GraphiquesBudget";

const B = "/gerant/comptabilite/budget", PERIODES = [["mois", "Un mois"], ["cumul", "Jusqu'ici"], ["exercice", "L'année"]], CLES = { mois: "mois", cumul: "cumul", exercice: "projection" };
const pc = (p) => (p == null ? "" : `${Math.abs(p).toLocaleString("fr-CA", { maximumFractionDigits: 0 })} %`), SANS = ["VIDE", "A_VENIR"];
const dit = (e) => (e.etat === "VIDE" ? "rien de prévu" : e.etat === "A_VENIR" ? `${rond(e.budget)} prévus` : `${e.ecart >= 0 ? "+" : "−"}${rond(Math.abs(e.ecart))}${e.pourcent == null ? "" : `, ${pc(e.pourcent)}`}`);

// Le réel plein, le budget en trait
function Jauge({ e }) {
  const u = utilisation(Math.abs(e.budget), Math.abs(e.reel));
  if (u === null) return null;
  const echelle = Math.max(1.2, u);
  return <span className="bud-barre" title={`${Math.round(u * 100)} % du budget`} style={{ "--c": ETATS_ECART[e.etat].couleur }}><i className="bud-jauge" style={{ width: `${Math.min(100, (u / echelle) * 100)}%` }} /><b style={{ left: `${(1 / echelle) * 100}%` }} /></span>;
}

export default function BudgetClient({ annee, moisDebut, nom, exercice, courant, annees, budget, avecBudgetPrecedent, modules = [], comptes, reel, precedent }) {
  const router = useRouter();
  const [mois, setMois] = useState(Math.min(11, Math.max(0, courant)));
  const [periode, setPeriode] = useState(courant < 0 ? "exercice" : "cumul");
  const [edition, setEdition] = useState(false);
  const [vue, setVue] = useState("tous");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const outils = useAgir(), { agir, occupe, message } = outils;

  const avecBudget = Boolean(budget), lignes = budget?.lignes || {}, api = `/api/comptabilite/budgets/${budget?.id}`;
  const relies = useMemo(() => new Map(modules.filter((m) => budget?.[m.champ]).flatMap((m) => m.ids.map((id) => [id, { ...m, ...TEXTES_MODULES[m.cle] }]))), [modules, budget]);
  const analyse = useMemo(() => budgetVsReel({ comptes, lignes, reel, precedent, mois, courant }), [comptes, lignes, reel, precedent, mois, courant]);
  const points = useMemo(() => courbesCumulees(analyse.resultat, courant), [analyse, courant]);
  const cle = CLES[periode], R = analyse.resultat, m = exercice[mois], nomMois = `${NOMS_MOIS[m.mois - 1]} ${m.annee}`;
  const ecarts = useMemo(() => plusGrandsEcarts(analyse.comptes, { vue: cle, nombre: Infinity }), [analyse, cle]), par = new Map(analyse.comptes.map((l) => [l.id, l]));
  const VUES = {
    tous: analyse.comptes, revenus: analyse.comptes.filter((l) => l.type === "REVENU"), depenses: analyse.comptes.filter((l) => l.type === "DEPENSE"),
    surveiller: ecarts.defavorables.filter((l) => ["DEFAVORABLE", "HORS_BUDGET", "ATTENTION"].includes(l.etat)).map((l) => par.get(l.id)), favorables: ecarts.favorables.filter((l) => l.etat === "FAVORABLE").map((l) => par.get(l.id)),
  };
  const liste = VUES[vue], choisi = liste.find((l) => l.id === choix) || liste[0];
  const changerVue = (v) => { setVue(v); setChoix(null); setOuvert(false); };
  const changer = (corps, fait, question) => (!question || window.confirm(question)) && agir("budget", () => envoyer(api, "PATCH", corps), fait);
  const supprimer = () => window.confirm(`Supprimer le budget ${nom} ? Tes écritures ne changent pas.`) && agir("suppr", () => envoyer(api, "DELETE"), `Budget ${nom} supprimé.`);

  function exporter() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + csvBudget(analyse, exercice)], { type: "text/csv;charset=utf-8" }));
    a.download = `budget-${nom}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }

  const TOTAUX = [["revenus", "Revenus", "tendance", analyse.revenus], ["depenses", "Dépenses", "etiquette", analyse.depenses], ["resultat", "Résultat", "balance", R]];
  const quand = periode === "mois" ? nomMois : periode === "cumul" ? `jusqu'à ${NOMS_MOIS[m.mois - 1]}` : "projection de l'année";
  const papiers = (avecBudget || Object.values(reel).length > 0) ? TOTAUX.map(([code, titre, , t]) => { const e = t[cle], etat = ETATS_ECART[e.etat]; return { id: code, href: "#comptes", entete: nom, nom: titre, detail: avecBudget ? `sur ${rond(e.budget)} prévus` : "sans budget", montant: rond(e.reel), tampon: avecBudget && !SANS.includes(e.etat) ? etat.label : undefined, couleur: e.etat === "FAVORABLE" ? "#1f7a3d" : e.etat === "ATTENTION" ? "#8a5a10" : e.etat === "CONFORME" ? "#1f5a9c" : "#a5352a", texte: `${titre} : ${argent(e.reel)}` }; }) : [];
  const carte = ([code, titre, icone, t]) => <CarteBarres key={code} icone={icone} teinte={COULEURS[code]} titre={titre} valeur={argent(t[cle].reel, 0)} note={avecBudget ? dit(t[cle]) : quand} actif={vue === code} onClick={code === "resultat" ? undefined : () => changerVue(code)} barres={avecBudget ? [{ cle: "b", total: Math.abs(t[cle].budget), couleur: "#9aa1ab", titre: `Prévu : ${argent(t[cle].budget, 0)}` }, { cle: "r", total: Math.abs(t[cle].reel), couleur: COULEURS[code], titre: `Réel : ${argent(t[cle].reel, 0)}` }] : []} />;

  return (
    <PageCompta actif="budget" message={message}
      bandeau={{ titre: `Budget ${nom}`, phrase: phraseBudget({ resultat: R, moisLabel: `la fin de ${nomMois}`, avecBudget }), papiers }}
      boutons={avecBudget && !edition && <>
        {!budget.adopteLe && <button type="button" className="bouton-bandeau" onClick={() => setEdition(true)}><Icone nom="crayon" taille={17} /><span>Modifier</span></button>}
        {budget.adopteLe ? <button type="button" className="bouton-bandeau second" disabled={!!occupe} onClick={() => changer({ adopte: false }, "Le budget est rouvert : tu peux le modifier.", "Rouvrir ce budget pour le modifier ?")}><Icone nom="cadenas" taille={17} /><span>Rouvrir</span></button>
          : <button type="button" className="bouton-bandeau second" disabled={!!occupe} onClick={() => changer({ adopte: true }, `Budget ${nom} adopté.`, `Adopter le budget ${nom} ? Il devient ta référence et ne se change plus, sauf si tu le rouvres.`)}><Icone nom="crochet" taille={17} /><span>Adopter</span></button>}
      </>}
      cartes={<>{TOTAUX.map(carte)}<CarteBarres icone="drapeau" teinte="#7a4fb5" titre="Fin de l'année" valeur={argent(R.projection.reel, 0)} note={avecBudget ? `${argent(R.annuel.budget, 0)} prévus` : "à ce jour"} actif={periode === "exercice"} onClick={() => setPeriode("exercice")} barres={[]} /></>}>

      {!avecBudget && <CreerBudget {...{ annee, nom, moisDebut, avecBudgetPrecedent, modules, outils }} avecReelPrecedent={Object.values(precedent).some((t) => t.some((v) => v !== 0))} />}
      {edition && <EditeurBudget {...{ budget, relies, precedent, exercice }} comptes={comptes.filter((c) => c.actif || lignes[c.id])} onAnnuler={() => setEdition(false)} onEnregistre={() => { setEdition(false); agir("garde", async () => true, "Budget enregistré."); }} />}

      {!edition && (
        <div id="comptes" className="adm-ancre">
          <Liste nom="Comptes du budget" vue={vue} onVue={changerVue} vues={[["tous", "Tous", VUES.tous.length], ["revenus", "Revenus", VUES.revenus.length], ["depenses", "Dépenses", VUES.depenses.length], ...(avecBudget ? [["surveiller", "À surveiller", VUES.surveiller.length], ["favorables", "Mieux que prévu", VUES.favorables.length]] : [])]}
            puces={
              <div className="puces">
                <select className="champ" aria-label="Année" value={annee} onChange={(e) => router.push(`${B}?annee=${e.target.value}`)}>{annees.map((x) => <option key={x.annee} value={x.annee}>{x.nom}{x.avecBudget ? "" : ", à créer"}</option>)}</select>
                {PERIODES.map(([code, texte]) => <button key={code} type="button" aria-pressed={periode === code} onClick={() => setPeriode(code)}>{texte}</button>)}
                {periode !== "exercice" && <select className="champ" aria-label="Mois" value={mois} onChange={(e) => setMois(Number(e.target.value))}>{exercice.map((x, i) => <option key={x.cle} value={i}>{NOMS_MOIS[x.mois - 1]} {x.annee}{i === courant ? ", en cours" : ""}</option>)}</select>}
              </div>
            }
            apercu={choisi && <Apercu key={choisi.id} l={choisi} {...{ cle, quand, exercice, courant, avecBudget, ouvert }} relie={relies.get(choisi.id)} onFermer={() => setOuvert(false)} />}>
            {liste.map((l) => {
              const e = l[cle], etat = ETATS_ECART[e.etat];
              return <Rang key={l.id} choisi={l.id === choisi.id} onClick={() => { setChoix(l.id); setOuvert(true); }} icone={l.type === "REVENU" ? "tendance" : "etiquette"} couleur={l.type === "REVENU" ? COULEURS.revenus : COULEURS.depenses} titre={l.nom} sous={`${l.numero}${avecBudget && !SANS.includes(e.etat) ? `, ${dit(e)}` : ""}${relies.has(l.id) ? `. ${relies.get(l.id).nom}` : ""}`} etat={avecBudget && e.etat !== "VIDE" ? etat.label : undefined} etatCouleur={etat.couleur} jauge={avecBudget ? <Jauge e={e} /> : undefined} montant={argent(e.reel, 0)} montantSous={avecBudget ? `sur ${argent(e.budget, 0)}` : undefined} />;
            })}
            {!liste.length && <RienIci icone={vue === "surveiller" ? "crochet" : "livre"}>{vue === "surveiller" ? "Aucun compte à surveiller." : vue === "favorables" ? "Aucun compte mieux que prévu pour l'instant." : "Aucun compte avec un montant."}</RienIci>}
          </Liste>
        </div>
      )}

      {!edition && (
        <div className="abo-colonnes">
          <div><Section icone="calendrier" titre="Mois par mois" sous="Un clic sur un mois montre ses chiffres."><ColonnesMois {...{ analyse, exercice, mois, courant, avecBudget }} onMois={(i) => { setMois(i); setPeriode("mois"); }} /></Section></div>
          <div><Section icone="graphique" titre="Résultat depuis le début de l'année" sous={avecBudget ? "Le budget en tirets gris, puis ce que ça donnera à la fin de l'année." : undefined}><CourseResultat points={points} exercice={exercice} courant={courant} mois={mois} /></Section></div>
        </div>
      )}
      {avecBudget && !edition && (
        <div className="abo-colonnes">
          <div><Notes key={budget.notes} {...{ budget, occupe }} onGarder={(notes) => changer({ notes }, "Notes enregistrées.")} /></div>
          <div>
            {modules.map((x) => <Lien key={x.cle} {...{ budget, occupe }} module={x} onChanger={(relie) => changer({ [x.champ]: relie }, relie ? `Relié au budget ${TEXTES_MODULES[x.cle].de}.` : "C'est délié.", relie ? null : `Délier ${TEXTES_MODULES[x.cle].delier} ? Ils gardent leurs montants, que tu pourras changer ici.`)} />)}
            <Section icone="document" titre="Ce budget" sous={budget.adopteLe ? `Adopté le ${dateCourte(budget.adopteLe)}${budget.adoptePar ? ` par ${budget.adoptePar}` : ""}.` : "Un brouillon : adopte-le quand il est prêt."}>
              <div className="bon-boutons">
                <button type="button" className="bon-bouton" onClick={() => window.print()}><Icone nom="imprimante" taille={16} />Imprimer</button>
                <button type="button" className="bon-bouton" onClick={exporter}><Icone nom="document" taille={16} />Fichier Excel (CSV)</button>
                {!budget.adopteLe && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer</button>}
              </div>
            </Section>
          </div>
        </div>
      )}
      {avecBudget && <Papier {...{ nom, quand, analyse, cle }} />}
    </PageCompta>
  );
}

function Apercu({ l, cle, quand, exercice, courant, avecBudget, relie, ouvert, onFermer }) {
  const e = l[cle], etat = ETATS_ECART[e.etat];
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={l.nom} sous={`Compte ${l.numero}, ${quand}`} couleur={avecBudget ? etat.couleur : COULEURS.resultat} classe="abo-apercu">
      <div className="corps">
        <section><div className="abo-solde"><b>{argent(e.reel, 0)}</b><span>{avecBudget ? `sur ${argent(e.budget, 0)}` : "réel"}</span></div>{avecBudget && <Jauge e={e} />}{avecBudget && !SANS.includes(e.etat) && <p className="bud-dit" style={{ color: etat.couleur }}>{etat.label} : {dit(e)}</p>}</section>
        <section><MiniMois ligne={l} exercice={exercice} courant={courant} /></section>
        <section><Details paires={[["Budget de l'année", avecBudget && argent(l.annuel.budget)], ["Réel à ce jour", argent(l.annuel.reel)], ["À la fin de l'année", avecBudget && argent(l.projection.reel)], ["L'an passé", argent(l.annuel.precedent)]]} />
          {relie && <p className="doux">Vient du budget {relie.de} : il se change dans {relie.ou}.</p>}</section>
      </div>
      <div className="pied"><Link className="bon-bouton grand plein" href={`/gerant/comptabilite/${l.id}`}><Icone nom="livre" taille={17} />Voir ses écritures</Link></div>
    </Panneau>
  );
}

function Notes({ budget, occupe, onGarder }) {
  const [notes, setNotes] = useState(budget.notes || "");
  return (
    <Section icone="crayon" titre="Sur quoi il repose" sous="Hausses de prix, embauches, projets.">
      <textarea className="champ" aria-label="Notes du budget" rows={4} value={notes} placeholder="Un mécanicien de plus en avril, nouvelle enseigne en juin" onChange={(e) => setNotes(e.target.value)} />
      {notes !== (budget.notes || "") && <div className="bon-boutons"><button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={() => onGarder(notes)}>Enregistrer les notes</button></div>}
    </Section>
  );
}

function Lien({ budget, module: m, occupe, onChanger }) {
  const t = TEXTES_MODULES[m.cle], relie = Boolean(budget[m.champ]), fige = Boolean(budget.adopteLe);
  return (
    <Section icone="echange" titre={relie ? `Relié au budget ${t.de}` : `Budget ${t.de} pas relié`} sous={`${t.quoi}${relie && fige ? " Figé depuis l'adoption : rouvre le budget pour reprendre les changements." : ""}`}>
      <div className="bon-boutons"><Link className="bon-bouton" href={t.lien}>Ouvrir le budget {t.de}</Link>{!fige && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => onChanger(!relie)}>{relie ? "Délier" : "Relier"}</button>}</div>
    </Section>
  );
}

// Seulement à l'impression : tous les comptes dans un tableau
function Papier({ nom, quand, analyse, cle }) {
  const cases = (titre, l) => { const e = l[cle]; return [titre, argent(e.budget, 0), argent(e.reel, 0), argent(e.ecart, 0), pc(e.pourcent), argent(l.annuel.budget, 0), argent(l.projection.reel, 0)]; };
  const rangs = (type, titre, total) => [...analyse.comptes.filter((l) => l.type === type).map((l) => ({ cle: l.id, cases: cases(`${l.numero} ${l.nom}`, l) })), { cle: type, cases: cases(<b>{titre}</b>, total) }];
  return (
    <div className="bud-papier">
      <h1>Budget {nom}, {quand}</h1>
      <Tableau nom="Budget et réel" colonnes={[["Compte", "texte"], ["Budget"], ["Réel"], ["Écart"], ["%"], ["Budget de l'année"], ["Fin de l'année"]]} lignes={[...rangs("REVENU", "Revenus", analyse.revenus), ...rangs("DEPENSE", "Dépenses", analyse.depenses)]} total={cases("Résultat", analyse.resultat)} />
    </div>
  );
}
