"use client";

// Copropriété → Assemblées : nouvelle assemblée (annuelle ou extraordinaire,
// avec l'ordre du jour de départ), puis les prochaines et les passées.

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import { TEINTES, BoutonPlein } from "../../components/StyleSection";
import { Panneau } from "../../immobilier/ui";
import { TYPES_ASSEMBLEE, STATUTS_ASSEMBLEE, heureLisible } from "@/lib/assembleesCalculs";
import { libelle } from "@/lib/coproprieteCalculs";
import { NavCopro, Retour, Erreur, useApi, champStyle, labelStyle, ChoixPuces, CarteListe, PastilleCode, Vide } from "../ui";
import { FeuilletDate, quand, couleurStatut, PucesAFaire } from "./ui";

const TEINTE_COPRO = { couleur: "var(--copro)", fond: "var(--copro-fond)" };
const s = (n) => (n > 1 ? "s" : "");

export default function AssembleesClient({ assemblees, batiments, nbUnites }) {
  const [nouvelle, setNouvelle] = useState(assemblees.length === 0 && nbUnites > 0);
  const aVenir = assemblees.filter((a) => a.reste >= 0 && a.statut !== "TENUE" && a.statut !== "ANNULEE");
  const passees = assemblees.filter((a) => !aVenir.includes(a));
  const urgentes = aVenir.filter((a) => a.aFaire.some((x) => x.niveau <= 1)).length + passees.filter((a) => a.aFaire.some((x) => x.niveau <= 1)).length;

  return (
    <div className="conteneur-page">
      <Retour href="/copropriete">Tableau de bord</Retour>
      <BandeauCopro icone="🗳️" titre="Assemblées des copropriétaires" sousTitre="Ordre du jour, avis de convocation avec procuration, registre des présences, votes selon les quotes-parts et procès-verbal." />
      <NavCopro actif="/copropriete/assemblees" />

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ fontSize: 13.5, color: "var(--text-muted)" }}>
          {assemblees.length === 0 ? "Aucune assemblée pour le moment." : `${aVenir.length} à venir · ${passees.length} passée${s(passees.length)}${urgentes ? ` · ${urgentes} demande${s(urgentes)} une action` : ""}`}
        </div>
        {!nouvelle && nbUnites > 0 && <BoutonPlein onClick={() => setNouvelle(true)}>Nouvelle assemblée</BoutonPlein>}
      </div>

      {nbUnites === 0 && (
        <Panneau icone="drapeau" teinte={TEINTE_COPRO} titre="Pour commencer">
          <Vide>Inscris d'abord les unités et leurs quotes-parts (Unités) : chaque copropriétaire vote selon la quote-part de son unité.</Vide>
        </Panneau>
      )}
      {nouvelle && <NouvelleAssemblee batiments={batiments} onFermer={assemblees.length ? () => setNouvelle(false) : null} />}

      {aVenir.length > 0 && (
        <Panneau icone="calendrier" teinte={TEINTE_COPRO} titre="À venir" sousTitre="La plus proche d'abord">
          <div style={{ display: "grid", gap: 10 }}>{aVenir.map((a) => <CarteAssemblee key={a.id} a={a} />)}</div>
        </Panneau>
      )}
      {passees.length > 0 && (
        <Panneau icone="livre" teinte={TEINTES.neutre} titre="Passées et annulées" sousTitre="Procès-verbaux rangés dans Documents, visibles au portail des copropriétaires">
          <div style={{ display: "grid", gap: 10 }}>{passees.map((a) => <CarteAssemblee key={a.id} a={a} />)}</div>
        </Panneau>
      )}
    </div>
  );
}

