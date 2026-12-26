"use client";

// Aperçu d'une soumission à côté du tableau (par-dessus la page au téléphone
// et à la tablette) : le véhicule, l'étape, la réponse signée du client, les
// travaux et le total (lib/tableauSoumissions.js), et ce qu'on en fait —
// envoyer, relancer, créer le bon ou facturer, encaisser un dépôt, modifier.
// Styles : .facture-apercu, .bon-apercu et .sou-apercu, globals.css.

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import { QUESTION_BON_NON_FACTURE } from "@/lib/bonsNonFactures";
import { argent } from "@/lib/format";
import { duree, jourBon, momentLisible, quandLisible } from "@/lib/bonsVisuel";
import { joursDepuis } from "@/lib/facturesVisuel";
import { ETATS_SOUMISSION, estAcceptee, moyenEnvoi } from "@/lib/soumissionsVisuel";
import { MESSAGES_TEXTO } from "@/lib/textos";
import BoutonsEnvoi from "../../../components/BoutonsEnvoi";
import FormulaireEncaissement from "../../../components/FormulaireEncaissement";
import { useDetailApercu, usePanneauApercu } from "../../../components/usePanneauApercu";
import { Icone } from "../../../components/StyleSection";
import FicheVehicule, { DerniereVisite } from "../../FicheVehicule";

const CLASSES = { A_ENVOYER: "planifie", ENVOYEE: "retour", RELANCER: "attente", APPROUVEE: "payee", REFUSEE: "retard", BON: "retour", FACTUREE: "payee", ANNULEE: "annulee" };
export function StatutSoumission({ etat }) {
  const { icone, libelle } = ETATS_SOUMISSION[etat];
  return <span className={`facture-statut ${CLASSES[etat]}`}><Icone nom={icone} taille={13} />{libelle}</span>;
}

// Une approuvée devient un bon ; profil soumissionFacturerDirect : elle se
// facture telle quelle, ou les deux au choix avec soumissionTransfererBon
const FAIT_BON = !CLIENT.soumissionFacturerDirect || CLIENT.soumissionTransfererBon;
export const FAIT_FACTURE = CLIENT.soumissionFacturerDirect;

const pourcent = (n) => String(n).replace(".", ",");

