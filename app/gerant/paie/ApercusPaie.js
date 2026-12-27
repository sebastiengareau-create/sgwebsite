"use client";

// À côté de la liste, selon la vue : la paie à préparer (son genre, ses dates,
// ce qui entre dans le calcul), une des paies passées (son total et ses
// talons), l'année de quelqu'un. Styles : .pai-apercu, globals.css.

import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { numeroCourt, texteHeures } from "@/lib/employesVisuel";
import { argent } from "@/lib/format";
import { dateCourte, partEmployeur, periodeCourte, periodeValide } from "@/lib/paieVisuel";
import { Icone } from "../../components/StyleSection";
import { Av } from "../feuilles-temps/MorceauxFeuilles";
import { BlocNet, Cadre, Lignes, M, Pli } from "./MorceauxPaie";
import { numeroPaie } from "./VuesPaie";

const somme = (l) => l.reduce((t, x) => t + x, 0);
const JOUR = new Intl.DateTimeFormat("fr-CA", { timeZone: "America/Toronto", day: "numeric", month: "long" });

// v : { debut, fin, versement, vacances, enPlus } ; choisis : les lignes
// cochées ; charge : les heures se relisent
export function ApercuPreparer({ v, aujourdhui, onChange, choisis, lignes, charge, occupe, refus, acces, ouvert, onFermer, onCalculer }) {
  const n = choisis.length, s = (cle) => somme(choisis.map((l) => l[cle])), bonnes = periodeValide(v.debut, v.fin) && !!v.versement;
  const primes = choisis.filter((l) => l.prime > 0), feries = [...new Set(choisis.flatMap((l) => l.nomsFeries))], salaries = choisis.filter((l) => l.salaire).length, deja = choisis.filter((l) => l.deja).length;
  const enCours = !v.vacances && bonnes && v.fin >= aujourdhui && lignes.some((l) => l.heures > 0);
  const approuver = acces.quarts && !v.vacances && lignes.some((l) => l.heures > 0) && !lignes.some((l) => l.approuvee), feuilles = `/gerant/feuilles-temps?debut=${v.debut}&fin=${v.fin}`;
  const Choix = ({ cle, options }) => <span className="choix">{options.map(([valeur, nom]) => <button key={nom} type="button" aria-pressed={v[cle] === valeur} onClick={() => onChange({ [cle]: valeur })}>{nom}</button>)}</span>;
  const date = (cle, nom, min) => <label>{nom}<input type="date" required min={min} value={v[cle]} onChange={(e) => e.target.value && onChange({ [cle]: e.target.value })} /></label>;
  return (
    <Cadre titre={v.vacances ? "Paie de vacances" : "Nouvelle paie"} sous={bonnes ? `Du ${periodeCourte(v)}` : "Choisis les dates"} {...{ ouvert, onFermer, refus }}
      principal={{ icone: "calculatrice", texte: occupe ? "Un instant…" : n ? `Calculer ${v.vacances ? "les vacances" : "la paie"} de ${pluriel(n, "personne")}` : "Choisis qui est payé", onClick: onCalculer, desactive: occupe || charge || !n || !bonnes }}
      autres={[acces.feuilles && { icone: "horloge", texte: "Les feuilles", page: feuilles }, acces.employes && { icone: "utilisateurs", texte: "Employés", page: "/gerant/employes" }, { icone: "livre", texte: "Journal", page: "/gerant/paie/journal" }]}>
      {enCours && <div className="bloc voir doux"><b>Cette période n&apos;est pas finie</b>Les heures faites d&apos;ici le {dateCourte(v.fin)} n&apos;y seraient pas.</div>}
      {approuver && !enCours && <div className="bloc voir doux"><b>Feuilles de temps pas encore approuvées</b>Une sortie oubliée compte pour zéro tant qu&apos;elle n&apos;est pas corrigée.{acces.feuilles && <div><Link className="lien-bouton" href={feuilles}>Voir les feuilles</Link></div>}</div>}
      {deja > 0 && <div className="bloc voir doux"><b>{deja > 1 ? `${deja} personnes ont` : "Une personne a"} déjà une paie pour ces dates</b>Calculée ici, elle s&apos;ajouterait à l&apos;autre.</div>}
      <div className="bloc pai-form">
        <fieldset><legend>Genre de paie</legend><Choix cle="vacances" options={[[false, "Régulière"], [true, "Vacances"]]} /></fieldset>
        {v.vacances && <fieldset><legend>Ces vacances sont</legend><Choix cle="enPlus" options={[[false, "Prises en congé"], [true, "En plus du salaire"]]} /></fieldset>}
        <div className="deux">{date("debut", "Du")}{date("fin", "Au", v.debut)}</div>
        {date("versement", "Date du versement")}
        {v.vacances && <p>{v.enPlus ? "Versées en plus de sa paie, sans congé pris : l'impôt est retenu comme sur un montant forfaitaire." : "Elles remplacent son salaire pendant ces dates."}</p>}
      </div>
      <div className="bloc">
        <p className="sem">Ce qui entre dans le calcul{charge && <b>…</b>}</p>
        <Lignes l={v.vacances ? [["Vacances accumulées", pluriel(n, "personne"), s("solde")]] : [
          ["Heures régulières", "", texteHeures(s("normales"))], s("enPlus") > 0 && ["En plus, à temps et demi", "", texteHeures(s("enPlus"))], s("feries") > 0 && [feries.length === 1 ? feries[0] : "Jours fériés", "congé férié", texteHeures(s("feries"))],
          salaries > 0 && ["À salaire", "", pluriel(salaries, "personne")], primes.length > 0 && ["Primes", pluriel(primes.length, "personne"), s("prime")],
        ]} />
      </div>
    </Cadre>
  );
}

