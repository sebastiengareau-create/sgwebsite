"use client";

// Calendrier des rendez-vous, sur le modèle des Bons : en tête, le
// stationnement et un panneau « Réservé » par client attendu
// (BandeauPhoto.js), puis les quatre chiffres (ChiffresCalendrier.js), quatre
// vues — le jour par mécanicien, la semaine (GrilleCalendrier.js), le mois et
// la liste (VuesCalendrier.js) — et, à côté, l'aperçu du rendez-vous choisi
// (ApercuRendezVous.js). La couleur d'un rendez-vous dit où il en est. Un
// rendez-vous se déplace en le glissant.
// Styles : .cal-*, globals.css ; règles et textes : lib/calendrierVisuel.js.

import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  dateLocaleDepot, decalerMois, equipeCalendrier, etatRdv, heuresDuJour, jourLong, jourProche, joursDes, libelleHeure, libelleSemaine, panneaux, phraseCalendrier,
  placesLibres, premierRdv, prochaineJournee, prochainJourOuvert, semaineDe, semainesDuMois, situer,
} from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { nomCourtVehicule, nomVehicule } from "@/lib/clientsVisuel";
import { correspondRecherche } from "@/lib/recherche";
import { cleJourQuebec, decalerCle, libelleMois } from "@/lib/regroupementDates";
import { dateHeureLocaleVersUTC } from "@/lib/temps";
import BandeauPhoto from "../../components/BandeauPhoto";
import { ChampRecherche } from "../../components/BarreListe";
import { Icone } from "../../components/StyleSection";
import ApercuRendezVous from "./ApercuRendezVous";
import ChiffresCalendrier from "./ChiffresCalendrier";
import GrilleCalendrier from "./GrilleCalendrier";
import HeuresBloquees from "./HeuresBloquees";
import { Avatar, ListeRendezVous, MoisCalendrier, RubanJours } from "./VuesCalendrier";

const PAGE = "/secretaire/calendrier";
const VUES = [["JOUR", "Jour"], ["SEMAINE", "Semaine"], ["MOIS", "Mois"], ["LISTE", "Liste"]];
const MEMOIRE = "calendrier-vue"; // la dernière vue, gardée sur l'appareil
const JOURS_LISTE = 14; // jours montrés dans la liste
const RECHERCHE_PLACE = 35; // jours où chercher une place libre

async function envoyer(adresse, method, corps) {
  const res = await fetch(adresse, { method, headers: { "Content-Type": "application/json" }, ...(corps && { body: JSON.stringify(corps) }) }).catch(() => null);
  const data = (await res?.json().catch(() => null)) || {};
  if (!res?.ok) throw Object.assign(new Error(data.erreur || "Pas de réponse du serveur. Réessaie."), { data });
  return data;
}
const lienNouveau = ({ jour, debut, employeId }) => `${PAGE}/nouveau?${new URLSearchParams({ date: jour, heure: dateLocaleDepot(jour, debut).slice(11, 16), ...(employeId && { employe: employeId }) })}`;

