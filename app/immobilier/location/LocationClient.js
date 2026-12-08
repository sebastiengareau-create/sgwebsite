"use client";

// À louer : les logements à relouer (vacants, ou dont le locataire part) et
// leurs annonces, avec les demandes des candidats. Serveur : lib/relocation.js.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BandeauImmo from "@/app/immobilier/BandeauImmo";
import { TEINTES } from "../../components/StyleSection";
import { ChoixPuces } from "../../copropriete/ui";
import { argent, nomLogement, nomsLocataires } from "@/lib/immobilierCalculs";
import { STATUTS_ANNONCE, raisonALouer, disponibiliteLisible, resumeCandidats } from "@/lib/relocationCalculs";
import { NavImmo, Panneau, Vide, useApi, Erreur, TEINTE_IMMO } from "../ui";

const petitBouton = { padding: "7px 12px", borderRadius: 10, border: "none", background: "var(--immo-fort)", color: "#fff", fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" };
const statut = (code) => STATUTS_ANNONCE.find((s) => s.code === code) || STATUTS_ANNONCE[0];
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

export default function LocationClient({ aLouer, annonces, logementInitial }) {
  const enCours = annonces.filter((a) => ["BROUILLON", "PUBLIEE"].includes(a.statut));
  const [vue, setVue] = useState(enCours.length > 0 || annonces.length === 0 ? "EN_COURS" : "TOUTES");
  const vues = [
    { code: "EN_COURS", label: "En cours", nombre: enCours.length },
    { code: "LOUEE", label: "Louées", nombre: annonces.filter((a) => a.statut === "LOUEE").length },
    { code: "RETIREE", label: "Retirées", nombre: annonces.filter((a) => a.statut === "RETIREE").length },
    { code: "TOUTES", label: "Toutes", nombre: annonces.length },
  ];
  const visibles = annonces.filter((a) => vue === "TOUTES" || (vue === "EN_COURS" ? ["BROUILLON", "PUBLIEE"].includes(a.statut) : a.statut === vue));
  const nouvelles = enCours.reduce((s, a) => s + resumeCandidats(a.candidats).aTraiter, 0);

  return (
    <div className="conteneur-page">
      <BandeauImmo icone="📌" titre="À louer" sousTitre="Logements libres ou dont le locataire part : annonce en ligne, demandes des candidats, visites et bail en un clic." />
      <NavImmo actif="/immobilier/location" />
      <Aide />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 440px), 1fr))", gap: 16, alignItems: "start" }}>
        <Panneau titre="Logements à relouer" icone="epingle" teinte={TEINTE_IMMO} style={{ minWidth: 0 }} sousTitre={aLouer.length ? `${pluriel(aLouer.length, "logement", "logements")} sans annonce` : null}>
          {aLouer.length === 0
            ? <Vide>Aucun logement libre ni locataire qui part sans annonce. Un logement apparaît ici quand il est vacant ou que son locataire répond « Quitte » à l'avis de modification.</Vide>
            : aLouer.map((x) => <LigneALouer key={x.logement.id} x={x} enEvidence={x.logement.id === logementInitial} />)}
        </Panneau>
        <Panneau
          titre="Annonces" icone="globe" teinte={TEINTES.bleu} style={{ minWidth: 0 }}
          sousTitre={nouvelles > 0 ? `${pluriel(nouvelles, "nouvelle demande", "nouvelles demandes")} à traiter` : null}
        >
          {annonces.length > 0 && <ChoixPuces options={vues} valeur={vue} onChange={setVue} label="Annonces à montrer" />}
          {visibles.length === 0
            ? <Vide>{annonces.length === 0 ? "Aucune annonce pour l'instant : crée celle d'un logement à relouer." : "Aucune annonce ici."}</Vide>
            : <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>{visibles.map((a) => <CarteAnnonce key={a.id} a={a} />)}</div>}
        </Panneau>
      </div>
    </div>
  );
}

function Aide() {
  return (
    <details style={{ marginBottom: 12, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "10px 14px", fontSize: 13, lineHeight: 1.5 }}>
      <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--accent-ombre)" }}>Comment ça marche ?</summary>
      <ol style={{ margin: "8px 0 2px", paddingLeft: 18, color: "var(--text-muted)" }}>
        <li><strong>Annonce</strong> : préremplie d'après le logement et son dernier bail (loyer visé, services, animaux) ; ajoute des photos et publie-la. Son lien se partage partout — Marketplace, Kijiji, courriel, affiche avec code QR.</li>
        <li><strong>Demandes</strong> : les candidats remplissent la page de l'annonce ; chaque demande arrive dans la cloche et ici. Le candidat reçoit un accusé de réception par courriel.</li>
        <li><strong>Visites</strong> : note la date et l'heure, et confirme-la au candidat par courriel d'un clic.</li>
        <li><strong>Bail</strong> : « Retenir » crée le locataire et le bail — services de l'annonce, loyer le plus bas des 12 derniers mois (section G) calculé — puis prépare le bail officiel depuis sa fiche.</li>
      </ol>
      <p style={{ margin: "8px 0 2px", color: "var(--text-muted)" }}>
        À savoir : le locateur ne peut exiger ni dépôt (sauf le premier mois de loyer), ni numéro d'assurance sociale ; la vérification de crédit se fait seulement avec le consentement écrit du candidat — la page le demande. Les demandes des candidats non retenus s'effacent d'un clic une fois le logement loué.
      </p>
    </details>
  );
}