function CarteAssemblee({ a }) {
  const fini = a.statut === "TENUE" || a.statut === "ANNULEE";
  return (
    <CarteListe
      href={`/copropriete/assemblees/${a.id}`} couleur={couleurStatut(a.statut)}
      image={<FeuilletDate date={a.date} pale={fini} couleur={a.statut === "ANNULEE" ? "var(--text-muted)" : undefined} />}
      titre={a.titre}
      sousTitre={[libelle(TYPES_ASSEMBLEE, a.type), a.heure && heureLisible(a.heure), a.lieu, a.batiment ? a.batiment.nom : null].filter(Boolean).join(" · ")}
      droite={
        <div style={{ display: "grid", gap: 4, justifyItems: "end" }}>
          <PastilleCode liste={STATUTS_ASSEMBLEE} code={a.statut} />
          {!fini && <span style={{ fontWeight: 700, color: a.reste <= 10 ? "var(--avertissement)" : "var(--text-muted)" }}>{quand(a.reste)}</span>}
        </div>
      }
      bas={
        <>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{a.nbPoints} point{s(a.nbPoints)} à l'ordre du jour{a.nbVotes ? ` · ${a.nbVotes} vote${s(a.nbVotes)}` : ""}</span>
          <PucesAFaire items={a.aFaire} />
        </>
      }
    />
  );
}

// Date par défaut : dans 5 semaines (le temps de convoquer), un jour de semaine
function dateParDefaut() {
  const d = new Date(Date.now() + 35 * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(d);
}

function NouvelleAssemblee({ batiments, onFermer }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const [v, setV] = useState({ type: "ANNUELLE", titre: "", date: dateParDefaut(), heure: "19:00", lieu: "", batimentId: "" });
  const maj = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const annee = (v.date || "").slice(0, 4);
  const titreAuto = `${libelle(TYPES_ASSEMBLEE, v.type)}${annee ? ` ${annee}` : ""}`;

  async function creer(e) {
    e.preventDefault();
    const d = await appeler("/api/copropriete/assemblees", "POST", v);
    if (d?.id) router.push(`/copropriete/assemblees/${d.id}`);
  }

  return (
    <Panneau icone="plus" teinte={TEINTE_COPRO} titre="Nouvelle assemblée" sousTitre={v.type === "ANNUELLE" ? "L'ordre du jour habituel d'une assemblée annuelle est préparé : à ajuster ensuite" : "Un ordre du jour court est préparé, avec la proposition à voter"}>
      <form onSubmit={creer}>
        <ChoixPuces label="Type d'assemblée" options={TYPES_ASSEMBLEE.map((t) => ({ code: t.code, label: t.label }))} valeur={v.type} onChange={(type) => setV({ ...v, type })} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: "0 10px" }}>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelStyle} htmlFor="ag-titre">Titre</label>
            <input id="ag-titre" style={champStyle} value={v.titre} onChange={maj("titre")} placeholder={titreAuto} maxLength={200} />
          </div>
          <div>
            <label style={labelStyle} htmlFor="ag-date">Date</label>
            <input id="ag-date" type="date" style={champStyle} value={v.date} onChange={maj("date")} required />
          </div>
          <div>
            <label style={labelStyle} htmlFor="ag-heure">Heure</label>
            <input id="ag-heure" type="time" style={champStyle} value={v.heure} onChange={maj("heure")} />
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <label style={labelStyle} htmlFor="ag-lieu">Lieu</label>
            <input id="ag-lieu" style={champStyle} value={v.lieu} onChange={maj("lieu")} placeholder="Salle commune, adresse, ou visioconférence (lien envoyé avec l'avis)" maxLength={300} />
          </div>
          {batiments.length > 1 && (
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle} htmlFor="ag-bat">Copropriétaires convoqués</label>
              <select id="ag-bat" style={champStyle} value={v.batimentId} onChange={maj("batimentId")}>
                <option value="">Toute la copropriété (tous les bâtiments)</option>
                {batiments.map((b) => <option key={b.id} value={b.id}>Bâtiment {b.nom} seulement</option>)}
              </select>
            </div>
          )}
        </div>
        <Erreur texte={erreur} />
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button type="submit" disabled={enCours} style={{ padding: "10px 16px", borderRadius: 12, fontSize: 14, fontWeight: 700 }}>{enCours ? "Création…" : "Créer l'assemblée"}</button>
          {onFermer && <button type="button" onClick={onFermer} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>Annuler</button>}
        </div>
      </form>
    </Panneau>
  );
}
