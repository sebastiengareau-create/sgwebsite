"use client";

// Comptes à payer, sur le modèle des Bons de commande : en tête, les
// enveloppes à payer (BandeauPhoto.js), puis les quatre chiffres
// (ChiffresDepenses.js), le tableau par échéance — ou la liste, ou les
// payées —, les plus gros soldes par fournisseur en pastilles et, à côté,
// l'aperçu de la facture choisie (ApercuDepense.js), où elle se paie. Styles :
// .bons-* et .dep-apercu, globals.css ; tranches et textes :
// lib/comptesAPayerVisuel.js.
//
// La page reçoit toutes les factures impayées et celles payées ce mois-ci ;
// les payées des mois passés se chargent à l'ouverture de leur dossier et la
// recherche passe par le serveur (lib/tableauDepenses.js).

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { argent, nombre } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { libelleMois } from "@/lib/regroupementDates";
import { correspondRecherche } from "@/lib/recherche";
import { imageTravail } from "@/lib/visuelBon";
import { couleurFournisseur } from "@/lib/fournisseurVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { NOMS_COURTS_MODE } from "@/lib/modesPaiement";
import {
  MAX_COLONNE, ORDRE_ECHEANCES, TRANCHES_ECHEANCE, etatDepense, groupesDepenses, joursAvant, phraseComptesAPayer, prochaineEcheance, quandDue, resteCourt, resumeComptesAPayer, soldesParFournisseur,
  texteEcheance, totalDepenses, trancheDepense,
} from "@/lib/comptesAPayerVisuel";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { ChampRecherche } from "../../../components/BarreListe";
import { useChoixPhoto } from "../../../components/ChoixPhoto";
import { DossiersParMoisACharger } from "../../../components/DossiersParMois";
import { BoutonPlein, Icone } from "../../../components/StyleSection";
import { useMoisCharges, useRechercheServeur } from "../../../components/useHistorique";
import ApercuDepense, { StatutDepense } from "./ApercuDepense";
import ChiffresDepenses from "./ChiffresDepenses";
import { FormulaireDepense } from "./FormulairesDepense";
import PostesDepenses from "./PostesDepenses";

const PAGE = "/gerant/comptabilite/comptes-a-payer";
const VUES = [["TABLEAU", "grille", "Tableau"], ["LISTE", "listePlate", "Liste"], ["PAYEES", "crochet", "Payées"]];
const MAX_SOLDES = 3; // fournisseurs en pastilles ; les autres sur demande
const MOIS_CALENDRIER = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });
const JOUR_CALENDRIER = new Intl.DateTimeFormat("fr-CA", { day: "numeric", timeZone: "America/Toronto" });

