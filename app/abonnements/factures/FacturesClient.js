"use client";

// Les factures des abonnements et les factures ponctuelles : les plus pressantes
// dans le bandeau, les chiffres, la liste par vue (gardée dans l'adresse) et, à
// côté, la facture choisie (../ApercuAbo.js). Textes : lib/abonnementsVisuel.js.

import { useRef, useState } from "react";
import { ETATS_FACTURE, argent, etatFacture, jourISO, joursRetard, libellePeriode, soldeFacture, trouver } from "@/lib/abonnementsCalculs";
import { C, VUES_FACTURES, agesAbo, courte, encaisseParMois, facturesDeVue, papierFacture, phraseFactures } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../components/BarreListe";
import CarteBarres from "../../components/CarteBarres";
import { Avatar } from "../../components/StyleSection";
import { ApercuFactureAbo } from "../ApercuAbo";
import { ListeAbo, PageAbo, Rang, RienIci, Suite, clic } from "../PageAbo";
import { Icone, Link, envoyer, useAgir } from "../ui";

const PAR = 60; // lignes montrées d'abord
const somme = (l, de) => l.reduce((s, f) => s + de(f), 0);

export default function FacturesClient({ factures, paiements, aujourdhui, courriel, vue: vueInitiale }) {
  const [vue, setVue] = useState(VUES_FACTURES.some((v) => v.code === vueInitiale) ? vueInitiale : "ouvertes");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [nb, setNb] = useState(PAR);
  const { agir, occupe, message, setMessage } = useAgir();
  const grille = useRef(null);

  const mots = motsRecherche(recherche), def = VUES_FACTURES.find((v) => v.code === vue), mere = def.sous || def.code;
  // Une recherche passe par toutes les factures
  const liste = mots.length ? factures.filter((f) => correspondRecherche(mots, f.numero, f.client.nom, f.abonnement?.titre)) : facturesDeVue(factures, vue, aujourdhui);
  const affiche = liste.find((f) => f.id === choix) || liste[0];
  const de = (code) => facturesDeVue(factures, code, aujourdhui);
  const ouvertes = de("ouvertes"), retards = de("retard"), aEnvoyer = de("pasEnvoyees"), encaisse = encaisseParMois(paiements, aujourdhui);

  function choisir(code, defiler) {
    setVue(code);
    setRecherche("");
    setChoix(null);
    setOuvert(false);
    setNb(PAR);
    window.history.replaceState(null, "", `/abonnements/factures?vue=${code}`);
    if (defiler) requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function ouvrir(id) {
    setMessage(null);
    setChoix(id);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.querySelector(".abo-rang[aria-current]")?.focus({ preventScroll: true });
  }
  const envoyerFacture = async (f, rappel) => { if (await agir("envoi", () => envoyer(`/api/abonnements/factures/${f.id}/envoyer`, "POST", { rappel }), (d) => `${rappel ? "Rappel envoyé" : `Facture ${f.numero} envoyée`} à ${d.a}.`)) setOuvert(false); };

  const montre = (f) => { if (!liste.includes(f)) { setRecherche(""); setVue(f.statut === "IMPAYEE" ? "ouvertes" : "toutes"); } ouvrir(f.id); };
  const papiers = (ouvertes.length ? ouvertes : factures).slice(0, 3).map((f) => ({ ...papierFacture(f, aujourdhui), onClick: clic(() => montre(f)) }));
  const ecran = <><span>À recevoir</span><b>{argent(somme(ouvertes, soldeFacture)).replace(/,\d\d/, "")}</b><span>{pluriel(ouvertes.length, "facture")}</span></>;
  const barres = (l, couleur) => l.slice(0, 7).map((f) => ({ cle: f.id, total: soldeFacture(f), couleur, titre: `${f.client.nom} : ${argent(soldeFacture(f))}` }));

  return (
    <PageAbo actif="factures" message={ouvert && message?.alerte ? null : message}
      bandeau={{ decor: "factures", titre: "Factures", phrase: phraseFactures(factures, aujourdhui), papiers, ecrans: { ecran } }}
      boutons={<Link className="bouton-bandeau" href="/abonnements/factures/nouvelle"><Icone nom="plus" taille={17} /><span>Facture ponctuelle</span></Link>}
      cartes={<>
        <CarteBarres icone="document" teinte={C.BLEU} titre="À recevoir" valeur={argent(somme(ouvertes, soldeFacture))} note={ouvertes.length ? pluriel(ouvertes.length, "facture") : "rien"} actif={vue === "ouvertes"} onClick={() => choisir("ouvertes", true)} barres={agesAbo(ouvertes, aujourdhui)} />
        <CarteBarres icone="horloge" teinte={retards.length ? C.ROUGE : C.GRIS} titre="En retard" valeur={argent(somme(retards, soldeFacture))} note={retards.length ? pluriel(retards.length, "facture") : "aucune"} actif={vue === "retard"} onClick={() => choisir("retard", true)} barres={barres(retards, C.ROUGE)} />
        <CarteBarres icone="courriel" teinte={aEnvoyer.length ? C.AMBRE : C.GRIS} titre="Pas envoyées" valeur={String(aEnvoyer.length)} note={aEnvoyer.length ? argent(somme(aEnvoyer, soldeFacture)) : "tout est parti"} actif={vue === "pasEnvoyees"} onClick={() => choisir("pasEnvoyees", true)} barres={barres(aEnvoyer, C.AMBRE)} />
        <CarteBarres icone="crochet" teinte={C.VERT} titre="Encaissé ce mois-ci" valeur={argent(encaisse.at(-1).total)} note="et les cinq mois d'avant" actif={vue === "payees"} onClick={() => choisir("payees", true)} barres={encaisse} />
      </>}>
      <ListeAbo grille={grille} nom={mots.length ? "Résultats" : def.nom} vue={mots.length ? null : mere} onVue={choisir}
        vues={VUES_FACTURES.filter((v) => !v.sous && (v.code !== "annulees" || de("annulees").length)).map((v) => [v.code, v.nom, de(v.code).length])}
        recherche={<ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setChoix(null); setNb(PAR); }} placeholder="Numéro ou client…" label="Chercher une facture" />}
        puces={!mots.length && mere === "ouvertes" && ouvertes.length > 0 && (
          <div className="puces">{[["ouvertes", "Toutes"], ["retard", "En retard", C.ROUGE], ["pasEnvoyees", "Pas envoyées", C.AMBRE]].map(([code, nom, couleur]) => <button key={code} type="button" aria-pressed={vue === code} onClick={() => choisir(code)}>{couleur && <i style={{ background: couleur }} />}{nom} <b>{de(code).length}</b></button>)}</div>
        )}
        apercu={affiche && <ApercuFactureAbo key={affiche.id} f={affiche} {...{ ouvert, occupe, message, aujourdhui, courriel }} onEnvoyer={(rappel) => envoyerFacture(affiche, rappel)} onFermer={fermer} />}>
        {liste.slice(0, nb).map((f) => {
          const retard = joursRetard(f, aujourdhui), e = trouver(ETATS_FACTURE, etatFacture(f, aujourdhui)), ouverte = f.statut === "IMPAYEE";
          return <Rang key={f.id} choisi={affiche.id === f.id} onClick={() => ouvrir(f.id)} image={<Avatar nom={f.client.nom} taille={40} />} titre={f.client.nom}
            sous={`${f.numero}, ${f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "facture ponctuelle"}`}
            etat={e.label} etatCouleur={e.couleur} etatSous={ouverte ? (retard > 0 ? pluriel(retard, "jour") : f.envoyeeLe ? `échéance le ${courte(f.dateEcheance)}` : "pas envoyée") : `émise le ${courte(f.dateEmission)}`}
            montant={argent(ouverte ? soldeFacture(f) : f.total)} montantSous={ouverte && soldeFacture(f) < f.total - 0.005 ? `sur ${argent(f.total)}` : null} />;
        })}
        {!liste.length && <RienIci icone={mots.length ? "loupe" : "crochet"}>{mots.length ? `Rien ne correspond à « ${recherche.trim()} ».` : { ouvertes: "Tout est payé.", retard: "Aucune facture en retard.", pasEnvoyees: "Toutes les factures sont parties." }[vue] || "Aucune facture ici."}</RienIci>}
        <Suite total={liste.length} montrees={Math.min(nb, liste.length)} onPlus={() => setNb(nb + PAR)} />
        {liste.length > 0 && <p className="note">{pluriel(liste.length, "facture")}, {argent(somme(liste, (f) => (f.statut === "IMPAYEE" ? soldeFacture(f) : f.statut === "ANNULEE" ? 0 : f.total)))}{!mots.length && mere === "ouvertes" ? " à recevoir" : ""}</p>}
      </ListeAbo>
    </PageAbo>
  );
}