// l : une paie de la liste (lib/tableauPaie.js) ; onOuvrir : la montrer
// personne par personne ; onAjouter, onSupprimer : pas encore traitée
export function ApercuLot({ l, personnes, compta, moi, ouvert, onFermer, avis, onOuvrir, onAjouter, onSupprimer }) {
  const ouverte = l.statut === "BROUILLON", gens = l.gens.filter((g) => g.statut !== "CORRIGEE"), annulees = l.gens.length - gens.length, par = l.creePar && (l.creePar === moi ? "toi" : l.creePar);
  const journal = { icone: "livre", texte: "Journal", page: `/gerant/paie/journal?debut=${l.debut}&fin=${l.fin}` };
  const statut = ouverte ? { classe: "attente", icone: "oeil", nom: "À traiter" } : l.aRevoir ? { classe: "attente", icone: "alerte", nom: "À revoir" } : l.noter ? { classe: "attente", icone: "alerte", nom: "À payer" } : { classe: "payee", icone: "crochet", nom: "Payée" };
  return (
    <Cadre titre={l.vacances ? "Paie de vacances" : periodeCourte(l)} sous={ouverte ? `Calculée le ${JOUR.format(new Date(l.creeLe))}${par ? ` par ${par}` : ""}` : `${numeroPaie(l)}, versée le ${dateCourte(l.versement)}`} {...{ statut, ouvert, onFermer, avis }}
      principal={ouverte || !gens.length ? { icone: "oeil", texte: ouverte ? "Vérifier cette paie" : "Ouvrir cette paie", onClick: onOuvrir } : { icone: "imprimante", texte: gens.length > 1 ? `Imprimer les ${gens.length} talons` : "Imprimer son talon", href: `/gerant/paie/lots/${l.id}/talons` }}
      autres={ouverte ? [{ icone: "utilisateurPlus", texte: "Ajouter", onClick: onAjouter }, journal, { icone: "poubelle", texte: "Supprimer", onClick: onSupprimer }] : [journal, compta && { icone: "balance", texte: "Écritures", page: "/gerant/comptabilite/journal" }, { icone: "oeil", texte: "Ouvrir", onClick: onOuvrir }]}>
      <BlocNet p={l} cote={`net, à ${pluriel(l.nb, "personne")}`} />
      <div className="bloc"><Lignes l={[["Salaires bruts", "", l.salaireBrut], ["Ta part d'employeur", "", partEmployeur(l)]]} total={["Coût total", l.salaireBrut + partEmployeur(l)]} /></div>
      {annulees > 0 && <p className="avis"><Icone nom="bloque" taille={16} couleur="var(--text-muted)" />{pluriel(annulees, "paie")} {annulees > 1 ? "annulées" : "annulée"} pour être {annulees > 1 ? "refaites" : "refaite"} : pas dans ces montants.</p>}
      <div className="bloc pai-gens">
        <Pli titre={ouverte ? "Qui est payé" : "Les talons"} montant={String(gens.length)} depart>
          {gens.map((g) => <a key={g.id} href={`/gerant/paie/${g.id}/talon`} target="_blank" rel="noreferrer"><Av e={personnes[g.employeId]} petit /><span>{personnes[g.employeId].nom}</span><b><M>{argent(g.net)}</M></b><Icone nom="imprimante" taille={16} couleur="var(--text-muted)" /></a>)}
        </Pli>
      </div>
    </Cadre>
  );
}