// soumission : la carte choisie ; initial : son aperçu, déjà chargé avec la
// page ; ouvert : montré par-dessus la page, sur un petit écran ; version :
// augmente après une action ; onChange(texte, alerte) : une action a changé la
// soumission ; onSupprimee : elle n'existe plus
export default function ApercuSoumission({ soumission, initial, ouvert, version, maintenant, nomEntreprise, comptesTresorerie, message, onChange, onSupprimee, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail: d, erreur, reessayer } = useDetailApercu(soumission.id, `/api/soumissions/${soumission.id}`, initial, version);
  const etat = d?.etat || soumission.etat;
  const suite = d && (d.reponse ? `${d.reponse.approuvee ? "signée" : "refusée"} ${quandLisible(d.reponse.le, maintenant)}` : d.envoyeeLe && `envoyée ${quandLisible(d.envoyeeLe, maintenant)}`);

  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu sou-apercu${ouvert ? " ouvert" : ""}`} aria-label={`Soumission ${soumission.numero}`} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>Soumission {soumission.numero}</h2><span>{d ? [`Créée ${quandLisible(d.creeLe, maintenant)}`, suite].filter(Boolean).join(" · ") : soumission.client}</span></div>
          <StatutSoumission etat={etat} />
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer la soumission">✕</button>
        </header>
        {d ? <Contenu key={d.id} d={d} message={message} maintenant={maintenant} nomEntreprise={nomEntreprise} comptesTresorerie={comptesTresorerie} onChange={onChange} onSupprimee={onSupprimee} /> : (
          <div className="corps">
            <p className="attente" role="status">
              {erreur ? <>La soumission n&apos;a pas pu être chargée. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement de la soumission…"}
            </p>
          </div>
        )}
      </aside>
    </>
  );
}

function Contenu({ d, message, maintenant, nomEntreprise, comptesTresorerie, onChange, onSupprimee }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(null); // action demandée au serveur
  const [refus, setRefus] = useState(null);
  const [lien, setLien] = useState(null); // { adresse, copie } : lien du client affiché
  const [panneau, setPanneau] = useState(null); // "depot" ou "envoi" (approuvée : la renvoyer)
  const { etat, client } = d;
  const page = `/secretaire/operations/soumissions/${d.id}`;
  const acceptee = estAcceptee(etat);
  const approuvee = etat === "APPROUVEE";
  const aEnvoyer = etat === "A_ENVOYER" || etat === "ENVOYEE" || etat === "RELANCER"; // le client peut encore répondre

  // → la réponse du serveur, ou null (le refus est affiché)
  async function demander(adresse, corps, quoi, methode = "POST") {
    setEnCours(quoi);
    setRefus(null);
    const res = await fetch(adresse, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps || {}) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) || {};
    setEnCours(null);
    if (res?.ok || data.bonNonFacture) return data;
    setRefus(data.erreur || "Pas de réponse du serveur. Réessaie.");
    return null;
  }
  const api = `/api/soumissions/${d.id}`;

  async function envoyerCourriel(courrielManuel) {
    const data = await demander(`${api}/envoyer`, { courrielManuel }, "courriel");
    if (!data) return false;
    setPanneau(null);
    onChange(`Soumission envoyée à ${data.destinataire}.`);
    return true;
  }
  async function messageTexto() {
    const data = await demander(`${api}/lien-client`, null, "texto");
    if (!data) throw new Error("Le lien n'a pas pu être créé.");
    return MESSAGES_TEXTO.soumission({ nom: client.nom, numero: d.numero, lien: data.lien, nomEntreprise });
  }
  // Partie par texto, ou lien remis par l'employé : elle compte comme envoyée
  async function marquerEnvoyee(moyen) {
    if (!(await demander(`${api}/lien-client`, { moyen }, moyen))) return;
    setLien(null);
    onChange("Soumission marquée envoyée.");
  }
  async function copierLien() {
    const data = await demander(`${api}/lien-client`, null, "lien");
    if (!data) return;
    const copie = await navigator.clipboard?.writeText(data.lien).then(() => true).catch(() => false);
    setLien({ adresse: data.lien, copie: !!copie });
  }

  const stock = d.duStock ? " Les pièces de l'inventaire sortent du stock." : "";
  async function creerBon(confirmerBonNonFacture = false) {
    const retenus = d.taches.filter((t) => !t.refusee).length;
    const partiel = retenus < d.taches.length ? ` Seuls les ${retenus} travaux retenus par le client (sur ${d.taches.length}) sont repris.` : "";
    const non = etat === "REFUSEE" ? " Attention : le client a refusé cette soumission en ligne." : "";
    if (!confirmerBonNonFacture && !window.confirm(`Créer le bon de commande de la soumission ${d.numero}, pour ${client.nom} ?${partiel}${non}${stock}`)) return;
    const data = await demander(`${api}/accepter`, { confirmerBonNonFacture }, "bon");
    // Le client a déjà un bon non facturé : continuer ou non
    if (data?.bonNonFacture) return window.confirm(`${data.erreur}\n\n${QUESTION_BON_NON_FACTURE}`) ? creerBon(true) : undefined;
    if (data) router.push(`/bons/${data.bonId}`);
  }
  async function facturer() {
    if (!window.confirm(`Facturer la soumission ${d.numero}, ${argent(d.totaux.total)}, pour ${client.nom} ? La facture reprend exactement les heures et les pièces inscrites.${stock}`)) return;
    const data = await demander(`${api}/facturer`, null, "facture");
    if (!data) return;
    if (data.avertissementComptable) window.alert(data.avertissementComptable);
    router.push(`/bons/${data.bonId}`);
  }
  async function remettreEnAttente() {
    const detail = etat === "ANNULEE" ? " Le bon et sa facture annulée restent comme historique, et les pièces de l'inventaire reviennent en stock."
      : d.bon ? ` Le bon ${d.bon.numero} sera supprimé (seulement s'il n'a pas de temps poinçonné) et ses pièces reviendront en stock.` : "";
    if (!window.confirm(`Remettre la soumission ${d.numero} en attente ?${detail}`)) return;
    if (await demander(`${api}/remettre-en-attente`, null, "remettre")) onChange("Soumission remise en attente.");
  }
  async function supprimer() {
    if (!window.confirm(`Supprimer la soumission ${d.numero} de ${client.nom} ?`)) return;
    if (await demander(api, null, "supprimer", "DELETE")) onSupprimee();
  }
  // Dépôt reçu avant la facture (lib/depots.js) ; → message d'erreur ou null
  async function encaisser(paiements) {
    const res = await fetch("/api/depots", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ soumissionId: d.id, paiements }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) || {};
    if (!res?.ok) return data.erreur || "Pas de réponse du serveur. Réessaie.";
    setPanneau(null);
    onChange(data.avertissementComptable ? `Dépôt enregistré, mais aucune écriture comptable créée : ${data.avertissementComptable}.` : "Dépôt enregistré.", !!data.avertissementComptable);
    return null;
  }
  async function retirerDepot(x) {
    if (!window.confirm(`Retirer le dépôt de ${argent(x.montant)} ? Son écriture comptable sera supprimée (dépôt entré par erreur, ou remboursé au client).`)) return;
    if (await demander(`/api/depots/${x.id}`, null, "depot", "DELETE")) onChange("Dépôt retiré.");
  }

  const reste = d.totaux.total - d.depots.reduce((s, x) => s + x.montant, 0);
  const envois = (classe) => (
    <BoutonsEnvoi
      courriel={client.courriel} telephone={client.telephone} noms={["Courriel", "Texto"]} titreCourriel="Courriel au client, avec la soumission en PDF et le lien pour l'approuver" classe={classe}
      texto={{ message: messageTexto, type: "LIEN", clientId: client.id || undefined, title: "Texto au client, avec le lien pour consulter et approuver la soumission" }}
      envoyerCourriel={envoyerCourriel} enCours={enCours} onTextoEnvoye={() => marquerEnvoyee("texto")} onTextoOuvert={() => marquerEnvoyee("texto")}
    />
  );
  const choix = [
    FAIT_FACTURE && { cle: "facture", icone: "document", nom: "Facturer", court: "Facturer", fait: "Facture en préparation…", agir: facturer },
    FAIT_BON && { cle: "bon", icone: "outils", nom: FAIT_FACTURE ? "Transférer en bon de commande" : "Créer le bon de commande", court: FAIT_FACTURE ? "transférer en bon de commande" : "Créer le bon", fait: "Création du bon…", agir: () => creerBon() },
  ].filter(Boolean);
  // Profil soumissionFacturerDirect : les deux boutons sont là dès le début,
  // sans attendre la réponse du client ; sinon, une fois approuvée
  const enTete = approuvee || (FAIT_FACTURE && etat !== "REFUSEE");

  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} />{message.texte}</p>}
        <FicheVehicule client={client} vehicule={d.vehicule} photo={d.photo} />
        <Etapes etat={etat} />
        <Suivi d={d} maintenant={maintenant} />
        <Travaux d={d} />
        <Totaux d={d} reste={reste} acceptee={acceptee} onRetirer={acceptee || enCours ? null : retirerDepot} />
        <DerniereVisite visite={d.derniere} />
      </div>

      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {panneau === "depot" ? (
          <FormulaireEncaissement depot comptesTresorerie={comptesTresorerie} solde={Math.max(0, reste)} onConfirmer={encaisser} onAnnuler={() => setPanneau(null)} />
        ) : acceptee ? (
          <>
            {d.bon && <Link href={`/bons/${d.bon.id}`} className="principal"><Icone nom={d.bon.facture ? "document" : "outils"} taille={18} />{d.bon.facture ? `Voir la facture ${d.bon.facture}` : `Ouvrir le bon ${d.bon.numero}`}</Link>}
            <div className="autres"><Link href={`${page}/imprimer`} target="_blank"><Icone nom="imprimante" taille={16} />Imprimer</Link></div>
            {etat !== "FACTUREE" && <button type="button" className="revenir" disabled={!!enCours} onClick={remettreEnAttente}>Remettre la soumission en attente</button>}
          </>
        ) : (
          <>
            {enTete && (
              <div className={`duo${choix.length > 1 ? " empile" : ""}`}>
                {choix.map((c, i) => <button key={c.cle} type="button" className={i ? "contour" : "principal"} disabled={!!enCours} onClick={c.agir}><Icone nom={c.icone} taille={18} />{enCours === c.cle ? c.fait : c.nom}</button>)}
              </div>
            )}
            {aEnvoyer && <><p className="dire">{etat === "RELANCER" ? "Relancer" : etat === "ENVOYEE" ? "Renvoyer à" : "Envoyer à"} {client.nom} :</p>{envois(enTete ? "calme" : "principal")}</>}
            {etat === "REFUSEE" && <Link href={`${page}/modifier`} className="principal"><Icone nom="crayon" taille={18} />Modifier et proposer de nouveau</Link>}
            {panneau === "envoi" && <div className="aviser">{envois()}</div>}
            <div className="autres">
              {aEnvoyer && <button type="button" disabled={!!enCours} onClick={copierLien} title="Copier le lien où le client approuve et signe"><Icone nom="globe" taille={16} />Lien</button>}
              {approuvee && <button type="button" aria-expanded={panneau === "envoi"} onClick={() => setPanneau((p) => (p === "envoi" ? null : "envoi"))}><Icone nom="courriel" taille={16} />Envoyer</button>}
              <Link href={`${page}/imprimer`} target="_blank"><Icone nom="imprimante" taille={16} />Imprimer</Link>
              {etat !== "REFUSEE" && <Link href={`${page}/modifier`}><Icone nom="crayon" taille={16} />Modifier</Link>}
            </div>
            {lien && (
              <p className="aide">
                {lien.copie ? "Lien copié, colle-le dans ton message au client :" : "Copie ce lien pour le client :"} <a href={lien.adresse} target="_blank" rel="noreferrer">{lien.adresse}</a>{" "}
                <button type="button" disabled={!!enCours} onClick={() => marquerEnvoyee("lien")}>C&apos;est envoyé</button>
              </p>
            )}
            {!enTete && (
              <p className="oui">
                {etat === "REFUSEE" ? "Le client a changé d'idée ?" : "Le client a déjà dit oui ?"}{" "}
                {choix.map((c, i) => <span key={c.cle}>{i > 0 && " ou "}<button type="button" disabled={!!enCours} onClick={c.agir}>{enCours === c.cle ? c.fait : c.court}</button></span>)}
              </p>
            )}
            <div className="liens">
              <button type="button" onClick={() => setPanneau("depot")}>Encaisser un dépôt</button>
              <button type="button" className="rouge" disabled={!!enCours} onClick={supprimer}>Supprimer</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

const RANG = { A_ENVOYER: 0, ENVOYEE: 1, RELANCER: 1, APPROUVEE: 2, REFUSEE: 2 }; // acceptée : tout est fait
function Etapes({ etat }) {
  const rang = RANG[etat] ?? 4;
  const noms = ["À envoyer", "Envoyée", etat === "REFUSEE" ? "Refusée" : "Approuvée", etat === "FACTUREE" || etat === "ANNULEE" || (FAIT_FACTURE && etat !== "BON") ? "Facturée" : "Bon créé"];
  return (
    <ol className="etapes" aria-label="Étapes de la soumission">
      {noms.map((nom, i) => <li key={nom} className={i < rang ? "fait" : i === rang ? "ici" : undefined} aria-current={i === rang ? "step" : undefined}><i>{i < rang ? "✓" : ""}</i>{nom}</li>)}
    </ol>
  );
}

const phrase = (texte) => (texte.endsWith(".") ? texte : `${texte}.`); // « le 15 déc. » a déjà son point

// Où en est le client : sa signature, son refus, ou depuis quand il l'a reçue
function Suivi({ d, maintenant }) {
  const r = d.reponse;
  if (r?.approuvee) {
    return (
      <div className="signee">
        <span><b>Signée par {r.nom || d.client.nom}</b><small>En ligne, {quandLisible(r.le, maintenant)}</small></span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {r.signature && <a href={r.page} target="_blank" rel="noreferrer" title="Voir la soumission signée"><img src={r.signature} alt="Signature du client" /></a>}
        {r.note && <i>« {r.note} »</i>}
      </div>
    );
  }
  if (r) return <p className="avis refusee"><Icone nom="bloque" taille={15} /><span><b>{phrase(`Refusée par le client ${momentLisible(r.le, maintenant)}`)}</b>{r.note && ` « ${r.note} »`} Si tu la modifies, il pourra répondre de nouveau.</span></p>;
  if (estAcceptee(d.etat)) return null;
  const jours = d.envoyeeLe && joursDepuis(d.envoyeeLe, maintenant);
  const envoi = d.envoyeeLe ? `Envoyée ${momentLisible(d.envoyeeLe, maintenant)}${d.envoyeeA ? ` ${moyenEnvoi(d.envoyeeA)}` : ""}` : "Envoyée au client";
  if (d.etat === "RELANCER") return <p className="avis"><Icone nom="cloche" taille={15} /><span>{jours > 0 && <b>Sans réponse depuis {jours} jours. </b>}{phrase(envoi)}</span></p>;
  if (d.etat === "ENVOYEE") return <p className="avis"><Icone nom="courriel" taille={15} /><span>{envoi}, en attente de sa réponse.</span></p>;
  return <p className="avis"><Icone nom="courriel" taille={15} /><span>Le client recevra la soumission et un lien pour choisir ses travaux et signer.</span></p>;
}

// Les travaux, leur temps et leurs pièces, comme sur la soumission imprimée.
// Approuvée : cochés ou non par le client
function Travaux({ d }) {
  const coches = !!d.reponse?.approuvee;
  return (
    <div className={`lignes${coches ? "" : " simple"}`}>
      <div className="tete"><span>Travaux</span><span>Temps</span><span>Montant</span></div>
      {d.taches.map((t) => t.refusee ? (
        <div key={t.id} className="titre non"><span className="tache"><i title="Pas retenu par le client" /><span>{t.description}</span><em>non retenu</em></span></div>
      ) : [
        <div key={t.id} className="titre">
          <span className={coches ? "tache" : undefined}>{coches && <i className="ok" title="Retenu par le client">✓</i>}{t.description}</span>
          <span>{t.heures > 0 ? duree(t.heures) : ""}</span><span>{t.heures > 0 ? argent(t.montant) : ""}</span>
        </div>,
        ...t.pieces.map((p, i) => <div key={`${t.id}-${i}`}><span>{p.nom}</span><span>{p.qte === "0" ? "" : `× ${p.qte}`}</span><span>{argent(p.montant)}</span></div>),
      ])}
    </div>
  );
}

function Totaux({ d, reste, acceptee, onRetirer }) {
  const t = d.totaux;
  const Ligne = ({ nom, montant, classe, children }) => <div className={classe}><span>{nom}{children}</span><span>{argent(montant)}</span></div>;
  const total = d.reponse?.approuvee || acceptee ? "Total approuvé" : "Total estimé, avec taxes";
  return (
    <div className="totaux">
      <Ligne nom="Sous-total" montant={t.sousTotal} />
      <Ligne nom={`TPS (${pourcent(t.tauxTps)} %)`} montant={t.tps} />
      <Ligne nom={`TVQ (${pourcent(t.tauxTvq)} %)`} montant={t.tvq} />
      {d.depots.length > 0 && <Ligne nom={total} montant={t.total} classe="total" />}
      {d.depots.map((x) => (
        <Ligne key={x.id} nom={`Dépôt reçu · ${jourBon(x.datePaiement)}`} montant={-x.montant}>
          {onRetirer && <button type="button" className="retirer" onClick={() => onRetirer(x)}>retirer</button>}
        </Ligne>
      ))}
      <Ligne nom={!d.depots.length ? total : reste < -0.005 ? "À remettre au client" : "Reste à payer"} montant={Math.abs(reste)} classe="solde" />
    </div>
  );
}