function LigneALouer({ x, enEvidence }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const l = x.logement;
  useEffect(() => {
    if (enEvidence) document.getElementById(`a-louer-${l.id}`)?.scrollIntoView({ block: "center" });
  }, [enEvidence, l.id]);
  async function creer() {
    const r = await appeler("/api/immobilier/annonces", "POST", { logementId: l.id });
    if (r?.id) router.push(`/immobilier/location/${r.id}`);
  }
  return (
    <div id={`a-louer-${l.id}`} style={{ display: "flex", gap: 12, alignItems: "center", padding: "11px 10px", margin: "0 -10px", borderTop: "1px solid var(--border)", borderRadius: enEvidence ? 12 : 0, background: enEvidence ? "var(--immo-fond)" : "transparent", outline: enEvidence ? "2px solid var(--immo-fort)" : "none" }}>
      <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 11, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 19, flexShrink: 0, background: x.raison === "VACANT" ? "var(--immo-fond)" : "color-mix(in srgb, #D98A2B 14%, transparent)" }}>{x.raison === "VACANT" ? "🔑" : "📦"}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Link href={`/immobilier/logements/${l.id}`} style={{ fontWeight: 800, fontSize: 14.5, color: "var(--text)", textDecoration: "none" }}>{nomLogement(l)}{l.pieces ? ` · ${l.pieces}` : ""}</Link>
        <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
          {l.immeuble.nom} · {raisonALouer(x)}{x.bail ? ` (${nomsLocataires(x.bail)})` : ""} · {disponibiliteLisible(x.libreLe)}
        </div>
        {(l.loyerVise || x.bail?.loyer) && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>{l.loyerVise ? `Loyer visé ${argent(l.loyerVise)}` : `Loyer actuel ${argent(x.bail.loyer)}`}</div>}
        <Erreur texte={erreur} />
      </div>
      <button type="button" onClick={creer} disabled={enCours} style={petitBouton}>{enCours ? "…" : "📝 Créer l'annonce"}</button>
    </div>
  );
}

function CarteAnnonce({ a }) {
  const s = statut(a.statut);
  const r = resumeCandidats(a.candidats);
  const photo = a.photos[0];
  return (
    <Link href={`/immobilier/location/${a.id}`} style={{ textDecoration: "none", color: "inherit", display: "block" }}>
      <div className="carte-lien" style={{ display: "flex", gap: 12, alignItems: "stretch", background: "var(--surface)", border: "1px solid var(--border)", borderLeft: `4px solid ${s.couleur}`, borderRadius: 14, padding: 10 }}>
        <div style={{ width: 84, minHeight: 64, borderRadius: 10, flexShrink: 0, overflow: "hidden", background: "linear-gradient(135deg, var(--immo-fond), color-mix(in srgb, var(--immo-fort) 22%, transparent))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26 }}>
          {photo
            ? <img src={`/api/immobilier/annonces/${a.id}/photos/${photo.id}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : <span aria-hidden="true">🏠</span>}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "baseline", justifyContent: "space-between" }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.titre}</div>
            <span style={{ fontSize: 11.5, fontWeight: 800, color: s.couleur, whiteSpace: "nowrap" }}>● {s.label}</span>
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>{a.logement.immeuble.nom} · {nomLogement(a.logement)}</div>
          <div style={{ fontSize: 12.5, marginTop: 4, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <strong>{argent(a.loyer)} / mois</strong>
            {a.statut !== "LOUEE" && <span style={{ color: "var(--text-muted)" }}>{disponibiliteLisible(a.disponibleLe)}</span>}
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            <Puce>{r.total === 0 ? "Aucune demande" : pluriel(r.total, "demande", "demandes")}</Puce>
            {r.aTraiter > 0 && <Puce couleur="#3b7bd8">🆕 {pluriel(r.aTraiter, "nouvelle", "nouvelles")}</Puce>}
            {r.visites > 0 && <Puce couleur="#D98A2B">🗓️ {pluriel(r.visites, "visite", "visites")}</Puce>}
            {a.statut === "LOUEE" && <Puce couleur="#6FA96B">✅ Bail créé</Puce>}
          </div>
        </div>
      </div>
    </Link>
  );
}

function Puce({ children, couleur = "var(--text-muted)" }) {
  return <span style={{ fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, color: couleur, background: `color-mix(in srgb, ${couleur} 12%, transparent)` }}>{children}</span>;
}
