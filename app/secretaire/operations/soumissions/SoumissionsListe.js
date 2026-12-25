"use client";

// Accueil des Soumissions : en tête, les soumissions en attente, prêtes à
// signer (BandeauPhoto.js), puis le choix En attente / Acceptées / Toutes à côté de la recherche, ses
// sous-filtres (lib/soumissionsVisuel.js) et les cartes des soumissions, sur
// deux colonnes au bureau.

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { QUESTION_BON_NON_FACTURE } from "@/lib/bonsNonFactures";
import { CLIENT } from "@/lib/client";
import { correspondRecherche } from "@/lib/recherche";
import SectionDepots from "../../../components/SectionDepots";
import BoutonEnvoiCourriel from "../../../components/BoutonEnvoiCourriel";
import { argent, nombre } from "@/lib/format";
import { totauxTaches } from "@/lib/approbationCalculs";
import BoutonTexto from "../../../components/BoutonTexto";
import { MESSAGES_TEXTO } from "@/lib/textos";
import { Icone, BoutonPlein, Pastille } from "../../../components/StyleSection";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { ChoixVue, ChampRecherche, PuceFiltre } from "../../../components/BarreListe";
import TuileVehicule from "../../../components/TuileVehicule";
import {
  ETATS_SOUMISSION, VUES_SOUMISSIONS, FILTRE_RELANCER, etatSoumission, vueDe, aRelancer, joursDepuis, depuisLisible, montantSoumission,
  filtrerSoumissions, trierSoumissions, resumeSoumissions, phraseSoumissions,
} from "@/lib/soumissionsVisuel";

const VUES_URL = { attente: "ATTENTE", acceptees: "ACCEPTEE", toutes: "TOUTES" };
const URL_DE_VUE = { ATTENTE: "attente", ACCEPTEE: "acceptees", TOUTES: "toutes" };
const DATE_JOUR = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" });
const vr = CLIENT.typeVehicules === "vr";

// Pièces choisies dans l'inventaire (déduites du stock au transfert)
const aDesPiecesInventaire = (s) => s.taches.some((t) => t.pieces.some((p) => p.pieceId && p.qte > 0));