// cartes : depensesAPayer ; payees : celles de ce mois-ci ; moisPayes :
// moisDePaiement ; apercuInitial : aperçu de la facture demandée (demandee,
// ?voir=) ou de la première, chargé avec la page ; trancheInitiale : liste
// filtrée (?tranche=) ; fournisseurInitial : ses factures seulement ;
// nouvelleInitiale : le formulaire ouvert (?nouvelle=1) ; heure : celle du serveur
export default function ComptesAPayerClient({
  cartes, payees, moisPayes, moisCourant, apercuInitial, demandee = false, vueInitiale = "TABLEAU", trancheInitiale = "", fournisseurInitial = null, nouvelleInitiale = false,
  fournisseurs, categories, comptesDepense, pieces, categorieInventaireId, tpsTaux, tvqTaux, comptesTresorerie, lectureFacture, heure,
}) {
  const router = useRouter();
  const [vue, setVue] = useState(vueInitiale);
  const [filtre, setFiltre] = useState(trancheInitiale); // liste : une tranche, ou tout
  const [qui, setQui] = useState(fournisseurInitial); // un seul fournisseur
  const [tousSoldes, setTousSoldes] = useState(false);
  const [colonne, setColonne] = useState((demandee && trancheDepense(apercuInitial, new Date(heure))) || (cartes[0] && trancheDepense(cartes[0], new Date(heure))) || "RETARD"); // téléphone : une tranche à la fois
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null); // facture choisie ; sinon celle de l'aperçu chargé avec la page
  const [ouvert, setOuvert] = useState(demandee); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte }
  const [version, setVersion] = useState(0); // augmente après une action : recharge l'aperçu, la recherche et les dossiers ouverts
  const [formulaire, setFormulaire] = useState(nouvelleInitiale ? { cle: 1, fichiers: [] } : null); // nouvelle dépense : { fichiers }
  const [postesOuverts, setPostesOuverts] = useState(false);
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  useEffect(() => setMaintenant(new Date()), [cartes]);
  // Ouvert par l'adresse : pas une deuxième fois en rechargeant la page
  useEffect(() => { if (nouvelleInitiale) window.history.replaceState(null, "", fournisseurInitial ? `${PAGE}?fournisseur=${fournisseurInitial}` : PAGE); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const haut = useRef(null);
  const photo = useChoixPhoto((fichiers) => ouvrirFormulaire(fichiers), { multiple: true, pdf: true });

  const resume = useMemo(() => resumeComptesAPayer(cartes, maintenant), [cartes, maintenant]);
  const soldes = useMemo(() => soldesParFournisseur(cartes, maintenant), [cartes, maintenant]);
  const q = recherche.trim().toLowerCase();
  // Recherche : les factures déjà chargées sont filtrées tout de suite, puis
  // le serveur répond avec tout l'historique — de même pour un fournisseur
  const serveur = useRechercheServeur(q, "/api/depenses", { filtre: qui ? `&fournisseur=${encodeURIComponent(qui)}` : "", version });
  const { chargerMois, oublier } = useMoisCharges("/api/depenses", (d) => d.payees);

  const correspond = (d) => (!qui || d.fournisseurId === qui)
    && (!q || serveur?.ouvertes?.includes(d.id) || correspondRecherche(q, d.fournisseur.nom, d.description, d.postes, d.referenceVersement, d.montant.toFixed(2)));
  const ouvertes = cartes.filter(correspond);
  const choisies = !!(q || qui); // une partie seulement des factures
  const payeesTrouvees = choisies ? serveur?.payees || payees.filter(correspond) : payees;
  const moisAnciens = moisPayes.filter((m) => m.cle !== moisCourant).map((m) => ({ ...m, resume: argent(m.total) }));
  const nbPayees = choisies ? serveur?.nombre ?? payeesTrouvees.length : moisPayes.reduce((s, m) => s + m.nombre, 0);
  const liste = vue === "PAYEES" ? payeesTrouvees : ouvertes.filter((d) => !filtre || trancheDepense(d, maintenant) === filtre);
  const ailleurs = !q ? 0 : vue === "PAYEES" ? ouvertes.length : nbPayees; // trouvées dans l'autre vue
  const de = (t) => ouvertes.filter((d) => trancheDepense(d, maintenant) === t);

  const affiche = choix ? cartes.find((d) => d.id === choix.id) || payees.find((d) => d.id === choix.id) || choix : cartes.find((d) => d.id === apercuInitial?.id) || apercuInitial;

  // Pastilles : les plus gros soldes, et toujours le fournisseur choisi
  const nomQui = qui && (soldes.find((f) => f.id === qui)?.nom || fournisseurs.find((f) => f.id === qui)?.nom || serveur?.payees?.[0]?.fournisseur.nom || "Fournisseur choisi");
  const montres = tousSoldes ? soldes : soldes.slice(0, MAX_SOLDES);
  const pastilles = vue === "PAYEES" ? [] : montres;
  if (qui && !pastilles.some((f) => f.id === qui)) pastilles.push(soldes.find((f) => f.id === qui) || { id: qui, nom: nomQui, total: 0 });

  function ouvrir(d) {
    setChoix(d);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`depense-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  function voir(v, f = "") {
    setVue(v);
    setFiltre(f);
  }
  // Cartes du haut : la même une deuxième fois ramène au tableau
  const choixCarte = vue === "PAYEES" ? "PAYEES" : vue === "LISTE" ? filtre || "TOUT" : null;
  const choisirCarte = (c) => (choixCarte === c ? voir("TABLEAU") : c === "PAYEES" ? voir("PAYEES") : voir("LISTE", c === "TOUT" ? "" : c));

  function ouvrirFormulaire(fichiers = []) {
    setFormulaire({ cle: Date.now(), fichiers });
    requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  // Payée, corrigée, photo ajoutée… : tout se relit
  function relire() {
    oublier();
    setVersion((v) => v + 1);
    router.refresh();
  }
  function change(texte) {
    setChoix(affiche);
    setMessage(texte && { id: affiche.id, texte });
    relire();
  }
  function supprimee() {
    setOuvert(false);
    setChoix(cartes.find((d) => d.id !== affiche.id) || null);
    relire();
  }
  function creee(depense, avis) {
    setFormulaire(null);
    ouvrir(depense);
    setMessage({ id: depense.id, texte: avis || "Dépense enregistrée.", alerte: !!avis });
    relire();
  }

  // Bandeau : les enveloppes à payer, la plus urgente d'abord (un clic ouvre
  // l'aperçu), la prochaine échéance sur le calendrier (aujourd'hui s'il n'y en
  // a pas) et le total dû
  const papiers = cartes.slice(0, 4).map((d) => {
    const echeance = texteEcheance(d, maintenant);
    return {
      id: d.id, href: `${PAGE}?voir=${d.id}`, genre: "enveloppe", nom: d.fournisseur.nom, detail: d.description,
      montant: argent(d.montant, d.montant >= 10000 ? 0 : 2), // sans les cents, pour laisser sa place au tampon
      tampon: echeance, couleur: TRANCHES_ECHEANCE[trancheDepense(d, maintenant)].couleur, texte: `${d.fournisseur.nom} · ${d.description} · ${argent(d.montant)} · ${echeance}`,
      onClick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); ouvrir(d); },
    };
  });
  const prochaine = prochaineEcheance(cartes, maintenant);
  const jourCalendrier = prochaine ? new Date(prochaine.dateEcheance) : maintenant;
  const calendrier = <><span className="mois">{MOIS_CALENDRIER.format(jourCalendrier)}</span><b>{JOUR_CALENDRIER.format(jourCalendrier)}</b><span>{prochaine ? "Prochaine échéance" : "Aujourd'hui"}</span></>;

  function rang(d) {
    const payee = d.statut !== "IMPAYEE";
    const date = payee ? d.datePaiement : d.dateEcheance;
    const le = date ? dateFacture(date, maintenant) : "";
    return (
      <div key={d.id} className="rang" aria-current={d.id === affiche?.id || undefined}>
        <span className="num">{dateFacture(d.dateFacture, maintenant)}{le && <i> · {payee ? "payée" : "due"} le {le}</i>}</span>
        <span className="qui">
          <button type="button" id={`depense-${d.id}`} onClick={() => ouvrir(d)} aria-label={`Facture de ${d.fournisseur.nom}, ${d.description}, ${argent(d.montant)}, ${etatDepense(d, maintenant).texte}`}>{d.fournisseur.nom}</button>
          <small>{d.postes}</small>
        </span>
        <span className="travail">{d.description}</span>
        <span className="date">{le || "—"}</span>
        <span className="montant"><b>{argent(d.montant)}</b></span>
        <span className="etat"><StatutDepense depense={d} maintenant={maintenant} texte={payee ? NOMS_COURTS_MODE[d.modePaiement] : resteCourt(d, maintenant)} /></span>
      </div>
    );
  }

  const vide = liste.length === 0 && !(vue === "PAYEES" && !choisies && moisAnciens.length > 0);
  const recherchant = choisies && !serveur;
  // Au téléphone, une recherche ou un fournisseur montre la tranche où il y a quelque chose
  const colonneVue = (choisies && !de(colonne).length && ORDRE_ECHEANCES.find((t) => de(t).length)) || colonne;
  const aucune = !cartes.length && !moisPayes.length;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="payer" titre="Comptes à payer" phrase={phraseComptesAPayer(cartes, { aucune, maintenant })} papiers={papiers} ecrans={{ calendrier, lcd: nombre(resume.total, 2) }}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={() => ouvrirFormulaire()}><Icone nom="plus" taille={17} />Nouvelle dépense</button>
            <button type="button" className="bouton-bandeau second" onClick={photo.ouvrir} title={lectureFacture ? "Prends la facture en photo : le formulaire se remplit et la photo est gardée" : "Prends la facture en photo : elle est gardée avec la dépense"}><Icone nom="camera" taille={16} />Photo<span className="long"> d&apos;une facture</span></button>
          </div>
        </BandeauPhoto>
      </div>
      {photo.element}
      <div ref={haut} className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {formulaire && (
          <div className="nouvelle-depense">
            <FormulaireDepense
              key={formulaire.cle} fichiersInitiaux={formulaire.fichiers} fournisseurs={fournisseurs} categoriesInitiales={categories} pieces={pieces} categorieInventaireId={categorieInventaireId}
              tpsTaux={tpsTaux} tvqTaux={tvqTaux} fournisseurInitial={qui} lectureFacture={lectureFacture}
              onCree={creee} onAnnuler={() => setFormulaire(null)} onCategorieCreee={() => router.refresh()}
            />
          </div>
        )}
        <ChiffresDepenses cartes={cartes} resume={resume} moisPayes={moisPayes} moisCourant={moisCourant} maintenant={maintenant} choix={choixCarte} onChoix={choisirCarte} />
        <nav className="gestion" aria-label="Gestion des fournisseurs et des dépenses">
          <Link href="/gerant/fournisseurs"><Icone nom="immeuble" taille={16} />Fournisseurs</Link>
          <button type="button" aria-expanded={postesOuverts} onClick={() => setPostesOuverts((v) => !v)}><Icone nom="liste" taille={16} />Postes de dépenses</button>
          <Link href="/gerant/comptabilite/rapports/comptes-fournisseurs" target="_blank"><Icone nom="imprimante" taille={16} />Rapport chronologique</Link>
        </nav>
        {postesOuverts && <div style={{ maxWidth: 640, margin: "0 0 12px" }}><PostesDepenses categories={categories} comptesDepense={comptesDepense} onModifie={() => router.refresh()} /></div>}
        <div className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste dep-liste" aria-label="Factures des fournisseurs">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, icone, nom]) => (
                  <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{cle === "PAYEES" && <span>{nbPayees}</span>}</button>
                ))}
              </div>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Fournisseur, poste, montant…" label="Chercher une facture de fournisseur" />
            </div>
            {(pastilles.length > 1 || qui) && (
              <div className="puces dus" role="group" aria-label="Solde dû par fournisseur">
                {pastilles.map((f) => (
                  <button key={f.id} type="button" aria-pressed={qui === f.id} onClick={() => setQui(qui === f.id ? null : f.id)} title={qui === f.id ? "Montrer tous les fournisseurs" : `Seulement ${f.nom}${f.nbEnRetard ? ` : ${pluriel(f.nbEnRetard, "facture")} en retard` : ""}`}>
                    <i style={{ background: couleurFournisseur(f.id) }} /><span>{f.nom}</span><b>{argent(f.total, 0)}</b>{qui === f.id && <em aria-hidden="true">✕</em>}
                  </button>
                ))}
                {vue !== "PAYEES" && (tousSoldes ? soldes.length > MAX_SOLDES : soldes.length > pastilles.length) && <button type="button" onClick={() => setTousSoldes((v) => !v)} aria-expanded={tousSoldes}>{tousSoldes ? "Voir moins" : `+ ${pluriel(soldes.length - pastilles.length, "autre")}`}</button>}
              </div>
            )}
            {ailleurs > 0 && (
              <p className="note">{pluriel(ailleurs, "facture")} {vue === "PAYEES" ? "à payer" : ailleurs > 1 ? "payées" : "payée"} {ailleurs > 1 ? "correspondent" : "correspond"} aussi — <button type="button" onClick={() => voir(vue === "PAYEES" ? "LISTE" : "PAYEES")}>voir</button></p>
            )}

            {vue === "TABLEAU" && (cartes.length > 0 || choisies) && (
              <>
                <div className="etats-bons" role="group" aria-label="Échéance à afficher">
                  {ORDRE_ECHEANCES.map((t) => <button key={t} type="button" aria-pressed={colonneVue === t} onClick={() => setColonne(t)} style={{ "--c": TRANCHES_ECHEANCE[t].couleur }}>{TRANCHES_ECHEANCE[t].bref || TRANCHES_ECHEANCE[t].court}<b>{de(t).length}</b></button>)}
                </div>
                <div className="tableau-bons">
                  {ORDRE_ECHEANCES.map((t) => {
                    const { court, icone, couleur, libelle } = TRANCHES_ECHEANCE[t];
                    const siennes = de(t);
                    return (
                      <section key={t} className={`colonne${colonneVue === t ? " montre" : ""}`} style={{ "--c": couleur }} aria-label={court}>
                        <h2 title={libelle}><Icone nom={icone} taille={17} couleur={couleur} />{court}<b>{siennes.length}</b></h2>
                        <div className="somme">{argent(totalDepenses(siennes), 0)}</div>
                        {siennes.slice(0, MAX_COLONNE).map((d) => <CarteDepense key={d.id} d={d} choisie={d.id === affiche?.id} maintenant={maintenant} onClick={() => ouvrir(d)} />)}
                        {siennes.length === 0 && <p>{choisies ? "Rien ici pour ce choix" : t === "RETARD" ? "Rien en retard" : "Aucune facture"}</p>}
                        {siennes.length > MAX_COLONNE && <button type="button" className="suite" onClick={() => voir("LISTE", t)}>Voir les {siennes.length}</button>}
                      </section>
                    );
                  })}
                </div>
              </>
            )}

            {vue === "LISTE" && filtre && <p className="note">Seulement : {TRANCHES_ECHEANCE[filtre].court.toLowerCase()} — <button type="button" onClick={() => setFiltre("")}>tout voir</button></p>}
            {vue !== "TABLEAU" && !vide && (
              <div className="rang tete" aria-hidden="true">
                <span className="num">Facture</span><span>Fournisseur</span><span className="travail">Description</span><span className="date">{vue === "PAYEES" ? "Payée le" : "Échéance"}</span><span className="montant">Montant</span><span>{vue === "PAYEES" ? "Mode" : "État"}</span>
              </div>
            )}
            {vue === "LISTE" && groupesDepenses(liste, maintenant).map((g) => (
              <section key={g.cle} aria-label={TRANCHES_ECHEANCE[g.cle].court}>
                <h2 className="mois"><Icone nom={TRANCHES_ECHEANCE[g.cle].icone} taille={15} couleur={TRANCHES_ECHEANCE[g.cle].couleur} />{TRANCHES_ECHEANCE[g.cle].court}<span>{g.elements.length}</span><b>{argent(g.total)}</b></h2>
                {g.elements.map(rang)}
              </section>
            ))}
            {vue === "PAYEES" && liste.length > 0 && (
              <h2 className="mois">{choisies ? (qui && !q ? nomQui : "Trouvées") : libelleMois(moisCourant)}<span>{liste.length}</span><b>{argent(totalDepenses(liste))}</b></h2>
            )}
            {vue === "PAYEES" && liste.map(rang)}
            {vue === "PAYEES" && !choisies && <DossiersParMoisACharger mois={moisAnciens} charger={chargerMois} carte={rang} version={version} plat />}
            {serveur?.tronque && vue === "PAYEES" && <p className="note">Seules les 100 factures payées les plus récentes sont affichées ici — précise la recherche, ou ouvre le rapport chronologique pour tout l&apos;historique.</p>}
            {recherchant && vue === "PAYEES" && liste.length === 0 && <p className="note">Recherche dans tout l&apos;historique…</p>}
            {!recherchant && (vue === "TABLEAU" ? !cartes.length && !choisies : vide) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={aucune ? "document" : "crochet"} taille={26} couleur="var(--success)" /></span>
                <p>
                  {q ? `Aucune facture ne correspond à « ${recherche.trim()} » ici.`
                    : aucune ? "Aucune dépense encore : ajoute la première facture d'un fournisseur."
                    : vue === "PAYEES" ? "Aucune facture payée encore."
                    : filtre || qui ? "Aucune facture à payer pour ce choix."
                    : "Rien à payer : tous les fournisseurs sont à jour."}
                </p>
                {!choisies && !filtre && vue !== "PAYEES" && <div style={{ marginTop: 14 }}><BoutonPlein icone="plus" onClick={() => ouvrirFormulaire()}>Nouvelle dépense</BoutonPlein></div>}
              </div>
            )}
          </section>
          {affiche && (
            <ApercuDepense
              depense={affiche} autres={cartes.filter((d) => d.fournisseurId === affiche.fournisseurId && d.id !== affiche.id)} initial={apercuInitial} ouvert={ouvert} version={version} maintenant={maintenant}
              comptesTresorerie={comptesTresorerie} formulaires={{ fournisseurs, categories, tpsTaux, tvqTaux }} message={message?.id === affiche.id ? message : null}
              onChange={change} onSupprimee={supprimee} onVoir={ouvrir} onFermer={fermer}
            />
          )}
        </div>
      </div>
    </>
  );
}

// Une carte du tableau : l'image du genre de dépense, le fournisseur, la
// description, les jours qui restent quand l'échéance approche, et le montant
function CarteDepense({ d, choisie, maintenant, onClick }) {
  const due = quandDue(d, maintenant);
  const jours = joursAvant(d.dateEcheance, maintenant);
  const semaine = trancheDepense(d, maintenant) === "SEMAINE";
  return (
    <button type="button" id={`depense-${d.id}`} className="carte-atelier" aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={imageTravail(d.vignette)} alt="" width={96} height={96} loading="lazy" decoding="async" /></span>
      <span className="qui"><b>{d.fournisseur.nom}</b></span>
      <span className="travail">{d.description}</span>
      {semaine && <span className="temps jours" title={jours ? `Encore ${pluriel(jours, "jour")} avant l'échéance` : "Due aujourd'hui"}><i>{Array.from({ length: 7 }, (_, i) => <u key={i} className={i < 7 - jours ? "passe" : undefined} />)}</i></span>}
      <span className="bas"><small className={due.alerte || undefined}>{due.texte}</small><b>{argent(d.montant, 0)}</b></span>
    </button>
  );
}
