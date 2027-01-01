"use client";

// Jobs en déplacement : les panneaux de route du bandeau, les chiffres, les
// envois en cours, la carte et les fermés ; à côté, l'envoi choisi ou le bon à
// envoyer (ApercuEnvoi.js). Calculs et textes : lib/deplacementsVisuel.js.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { COULEURS_ENVOI as C, adresseClient, chiffresDeplacements, enDeplacement, estActif, nomEtape, nomVehicule, ordonnerEnvois, panneauxDeRoute, phraseDeplacements } from "@/lib/deplacementsVisuel";
import { quandCourt } from "@/lib/notificationsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { STATUTS_ENVOI, resumeAvis } from "@/lib/statutsEnvoi";
import BandeauPhoto from "../../components/BandeauPhoto";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import { envoyer } from "../../components/PanneauApercu";
import { Avatar, Icone } from "../../components/StyleSection";
import { ApercuEnvoi, EnvoyerBon } from "./ApercuEnvoi";
import CarteSuivi from "./CarteSuivi";

const VUES = { ACTIFS: "En cours", CARTE: "Carte", FERMES: "Fermés" };

// bons : ceux pas facturés ; employes : { id, nom, telephone, assignation,
// joignable } ; envois : en cours, et fermés depuis 7 jours ; heure : du serveur
export default function DeplacementsClient({ bons, employes, envois, bonInitial, ouvreBons, heure }) {
  const router = useRouter();
  const maintenant = new Date(heure);
  const actifs = ordonnerEnvois(envois.filter(estActif)), fermes = ordonnerEnvois(envois.filter((e) => !estActif(e)));
  const initial = bons.some((b) => b.id === bonInitial) ? bonInitial : "";
  const [vue, setVue] = useState("ACTIFS");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [trajet, setTrajet] = useState("");
  const [nouveau, setNouveau] = useState(!!initial);
  const [ouvert, setOuvert] = useState(!!initial);
  const [message, setMessage] = useState(null); // { texte, alerte }
  const [occupe, setOccupe] = useState(false);
  const grille = useRef(null);

  // Où chacun est rendu : relu toutes les 30 secondes, à l'écran seulement
  useEffect(() => {
    const minuterie = setInterval(() => document.visibilityState === "visible" && router.refresh(), 30000);
    return () => clearInterval(minuterie);
  }, [router]);

  const mots = motsRecherche(recherche);
  const montres = (vue === "FERMES" ? fermes : actifs).filter((e) => correspondRecherche(mots, e.employe.nom, e.bon.numero, e.bon.client.nom, e.bon.client.ville));
  const affiche = vue === "CARTE" ? null : montres.find((e) => e.id === choix) || montres[0] || null;
  const aCote = nouveau || !!affiche;
  const n = chiffresDeplacements(envois, maintenant), joignables = employes.filter((e) => e.joignable).length;

  const debutListe = () => requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function changerVue(v, defiler = false) {
    setVue(v);
    setNouveau(false);
    setOuvert(false);
    if (v !== "CARTE") setTrajet("");
    if (defiler) debutListe();
  }
  function ouvrir(e) {
    setVue(estActif(e) ? "ACTIFS" : "FERMES");
    setRecherche("");
    setNouveau(false);
    setMessage(null);
    setChoix(e.id);
    setOuvert(true);
  }
  function envoyerUnBon() {
    setNouveau(true);
    setMessage(null);
    setOuvert(true);
    if (getComputedStyle(grille.current).gridTemplateColumns.includes(" ")) debutListe();
  }
  function fermer() {
    setOuvert(false);
    setNouveau(false);
    document.getElementById(`envoi-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  async function agir(action, suite) {
    setOccupe(true);
    setMessage(null);
    try {
      setMessage(suite(await action()));
      router.refresh();
    } catch (e) {
      setMessage({ texte: e.message, alerte: true });
    } finally {
      setOccupe(false);
    }
  }
  const aviser = (e) => agir(() => envoyer(`/api/envois/${e.id}/avis`), (r) => { const a = resumeAvis(r); return { texte: a.ok ? `${e.employe.nom} est avisé de nouveau.` : `${e.employe.nom} n'a pas pu être avisé : ni notification, ni courriel.`, alerte: !a.ok }; });
  const annuler = (e) => agir(() => envoyer(`/api/envois/${e.id}`, "PATCH", { statut: "ANNULE" }), () => ({ texte: `L'envoi du bon ${e.bon.numero} à ${e.employe.nom} est annulé.` }));

  const clic = (action) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); action(); };
  const papiers = panneauxDeRoute(envois).slice(0, 3).map((e) => ({
    id: e.bon.id, href: `/bons/${e.bon.id}`, genre: "route", entete: nomEtape(e), numero: `Bon ${e.bon.numero}`, nom: e.bon.client.nom, detail: e.bon.client.ville || nomVehicule(e.bon.vehicule), pied: [e.equipe.join(", "), ""],
    texte: `${e.equipe.join(", ")}, ${nomEtape(e).toLowerCase()}, bon ${e.bon.numero}, ${e.bon.client.nom}`, onClick: clic(() => ouvrir(e)),
  }));
  const carte = (statut, total) => ({ cle: statut, total, couleur: C[statut], titre: `${STATUTS_ENVOI[statut].label} : ${total}` });

  return (
    <>
      <div className="conteneur-page-large dep-tete" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="deplacements" titre="Jobs en déplacement" phrase={phraseDeplacements(envois, maintenant)} papiers={papiers}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={envoyerUnBon}><Icone nom="plus" taille={17} />Envoyer un bon</button>
            <button type="button" className="bouton-bandeau second" onClick={() => changerVue("CARTE", true)}><Icone nom="epingle" taille={16} />Voir la carte</button>
          </div>
        </BandeauPhoto>
      </div>
      <div className="conteneur-page-large dep" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div className="factures-cartes"><div className="grille">
          <CarteBarres icone="horloge" teinte={C.ENVOYE} titre="Pas encore partis" valeur={n.pasVus + n.vus} note={n.pasVus ? `dont ${n.pasVus} pas encore ${n.pasVus > 1 ? "vus" : "vu"}` : n.vus ? "tous vus" : "aucun"} onClick={() => changerVue("ACTIFS", true)} barres={[carte("ENVOYE", n.pasVus), carte("VU", n.vus)]} />
          <CarteBarres icone="camion" teinte={C.EN_ROUTE} titre="En déplacement" valeur={n.enRoute + n.surPlace} note={n.enRoute + n.surPlace ? `${n.enRoute} en route, ${n.surPlace} sur place` : "personne"} onClick={() => changerVue("CARTE", true)} barres={[carte("EN_ROUTE", n.enRoute), carte("SUR_PLACE", n.surPlace)]} />
          <CarteBarres icone="crochet" teinte={C.TERMINE} titre="Terminés en 7 jours" valeur={n.termines} note={n.annules ? pluriel(n.annules, "annulé") : n.parJour.at(-1).total ? `${n.parJour.at(-1).total} aujourd'hui` : "aucun aujourd'hui"} actif={vue === "FERMES"} onClick={() => changerVue(vue === "FERMES" ? "ACTIFS" : "FERMES", true)} barres={n.parJour.map((j) => ({ ...j, couleur: C.TERMINE }))} />
          <CarteBarres icone="cloche" teinte={C.VU} titre="Joignables" valeur={`${joignables} sur ${employes.length}`} note="par notification" aide="Les autres reçoivent un courriel. Chacun active ses notifications dans Mes tâches." onClick={envoyerUnBon}
            barres={[{ cle: "oui", total: joignables, couleur: C.TERMINE, titre: "Notifications activées" }, { cle: "non", total: employes.length - joignables, couleur: C.ANNULE, titre: "Par courriel seulement" }]} />
        </div></div>
        {message && !(ouvert && message.alerte) && <p className={`rap-message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}

        <div ref={grille} className={`factures-grille bons-grille${aCote ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label={VUES[vue]}>
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {Object.entries(VUES).map(([v, nom]) => <button key={v} type="button" aria-pressed={vue === v} onClick={() => changerVue(v)}>{nom}{v !== "CARTE" && <span>{v === "ACTIFS" ? actifs.length : fermes.length}</span>}</button>)}
              </div>
              {vue !== "CARTE" && <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Employé, client, bon…" label="Chercher un envoi" />}
            </div>
            {vue === "CARTE" ? <CarteSuivi key={trajet} employes={employes.map(({ id, nom }) => ({ id, nom }))} employe={trajet} /> : montres.map((e) => {
              const choisi = aCote && !nouveau && affiche?.id === e.id;
              return (
                <button key={e.id} type="button" id={`envoi-${e.id}`} className="dep-rang" onClick={() => ouvrir(e)} aria-current={choisi || undefined}>
                  <Avatar nom={e.employe.nom} taille={40} />
                  <span className="quoi"><b>{e.employe.nom}</b><small>Bon {e.bon.numero}, {e.bon.client.nom}</small></span>
                  <span className="ou">{adresseClient(e.bon.client) || "Sans adresse"}<small>{nomVehicule(e.bon.vehicule)}</small></span>
                  <span className="etape"><b style={{ "--c": C[e.statut] }}>{enDeplacement(e) && <i />}{nomEtape(e)}</b><small>{quandCourt(e.termineLe || e.envoyeLe, maintenant)}</small></span>
                </button>
              );
            })}
            {vue !== "CARTE" && !montres.length && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={mots.length ? "loupe" : "camion"} taille={26} couleur="var(--success)" /></span>
                <p>{mots.length ? `Rien ne correspond à « ${recherche.trim()} ».` : vue === "FERMES" ? "Rien de fermé dans les 7 derniers jours." : "Aucun bon envoyé pour l'instant."}</p>
              </div>
            )}
          </section>
          {nouveau ? <EnvoyerBon bons={bons} employes={employes} envois={actifs} initial={initial} ouvert={ouvert} onFermer={fermer} onEnvoye={() => router.refresh()} />
            : affiche && <ApercuEnvoi key={affiche.id} e={affiche} ouvert={ouvert} occupe={occupe} message={message} ouvreBons={ouvreBons} maintenant={maintenant} onAviser={() => aviser(affiche)} onAnnuler={() => annuler(affiche)} onTrajet={() => { changerVue("CARTE"); setTrajet(affiche.employe.id); }} onFermer={fermer} />}
        </div>
      </div>
    </>
  );
}
