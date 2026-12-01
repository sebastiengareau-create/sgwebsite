"use client";

// Commandes de pièces : en tête, le quai de réception illustré
// (QuaiReception.js) — camions en route et au quai, brouillons à passer,
// pièces à réapprovisionner, réceptions du mois ; phrase et puces
// (lib/commandesVisuel.js). Puis la nouvelle commande, les suggestions de
// réapprovisionnement, le choix En cours / Reçues / Annulées / Toutes (gardé
// dans l'adresse ?vue=) avec ses sous-filtres, et les cartes des commandes.

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import HeroRue from "../../../components/HeroRue";
import { useOrdreFiches } from "../../../components/NavigationFiches";
import { BoutonPlein, TitrePanneau, TEINTES, FOND_MARQUE, stylePanneau } from "../../../components/StyleSection";
import { TuileEntrepot } from "../../../gerant/fournisseurs/ParcFournisseurs";
import QuaiReception from "./QuaiReception";
import { argent, nombre } from "@/lib/format";
import { JOURS_ALERTE, JOURS_COUVERTURE } from "@/lib/reapprovisionnement";
import {
  ETATS_COMMANDE, VUES_COMMANDES, ORDRE_VUES, FILTRES_EN_COURS, ORDRE_FILTRES_EN_COURS, COULEUR_RELANCE, JOURS_RELANCE,
  filtrerCommandes, resumeCommandes, phraseCommandes, quaiReception, totalCommande, piecesCommandees, piecesRecues, aRelancer, texteDepuis,
} from "@/lib/commandesVisuel";

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// visuel : ciel du moment et prénom ; recuesMois : { n, total } des
// réceptions de ce mois-ci ; vueInitiale : ?vue= de l'adresse
export default function CommandesClient({ commandes, fournisseurs, suggestions, joursVentes, fournisseurInitial, visuel = null, nomEntreprise = "", recuesMois = { n: 0, total: 0 }, vueInitiale = "encours" }) {
  const router = useRouter();
  const [fournisseurId, setFournisseurId] = useState(fournisseurInitial || "");
  const [vue, setVue] = useState(VUES_COMMANDES[vueInitiale] ? vueInitiale : "encours");
  const [etat, setEtat] = useState("");
  const [recherche, setRecherche] = useState("");
  const [reapproOuvert, setReapproOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const refReappro = useRef(null);
  const refListe = useRef(null);

  const maintenant = new Date();
  const resume = resumeCommandes(commandes, { recuesMois, aReappro: suggestions.length, maintenant });
  const quai = quaiReception(commandes, maintenant);
  const cherche = (liste) => {
    const q = sansAccents(recherche.trim());
    return q ? liste.filter((c) => sansAccents(`${c.numero} ${c.fournisseur?.nom} ${c.note || ""}`).includes(q)) : liste;
  };
  const affichees = cherche(filtrerCommandes(commandes, { vue, etat: vue === "encours" ? etat : "" }, maintenant));
  const dansAutresVues = recherche.trim() ? cherche(commandes).length - affichees.length : 0;
  useOrdreFiches("commandes", affichees.map((c) => c.id));

  function choisirVue(v) {
    setVue(v);
    setEtat("");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("vue", v);
      window.history.replaceState(null, "", url);
    } catch {}
  }
  function choisirEtat(e) {
    if (vue !== "encours") choisirVue("encours");
    setEtat((x) => (x === e ? "" : e));
    refListe.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function montrerVue(v) {
    choisirVue(v);
    refListe.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function montrerReappro() {
    setReapproOuvert(true);
    setTimeout(() => refReappro.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function creer(fournisseur, lignes = []) {
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/commandes-fournisseurs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fournisseurId: fournisseur, lignes, ajouterAuBrouillon: lignes.length > 0 }),
    });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Erreur.");
    router.push(`/secretaire/inventaire/commandes/${data.id}`);
  }

  const enRoute = resume.etats.ENVOYEE.n + resume.etats.RECUE_PARTIELLE.n;
  const puces = [
    enRoute ? `🚚 ${pluriel(enRoute, "commande")} en route` : "✅ Rien en route",
    resume.piecesEnRoute > 0 && `📦 ${pluriel(resume.piecesEnRoute, "pièce")} attendue${resume.piecesEnRoute > 1 ? "s" : ""}`,
    resume.relancer.n > 0 && `⏰ ${resume.relancer.n} à relancer`,
    resume.etats.BROUILLON.n > 0 && `📝 ${pluriel(resume.etats.BROUILLON.n, "brouillon")}`,
    suggestions.length > 0 && `⚠️ ${suggestions.length} à réapprovisionner`,
    resume.recuesMois.n > 0 && `✅ ${pluriel(resume.recuesMois.n, "réception")} ce mois-ci (${argent(resume.recuesMois.total, 0)})`,
  ].filter(Boolean);

  return (
    <div className="conteneur-page">
      <Link href="/secretaire/inventaire" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← Retour à l'inventaire</Link>
      {visuel && (
        <div style={{ marginTop: 8 }}>
          <HeroRue
            visuel={visuel} badge="🛒 COMMANDES DE PIÈCES" phrase={phraseCommandes(resume, maintenant)} puces={puces}
            scene={<QuaiReception quai={quai} resume={resume} visuel={visuel} nomEntreprise={nomEntreprise} vue={vue} etat={etat}
              onVue={montrerVue} onEtat={choisirEtat} onReappro={montrerReappro} />}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px", marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
              {["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"].map((e) => (
                <span key={e} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 14, height: 9, borderRadius: 2, background: ETATS_COMMANDE[e].couleur, border: "1px solid #fff" }} />{ETATS_COMMANDE[e].court}
                </span>
              ))}
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: COULEUR_RELANCE, border: "1px solid #fff", fontSize: 9, fontWeight: 900, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>!</span>
                À relancer ({JOURS_RELANCE} jours et plus)
              </span>
            </div>
          </HeroRue>
        </div>
      )}

      {/* Nouvelle commande */}
      <div style={{ ...stylePanneau, marginTop: 14, marginBottom: 12 }}>
        <TitrePanneau icone="panier" teinte={TEINTES.bleu} titre="Nouvelle commande" sousTitre="Choisis le fournisseur, puis ajoute les pièces dans le brouillon." />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} aria-label="Fournisseur de la nouvelle commande" style={{ ...champStyle, marginBottom: 0, flex: "1 1 220px", padding: "11px 12px" }}>
            <option value="">Choisir un fournisseur…</option>
            {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
          </select>
          {fournisseurId && !enCours
            ? <BoutonPlein onClick={() => creer(fournisseurId)}>Créer la commande</BoutonPlein>
            : <button type="button" disabled style={{ padding: "11px 18px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text-muted)", fontSize: 14, fontWeight: 700 }}>{enCours ? "Création…" : "Créer la commande"}</button>}
        </div>
        {fournisseurs.length === 0 && (
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0 0" }}>Aucun fournisseur actif — ajoute-en dans la section Fournisseurs.</p>
        )}
        {erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 12.5, margin: "8px 0 0" }}>{erreur}</p>}
      </div>

      {suggestions.length > 0 && (
        <div ref={refReappro} style={{ scrollMarginTop: 80 }}>
          <Reapprovisionnement suggestions={suggestions} joursVentes={joursVentes} fournisseurs={fournisseurs} enCours={enCours} onCommander={creer}
            ouvert={reapproOuvert} onBasculer={() => setReapproOuvert((v) => !v)} />
        </div>
      )}

      {/* Choix de la vue : En cours, Reçues, Annulées, Toutes */}
      <div ref={refListe} role="tablist" aria-label="Commandes à afficher" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8, marginBottom: 10, scrollMarginTop: 80 }}>
        {ORDRE_VUES.map((v) => {
          const V = VUES_COMMANDES[v];
          const actif = vue === v;
          const couleur = V.couleur || "var(--marque, var(--accent))";
          return (
            <button key={v} type="button" role="tab" aria-selected={actif} onClick={() => choisirVue(v)} className="carte-chiffre-lien" style={{
              position: "relative", overflow: "hidden", textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: "11px 12px 11px 16px", borderRadius: 14, minWidth: 0,
              border: `1.5px solid ${actif ? "transparent" : "var(--border)"}`,
              background: actif ? (V.couleur ? `linear-gradient(135deg, ${V.couleur}, color-mix(in srgb, ${V.couleur} 70%, #000))` : FOND_MARQUE) : `linear-gradient(150deg, color-mix(in srgb, ${couleur} 10%, var(--surface)) 0%, var(--surface) 75%)`,
              color: actif ? "#fff" : "var(--text)", boxShadow: actif ? `0 8px 18px color-mix(in srgb, ${couleur} 35%, transparent)` : "none",
            }}>
              {!actif && <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: couleur }} />}
              <span style={{ display: "block", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{V.libelle}</span>
              <span style={{ display: "flex", alignItems: "baseline", gap: 6, fontSize: 24, fontWeight: 800, lineHeight: 1.15, fontVariantNumeric: "tabular-nums", color: actif ? "#fff" : couleur }}>
                {resume.vues[v].n}<span aria-hidden="true" style={{ fontSize: 15 }}>{V.icone}</span>
              </span>
              <span style={{ display: "block", fontSize: 12, fontWeight: 600, opacity: actif ? 0.92 : 1, color: actif ? "#fff" : "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{argent(resume.vues[v].total, 0)} avant taxes</span>
            </button>
          );
        })}
      </div>

      {/* Sous-filtres des commandes en cours */}
      {vue === "encours" && resume.vues.encours.n > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
          {["", ...ORDRE_FILTRES_EN_COURS].map((e) => {
            const n = e === "" ? resume.vues.encours.n : e === "RELANCER" ? resume.relancer.n : resume.etats[e].n;
            if (e && n === 0 && etat !== e) return null;
            const info = e ? FILTRES_EN_COURS[e] : null;
            const actif = etat === e;
            const couleur = info?.couleur || VUES_COMMANDES.encours.couleur;
            return (
              <button key={e || "tout"} type="button" onClick={() => setEtat(e)} aria-pressed={actif} title={info?.libelle} style={{
                display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700,
                border: `1px solid ${actif ? couleur : "var(--border)"}`, background: actif ? couleur : "var(--surface)", color: actif ? "#fff" : "var(--text)",
              }}>
                {info ? `${info.icone} ${info.court}` : "Toutes"}
                <span style={{ fontSize: 11.5, fontWeight: 800, padding: "0 6px", borderRadius: 999, background: actif ? "rgba(255,255,255,0.25)" : `color-mix(in srgb, ${couleur} 16%, var(--surface))`, color: actif ? "#fff" : couleur }}>{n}</span>
              </button>
            );
          })}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input
          type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un numéro ou un fournisseur…"
          aria-label="Rechercher une commande" style={{ ...champStyle, padding: "11px 12px", borderRadius: 12, marginBottom: 0, flex: 1, minWidth: 0 }}
        />
        {/* PDF de la liste affichée : même vue, sous-filtre et recherche (lib/pdfListeCommandes.js) */}
        <a href={`/api/commandes-fournisseurs/pdf?${new URLSearchParams({ vue, etat: vue === "encours" ? etat : "", q: recherche.trim() })}`} target="_blank" rel="noopener"
          title="PDF de la liste affichée" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 14px", borderRadius: 12, border: "1.5px solid var(--marque, var(--accent))", color: "var(--marque, var(--accent))", fontSize: 13.5, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>📄 PDF</a>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 10 }}>
        {affichees.map((c) => <CarteCommande key={c.id} c={c} maintenant={maintenant} />)}
      </div>
      {affichees.length === 0 && (
        <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
          {recherche.trim() ? "Aucune commande ne correspond dans cette liste." : vue === "encours" ? "Aucune commande en cours : tout est reçu." : "Aucune commande dans cette liste."}
        </p>
      )}
      {dansAutresVues > 0 && (
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 8 }}>
          {dansAutresVues} autre{dansAutresVues > 1 ? "s" : ""} commande{dansAutresVues > 1 ? "s" : ""} correspond{dansAutresVues > 1 ? "ent" : ""} dans les autres vues —{" "}
          <button type="button" onClick={() => choisirVue("toutes")} style={{ background: "none", border: "none", padding: 0, color: "var(--marque, var(--accent))", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5 }}>voir Toutes</button>
        </p>
      )}
    </div>
  );
}

