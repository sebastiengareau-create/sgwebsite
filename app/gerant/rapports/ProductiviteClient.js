"use client";

// Productivité par employés, sur le modèle des Feuilles de temps : en tête, les
// chronomètres de l'équipe (BandeauProductivite.js) et le grand bouton du moment
// — corriger les poinçons oubliés, sinon en ajouter un à l'interne —, quatre
// chiffres et leur semaine (un clic range la liste), le jour et ses commandes
// (OutilsProductivite.js), la journée de chacun ou le travail bon par bon
// (VuesProductivite.js) et, à côté, celle qu'on a choisie (ApercuJour.js). La
// rentabilité sur une période a sa page (rentabilite/). L'œil cache les
// montants, et l'appareil s'en souvient.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { heureDe, texteHeures, texteOubli } from "@/lib/employesVisuel";
import { colorerJour, COULEURS_RATIO, etatJour, fenetreJour, montresJour, nomEtat, ordonnerJour, phraseJour, resumeEquipe } from "@/lib/productiviteVisuel";
import { jourComplet } from "@/lib/quartsVisuel";
import { correspondRecherche } from "@/lib/recherche";
import CarteBarres from "../../components/CarteBarres";
import { Icone } from "../../components/StyleSection";
import ApercuJour from "./ApercuJour";
import BandeauProductivite from "./BandeauProductivite";
import { BoiteHeures, BoiteInterne } from "./BoitesProductivite";
import { BLEU, cacherMontants, enSigne, LARGE, Montant, ORANGE, PAGE, PAGE_RENTABILITE, pourcent, VERT } from "./MorceauxProductivite";
import { BarreJour, BarreVues } from "./OutilsProductivite";
import { Vide, VueBons, VueJournee } from "./VuesProductivite";

const RELIRE_MS = 120000; // tant que quelqu'un est au travail
const ROUGE = "#d64545";

