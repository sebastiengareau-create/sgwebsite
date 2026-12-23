"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import BanderoleBo from "../components/BanderoleBo";
import DossiersParMois, { DossiersParMoisACharger } from "../components/DossiersParMois";
import { dateBon, bonEstAVenir, regrouperParJour, cleMoisQuebec, heureQuebec, dateCourteQuebec, cleJourQuebec } from "@/lib/regroupementDates";
import { correspondRecherche } from "@/lib/recherche";
import { Icone, BoutonPlein, Pastille, FOND_MARQUE } from "../components/StyleSection";
import { ChampRecherche } from "../components/BarreListe";
import { separerPiecesSoumission, ligneDePieceSoumission } from "@/lib/piecesSoumission";

const STATUTS = {
  EN_ATTENTE: { label: "En attente", color: "#C9A227" },
  EN_COURS: { label: "En cours", color: "#4F82C0" },
  TERMINE: { label: "Facturé", color: "#6FA96B" },
};
const PLANIFIE = { label: "Planifié", color: "#9A7FC7" };

// "Planifié" n'est pas un statut en base : c'est un bon en attente dont la
// date prévue tombe après aujourd'hui (créé d'avance, manuellement ou depuis
// le calendrier). Il rejoint "En attente" le jour venu.
function etape(b) {
  return bonEstAVenir(b) ? "PLANIFIE" : b.statut;
}
function infosEtape(cle) {
  return cle === "PLANIFIE" ? PLANIFIE : STATUTS[cle];
}

const ETAPES = ["PLANIFIE", "EN_ATTENTE", "EN_COURS", "TERMINE"];

// Bons facturés : ceux facturés ce mois-ci restent affichés un par un ; les
// plus anciens vont dans un dossier repliable par mois de facturation. Hors
// recherche, la page ne reçoit que le nombre de bons de ces mois passés
// (moisAnciens) : chaque dossier se charge à son ouverture (lib/listeBons.js).
function dateFacturation(b) {
  return b.facture?.dateEmission || dateBon(b);
}
// Date qui classe un bon dans la liste : sa facturation s'il est facturé
// (les bons facturés se suivent par date de facture), sinon sa date prévue.
function dateClassement(b) {
  return b.statut === "TERMINE" ? dateFacturation(b) : dateBon(b);
}
// Contenu d'un bon pour sa carte : les vraies tâches (sans les lignes de
// pièces hors inventaire / de soumission, compte 4010) et le nombre de
// pièces — quantités additionnées, pièces de l'inventaire et hors
// inventaire ensemble (les retours, en quantité négative, ne comptent pas).
function contenuBon(b) {
  const { pieces, taches } = separerPiecesSoumission(b.problemes);
  const qtes = [
    ...taches.flatMap((pr) => pr.pieces.map((l) => l.qte)),
    ...pieces.map((pr) => ligneDePieceSoumission(pr).qte),
  ];
  return {
    taches,
    premiere: taches[0] || b.problemes[0],
    nbPieces: Math.round(qtes.reduce((s, q) => s + Math.max(0, q || 0), 0) * 10) / 10, // 0,5 tube : au dixième (lib/quantites.js)
  };
}
function separerFactures(bons) {
  const moisCourant = cleMoisQuebec(new Date());
  const anciens = bons.filter((b) => b.statut === "TERMINE" && cleMoisQuebec(dateFacturation(b)) < moisCourant);
  return { recents: bons.filter((b) => !anciens.includes(b)), anciens };
}

