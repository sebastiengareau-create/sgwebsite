"use client";

// Paie, sur le modèle des Feuilles de temps : en tête, le coffre et ses
// enveloppes (BandeauPaie.js) et le grand bouton du moment — calculer, vérifier,
// traiter, imprimer les talons —, quatre chiffres, les commandes
// (OutilsPaie.js), la liste (VuesPaie.js : la paie affichée, toutes les paies,
// l'année) et, à côté, ce qu'on a choisi (ApercuPaie.js, ApercusPaie.js). Les
// décisions se prennent dans des boîtes (BoitesPaie.js). L'œil cache tous les
// montants, et l'appareil s'en souvient.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { texteHeures } from "@/lib/employesVisuel";
import { argent } from "@/lib/format";
import {
  ETAMPE_PREPARER, ETATS_PAIE, cocheeDepart, comptees, dateCourte, ecartEnClair, ecartsEnClair, etatLot, etatPaie, etatPreparation, heuresPayees, jourVersement, lignePaie, lignesEmployeur, moisDuVersement, ordonnerPaies, partEmployeur,
  partsSalaire, periodeCourte, periodeValide, phrasePaie, retenues, rond, souciEnClair, totaliserPaies,
} from "@/lib/paieVisuel";
import { nomCourt } from "@/lib/quartsVisuel";
import { correspondRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import { Icone } from "../../components/StyleSection";
import { envoyer } from "../employes/SortieOubliee";
import SignePaie, { boutonVoir } from "../feuilles-temps/SignePaie";
import ApercuPaie from "./ApercuPaie";
import { ApercuAnnee, ApercuLot, ApercuPreparer } from "./ApercusPaie";
import BandeauPaie from "./BandeauPaie";
import { BoiteConfirmer, BoiteCotisations, BoiteOublie, BoiteTraiter } from "./BoitesPaie";
import { AMBRE, BLEU, M, ORANGE, VERT } from "./MorceauxPaie";
import OutilsPaie from "./OutilsPaie";
import { VueAnnee, VuePaie, VuePreparer, VueToutes, numeroPaie } from "./VuesPaie";

const PAGE = "/gerant/paie";
const LARGE = 1280; // px : l'aperçu est à côté de la liste
const VIDE = [{ cle: "vide", total: 0 }];
const pale = (c) => `color-mix(in srgb, ${c} 45%, var(--surface))`;
const somme = (l) => l.reduce((t, x) => t + x, 0);
const adresse = (params) => { const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString(); return q ? `${PAGE}?${q}` : PAGE; };
const SIGNES_MONTRES = 3;
let avisSuivant = null; // ce qui vient d'être fait, quand on change de page

// Ce que montre la page : lib/tableauPaie.js. vueDepart : PAIE, TOUTES ou
// ANNEE ; paieDepart : une paie (ou la personne) à ouvrir, corrigerDepart : en
// demandant s'il faut la corriger ; cacheDepart : les
// montants cachés la dernière fois ; moi : le nom de la personne connectée
export default function PaieClient({ aujourdhui, lots, aRevoir, plusAnciennes, prochaine, lot, checklist, preparation, annee, personnes, remises, nomsRoles, actifs, reglages, acces, vueDepart, paieDepart, corrigerDepart, cacheDepart, moi }) {
  const router = useRouter(), liste = useRef(null);
  const [vue, setVue] = useState(vueDepart), [recherche, setRecherche] = useState(""), [chercher, setChercher] = useState(false);
  const q = useDeferredValue(recherche).trim();
  const [cache, setCache] = useState(cacheDepart), [avis, setAvis] = useState(avisSuivant), [boite, setBoite] = useState(null); // boite : { genre, lot }
  useEffect(() => { avisSuivant = null; }, []);
  function basculerCache() { document.cookie = `paie_cache=${cache ? 0 : 1}; path=${PAGE}; max-age=31536000; samesite=lax`; setCache(!cache); }

  // ---------- La paie affichée ----------
  const paies = useMemo(() => (lot ? ordonnerPaies(lot.paies.map((p) => ({ ...p, employe: personnes[p.employeId] }))) : []), [lot, personnes]);
  const affiche = lot && { ...lot, paies }, t = useMemo(() => totaliserPaies(paies), [paies]), comptent = comptees(paies), traitee = lot?.statut === "COMPTABILISEE";
  const depart = paies.find((p) => p.id === paieDepart || p.employeId === paieDepart);
  const [choix, setChoix] = useState((depart || paies[0])?.id || null), [ouvert, setOuvert] = useState(!!depart); // ouvert : l'aperçu, par-dessus la page (petit écran)
  const choisie = paies.find((p) => p.id === choix) || paies[0] || null, dedans = !choix || paies.some((p) => p.id === choix);
  const aVoir = paies.filter((p) => ["CORRIGER", "VERIFIER"].includes(etatPaie(p))), corriger = aVoir.some((p) => etatPaie(p) === "CORRIGER");

  // ---------- Une paie à préparer ----------
  const [prep, setPrep] = useState(() => preparation && { debut: preparation.debut, fin: preparation.fin, versement: preparation.versement, vacances: preparation.vacances, enPlus: false });
  const [lignes, setLignes] = useState(preparation?.lignes || []), [charge, setCharge] = useState(false), [calcule, setCalcule] = useState(false), [refus, setRefus] = useState("");
  const cocher = (l, vacances) => l.filter((x) => cocheeDepart(x, vacances) && (!preparation?.seul || x.employeId === preparation.seul)).map((x) => x.employeId);
  const [coches, setCoches] = useState(() => cocher(preparation?.lignes || [], preparation?.vacances));
  const relire = useRef(null);
  function changerPrep(champs) {
    const v = { ...prep, ...champs };
    if (champs.debut && v.fin < v.debut) v.fin = v.debut;
    setPrep(v); setRefus("");
    if ("vacances" in champs) setCoches(cocher(lignes, v.vacances));
    if (!["debut", "fin", "versement"].some((c) => c in champs) || !periodeValide(v.debut, v.fin)) return;
    // D'autres dates : les heures se relisent
    clearTimeout(relire.current?.minuterie); relire.current?.arret.abort();
    const arret = new AbortController();
    setCharge(true);
    relire.current = { arret, minuterie: setTimeout(async () => {
      const res = await fetch(`/api/paie/preparation?debut=${v.debut}&fin=${v.fin}&versement=${v.versement}`, { signal: arret.signal }).catch(() => null);
      if (arret.signal.aborted) return;
      const data = (await res?.json().catch(() => null)) || {};
      setCharge(false);
      if (!res?.ok) { setRefus(data.erreur || "Pas de réponse du serveur. Réessaie."); return; }
      setLignes(data.lignes); setCoches(cocher(data.lignes, v.vacances));
    }, 350) };
  }
  useEffect(() => () => { clearTimeout(relire.current?.minuterie); relire.current?.arret.abort(); }, []);
  const choisis = lignes.filter((l) => coches.includes(l.employeId));
  async function calculer() {
    setCalcule(true); setRefus("");
    try {
      const { id } = await envoyer("/api/paie/lots", "POST", { typePaie: prep.vacances ? "VACANCES" : "REGULIERE", periodeDebut: prep.debut, periodeFin: prep.fin, dateVersement: prep.versement, employeIds: coches, vacancesForfaitaire: prep.vacances && prep.enPlus });
      router.push(adresse({ lot: id }));
    } catch (err) { setRefus(err.message); setCalcule(false); setOuvert(true); }
  }

  // ---------- Aller ailleurs ----------
  const aller = (params, texte) => { avisSuivant = texte ? { texte } : null; setOuvert(false); router.push(adresse(params)); };
  const voirLot = (id, texte) => (id === lot?.id ? setVue("PAIE") : aller({ lot: id }, texte));
  const nouvelle = (vacances) => { if (!prep) aller({ nouveau: "1", genre: vacances && "vacances" }); else { setVue("PAIE"); changerPrep({ vacances }); if (window.innerWidth < LARGE) setOuvert(true); } };
  const rang = lots.findIndex((l) => l.id === lot?.id), rangAnnee = annee.annees.indexOf(annee.annee);
  const [choixLot, setChoixLot] = useState(rang >= 0 ? lot.id : lots[0]?.id || null), lotListe = lots.find((l) => l.id === choixLot) || lots[0] || null;
  const versLot = (l) => l && (() => { setChoixLot(l.id); if (vue !== "TOUTES") aller({ lot: l.id }); }), i = vue === "TOUTES" ? lots.indexOf(lotListe) : rang;
  const navigation = vue === "ANNEE"
    ? { avant: annee.annees[rangAnnee + 1] && (() => changerAnnee(annee.annees[rangAnnee + 1])), apres: annee.annees[rangAnnee - 1] && (() => changerAnnee(annee.annees[rangAnnee - 1])) }
    : prep && vue === "PAIE" ? { avant: versLot(lots[0]), apres: null }
      : { avant: versLot(lots[i + 1]), apres: i > 0 ? versLot(lots[i - 1]) : vue === "TOUTES" ? null : () => aller({ nouveau: "1" }) };
  function changerAnnee(a) { aller({ vue: "annee", annee: a, lot: lot?.id, nouveau: prep && "1" }); }

  // ---------- L'année de chacun ----------
  const [choixAnnee, setChoixAnnee] = useState(annee.lignes[0]?.employeId || null), sonAnnee = annee.lignes.find((a) => a.employeId === choixAnnee) || annee.lignes[0] || null;

  // ---------- La recherche ----------
  const nomPersonne = (id) => personnes[id]?.nom || "";
  const paiesTrouvees = useMemo(() => (!q ? paies : paies.filter((p) => correspondRecherche(q, p.employe.nom, nomsRoles[p.employe.role], p.employe.assignation, p.employe.numeroEmploye, ETATS_PAIE[etatPaie(p)].nom, p.soucis.map((s) => souciEnClair(s, p).court).join(" "), p.ecart && ecartEnClair(p.ecart).court, argent(p.salaireNet), argent(p.salaireBrut), p.modePaiement === "CHEQUE" ? `chèque ${p.referencePaiement || ""}` : p.modePaiement && "virement", p.boni > 0 && "prime"))), [paies, q, nomsRoles]);
  const lotsTrouves = useMemo(() => (!q ? lots : lots.filter((l) => correspondRecherche(q, numeroPaie(l), l.numero, periodeCourte(l), jourVersement(l.versement), moisDuVersement(l.versement), l.vacances && "vacances", l.statut === "BROUILLON" && "à traiter", l.noter > 0 && "à noter", argent(l.salaireNet), l.gens.map((g) => nomPersonne(g.employeId)).join(" ")))), [lots, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const chercherPersonne = (id, ...plus) => { const e = personnes[id]; return !q || correspondRecherche(q, e.nom, nomsRoles[e.role], e.assignation, e.numeroEmploye, ...plus); };
  const lignesTrouvees = prep ? lignes.filter((l) => chercherPersonne(l.employeId, etatPreparation(l, { vacances: prep.vacances, quarts: acces.quarts }).texte)) : [];
  const anneeTrouvee = annee.lignes.filter((a) => chercherPersonne(a.employeId));

  // ---------- Ouvrir, fermer, dire ce qui est fait ----------
  function ouvrir(p) { setVue("PAIE"); setChoix(p.id); setAvis(null); setOuvert(true); }
  const fermer = () => { setOuvert(false); document.getElementById(vue === "TOUTES" ? `lot-${lotListe?.id}` : vue === "ANNEE" ? `annee-${sonAnnee?.employeId}` : `paie-${choisie?.id}`)?.focus({ preventScroll: true }); };
  function changerVue(v) { setVue(v); setOuvert(false); setAvis(null); }
  function fait(texte, id = null) { setBoite(null); setAvis({ id, texte }); if (id) setChoix(id); router.refresh(); }
  function verifier() { setVue("PAIE"); ouvrir(aVoir[0]); if (window.innerWidth >= LARGE) liste.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }
  const refaire = (p) => aller({ nouveau: "1", debut: lot.debut, fin: lot.fin, versement: lot.versement, genre: lot.vacances && "vacances", qui: p.employeId }, `La paie de ${p.employe.nom} est annulée. Vérifie les dates, puis calcule la nouvelle.`);
  async function supprimer() {
    setBoite({ ...boite, occupe: true });
    try { await envoyer(`/api/paie/lots/${boite.lot.id}`, "DELETE"); if (boite.lot.id === lot?.id) { setBoite(null); aller({}, "La paie est supprimée. Rien n'avait été versé."); } else fait("La paie est supprimée. Rien n'avait été versé."); } catch (err) { setBoite({ ...boite, occupe: false, erreur: err.message }); }
  }
  const leger = (l) => lots.find((x) => x.id === l?.id) || l; // la même paie, telle que dans la liste
  const demander = (genre, l = lot) => setBoite({ genre, lot: leger(l) });

  // ---------- Les heures changées après la paie ----------
  const signes = ecartsEnClair(aRevoir, lot?.id).slice(0, SIGNES_MONTRES).map((x) => ({
    cle: x.lotId, ton: "voir", texte: x.texte,
    action: x.lotId === lot?.id ? boutonVoir(paies.filter((p) => p.ecart), vue === "PAIE" ? choisie : null, ouvrir) : { texte: "Voir", href: adresse({ lot: x.lotId, paie: x.paieId }) },
  }));

  // ---------- En tête ----------
  const resume = prep && { fin: prep.fin, versement: prep.versement, vacances: prep.vacances, personnes: choisis.length, heures: somme(choisis.map((l) => l.heures)), solde: somme(choisis.map((l) => l.solde)), quarts: acces.quarts, approuvee: choisis.some((l) => l.approuvee) };
  const phrase = phrasePaie(affiche, { aujourdhui, preparation: resume, employes: actifs.length });
  const devant = prep ? [...choisis].sort((a, b) => (prep.vacances ? b.solde - a.solde : (b.dernierNet || 0) - (a.dernierNet || 0))) : lot.statut === "BROUILLON" ? paies : [...comptent].sort((a, b) => b.salaireNet - a.salaireNet);
  const enveloppes = devant.slice(0, 4).map((x) => {
    const e = personnes[x.employeId], commun = { nom: e.nom, nomCourt: nomCourt(e.nom) };
    if (prep) return { ...commun, ...ETAMPE_PREPARER, id: x.employeId, ...(prep.vacances ? { montant: argent(x.solde), sous: "vacances" } : { heures: x.salaire ? "Salaire" : texteHeures(x.heures), sous: x.salaire ? "de la période" : x.approuvee ? "feuille approuvée" : "à payer" }) };
    const etat = etatPaie(x), h = heuresPayees(x);
    return { ...commun, id: x.id, montant: argent(x.salaireNet), sous: lot.vacances ? "net, vacances" : h > 0 ? `net, ${texteHeures(h)}` : "net, à salaire", ...ETATS_PAIE[etat], nom: e.nom, grosse: etat === "PAYEE" };
  });
  const Bouton = ({ icone, second, court, children, href, page, ...reste }) => {
    const contenu = <><Icone nom={icone} taille={17} /><span className={court ? "complet" : undefined}>{children}</span>{court && <span className="abrege">{court}</span>}</>, classe = `bouton-bandeau${second ? " second" : ""}`;
    if (page) return <Link className={classe} href={page}>{contenu}</Link>;
    return href ? <a className={classe} href={href} target="_blank" rel="noreferrer">{contenu}</a> : <button type="button" className={classe} {...reste}>{contenu}</button>;
  };
  const remisesBouton = acces.compta && <Bouton icone="banque" second page="/gerant/comptabilite/remise-gouvernementale">Remises</Bouton>;
  const boutons = !actifs.length ? (acces.employes && <Bouton icone="utilisateurPlus" page="/gerant/employes?nouveau=1">Ajouter un employé</Bouton>)
    : prep ? (
      <>
        <Bouton icone="calculatrice" disabled={calcule} onClick={() => (window.innerWidth < LARGE || !choisis.length || charge ? setOuvert(true) : calculer())}>{calcule ? "Un instant…" : "Calculer"}</Bouton>
        <Bouton icone={prep.vacances ? "horloge" : "tasse"} second onClick={() => nouvelle(!prep.vacances)}>{prep.vacances ? "Régulière" : "Vacances"}</Bouton>
      </>
    ) : traitee ? (
      <>
        {comptent.length > 0 && <Bouton icone="imprimante" href={`${PAGE}/lots/${lot.id}/talons`}>{comptent.length > 1 ? `Les ${comptent.length} talons` : "Le talon"}</Bouton>}
        {remisesBouton || <Bouton icone="plus" second onClick={() => nouvelle(false)}>Paie</Bouton>}
      </>
    ) : !paies.length ? (
      <>
        <Bouton icone="utilisateurPlus" onClick={() => demander("oublie")}>Ajouter quelqu&apos;un</Bouton>
        <Bouton icone="poubelle" second onClick={() => demander("supprimer")}>Supprimer</Bouton>
      </>
    ) : (
      <>
        {aVoir.length > 0 && <Bouton icone={corriger ? "crayon" : "oeil"} onClick={verifier}>{corriger ? "Corriger" : "Vérifier"} ({aVoir.length})</Bouton>}
        <Bouton icone="crochet" second={aVoir.length > 0} onClick={() => demander("traiter")}>{aVoir.length ? "Traiter" : lot.vacances ? "Traiter les vacances" : "Traiter la paie"}</Bouton>
        {!aVoir.length && <Bouton icone="utilisateurPlus" second onClick={() => demander("oublie")}>Ajouter</Bouton>}
      </>
    );

  // ---------- Les quatre chiffres ----------
  // Sans paie calculée : ceux de la dernière paie régulière
  const reguliers = lots.filter((l) => !l.vacances && l.nb), derniere = reguliers.find((l) => l.statut === "COMPTABILISEE") || reguliers[0];
  // (celle de l'équipe, pas celle refaite ensuite pour une seule personne)
  const reference = lot && comptent.length ? { ...t, nb: comptent.length, versement: lot.versement, vacances: lot.vacances, id: lot.id } : derniere ? reguliers.filter((l) => l.versement === derniere.versement).sort((a, b) => b.nb - a.nb)[0] : null;
  const passe = !lot || !comptent.length, le = reference && `Le ${dateCourte(reference.versement)}`, rangRef = reguliers.findIndex((l) => l.id === reference?.id), avant = rangRef >= 0 ? reguliers[rangRef + 1] : null;
  const semblables = avant && reference.nb * 2 > avant.nb; // une paie refaite pour une seule personne ne se compare pas à celle de l'équipe
  const ecart = semblables && avant.salaireBrut > 0 ? ((reference.salaireBrut - avant.salaireBrut) / avant.salaireBrut) * 100 : null;
  const gens = !reference ? [] : passe ? reference.gens.filter((g) => g.statut !== "CORRIGEE").sort((a, b) => b.net - a.net).map((g) => ({ cle: g.id, net: g.net, nom: nomPersonne(g.employeId) })) : comptent.map((p) => ({ cle: p.id, net: p.salaireNet, nom: p.employe.nom }));
  const montant = (n) => (reference ? <M>{rond(n)}</M> : "—"), part = reference ? partEmployeur(reference) : 0, titre = (texte) => (cache ? undefined : texte);
  const suite = reguliers.slice(Math.max(rangRef, 0), Math.max(rangRef, 0) + 6).reverse();

  const etat = vue === "ANNEE" ? { couleur: VERT, libelle: `${pluriel(somme(annee.lignes.map((a) => a.nb)), "paie")} versée${somme(annee.lignes.map((a) => a.nb)) > 1 ? "s" : ""}` }
    : vue === "TOUTES" ? { couleur: BLEU, libelle: plusAnciennes ? `Les ${lots.length} dernières paies` : pluriel(lots.length, "paie") } : etatLot(affiche);
  const montree = vue === "TOUTES" && lotListe ? lotListe : lot || prep, an = montree && montree.fin.slice(0, 4) !== aujourdhui.slice(0, 4) ? ` ${montree.fin.slice(0, 4)}` : "";
  const moisCourant = Number(aujourdhui.slice(5, 7)), anneeFeuillets = Number(aujourdhui.slice(0, 4)) - (moisCourant <= 3 ? 1 : 0);
  const modeDepart = (() => { const l = lots.find((x) => x.statut === "COMPTABILISEE" && x.gens.some((g) => g.modePaiement)); if (!l) return "VIREMENT"; const cheques = l.gens.filter((g) => g.modePaiement === "CHEQUE").length; return cheques > l.gens.filter((g) => g.modePaiement).length / 2 ? "CHEQUE" : "VIREMENT"; })();
  const oublies = (l) => actifs.filter((id) => !l.gens?.some((g) => g.employeId === id)).map((id) => ({ id, nom: personnes[id].nom }));
  const avisIci = avis && (avis.id === null || !paies.some((p) => p.id === avis.id)), apercu = vue === "PAIE" ? !!prep || !!choisie : vue === "TOUTES" ? !!lotListe : !!sonAnnee;

  const vide = (icone, texte) => <div className="vide"><span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={q ? "loupe" : icone} taille={26} couleur="var(--success)" /></span><p>{q ? `Rien ne correspond à « ${recherche.trim()} ».` : texte}</p></div>;
  return (
    <div className={cache ? "pai-cache" : undefined}>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPaie phrase={phrase} ligne={actifs.length ? lignePaie(affiche, { aujourdhui, preparation: resume }) : ["Aucun employé", "à payer", false]} enveloppes={enveloppes} onEnveloppe={(id) => { if (prep) setOuvert(true); else ouvrir(paies.find((p) => p.id === id)); }}>{boutons}</BandeauPaie>
      </div>
      <div ref={liste} className="conteneur-page-large fdt pai" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {avisIci && <p className="fdt-avis" role="status"><Icone nom="crochet" taille={17} />{avis.texte}</p>}
        <div className="factures-cartes">
          <div className="grille">
            <CarteBarres icone="calculatrice" teinte={VERT} titre={passe ? "Dernier net" : traitee ? "Net versé" : "Net à verser"} valeur={montant(reference?.salaireNet)} note={!reference ? "aucune paie encore" : passe ? le : pluriel(comptent.length, "personne")} aide="Voir la paie de chacun" actif={vue === "PAIE"} onClick={() => changerVue("PAIE")}
              barres={gens.length ? gens.map((g) => ({ cle: g.cle, total: g.net, couleur: VERT, titre: titre(`${g.nom} : ${argent(g.net)}`) })) : VIDE} />
            <CarteBarres icone="tendance" teinte={BLEU} titre={reference?.vacances ? "Vacances, brut" : "Salaires bruts"} valeur={montant(reference?.salaireBrut)} note={passe || ecart === null ? le || "aucune paie encore" : Math.abs(ecart) < 0.05 ? "Comme la dernière fois" : <>En {ecart > 0 ? "hausse" : "baisse"} de {String(Math.abs(Math.round(ecart * 10) / 10)).replace(".", ",")}{"\u00a0"}%</>} aide="Voir toutes les paies" actif={vue === "TOUTES"} onClick={() => changerVue("TOUTES")}
              barres={suite.length ? suite.map((l) => ({ cle: l.id, total: l.salaireBrut, couleur: l.id === reference?.id ? BLEU : pale(BLEU), titre: titre(`${dateCourte(l.versement)} : ${argent(l.salaireBrut)}`) })) : VIDE} />
            <CarteBarres icone="etiquette" teinte={AMBRE} titre="Retenues" valeur={montant(reference && retenues(reference))} note={reference?.salaireBrut > 0 ? `${Math.round((retenues(reference) / reference.salaireBrut) * 100)}\u00a0% du brut` : "impôts et cotisations"} aide="Voir l'année de chacun" actif={vue === "ANNEE"} onClick={() => changerVue("ANNEE")}
              barres={reference ? partsSalaire(reference).filter((x) => x.cle !== "net").map((x) => ({ cle: x.cle, total: x.montant, couleur: x.couleur, titre: titre(`${x.nom} : ${argent(x.montant)}`) })) : VIDE} />
            {acces.compta
              ? <CarteBarres icone="banque" teinte={ORANGE} titre="À remettre" valeur={<M>{rond(remises.arc + remises.rq)}</M>} note="ARC et Revenu Québec" aide="Voir les remises à payer" href="/gerant/comptabilite/remise-gouvernementale" barres={[{ cle: "arc", total: remises.arc, couleur: ORANGE, titre: titre(`ARC : ${argent(remises.arc)}`) }, { cle: "rq", total: remises.rq, couleur: ORANGE, titre: titre(`Revenu Québec : ${argent(remises.rq)}`) }]} />
              : <CarteBarres icone="banque" teinte={ORANGE} titre="Ta part d'employeur" valeur={montant(part)} note={passe ? le || "aucune paie encore" : "en plus des salaires"} barres={reference ? lignesEmployeur(reference).map(([nom, m]) => ({ cle: nom, total: m, couleur: ORANGE, titre: titre(`${nom} : ${argent(m)}`) })) : VIDE} />}
          </div>
        </div>

        <div className={`factures-grille bons-grille${apercu ? "" : " sans-apercu"}`}>
          <section className="factures-liste fdt-liste" aria-label="Paie">
            <OutilsPaie
              affiche={vue === "ANNEE" ? { texte: `Année ${annee.annee}`, periode: { debut: `${annee.annee}-01-01`, fin: `${annee.annee}-12-31` } } : { texte: montree ? `${periodeCourte(montree, !!an)}${an}` : "Choisir", periode: montree, versement: montree?.versement }}
              {...{ navigation, etat, vue, annee, lots, prochaine, aujourdhui, remises, reglages, acces, cache }} feuillets={anneeFeuillets} lot={vue === "TOUTES" ? lotListe : lot && leger(lot)}
              onCache={basculerCache} onLot={(id) => voirLot(id)} onNouvelle={nouvelle} onAnnee={changerAnnee} onOublie={() => demander("oublie", vue === "TOUTES" ? lotListe : lot)} onSupprimer={() => demander("supprimer", vue === "TOUTES" ? lotListe : lot)} onCotisations={() => setBoite({ genre: "cotisations" })}
            />
            <SignePaie lignes={signes} />
            <div className={`barre-liste${chercher || recherche ? "" : " repliee"}`}>
              <div className="vues-bons" role="group" aria-label="Affichage">{[["PAIE", "utilisateurs", "Cette paie"], ["TOUTES", "calendrier", "Toutes les paies"], ["ANNEE", "graphique", "L'année"]].map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => changerVue(cle)}><Icone nom={icone} taille={15} />{nom}</button>)}</div>
              <button type="button" className="loupe" aria-label="Chercher" aria-expanded={chercher || !!recherche} onClick={(e) => { const cadre = e.currentTarget.parentElement; if (chercher || recherche) { setChercher(false); setRecherche(""); } else { setChercher(true); requestAnimationFrame(() => cadre.querySelector("input")?.focus()); } }}><Icone nom="loupe" taille={18} /></button>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder={vue === "TOUTES" ? "Date, nom, montant…" : "Nom, à vérifier, montant…"} label="Chercher" />
            </div>
            {vue === "PAIE" && (prep
              ? (lignesTrouvees.length ? <VuePreparer lignes={lignesTrouvees} total={lignes} {...{ personnes, coches }} vacances={prep.vacances} quarts={acces.quarts} onTous={(oui) => setCoches(oui ? lignes.filter((l) => (prep.vacances ? l.solde > 0 : !l.erreur)).map((l) => l.employeId) : [])} onCocher={(id) => setCoches((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))} /> : vide("utilisateurs", "Aucun employé actif."))
              : paiesTrouvees.length ? <VuePaie paies={paiesTrouvees} toutes={paies} lot={lot} choisi={choisie?.id} onChoisir={ouvrir} /> : vide("utilisateurs", "Personne dans cette paie."))}
            {vue === "TOUTES" && (lotsTrouves.length ? <VueToutes lots={lotsTrouves} tous={lots} choisi={lotListe?.id} plusAnciennes={plusAnciennes} onChoisir={(l) => { setChoixLot(l.id); setAvis(null); setOuvert(true); }} /> : vide("calculatrice", "Aucune paie encore."))}
            {vue === "ANNEE" && (anneeTrouvee.length ? <VueAnnee {...{ annee, personnes, aujourdhui }} lignes={anneeTrouvee} choisi={sonAnnee?.employeId} onChoisir={(a) => { setChoixAnnee(a.employeId); setOuvert(true); }} /> : vide("graphique", `Aucune paie versée en ${annee.annee}.`))}
          </section>
          {vue === "PAIE" && prep && <ApercuPreparer v={prep} aujourdhui={aujourdhui} onChange={changerPrep} occupe={calcule} {...{ choisis, lignes, charge, refus, acces, ouvert }} onFermer={() => setOuvert(false)} onCalculer={calculer} />}
          {vue === "PAIE" && choisie && <ApercuPaie key={choisie.id} p={choisie} {...{ lot, acces, nomsRoles }} ouvert={ouvert && dedans} corrigerDepart={corrigerDepart && choisie.id === depart?.id} onFermer={fermer} avis={!avisIci && avis?.id === choisie.id ? avis.texte : null} onFait={fait} onRefaire={refaire} onVoir={(id) => voirLot(id)} />}
          {vue === "TOUTES" && lotListe && <ApercuLot key={lotListe.id} l={lotListe} {...{ personnes, moi, ouvert }} compta={acces.compta} onFermer={fermer} onOuvrir={() => { setOuvert(false); voirLot(lotListe.id); }} onAjouter={() => demander("oublie", lotListe)} onSupprimer={() => demander("supprimer", lotListe)} />}
          {vue === "ANNEE" && sonAnnee && <ApercuAnnee key={sonAnnee.employeId} a={sonAnnee} annee={annee.annee} e={personnes[sonAnnee.employeId]} {...{ acces, nomsRoles, ouvert }} onFermer={fermer} />}
        </div>
      </div>
      {boite?.genre === "traiter" && <BoiteTraiter {...{ lot, paies, checklist, modeDepart }} compta={!!remises} onFermer={() => setBoite(null)} onFait={(texte) => { setOuvert(false); fait(texte); }} onEchec={() => router.refresh()} onPaie={(p) => { setBoite(null); ouvrir(p); }} />}
      {boite?.genre === "oublie" && <BoiteOublie lot={boite.lot} gens={oublies(boite.lot)} onFermer={() => setBoite(null)} onFait={(texte, id) => { if (boite.lot.id === lot?.id) { setVue("PAIE"); if (window.innerWidth < LARGE) setOuvert(true); fait(texte, id); } else fait(texte); }} />}
      {boite?.genre === "supprimer" && <BoiteConfirmer titre="Supprimer cette paie ?" texte={`Celle du ${periodeCourte(boite.lot)}${boite.lot.nb ? `, à ${pluriel(boite.lot.nb, "personne")}` : ""}. Rien n'a encore été versé : tu pourras la recalculer.`} bouton="Supprimer" danger occupe={boite.occupe} erreur={boite.erreur} onFermer={() => setBoite(null)} onOui={supprimer} />}
      {boite?.genre === "cotisations" && <BoiteCotisations reglages={reglages} onFermer={() => setBoite(null)} onFait={(texte) => fait(texte)} />}
    </div>
  );
}