// Carte d'une commande : bande et fond de la couleur de son état (orange à
// relancer), entrepôt du fournisseur à sa couleur, depuis quand, pièces
// reçues sur commandées, total prévu avant taxes
function CarteCommande({ c, maintenant }) {
  const E = ETATS_COMMANDE[c.statut] || { court: c.statut, couleur: "var(--text-muted)", icone: "" };
  const relancer = aRelancer(c, maintenant);
  const couleur = relancer ? COULEUR_RELANCE : E.couleur;
  const pieces = piecesCommandees(c);
  const recues = piecesRecues(c);
  const nbLignes = c.lignes.length;
  return (
    <Link href={`/secretaire/inventaire/commandes/${c.id}`} className="carte-chiffre-lien" style={{
      position: "relative", overflow: "hidden", display: "block", textDecoration: "none", color: "inherit", borderRadius: 16, padding: "14px 14px 14px 18px",
      border: "1px solid var(--border)", background: `linear-gradient(150deg, color-mix(in srgb, ${couleur} 9%, var(--surface)) 0%, var(--surface) 70%)`,
    }}>
      <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: couleur }} />
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <TuileEntrepot id={c.fournisseurId} taille={44} alerte={relancer ? COULEUR_RELANCE : null} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 15.5, fontWeight: 800, fontFamily: "ui-monospace, monospace" }}>{c.numero}</span>
            <span style={{ fontSize: 14, fontWeight: 600, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.fournisseur?.nom}</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginTop: 5 }}>
            <span style={{ fontSize: 11.5, fontWeight: 800, padding: "2px 8px", borderRadius: 999, color: "#fff", background: E.couleur }}>{E.icone} {E.court}</span>
            {relancer && <span style={{ fontSize: 11.5, fontWeight: 800, padding: "2px 8px", borderRadius: 999, color: "#fff", background: COULEUR_RELANCE }}>⏰ À relancer</span>}
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{texteDepuis(c, maintenant)}</span>
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 18, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{argent(totalCommande(c))}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>avant taxes</div>
        </div>
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 10 }}>
        {pluriel(pieces, "pièce")} · {pluriel(nbLignes, "ligne")}
        {(c.statut === "RECUE_PARTIELLE" || c.statut === "RECUE") && ` · ${recues} reçue${recues > 1 ? "s" : ""}`}
        {c.note && ` · ${c.note}`}
      </div>
      {c.statut === "RECUE_PARTIELLE" && pieces > 0 && (
        <div role="meter" aria-valuemin={0} aria-valuemax={pieces} aria-valuenow={recues} aria-label="Pièces reçues" style={{ height: 6, borderRadius: 999, background: `color-mix(in srgb, ${E.couleur} 18%, var(--bg))`, marginTop: 6, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${Math.round((recues / pieces) * 100)}%`, background: E.couleur, borderRadius: 999 }} />
        </div>
      )}
    </Link>
  );
}

// Pièces sous le seuil minimum, regroupées par fournisseur proposé : une
// commande par fournisseur en un clic (le fournisseur reste modifiable
// pièce par pièce). ouvert / onBasculer : déplié depuis l'affiche du quai.
function Reapprovisionnement({ suggestions, joursVentes, fournisseurs, enCours, onCommander, ouvert, onBasculer }) {
  const [choix, setChoix] = useState(() => Object.fromEntries(suggestions.map((s) => [s.pieceId, { fournisseurId: s.fournisseurId || "", qte: String(s.qte), coche: true }])));

  const maj = (pieceId, champ, valeur) => setChoix((c) => ({ ...c, [pieceId]: { ...c[pieceId], [champ]: valeur } }));
  const parFournisseur = {};
  for (const s of suggestions) {
    const c = choix[s.pieceId];
    if (!c.coche || !c.fournisseurId || !(parseInt(c.qte) > 0)) continue;
    (parFournisseur[c.fournisseurId] ||= []).push({ pieceId: s.pieceId, qte: parseInt(c.qte) });
  }
  const nomFournisseur = (id) => fournisseurs.find((f) => f.id === id)?.nom || "?";
  const pressantes = suggestions.filter((s) => s.joursRestants !== null && s.joursRestants < 7).length;

  return (
    <div style={{ ...stylePanneau, marginBottom: 12, border: "1px solid color-mix(in srgb, #d64545 35%, var(--border))", background: "linear-gradient(150deg, color-mix(in srgb, #d64545 6%, var(--surface)) 0%, var(--surface) 60%)" }}>
      <button type="button" onClick={onBasculer} aria-expanded={ouvert} style={{ display: "block", width: "100%", background: "none", border: "none", color: "var(--text)", cursor: "pointer", padding: 0, textAlign: "left", fontFamily: "inherit" }}>
        <TitrePanneau
          icone="alerte" teinte={TEINTES.rouge}
          titre={`${pluriel(suggestions.length, "pièce")} à réapprovisionner`}
          sousTitre={pressantes ? `${pressantes} bientôt épuisée${pressantes > 1 ? "s" : ""} (moins de 7 jours de stock) — touche pour voir et commander.` : "Touche pour voir les suggestions et commander en un clic."}
          droite={<span style={{ fontSize: 18, color: "var(--text-muted)", paddingTop: 8 }}>{ouvert ? "▴" : "▾"}</span>}
        />
      </button>
      {ouvert && (
        <>
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 10px" }}>
            Pièces au seuil minimum ou sous lui, ou qui seront épuisées d&apos;ici {JOURS_ALERTE} jours au rythme des ventes des {joursVentes} derniers jours (stock plus ce qui est déjà commandé, brouillons compris). Quantité proposée : de quoi couvrir {JOURS_COUVERTURE} jours de ventes, ou jusqu&apos;au seuil maximum. Les plus pressantes en premier ; les pièces s&apos;ajoutent au brouillon déjà ouvert chez le fournisseur, s&apos;il y en a un.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {suggestions.map((s) => {
              const c = choix[s.pieceId];
              return (
                <div key={s.pieceId} style={{ display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--border)", paddingBottom: 8, opacity: c.coche ? 1 : 0.5 }}>
                  <input type="checkbox" checked={c.coche} onChange={(e) => maj(s.pieceId, "coche", e.target.checked)} aria-label={`Commander ${s.nom}`} style={{ width: 18, height: 18 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{s.nom}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                      {s.numero} · stock {s.stock} / min {s.qteMin}{s.enCommande > 0 ? ` · ${s.enCommande} déjà commandée${s.enCommande > 1 ? "s" : ""}` : ""}
                    </div>
                    {s.joursRestants !== null && (
                      <div style={{ fontSize: 11.5, color: s.joursRestants < 7 ? "var(--danger)" : "var(--text-muted)", fontWeight: s.joursRestants < 7 ? 700 : 400 }}>
                        {s.vendu} vendue{s.vendu > 1 ? "s" : ""} en {joursVentes} jours (≈ {nombre(s.parMois, 1)} par mois) · {s.joursRestants === 0 ? "plus de stock" : `stock pour environ ${s.joursRestants} jour${s.joursRestants > 1 ? "s" : ""}`}
                        {s.raison === "VENTES" && " · proposée selon les ventes"}
                      </div>
                    )}
                    <select value={c.fournisseurId} onChange={(e) => maj(s.pieceId, "fournisseurId", e.target.value)} aria-label={`Fournisseur pour ${s.nom}`} style={{ ...champStyle, marginBottom: 0, marginTop: 4, padding: "6px 8px", fontSize: 12.5 }}>
                      <option value="">Choisir le fournisseur…</option>
                      {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
                    </select>
                  </div>
                  <input type="number" min={1} value={c.qte} onChange={(e) => maj(s.pieceId, "qte", e.target.value)} aria-label={`Quantité de ${s.nom}`} style={{ ...champStyle, width: 64, marginBottom: 0, textAlign: "center" }} />
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
            {Object.entries(parFournisseur).map(([id, lignes]) => (
              <button key={id} type="button" onClick={() => onCommander(id, lignes)} disabled={enCours} className="bouton-3d" style={{ padding: 10, borderRadius: 10, fontSize: 13, fontWeight: 700 }}>
                🛒 Commander {pluriel(lignes.length, "pièce")} chez {nomFournisseur(id)}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const champStyle = {
  width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 13, marginBottom: 8, boxSizing: "border-box",
};