// etats : { id: "PRET" | "TRAVAIL" } des bons prêts ou dont un chrono tourne
export default function ListeBonsClient({ bons, moisAnciens, filtreActuel, etats = {} }) {
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState(null); // { q, bons, tronque } — réponse du serveur pour la recherche q
  const [vue, setVue] = useState("tableau"); // "liste" | "tableau"
  const [filtre, setFiltre] = useState(ETAPES.includes(filtreActuel) ? filtreActuel : "TOUS");
  const moisCharges = useRef(new Map()); // cle du mois → promesse de ses bons

  const q = recherche.trim().toLowerCase();

  // Recherche : les bons déjà chargés sont filtrés tout de suite, puis le
  // serveur répond avec tout l'historique (mois passés compris).
  useEffect(() => {
    if (!q) return;
    let annule = false;
    const minuterie = setTimeout(() => {
      fetch(`/api/bons?recherche=${encodeURIComponent(q)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => { if (!annule) setResultats({ q, bons: d.bons, tronque: d.tronque }); })
        .catch(() => { if (!annule) setResultats({ q, bons: null }); });
    }, 300);
    return () => { annule = true; clearTimeout(minuterie); };
  }, [q]);

  function chargerMois(cle) {
    if (!moisCharges.current.has(cle)) {
      const promesse = fetch(`/api/bons?mois=${cle}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => d.bons);
      promesse.catch(() => moisCharges.current.delete(cle));
      moisCharges.current.set(cle, promesse);
    }
    return moisCharges.current.get(cle);
  }

  const serveur = q && resultats?.q === q ? resultats : null;
  const rechercheEnCours = !!q && !serveur;
  const bonsRecherches = !q ? bons : serveur?.bons || bons.filter((b) => correspondRecherche(q, b.numero, b.client.nom, b.clientNomAffiche));
  // Pendant une recherche, les mois passés trouvés arrivent avec les résultats
  const moisACharger = q ? [] : moisAnciens;
  const nombreACharger = moisACharger.reduce((s, m) => s + m.nombre, 0);
  const compte = (cle) => bonsRecherches.filter((b) => etape(b) === cle).length + (cle === "TERMINE" ? nombreACharger : 0);
  const bonsFiltres = filtre === "TOUS" ? bonsRecherches : bonsRecherches.filter((b) => etape(b) === filtre);
  const { recents, anciens } = separerFactures(bonsFiltres);
  const dossiersACharger = filtre === "TOUS" || filtre === "TERMINE" ? moisACharger : [];

  return (
    <div className="conteneur-page-large" style={{ padding: "12px 16px 90px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
      <div className="barre-liste" style={{ alignItems: "center" }}>
        <BoutonPlein href="/secretaire/nouveau" icone="plus">Nouveau bon</BoutonPlein>
        <BoutonPlein href="/secretaire/comptoir" icone="document">Facture comptoir</BoutonPlein>
        <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Numéro ou client…" label="Chercher un bon" />
        <div style={{ display: "flex", gap: 4, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 4, flexShrink: 0, marginLeft: "auto" }}>
          <BoutonVue actif={vue === "liste"} onClick={() => setVue("liste")} icone="listePlate">Liste</BoutonVue>
          <BoutonVue actif={vue === "tableau"} onClick={() => setVue("tableau")} icone="grille">Tableau</BoutonVue>
        </div>
      </div>

      {vue === "liste" && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, padding: 4, borderRadius: 12, background: "var(--surface)", border: "1px solid var(--border)", marginBottom: 14 }}>
          <FiltrePill actif={filtre === "TOUS"} onClick={() => setFiltre("TOUS")} label="Tous" nombre={bonsRecherches.length + nombreACharger} />
          {ETAPES.map((cle) => (
            <FiltrePill
              key={cle} actif={filtre === cle} onClick={() => setFiltre(cle)}
              label={infosEtape(cle).label} nombre={compte(cle)} couleur={infosEtape(cle).color}
            />
          ))}
        </div>
      )}

      {serveur?.tronque && (
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 10 }}>
          Seuls les {serveur.bons.length} bons les plus récents qui correspondent sont affichés — précise la recherche pour trouver un bon plus ancien.
        </p>
      )}

      {bons.length === 0 && moisAnciens.length === 0 ? (
        <EtatVide />
      ) : vue === "liste" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {regrouperParJour(recents, dateClassement).map((g) => (
            <section key={g.cle} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <EnTeteGroupe groupe={g} />
              {g.elements.map((b) => <CarteBon key={b.id} b={b} etat={etats[b.id]} />)}
            </section>
          ))}
          <DossiersParMois elements={anciens} obtenirDate={dateFacturation} ouvert={!!q} carte={(b) => <CarteBon key={b.id} b={b} etat={etats[b.id]} />} />
          <DossiersParMoisACharger mois={dossiersACharger} charger={chargerMois} carte={(b) => <CarteBon key={b.id} b={b} etat={etats[b.id]} />} />
          {bonsFiltres.length === 0 && dossiersACharger.length === 0 && (
            <p style={{ color: "var(--text-muted)", fontSize: 13, textAlign: "center", padding: 20 }}>
              {rechercheEnCours ? "Recherche dans tout l'historique…" : `Aucun bon ${q ? `ne correspond à "${recherche.trim()}"` : "dans cette catégorie"}.`}
            </p>
          )}
        </div>
      ) : (
        <TableauBons bons={bonsRecherches} ouvert={!!q} moisACharger={moisACharger} nombreACharger={nombreACharger} chargerMois={chargerMois} etats={etats} />
      )}
    </div>
  );
}