// Ce que montre la page : chargerJour (lib/tableauProductivite.js) ; moi : le nom
// de la personne connectée ; vueDepart, employeDepart : dans l'adresse
export default function ProductiviteClient({ jour, aujourdhui, charge, heures, prevues, taux, personnes: recues, tachesInternes, semaine, acces, nomsRoles, moi, cacheDepart, vueDepart, employeDepart }) {
  const personnes = useMemo(() => colorerJour(recues), [recues]);
  const router = useRouter(), liste = useRef(null), ceJour = jour === aujourdhui;
  const [vue, setVue] = useState(vueDepart), [tri, setTri] = useState(null), [recherche, setRecherche] = useState(""), q = useDeferredValue(recherche).trim();
  const [choix, setChoix] = useState(employeDepart), [ouvert, setOuvert] = useState(!!employeDepart); // ouvert : l'aperçu par-dessus la page (petit écran)
  const [boite, setBoite] = useState(null), [avis, setAvis] = useState(null), [cache, setCache] = useState(cacheDepart); // boite : { genre : interne | heures, p, poincon } ; avis : { id, texte }
  const basculerCache = () => { cacherMontants(!cache); setCache(!cache); };

  const auTravail = personnes.filter((p) => p.auTravail);
  useEffect(() => {
    if (!auTravail.length) return;
    const relire = () => { if (!document.hidden) router.refresh(); };
    const minuterie = setInterval(relire, RELIRE_MS);
    document.addEventListener("visibilitychange", relire);
    return () => { clearInterval(minuterie); document.removeEventListener("visibilitychange", relire); };
  }, [auTravail.length > 0, router]); // eslint-disable-line react-hooks/exhaustive-deps

  const comptes = useMemo(() => personnes.filter((p) => p.compte), [personnes]), r = useMemo(() => resumeEquipe(comptes), [comptes]);
  const contexte = useMemo(() => ({ jour, aujourdhui, heures, nomsRoles, fenetre: fenetreJour(jour, heures, personnes) }), [jour, aujourdhui, heures, nomsRoles, personnes]);
  const ordonnees = useMemo(() => ordonnerJour(personnes, tri), [personnes, tri]);
  const texteDe = (x) => [x.travail, x.bon && `${x.bon.numero} ${x.bon.client || ""} ${x.bon.vehicule || ""}`].filter(Boolean).join(" ");
  const trouvees = !q ? ordonnees : ordonnees.filter((p) => correspondRecherche(q, p.nom, nomsRoles[p.role], nomEtat(etatJour(p), { ceJour }), p.oublis.map((o) => texteOubli(o, aujourdhui).court).join(" "), ...[...p.entrees, ...p.taches].map(texteDe)));
  const filtre = (x, g) => !q || correspondRecherche(q, x.p.nom, texteDe(x), g.bon ? "bon" : "interne"), nbPoincons = comptes.reduce((t, p) => t + p.entrees.length + p.taches.length, 0);
  const affichee = personnes.find((p) => p.id === choix) || trouvees[0] || ordonnees[0] || null;

  function choisir(id) { setChoix(id); setAvis(null); setOuvert(true); }
  const enVue = () => { if (window.innerWidth >= LARGE) liste.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  function fermer() { setOuvert(false); document.getElementById(`prd-${affichee?.id}`)?.focus({ preventScroll: true }); }
  const adresse = (cle) => (cle && cle !== aujourdhui ? `${PAGE}?date=${cle}` : PAGE);
  function changerVue(v) { if (v === "PERIODE") router.push(PAGE_RENTABILITE); else { setVue(v); setAvis(null); window.history.replaceState(null, "", `${adresse(jour)}${v === "BONS" ? `${ceJour ? "?" : "&"}vue=bons` : ""}`); } }
  const allerA = (cle) => router.push(`${adresse(cle)}${vue === "BONS" ? `${cle && cle !== aujourdhui ? "&" : "?"}vue=bons` : ""}`);
  function fait(texte, id) { setBoite(null); setChoix(id); setAvis({ id, texte }); if (window.innerWidth < LARGE) setOuvert(true); router.refresh(); }

  // ---------- En tête ----------
  const oublis = personnes.flatMap((p) => p.oublis), premier = ordonnerJour(personnes).find((p) => p.oublis.length);
  const interne = (p = null, poincon = null) => setBoite({ genre: "interne", p, poincon });
  const Bouton = ({ icone, second, court, children, page, ...reste }) => { const contenu = <>{icone && <Icone nom={icone} taille={17} />}<span className={court ? "complet" : undefined}>{children}</span>{court && <span className="abrege">{court}</span>}</>, classe = `bouton-bandeau${second ? " second" : ""}`; return page ? <Link className={classe} href={page}>{contenu}</Link> : <button type="button" className={classe} {...reste}>{contenu}</button>; };
  const ligne = oublis.length ? <><b>{pluriel(oublis.length, "poinçon")} à vérifier</b>{r.presents > 0 && <>, {texteHeures(r.bons)} sur les bons</>}</> : r.presents ? <><b>{texteHeures(r.bons)} sur les bons</b>, présence à {pourcent(r.ratio)}, marge <b><Montant v={r.marge} plus /></b></> : <>Personne n&apos;a {ceJour ? "encore " : ""}poinçonné{ceJour ? "" : " ce jour-là"}.</>;

  // ---------- Les quatre chiffres : le jour, et les six d'avant ----------
  const jours = semaine.filter((j) => j.ouvert || j.presents > 0 || j.cle === jour), pale = (c) => `color-mix(in srgb, ${c} 45%, var(--surface))`;
  const barres = (valeur, couleur, dit) => jours.map((j) => ({ cle: j.cle, total: Math.max(0, valeur(j) ?? 0), couleur: j.cle === jour ? couleur(j) : pale(couleur(j)), titre: cache && dit === enSigne ? undefined : `${jourComplet(j.cle)} : ${j.presents ? dit(valeur(j)) : "personne"}` }));
  const carte = (cle, aide) => ({ actif: tri === cle, aide: tri === cle ? "Revenir aux groupes" : aide, onClick: () => { setVue("JOUR"); setTri(tri === cle ? null : cle); } });
  const ratio = COULEURS_RATIO[r.niveau];

  return (
    <div className={cache ? "pai-cache" : undefined}>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauProductivite titre="Productivité par employés" montres={montresJour(personnes)} charge={charge} phrase={phraseJour({ jour, aujourdhui, resume: r, nbTravail: auTravail.length, oublis: oublis.length })} ligne={ligne} onMontre={(id) => { choisir(id); enVue(); }}>
          {premier && <Bouton icone="alerte" court="Corriger" onClick={() => { choisir(premier.id); enVue(); }}>Corriger {oublis.length > 1 ? `${oublis.length} poinçons` : "un poinçon"}</Bouton>}
          <Bouton icone="plus" second={!!premier} court="Interne" onClick={() => interne()}>Poinçon interne</Bouton>
          {!premier && acces.rentabilite && <Bouton icone="balance" second page={PAGE_RENTABILITE}>Rentabilité</Bouton>}
        </BandeauProductivite>
      </div>
      <div ref={liste} className="conteneur-page-large fdt pai prd" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        <div className="factures-cartes">
          <div className="grille">
            <CarteBarres icone="monnaie" teinte={VERT} titre="Revenu" valeur={<Montant v={r.revenu} />} note={r.bons > 0.005 ? `${texteHeures(r.bons)} sur les bons` : "rien sur les bons"} barres={barres((j) => j.revenu, () => VERT, enSigne)} {...carte("REVENU", "Ranger par revenu")} />
            <CarteBarres icone="horloge" teinte={ORANGE} titre="Coût" valeur={<Montant v={r.cout} />} note={r.internes > 0.005 ? `dont ${texteHeures(r.internes)} à l'interne` : `${texteHeures(r.payees)} payées`} barres={barres((j) => j.cout, () => ORANGE, enSigne)} {...carte("COUT", "Ranger par coût")} />
            <CarteBarres icone="balance" teinte={r.marge < 0 ? ROUGE : BLEU} titre="Marge" valeur={<Montant v={r.marge} />} note={r.margePct === null ? "pas de revenu" : `${pourcent(r.margePct)} du revenu`} barres={barres((j) => j.marge, (j) => (j.marge < 0 ? ROUGE : BLEU), enSigne)} {...carte("MARGE", "Ranger par marge")} />
            <CarteBarres icone="tendance" teinte={ratio} titre="Présence" valeur={pourcent(r.ratio)} note={r.nonPoinconne > 0.02 ? `${texteHeures(r.nonPoinconne)} sans poinçon` : r.presents ? "tout est poinçonné" : "personne au poste"} barres={barres((j) => j.ratio, (j) => COULEURS_RATIO[j.niveau], pourcent)} {...carte("PRESENCE", "Ranger par présence")} />
          </div>
        </div>

        <div className={`factures-grille bons-grille${affichee ? "" : " sans-apercu"}`}>
          <section className="factures-liste fdt-liste" aria-label="La journée">
            <BarreJour {...{ jour, aujourdhui, heures, cache }} rentabilite={acces.rentabilite} onCache={basculerCache} onJour={allerA} onInterne={() => interne()} />
            <BarreVues {...{ vue, recherche }} rentabilite={acces.rentabilite} onVue={changerVue} onRecherche={setRecherche} indice="Nom, bon, client, tâche…" />
            {vue === "JOUR" ? (trouvees.length ? <VueJournee personnes={trouvees} {...{ tri, contexte }} choisi={affichee?.id} onChoisir={choisir} /> : <Vide icone={q ? "loupe" : "utilisateurs"}>{q ? `Rien ne correspond à « ${recherche.trim()} ».` : "Aucun mécanicien pour l'instant."}</Vide>)
              : nbPoincons && (!q || trouvees.length) ? <VueBons personnes={personnes} {...{ filtre, taux }} choisi={affichee?.id} onChoisir={choisir} /> : <Vide icone={q ? "loupe" : "outils"}>{q ? `Rien ne correspond à « ${recherche.trim()} ».` : `Personne n'a ${ceJour ? "encore " : ""}poinçonné ${ceJour ? "aujourd'hui" : "ce jour-là"}.`}</Vide>}
            {ceJour && auTravail.length > 0 && <p className="note">Les poinçons en marche comptent jusqu&apos;à {heureDe(charge)}, et la journée de chacun aussi.</p>}
          </section>
          {affichee && <ApercuJour key={`${affichee.id}${affichee.oublis[0]?.id || ""}`} p={affichee} {...{ taux, contexte, acces, moi, ouvert }} onFermer={fermer} avis={avis?.id === affichee.id ? avis.texte : null} onFait={(texte) => fait(texte, affichee.id)} onInterne={(poincon) => interne(affichee, poincon)} onHeures={() => setBoite({ genre: "heures", p: affichee })} />}
        </div>
      </div>
      {boite?.genre === "interne" && <BoiteInterne p={boite.p} poincon={boite.poincon} personnes={[...comptes].sort((a, b) => a.nom.localeCompare(b.nom, "fr"))} taches={tachesInternes} jour={jour} temps={{ heures, aujourdhui, maintenant: charge }} coutHoraire={taux.cout} parametres={acces.rentabilite} onFermer={() => setBoite(null)} onFait={fait} />}
      {boite?.genre === "heures" && <BoiteHeures p={boite.p} {...{ jour, prevues }} coutHoraire={taux.cout} onFermer={() => setBoite(null)} onFait={fait} />}
    </div>
  );
}