// rdvs, charge, periodes, employes, regles, rappelAuto : chargerCalendrier ;
// jour : celui à montrer ; demande : le rendez-vous à montrer (?voir=) ;
// apercuInitial : le détail du premier montré ; acces : { clients, parametres } ;
// heure : celle du serveur
export default function CalendrierClient({ rdvs: recus, charge, periodes, employes, regles: reglages, rappelAuto, jour: jourDemande, demande, apercuInitial, acces, nomEntreprise, heure }) {
  const router = useRouter();
  const [vue, setVue] = useState("SEMAINE");
  const [jour, setJour] = useState(jourDemande);
  const [mec, setMec] = useState(null); // un mécanicien : son id ; « » : à assigner ; null : tous
  const [aRappeler, setARappeler] = useState(false); // liste : seulement ceux à rappeler
  const [recherche, setRecherche] = useState("");
  const q = useDeferredValue(recherche).trim();
  const [choix, setChoix] = useState(demande); // sinon le premier en retard ou attendu
  const [ouvert, setOuvert] = useState(!!demande); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte }
  const [version, setVersion] = useState(0); // l'aperçu se relit
  const [bloquer, setBloquer] = useState(false);
  const [enRoute, demarrer] = useTransition(); // un autre mois se charge
  const haut = useRef(null);

  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(new Date()), 60000);
    setMaintenant(new Date());
    return () => clearInterval(minuterie);
  }, [recus]);
  const aujourdhui = cleJourQuebec(maintenant);
  useEffect(() => {
    const memo = localStorage.getItem(MEMOIRE);
    if (!demande && VUES.some(([v]) => v === memo)) setVue(memo);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // La page est relue : après un changement d'ici, on reste où on est ; par un
  // lien (menu, recherche, notification), on va où il mène. L'adresse suit le
  // jour montré, mais attend la fin d'une relecture : la changer pendant
  // retiendrait l'affichage.
  const [relit, relire] = useTransition();
  const notre = useRef(undefined); // l'adresse de la relecture en cours, si elle est d'ici
  const enAttente = useRef(null); // l'adresse à mettre après
  useEffect(() => {
    const ici = notre.current === window.location.search || notre.current === undefined; // undefined : première lecture
    notre.current = null;
    if (ici) return;
    enAttente.current = null;
    setJour(jourDemande);
    if (demande) { setChoix(demande); setOuvert(true); }
  }, [heure]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (relit || enRoute || !enAttente.current) return;
    window.history.replaceState(null, "", enAttente.current);
    enAttente.current = null;
  });
  const actualiser = () => { notre.current = window.location.search; relire(() => router.refresh()); };

  // Un rendez-vous déplacé change de place tout de suite, en attendant le serveur
  const [changes, setChanges] = useState({});
  useEffect(() => setChanges({}), [recus]);
  const rdvs = useMemo(() => recus.map((r) => situer({ ...r, ...changes[r.id] })), [recus, changes]);
  const parJour = useMemo(() => {
    const jours = new Map();
    for (const r of rdvs) if (!r.annule) jours.set(r.jour, [...(jours.get(r.jour) || []), r]);
    return jours;
  }, [rdvs]);
  const regles = useMemo(() => ({ ...reglages, periodes }), [reglages, periodes]);
  const equipe = useMemo(() => equipeCalendrier(employes, rdvs), [employes, rdvs]);
  const qui = useMemo(() => new Map(equipe.map((m) => [m.id, m])), [equipe]);
  const mecaniciens = useMemo(() => equipe.filter((m) => m.mecanicien), [equipe]);
  const place = useMemo(() => placesLibres({ jours: joursDes(aujourdhui, RECHERCHE_PLACE), parJour, regles, mecaniciens, maintenant })[0], [aujourdhui, parJour, regles, mecaniciens, maintenant]);

  const actifs = useMemo(() => rdvs.filter((r) => !r.annule), [rdvs]);
  const affiche = rdvs.find((r) => r.id === choix) || premierRdv(rdvs, maintenant);
  const garde = (r) => mec === null || (r.employeId || "") === mec;

  // ---------- Se promener dans le calendrier ----------
  const accueil = prochainJourOuvert(aujourdhui, regles.heures); // la fin de semaine : lundi
  const debutListe = semaineDe(jour).includes(accueil) ? accueil : semaineDe(jour)[0];
  const joursVus = (j, v) => (v === "MOIS" ? semainesDuMois(j).flat() : v === "LISTE" ? joursDes(semaineDe(j)[0], JOURS_LISTE) : semaineDe(j));
  const estCharge = (j) => charge.some((c) => j >= c.debut && j <= c.fin);
  function aller(j, v = vue) {
    if (v !== vue) {
      setVue(v);
      try { localStorage.setItem(MEMOIRE, v); } catch {}
    }
    setRecherche("");
    setARappeler(false);
    setJour(j);
    enAttente.current = `${PAGE}?date=${j}`; // mise au prochain rendu (voir plus haut)
    if (joursVus(j, v).every(estCharge)) return;
    enAttente.current = null;
    notre.current = `?date=${j}`;
    demarrer(() => router.replace(`${PAGE}?date=${j}`, { scroll: false }));
  }
  function avancer(sens) {
    if (vue === "MOIS") return aller(decalerMois(jour, sens));
    if (vue !== "JOUR") return aller(decalerCle(jour, 7 * sens));
    let j = decalerCle(jour, sens); // le jour suivant qui n'est pas fermé
    for (let i = 0; i < 6 && !heuresDuJour(regles.heures, j) && !parJour.has(j); i += 1) j = decalerCle(j, sens);
    aller(j);
  }

  // Une recherche passe par la liste, dans tout ce qui est chargé
  const vueMontree = q || aRappeler ? "LISTE" : vue;
  const suivante = prochaineJournee(rdvs, maintenant);
  const semaine = semaineDe(jour), joursListe = joursDes(debutListe, JOURS_LISTE);
  const travailles = semaine.filter((j) => heuresDuJour(regles.heures, j) || parJour.has(j) || (vue === "JOUR" && j === jour));
  const jours = travailles.length ? travailles : semaine.slice(0, 5);
  const jourVu = jours.includes(jour) ? jour : jours.find((j) => j > jour) || jours[jours.length - 1];
  const cherches = (r) => correspondRecherche(q, r.nom, r.tel, r.motif, r.bon?.numero, r.vehicule?.annee, nomVehicule(r.vehicule), r.vehicule?.plaque, qui.get(r.employeId)?.nom);
  const liste = q ? rdvs.filter(cherches) : aRappeler ? suivante.aRappeler : rdvs.filter((r) => garde(r) && r.jour >= joursListe[0] && r.jour <= joursListe[JOURS_LISTE - 1]);
  const placeDe = (cherche, employeId) => placesLibres({ jours: cherche, parJour, regles, mecaniciens, employeId, maintenant })[0];
  const pourGrille = (p) => p && { ...p, id: "libre", href: lienNouveau(p) };

  // ---------- Les colonnes de la grille ----------
  let colonnes;
  if (vueMontree === "JOUR") {
    const siens = parJour.get(jourVu) || [], libre = pourGrille(placeDe([jourVu]));
    colonnes = [...mecaniciens, ...equipe.filter((m) => !m.mecanicien && siens.some((r) => r.employeId === m.id))].map((m) => ({ cle: m.id, jour: jourVu, employeId: m.id, qui: m, liste: siens.filter((r) => r.employeId === m.id) }));
    const sans = siens.filter((r) => !qui.has(r.employeId));
    if (sans.length || !colonnes.length || (libre && !libre.employeId)) colonnes.push({ cle: "sans", jour: jourVu, employeId: null, qui: null, liste: sans });
    colonnes = colonnes.map((c) => ({ ...c, libre: libre && (libre.employeId || null) === c.employeId ? libre : null }));
  } else {
    const libre = pourGrille(placeDe(jours, mec || null));
    colonnes = jours.map((j) => ({ cle: j, jour: j, liste: (parJour.get(j) || []).filter(garde), libre: mec !== "" && libre?.jour === j ? libre : null }));
  }

  // ---------- Changer un rendez-vous ----------
  const [annonce, setAnnonce] = useState(null); // { texte, alerte, retour : [rendez-vous, ce qu'il était] }
  useEffect(() => {
    if (!annonce) return;
    const minuterie = setTimeout(() => setAnnonce(null), 9000);
    return () => clearTimeout(minuterie);
  }, [annonce]);

  // voulu : { jour, heure, employeId, duree, motif }, ce qui change seulement.
  // Une place hors des disponibilités demande une confirmation. → réussi ou non
  async function changer(r, voulu, { annulation = false } = {}) {
    const corps = {}, apres = {};
    const quand = { jour: voulu.jour ?? r.jour, heure: voulu.heure ?? r.debut };
    const deplace = quand.jour !== r.jour || Math.abs(quand.heure - r.debut) > 0.001;
    const reassigne = voulu.employeId !== undefined && (voulu.employeId || null) !== (r.employeId || null);
    if (deplace) {
      corps.date = dateLocaleDepot(quand.jour, quand.heure);
      Object.assign(apres, { date: dateHeureLocaleVersUTC(corps.date), rappel: voulu.rappel || null });
      if (voulu.rappel) corps.rappele = voulu.rappel;
    }
    if (reassigne) corps.employeId = apres.employeId = voulu.employeId || null;
    if (voulu.duree && voulu.duree !== r.duree) corps.dureeMinutes = apres.duree = voulu.duree;
    if (voulu.motif && voulu.motif !== r.motif) corps.motif = apres.motif = voulu.motif;
    if (!Object.keys(corps).length) return true;

    const revenir = () => setChanges(({ [r.id]: _, ...reste }) => reste);
    setChanges((c) => ({ ...c, [r.id]: apres }));
    const adresse = `/api/rendezvous/${r.id}`;
    try {
      await envoyer(adresse, "PATCH", { ...corps, ...(annulation && { forcer: true }) }).catch((e) => {
        if (!e.data?.horsDisponibilite || !window.confirm(`${e.message}\n\nLe mettre là quand même ?`)) throw e;
        return envoyer(adresse, "PATCH", { ...corps, forcer: true });
      });
    } catch (e) {
      revenir();
      if (!e.data?.horsDisponibilite) setAnnonce({ texte: e.message, alerte: true });
      return false;
    }
    const nom = reassigne && (qui.get(corps.employeId)?.prenom || employes.find((x) => x.id === corps.employeId)?.nom || "personne");
    if (annulation) setAnnonce(null);
    else if (deplace) {
      setAnnonce({
        texte: `${r.nom} : ${jourProche(quand.jour, aujourdhui).toLowerCase()} à ${libelleHeure(quand.heure)}${nom ? `, avec ${nom}` : ""}`,
        retour: [{ ...r, ...apres, jour: quand.jour, debut: quand.heure }, { jour: r.jour, heure: r.debut, duree: r.duree, motif: r.motif, rappel: r.rappel, ...(reassigne && { employeId: r.employeId || null }) }],
      });
    }
    setVersion((n) => n + 1);
    if (deplace && !estCharge(quand.jour)) router.replace(`${PAGE}?voir=${r.id}`); // un jour qui n'est pas chargé : on y va
    else actualiser();
    return true;
  }

  // Annulé, rappelé, supprimé… : la page et l'aperçu se relisent. → réussi ou non
  async function agir(r, method, corps, avis) {
    try {
      await envoyer(`/api/rendezvous/${r.id}`, method, corps);
    } catch (e) {
      setAnnonce({ texte: e.message, alerte: true });
      return false;
    }
    if (method === "DELETE") {
      fermer();
      setChoix(null);
    } else {
      setChoix(r.id);
      if (avis) setMessage({ id: r.id, texte: avis });
      setVersion((n) => n + 1);
    }
    actualiser();
    return true;
  }

  function ouvrir(r) {
    setChoix(r.id);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`rdv-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  function voirBloquer() {
    setBloquer(true);
    requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  const rappeler = () => {
    setRecherche("");
    setARappeler(!aRappeler);
    if (!aRappeler && suivante.aRappeler.length) setChoix(suivante.aRappeler[0].id);
  };

  // Bandeau : un panneau « Réservé » par client attendu. Un clic ouvre l'aperçu.
  const papiers = panneaux(actifs, maintenant).map(({ r, tard, pied }) => {
    const vehicule = nomCourtVehicule(r.vehicule, estVr), h = libelleHeure(r.debut);
    return {
      id: r.id, href: `${PAGE}?voir=${r.id}`, genre: tard ? "place tard" : "place", entete: "RÉSERVÉ", montant: h, nom: r.nom, detail: vehicule, pied: [pied],
      texte: [h, r.nom, vehicule, r.motif, tard && pied].filter(Boolean).join(", "),
      onClick: (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); ouvrir(r); },
    };
  });

  const titre = { JOUR: () => jourLong(jourVu), SEMAINE: () => libelleSemaine(jours, aujourdhui), MOIS: () => libelleMois(jour.slice(0, 7)), LISTE: () => (debutListe === accueil ? "À partir d'aujourd'hui" : libelleSemaine(joursListe, aujourdhui)) }[vueMontree]();
  const ailleurs = vue === "MOIS" ? jour.slice(0, 7) !== accueil.slice(0, 7) : vue === "JOUR" ? jour !== accueil : !semaine.includes(accueil);
  const sansMec = actifs.filter((r) => semaine.includes(r.jour) && !qui.has(r.employeId)).length;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="calendrier" titre="Calendrier" phrase={phraseCalendrier(rdvs, { vr: estVr, maintenant })} papiers={papiers}>
          <div className="rangee">
            <Link className="bouton-bandeau" href={`${PAGE}/nouveau`} title="Donner un rendez-vous"><Icone nom="plus" taille={17} />Rendez-vous</Link>
            <button type="button" className="bouton-bandeau second" aria-expanded={bloquer} onClick={() => (bloquer ? setBloquer(false) : voirBloquer())}><Icone nom="bloque" taille={16} />Bloquer<span className="long">des heures</span></button>
          </div>
        </BandeauPhoto>
      </div>
      <div ref={haut} className="conteneur-page-large cal" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {bloquer && <HeuresBloquees key={jourVu} periodes={periodes.filter((p) => new Date(p.fin) > maintenant)} jour={jourVu < aujourdhui ? aujourdhui : jourVu} onChange={actualiser} onFermer={() => setBloquer(false)} />}
        <ChiffresCalendrier
          parJour={parJour} regles={regles} equipe={qui} place={place && { ...place, href: lienNouveau(place) }} suivante={suivante} rappelAuto={rappelAuto} maintenant={maintenant}
          choix={aRappeler ? "RAPPELER" : q ? null : vue === "JOUR" && jour === aujourdhui ? "JOUR" : vue === "SEMAINE" && semaine.includes(aujourdhui) ? "SEMAINE" : null}
          onJour={() => aller(aujourdhui, "JOUR")} onSemaine={() => aller(aujourdhui, "SEMAINE")} onRappeler={rappeler}
        />

        <div className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste" aria-label="Calendrier">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, nom]) => <button key={cle} type="button" aria-pressed={vueMontree === cle} onClick={() => aller(jour, cle)}>{nom}</button>)}
              </div>
              <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setARappeler(false); }} placeholder={estVr ? "Client, VR, travail…" : "Client, plaque, travail…"} label="Chercher un rendez-vous" />
            </div>
            {!q && !aRappeler && (
              <div className="cal-tete" aria-busy={enRoute}>
                <div className="fleches">
                  <button type="button" className="nav" onClick={() => avancer(-1)} aria-label="Avant"><Icone nom="chevronGauche" taille={17} /></button>
                  <button type="button" className="nav" onClick={() => avancer(1)} aria-label="Après"><Icone nom="chevron" taille={17} /></button>
                </div>
                {ailleurs && <button type="button" className="nav" onClick={() => aller(accueil)}>Aujourd&apos;hui</button>}
                <h2 aria-live="polite">{titre}</h2>
                {(vue === "SEMAINE" || vue === "LISTE") && equipe.length > 0 && (
                  <div className="puces mecs" role="group" aria-label="Mécanicien">
                    <button type="button" aria-pressed={mec === null} onClick={() => setMec(null)}>Tous</button>
                    {equipe.map((m) => <button key={m.id} type="button" aria-pressed={mec === m.id} onClick={() => setMec(mec === m.id ? null : m.id)} title={m.nom}><Avatar m={m} /><span>{m.prenom}</span></button>)}
                    {(sansMec > 0 || mec === "") && <button type="button" aria-pressed={mec === ""} onClick={() => setMec(mec === "" ? null : "")}><Avatar /><span>À assigner</span><b>{sansMec}</b></button>}
                  </div>
                )}
              </div>
            )}

            <div className={enRoute ? "cal-attente" : undefined}>
              {vueMontree === "JOUR" && <RubanJours jours={jours} jour={jourVu} parJour={parJour} regles={regles} maintenant={maintenant} onJour={(j) => aller(j)} />}
              {(vueMontree === "JOUR" || vueMontree === "SEMAINE") && (
                <GrilleCalendrier
                  colonnes={colonnes} jour={jourVu} parEmploye={vueMontree === "JOUR"} mec={mec} regles={regles} maintenant={maintenant} choisi={affiche?.id} equipe={qui}
                  onJour={(j, dejaVu) => aller(j, dejaVu ? "JOUR" : vue)} onOuvrir={ouvrir} onDeplacer={(r, cible) => { setChoix(r.id); changer(r, cible); }}
                />
              )}
              {vueMontree === "MOIS" && <MoisCalendrier jour={jour} parJour={parJour} regles={regles} maintenant={maintenant} onJour={(j) => aller(j, "JOUR")} />}
              {vueMontree === "LISTE" && (
                <>
                  {aRappeler && <p className="note">Seulement : à rappeler ({liste.length}). <button type="button" onClick={() => setARappeler(false)}>Revenir au calendrier</button></p>}
                  <ListeRendezVous rdvs={liste} parJour={parJour} regles={regles} equipe={qui} maintenant={maintenant} choisi={affiche?.id} onOuvrir={ouvrir} />
                  {!liste.length && (
                    <div className="vide">
                      <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={q ? "loupe" : "calendrier"} taille={26} couleur="var(--success)" /></span>
                      <p>{q ? `Aucun rendez-vous d'ici le ${jourLong(charge[1].fin).replace(/^\S+ /, "")} ne correspond à « ${recherche.trim()} ». La recherche du haut de la page les cherche tous.` : aRappeler ? "Tous les clients sont rappelés." : mec !== null ? `Aucun rendez-vous ${mec ? `pour ${qui.get(mec)?.prenom || "lui"}` : "à assigner"} dans ces deux semaines.` : "Aucun rendez-vous dans ces deux semaines."}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
          {affiche && (
            <ApercuRendezVous
              r={affiche} etat={etatRdv(affiche, maintenant)} initial={apercuInitial} version={version} acces={acces} nomEntreprise={nomEntreprise} equipe={equipe} employes={employes}
              charges={parJour.get(affiche.jour) || []} regles={regles} ouvert={ouvert} maintenant={maintenant} message={message?.id === affiche.id ? message : null} rappelAuto={rappelAuto}
              places={() => placesLibres({ jours: joursDes(aujourdhui, RECHERCHE_PLACE), parJour, regles, mecaniciens, duree: affiche.duree / 60, employeId: affiche.employeId, max: 3, maintenant })}
              onChanger={(voulu) => changer(affiche, voulu)} onAgir={(...action) => agir(affiche, ...action)} onFermer={fermer}
            />
          )}
        </div>
        <nav className="gestion" aria-label="Réglages et impression">
          <Link href={`${PAGE}/parametres-web`}><Icone nom="globe" taille={16} />Réservations en ligne</Link>
          {acces.parametres && <Link href="/gerant/parametres"><Icone nom="horloge" taille={16} />Heures d&apos;ouverture</Link>}
          <button type="button" aria-expanded={bloquer} onClick={() => (bloquer ? setBloquer(false) : voirBloquer())}><Icone nom="bloque" taille={16} />Heures bloquées</button>
          <Link href={`${PAGE}/imprimer?date=${jourVu}`} target="_blank"><Icone nom="imprimante" taille={16} />Imprimer la journée</Link>
        </nav>
      </div>
      {annonce && (
        <div className={`cal-annonce${annonce.alerte ? " alerte" : ""}`} role="status">
          <Icone nom={annonce.alerte ? "alerte" : "crochet"} taille={17} /><span>{annonce.texte}</span>
          {annonce.retour && <button type="button" onClick={() => changer(...annonce.retour, { annulation: true })}>Annuler</button>}
          <button type="button" className="fin" onClick={() => setAnnonce(null)} aria-label="Fermer">✕</button>
        </div>
      )}
    </>
  );
}
