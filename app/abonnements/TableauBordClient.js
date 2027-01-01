"use client";

// Tableau de bord des abonnements : les factures à recevoir dans le bandeau,
// les chiffres, ce qu'il y a à faire ou la liste des abonnements ; à côté, la
// facture ou l'abonnement choisi (ApercuAbo.js). Calculs et textes :
// lib/abonnementsVisuel.js et lib/abonnementsCalculs.js.

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FREQUENCES, argent, etatFacture, joursRetard, montantPeriode, revenuMensuel, soldeFacture, trouver } from "@/lib/abonnementsCalculs";
import { C, VUES_ABO, aFaireAbo, agesAbo, courte, encaisseParMois, etatEntente, phraseAbo, rond } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import BandeauPhoto from "../components/BandeauPhoto";
import { ChampRecherche } from "../components/BarreListe";
import CarteBarres from "../components/CarteBarres";
import DeclarationsInterac from "../components/DeclarationsInterac";
import { envoyer } from "../components/PanneauApercu";
import { Avatar, Icone } from "../components/StyleSection";
import { ApercuAbonnement, ApercuFactureAbo } from "./ApercuAbo";

const MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" });

export default function TableauBordClient({ abonnements, factures, paiements, chiffres, auto, dernierAuto, aujourdhui, taxes, modalites, interac, alertesParc = [], courriel, parc }) {
  const router = useRouter();
  const actifs = abonnements.filter((a) => a.statut === "ACTIF"), autres = abonnements.filter((a) => a.statut !== "ACTIF");
  const aFaire = aFaireAbo({ abonnements, factures, alertesParc, modalites, auto, aujourdhui });
  const [vue, setVue] = useState(aFaire.length ? "FAIRE" : "ACTIF");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null); // { genre, id }
  const [ouvert, setOuvert] = useState(false);
  const [message, setMessage] = useState(null); // { texte, alerte }
  const [occupe, setOccupe] = useState(false);
  const grille = useRef(null);

  const mots = motsRecherche(recherche);
  const trouve = (a) => correspondRecherche(mots, a.client.nom, a.titre, a.contactNom, a.contactCourriel);
  // Une recherche passe par tous les abonnements
  const montres = mots.length ? abonnements.filter(trouve) : vue === "ACTIF" ? actifs : vue === "AUTRES" ? autres : [];
  const liste = !mots.length && vue === "FAIRE";
  const objet = (c) => c && (c.genre === "facture" ? factures : abonnements).find((x) => x.id === c.id);
  const premier = liste ? aFaire.find((x) => x.genre !== "lien") : montres[0] && { genre: "abonnement", id: montres[0].id };
  const courant = objet(choix) ? choix : premier, affiche = objet(courant);
  const encaisse = encaisseParMois(paiements, aujourdhui), dus = aFaire.filter((x) => x.type === "FACTURER");

  const debutListe = () => requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function changerVue(v, defiler = false) {
    setVue(v);
    setRecherche("");
    setChoix(null);
    setOuvert(false);
    if (defiler) debutListe();
  }
  function ouvrir(genre, id) {
    setMessage(null);
    setChoix({ genre, id });
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true });
  }
  async function agir(action, suite) {
    setOccupe(true);
    setMessage(null);
    try {
      const d = await action();
      setMessage(d.avertissement ? { texte: d.avertissement, alerte: true } : { texte: suite(d) });
      setOuvert(false);
      router.refresh();
    } catch (e) {
      setMessage({ texte: e.message, alerte: true });
    } finally {
      setOccupe(false);
    }
  }
  const facturerTout = () => agir(() => envoyer("/api/abonnements/facturer"), (d) => `${pluriel(d.nombre, "facture")} ${d.nombre > 1 ? "émises" : "émise"}.`);
  const facturer = (a) => agir(() => envoyer(`/api/abonnements/${a.id}/facturer`, "POST", {}), (d) => `Facture ${d.numero} émise pour ${a.client.nom}.`);
  const envoyerFacture = (f, rappel) => agir(() => envoyer(`/api/abonnements/factures/${f.id}/envoyer`, "POST", { rappel }), (d) => `${rappel ? "Rappel envoyé" : `Facture ${f.numero} envoyée`} à ${d.a}.`);

  const clic = (action) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); action(); };
  const papiers = [...factures].sort((a, b) => joursRetard(b, aujourdhui) - joursRetard(a, aujourdhui)).slice(0, 3).map((f) => {
    const retard = joursRetard(f, aujourdhui);
    return {
      id: f.id, href: `/abonnements/factures/${f.id}`, entete: "Facture", numero: f.numero, nom: f.client.nom, montant: argent(soldeFacture(f)), detail: f.abonnement?.titre || "Ponctuelle",
      tampon: retard > 0 ? `En retard · ${retard} j` : null, couleur: "#c02f2f", note: retard > 0 ? null : `Échéance le ${courte(f.dateEcheance)}`,
      texte: `Facture ${f.numero}, ${f.client.nom}, ${argent(soldeFacture(f))} à recevoir`, onClick: clic(() => ouvrir("facture", f.id)),
    };
  });
  const ecran = <><span>Encaissé</span><b>{argent(encaisse.at(-1).total).replace(/,\d\d/, "")}</b><span>en {MOIS.format(new Date(`${aujourdhui}T12:00:00Z`))}</span></>;
  const parClient = [...actifs].sort((a, b) => revenuMensuel(b) - revenuMensuel(a)).slice(0, 7).map((a) => ({ cle: a.id, total: revenuMensuel(a), couleur: C.VIOLET, titre: `${a.client.nom} : ${rond(revenuMensuel(a))} par mois` }));
  const menu = [
    ["clients", "utilisateurs", "Clients"], parc && ["parc", "globe", "Parc"], ["factures", "document", "Factures"], ["documents", "livre", "Documents"], ["depenses", "etiquette", "Dépenses"],
    ["rentabilite", "tendance", "Rentabilité"], ["comptabilite", "balance", "Comptabilité"], ["reglages", "reglages", "Réglages"],
  ].filter(Boolean);
  const nbVues = { FAIRE: aFaire.length, ACTIF: actifs.length, AUTRES: autres.length };
  const choisi = (genre, id) => (affiche && courant.genre === genre && courant.id === id) || undefined;

  return (
    <>
      <div className="conteneur-page-large abo-tete" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="factures" titre="Abonnements" phrase={phraseAbo({ actifs, liste: aFaire, factures, aujourdhui })} papiers={papiers} ecrans={{ ecran }}>
          <div className="rangee">
            {dus.length > 0 && <button type="button" className="bouton-bandeau" disabled={occupe} onClick={facturerTout}><Icone nom="document" taille={17} />{occupe ? "Un instant…" : `Facturer ${dus.length > 1 ? `les ${dus.length} périodes` : "la période"}`}</button>}
            <Link className={`bouton-bandeau${dus.length ? " second" : ""}`} href="/abonnements/nouveau"><Icone nom="plus" taille={17} /><span>{dus.length ? "Abonnement" : "Nouvel abonnement"}</span></Link>
            {!dus.length && <Link className="bouton-bandeau second" href="/abonnements/factures/nouvelle"><Icone nom="plus" taille={16} /><span>Facture</span></Link>}
          </div>
        </BandeauPhoto>
      </div>
      <div className="conteneur-page-large abo" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div className="factures-cartes"><div className="grille">
          <CarteBarres icone="echange" teinte={C.VIOLET} titre="Revenu par mois" valeur={argent(chiffres.revenuMensuel)} note={`${pluriel(chiffres.actifs, "abonnement")}${taxes ? ", avant taxes" : ""}`} onClick={() => changerVue("ACTIF", true)} barres={parClient} />
          <CarteBarres icone="document" teinte={C.BLEU} titre="À recevoir" valeur={argent(chiffres.aRecevoir)} note={chiffres.nbOuvertes ? pluriel(chiffres.nbOuvertes, "facture") : "rien"} href="/abonnements/factures" barres={agesAbo(factures, aujourdhui)} />
          <CarteBarres icone="horloge" teinte={chiffres.nbEnRetard ? C.ROUGE : C.GRIS} titre="En retard" valeur={argent(chiffres.enRetard)} note={chiffres.nbEnRetard ? pluriel(chiffres.nbEnRetard, "facture") : "aucune"} href="/abonnements/factures?vue=retard" barres={factures.filter((f) => etatFacture(f, aujourdhui) === "EN_RETARD").slice(0, 7).map((f) => ({ cle: f.id, total: soldeFacture(f), couleur: C.ROUGE, titre: `${f.client.nom} : ${argent(soldeFacture(f))}` }))} />
          <CarteBarres icone="crochet" teinte={C.VERT} titre="Encaissé ce mois-ci" valeur={argent(encaisse.at(-1).total)} note={`facturé : ${argent(chiffres.factureMois)}`} href="/abonnements/factures" barres={encaisse} />
        </div></div>
        <nav className="gestion" aria-label="Abonnements">
          {menu.map(([page, icone, nom]) => <Link key={page} href={`/abonnements/${page}`}><Icone nom={icone} taille={16} />{nom}</Link>)}
        </nav>
        {message && !(ouvert && message.alerte) && <p className={`rap-message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}
        {interac?.donnees?.attente?.length > 0 && <DeclarationsInterac donnees={interac.donnees} actif={interac.actif} lienReglages="/abonnements/reglages#interac" />}

        <div ref={grille} className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label={mots.length ? "Résultats" : VUES_ABO[vue]}>
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {Object.entries(VUES_ABO).filter(([v]) => v !== "AUTRES" || autres.length).map(([v, nom]) => <button key={v} type="button" aria-pressed={!mots.length && vue === v} onClick={() => changerVue(v)}>{v === "AUTRES" ? "Arrêtés" : nom}<span>{nbVues[v]}</span></button>)}
              </div>
              <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setChoix(null); }} placeholder="Client ou forfait…" label="Chercher un abonnement" />
            </div>
            {liste && aFaire.map((x) => {
              const dedans = <><span className="im" style={{ "--c": x.couleur }}><Icone nom={x.icone} taille={20} /></span><span className="quoi"><b>{x.titre}</b><small>{x.detail}</small></span><span className="prix">{x.montant ? <b>{argent(x.montant)}</b> : <Icone nom="chevron" taille={18} />}</span></>;
              return x.genre === "lien" ? <Link key={x.cle} className="abo-rang" href={x.href}>{dedans}</Link>
                : <button key={x.cle} type="button" className="abo-rang" aria-current={choisi(x.genre, x.id)} onClick={() => ouvrir(x.genre, x.id)}>{dedans}</button>;
            })}
            {!liste && montres.map((a) => {
              const e = etatEntente(a), arrete = a.statut !== "ACTIF";
              return (
                <button key={a.id} type="button" className="abo-rang" aria-current={choisi("abonnement", a.id)} onClick={() => ouvrir("abonnement", a.id)}>
                  <Avatar nom={a.client.nom} taille={40} />
                  <span className="quoi"><b>{a.client.nom}</b><small>{a.titre}</small></span>
                  <span className="etat"><em style={{ "--c": arrete ? C.GRIS : e.couleur }}>{arrete ? (a.statut === "SUSPENDU" ? "Suspendu" : "Terminé") : e.texte}</em><small>{arrete ? "" : `prochaine facture le ${courte(a.prochaineFacturation)}`}</small></span>
                  <span className="prix"><b>{argent(montantPeriode(a.lignes))}</b><small>par {trouver(FREQUENCES, a.frequence)?.court}</small></span>
                </button>
              );
            })}
            {(liste ? !aFaire.length : !montres.length) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={mots.length ? "loupe" : "crochet"} taille={26} couleur="var(--success)" /></span>
                <p>{mots.length ? `Rien ne correspond à « ${recherche.trim()} ».` : liste ? "Rien à faire : tout est facturé, envoyé et signé." : "Aucun abonnement ici."}</p>
              </div>
            )}
            <p className="note">{[auto.factureAuto ? "Les factures s'émettent toutes seules" : "Les factures s'émettent à la main", auto.factureAuto && auto.envoiAuto && "partent par courriel", auto.rappelRetard && `un rappel suit ${auto.joursRappel} jours après l'échéance`].filter(Boolean).join(", ")}. <Link href="/abonnements/reglages#automatisations">Régler</Link>{dernierAuto && <><br />Dernière vérification le {new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(dernierAuto.le))} : {dernierAuto.lignes.join(", ")}</>}</p>
          </section>
          {affiche && (courant.genre === "facture"
            ? <ApercuFactureAbo key={affiche.id} f={affiche} {...{ ouvert, occupe, message, aujourdhui, courriel }} onEnvoyer={(rappel) => envoyerFacture(affiche, rappel)} onFermer={fermer} />
            : <ApercuAbonnement key={affiche.id} a={affiche} {...{ ouvert, occupe, message, aujourdhui, auto }} onFacturer={() => facturer(affiche)} onFermer={fermer} />)}
        </div>
      </div>
    </>
  );
}
