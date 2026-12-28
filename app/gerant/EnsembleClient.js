"use client";

// Vue d'ensemble : en tête, le tableau de bord (BandeauEnsemble.js), puis les
// quatre chiffres du mois, une des trois vues (VuesEnsemble.js : Aujourd'hui,
// Argent, Rentabilité) et, à côté, l'aperçu de ce qui est choisi, avec de quoi
// agir (ApercuEnsemble.js). La vue et le mois restent dans l'adresse
// (?annee=&mois=&vue=argent|rentabilite&periode=annee) : au retour d'une autre
// page, on les retrouve. Les douze mois sont là : passer de l'un à l'autre est
// instantané ; plus loin, la page se recharge.

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { etatRdv, jourLong } from "@/lib/calendrierVisuel";
import { CLIENT, estVr } from "@/lib/client";
import { totalDepenses } from "@/lib/comptesAPayerVisuel";
import {
  NIVEAUX, avisDuJour, aPayerBientot, benefice, decalerMois, deMois, dernierMontre, facturesEnRetard, majuscule, mesuresSante, moisDemande, nomDuMois, noteBenefice, noteRevenus, paieSuivante, phraseEnsemble, poinconsActifs, resumeTravaux, rythmeDuMois, seuilDuMois, seuilRentabilite,
  totalSoldes, travauxEnCours,
} from "@/lib/ensembleVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { estRetour, etatFacture, soldeFacture } from "@/lib/facturesVisuel";
import { argent as vraiMontant, nombre } from "@/lib/format";
import { nomClientBon } from "@/lib/nomClient";
import CarteBarres from "../components/CarteBarres";
import MenuBandeau from "../components/MenuBandeau";
import { BoutonOeil, MontantsCaches, useOeil } from "../components/Montants";
import { Icone } from "../components/StyleSection";
import { ApercuAvis, ApercuPeriode, ApercuTravail } from "./ApercuEnsemble";
import BandeauEnsemble from "./BandeauEnsemble";
import CarteTravaux from "./CarteTravaux";
import { VueArgent, VueJour, VueRentabilite } from "./VuesEnsemble";

const BLEU = "#2f6fbf", VERT = "#2f8f4f", BRIQUE = "#c2611f", MAUVE = "#8a6bbd";
const RELIRE_MS = 120000; // les chronos, les bons et les paiements changent tout seuls
const BARRES = 8;
const VUES = { jour: "JOUR", argent: "ARGENT", rentabilite: "RENTABILITE" };
const pale = (couleur, part = 45) => `color-mix(in srgb, ${couleur} ${part}%, var(--surface))`;