// vueInitiale : attente | acceptees |
// toutes (?vue=) ; onglets : ceux des Opérations ; facturation : jour,
// semaine et mois (FacturationPeriodes), rendus par la page
export default function SoumissionsListe({ soumissions, comptesTresorerie = [], tauxHoraireClient, tpsTaux, tvqTaux, nomEntreprise = "", vueInitiale = "attente", onglets = null, facturation = null }) {
  const router = useRouter();
  const [recherche, setRecherche] = useState("");
  const [enCoursId, setEnCoursId] = useState(null);
  const [erreurId, setErreurId] = useState(null);
  const [lienCopie, setLienCopie] = useState(null); // { id, lien, copie } : lien d'approbation en ligne affiché

  // Lien de la page où le client approuve et signe (lib/approbationSoumission.js) :
  // copié pour l'envoyer par texto ; affiché aussi, au cas où la copie est refusée
  // Message du texto : le lien d'approbation, créé au besoin
  async function messageTexto(s) {
    const res = await fetch(`/api/soumissions/${s.id}/lien-client`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.erreur || "Le lien n'a pas pu être créé.");
    return MESSAGES_TEXTO.soumission({ nom: s.clientNom, numero: s.numero, lien: data.lien, nomEntreprise });
  }

  async function copierLien(s) {
    setErreurId(null);
    const res = await fetch(`/api/soumissions/${s.id}/lien-client`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setErreurId({ id: s.id, message: data.erreur || "Erreur." });
    const copie = await navigator.clipboard?.writeText(data.lien).then(() => true).catch(() => false);
    setLienCopie({ id: s.id, lien: data.lien, copie: !!copie });
  }

  // Choix de la vue (En attente, Acceptées, Toutes) et du sous-filtre ; la
  // vue est gardée dans l'adresse (?vue=) sans recharger la page
  const [vue, setVue] = useState(VUES_URL[vueInitiale] || "ATTENTE");
  const [filtre, setFiltre] = useState("");
  const taux = { tauxHoraire: tauxHoraireClient, tpsTaux, tvqTaux };
  const resume = useMemo(() => resumeSoumissions(soumissions, taux), [soumissions]); // eslint-disable-line react-hooks/exhaustive-deps

  function choisirVue(v) {
    setVue(v);
    setFiltre("");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("vue", URL_DE_VUE[v]);
      window.history.replaceState(null, "", url);
    } catch {}
  }
  const q = recherche.trim().toLowerCase();
  const cherche = (liste) => (q ? liste.filter((s) => correspondRecherche(q, s.clientNom, s.numero)) : liste);
  const filtrees = trierSoumissions(cherche(filtrerSoumissions(soumissions, { vue, filtre })), vue);
  // Recherche : combien sont dans l'autre vue
  const ailleurs = q && vue !== "TOUTES" ? cherche(soumissions).filter((s) => vueDe(s) !== vue).length : 0;
  const compteFiltre = (f) => filtrerSoumissions(soumissions, { vue, filtre: f }).length;

  async function accepter(s, confirmerBonNonFacture = false) {
    const retenues = s.reponseClient === "APPROUVEE" ? s.taches.filter((t) => !t.refusee).length : s.taches.length;
    const partiel = retenues < s.taches.length ? ` Seuls les ${retenues} travaux approuvés par le client (sur ${s.taches.length}) sont repris.` : "";
    const refus = s.reponseClient === "REFUSEE" ? " Attention : le client a refusé cette soumission en ligne." : "";
    if (!confirmerBonNonFacture && !window.confirm(`${CLIENT.soumissionFacturerDirect ? "Transférer" : "Accepter"} la soumission #${s.numero} ${CLIENT.soumissionFacturerDirect ? "en bon de commande" : ""}? Ça va créer un vrai bon de commande avec ces tâches.${partiel}${refus}${aDesPiecesInventaire(s) ? " Les pièces de l'inventaire passent sur le bon et sont déduites du stock." : ""}`)) return;
    setErreurId(null);
    setEnCoursId(s.id);
    const res = await fetch(`/api/soumissions/${s.id}/accepter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmerBonNonFacture }),
    });
    setEnCoursId(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      // Le client a déjà un bon non facturé : continuer ou non
      if (data.bonNonFacture) {
        if (window.confirm(`${data.erreur}\n\n${QUESTION_BON_NON_FACTURE}`)) return accepter(s, true);
        return;
      }
      setErreurId({ id: s.id, message: data.erreur || "Erreur." });
      return;
    }
    const { bonId } = await res.json();
    router.push(`/bons/${bonId}`);
  }

  // Profil soumissionFacturerDirect : facture exactement la soumission
  async function facturer(s) {
    if (!window.confirm(`Facturer la soumission #${s.numero} ? La facture reprend exactement ce qui a été entré (heures × taux, pièces), plus les taxes.${aDesPiecesInventaire(s) ? " Les pièces de l'inventaire sont déduites du stock." : ""}`)) return;
    setErreurId(null);
    setEnCoursId(s.id);
    const res = await fetch(`/api/soumissions/${s.id}/facturer`, { method: "POST" });
    setEnCoursId(null);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErreurId({ id: s.id, message: data.erreur || "Erreur." });
      return;
    }
    if (data.avertissementComptable) window.alert(data.avertissementComptable);
    router.push(`/bons/${data.bonId}`);
  }

  async function remettreEnAttente(s) {
    const detail = s.statut === "FACTUREE"
      ? " Le bon et sa facture annulée restent comme historique ; la soumission pourra être facturée de nouveau. Ses pièces de l'inventaire reviennent en stock."
      : s.bonId ? " Le bon créé à partir d'elle sera supprimé (seulement s'il n'a pas de temps poinçonné) et ses pièces reviendront en stock." : "";
    if (!window.confirm(`Remettre la soumission #${s.numero} en attente ?${detail}`)) return;
    setErreurId(null);
    setEnCoursId(s.id);
    const res = await fetch(`/api/soumissions/${s.id}/remettre-en-attente`, { method: "POST" });
    setEnCoursId(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurId({ id: s.id, message: data.erreur || "Erreur." });
      return;
    }
    router.refresh();
  }

  async function supprimer(id, e) {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("Supprimer cette soumission ?")) return;
    await fetch(`/api/soumissions/${id}`, { method: "DELETE" });
    router.refresh();
  }

  const phrase = `${phraseSoumissions(resume)}${resume.taux ? ` ${resume.taux.pourcent} % acceptées depuis 90 jours.` : ""}`;
  // Sous-filtres de la vue : seulement quand il y a de quoi choisir
  const sousFiltres = VUES_SOUMISSIONS[vue].filtres
    .map((f) => ({ f, info: f === "RELANCER" ? FILTRE_RELANCER : ETATS_SOUMISSION[f], n: compteFiltre(f) }))
    .filter(({ f, n }) => n > 0 || filtre === f);

  // Bandeau : les soumissions en attente, celles à traiter d'abord, et le
  // taux d'acceptation sur l'écran du téléphone
  const papiers = trierSoumissions(filtrerSoumissions(soumissions, { vue: "ATTENTE" }), "ATTENTE").filter((s) => etatSoumission(s) !== "REFUSEE").slice(0, 3).map((s) => {
    const info = aRelancer(s) ? FILTRE_RELANCER : ETATS_SOUMISSION[etatSoumission(s)];
    const montant = argent(montantSoumission(s, taux));
    return {
      id: s.id, href: `/secretaire/operations/soumissions/${s.id}/modifier`, entete: "Soumission", numero: s.numero, nom: s.clientNom || "Sans client", montant,
      detail: s.vehiculeInfo, tampon: info.court, couleur: info.couleur, texte: `Soumission ${s.numero} · ${s.clientNom || ""} · ${montant} · ${info.libelle}`,
    };
  });
  const telephone = resume.taux && (
    <>
      <svg viewBox="0 0 40 40" className="anneau">
        <circle cx="20" cy="20" r="16" pathLength="100" stroke="rgba(255,255,255,0.18)" />
        <circle cx="20" cy="20" r="16" pathLength="100" stroke="#4fd08a" strokeDasharray={`${resume.taux.pourcent} 100`} transform="rotate(-90 20 20)" />
        <text x="20" y="24" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">{resume.taux.pourcent}%</text>
      </svg>
      <span>acceptées</span><span>90 jours</span>
    </>
  );

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="soumissions" titre="Soumissions" phrase={phrase} papiers={papiers} ecrans={{ ecran: telephone }}>{facturation}</BandeauPhoto>
      </div>
      {onglets}
    <div className="conteneur-page-large" style={{ padding: "12px 16px 90px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
      <div className="barre-liste" style={{ alignItems: "center" }}>
        <BoutonPlein href="/secretaire/operations/soumissions/nouvelle" icone="plus">Nouvelle soumission</BoutonPlein>
        <ChoixVue
          label="Soumissions à afficher" vue={vue} onVue={choisirVue}
          vues={["ATTENTE", "ACCEPTEE", "TOUTES"].map((v) => ({ cle: v, libelle: VUES_SOUMISSIONS[v].libelle, n: resume[v].n, titre: argent(resume[v].total) }))}
        />
        <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Client ou numéro…" label="Chercher une soumission" />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 12 }}>
        {sousFiltres.map(({ f, info, n }) => (
          <PuceFiltre key={f} actif={filtre === f} onClick={() => setFiltre(filtre === f ? "" : f)} titre={info.libelle}>{info.court} · {n}</PuceFiltre>
        ))}
        <Link href="/secretaire/bareme-temps" style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 2px", color: "var(--text)", fontSize: 13, fontWeight: 600, textDecoration: "none" }}>
          <Icone nom="horloge" taille={15} couleur="var(--marque, var(--accent))" /> Barème de l&apos;atelier
        </Link>
      </div>
      {ailleurs > 0 && (
        <p style={{ fontSize: 13, margin: "0 0 10px", color: "var(--text-muted)" }}>
          {ailleurs} autre{ailleurs > 1 ? "s" : ""} dans {vue === "ATTENTE" ? "« Acceptées »" : "« En attente »"} —{" "}
          <button type="button" onClick={() => choisirVue("TOUTES")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: "var(--marque, var(--accent-ombre))", textDecoration: "underline" }}>tout voir</button>
        </p>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 440px), 1fr))", gap: 12, alignItems: "start" }}>
        {filtrees.map((s) => {
          const totalTemps = s.taches.reduce((sum, t) => sum + t.tempsEstime, 0);
          const totalEstime = montantSoumission(s, taux);
          const dejaTransformee = !!s.bonId;
          const facturee = s.statut === "FACTUREE";
          // Acceptée (avec ou sans bon), ou facturée puis annulée : peut revenir en attente
          const peutRemettreEnAttente = !s.factureEnVigueur && (dejaTransformee || s.statut !== "EN_ATTENTE");
          const etat = ETATS_SOUMISSION[etatSoumission(s)];
          const relancer = aRelancer(s);
          const couleur = relancer ? FILTRE_RELANCER.couleur : etat.couleur;
          // Depuis quand elle attend (et depuis quand le client l'a reçue)
          const jours = joursDepuis(s.creeLe);
          const age = etat.vue !== "ATTENTE" ? null
            : etatSoumission(s) === "ENVOYEE" && s.envoyeeLe ? `Envoyée ${depuisLisible(joursDepuis(s.envoyeeLe))}${relancer ? " — à relancer" : ""}`
            : `En attente depuis ${jours === 0 ? "aujourd'hui" : jours === 1 ? "hier" : `${jours} jours`}`;

          return (
            <article key={s.id} style={{
              position: "relative", overflow: "hidden", borderRadius: 16, padding: "14px 16px 14px 20px", minWidth: 0,
              background: `linear-gradient(160deg, color-mix(in srgb, ${couleur} 7%, var(--surface)) 0%, var(--surface) 55%)`,
              border: "1px solid var(--border)",
              boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
            }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: couleur }} />
              <Link href={`/secretaire/operations/soumissions/${s.id}/modifier`} style={{ textDecoration: "none", color: "inherit", display: "block" }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  {s.vehiculeId ? <TuileVehicule cle={s.vehiculeId} vr={vr} taille={46} /> : (
                    <span aria-hidden="true" style={{ width: 46, height: 46, borderRadius: 12, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", background: `color-mix(in srgb, ${couleur} 15%, var(--surface))` }}><Icone nom="document" taille={21} couleur={couleur} /></span>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>Soumission #{s.numero} · {DATE_JOUR.format(new Date(s.creeLe))}</span>
                      <Pastille couleur={couleur} fond={`color-mix(in srgb, ${couleur} 14%, transparent)`}>{relancer ? FILTRE_RELANCER.court : etat.court}</Pastille>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.clientNom}</div>
                    {s.vehiculeInfo && <div style={{ fontSize: 12.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.vehiculeInfo}</div>}
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.45 }}>
                    {s.taches.length} tâche{s.taches.length > 1 ? "s" : ""} · {Number.isInteger(totalTemps) ? totalTemps : nombre(totalTemps, 1)} h estimée{totalTemps > 1 ? "s" : ""}
                    {age && <span style={{ display: "block", fontWeight: relancer ? 700 : 500, color: relancer ? FILTRE_RELANCER.couleur : "var(--text-muted)" }}>{age}</span>}
                  </span>
                  <span style={{ textAlign: "right", marginLeft: "auto" }}>
                    <span style={{ fontSize: 21, fontWeight: 800, color: etat.vue === "ACCEPTEE" ? "var(--success)" : "var(--text)", fontVariantNumeric: "tabular-nums" }}>{argent(totalEstime)}</span>
                    <span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>estimé, taxes incluses</span>
                  </span>
                </div>
              </Link>

              <ReponseClient s={s} tauxHoraireClient={tauxHoraireClient} tpsTaux={tpsTaux} tvqTaux={tvqTaux} />

              {dejaTransformee || peutRemettreEnAttente ? (
                <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
                  {dejaTransformee && (
                    <Link href={`/bons/${s.bonId}`} style={{ ...boutonSoumission, flex: "1 1 220px", color: "var(--success)", borderColor: "var(--success)" }}>
                      {facturee ? (s.factureEnVigueur ? "Facturée — voir la facture" : "Facture annulée — voir le bon") : "Transformée en bon de commande"}
                      <Icone nom="chevron" taille={16} />
                    </Link>
                  )}
                  {peutRemettreEnAttente && (
                    <button onClick={() => remettreEnAttente(s)} disabled={enCoursId === s.id} style={{ ...boutonSoumission, flex: "1 1 180px", color: "var(--text-muted)" }}>
                      Remettre en attente
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  {CLIENT.soumissionFacturerDirect ? (
                    <>
                      <button onClick={() => facturer(s)} disabled={enCoursId === s.id} style={{ ...boutonSoumission, ...boutonVert }}>
                        <Icone nom="crochet" taille={17} /> Facturer
                      </button>
                      {/* Profil soumissionTransfererBon : aussi en bon à suivre */}
                      {CLIENT.soumissionTransfererBon && (
                        <button onClick={() => accepter(s)} disabled={enCoursId === s.id} style={{ ...boutonSoumission, flex: "1 1 100%", color: "var(--success)", borderColor: "var(--success)" }}>
                          ➜ Transférer en bon de commande
                        </button>
                      )}
                    </>
                  ) : (
                    <button onClick={() => accepter(s)} disabled={enCoursId === s.id} style={{ ...boutonSoumission, ...boutonVert }}>
                      <Icone nom="crochet" taille={17} /> Accepter et créer le bon
                    </button>
                  )}
                  <Link href={`/secretaire/operations/soumissions/${s.id}/imprimer`} target="_blank" style={boutonSoumission}>
                    <Icone nom="imprimante" taille={17} couleur="var(--accent-ombre)" /> Imprimer
                  </Link>
                  <BoutonEnvoiCourriel url={`/api/soumissions/${s.id}/envoyer`} courrielDefaut={s.client?.courriel} libelle={relancer ? "Relancer" : "Courriel"} style={boutonSoumission} />
                  <BoutonTexto telephone={s.clientTelephone || s.client?.telephone} libelle="Texto" message={() => messageTexto(s)} style={boutonSoumission} type="LIEN" clientId={s.clientId || undefined} title="Texto au client avec le lien pour consulter et approuver la soumission" />
                  <button onClick={() => copierLien(s)} title="Copier le lien où le client approuve et signe en ligne (à envoyer par texto)" style={boutonSoumission}>
                    Lien
                  </button>
                  <button onClick={(e) => supprimer(s.id, e)} aria-label="Supprimer la soumission" style={{ ...boutonSoumission, color: "var(--danger)" }}>
                    <Icone nom="poubelle" taille={17} /> Supprimer
                  </button>
                </div>
              )}
              {lienCopie?.id === s.id && (
                <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6, wordBreak: "break-all" }}>
                  {lienCopie.copie ? "Lien copié ✓ — colle-le dans un texto au client : " : "Copie ce lien et envoie-le au client : "}
                  <a href={lienCopie.lien} target="_blank" rel="noreferrer" style={{ color: "var(--accent-ombre)" }}>{lienCopie.lien}</a>
                </p>
              )}
              {erreurId?.id === s.id && <p style={{ fontSize: 12, color: "var(--danger)", marginTop: 6 }}>{erreurId.message}</p>}
              {/* Dépôts (lib/depots.js) : une fois la soumission transformée en
                  bon, ils le suivent — les suivants se prennent sur le bon */}
              <SectionDepots
                compact depots={s.depots} totalEstime={dejaTransformee ? null : totalEstime} comptesTresorerie={comptesTresorerie}
                cible={{ soumissionId: s.id }} peutEncaisser={!dejaTransformee}
              />
              {dejaTransformee && s.depots.length > 0 && (
                <p style={{ fontSize: 11.5, color: "var(--text-muted)", margin: "4px 0 0" }}>Dépôts passés au bon — solde et nouveaux dépôts sur sa fiche.</p>
              )}
            </article>
          );
        })}
        {filtrees.length === 0 && (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "30px 16px", background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16 }}>
            <span style={{ display: "inline-flex", width: 52, height: 52, borderRadius: 14, background: "rgba(232,163,61,0.16)", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
              <Icone nom="crayon" taille={26} couleur="var(--accent-ombre)" />
            </span>
            <p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 14 }}>
              {q ? `Aucune soumission ne correspond à « ${recherche.trim()} » ici.`
                : soumissions.length === 0 ? "Pas encore de soumission."
                : filtre ? "Aucune soumission dans ce filtre."
                : vue === "ATTENTE" ? "Aucune soumission en attente : tout est accepté ou à venir."
                : vue === "ACCEPTEE" ? "Aucune soumission acceptée pour l'instant." : "Pas encore de soumission."}
            </p>
            {soumissions.length === 0 && <BoutonPlein href="/secretaire/operations/soumissions/nouvelle">Créer la première</BoutonPlein>}
          </div>
        )}
      </div>
    </div>
    </>
  );
}

