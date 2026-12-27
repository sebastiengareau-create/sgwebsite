"use client";

// Comptabilité, sur le modèle de la Paie : en tête, les piles de pièces des six
// derniers mois (BandeauCompta.js) et le geste le plus pressant ; quatre
// chiffres ; les commandes (OutilsCompta.js) ; quatre vues (VuesCompta.js : ce
// qu'il y a à faire, les résultats de chaque mois, les comptes, les écritures)
// et, à côté, ce qu'on a choisi (ApercuBanque.js, ApercusAFaire.js,
// ApercusCompta.js). Les décisions se prennent dans des boîtes
// (BoitesCompta.js). L'œil cache les montants, et l'appareil s'en souvient ;
// l'adresse suit ce qu'on regarde, pour y revenir.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import {
  adresseCompta, CONSEILS_MOIS_COMPTA, decalerCleMois, departCompta, equilibre, ETATS_MOIS, finDeMois, jourAbrege, jourEcrit, ligneCompta, NOMS_MOIS, nomMois, phraseCompta, pilesDesMois, rond, soldesAu, sourceEcriture, texteEcriture, titreMois,
} from "@/lib/comptaVisuel";
import { argent } from "@/lib/format";
import { correspondRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import { Icone } from "../../components/StyleSection";
import { AMBRE, BLEU, GRIS, M, ORANGE, ROUGE, VERT } from "../paie/MorceauxPaie";
import ApercuBanque from "./ApercuBanque";
import { ApercuClients, ApercuConcilier, ApercuEchues, ApercuFermeture, ApercuRemise } from "./ApercusAFaire";
import { ApercuCompte, ApercuEcriture, ApercuMois } from "./ApercusCompta";
import BandeauCompta from "./BandeauCompta";
import { BoiteCompte, BoiteFermer, BoiteFrequence, BoiteModifier, BoiteReconnues, BoiteSupprimerEcriture } from "./BoitesCompta";
import { enSigne, Montant, useChargement } from "./MorceauxCompta";
import OutilsCompta from "./OutilsCompta";
import { GENRES, VueAFaire, VueComptes, VueEcritures, VueMois } from "./VuesCompta";

const PAGE = "/gerant/comptabilite";
const LARGE = 1280; // px : l'aperçu est à côté de la liste
const VIDE = [{ cle: "vide", total: 0 }];
const VUES = [["AFAIRE", "liste", "À faire"], ["MOIS", "graphique", "Résultats"], ["COMPTES", "livre", "Comptes"], ["ECRITURES", "crayon", "Écritures"]];
const A_RECEVOIR = ["1100", "1150", "1160"], A_PAYER = "2100"; // clients, loyers, charges communes ; fournisseurs
const pale = (c) => `color-mix(in srgb, ${c} 45%, var(--surface))`, somme = (l) => l.reduce((t, x) => t + x, 0);

// Ce que montre la page : lib/tableauCompta.js. cacheDepart : les montants
// cachés la dernière fois
export default function ComptaClient({ aujourdhui, comptes, mois, periodes, banques, remises, frequences, echues, clients, nbDues, etapes, ages, transactions, classer, comptesRemise, prevision, liste, acces, cacheDepart }) {
  const router = useRouter(), cadre = useRef(null), courant = aujourdhui.slice(0, 7);
  const params = useSearchParams(), [depart] = useState(() => departCompta(params)); // l'adresse, pas ce que le serveur en a vu : au retour, la page vient de la mémoire
  const [vue, setVue] = useState(depart.vue), [recherche, setRecherche] = useState(""), [chercher, setChercher] = useState(false), q = useDeferredValue(recherche).trim();
  const [cache, setCache] = useState(cacheDepart), [avis, setAvis] = useState(null), [boite, setBoite] = useState(null), [ouvert, setOuvert] = useState(depart.precis); // avis : { texte, annuler, cle } ; ouvert : l'aperçu, par-dessus la page (petit écran)
  const [version, setVersion] = useState(0); // change quand on a touché aux livres
  function basculerCache() { document.cookie = `compta_cache=${cache ? 0 : 1}; path=${PAGE}; max-age=31536000; samesite=lax`; setCache(!cache); }

  // ---------- Ce qui est choisi dans chaque vue ----------
  const parCle = Object.fromEntries(mois.map((m) => [m.cle, m])), premier = mois[0].cle, dernier = mois.at(-1).cle, borner = (cle) => (cle < premier ? premier : cle > dernier ? dernier : cle);
  const passe = parCle[decalerCleMois(courant, -1)], moisDepart = parCle[depart.mois]?.cle, anneeDepart = depart.annee !== courant.slice(0, 4) && mois.filter((x) => x.cle.startsWith(`${depart.annee}-`)).at(-1)?.cle;
  const [aFaire, setAFaire] = useState(depart.voir), item = liste.find((a) => a.cle === aFaire) || liste[0] || null;
  const [cleMois, setCleMois] = useState(moisDepart || anneeDepart || (passe && (passe.nb || passe.revenus || passe.depenses) ? passe.cle : courant)), m = parCle[cleMois] || parCle[courant], annee = Number(m.cle.slice(0, 4));
  const [fin, setFin] = useState(depart.vue === "COMPTES" && moisDepart ? moisDepart : courant); // les comptes à la fin de ce mois
  const banque = banques.find((b) => b.categorie === "BANQUE") || banques[0], [numero, setNumero] = useState(comptes.some((c) => c.numero === depart.compte) ? depart.compte : banque?.numero || comptes[0]?.numero), compte = comptes.find((c) => c.numero === numero) || null;
  const [moisEcritures, setMoisEcritures] = useState(moisDepart || (parCle[courant].nb || !passe?.nb ? courant : passe.cle)), [idEcriture, setIdEcriture] = useState(depart.ecriture);
  const { donnees, erreur: erreurEcritures } = useChargement(vue === "ECRITURES" ? `/api/comptabilite/ecritures?mois=${moisEcritures}` : null, version), ecritures = donnees?.ecritures || null, ecriture = ecritures?.find((e) => e.id === idEcriture) || ecritures?.[0] || null;

  const soldes = useMemo(() => soldesAu(comptes, courant), [comptes, courant]), soldesFin = useMemo(() => soldesAu(comptes, fin), [comptes, fin]), balance = useMemo(() => equilibre(comptes, fin), [comptes, fin]), parNumero = useMemo(() => Object.fromEntries(comptes.map((c) => [c.numero, c])), [comptes]);
  const annees = [...new Set(mois.map((x) => Number(x.cle.slice(0, 4))))].reverse(), moisAnnee = mois.filter((x) => x.cle.startsWith(`${annee}-`));

  // Relire les livres après un geste ; attente : les nouveaux chiffres ne sont pas encore là
  const attente = useRef(false);
  useEffect(() => { attente.current = false; }, [comptes]);
  const relire = () => { attente.current = true; setVersion((v) => v + 1); router.refresh(); };

  // L'adresse suit, sans recharger : le bouton « Retour » ramène au même endroit
  useEffect(() => {
    const texte = adresseCompta({ vue, ouvert, voir: aFaire, mois: { MOIS: m.cle, COMPTES: fin === courant ? null : fin, ECRITURES: moisEcritures }[vue], annee, compte: numero, ecriture: idEcriture }), adresse = texte ? `${PAGE}?${texte}` : PAGE;
    if (adresse === window.location.pathname + window.location.search) return;
    window.history.replaceState(null, "", adresse);
    if (attente.current) router.refresh(); // Next abandonne la relecture en route quand l'adresse change : on la redemande
  }, [vue, ouvert, aFaire, m.cle, annee, numero, fin, courant, moisEcritures, idEcriture, router]);

  // ---------- Ouvrir, fermer, dire ce qui est fait ----------
  const montrer = () => { setAvis(null); setOuvert(true); };
  const enVue = () => { if (window.innerWidth >= LARGE && cadre.current?.getBoundingClientRect().top > window.innerHeight * 0.6) cadre.current.scrollIntoView({ behavior: "smooth", block: "start" }); };
  function changerVue(v) { setVue(v); setOuvert(false); setAvis(null); }
  const voirAFaire = (cle) => { setVue("AFAIRE"); setAFaire(cle); montrer(); }, versAFaire = (cle) => { voirAFaire(cle); enVue(); };
  const voirMois = (cle) => { setVue("MOIS"); setCleMois(cle); montrer(); };
  const voirCompte = (no) => { setVue("COMPTES"); setNumero(no); montrer(); };
  const voirEcritures = (cle, id = null) => { setVue("ECRITURES"); setRecherche(""); setMoisEcritures(borner(cle)); setIdEcriture(id); setAvis(null); setOuvert(!!id); };
  const cible = { AFAIRE: item?.cle, MOIS: m.cle, COMPTES: compte?.numero, ECRITURES: ecriture?.id }[vue], fermer = () => { setOuvert(false); document.getElementById(`cpt-${cible}`)?.focus({ preventScroll: true }); };
  const [annule, setAnnule] = useState(false);
  function fait(texte, plus = {}) { setBoite(null); setAvis({ texte, cle: vue === "ECRITURES" ? "haut" : cible, ...plus }); relire(); }
  async function annuler() {
    setAnnule(true);
    try { await avis.annuler(); setAvis({ texte: "C'est annulé.", cle: avis.cle }); relire(); } catch (err) { setAvis({ texte: err.message, cle: avis.cle, refus: true }); }
    setAnnule(false);
  }
  const texteAvis = avis && <>{avis.texte}{avis.annuler && <> <button type="button" className="cpt-annuler" disabled={annule} onClick={annuler}>{annule ? "Un instant…" : "Annuler"}</button></>}</>, avisIci = avis && !avis.refus && avis.cle === cible ? texteAvis : null;
  const enHaut = useRef(null), avisEnHaut = avis && !avisIci;
  useEffect(() => { if (avisEnHaut) enHaut.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [avisEnHaut]);
  const fermerMois = (x, l) => setBoite({ genre: "fermer", m: x, etapes: l });

  // ---------- La recherche ----------
  const fiche = (n) => parNumero[n]?.nom, montantsDe = (...l) => l.filter(Boolean).map((v) => argent(Math.abs(v))).join(" ");
  const trouves = {
    AFAIRE: () => liste.filter((a) => correspondRecherche(q, a.titre, a.sous, a.delai.gras, a.delai.reste, a.montant && argent(a.montant))),
    MOIS: () => moisAnnee.filter((x) => correspondRecherche(q, titreMois(x.cle), ETATS_MOIS[x.etat].nom, montantsDe(x.revenus, x.depenses, x.benefice), x.benefice < 0 && "perte", Object.keys(x.montants).map(fiche).join(" "))),
    COMPTES: () => comptes.filter((c) => correspondRecherche(q, c.numero, c.nom, GENRES.find(([g]) => g === c.type)[1], montantsDe(soldesFin[c.numero]), c.type === "DEPENSE" && (c.typeCharge === "VARIABLE" ? "variable" : "fixe"))),
    ECRITURES: () => (ecritures || []).filter((e) => correspondRecherche(q, e.numero, texteEcriture(e.description), e.reference, sourceEcriture(e.source).nom, jourEcrit(e.date), argent(e.total), e.creePar, e.lignes.map((l) => `${l.numero} ${l.nom} ${montantsDe(l.debit, l.credit)}`).join(" "))),
  }, montres = q ? trouves[vue]() : { AFAIRE: liste, MOIS: moisAnnee, COMPTES: comptes, ECRITURES: ecritures || [] }[vue];

  // ---------- En tête ----------
  const Bouton = ({ icone, second, children, page, ...reste }) => { const contenu = <><Icone nom={icone} taille={18} /><span>{children}</span></>, classe = `bouton-bandeau${second ? " second" : ""}`; return page ? <Link className={classe} href={page}>{contenu}</Link> : <button type="button" className={classe} {...reste}>{contenu}</button>; };
  const presse = liste.find((a) => a.genre === "remise" && a.groupe !== "TARD"), enRetard = liste.find((a) => a.genre === "echues"), aClasser = liste.find((a) => a.genre === "banque"), aConcilier = liste.find((a) => a.genre === "concilier"), aFermer = liste.find((a) => a.genre === "fermeture");
  const gestes = [
    presse && { icone: "banque", texte: "Remises à payer", cle: presse.cle }, !presse && enRetard && { icone: "document", texte: "Factures échues", cle: "echues" }, aClasser && { icone: "echange", texte: `Classer (${aClasser.n})`, cle: aClasser.cle },
    aConcilier && { icone: "liste", texte: "Concilier", cle: aConcilier.cle }, aFermer && { icone: "cadenas", texte: `Fermer ${nomMois(aFermer.mois)}`, cle: aFermer.cle },
    { icone: "document", texte: "Relevé", page: `${PAGE}/transactions-bancaires` }, { icone: "crayon", texte: "Écriture", page: `${PAGE}/ecriture-manuelle` },
  ].filter(Boolean).slice(0, 2);
  const six = mois.filter((x) => x.cle <= courant).slice(-6), resteEtapes = aFermer ? (etapes[aFermer.mois]?.length ? etapes[aFermer.mois].filter((e) => !e.ok).length : null) : null;

  // ---------- Les quatre chiffres ----------
  const titre = (texte) => (cache ? undefined : texte), enBanque = banques.filter((b) => b.categorie !== "CARTE_CREDIT"), derniere = enBanque.map((b) => b.derniere).filter(Boolean).sort().at(-1);
  const soldesMois = useMemo(() => six.map((x) => ({ cle: x.cle, soldes: x.cle === courant ? soldes : soldesAu(comptes, x.cle) })), [comptes, courant]); // eslint-disable-line react-hooks/exhaustive-deps
  const banqueA = (s) => somme(enBanque.map((b) => s[b.numero] || 0)), actuel = parCle[courant], prec = passe && (passe.revenus || passe.depenses) ? passe : null;
  const recevoir = A_RECEVOIR.map((n) => [n, soldes[n] || 0]).filter(([, v]) => v > 0.005), totalRecevoir = somme(A_RECEVOIR.map((n) => soldes[n] || 0)), tard = somme(clients.map((c) => c.montant));
  const fournisseurs = Math.max(0, soldes[A_PAYER] || 0), remise = (...cles) => somme(remises.filter((r) => cles.includes(r.cle)).map((r) => r.total)), retenues = remise("retenues", "normes", "reer", "autres"), taxes = remise("taxes");
  const signeBenef = actuel.benefice < 0 ? "Perte" : "Bénéfice", versRecevoir = clients.length ? { onClick: () => versAFaire("clients") } : acces.operations && nbDues ? { href: "/secretaire/factures?vue=impayees" } : { onClick: () => voirCompte(recevoir[0]?.[0] || "1100") };

  // ---------- Les commandes de la vue ----------
  const allerMois = (cle, changer) => ({ avant: cle > premier ? () => changer(decalerCleMois(cle, -1)) : null, apres: cle < dernier ? () => changer(decalerCleMois(cle, 1)) : null });
  const rang = annees.indexOf(annee), changerAnnee = (a) => { const deux = mois.filter((x) => x.cle.startsWith(`${a}-`)); setOuvert(false); setCleMois((deux.find((x) => x.cle.slice(5) === m.cle.slice(5)) || deux.at(-1)).cle); };
  const gauche = {
    AFAIRE: { genre: "banques", icone: "banque", texte: banques.length > 1 ? "Mes comptes de banque" : banque?.nom || "Banque" },
    MOIS: { genre: "annee", icone: "calendrier", texte: `Année ${annee}`, valeur: annee, avant: annees[rang + 1] ? () => changerAnnee(annees[rang + 1]) : null, apres: annees[rang - 1] ? () => changerAnnee(annees[rang - 1]) : null },
    COMPTES: { genre: "mois", icone: "calendrier", texte: fin === courant ? "Aujourd'hui" : `Au ${jourAbrege(finDeMois(fin))} ${fin.slice(0, 4)}`, valeur: fin, min: premier, max: dernier, ...allerMois(fin, setFin) },
    ECRITURES: { genre: "mois", icone: "calendrier", texte: titreMois(moisEcritures), valeur: moisEcritures, min: premier, max: dernier, ...allerMois(moisEcritures, (cle) => voirEcritures(cle)) },
  }[vue];
  const nbClasser = somme(banques.map((b) => b.aClasser)), releve = banques.map((b) => b.releve).filter(Boolean).sort().at(-1), ouverts = moisAnnee.filter((x) => ["A_FERMER", "VERROUILLE"].includes(x.etat)).length, nbComptes = comptes.filter((c) => c.actif).length;
  const etat = {
    AFAIRE: nbClasser ? { couleur: AMBRE, libelle: `${pluriel(nbClasser, "transaction")} à classer` } : releve ? { couleur: VERT, libelle: `Banque à jour au ${jourAbrege(releve)}` } : { couleur: GRIS, libelle: "Aucun relevé importé" },
    MOIS: ouverts ? { couleur: AMBRE, libelle: `${ouverts} mois à fermer` } : { couleur: VERT, libelle: moisAnnee.some((x) => x.etat === "FERME") ? "Tout est fermé" : "Aucun mois à fermer" },
    COMPTES: { couleur: balance.juste ? VERT : ROUGE, libelle: pluriel(nbComptes, "compte") },
    ECRITURES: { couleur: parCle[moisEcritures].etat === "FERME" ? VERT : BLEU, libelle: parCle[moisEcritures].etat === "FERME" ? "Mois fermé" : pluriel(ecritures ? ecritures.length : parCle[moisEcritures].nb, "écriture") },
  }[vue];

  const conseil = { ...CONSEILS_MOIS_COMPTA[Number(courant.slice(5)) - 1], mois: NOMS_MOIS[Number(courant.slice(5)) - 1] }, commun = { ouvert: ouvert && (vue !== "AFAIRE" || !aFaire || item?.cle === aFaire), onFermer: fermer, avis: avisIci }; // une chose réglée quitte la liste : la suivante ne s'ouvre pas à sa place
  const points = compte && six.map((x, i) => ({ cle: x.cle, v: ["REVENU", "DEPENSE"].includes(compte.type) ? compte.flux[x.cle] || 0 : soldesMois[i].soldes[compte.numero] || 0 }));
  const laBanque = (id) => banques.find((b) => b.id === id), apercu = { AFAIRE: !!item, MOIS: true, COMPTES: !!compte, ECRITURES: !!ecriture }[vue];
  const vide = (icone, texte, plus) => <div className="vide"><span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={q ? "loupe" : icone} taille={26} couleur="var(--success)" /></span><p>{q ? `Rien ne correspond à « ${recherche.trim()} ».` : texte}</p>{plus}</div>;
  return (
    <div className={cache ? "pai-cache" : undefined}>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauCompta piles={pilesDesMois(six)} atelier={acces.inventaire} phrase={phraseCompta({ mois, liste, aujourdhui })} ligne={ligneCompta(liste)} onMois={(cle) => { voirMois(cle); enVue(); }} {...{ courant, cache }}>
          {gestes.map((g, i) => <Bouton key={g.texte} icone={g.icone} second={i > 0} {...(g.page ? { page: g.page } : { onClick: () => versAFaire(g.cle) })}>{g.texte}</Bouton>)}
        </BandeauCompta>
      </div>
      <div ref={cadre} className="conteneur-page-large fdt pai cpt" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {avisEnHaut && <p ref={enHaut} style={{ scrollMarginTop: 76 }} className={`fdt-avis${avis.refus ? " refus" : ""}`} role={avis.refus ? "alert" : "status"}><Icone nom={avis.refus ? "alerte" : "crochet"} taille={17} /><span>{texteAvis}</span></p>}
        <div className="factures-cartes">
          <div className="grille">
            <CarteBarres icone="banque" teinte={BLEU} titre="En banque" valeur={<Montant v={banqueA(soldes)} arrondi />} note={derniere ? `Concilié au ${jourAbrege(derniere)}` : "Jamais concilié"} aide="Voir le compte de banque" actif={vue === "COMPTES" && enBanque.some((b) => b.numero === compte?.numero)} onClick={() => banque && voirCompte(banque.numero)}
              barres={soldesMois.map((x) => ({ cle: x.cle, total: banqueA(x.soldes), couleur: x.cle === courant ? BLEU : pale(BLEU), titre: titre(`${titreMois(x.cle)} : ${argent(banqueA(x.soldes))}`) }))} />
            <CarteBarres icone="tendance" teinte={actuel.benefice < 0 ? ROUGE : VERT} titre={`${signeBenef} de ${nomMois(courant)}`.replace(/de (?=[aào])/, "d'")} valeur={<Montant v={Math.abs(actuel.benefice)} arrondi />} note={prec ? <>{nomMois(prec.cle)[0].toUpperCase()}{nomMois(prec.cle).slice(1)} : <Montant v={prec.benefice} arrondi plus /></> : "jusqu'ici"} aide="Voir les résultats de chaque mois" actif={vue === "MOIS"} onClick={() => { voirMois(courant); setOuvert(false); }}
              barres={six.map((x) => ({ cle: x.cle, total: Math.abs(x.benefice), couleur: x.benefice < 0 ? ROUGE : x.cle === courant ? VERT : pale(VERT), titre: titre(`${titreMois(x.cle)} : ${enSigne(x.benefice, { plus: true })}`) }))} />
            <CarteBarres icone="document" teinte={AMBRE} titre="À recevoir" valeur={<Montant v={totalRecevoir} arrondi />} note={tard > 0 ? <>Plus de 30 jours : <M>{rond(tard)}</M></> : nbDues ? pluriel(nbDues, "facture") : totalRecevoir > 0.5 ? "aux livres" : "tout est payé"} aide="Voir ce que les clients doivent" {...versRecevoir}
              barres={nbDues ? ages.map(([nom, v], i) => ({ cle: nom, total: v, couleur: i ? ROUGE : AMBRE, titre: titre(`${nom} : ${argent(v)}`) })) : recevoir.length ? recevoir.map(([n, v]) => ({ cle: n, total: v, couleur: AMBRE, titre: titre(`${fiche(n)} : ${argent(v)}`) })) : VIDE} />
            <CarteBarres icone="boite" teinte={ORANGE} titre="À payer" valeur={<Montant v={fournisseurs + retenues + taxes} arrondi />} note={retenues + taxes > 0 ? <>Gouvernements : <M>{rond(retenues + taxes - remise("reer", "autres"))}</M></> : "aux fournisseurs"} aide="Voir ce que tu dois" {...(remises.length ? { onClick: () => versAFaire(presse?.cle || remises[0].cle) } : acces.fournisseurs ? { href: `${PAGE}/comptes-a-payer` } : { onClick: () => voirCompte(A_PAYER) })}
              barres={[["Fournisseurs", fournisseurs], ["Retenues sur la paie", retenues], ["TPS et TVQ", taxes]].map(([nom, v]) => ({ cle: nom, total: v, couleur: ORANGE, titre: titre(`${nom} : ${argent(v)}`) }))} />
          </div>
        </div>

        <div className={`factures-grille bons-grille${apercu ? "" : " sans-apercu"}`}>
          <section className="factures-liste fdt-liste" aria-label="Comptabilité">
            <OutilsCompta {...{ gauche, etat, banques, soldes, annees, resteEtapes, cache }} remises={remises.length} aFermer={aFermer?.mois} onCache={basculerCache} onAnnee={changerAnnee} onMois={(cle) => (vue === "COMPTES" ? setFin(cle) : voirEcritures(cle))}
              onFermeture={aFermer && (() => voirAFaire(aFermer.cle))} onRemises={remises.length ? () => voirAFaire(presse?.cle || remises[0].cle) : null} onCompte={() => setBoite({ genre: "compte" })} />
            <div className={`barre-liste${chercher || recherche ? "" : " repliee"}`}>
              <div className="vues-bons" role="group" aria-label="Affichage">{VUES.map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => changerVue(cle)}><Icone nom={icone} taille={15} />{nom}</button>)}</div>
              <button type="button" className="loupe" aria-label="Chercher" aria-expanded={chercher || !!recherche} onClick={(e) => { const barre = e.currentTarget.parentElement; if (chercher || recherche) { setChercher(false); setRecherche(""); } else { setChercher(true); requestAnimationFrame(() => barre.querySelector("input")?.focus()); } }}><Icone nom="loupe" taille={18} /></button>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder={vue === "ECRITURES" ? "Client, compte, montant…" : vue === "MOIS" ? "Mois, compte, montant…" : "Compte, nom, montant…"} label="Chercher" />
            </div>
            {vue === "AFAIRE" && (montres.length || !q ? <VueAFaire liste={montres} choisi={item?.cle} onChoisir={voirAFaire} filtre={!!q} {...{ prevision, conseil }} /> : vide())}
            {vue === "MOIS" && (montres.length ? <VueMois mois={montres} tous={moisAnnee} annee={annee} choisi={m.cle} onChoisir={voirMois} /> : vide())}
            {vue === "COMPTES" && (montres.length ? <VueComptes comptes={montres} soldes={soldesFin} balance={balance} complet={!q} choisi={compte?.numero} onChoisir={voirCompte} onResultats={() => { voirMois(borner(fin)); setOuvert(false); }} /> : vide("livre", "Aucun compte."))}
            {vue === "ECRITURES" && (erreurEcritures ? vide("alerte", erreurEcritures) : !ecritures ? <p className="cpt-attente">Les écritures arrivent…</p> : montres.length ? <VueEcritures key={`${moisEcritures} ${q}`} ecritures={montres} choisi={ecriture?.id} onChoisir={(id) => { setIdEcriture(id); montrer(); }} />
              : vide("livre", `Aucune écriture en ${titreMois(moisEcritures).toLowerCase()}.`, q && <p className="cpt-ailleurs">En {titreMois(moisEcritures).toLowerCase()}. <Link href={`${PAGE}/journal`}>Voir tout le journal</Link></p>))}
          </section>
          {vue === "AFAIRE" && item?.genre === "banque" && <ApercuBanque key={item.cle} banque={laBanque(item.compte)} transactions={transactions.filter((t) => t.compte === item.compte)} classer={classer} autres={banques.filter((b) => b.id !== item.compte)} {...commun} onFait={fait} onReconnues={(l) => setBoite({ genre: "reconnues", transactions: l })} />}
          {vue === "AFAIRE" && item?.genre === "remise" && (() => { const r = remises.find((x) => x.cle === item.cle); return <ApercuRemise key={`${item.cle} ${r.total}`} r={r} delai={item.delai} comptes={comptesRemise} frequence={frequences[item.cle]} {...{ aujourdhui, acces }} {...commun} onFait={fait} onFrequence={(genre, valeur) => setBoite({ genre: "frequence", quoi: genre, valeur })} />; })()}
          {vue === "AFAIRE" && item?.genre === "echues" && <ApercuEchues echues={echues} total={fournisseurs} acces={acces} {...commun} />}
          {vue === "AFAIRE" && item?.genre === "clients" && <ApercuClients clients={clients} total={somme(ages.map(([, v]) => v))} acces={acces} {...commun} />}
          {vue === "AFAIRE" && item?.genre === "concilier" && (() => { const b = laBanque(item.compte); return <ApercuConcilier key={b.id} banque={b} solde={soldes[b.numero] || 0} soldeFin={soldesAu(comptes, decalerCleMois(courant, -1))[b.numero] || 0} aujourdhui={aujourdhui} {...commun} />; })()}
          {vue === "AFAIRE" && item?.genre === "fermeture" && <ApercuFermeture key={item.mois} m={parCle[item.mois]} deja={etapes} {...{ banques, version }} {...commun} onFermerMois={fermerMois} onMois={voirMois} onEcritures={(cle) => voirEcritures(cle)} />}
          {vue === "MOIS" && <ApercuMois key={m.cle} m={m} mois={mois} noms={parNumero} periode={periodes[m.cle]} deja={etapes} {...{ banques, version, aujourdhui }} {...commun} onFermerMois={fermerMois} onEcritures={(cle) => voirEcritures(cle)} />}
          {vue === "COMPTES" && compte && <ApercuCompte key={compte.id} c={compte} solde={soldesFin[compte.numero]} points={points} quand={["REVENU", "DEPENSE"].includes(compte.type) ? `depuis le 1er janvier${fin === courant ? "" : `, au ${jourAbrege(finDeMois(fin))}`}` : fin === courant ? "aujourd'hui" : `au ${jourEcrit(finDeMois(fin))}`} banque={banques.find((b) => b.numero === compte.numero)} peutRenommer={acces.renommer} {...{ courant, version }} {...commun} onFait={fait} onModifier={(c) => setBoite({ genre: "modifier", c })} onEcriture={(e) => voirEcritures(e.date.slice(0, 7), e.id)} />}
          {vue === "ECRITURES" && ecriture && <ApercuEcriture key={ecriture.id} e={ecriture} ferme={parCle[moisEcritures].etat === "FERME"} {...commun} onCompte={voirCompte} onSupprimer={(e) => setBoite({ genre: "supprimer", e })} />}
        </div>
      </div>
      {boite?.genre === "reconnues" && <BoiteReconnues transactions={boite.transactions} onFermer={() => setBoite(null)} onFait={fait} />}
      {boite?.genre === "fermer" && <BoiteFermer m={boite.m} etapes={boite.etapes} onFermer={() => setBoite(null)} onFait={fait} />}
      {boite?.genre === "compte" && <BoiteCompte onFermer={() => setBoite(null)} onFait={(texte, no) => { fait(texte, { cle: no }); setVue("COMPTES"); setNumero(no); setOuvert(true); }} />}
      {boite?.genre === "modifier" && <BoiteModifier c={boite.c} peutRenommer={acces.renommer} onFermer={() => setBoite(null)} onFait={fait} />}
      {boite?.genre === "frequence" && <BoiteFrequence genre={boite.quoi} valeur={boite.valeur} onFermer={() => setBoite(null)} onFait={fait} />}
      {boite?.genre === "supprimer" && <BoiteSupprimerEcriture e={boite.e} onFermer={() => setBoite(null)} onFait={(texte) => { setIdEcriture(null); setOuvert(false); fait(texte); }} />}
    </div>
  );
}