const TALONS_MONTRES = 6;
// a : son année (anneeParEmploye) ; e : la personne
export function ApercuAnnee({ a, annee, e, acces, nomsRoles, ouvert, onFermer }) {
  const talon = (p) => <a key={p.id} href={`/gerant/paie/${p.id}/talon`} target="_blank" rel="noreferrer"><span>{dateCourte(p.versement)}{p.vacances && <span className="pai-vac">Vacances</span>}</span><b><M>{argent(p.net)}</M></b><Icone nom="imprimante" taille={16} couleur="var(--text-muted)" /></a>;
  return (
    <Cadre titre={e.nom} sous={[e.assignation || nomsRoles[e.role] || e.role, e.numeroEmploye && `no ${numeroCourt(e.numeroEmploye)}`, `${pluriel(a.nb, "paie")} en ${annee}`].filter(Boolean).join(", ")} {...{ ouvert, onFermer }}
      principal={{ icone: "imprimante", texte: "Imprimer son année", page: `/gerant/paie/cumulatifs?debut=${annee}-01-01&fin=${annee}-12-31&par=versement&employe=${e.id}` }}
      autres={[acces.feuilles && { icone: "horloge", texte: "Ses heures", page: `/gerant/feuilles-temps?employe=${e.id}` }, { icone: "document", texte: "Son T4", href: `/api/paie/fin-annee/t4-copies?annee=${annee}&employe=${e.id}` }, acces.employes && { icone: "personne", texte: "Sa fiche", page: `/gerant/employes/${e.id}` }]}>
      <BlocNet p={a} cote={`net en ${annee}`} />
      <div className="bloc"><Lignes l={[["Salaire brut", "", a.salaireBrut], ["Ta part d'employeur", "", partEmployeur(a)]]} total={["Coût total", a.salaireBrut + partEmployeur(a)]} /></div>
      <div className="bloc"><p className="sem"><Icone nom="tasse" taille={15} />Vacances qui restent<b><M>{argent(e.solde)}</M></b></p><Lignes l={[[`Accumulées en ${annee}`, "", a.vacancesAccumulees], ["Versées", "", a.vacancesVersees]]} /></div>
      <div className="bloc pai-gens">
        <p className="sem"><Icone nom="document" taille={15} />Ses talons<b>{a.nb}</b></p>
        {a.paies.slice(0, TALONS_MONTRES).map(talon)}
        {a.paies.length > TALONS_MONTRES && <Pli titre="Les autres" montant={String(a.paies.length - TALONS_MONTRES)}>{a.paies.slice(TALONS_MONTRES).map(talon)}</Pli>}
      </div>
    </Cadre>
  );
}
