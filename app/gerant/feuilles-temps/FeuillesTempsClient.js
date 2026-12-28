"use client";

// Feuilles de temps (module Pointage de quart, lib/quarts.js), sur le modèle
// des Employés : en tête, les feuilles de l'équipe sur un bureau
// (BandeauFeuilles.js) et le grand bouton du moment — corriger, puis approuver,
// puis faire la paie, ou la voir —, quatre chiffres, la période et ses commandes
// (OutilsFeuilles.js), le signe de la paie (SignePaie.js), les feuilles de trois façons (VuesFeuilles.js) et, à
// côté, celle qu'on a choisie (ApercuFeuille.js). Les pointages se corrigent
// dans une boîte (FormulairePointage.js).

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { texteHeures } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import {
  ETATS_FEUILLE as ETATS, caseDuJour, correctionEnClair, etatFeuille, etatPeriode, heuresDuJourAPayer, jourComplet, ordonnerFeuilles, paieEnClair, partDuTravail, phraseFeuilles, problemesFeuille,
  semainesMontrees, signerFeuilles, totauxFeuilles,
} from "@/lib/quartsVisuel";
import { correspondRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import { Icone } from "../../components/StyleSection";
import { envoyer } from "../employes/SortieOubliee";
import ApercuFeuille from "./ApercuFeuille";
import BandeauFeuilles from "./BandeauFeuilles";
import FormulairePointage, { ajustement, correction, nouvelAjout } from "./FormulairePointage";
import BarrePeriode, { BoiteApprobation, BoiteEnvoi, BoiteReouverture } from "./OutilsFeuilles";
import SignePaie, { lienPaie, lignesFeuilles } from "./SignePaie";
import { VueCorrections, VueJours, VuePersonnes } from "./VuesFeuilles";

const PAGE = "/gerant/feuilles-temps";
const VUES = [["JOURS", "calendrier", "Par jour"], ["PERSONNES", "utilisateurs", "Par personne"], ["CORRECTIONS", "crayon", "Corrections"]];
const VERT = "#2f8f4f", ORANGE = "#c2611f", BLEU = "#3b74c9", MAUVE = "#8a6bbd", ROUGE = "#d64545", AMBRE = "#c98a0c";
const VIDE = [{ cle: "vide", total: 0 }];
const RELIRE_MS = 120000; // tant que quelqu'un est au travail
const LARGE = 1280; // px : l'aperçu est à côté de la liste
const somme = (l) => l.reduce((t, x) => t + x, 0);
const premierSouci = (f, etat) => (etat.code === "VERROUILLEE" ? null : problemesFeuille(f)[0]?.jour || null);

// signe : où en est la paie de ces dates (lib/paieDesFeuilles.js), ou null ;
// verrou : { par, le } si la période est approuvée ; chronos : les travaux restés
// en marche un autre jour ; regles : { heures, diner (dîner du commerce), minutes
// (dîner déduit), dinerPaye } ; acces : { paie, productivite, bons } ; moi : le nom de
// la personne connectée ; retirees : [{ id, nom }], les feuilles à 0 h hors du calcul ; charge : l'heure de la page
export default function FeuillesTempsClient({ periode, verrou, signe, reglages, feuilles: lues, retirees = [], chronos, journal, employes, regles, acces, nomsRoles, aujourdhui, charge, moi, employeInitial = null }) {
  const router = useRouter(), recues = useMemo(() => signerFeuilles(lues, signe), [lues, signe]);
  const terminee = periode.fin < aujourdhui, bloquantes = recues.filter((f) => f.nbBloquantes > 0).length;
  const etat = etatPeriode({ verrou, terminee, bloquantes });
  const feuilles = useMemo(() => ordonnerFeuilles(recues, etat), [recues, etat.code]); // eslint-disable-line react-hooks/exhaustive-deps
  const [vue, setVue] = useState("JOURS"), [recherche, setRecherche] = useState(""), [chercher, setChercher] = useState(false);
  const q = useDeferredValue(recherche).trim();
  const depart = feuilles.find((f) => f.employe.id === employeInitial) || feuilles[0];
  const [choix, setChoix] = useState(depart?.employe.id || null), [jour, setJour] = useState(depart ? premierSouci(depart, etat) : null);
  const [ouvert, setOuvert] = useState(!!employeInitial); // aperçu par-dessus la page (petit écran)
  const [boite, setBoite] = useState(null); // { genre : pointage | envoi | approuver | rouvrir, depart }
  const [avis, setAvis] = useState(null); // après une action : { id (null : pour la page), texte }
  const liste = useRef(null);

  const auTravail = recues.some((f) => f.jours.some((j) => j.enCours));
  useEffect(() => {
    if (!auTravail) return;
    const relire = () => { if (!document.hidden) router.refresh(); };
    const minuterie = setInterval(relire, RELIRE_MS);
    document.addEventListener("visibilitychange", relire);
    return () => { clearInterval(minuterie); document.removeEventListener("visibilitychange", relire); };
  }, [auTravail, router]);

  const options = useMemo(() => ({ verrou: !!verrou, aujourdhui, charge }), [verrou, aujourdhui, charge]);
  const semaines = useMemo(() => semainesMontrees(recues, periode, regles.heures), [recues, periode, regles.heures]);
  const jours = semaines.flatMap((s) => s.jours);
  const t = useMemo(() => totauxFeuilles(feuilles), [feuilles]);
  const trouvees = useMemo(() => (!q ? feuilles : feuilles.filter((f) => {
    const e = f.employe, soucis = verrou ? [] : problemesFeuille(f);
    return correspondRecherche(q, e.nom, nomsRoles[e.role], e.assignation, e.numeroEmploye, ETATS[etatFeuille(f, etat)].nom, soucis.map((p) => p.court).join(" "), paieEnClair(f.paie), f.heuresSupplementaires > 0 && "heures en plus supplémentaires", f.prime > 0 && "prime");
  })), [feuilles, q, etat.code, verrou, nomsRoles]); // eslint-disable-line react-hooks/exhaustive-deps
  const corrections = useMemo(() => (!q ? journal : journal.filter((c) => { const x = correctionEnClair(c); return correspondRecherche(q, c.employeNom, x.quoi, x.apres, x.avant, x.raison, c.parNom, jourComplet(c.jour)); })), [journal, q]);
  const affichee = feuilles.find((f) => f.employe.id === choix) || trouvees[0] || feuilles[0] || null;

  // La feuille de quelqu'un, à un jour précis ou à ce qui reste à corriger
  function ouvrir(f, cle) {
    setChoix(f.employe.id);
    setJour(cle || premierSouci(f, etat));
    setAvis(null);
    setOuvert(true);
    if (cle) requestAnimationFrame(() => document.getElementById(`jour-${cle}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`feuille-${affichee?.employe.id}`)?.focus({ preventScroll: true });
  }
  function allerA(debut, fin) { router.push(debut ? `${PAGE}?debut=${debut}&fin=${fin}` : PAGE); }
  const prochaine = [...t.corriger, ...t.verifier][0];
  function corrigerProchaine() { ouvrir(ordonnerFeuilles([...t.corriger, ...t.verifier], etat)[0]); if (window.innerWidth >= LARGE) liste.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }

  // Fait : la page se relit, et on le dit là où ça se voit
  function fait(texte, id = null) {
    setBoite(null);
    setAvis({ id, texte });
    router.refresh();
  }
  // Une feuille à 0 h retirée du calcul : la remettre
  const [remise, setRemise] = useState(null);
  async function remettre({ id, nom }) {
    setRemise(id);
    try {
      await envoyer("/api/feuilles-temps/periode", "POST", { debut: periode.debut, fin: periode.fin, action: "remettre", employeId: id });
      setChoix(id); setJour(null);
      fait(`${nom} est de retour dans la période.`);
    } catch (err) { setAvis({ id: null, texte: err.message, refus: true }); } finally { setRemise(null); }
  }
  const pointages = {
    ajouter: (f, cle, tranches) => { const j = cle || premierSouci(f, etat) || jour || (aujourdhui < periode.fin ? aujourdhui : periode.fin); setBoite({ genre: "pointage", depart: nouvelAjout({ employe: f.employe, jour: j > aujourdhui ? aujourdhui : j, tranches, heures: regles.heures }) }); },
    corriger: (f, quart, cle) => setBoite({ genre: "pointage", depart: correction({ employe: f.employe, quart, jour: cle, heures: regles.heures }) }),
    ajuster: (f, quart, cle, jusque) => setBoite({ genre: "pointage", depart: ajustement({ employe: f.employe, quart, jour: cle, jusque }) }),
  };
  const ajouter = () => setBoite({ genre: "pointage", depart: nouvelAjout({ jour: aujourdhui >= periode.debut && aujourdhui <= periode.fin ? aujourdhui : periode.fin < aujourdhui ? periode.fin : aujourdhui, heures: regles.heures }) });
  // Après un pointage : sa feuille, le jour touché déplié
  function pointageFait({ employeId, jour: cle, texte }) {
    setChoix(employeId);
    setJour(cle);
    if (window.innerWidth < LARGE) setOuvert(true);
    fait(texte, employeId);
  }

  const phrase = phraseFeuilles(feuilles, periode, etat, { paie: acces.paie, signe });
  const Bouton = ({ icone, second, court, children, ...reste }) => {
    const contenu = <>{icone && <Icone nom={icone} taille={17} />}<span className={court ? "complet" : undefined}>{children}</span>{court && <span className="abrege">{court}</span>}</>, classe = `bouton-bandeau${second ? " second" : ""}`;
    return reste.href ? <Link className={classe} {...reste}>{contenu}</Link> : <button type="button" className={classe} {...reste}>{contenu}</button>;
  };
  const envoi = () => setBoite({ genre: "envoi" }), approuver = () => setBoite({ genre: "approuver" });
  const aRegler = t.corriger.length || t.verifier.length, verbe = t.corriger.length ? "Corriger" : "Vérifier";
  const corriger = prochaine && <Bouton icone={t.corriger.length ? "crayon" : "oeil"} court={verbe} onClick={corrigerProchaine}>{verbe} {aRegler > 1 ? `les ${aRegler} feuilles` : "la feuille"}</Bouton>;

  // La paie déjà calculée se regarde ; s'il n'y en a qu'une à corriger, la sienne
  const revoir = feuilles.filter((f) => etatFeuille(f, etat) === "REVOIR"), dejaPaie = !!(signe?.etat && signe.lotId), siennes = revoir.filter((f) => f.paie.paieId);
  const versPaie = dejaPaie ? lienPaie(signe, siennes.length === 1 && siennes[0].paie.lotId === signe.lotId && siennes[0].paie.paieId) : `/gerant/paie?nouveau=1&debut=${periode.debut}&fin=${periode.fin}`;
  const voirRevoir = !aRegler || verrou ? revoir : [];

  const soucis = (cle) => feuilles.filter((f) => ["rouge", "jaune"].includes(caseDuJour(f, cle, options).ton));
  const enPlus = feuilles.filter((f) => f.heuresSupplementaires > 0).sort((a, b) => b.heuresSupplementaires - a.heuresSupplementaires);
  const { part, siens } = partDuTravail(feuilles, acces.bons), quoi = acces.bons ? "bons" : "tâches";
  const vueCarte = (v) => ({ actif: vue === v, onClick: () => setVue(v) });
  const commun = { feuilles: trouvees, toutes: feuilles.length, semaines, etat, options, choisi: affichee?.employe.id, onChoisir: ouvrir };

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauFeuilles titre="Feuilles de temps" phrase={phrase} {...{ feuilles, semaines, etat, options, signe }} onFeuille={(f) => ouvrir(f)}>
          <div className="rangee">
            {verrou ? (
              <>
                {acces.paie && <Bouton icone={dejaPaie ? "oeil" : "calculatrice"} href={versPaie}>{dejaPaie ? "Voir la paie" : "Faire la paie"}</Bouton>}
                <Bouton icone="courriel" second={acces.paie} onClick={envoi}>Envoyer</Bouton>
                <Bouton second onClick={() => setBoite({ genre: "rouvrir" })}>Rouvrir</Bouton>
              </>
            ) : terminee && feuilles.length ? (
              <>
                {corriger || <Bouton icone="crochet" court="Approuver" onClick={approuver}>Approuver {feuilles.length > 1 ? `les ${feuilles.length} feuilles` : "la feuille"}</Bouton>}
                {corriger ? <Bouton icone="cadenas" second onClick={approuver}>Approuver</Bouton> : <Bouton icone="courriel" second onClick={envoi}>Envoyer</Bouton>}
              </>
            ) : (
              <>
                {corriger}
                <Bouton icone="plus" second={!!corriger} court="Pointage" onClick={ajouter}>{corriger ? "Pointage" : "Ajouter un pointage"}</Bouton>
                {!corriger && feuilles.length > 0 && <Bouton icone="courriel" second onClick={envoi}>Envoyer</Bouton>}
                {terminee && !feuilles.length && <Bouton icone="cadenas" second onClick={approuver}>Approuver</Bouton>}
              </>
            )}
          </div>
        </BandeauFeuilles>
      </div>
      <div ref={liste} className="conteneur-page-large fdt" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {avis && !avis.id && <p className={`fdt-avis${avis.refus ? " refus" : ""}`} role={avis.refus ? "alert" : "status"}><Icone nom={avis.refus ? "alerte" : "crochet"} taille={17} />{avis.texte}</p>}
        <div className="factures-cartes">
          <div className="grille">
            <CarteBarres icone="horloge" teinte={VERT} titre="Heures à payer" valeur={texteHeures(t.aPayer)} note={pluriel(feuilles.length, "personne")} aide="Voir les heures jour par jour" {...vueCarte("JOURS")}
              barres={jours.length ? jours.map((j) => { const h = somme(feuilles.map((f) => { const x = f.jours.find((y) => y.dateStr === j); return x ? heuresDuJourAPayer(f, x) : 0; })), ferie = !feuilles.some((f) => f.jours.find((y) => y.dateStr === j)?.payees > 0); return { cle: j, total: h, couleur: ferie ? MAUVE : VERT, titre: `${jourComplet(j)} : ${texteHeures(h)}` }; }) : VIDE} />
            <CarteBarres icone="tendance" teinte={ORANGE} titre="Heures en plus" valeur={t.sup > 0 ? texteHeures(t.sup) : "Aucune"} note={enPlus.length ? enPlus.slice(0, 2).map((f) => `${prenomDe(f.employe.nom)} ${texteHeures(f.heuresSupplementaires)}`).join(", ") : "personne au-delà de 40 heures"} aide="Au-delà de 40 heures dans la semaine : voir personne par personne" {...vueCarte("PERSONNES")}
              barres={enPlus.length ? enPlus.map((f) => ({ cle: f.employe.id, total: f.heuresSupplementaires, couleur: ORANGE, titre: `${f.employe.nom} : ${texteHeures(f.heuresSupplementaires)}` })) : VIDE} />
            <CarteBarres icone="outils" teinte={BLEU} titre={`Sur les ${quoi}`} valeur={part === null ? "—" : `${part}\u00a0%`} note={part === null ? "rien de poinçonné" : "de leur temps"} aide={`Part du temps passée sur les ${quoi}, chez ceux qui y travaillent`} {...(acces.productivite && { href: "/gerant/rapports" })}
              barres={siens.length ? siens.map((x) => ({ cle: x.id, total: x.part, couleur: BLEU, titre: `${x.nom} : ${x.part} %` })) : VIDE} />
            <CarteBarres icone={voirRevoir.length ? "alerte" : !verrou && aRegler ? (t.corriger.length ? "alerte" : "oeil") : "crochet"} teinte={voirRevoir.length ? AMBRE : !verrou && aRegler ? (t.corriger.length ? ROUGE : AMBRE) : VERT} titre={voirRevoir.length ? "À revoir" : t.corriger.length || !aRegler || verrou ? "À corriger" : "À vérifier"} valeur={voirRevoir.length ? pluriel(voirRevoir.length, "feuille") : verrou || !aRegler ? "Rien" : pluriel(aRegler, "feuille")}
              note={voirRevoir.length ? "la paie est à corriger" : verrou ? (signe?.etat === "FAITE" ? "paie faite" : "période approuvée") : t.corriger.length && t.verifier.length ? `et ${t.verifier.length} à vérifier` : t.corriger.length ? "avant d'approuver" : t.verifier.length ? "rien ne bloque" : feuilles.length ? "tout est en ordre" : "aucun pointage"} aide={voirRevoir.length || (!verrou && prochaine) ? "Ouvrir la prochaine" : undefined}
              {...(voirRevoir.length ? { onClick: () => ouvrir(voirRevoir[0]) } : !verrou && prochaine && { onClick: corrigerProchaine })} barres={!verrou && aRegler ? jours.map((j) => { const n = soucis(j); return { cle: j, total: n.length, couleur: n.some((f) => caseDuJour(f, j, options).ton === "rouge") ? ROUGE : AMBRE, titre: `${jourComplet(j)} : ${n.map((f) => prenomDe(f.employe.nom)).join(", ") || "rien"}` }; }) : VIDE} />
          </div>
        </div>

        <div className={`factures-grille bons-grille${affichee ? "" : " sans-apercu"}`}>
          <section className="factures-liste fdt-liste" aria-label="Feuilles de temps">
            <BarrePeriode {...{ periode, etat, verrou, moi, aujourdhui, reglages }} onPeriode={allerA} onAjouter={ajouter} onEnvoyer={envoi} onRegles={() => fait("Règles enregistrées, les heures sont recalculées.")} />
            <SignePaie lignes={lignesFeuilles(signe, feuilles, etat, { aujourdhui, lien: acces.paie && !verrou, choisie: affichee, onOuvrir: ouvrir })} />
            <div className={`barre-liste${chercher || recherche ? "" : " repliee"}`}>
              <div className="vues-bons" role="group" aria-label="Affichage">{VUES.map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => setVue(cle)}><Icone nom={icone} taille={15} />{nom}</button>)}</div>
              <button type="button" className="loupe" aria-label="Chercher" aria-expanded={chercher || !!recherche} onClick={(e) => { const cadre = e.currentTarget.parentElement; if (chercher || recherche) { setChercher(false); setRecherche(""); } else { setChercher(true); requestAnimationFrame(() => cadre.querySelector("input")?.focus()); } }}><Icone nom="loupe" taille={18} /></button>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder={vue === "CORRECTIONS" ? "Nom, jour, raison…" : "Nom, jour, à corriger…"} label="Chercher" />
            </div>
            {vue === "CORRECTIONS" ? <VueCorrections journal={corrections} total={journal.length} {...{ employes, aujourdhui, moi }} />
              : trouvees.length ? (vue === "PERSONNES" ? <VuePersonnes {...commun} bons={acces.bons} nomsRoles={nomsRoles} /> : <VueJours {...commun} jourChoisi={jour} />) : (
                <div className="vide">
                  <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={q ? "loupe" : "horloge"} taille={26} couleur="var(--success)" /></span>
                  <p>{q ? `Aucune feuille ne correspond à « ${recherche.trim()} ».` : retirees.length ? "Il n'y a aucune heure à payer dans cette période." : `Personne n'a poinçonné ${periode.debut > aujourdhui ? "encore : cette période n'est pas commencée." : "dans cette période."}`}</p>
                </div>
              )}
            {vue !== "CORRECTIONS" && retirees.length > 0 && (
              <p className="fdt-retirees">
                <span>Hors du calcul, à 0 h :</span>
                {retirees.map((r) => <span key={r.id}><b>{r.nom}</b>{!verrou && <button type="button" disabled={!!remise} onClick={() => remettre(r)} aria-label={`Remettre ${r.nom}`}>{remise === r.id ? "Un instant…" : "Remettre"}</button>}</span>)}
              </p>
            )}
          </section>
          {affichee && (
            <ApercuFeuille
              key={`${affichee.employe.id}${periode.debut}`} f={affichee} chronos={chronos.filter((c) => c.employeId === affichee.employe.id)} {...{ semaines, etat, options, acces, regles, nomsRoles, periode, jour, ouvert, signe }}
              onJour={setJour} formulaire={pointages} onFermer={fermer} avis={avis?.id === affichee.employe.id ? avis.texte : null} onFait={(texte) => { setChoix(affichee.employe.id); fait(texte, affichee.employe.id); }}
              onRetiree={(texte) => { setOuvert(false); setChoix(null); setJour(null); fait(texte); }}
            />
          )}
        </div>
      </div>
      {boite?.genre === "pointage" && <FormulairePointage depart={boite.depart} {...{ employes: employes.filter((e) => e.actif), aujourdhui }} onFermer={() => setBoite(null)} onFait={pointageFait} />}
      {boite?.genre === "envoi" && <BoiteEnvoi periode={periode} approuvee={!!verrou} onFermer={() => setBoite(null)} onFait={(texte) => fait(texte)} />}
      {boite?.genre === "approuver" && <BoiteApprobation {...{ periode, feuilles, etat }} onFermer={() => setBoite(null)} onFait={(texte) => { setOuvert(false); fait(texte); }} onFeuille={(f) => { setBoite(null); ouvrir(f); }} />}
      {boite?.genre === "rouvrir" && <BoiteReouverture periode={periode} signe={signe} onFermer={() => setBoite(null)} onFait={(texte) => fait(texte)} />}
    </>
  );
}