function TableauBons({ bons, ouvert, moisACharger, nombreACharger, chargerMois, etats }) {
  return (
    <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 8, alignItems: "flex-start" }}>
      {ETAPES.map((cle) => {
        const infos = infosEtape(cle);
        const bonsColonne = bons.filter((b) => etape(b) === cle);
        const { recents, anciens } = separerFactures(bonsColonne);
        const dossiersACharger = cle === "TERMINE" ? moisACharger : [];
        return (
          <div key={cle} style={{ flex: "1 1 0", minWidth: 170, background: `linear-gradient(180deg, ${infos.color}1f 0%, var(--surface) 90px)`, border: "1px solid var(--border)", borderTop: `4px solid ${infos.color}`, borderRadius: 16, padding: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 4px 10px", borderBottom: `2px solid ${infos.color}`, marginBottom: 10 }}>
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: infos.color }} />
              <span style={{ fontSize: 14, fontWeight: 800 }}>{infos.label}</span>
              <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: infos.color, background: `${infos.color}22`, borderRadius: 999, padding: "2px 9px" }}>
                {bonsColonne.length + (cle === "TERMINE" ? nombreACharger : 0)}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {regrouperParJour(recents, dateClassement).map((g) => (
                <div key={g.cle} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <EnTeteGroupe groupe={g} compact />
                  {g.elements.map((b) => <CarteBonCompacte key={b.id} b={b} etat={etats[b.id]} />)}
                </div>
              ))}
              <DossiersParMois elements={anciens} obtenirDate={dateFacturation} ouvert={ouvert} compact carte={(b) => <CarteBonCompacte key={b.id} b={b} etat={etats[b.id]} />} />
              <DossiersParMoisACharger mois={dossiersACharger} charger={chargerMois} compact carte={(b) => <CarteBonCompacte key={b.id} b={b} etat={etats[b.id]} />} />
              {bonsColonne.length === 0 && dossiersACharger.length === 0 && (
                <p style={{ fontSize: 11, color: "var(--text-muted)", fontStyle: "italic", textAlign: "center", padding: "10px 0" }}>
                  {cle === "PLANIFIE" ? "Aucun bon à venir" : "Vide"}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// « Prêt » (à remettre au client) ou « Au travail » (un chrono tourne)
function EtatDuMoment({ etat }) {
  if (!etat) return null;
  const pret = etat === "PRET";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700, color: pret ? "var(--success)" : "var(--bleu)" }}>
      <Icone nom={pret ? "crochet" : "outils"} taille={13} />{pret ? "Prêt" : "Au travail"}
    </span>
  );
}

function CarteBonCompacte({ b, etat }) {
  const infos = infosEtape(etape(b));
  const { taches, premiere } = contenuBon(b);
  return (
    <Link href={`/bons/${b.id}`} className="carte-bon" style={{ textDecoration: "none", color: "inherit" }}>
      <div style={{ position: "relative", overflow: "hidden", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: "9px 10px 9px 14px" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: infos.color }} />
        <BanderoleBo bon={b} compact style={{ marginBottom: 6 }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{b.comptoir ? "🧾 " : ""}#{b.numero}</span>
          <EtatDuMoment etat={etat} />
          {b.datePrevue && <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12, color: "var(--text-muted)" }}><Icone nom="horloge" taille={13} /> {heureQuebec(b.datePrevue)}</span>}
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.client.nom}</div>
        {premiere && (
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {premiere.description}{taches.length > 1 ? ` (+${taches.length - 1})` : ""}
          </div>
        )}
        {b.datePrevue && cleJourQuebec(b.datePrevue) !== cleJourQuebec(b.creeLe) && (
          <div style={{ fontSize: 10.5, color: "var(--text-muted)", marginTop: 3 }}>Créé le {dateCourteQuebec(b.creeLe)}</div>
        )}
      </div>
    </Link>
  );
}

