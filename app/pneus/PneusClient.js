"use client";

// Entreposage de pneus : le bandeau et les jeux les plus pressants, les chiffres
// du haut, puis le plan de l'entrepôt ou une liste, et le jeu choisi à côté
// (ApercuJeu.js). La couleur d'un jeu dit ce qu'il y a à faire
// (lib/pneusVisuel.js) ; les données viennent de lib/tableauPneus.js.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motsRecherche, correspondRecherche } from "@/lib/recherche";
import { ETATS_JEU, JANTES, SAISONS, entreLe, evaluerJeu, estOublie, occupationPlan, progressionSaison, saisonAVenir } from "@/lib/pneusCalculs";
import { etatPneus, jeuScanne, jeuxPressants, moisEntrepose, phrasePneus, piedEtiquette, resteARappeler, texteVehicule } from "@/lib/pneusVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import BandeauPhoto from "../components/BandeauPhoto";
import { ChampRecherche } from "../components/BarreListe";
import CarteBarres from "../components/CarteBarres";
import ScannerCodeBarres from "../components/ScannerCodeBarres";
import { Icone } from "../components/StyleSection";
import ApercuJeu from "./ApercuJeu";
import EtiquettesPneus from "./EtiquettesPneus";
import ListePneus from "./ListePneus";
import PlanPneus from "./PlanPneus";
import RappelsPneus from "./RappelsPneus";
import ReglagesPneus from "./ReglagesPneus";

const BLEU = "#3b74c9", AMBRE = "#d08a12", ROUGE = "#c23a32", VIOLET = "#7c5cc4";
const COULEURS_SAISON = { HIVER: BLEU, ETE: AMBRE, QUATRE_SAISONS: "#2f9e57" };
const TRANCHE = 40;
const MAX_ETIQUETTES = 60; // app/api/pneus/etiquettes
const VIDES = {
  LISTE: "Aucun jeu à l'entrepôt pour l'instant. Inscris le premier, ou fais un changement de saison sur un bon.",
  RAPPELS: "Personne à rappeler pour la saison qui vient.", REMPLACER: "Aucun jeu à remplacer.", OUBLIES: "Aucun jeu oublié.", POSES: "Aucun jeu suivi sur un véhicule.", REMIS: "Aucun jeu remis à son client.",
};