const DATE_COURTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });

// Suivi de l'approbation en ligne : lien envoyé, puis réponse du client
// (travaux approuvés, signature) — lib/approbationSoumission.js
function ReponseClient({ s, tauxHoraireClient, tpsTaux, tvqTaux }) {
  if (!s.reponseClient) {
    if (!s.envoyeeLe || s.statut !== "EN_ATTENTE" || s.bonId) return null;
    return <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "10px 0 0" }}>📧 Envoyée au client le {DATE_COURTE.format(new Date(s.envoyeeLe))} — en attente de sa réponse.</p>;
  }
  const approuvee = s.reponseClient === "APPROUVEE";
  const couleur = approuvee ? "var(--success)" : "var(--danger)";
  const retenues = approuvee ? s.taches.filter((t) => !t.refusee) : [];
  const refusees = approuvee ? s.taches.filter((t) => t.refusee) : [];
  const totalApprouve = totauxTaches(retenues, { tauxHoraire: tauxHoraireClient, tpsTaux, tvqTaux }).total;
  return (
    <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 12, border: `1px solid ${couleur}`, background: "var(--bg)" }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: couleur }}>
        {approuvee ? `✍️ Approuvée en ligne${s.signataireNom ? ` par ${s.signataireNom}` : ""}` : "✕ Refusée en ligne par le client"}
        {s.reponseLe && <span style={{ fontWeight: 400, color: "var(--text-muted)" }}> · {DATE_COURTE.format(new Date(s.reponseLe))}</span>}
      </div>
      {refusees.length > 0 && (
        <div style={{ fontSize: 12.5, marginTop: 4 }}>
          {retenues.length} travaux approuvés sur {s.taches.length} — {argent(totalApprouve)} taxes incluses.
          <span style={{ color: "var(--text-muted)" }}> Non retenu : {refusees.map((t) => t.description).join(" ; ")}.</span>
        </div>
      )}
      {s.noteClient && <div style={{ fontSize: 12.5, marginTop: 4 }}>Message du client : « {s.noteClient} »</div>}
      {approuvee && s.jetonClient && (
        <a href={`/soumission/${s.jetonClient}`} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 4, fontSize: 12.5, color: "var(--accent-ombre)" }}>
          Voir la signature →
        </a>
      )}
    </div>
  );
}

// Boutons d'action d'une soumission : même largeur sur une rangée
const boutonSoumission = {
  flex: "1 1 90px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
  padding: "10px 6px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg)",
  color: "var(--text)", fontSize: 13, fontWeight: 700, textDecoration: "none", cursor: "pointer", boxSizing: "border-box", textAlign: "center",
};
// Action principale (accepter / facturer) : pleine largeur, verte
const boutonVert = { flex: "1 1 100%", background: "var(--success)", borderColor: "var(--success)", color: "#fff" };
