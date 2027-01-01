"use client";

// Notifications : les avis pas encore lus épinglés au babillard, les chiffres du
// haut, la liste jour par jour et l'avis choisi à côté (ApercuAvis.js). Avec la
// section « Notifications » : un message à l'équipe, les notifications cédulées
// et qui les a activées ; au niveau 4, qui reçoit quoi. Genres, textes et
// calculs : lib/notificationsVisuel.js.

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motsRecherche, correspondRecherche } from "@/lib/recherche";
import { cleJourQuebec, libelleJour } from "@/lib/regroupementDates";
import {
  COULEURS, FAMILLES, avisPressants, departsDeLaSemaine, destinatairesCedulee, estUrgent, heureCedulee, heureCourte, lignesAvis, phraseAvis, prochaineCedulee,
  quandCourt, recusParJour, sansEmoji, texteDepart, titreAvis, visuelAvis,
} from "@/lib/notificationsVisuel";
import ActivationNotifications from "../components/ActivationNotifications";
import BandeauPhoto from "../components/BandeauPhoto";
import { ChampRecherche } from "../components/BarreListe";
import CarteBarres from "../components/CarteBarres";
import { Icone } from "../components/StyleSection";
import ApercuAvis from "./ApercuAvis";
import { FicheCedulee, ListeCedulees } from "./Cedulees";
import MessageEquipe from "./MessageEquipe";
import { EquipeAppareils, QuiRecoitQuoi } from "./Regles";
import { envoyer } from "./pieces";

const TRANCHE = 40;
const TITRES = { CEDULEES: "Notifications cédulées", EQUIPE: "Qui a activé les notifications", REGLES: "Qui reçoit quoi" };
const trier = (liste) => [...liste].sort((a, b) => a.heure.localeCompare(b.heure));

