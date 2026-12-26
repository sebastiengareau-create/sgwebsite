"use client";

// Accueil des Soumissions, sur le modèle des Bons de commande : en tête, les
// papiers à signer (BandeauPhoto.js), puis les quatre chiffres
// (ChiffresSoumissions.js), le tableau par étape — ou la liste, ou les
// acceptées — et, à côté, l'aperçu de la soumission choisie
// (ApercuSoumission.js), où elle s'envoie, se relance et devient un bon.
// Styles : .bons-* et .sou-apercu, globals.css ; états et textes :
// lib/soumissionsVisuel.js.
//
// La page reçoit toutes les soumissions en attente et les acceptées créées ce
// mois-ci ; les acceptées des mois passés se chargent à l'ouverture de leur
// dossier et la recherche passe par le serveur (lib/tableauSoumissions.js).

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { argent } from "@/lib/format";
import { jourBon, numeroCourt } from "@/lib/bonsVisuel";
import { cleMoisQuebec, libelleMois } from "@/lib/regroupementDates";
import { correspondRecherche } from "@/lib/recherche";
import { imageTravail } from "@/lib/visuelBon";
import { COLONNES, ETAPES, ETATS_SOUMISSION, MAX_COLONNE, RELANCE_JOURS, dansFiltre, joursAttente, phraseSoumissions, resumeSoumissions, suiviSoumission } from "@/lib/soumissionsVisuel";
import BandeauPhoto from "../../../components/BandeauPhoto";
import OperationsTabs from "../../../components/OperationsTabs";
import { DossiersParMoisACharger } from "../../../components/DossiersParMois";
import { ChampRecherche } from "../../../components/BarreListe";
import { useMoisCharges, useRechercheServeur } from "../../../components/useHistorique";
import { BoutonPlein, Icone } from "../../../components/StyleSection";
import ApercuSoumission, { FAIT_FACTURE, StatutSoumission } from "./ApercuSoumission";
import ChiffresSoumissions from "./ChiffresSoumissions";

const NOUVELLE = "/secretaire/operations/soumissions/nouvelle";
const VUES = [["TABLEAU", "grille", "Tableau"], ["LISTE", "listePlate", "Liste"], ["ACCEPTEES", "crochet", "Acceptées"]];