function CarteBon({ b, etat }) {
  const infos = infosEtape(etape(b));
  const date = new Date(dateClassement(b));
  const { taches, premiere, nbPieces } = contenuBon(b);
  return (
    <Link href={`/bons/${b.id}`} className="carte-bon" style={{ textDecoration: "none", color: "inherit" }}>
      <div style={{ position: "relative", overflow: "hidden", display: "flex", gap: 12, alignItems: "stretch", background: `linear-gradient(100deg, ${infos.color}14 0%, var(--surface) 34%)`, border: "1px solid var(--border)", borderRadius: 16, padding: "12px 12px 12px 16px" }}>
        <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: infos.color }} />
        <PastilleDate date={date} couleur={infos.color} heure={b.datePrevue ? heureQuebec(b.datePrevue) : null} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{b.comptoir ? "🧾 Comptoir " : ""}#{b.numero}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <EtatDuMoment etat={etat} />
              <Pastille couleur={infos.color} fond={`${infos.color}22`}>{infos.label}</Pastille>
            </span>
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.client.nom}</div>
          {premiere && (
            <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {premiere.description}
            </div>
          )}
          <BanderoleBo bon={b} compact style={{ marginTop: 6 }} />
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
            {taches.length} tâche{taches.length !== 1 ? "s" : ""} · {String(nbPieces).replace(".", ",")} pièce{nbPieces >= 2 ? "s" : ""} · Créé le {dateCourteQuebec(b.creeLe)}
          </div>
        </div>
      </div>
    </Link>
  );
}

// Petit bloc calendrier : jour de la semaine, numéro, mois (et heure prévue)
function PastilleDate({ date, couleur, heure }) {
  const partie = (options) => date.toLocaleDateString("fr-CA", { timeZone: "America/Toronto", ...options }).replace(".", "");
  return (
    <div style={{ width: 54, flexShrink: 0, borderRadius: 12, background: `${couleur}1a`, border: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4px 0" }}>
      <span style={{ fontSize: 9.5, fontWeight: 700, textTransform: "uppercase", color: couleur }}>{partie({ weekday: "short" })}</span>
      <span style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.1 }}>{partie({ day: "numeric" })}</span>
      <span style={{ fontSize: 9.5, textTransform: "uppercase", color: "var(--text-muted)" }}>{partie({ month: "short" })}</span>
      {heure && <span style={{ fontSize: 9.5, color: "var(--text-muted)", marginTop: 1 }}>{heure}</span>}
    </div>
  );
}

// Titre d'une journée — les jours à venir sont marqués pour distinguer les
// bons planifiés d'avance.
function EnTeteGroupe({ groupe, compact }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: compact ? 2 : 8, padding: "0 2px" }}>
      <span style={{ fontSize: compact ? 10.5 : 12, fontWeight: 700, color: groupe.aVenir ? PLANIFIE.color : "var(--text-muted)", textTransform: compact ? "none" : "uppercase", letterSpacing: compact ? 0 : 0.4 }}>
        {groupe.aVenir ? "📅 " : ""}{groupe.libelle}
      </span>
      <span style={{ fontSize: 10.5, color: "var(--text-muted)" }}>({groupe.elements.length})</span>
      <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
    </div>
  );
}

function BoutonVue({ actif, onClick, icone, children }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, padding: "7px 12px", borderRadius: 9, border: "none", cursor: "pointer",
        background: actif ? FOND_MARQUE : "transparent", color: actif ? "#fff" : "var(--text-muted)",
      }}
    >
      <Icone nom={icone} taille={15} />
      {children}
    </button>
  );
}

function EtatVide() {
  return (
    <div style={{ textAlign: "center", padding: "30px 16px", background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16 }}>
      <span style={{ display: "inline-flex", width: 52, height: 52, borderRadius: 14, background: FOND_MARQUE, alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
        <Icone nom="outils" taille={26} couleur="#fff" />
      </span>
      <p style={{ fontSize: 14, color: "var(--text-muted)", marginBottom: 14 }}>Pas encore de bon de commande.</p>
      <BoutonPlein href="/secretaire/nouveau">Créer le premier</BoutonPlein>
    </div>
  );
}

function FiltrePill({ actif, onClick, label, nombre, couleur }) {
  return (
    <button
      onClick={onClick}
      style={{
        flex: "1 1 auto", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
        fontSize: 13, fontWeight: 700, padding: "8px 10px", borderRadius: 9, whiteSpace: "nowrap", cursor: "pointer", border: "none",
        background: actif ? FOND_MARQUE : "transparent",
        color: actif ? "#fff" : "var(--text-muted)",
      }}
    >
      {couleur && <span style={{ width: 7, height: 7, borderRadius: "50%", background: actif ? "#fff" : couleur }} />}
      {label}
      <span style={{ fontSize: 11.5, fontWeight: 700, padding: "1px 7px", borderRadius: 999, background: actif ? "rgba(255,255,255,0.22)" : "var(--surface-alt)" }}>{nombre}</span>
    </button>
  );
}
