"use client";

// Rappels d'entretien : les cartes à poster, les chiffres du haut, la liste des
// clients à relancer, à appeler ou déjà rappelés, et celui choisi à côté avec le
// courriel exact qu'il recevra (ApercuRappel.js). Rien ne part sans être lu.
// Calculs et textes : lib/rappelsVisuel.js.

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { nomCourtVehicule } from "@/lib/clientsVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { COULEURS_RAPPELS as C, ETATS_RAPPEL, VUES_RAPPELS, estRevenu, moisSansVisite, phraseRappels, rappelsParMois, resultatRappels, texteEnvoi, textePlusDe, tranchesAttente, vueDuClient } from "@/lib/rappelsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { ChampRecherche } from "../../../components/BarreListe";
import CarteBarres from "../../../components/CarteBarres";
import { envoyer } from "../../../components/PanneauApercu";
import { Icone } from "../../../components/StyleSection";
import { ImageVehicule } from "../VisuelClient";
import { ApercuRappel, EnvoiRappels, ReglagesRappels } from "./ApercuRappel";

const TRANCHE = 50;

// clients, rappeles, reglages : chargerRappels (lib/tableauRappels.js) ;
// parJour : clients par jour quand l'envoi est automatique ; heure : du serveur
export default function RappelsClient({ clients, rappeles, reglages, nomEntreprise, courrielConfigure, peutRegler, parJour, acces, heure }) {
  const router = useRouter();
  const maintenant = new Date(heure);
  const delai = reglages.mois;
  const prets = clients.filter((c) => c.etat === "PRET"), autres = clients.filter((c) => c.etat !== "PRET");
  const [vue, setVue] = useState(prets.length || !autres.length ? "RELANCER" : "JOINDRE");
  const [tranche, setTranche] = useState("");
  const [retires, setRetires] = useState(new Set()); // décochés : pas dans l'envoi
  const [recherche, setRecherche] = useState("");
  const [nombre, setNombre] = useState(TRANCHE);
  const [choix, setChoix] = useState(null);
  const [cote, setCote] = useState(null); // « envoi », « reglages », ou null : le client choisi
  const [ouvert, setOuvert] = useState(false);
  const [message, setMessage] = useState(null); // { texte, alerte, annuler: [véhicules] }
  const [occupe, setOccupe] = useState(false);
  const grille = useRef(null);

  const resultat = resultatRappels(rappeles), parMois = rappelsParMois(rappeles, maintenant), tranches = tranchesAttente(clients, delai, maintenant);
  const envoi = prets.filter((c) => !retires.has(c.id));

  // ---------- Ce que montre la liste ----------
  const mots = motsRecherche(recherche);
  const deVue = vue === "RAPPELES" ? rappeles : vue === "RELANCER" ? prets : autres;
  const bornes = tranches.map((t, i) => ({ ...t, debut: i ? Number(t.cle) : 0, fin: Number(tranches[i + 1]?.cle ?? Infinity) }));
  const borne = vue !== "RAPPELES" && bornes.find((b) => b.cle === tranche);
  const trouves = deVue.filter((x) => (vue === "RAPPELES"
    ? correspondRecherche(mots, x.client.nom, x.client.telephone, x.vehicule)
    : (!borne || (moisSansVisite(x, maintenant) >= borne.debut && moisSansVisite(x, maintenant) < borne.fin)) && correspondRecherche(mots, x.nom, x.telephone, x.courriel, ...x.vehicules.flatMap((v) => [v.vehicule, v.plaque]))));
  const affiche = vue === "RAPPELES" ? null : trouves.find((c) => c.id === choix) || trouves[0] || null;
  const aCote = cote === "envoi" && !envoi.length ? null : cote || (affiche ? "client" : null);

  const debutListe = () => requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function changerVue(v, defiler = false) {
    setVue(v);
    setTranche("");
    setNombre(TRANCHE);
    setCote(null);
    setOuvert(false);
    if (defiler) debutListe();
  }
  function ouvrir(c) {
    if (vueDuClient(c) !== vue) changerVue(vueDuClient(c));
    setRecherche("");
    setTranche("");
    setChoix(c.id);
    setCote(null);
    setMessage(null);
    setOuvert(true);
  }
  function ouvrirCote(nom) {
    setCote(nom);
    setMessage(null);
    setOuvert(true);
    if (getComputedStyle(grille.current).gridTemplateColumns.includes(" ")) debutListe();
  }
  function fermer() {
    setOuvert(false);
    setCote(null);
    document.getElementById(`rappel-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  const basculer = (id) => setRetires((s) => { const t = new Set(s); if (!t.delete(id)) t.add(id); return t; });

  // Une demande à la fois ; le message reste en haut de la liste
  async function agir(action, suite) {
    setOccupe(true);
    setMessage(null);
    try {
      setMessage(suite(await action()));
      setCote(null);
      setOuvert(false);
      router.refresh();
    } catch (e) {
      setMessage({ texte: e.message, alerte: true });
    } finally {
      setOccupe(false);
    }
  }
  const vehiculesDe = (liste) => liste.flatMap((c) => c.vehicules.map((v) => v.id));
  const envoyerA = (liste) => agir(() => envoyer("/api/rappels-entretien", "POST", { vehiculeIds: vehiculesDe(liste) }), texteEnvoi);
  const noterJoint = (c) => agir(() => envoyer("/api/rappels-entretien", "POST", { vehiculeIds: vehiculesDe([c]), joint: true }), () => ({ texte: `${c.nom} est noté comme rappelé.`, annuler: vehiculesDe([c]) }));
  const annuler = (ids) => agir(() => envoyer("/api/rappels-entretien", "POST", { vehiculeIds: ids, joint: false }), () => ({ texte: "Remis dans la liste." }));
  const regler = (corps) => agir(() => envoyer("/api/rappels-entretien", "PATCH", corps), () => ({ texte: "Réglages enregistrés." }));

  // ---------- L'en-tête ----------
  const clic = (action) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); action(); };
  const papiers = [...prets, ...autres].slice(0, 3).map((c) => {
    const v = c.vehicules[0], depuis = textePlusDe(moisSansVisite(c, maintenant));
    return {
      id: c.id, href: `/secretaire/clients/${c.id}`, genre: "postale", entete: c.etat === "PRET" ? "Rappel" : "À appeler", numero: depuis, nom: c.nom, detail: v.vehicule,
      note: v.bon.travaux[0] ? `Fait : ${v.bon.travaux[0]}` : null, texte: `${c.nom}, ${v.vehicule}, aucune visite depuis ${depuis}`, onClick: clic(() => ouvrir(c)),
    };
  });
  const calendrier = <><span className="mois">Rappel</span><b>{delai}</b><span>mois sans visite</span></>;
  const outil = (actif, icone, nom, action) => <button type="button" aria-pressed={actif} onClick={action}><Icone nom={icone} taille={16} />{nom}</button>;
  const carteVue = (v) => changerVue(vue === v ? "RELANCER" : v, vue !== v);
  const plusLong = prets.length ? textePlusDe(Math.max(...prets.map((c) => moisSansVisite(c, maintenant)))) : null;

  return (
    <>
      <div className="conteneur-page-large rap-tete" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="rappels" titre="Rappels d'entretien" phrase={phraseRappels({ prets, autres, delai, auto: reglages.auto, courriel: courrielConfigure, maintenant })} papiers={papiers} ecrans={{ calendrier }}>
          <div className="rangee">
            {courrielConfigure && envoi.length > 0 && <button type="button" className="bouton-bandeau" onClick={() => { changerVue("RELANCER"); ouvrirCote("envoi"); }}><Icone nom="courriel" taille={17} />{envoi.length > 1 ? `Envoyer les ${envoi.length} rappels` : "Envoyer le rappel"}</button>}
            <Link className={`bouton-bandeau${courrielConfigure && envoi.length ? " second" : ""}`} href="/secretaire/clients"><Icone nom="utilisateurs" taille={16} />Clients</Link>
          </div>
        </BandeauPhoto>
      </div>
      <div className="conteneur-page-large rap" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div className="factures-cartes"><div className="grille">
          <CarteBarres icone="courriel" teinte={C.BLEU} titre="À relancer" valeur={prets.length} note={plusLong ? `jusqu'à ${plusLong}` : "personne"} actif={vue === "RELANCER"} onClick={() => changerVue("RELANCER", true)} barres={tranchesAttente(prets, delai, maintenant)} />
          <CarteBarres icone="telephone" teinte={C.AMBRE} titre="À appeler" valeur={autres.length} note={autres.length ? "pas de courriel possible" : "aucun"} actif={vue === "JOINDRE"} onClick={() => carteVue("JOINDRE")}
            barres={[["SANS_COURRIEL", "Sans courriel"], ["DESABONNE", "Désabonnés"]].map(([e, titre]) => ({ cle: e, titre, couleur: ETATS_RAPPEL[e].couleur, total: autres.filter((c) => c.etat === e).length }))} />
          <CarteBarres icone="calendrier" teinte="#7c5cc4" titre="Rappelés en un an" valeur={resultat.total} note={parMois.at(-1).total ? `${parMois.at(-1).total} ce mois-ci` : "aucun ce mois-ci"} actif={vue === "RAPPELES"} onClick={() => carteVue("RAPPELES")} barres={parMois.map((m) => ({ ...m, titre: `${m.nom} : ${m.total}`, couleur: "#7c5cc4" }))} />
          <CarteBarres icone="crochet" teinte={C.VERT} titre="Revenus après un rappel" valeur={resultat.taux === null ? "—" : `${resultat.revenus} sur ${resultat.total}`} note={resultat.taux === null ? "à voir après les premiers rappels" : `${resultat.taux} % des véhicules`} onClick={() => changerVue("RAPPELES", true)}
            barres={[{ cle: "oui", total: resultat.revenus, couleur: C.VERT, titre: "Revenus, ou avec un rendez-vous" }, { cle: "non", total: resultat.attente, couleur: C.GRIS, titre: "Pas encore" }]} />
        </div></div>
        <nav className="gestion" aria-label="Réglages et autres rappels">
          {outil(cote === "reglages", "reglages", reglages.auto ? "Envoi automatique actif" : "Délai et envoi automatique", () => (cote === "reglages" ? fermer() : ouvrirCote("reglages")))}
          {acces.pneus && <Link href="/pneus"><Icone nom="pneu" taille={16} />Changements de pneus</Link>}
          {acces.calendrier && <Link href="/secretaire/calendrier"><Icone nom="calendrier" taille={16} />Calendrier</Link>}
        </nav>
        {message && !ouvert && <p className={`rap-message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span>{message.annuler && <button type="button" onClick={() => annuler(message.annuler)} disabled={occupe}>Annuler</button>}</p>}

        <div ref={grille} className={`factures-grille bons-grille${aCote ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label={VUES_RAPPELS[vue].nom}>
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {[["RELANCER", prets.length], ["JOINDRE", autres.length], ["RAPPELES", rappeles.length]].map(([v, n]) => <button key={v} type="button" aria-pressed={vue === v} onClick={() => changerVue(v)}>{VUES_RAPPELS[v].nom}<span>{n}</span></button>)}
              </div>
              <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setNombre(TRANCHE); }} placeholder="Nom, téléphone, véhicule…" label="Chercher un client" />
            </div>
            {vue !== "RAPPELES" && deVue.length > 3 && (
              <div className="puces dus categories" role="group" aria-label="Depuis la dernière visite">
                {bornes.map((b) => [b, deVue.filter((c) => { const m = moisSansVisite(c, maintenant); return m >= b.debut && m < b.fin; }).length]).filter(([, n]) => n).map(([b, n]) => (
                  <button key={b.cle} type="button" aria-pressed={tranche === b.cle} onClick={() => setTranche(tranche === b.cle ? "" : b.cle)}><i style={{ background: b.couleur }} /><span>{b.titre}</span><b>{n}</b>{tranche === b.cle && <em aria-hidden="true">✕</em>}</button>
                ))}
              </div>
            )}
            {vue === "RELANCER" && prets.length > 0 && courrielConfigure && (
              <p className="rap-envoi">
                <label><input type="checkbox" checked={envoi.length === prets.length} ref={(e) => { if (e) e.indeterminate = envoi.length > 0 && envoi.length < prets.length; }} onChange={() => setRetires(envoi.length === prets.length ? new Set(prets.map((c) => c.id)) : new Set())} /><b>{envoi.length === prets.length ? "Tous cochés" : `${envoi.length} sur ${prets.length} cochés`}</b></label>
                <button type="button" disabled={!envoi.length} onClick={() => ouvrirCote("envoi")}>Relire et envoyer</button>
              </p>
            )}
            {vue === "RAPPELES" ? trouves.slice(0, nombre).map((r) => <RangRappele key={r.id} r={r} maintenant={maintenant} acces={acces} />)
              : trouves.slice(0, nombre).map((c) => <RangClient key={c.id} c={c} maintenant={maintenant} coche={vue === "RELANCER" && courrielConfigure ? !retires.has(c.id) : null} onCoche={() => basculer(c.id)} choisi={aCote === "client" && affiche?.id === c.id} onOuvrir={() => ouvrir(c)} />)}
            {trouves.length > nombre && <button type="button" className="inv-plus" onClick={() => setNombre((n) => n + TRANCHE)}>Afficher plus ({trouves.length - nombre})</button>}
            {!trouves.length && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={mots.length ? "loupe" : vue === "RAPPELES" ? "cloche" : "crochet"} taille={26} couleur="var(--success)" /></span>
                <p>{mots.length ? `Personne ne correspond à « ${recherche.trim()} ».` : VUES_RAPPELS[vue].vide}</p>
              </div>
            )}
            {vue !== "RAPPELES" && !mots.length && <p className="note">{vue === "RELANCER" ? `Ceux qui ne sont pas venus depuis ${delai} mois ou plus, sans rendez-vous à venir. Un seul rappel par visite.` : "Sans courriel au dossier, ou désabonnés : aucun rappel ne part tout seul. Une fois joints, note-le et ils sortent de la liste."}</p>}
          </section>
          {aCote === "envoi" && <EnvoiRappels liste={envoi} ouvert={ouvert} occupe={occupe} message={message} maintenant={maintenant} onRetirer={basculer} onEnvoyer={() => envoyerA(envoi)} onFermer={fermer} />}
          {aCote === "reglages" && <ReglagesRappels key={JSON.stringify(reglages)} reglages={reglages} prets={prets.length} parJour={parJour} courriel={courrielConfigure} peutRegler={peutRegler} ouvert={ouvert} occupe={occupe} message={message} onEnregistrer={regler} onFermer={fermer} />}
          {aCote === "client" && <ApercuRappel key={affiche.id} c={affiche} ouvert={ouvert} occupe={occupe} message={message} courriel={courrielConfigure} nomEntreprise={nomEntreprise} acces={acces} maintenant={maintenant} onEnvoyer={() => envoyerA([affiche])} onJoint={() => noterJoint(affiche)} onFermer={fermer} />}
        </div>
      </div>
    </>
  );
}

// coche : dans l'envoi ou non ; null : rien à cocher
function RangClient({ c, maintenant, coche, onCoche, choisi, onOuvrir }) {
  const v = c.vehicules[0], mois = moisSansVisite(c, maintenant), e = ETATS_RAPPEL[c.etat], points = c.vehicules.reduce((s, x) => s + x.aSurveiller.length, 0);
  return (
    <div className={`rap-rang${coche === null ? " sans-coche" : ""}`} data-choisi={choisi || undefined}>
      {coche !== null && <label><input type="checkbox" checked={coche} onChange={onCoche} aria-label={`Envoyer le rappel à ${c.nom}`} /></label>}
      <button type="button" id={`rappel-${c.id}`} onClick={onOuvrir} aria-current={choisi || undefined}>
        <span className="im"><ImageVehicule v={v} /></span>
        <span className="quoi"><b>{c.nom}</b><small>{v.vehicule}{c.vehicules.length > 1 && ` et ${pluriel(c.vehicules.length - 1, "autre")}`}</small></span>
        <span className="fait">{v.bon.travaux[0] || "Visite"}<small>{points ? <i>{pluriel(points, "point")} à surveiller</i> : `le ${dateFacture(v.derniereVisite, maintenant)}`}</small></span>
        <span className="mois-sans"><b className={mois >= 12 ? "danger" : undefined}>{textePlusDe(mois)}</b>{c.etat !== "PRET" && <small style={{ "--c": e.couleur }}>{e.nom}</small>}</span>
      </button>
    </div>
  );
}

function RangRappele({ r, maintenant, acces }) {
  const contenu = (
    <>
      <span className="im"><ImageVehicule v={r} /></span>
      <span className="quoi"><b>{r.client.nom}</b><small>{nomCourtVehicule({ marque: r.vehicule })}</small></span>
      <span className="fait">Rappelé le {dateFacture(r.le, maintenant)}<small>{r.client.telephone}</small></span>
      <span className="mois-sans"><small style={{ "--c": estRevenu(r) ? C.VERT : C.GRIS }}>{r.visite ? `Revenu le ${dateFacture(r.visite.le, maintenant)}` : r.rdv ? `Rendez-vous le ${dateFacture(r.rdv, maintenant)}` : "Pas encore revenu"}</small></span>
    </>
  );
  return <div className="rap-rang sans-coche"><Link href={r.visite && acces.bons ? `/bons/${r.visite.bonId}` : `/secretaire/clients/${r.client.id}`}>{contenu}</Link></div>;
}