const pluriel = (n, un, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const parPlace = (a, b) => String(a.emplacement || "").localeCompare(String(b.emplacement || ""), "fr-CA", { numeric: true });
const parClient = (a, b) => a.client.nom.localeCompare(b.client.nom, "fr-CA");

// jeux : chargerPneus ; apercuInitial : apercuDuJeu du jeu montré d'abord ;
// demande : c'est celui de l'adresse (?voir=) ; acces : ce que la personne peut
// ouvrir, { calendrier, operations, regler } ; heure : celle du serveur
export default function PneusClient({ jeux, reglages: reglagesInitiaux, apercuInitial, demande, acces, nomEntreprise, courrielPret, aujourdhui, heure }) {
  const router = useRouter();
  const [reglages, setReglages] = useState(reglagesInitiaux);
  const [vue, setVue] = useState(reglagesInitiaux.plan.rangees.length ? "PLAN" : "LISTE");
  const [recherche, setRecherche] = useState("");
  const [saison, setSaison] = useState("");
  const [nombre, setNombre] = useState(TRANCHE);
  const [choix, setChoix] = useState(apercuInitial?.id || null);
  const [ouvert, setOuvert] = useState(demande);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState(null); // { id, texte, alerte }
  const [coches, setCoches] = useState(null); // jeux à étiqueter
  const [scanner, setScanner] = useState(false);
  const grille = useRef(null);
  const { plan, seuils } = reglages;
  const maintenant = useMemo(() => new Date(heure), [heure]);
  const aVenir = useMemo(() => saisonAVenir(maintenant), [maintenant]);
  const etatDe = (j) => etatPneus(j, { aVenir, seuils, maintenant });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const etats = useMemo(() => new Map(jeux.map((j) => [j.id, etatDe(j)])), [jeux, seuils, aVenir, maintenant]);

  const entrepot = jeux.filter((j) => j.statut === "ENTREPOSE").sort(parPlace);
  const deLaSaison = entrepot.filter((j) => j.saison === aVenir.saison);
  const aRappeler = deLaSaison.filter((j) => resteARappeler(j, aVenir));
  const aRemplacer = jeux.filter((j) => etats.get(j.id).code === "REMPLACER");
  const oublies = entrepot.filter((j) => estOublie(j, maintenant));
  const poses = jeux.filter((j) => j.statut === "POSE"), remis = jeux.filter((j) => j.statut === "REMIS");
  const occupation = occupationPlan(plan, entrepot);
  const aPlan = plan.rangees.length > 0;

  const listes = {
    LISTE: entrepot,
    RAPPELS: [...aRappeler].sort(parClient).concat(deLaSaison.filter((j) => !resteARappeler(j, aVenir)).sort(parClient)),
    REMPLACER: [...aRemplacer].sort((a, b) => (etats.get(a.id).usureMin ?? 99) - (etats.get(b.id).usureMin ?? 99) || parClient(a, b)),
    OUBLIES: [...oublies].sort((a, b) => new Date(entreLe(a) || a.creeLe) - new Date(entreLe(b) || b.creeLe)),
    POSES: [...poses].sort(parClient), REMIS: [...remis].sort(parClient),
  };
  const mots = motsRecherche(recherche);
  const trouve = (j) => correspondRecherche(mots, j.numero, j.client.nom, j.client.telephone, j.emplacement, j.dimension, j.marque, j.modele, j.vehicule && libelleVehicule(j.vehicule), j.vehicule?.plaque);
  const deVue = listes[vue] || [];
  const saisons = Object.keys(SAISONS).map((s) => [s, deVue.filter((j) => j.saison === s).length]).filter(([, n]) => n);
  const saisonVue = saisons.length > 1 && saisons.some(([s]) => s === saison) ? saison : "";
  const trouves = deVue.filter((j) => (!saisonVue || j.saison === saisonVue) && trouve(j));
  const affiche = jeux.find((j) => j.id === choix) || jeux.find((j) => j.id === apercuInitial?.id) || entrepot[0] || null;

  // Au plan, la recherche amène au premier jeu trouvé
  const surPlan = vue === "PLAN" && aPlan;
  function voir(v, defiler = false) {
    setVue(v);
    setNombre(TRANCHE);
    setSaison("");
    if (v !== "LISTE") setCoches(null);
    if (defiler) requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function ouvrir(j) {
    setChoix(j.id);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`jeu-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  function change(nouveau) {
    setMessage(nouveau && { id: affiche.id, ...nouveau });
    setVersion((v) => v + 1);
    router.refresh();
  }
  const cocher = (j) => setCoches((s) => { const copie = new Set(s); if (!copie.delete(j.id)) copie.add(j.id); return copie; });
  function etiqueter() {
    voir("LISTE", true);
    setCoches(coches ? null : new Set());
  }
  function scanDetecte(texte) {
    const jeu = jeuScanne(texte, jeux);
    if (!jeu) return "Cette étiquette n'est pas celle d'un jeu de pneus d'ici."; // la caméra reste ouverte
    setScanner(false);
    ouvrir(jeu);
  }
  // ?voir=<id> est retiré de l'adresse une fois le jeu ouvert
  useEffect(() => { if (demande) router.replace("/pneus", { scroll: false }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const papiers = jeuxPressants(jeux, etats).map((j) => {
    const e = etats.get(j.id), pied = [j.numero, piedEtiquette(j, e, maintenant)];
    return {
      id: j.id, href: `/pneus?voir=${j.id}`, genre: `casier jeu ${e.code.toLowerCase()}${(j.emplacement || "").length > 6 ? " long" : ""}`, entete: e.court || e.nom, nom: j.emplacement || "—", detail: j.client.nom, note: texteVehicule(j.vehicule).replace(/^\d{4} /, ""), pied,
      texte: `${e.nom} : ${j.client.nom}, place ${j.emplacement || "—"}, ${pied.join(", ")}`,
      onClick: (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); ouvrir(j); },
    };
  });

  const raisons = [["Usés", (e) => e.raisons.some((r) => r.startsWith("Usure"))], ["Trop vieux", (e) => e.raisons.some((r) => r.startsWith("Pneus de"))], ["Abîmés", (e) => e.raisons.some((r) => !/^(Usure|Pneus de)/.test(r))]];
  const joints = deLaSaison.length - aRappeler.length;
  const VUES = [["PLAN", "grille", "Plan"], ["LISTE", "liste", "Liste", entrepot.length], ["RAPPELS", "telephone", "Rappels", aRappeler.length], ["REMPLACER", "alerte", "À remplacer", aRemplacer.length]];
  const outil = (v, icone, nom) => <button type="button" aria-pressed={vue === v} onClick={() => voir(vue === v ? (aPlan ? "PLAN" : "LISTE") : v, vue !== v)}><Icone nom={icone} taille={16} />{nom}</button>;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="pneus" titre="Entreposage de pneus" phrase={phrasePneus({ aVenir, aujourdhui, rappeler: aRappeler.length, remplacer: aRemplacer.length, entreposes: entrepot.length })} papiers={papiers}>
          <div className="rangee">
            <Link href="/pneus/nouveau" className="bouton-bandeau"><Icone nom="plus" taille={17} />Nouveau jeu</Link>
            <button type="button" className="bouton-bandeau second" onClick={() => setScanner(true)} title="Scanne l'étiquette collée sur un pneu"><Icone nom="camera" taille={16} />Scanner</button>
          </div>
        </BandeauPhoto>
      </div>
      {scanner && <ScannerCodeBarres titre="Scanner un jeu de pneus" consigne="Le code QR de l'étiquette, ou le numéro du jeu (PN-027)." onDetecte={scanDetecte} onFermer={() => setScanner(false)} />}
      <div className="conteneur-page-large pn" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div className="factures-cartes"><div className="grille">
          <CarteBarres icone="pneu" teinte={BLEU} titre="À l'entrepôt" valeur={pluriel(entrepot.length, "jeu", "jeux")} note={aPlan ? `${pluriel(occupation.libres, "place libre", "places libres")} sur ${occupation.total}` : "plan de l'entrepôt à définir"} actif={vue === "PLAN"} onClick={() => voir("PLAN")}
            barres={aPlan ? occupation.rangees.slice(0, 8).map((r) => { const n = r.cases.filter((c) => c.jeux.length).length; return { cle: r.code, total: n, couleur: BLEU, titre: `Rangée ${r.code} : ${n} sur ${r.cases.length}` }; }) : Object.keys(SAISONS).map((s) => ({ cle: s, total: entrepot.filter((j) => j.saison === s).length, couleur: BLEU, titre: SAISONS[s].libelle }))} />
          <CarteBarres icone="telephone" teinte={AMBRE} titre="À rappeler" valeur={aRappeler.length} note={deLaSaison.length ? `${joints} sur ${deLaSaison.length} déjà ${joints > 1 ? "joints" : "joint"}` : `aucun jeu ${SAISONS[aVenir.saison].deSaison}`} actif={vue === "RAPPELS"} onClick={() => voir("RAPPELS")}
            barres={[{ cle: "reste", total: aRappeler.length, couleur: AMBRE, titre: "À rappeler" }, { cle: "joints", total: joints, couleur: `color-mix(in srgb, ${AMBRE} 38%, var(--surface))`, titre: "Rappelés, ou rendez-vous pris" }]} />
          <CarteBarres icone="alerte" teinte={ROUGE} titre="À remplacer" valeur={aRemplacer.length} note={aRemplacer.length ? <b style={{ color: "var(--danger)" }}>pneus neufs à proposer</b> : "aucun jeu usé ou trop vieux"} actif={vue === "REMPLACER"} onClick={() => voir("REMPLACER")}
            barres={raisons.map(([titre, est]) => ({ cle: titre, total: aRemplacer.filter((j) => est(etats.get(j.id))).length, couleur: ROUGE, titre }))} />
          <CarteBarres icone="horloge" teinte={VIOLET} titre="Oubliés" valeur={oublies.length} note={oublies.length ? "ici depuis plus d'un an" : "personne n'a sauté de saison"} actif={vue === "OUBLIES"} onClick={() => voir("OUBLIES")}
            barres={[["Un an", 12, 18], ["18 mois", 18, 24], ["Deux ans et plus", 24, 999]].map(([titre, de, a]) => ({ cle: titre, total: oublies.filter((j) => { const m = Math.max(12, moisEntrepose(j, maintenant)); return m >= de && m < a; }).length, couleur: VIOLET, titre }))} />
        </div></div>
        <nav className="gestion" aria-label="Autres jeux, étiquettes et réglages">
          {outil("POSES", "vehicule", `Sur les véhicules (${poses.length})`)}
          {outil("REMIS", "crochet", `Remis (${remis.length})`)}
          <button type="button" aria-pressed={!!coches} onClick={etiqueter}><Icone nom="etiquette" taille={16} />Imprimer des étiquettes</button>
          <button type="button" onClick={() => exporterCsv(vue === "PLAN" || vue === "REGLAGES" ? entrepot : trouves, seuils)}><Icone nom="document" taille={16} />Liste pour Excel</button>
          {acces.regler && outil("REGLAGES", "reglages", "Réglages")}
        </nav>
        {vue === "REGLAGES" ? (
          <div ref={grille} className="pn-reglages"><ReglagesPneus reglages={reglages} onEnregistre={(r) => { setReglages(r); router.refresh(); }} /></div>
        ) : (
          <div ref={grille} className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
            <section className="factures-liste bons-liste" aria-label="Jeux de pneus">
              <div className="barre-liste">
                <div className="vues-bons" role="group" aria-label="Affichage">
                  {VUES.map(([cle, icone, nom, n]) => <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{n !== undefined && <span>{n}</span>}</button>)}
                </div>
                <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setNombre(TRANCHE); }} placeholder="Client, plaque, place, dimension…" label="Chercher un jeu de pneus" />
              </div>
              {vue === "PLAN" ? (
                <>
                  {surPlan && mots.length > 0 && <p className="pn-trouves" role="status">{entrepot.some(trouve) ? <>{pluriel(entrepot.filter(trouve).length, "jeu trouvé", "jeux trouvés")} : {entrepot.filter(trouve).slice(0, 6).map((j) => <button key={j.id} type="button" onClick={() => ouvrir(j)}>{j.emplacement}, {j.client.nom}</button>)}</> : "Aucun jeu de l'entrepôt ne correspond."}</p>}
                  <PlanPneus occupation={occupation} etats={etats} choisi={affiche?.id} trouve={mots.length ? trouve : null} peutRegler={acces.regler} onRegler={() => voir("REGLAGES")} onOuvrir={ouvrir} />
                </>
              ) : (
                <>
                  {vue === "RAPPELS" && <RappelsPneus aVenir={aVenir} progression={progressionSaison(jeux, aVenir)} restants={aRappeler} courrielPret={courrielPret} onRappeles={() => change(null)} />}
                  {["OUBLIES", "POSES", "REMIS"].includes(vue) && <p className="pn-mot"><b>{{ OUBLIES: "Oubliés à l'entrepôt", POSES: "Sur les véhicules", REMIS: "Remis à leur client" }[vue]}</b>{{ OUBLIES: "Le client a sauté une saison : joins-le, ou remets-lui son jeu.", POSES: "Le jeu de l'autre saison, suivi jusqu'à son retour ici.", REMIS: "Repris par le client, ou jetés : gardés ici pour leur historique." }[vue]}</p>}
                  {saisons.length > 1 && (
                    <div className="puces dus categories" role="group" aria-label="Saison">
                      {saisons.map(([s, n]) => <button key={s} type="button" aria-pressed={saisonVue === s} onClick={() => { setSaison(saisonVue === s ? "" : s); setNombre(TRANCHE); }}><i style={{ background: COULEURS_SAISON[s] }} /><span>{SAISONS[s].libelle}</span><b>{n}</b>{saisonVue === s && <em aria-hidden="true">✕</em>}</button>)}
                    </div>
                  )}
                  {coches && (
                    <div className="pn-impression">
                      <p><span><b>{coches.size ? `${pluriel(coches.size, "jeu choisi", "jeux choisis")}` : "Touche les jeux à étiqueter"}</b></span>
                        <button type="button" onClick={() => setCoches(new Set(trouves.slice(0, MAX_ETIQUETTES).map((j) => j.id)))}>Tout cocher</button><button type="button" onClick={() => setCoches(null)}>Terminer</button></p>
                      {coches.size > MAX_ETIQUETTES ? <p className="refus">{MAX_ETIQUETTES} jeux au plus à la fois.</p> : coches.size > 0 && <EtiquettesPneus key={coches.size === 1 ? [...coches][0] : "plusieurs"} jeux={jeux.filter((j) => coches.has(j.id))} />}
                    </div>
                  )}
                  {trouves.length > 0 && <ListePneus jeux={trouves.slice(0, nombre)} etats={etats} etatDe={vue === "RAPPELS" ? (j) => (j.rdv ? "RDV" : resteARappeler(j, aVenir) ? "RAPPELER" : "RAPPELE") : vue === "OUBLIES" ? () => "OUBLIE" : null} seuils={seuils} vue={vue} choisi={affiche?.id} coches={coches} maintenant={maintenant} onOuvrir={coches ? cocher : ouvrir} />}
                  {trouves.length > nombre && <button type="button" className="inv-plus" onClick={() => setNombre((n) => n + TRANCHE)}>Afficher plus ({pluriel(trouves.length - nombre, "jeu", "jeux")})</button>}
                  {!trouves.length && (
                    <div className="vide">
                      <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={mots.length ? "loupe" : vue === "LISTE" ? "pneu" : "crochet"} taille={26} couleur="var(--success)" /></span>
                      <p>{mots.length ? `Aucun jeu ne correspond à « ${recherche.trim()} ».` : VIDES[vue]}</p>
                      {!mots.length && vue === "LISTE" && <Link href="/pneus/nouveau" className="pn-bouton" style={{ marginTop: 14 }}><Icone nom="plus" taille={16} />Nouveau jeu</Link>}
                    </div>
                  )}
                </>
              )}
            </section>
            {affiche && (
              <ApercuJeu
                jeu={affiche} initial={apercuInitial} ouvert={ouvert} version={version} etatDe={etatDe} aVenir={aVenir} plan={plan} seuils={seuils} occupes={entrepot.map((j) => j.emplacement).filter(Boolean)}
                maintenant={maintenant} acces={acces} courrielPret={courrielPret} nomEntreprise={nomEntreprise} message={message?.id === affiche.id ? message : null} onChange={change} onFermer={fermer}
              />
            )}
          </div>
        )}
      </div>
    </>
  );
}

// Liste de l'entrepôt en CSV (Excel), pour un inventaire sur papier ou
// l'assureur
function exporterCsv(jeux, seuils) {
  const cellule = (v) => {
    const t = String(v ?? "");
    return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const lignes = [
    ["Emplacement", "Numéro", "Client", "Téléphone", "Véhicule", "Plaque", "Saison", "Dimension", "Marque", "Modèle", "Quantité", "Jantes", "Usure (/32 po)", "Fabrication", "État", "Entré le"],
    ...jeux.map((j) => [
      j.emplacement, j.numero, j.client.nom, j.client.telephone, j.vehicule ? libelleVehicule(j.vehicule) : "", j.vehicule?.plaque, SAISONS[j.saison]?.libelle,
      j.dimension, j.marque, j.modele, j.quantite, JANTES[j.jantes], j.usure, j.anneeFabrication, ETATS_JEU[evaluerJeu(j, seuils).code]?.libelle,
      entreLe(j) ? new Date(entreLe(j)).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" }) : "",
    ]),
  ];
  const csv = lignes.map((l) => l.map(cellule).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `entrepot-pneus-${new Date().toLocaleDateString("fr-CA", { timeZone: "America/Toronto" })}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