// moi : { id, role, appareils, coupees }, ou null pour le développeur, qui n'a
// pas d'avis ; nonLues : toutes, même plus vieilles que la liste ; complet : la
// liste les a tous ; voir : l'avis à montrer d'abord ; gestion : { rolesParType,
// equipe, roles, cedulees, peutEnvoyer, peutRegler }, ou null ; heure : celle du
// serveur
export default function NotificationsClient({ moi, avis: avisServeur, nonLues, complet, voir, clePublique, gestion, types, heure }) {
  const router = useRouter();
  const maintenant = useMemo(() => new Date(heure), [heure]);
  const [lues, setLues] = useState({}); // id → lue, en attendant le serveur
  const [vue, setVue] = useState(moi ? "TOUTES" : gestion?.peutEnvoyer ? "CEDULEES" : "REGLES");
  const [garder, setGarder] = useState(new Set()); // lus depuis l'ouverture de « Pas lues »
  const [famille, setFamille] = useState("");
  const [recherche, setRecherche] = useState("");
  const [nombre, setNombre] = useState(TRANCHE);
  const [choix, setChoix] = useState(voir);
  const [cote, setCote] = useState(null); // à côté : null (l'avis), { message, pour } ou { cedulee } (null : nouvelle)
  const [ouvert, setOuvert] = useState(!!voir);
  const [cedulees, setCedulees] = useState(gestion?.cedulees || []);
  const [rolesParType, setRolesParType] = useState(gestion?.rolesParType || {});
  const [coupees, setCoupees] = useState(moi?.coupees || []);
  const [refus, setRefus] = useState("");
  const grille = useRef(null), file = useRef(Promise.resolve());

  const avis = useMemo(() => avisServeur.map((n) => (n.id in lues ? { ...n, lue: lues[n.id] } : n)), [avisServeur, lues]);
  // Le serveur compte aussi les plus vieux que la liste ; on y ajoute ce qui
  // vient de changer ici
  const aLire = Math.max(0, nonLues + avis.filter((n) => !n.lue).length - avisServeur.filter((n) => !n.lue).length);
  const affiche = avis.find((n) => n.id === choix) || avisPressants(avis)[0] || avis[0] || null;

  // Le serveur est d'accord : son compte fait foi de nouveau
  useEffect(() => {
    const serveur = new Map(avisServeur.map((n) => [n.id, n.lue]));
    setLues((l) => Object.fromEntries(Object.entries(l).filter(([id, lue]) => serveur.has(id) && serveur.get(id) !== lue)));
  }, [avisServeur]);
  // Un avis qui arrive pendant que la page est ouverte y paraît tout de suite
  useEffect(() => {
    const arrivee = (e) => { if (e.data?.type === "notification") router.refresh(); };
    navigator.serviceWorker?.addEventListener("message", arrivee);
    return () => navigator.serviceWorker?.removeEventListener("message", arrivee);
  }, [router]);
  // ?voir=<id> est retiré de l'adresse une fois l'avis ouvert
  const regarde = useRef(false);
  useEffect(() => {
    if (!voir || regarde.current) return;
    regarde.current = true;
    const n = avisServeur.find((x) => x.id === voir);
    if (n) marquer([n], true); else setOuvert(false);
    router.replace("/notifications", { scroll: false });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function marquer(liste, lue) {
    const ids = liste.filter((n) => n.lue !== lue).map((n) => n.id);
    if (!ids.length) return;
    setLues((l) => ({ ...l, ...Object.fromEntries(ids.map((id) => [id, lue])) }));
    if (lue) setGarder((s) => new Set([...s, ...ids]));
    await enregistrer(() => envoyer("/api/notifications/lues", "POST", { ids, lue }), () => setLues((l) => ({ ...l, ...Object.fromEntries(ids.map((id) => [id, !lue])) })));
  }
  async function toutLire() {
    const avant = lues;
    setLues(Object.fromEntries(avisServeur.map((n) => [n.id, true])));
    await enregistrer(() => envoyer("/api/notifications/lues", "POST", { toutes: true }), () => setLues(avant));
  }
  // Un après l'autre : le dernier choix est bien celui qui reste. Refusé, l'écran
  // revient comme avant
  function enregistrer(action, annuler) {
    setRefus("");
    const suite = file.current.then(action).then(() => router.refresh(), (e) => { annuler(); setRefus(e.message); });
    file.current = suite;
    return suite;
  }

  const estAvis = vue === "TOUTES" || vue === "NON_LUES";
  function changerVue(v, defiler = false) {
    setVue(v);
    setNombre(TRANCHE);
    setFamille("");
    setGarder(new Set());
    setCote(null);
    setOuvert(false);
    setRefus("");
    if (defiler) requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function ouvrir(n) {
    setChoix(n.id);
    setCote(null);
    setOuvert(true);
    marquer([n], true);
  }
  function ouvrirCote(c) {
    setCote(c);
    setOuvert(true);
    if (getComputedStyle(grille.current).gridTemplateColumns.includes(" ")) requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  }
  function fermer() {
    setOuvert(false);
    setCote(null);
    document.getElementById(cote?.cedulee ? `cedulee-${cote.cedulee.id}` : `avis-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  const accueil = moi ? "TOUTES" : gestion?.peutEnvoyer ? "CEDULEES" : "REGLES";
  const basculerVue = (v) => changerVue(vue === v ? accueil : v, vue !== v);

  function cedulee(c) {
    setCedulees((l) => trier(l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c]));
    fermer();
  }
  function changerRole(type, role) {
    const avant = rolesParType[type] || [], apres = avant.includes(role) ? avant.filter((r) => r !== role) : [...avant, role];
    setRolesParType((r) => ({ ...r, [type]: apres }));
    enregistrer(() => envoyer("/api/notifications/reglages", "PUT", { roles: { [type]: apres } }), () => setRolesParType((r) => ({ ...r, [type]: avant })));
  }
  function changerMoi(type) {
    const avant = coupees, apres = avant.includes(type) ? avant.filter((t) => t !== type) : [...avant, type];
    setCoupees(apres);
    enregistrer(() => envoyer("/api/notifications/preferences", "PUT", { coupees: apres }), () => setCoupees(avant));
  }

  // ---------- Ce que montre la liste ----------
  const mots = motsRecherche(recherche);
  const deVue = vue === "NON_LUES" ? avis.filter((n) => !n.lue || garder.has(n.id)) : avis;
  const familles = Object.keys(FAMILLES).map((f) => [f, deVue.filter((n) => visuelAvis(n.type).famille === f).length]).filter(([, n]) => n);
  const familleVue = familles.length > 1 && familles.some(([f]) => f === famille) ? famille : "";
  const trouves = deVue.filter((n) => (!familleVue || visuelAvis(n.type).famille === familleVue) && correspondRecherche(mots, n.titre, n.corps, visuelAvis(n.type).label));
  const jours = [];
  for (const n of trouves.slice(0, nombre)) {
    const cle = cleJourQuebec(n.creeLe);
    if (jours.at(-1)?.cle !== cle) jours.push({ cle, avis: [] });
    jours.at(-1).avis.push(n);
  }

  // ---------- L'en-tête ----------
  const prochaine = prochaineCedulee(cedulees, maintenant);
  const equipe = gestion?.equipe || [], actives = equipe.filter((e) => e.appareils.length).length;
  const clic = (action) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); action(); };
  // Le développeur n'a pas d'avis : ce qui part tout seul
  const papiers = moi
    ? avisPressants(avis).map((n) => {
      const v = visuelAvis(n.type);
      return {
        id: n.id, href: `/notifications?voir=${n.id}`, genre: `avis ${v.famille.toLowerCase()}${estUrgent(n) ? " urgent" : ""}`, entete: estUrgent(n) ? "Urgent" : v.court, numero: quandCourt(n.creeLe, maintenant),
        nom: titreAvis(n), detail: lignesAvis(n).join(", "), texte: `${v.label} : ${titreAvis(n)}`, onClick: clic(() => ouvrir(n)),
      };
    })
    : cedulees.filter((c) => c.actif).map((c) => ({
      id: c.id, href: "/notifications", genre: "avis equipe", entete: "Cédulée", numero: heureCedulee(c), nom: sansEmoji(c.titre), detail: destinatairesCedulee(c, gestion), texte: `${c.titre}, à ${heureCedulee(c)}`,
      onClick: clic(() => { changerVue("CEDULEES"); ouvrirCote({ cedulee: c }); }),
    }));
  const phrase = moi ? phraseAvis(avis, { total: aLire, maintenant })
    : prochaine ? `La prochaine notification cédulée part ${texteDepart(prochaine, maintenant)} : ${sansEmoji(prochaine.cedulee.titre)}.` : "Les avis vont aux employés. Ici, tu règles qui les reçoit et ce qui part tout seul.";

  const recus = recusParJour(avis, maintenant), semaine = recus.reduce((s, j) => s + j.total, 0), aujourdhui = recus.at(-1).total;
  const parFamille = Object.keys(FAMILLES).map((f) => ({ cle: f, total: avis.filter((n) => !n.lue && visuelAvis(n.type).famille === f).length, couleur: FAMILLES[f].couleur, titre: FAMILLES[f].nom })).filter((b) => b.total);
  const vieux = avisPressants(avis).reduce((a, n) => (!a || n.creeLe < a.creeLe ? n : a), null);

  const outil = (v, icone, nom) => <button type="button" aria-pressed={vue === v} onClick={() => basculerVue(v)}><Icone nom={icone} taille={16} />{nom}</button>;
  const reglages = gestion?.peutRegler && moi ? { coupees, rolesDe: (t) => gestion.roles.filter((r) => (rolesParType[t] || []).includes(r.cle)).map((r) => r.nom), changer: changerMoi, voirRegles: () => changerVue("REGLES", true) } : null;
  const aCote = cote?.message || cote && "cedulee" in cote ? "cote" : estAvis && affiche ? "avis" : null;

  return (
    <>
      <div className="conteneur-page-large ntf-tete" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="notifications" titre="Notifications" phrase={phrase} papiers={papiers}>
          {(gestion?.peutEnvoyer || aLire > 0) && (
            <div className="rangee">
              {gestion?.peutEnvoyer && <button type="button" className="bouton-bandeau" onClick={() => ouvrirCote({ message: true, pour: null })}><Icone nom="courriel" taille={17} />Message à l&apos;équipe</button>}
              {aLire > 0 && <button type="button" className={`bouton-bandeau${gestion?.peutEnvoyer ? " second" : ""}`} onClick={toutLire}><Icone nom="crochet" taille={16} />Tout marquer lu</button>}
            </div>
          )}
        </BandeauPhoto>
      </div>
      <div className="conteneur-page-large ntf" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {moi && <ActivationNotifications clePublique={clePublique} bande />}
        <div className={`factures-cartes${moi && gestion?.peutEnvoyer ? "" : " trois"}`}><div className="grille">
          {moi && (
            <>
              <CarteBarres icone="cloche" teinte={COULEURS.ROUGE} titre="Pas encore lus" valeur={aLire} note={vieux ? `le plus ancien : ${quandCourt(vieux.creeLe, maintenant)}` : "tout est lu"} actif={vue === "NON_LUES"} onClick={() => basculerVue("NON_LUES")} barres={parFamille} />
              <CarteBarres icone="calendrier" teinte={COULEURS.BLEU} titre="Reçus en 7 jours" valeur={semaine} note={aujourdhui ? `${aujourdhui} aujourd'hui` : "aucun aujourd'hui"} onClick={() => changerVue("TOUTES", true)} barres={recus.map((j) => ({ ...j, couleur: COULEURS.BLEU }))} />
            </>
          )}
          {gestion ? (
            <CarteBarres icone="telephone" teinte={COULEURS.VERT} titre="Notifications activées" valeur={`${actives} sur ${equipe.length}`} note={actives === equipe.length ? "toute l'équipe" : `${equipe.length - actives} à la cloche seulement`} actif={vue === "EQUIPE"} onClick={() => basculerVue("EQUIPE")}
              barres={[{ cle: "oui", total: actives, couleur: COULEURS.VERT, titre: "Activées" }, { cle: "non", total: equipe.length - actives, couleur: COULEURS.AMBRE, titre: "Pas activées" }]} />
          ) : (
            <CarteBarres icone="telephone" teinte={COULEURS.VERT} titre="Mes appareils" valeur={moi.appareils.length} note={moi.appareils.length ? "reçoivent mes avis" : "à la cloche de l'appli seulement"} barres={[]} />
          )}
          {gestion?.peutEnvoyer && (
            <CarteBarres icone="horloge" teinte={COULEURS.VIOLET} titre="Prochain rappel" valeur={prochaine ? heureCedulee(prochaine) : "Aucune"} note={prochaine ? `${libelleJour(prochaine.cle, cleJourQuebec(maintenant)).toLowerCase()} : ${sansEmoji(prochaine.cedulee.titre)}` : "aucune notification cédulée"} actif={vue === "CEDULEES"} onClick={() => basculerVue("CEDULEES")}
              barres={departsDeLaSemaine(cedulees, maintenant).map((j) => ({ ...j, couleur: COULEURS.VIOLET }))} />
          )}
          {!moi && gestion?.peutRegler && <CarteBarres icone="utilisateurs" teinte={COULEURS.BLEU} titre="Genres d'avis" valeur={types.length} note="qui reçoit quoi" actif={vue === "REGLES"} onClick={() => basculerVue("REGLES")} barres={Object.keys(FAMILLES).map((f) => ({ cle: f, total: types.filter((t) => visuelAvis(t).famille === f).length, couleur: FAMILLES[f].couleur, titre: FAMILLES[f].nom })).filter((b) => b.total)} />}
        </div></div>
        {gestion && (
          <nav className="gestion" aria-label="Gérer les notifications">
            {gestion.peutEnvoyer && outil("CEDULEES", "horloge", `Cédulées (${cedulees.length})`)}
            {outil("EQUIPE", "telephone", "Qui les a activées")}
            {gestion.peutRegler && outil("REGLES", "reglages", "Qui reçoit quoi")}
          </nav>
        )}
        {refus && <p className="refus" role="alert">{refus}</p>}
        <div ref={grille} className={`factures-grille bons-grille${aCote ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label={estAvis ? "Avis reçus" : TITRES[vue]}>
            {estAvis ? (
              <>
                <div className="barre-liste">
                  <div className="vues-bons" role="group" aria-label="Affichage">
                    {[["TOUTES", "Tous"], ["NON_LUES", "Pas lus", aLire]].map(([cle, nom, n]) => <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => changerVue(cle)}>{nom}{n !== undefined && <span>{n}</span>}</button>)}
                  </div>
                  <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setNombre(TRANCHE); }} placeholder="Client, numéro, mot de l'avis…" label="Chercher un avis" />
                </div>
                {familles.length > 1 && (
                  <div className="puces dus categories" role="group" aria-label="Genre d'avis">
                    {familles.map(([f, n]) => <button key={f} type="button" aria-pressed={familleVue === f} onClick={() => { setFamille(familleVue === f ? "" : f); setNombre(TRANCHE); }}><i style={{ background: FAMILLES[f].couleur }} /><span>{FAMILLES[f].nom}</span><b>{n}</b>{familleVue === f && <em aria-hidden="true">✕</em>}</button>)}
                  </div>
                )}
                {jours.map((j) => (
                  <div key={j.cle}>
                    <p className="mois">{libelleJour(j.cle, cleJourQuebec(maintenant))}</p>
                    {j.avis.map((n) => {
                      const v = visuelAvis(n.type);
                      return (
                        <button key={n.id} id={`avis-${n.id}`} type="button" className={`ntf-rang${n.lue ? "" : " neuf"}`} aria-current={(aCote === "avis" && affiche.id === n.id) || undefined} style={{ "--c": v.couleur }} onClick={() => ouvrir(n)}>
                          <span className="ic"><Icone nom={v.icone} taille={19} /></span>
                          <span className="dit"><b>{estUrgent(n) && <em>Urgent</em>}{titreAvis(n)}</b>{n.corps && <small>{lignesAvis(n).join(" · ")}</small>}</span>
                          <span className="quand">{heureCourte(n.creeLe)}{!n.lue && <i title="Pas lu" />}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
                {trouves.length > nombre && <button type="button" className="inv-plus" onClick={() => setNombre((n) => n + TRANCHE)}>Afficher plus ({trouves.length - nombre})</button>}
                {!trouves.length && (
                  <div className="vide">
                    <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={mots.length ? "loupe" : vue === "NON_LUES" ? "crochet" : "cloche"} taille={26} couleur="var(--success)" /></span>
                    <p>{mots.length ? `Aucun avis ne correspond à « ${recherche.trim()} ».` : vue === "NON_LUES" ? "Tout est lu." : "Aucun avis pour l'instant."}</p>
                  </div>
                )}
                {avis.length > 0 && !mots.length && trouves.length <= nombre && <p className="note">{complet ? "Un avis s'efface tout seul après 60 jours." : `Les ${avis.length} derniers avis. Ils s'effacent tout seuls après 60 jours.`}</p>}
              </>
            ) : (
              <>
                <header className="ntf-titre">
                  <div><h2>{TITRES[vue]}</h2><p>{{
                    CEDULEES: "Elles partent toutes seules, à l'heure choisie.",
                    EQUIPE: "Sans elles, les avis restent à la cloche de l'appli.",
                    REGLES: "Touche un rôle pour qu'il reçoive ce genre d'avis, ou pour l'arrêter. C'est enregistré tout de suite.",
                  }[vue]}</p></div>
                  {vue === "CEDULEES" && cedulees.length > 0 && <button type="button" className="pn-bouton" onClick={() => ouvrirCote({ cedulee: null })}><Icone nom="plus" taille={16} />Ajouter</button>}
                  {moi && <button type="button" className="ntf-retour" onClick={() => changerVue("TOUTES")}>Mes avis</button>}
                </header>
                {vue === "CEDULEES" && <ListeCedulees cedulees={cedulees} gestion={gestion} maintenant={maintenant} choisie={cote?.cedulee?.id} onOuvrir={(c) => ouvrirCote({ cedulee: c })} onNouvelle={() => ouvrirCote({ cedulee: null })} />}
                {vue === "EQUIPE" && <EquipeAppareils equipe={equipe} roles={gestion.roles} moi={moi?.id} onEcrire={gestion.peutEnvoyer ? (id) => ouvrirCote({ message: true, pour: id }) : null} />}
                {vue === "REGLES" && <QuiRecoitQuoi types={types} roles={gestion.roles} rolesParType={rolesParType} coupees={coupees} moi={moi} onRole={changerRole} onMoi={changerMoi} />}
              </>
            )}
          </section>
          {aCote === "cote" && (cote.message
            ? <MessageEquipe key={`message ${cote.pour}`} gestion={gestion} moi={moi?.id} pour={cote.pour} ouvert={ouvert} onFermer={fermer} />
            : <FicheCedulee key={cote.cedulee ? `${cote.cedulee.id} ${cote.cedulee.actif}` : "nouvelle"} c={cote.cedulee} gestion={gestion} maintenant={maintenant} ouvert={ouvert} onChange={cedulee} onSupprime={(id) => { setCedulees((l) => l.filter((x) => x.id !== id)); fermer(); }} onFermer={fermer} />)}
          {aCote === "avis" && <ApercuAvis n={affiche} ouvert={ouvert} maintenant={maintenant} reglages={reglages} onLue={(n) => marquer([n], true)} onRemettre={(n) => marquer([n], false)} onFermer={fermer} />}
        </div>
      </div>
    </>
  );
}