// cartes : soumissionsOuvertes ; acceptees : celles de ce mois-ci ; taux :
// chiffresTaux ; apercuInitial : aperçu de la soumission demandée (demandee,
// ?voir=) ou de la première, chargé avec la page ; heure : celle du serveur
export default function SoumissionsClient({ cartes, acceptees, moisAnciens, taux, apercuInitial, demandee = false, vueInitiale = "TABLEAU", comptesTresorerie, nomEntreprise, heure }) {
  const router = useRouter();
  const [vue, setVue] = useState(vueInitiale);
  const [filtre, setFiltre] = useState(""); // liste : une étape, CLIENT (chez le client) ou tout
  const [colonne, setColonne] = useState((demandee && COLONNES.find((e) => e === apercuInitial.etat)) || cartes.find((c) => c.etat !== "REFUSEE")?.etat || "A_ENVOYER"); // téléphone : une étape à la fois
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null); // soumission choisie ; sinon celle de l'aperçu chargé avec la page
  const [ouvert, setOuvert] = useState(demandee); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte }
  const [version, setVersion] = useState(0); // augmente après une action : recharge l'aperçu et les dossiers ouverts
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  useEffect(() => setMaintenant(new Date()), [cartes]);

  const resume = useMemo(() => resumeSoumissions(cartes), [cartes]);
  const suite = FAIT_FACTURE ? "à facturer" : "à mettre en bon";
  const q = recherche.trim().toLowerCase();
  // Recherche : les soumissions déjà chargées sont filtrées tout de suite,
  // puis le serveur répond avec tout l'historique
  const serveur = useRechercheServeur(q, "/api/soumissions");
  const { chargerMois, oublier } = useMoisCharges("/api/soumissions", (d) => d.acceptees);

  const correspond = (c) => !q || serveur?.ouvertes?.includes(c.id) || correspondRecherche(q, c.numero, c.client, c.telephone, c.vehicule, c.plaque);
  const ouvertes = cartes.filter(correspond);
  const accepteesTrouvees = serveur?.acceptees || acceptees.filter(correspond);
  const nbAcceptees = q ? accepteesTrouvees.length : acceptees.length + moisAnciens.reduce((s, m) => s + m.nombre, 0);
  const liste = vue === "ACCEPTEES" ? accepteesTrouvees : ouvertes.filter((c) => dansFiltre(c.etat, filtre));
  const ailleurs = !q ? 0 : vue === "ACCEPTEES" ? ouvertes.length : accepteesTrouvees.length; // trouvées dans l'autre vue
  const de = (etat) => ouvertes.filter((c) => c.etat === etat);
  const refusees = de("REFUSEE").length;

  const premiere = apercuInitial && { id: apercuInitial.id, numero: apercuInitial.numero, etat: apercuInitial.etat, client: apercuInitial.client.nom };
  const affiche = choix ? cartes.find((c) => c.id === choix.id) || choix : cartes.find((c) => c.id === premiere?.id) || premiere || cartes[0] || null;

  function ouvrir(c) {
    setChoix(c);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`soumission-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  function voir(v, f = "") {
    setVue(v);
    setFiltre(f);
  }
  // Cartes du haut : la même une deuxième fois ramène au tableau
  const choixCarte = vue === "ACCEPTEES" ? "ACCEPTEES" : vue === "LISTE" && ["A_ENVOYER", "CLIENT", "APPROUVEE"].includes(filtre) ? filtre : null;
  const choisirCarte = (c) => (choixCarte === c ? voir("TABLEAU") : c === "ACCEPTEES" ? voir("ACCEPTEES") : voir("LISTE", c));

  // Envoyée, dépôt encaissé, remise en attente… : tout se relit
  function relire() {
    oublier();
    setVersion((v) => v + 1);
    router.refresh();
  }
  function change(texte, alerte = false) {
    setChoix(affiche);
    setMessage({ id: affiche.id, texte, alerte });
    relire();
  }
  function supprimee() {
    setOuvert(false);
    setChoix(cartes.find((c) => c.id !== affiche.id) || null);
    relire();
  }

  // Papiers du bandeau : les plus pressantes d'abord ; un clic ouvre l'aperçu
  const papiers = cartes.filter((c) => c.etat !== "REFUSEE").slice(0, 3).map((c) => {
    const { libelle, couleur } = ETATS_SOUMISSION[c.etat];
    return {
      id: c.id, href: `/secretaire/operations/soumissions?voir=${c.id}`, entete: "Soumission", numero: numeroCourt(c.numero), nom: c.client, detail: c.vehicule, montant: argent(c.montant),
      tampon: libelle, couleur, texte: `Soumission ${c.numero} · ${c.client} · ${argent(c.montant)} · ${libelle.toLowerCase()}`,
      onClick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); ouvrir(c); },
    };
  });
  const ecran = taux.pourcent !== null && (
    <>
      <svg viewBox="0 0 40 40" className="anneau">
        <circle cx="20" cy="20" r="16" pathLength="100" stroke="rgba(255,255,255,0.18)" />
        <circle cx="20" cy="20" r="16" pathLength="100" stroke="#4fd08a" strokeDasharray={`${taux.pourcent} 100`} transform="rotate(-90 20 20)" />
        <text x="20" y="24" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">{taux.pourcent}%</text>
      </svg>
      <span>acceptées</span><span>90 jours</span>
    </>
  );

  function rang(c) {
    const pied = suiviSoumission(c, maintenant);
    const { libelle } = ETATS_SOUMISSION[c.etat];
    return (
      <div key={c.id} className="rang" aria-current={c.id === affiche?.id || undefined}>
        <span className="num">{c.numero}<i> · {pied.texte}</i></span>
        <span className="qui">
          <button type="button" id={`soumission-${c.id}`} onClick={() => ouvrir(c)} aria-label={`Soumission ${c.numero}, ${c.client}, ${argent(c.montant)}, ${libelle}`}>{c.client}</button>
          <small>{c.vehicule || "Sans véhicule"}</small>
        </span>
        <span className="travail">{c.travail}{c.autres > 0 && <small> +{c.autres}</small>}</span>
        <span className={`date${pied.alerte ? ` ${pied.alerte}` : ""}`}>{vue === "ACCEPTEES" ? jourBon(c.creeLe) : pied.texte}</span>
        <span className="montant"><b>{argent(c.montant)}</b></span>
        <span className="etat"><StatutSoumission etat={c.etat} /></span>
      </div>
    );
  }

  const vide = liste.length === 0 && !(vue === "ACCEPTEES" && !q && moisAnciens.length > 0);
  const recherchant = !!q && !serveur;
  // Au téléphone, une recherche montre l'étape où elle trouve quelque chose
  const etapeVue = (q && !de(colonne).length && COLONNES.find((e) => de(e).length)) || colonne;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="soumissions" titre="Soumissions" phrase={phraseSoumissions(cartes, { aucune: !cartes.length && !nbAcceptees, suite })} papiers={papiers} papiersEtroit={papiers.slice(0, 2)} ecrans={{ ecran }}>
          <div className="rangee">
            <Link href={NOUVELLE} className="bouton-bandeau"><Icone nom="plus" taille={17} />Nouvelle soumission</Link>
            <Link href="/secretaire/bareme-temps" className="bouton-bandeau second" title="Temps habituel de chaque travail, d'après tes bons"><Icone nom="horloge" taille={16} />Barème<span className="long"> de temps</span></Link>
          </div>
        </BandeauPhoto>
      </div>
      <OperationsTabs bandeau={false} />
      <div className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <ChiffresSoumissions cartes={cartes} resume={resume} taux={taux} suite={suite} choix={choixCarte} onChoix={choisirCarte} />
        <div className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste" aria-label="Soumissions">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, icone, nom]) => (
                  <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{cle === "ACCEPTEES" && <span>{nbAcceptees}</span>}</button>
                ))}
              </div>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Numéro, client, véhicule…" label="Chercher une soumission" />
            </div>
            {ailleurs > 0 && (
              <p className="note">{ailleurs} {ailleurs > 1 ? "soumissions" : "soumission"} {vue === "ACCEPTEES" ? "en attente" : ailleurs > 1 ? "acceptées" : "acceptée"} {ailleurs > 1 ? "correspondent" : "correspond"} aussi — <button type="button" onClick={() => voir(vue === "ACCEPTEES" ? "LISTE" : "ACCEPTEES")}>voir</button></p>
            )}

            {vue === "TABLEAU" && (cartes.length > 0 || q) && (
              <>
                <div className="etats-bons" role="group" aria-label="Étape à afficher">
                  {COLONNES.map((e) => <button key={e} type="button" aria-pressed={etapeVue === e} onClick={() => setColonne(e)} style={{ "--c": ETATS_SOUMISSION[e].couleur }}>{ETATS_SOUMISSION[e].titre}<b>{de(e).length}</b></button>)}
                </div>
                <div className="tableau-bons">
                  {COLONNES.map((e) => {
                    const { titre, icone, couleur } = ETATS_SOUMISSION[e];
                    const siennes = de(e);
                    return (
                      <section key={e} className={`colonne${etapeVue === e ? " montre" : ""}`} style={{ "--c": couleur }} aria-label={titre}>
                        <h2><Icone nom={icone} taille={17} couleur={couleur} />{titre}<b>{siennes.length}</b></h2>
                        {siennes.slice(0, MAX_COLONNE).map((c) => <CarteSoumission key={c.id} c={c} choisie={c.id === affiche?.id} maintenant={maintenant} onClick={() => ouvrir(c)} />)}
                        {siennes.length === 0 && <p>{q ? "Rien ici pour cette recherche" : "Aucune soumission"}</p>}
                        {siennes.length > MAX_COLONNE && <button type="button" className="suite" onClick={() => voir("LISTE", e)}>Voir les {siennes.length} {titre.toLowerCase()}</button>}
                      </section>
                    );
                  })}
                </div>
                {refusees > 0 && <p className="note">{refusees > 1 ? `${refusees} soumissions refusées` : "1 soumission refusée"} par le client — <button type="button" onClick={() => voir("LISTE", "REFUSEE")}>voir</button></p>}
              </>
            )}

            {vue === "LISTE" && (
              <div className="puces" role="group" aria-label="Étape à afficher">
                {ETAPES.filter((e) => e !== "REFUSEE" || refusees > 0 || filtre === e).map((e) => {
                  const actif = filtre === e || (filtre === "CLIENT" && dansFiltre(e, filtre));
                  return <button key={e} type="button" aria-pressed={actif} onClick={() => setFiltre(filtre === e ? "" : e)}><i style={{ background: ETATS_SOUMISSION[e].couleur }} />{ETATS_SOUMISSION[e].titre}<b>{de(e).length}</b></button>;
                })}
              </div>
            )}
            {vue !== "TABLEAU" && !vide && (
              <div className="rang tete" aria-hidden="true">
                <span className="num">Numéro</span><span>Client</span><span className="travail">Travail</span><span className="date">{vue === "ACCEPTEES" ? "Créée" : "Suivi"}</span><span className="montant">Montant</span><span>État</span>
              </div>
            )}
            {vue === "ACCEPTEES" && !q && liste.length > 0 && (
              <h2 className="mois">{libelleMois(cleMoisQuebec(maintenant))}<span>{liste.length}</span><b>{argent(liste.reduce((s, c) => s + c.montant, 0))}</b></h2>
            )}
            {vue !== "TABLEAU" && liste.map(rang)}
            {vue === "ACCEPTEES" && !q && <DossiersParMoisACharger mois={moisAnciens} charger={chargerMois} carte={rang} version={version} plat />}
            {serveur?.tronque && vue === "ACCEPTEES" && <p className="note">Seules les 100 soumissions les plus récentes qui correspondent sont affichées — précise la recherche pour en trouver une plus ancienne.</p>}
            {recherchant && vue === "ACCEPTEES" && liste.length === 0 && <p className="note">Recherche dans tout l&apos;historique…</p>}
            {!recherchant && (vue === "TABLEAU" ? !cartes.length && !q : vide) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--marque) 14%, transparent)" }}><Icone nom="crayon" taille={26} couleur="var(--marque)" /></span>
                <p>
                  {q ? `Aucune soumission ne correspond à « ${recherche.trim()} » ici.`
                    : vue === "ACCEPTEES" ? "Aucune soumission acceptée encore."
                    : filtre ? "Aucune soumission à cette étape."
                    : "Aucune soumission en attente pour le moment."}
                </p>
                {!q && vue !== "ACCEPTEES" && !filtre && <div style={{ marginTop: 14 }}><BoutonPlein href={NOUVELLE} icone="plus">Nouvelle soumission</BoutonPlein></div>}
              </div>
            )}
          </section>
          {affiche && (
            <ApercuSoumission
              soumission={affiche} initial={apercuInitial} ouvert={ouvert} version={version} maintenant={maintenant} nomEntreprise={nomEntreprise} comptesTresorerie={comptesTresorerie}
              message={message?.id === affiche.id ? message : null} onChange={change} onSupprimee={supprimee} onFermer={fermer}
            />
          )}
        </div>
      </div>
    </>
  );
}

// Une carte du tableau : la pièce du travail, le client, le travail, le
// véhicule, les jours d'attente avant de relancer, le dépôt reçu et le montant
function CarteSoumission({ c, choisie, maintenant, onClick }) {
  const pied = suiviSoumission(c, maintenant);
  const attente = c.etat === "ENVOYEE" ? joursAttente(c, maintenant) : null;
  return (
    <button type="button" id={`soumission-${c.id}`} className="carte-atelier" aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={imageTravail(c.vignette)} alt="" width={96} height={96} loading="lazy" decoding="async" /></span>
      <span className="qui"><small>{c.numero}</small><b>{c.client}</b></span>
      <span className="travail">{c.travail || "Aucun travail inscrit"}{c.autres > 0 && <small> +{c.autres}</small>}<span>{c.vehicule || "Sans véhicule"}</span></span>
      {attente !== null && <span className="temps jours" title={`${attente} jour${attente > 1 ? "s" : ""} d'attente sur ${RELANCE_JOURS}`}><i>{Array.from({ length: RELANCE_JOURS }, (_, i) => <u key={i} className={i < attente ? "passe" : undefined} />)}</i></span>}
      {c.depot > 0.005 && <span className="pret">Dépôt {argent(c.depot, 0)} reçu</span>}
      <span className="bas">
        <small className={pied.alerte || undefined}>{pied.texte}</small>
        <b title={c.etat === "APPROUVEE" ? "Total des travaux retenus, avec taxes" : "Total estimé, avec taxes"}>{argent(c.montant, 0)}</b>
      </span>
    </button>
  );
}