// d : chargerEnsemble, avec nom et nomEntreprise ; cacheDepart : l'œil fermé
export default function EnsembleClient({ d, cacheDepart = false }) {
  const [montants, basculerCache] = useOeil("ensemble_cache", cacheDepart), { argent, texte, bulle } = montants;
  const { acces, compta, aujourdhui, mois: treize, ceMois } = d, router = useRouter(), adresse = useSearchParams();
  const demande = moisDemande(adresse.get("annee"), adresse.get("mois"), ceMois.cle), cle = demande || ceMois.cle;
  const vue = VUES[adresse.get("vue")] || (demande ? "ARGENT" : "JOUR"), annuel = adresse.get("periode") === "annee";
  const [choix, setChoix] = useState(null); // l'avis ou le travail à côté
  const [ouvert, setOuvert] = useState(false); // l'aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null);
  const [maintenant, setMaintenant] = useState(() => new Date(d.charge)); // les chronos avancent à l'écran
  useEffect(() => {
    setMaintenant(new Date());
    const minuterie = setInterval(() => setMaintenant(new Date()), 30000);
    return () => clearInterval(minuterie);
  }, [d.charge]);
  useEffect(() => {
    const relire = () => { if (!document.hidden) router.refresh(); };
    const minuterie = setInterval(relire, RELIRE_MS);
    document.addEventListener("visibilitychange", relire);
    return () => { clearInterval(minuterie); document.removeEventListener("visibilitychange", relire); };
  }, [router]);

  // Les douze mois ; le treizième, plus vieux, ne sert qu'à comparer
  const douze = useMemo(() => treize.slice(1), [treize]);
  const trouve = douze.findIndex((m) => m.cle === cle), i = trouve < 0 ? douze.length - 1 : trouve, m = douze[i], avant = treize[i];
  const retards = useMemo(() => facturesEnRetard(d.factures, maintenant), [d.factures, maintenant]);
  const rythme = useMemo(() => (compta ? rythmeDuMois({ revenus: ceMois.totalRevenus, seuil: ceMois.seuil.montant, aujourdhui }) : null), [compta, ceMois, aujourdhui]);
  const paie = useMemo(() => (d.paies ? paieSuivante(d.paies, aujourdhui) : null), [d.paies, aujourdhui]);
  const prets = useMemo(() => d.cartes.filter((c) => c.etat === "PRET"), [d.cartes]);
  const avis = useMemo(
    () => avisDuJour({ factures: d.factures, equipe: d.equipe, rdvs: d.rdvs, prets, payer: d.depenses, pieces: d.pieces, taxes: compta ? { tps: d.taxes.tps.nette, tvq: d.taxes.tvq.nette, mois: d.taxes.mois } : null, paie }, { aujourdhui, maintenant }),
    [d, prets, paie, compta, aujourdhui, maintenant],
  );
  const actifs = useMemo(() => (CLIENT.voyantPoinconsActifs ? poinconsActifs(d.chronos) : null), [d.chronos]);
  const travaux = useMemo(() => travauxEnCours(d.cartes, d.chronos, maintenant), [d.cartes, d.chronos, maintenant]);
  const resume = useMemo(() => d.depots && resumeTravaux(d.cartes, d.depots), [d.cartes, d.depots]);
  const du = useMemo(() => totalSoldes(d.factures), [d.factures]), aPayer = useMemo(() => totalDepenses(d.depenses), [d.depenses]);
  const absents = d.rdvs.filter((r) => etatRdv(r, maintenant) === "RETARD");
  const complet = { ...d, prets, paie, aPayer, absents };

  const montree = compta ? vue : "JOUR";
  const objet = montree === "JOUR" ? avis.find((a) => a.id === choix) || (choix === "actifs" && actifs) || travaux.find((t) => t.id === choix) || avis[0] || travaux[0] || null : null;

  // Au-delà des douze mois montrés, la page se recharge sur ce mois-là
  function aller({ vue: v = vue, cle: k = cle, annuel: an = annuel }) {
    const p = new URLSearchParams(), ancien = k !== ceMois.cle;
    if (ancien) { p.set("annee", k.slice(0, 4)); p.set("mois", Number(k.slice(5))); }
    if (v !== (ancien ? "ARGENT" : "JOUR")) p.set("vue", v.toLowerCase());
    if (an) p.set("periode", "annee");
    const suite = p.toString(), url = `/gerant${suite && `?${suite}`}`;
    if (dernierMontre(k, ceMois.cle) === d.dernier) window.history.replaceState(null, "", url); else router.push(url, { scroll: false });
  }
  function choisir(id) { if (vue !== "JOUR") aller({ vue: "JOUR" }); setChoix(id); setMessage(null); setOuvert(true); }
  function fermer() {
    setOuvert(false);
    if (objet) document.getElementById(`ens-${objet.id}`)?.focus({ preventScroll: true });
  }
  const voirVue = (v) => { aller({ vue: v }); setOuvert(false); };
  function voirMois(j) { aller({ cle: douze[j].cle, annuel: false }); setOuvert(true); }
  function corrige(avisDit) { setMessage(avisDit); router.refresh(); }

  // La période de l'aperçu et de la Rentabilité : le mois, ou son année
  const annee = montree === "RENTABILITE" && annuel;
  const detail = annee ? d.annees[m.annee] : m, enCours = annee && String(m.annee) === aujourdhui.slice(0, 4);
  const seuil = annee ? { montant: seuilRentabilite(detail), estime: false } : m.courant ? ceMois.seuil : seuilDuMois(treize, i + 1);
  const jour = Number(aujourdhui.slice(8));
  const periode = {
    mois: m, annuel: annee, courant: !annee && m.courant, enCours, detail, seuil, rythme: m.courant ? rythme : null,
    titre: annee ? `Année ${m.annee}` : `${majuscule(nomDuMois(m))} ${m.annee}`, sous: annee ? (enCours ? "Depuis le 1er janvier" : "Année complète") : m.courant ? (jour > 1 ? `Du 1er au ${jour}` : "Premier jour du mois") : "Mois complet",
    raison: !(detail.totalRevenus > 0) ? `Il ne se calcule pas encore : aucun revenu ${annee ? "cette année-là" : m.courant ? "ce mois-ci" : "ce mois-là"}.`
      : detail.totalChargesVariables >= detail.totalRevenus ? "Il ne se calcule pas : les frais variables dépassent les revenus." : "Aucun frais fixe inscrit : rien à couvrir pour l'instant.",
    compare: annee || !(m.totalRevenus || m.totalDepenses || avant.totalRevenus || avant.totalDepenses) ? null : m.courant ? { titre: `Comparé au ${Number(d.pareille.jour.slice(8)) === 1 ? "1er" : Number(d.pareille.jour.slice(8))} ${nomDuMois(avant)}`, ...d.pareille } : avant.totalRevenus || avant.totalDepenses ? { titre: `Comparé à ${nomDuMois(avant)}`, revenus: avant.totalRevenus, depenses: avant.totalDepenses } : null,
  };

  const choixNouveau = [
    acces.bons && { href: "/secretaire/nouveau", icone: "outils", titre: "Bon de travail", detail: estVr ? "Un VR entre à l'atelier" : "Un véhicule entre à l'atelier" },
    acces.clients && { href: "/secretaire/clients?nouveau=1", icone: "utilisateurPlus", titre: "Client", detail: "Sa fiche et ses véhicules" },
    acces.fournisseurs && { href: "/gerant/comptabilite/comptes-a-payer?nouvelle=1", icone: "panier", titre: "Dépense", detail: "Une facture de fournisseur" },
    CLIENT.actionRapideInventaire ? acces.inventaire && { href: "/secretaire/inventaire?nouveau=1", icone: "boite", titre: "Pièce", detail: "L'ajouter à l'inventaire" } : acces.paie && { href: "/gerant/paie", icone: "calculatrice", titre: "Paie", detail: "Préparer la prochaine" },
  ].filter(Boolean);
  const bandeau = (bouton) => (
    <BandeauEnsemble
      titre={`${d.salutation} ${prenomDe(d.nom)}`} phrase={texte(phraseEnsemble({ cartes: d.cartes, rythme, mois: ceMois, avis, vr: estVr }))}
      {...{ mois: ceMois, seuil: ceMois.seuil.montant, compta, avis: actifs ? [...avis, actifs] : avis, acces }} onVoyant={choisir} onRevenus={() => aller({ vue: "ARGENT", cle: ceMois.cle, annuel: false })} onBenefice={() => aller({ vue: "RENTABILITE", cle: ceMois.cle, annuel: false })}
    >
      <div className="rangee">{bouton}<BoutonOeil cache={montants.cache} onClick={basculerCache} /></div>
    </BandeauEnsemble>
  );

  // Les barres des cartes : huit mois, celui choisi compris
  const debut = Math.min(douze.length - BARRES, i), huit = douze.slice(debut, debut + BARRES), dit = (x) => `${majuscule(nomDuMois(x))} ${x.annee}`;
  const dues = d.factures.filter((f) => !estRetour(f)), vues = compta ? [["JOUR", "horloge", "Aujourd'hui"], ["ARGENT", "banque", "Argent"], ["RENTABILITE", "tendance", "Rentabilité"]] : [];
  const mesures = mesuresSante({ sante: d.sante, retards: { n: retards.length, total: totalSoldes(retards) }, aRecevoir: Math.max(du, totalSoldes(retards)), bientot: (({ length: n }, l) => ({ n, total: totalDepenses(l) }))(aPayerBientot(d.depenses, maintenant), aPayerBientot(d.depenses, maintenant)), aPayer });
  const apercuMois = compta && (montree !== "JOUR" || !objet);
  return (
    <MontantsCaches value={montants}>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        {choixNouveau.length ? <MenuBandeau id="menu-nouveau" libelle="Nouveau" choix={choixNouveau}>{bandeau}</MenuBandeau> : bandeau(null)}
      </div>
      <div className="conteneur-page-large ens" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div className="factures-cartes">
          <div className="grille">
            {compta && (
              <>
                <CarteBarres icone="tendance" teinte={BLEU} titre={`Revenus ${deMois(m)}`} valeur={argent(m.totalRevenus, 0)} note={noteRevenus(treize, i + 1, d.pareille)} aide="Douze mois de revenus et de dépenses" actif={montree === "ARGENT"} onClick={() => voirVue("ARGENT")}
                  barres={huit.map((x) => ({ cle: x.cle, total: x.totalRevenus, couleur: x === m ? BLEU : pale(BLEU), titre: bulle(`${dit(x)} : ${vraiMontant(x.totalRevenus, 0)}`) }))} />
                <CarteBarres icone="graphique" teinte={VERT} titre={`${benefice(m) < -0.5 ? "Perte" : "Bénéfice"} ${deMois(m)}`} valeur={argent(Math.abs(benefice(m)), 0)} note={noteBenefice(m)} aide="D'où vient l'argent, et où il va" actif={montree === "RENTABILITE"} onClick={() => voirVue("RENTABILITE")}
                  barres={huit.map((x) => ({ cle: x.cle, total: Math.abs(benefice(x)), couleur: benefice(x) < 0 ? NIVEAUX.danger : x === m ? VERT : pale(VERT), titre: bulle(`${dit(x)} : ${vraiMontant(benefice(x), 0)}`) }))} />
              </>
            )}
            <CarteBarres icone="document" teinte={BRIQUE} titre="À recevoir" valeur={argent(du, 0)} note={retards.length ? `dont ${retards.length} en retard` : dues.length ? `${dues.length} facture${dues.length > 1 ? "s" : ""}, aucune en retard` : "tout est payé"} aide="Les factures que tes clients doivent" href={acces.bons ? "/secretaire/factures?vue=impayees" : undefined}
              barres={[...dues.slice(0, BARRES), ...Array(Math.max(0, BARRES - dues.length)).fill(null)].map((f, j) => (f ? { cle: f.id, total: soldeFacture(f), couleur: etatFacture(f, maintenant) === "RETARD" ? NIVEAUX.danger : pale(BRIQUE, 60), titre: bulle(`${nomClientBon(f.bon)} : ${vraiMontant(soldeFacture(f))}`) } : { cle: j, total: 0 }))} />
            {compta ? (
              <CarteBarres icone="banque" teinte={MAUVE} titre="En banque" valeur={argent(m.banque, 0)} note={!m.courant ? `fin ${nomDuMois(m)}` : ceMois.reserve === null ? "selon tes livres" : ceMois.reserve > 0 ? `${nombre(ceMois.reserve, 1)} mois de réserve` : "aucune réserve"} aide="Le solde du compte Banque, dans tes livres" href={acces.comptabilite ? "/gerant/comptabilite/transactions-bancaires" : undefined}
                barres={huit.map((x) => ({ cle: x.cle, total: x.banque, couleur: x === m ? MAUVE : pale(MAUVE), titre: bulle(`Fin ${dit(x).toLowerCase()} : ${vraiMontant(x.banque, 0)}`) }))} />
            ) : (
              <CarteBarres icone="camion" teinte="#c98a0c" titre="À payer" valeur={argent(aPayer, 0)} note={d.depenses.length ? `${d.depenses.length} facture${d.depenses.length > 1 ? "s" : ""}` : "rien à payer"} href={acces.fournisseurs ? "/gerant/comptabilite/comptes-a-payer" : undefined}
                barres={[...d.depenses.slice(0, BARRES), ...Array(Math.max(0, BARRES - d.depenses.length)).fill(null)].map((x, j) => (x ? { cle: x.id, total: x.montant, couleur: pale("#c98a0c", 60), titre: bulle(`${x.fournisseur.nom} : ${vraiMontant(x.montant)}`) } : { cle: j, total: 0 }))} />
            )}
          </div>
        </div>

        {resume && <CarteTravaux r={resume} liens={acces.bons} />}

        <div className={`factures-grille bons-grille${objet || apercuMois ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste" aria-label="Vue d'ensemble">
            <div className="barre-liste">
              {vues.length > 0 && <div className="vues-bons" role="group" aria-label="Affichage">{vues.map(([v, icone, nom]) => <button key={v} type="button" aria-pressed={montree === v} onClick={() => voirVue(v)}><Icone nom={icone} taille={15} />{nom}</button>)}</div>}
              {montree === "JOUR" ? <span className="ens-jour">{majuscule(jourLong(aujourdhui))}</span> : (
                <div className="ens-mois">
                  <button type="button" aria-label="Mois précédent" onClick={() => aller({ cle: decalerMois(m.cle, -1) })}><Icone nom="chevronGauche" taille={16} /></button>
                  <span aria-live="polite">{dit(m)}</span>
                  <button type="button" aria-label="Mois suivant" disabled={m.courant} onClick={() => aller({ cle: decalerMois(m.cle, 1) })}><Icone nom="chevron" taille={16} /></button>
                </div>
              )}
            </div>
            {montree === "JOUR" && <VueJour {...{ d: complet, avis, travaux, choix: objet?.id, choisir, maintenant }} />}
            {montree === "ARGENT" && <VueArgent {...{ d: complet, mois: douze, i, onMois: voirMois, mesures }} />}
            {montree === "RENTABILITE" && <VueRentabilite {...{ p: periode, d: complet, onAnnuel: (an) => aller({ annuel: an }) }} />}
          </section>
          {objet?.c && <ApercuTravail t={objet} {...{ d: complet, maintenant, ouvert, fermer }} />}
          {objet && !objet.c && <ApercuAvis avis={objet} {...{ d: complet, maintenant, message, ouvert, fermer, onCorrige: corrige }} />}
          {apercuMois && <ApercuPeriode p={periode} d={complet} rentabilite={montree === "RENTABILITE"} {...{ ouvert, fermer }} />}
        </div>
      </div>
    </MontantsCaches>
  );
}
