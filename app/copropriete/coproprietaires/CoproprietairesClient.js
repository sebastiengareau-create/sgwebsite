"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import { BoutonPlein, Pastille } from "../../components/StyleSection";
import { correspondRecherche } from "@/lib/recherche";
import { pourcent, libelleUnite, quotePartParBatiment } from "@/lib/coproprieteCalculs";
import { NavCopro, Formulaire, Recherche, CarteListe, Vide, ChoixPuces, champsAdresse } from "../ui";
import { PastilleMobilite } from "../occupants";

// Par blocs ; l'adresse postale au format de l'appli (champsAdresse)
export const champsCoproprietaire = [
  { nom: "nom", label: "Nom (ou raison sociale)", pleineLargeur: true, groupe: "Copropriétaire" },
  { nom: "telephone", label: "Téléphone", typeHtml: "tel" },
  { nom: "telephone2", label: "Autre téléphone", typeHtml: "tel" },
  { nom: "courriel", label: "Courriel", typeHtml: "email", pleineLargeur: true },
  { nom: "avisCourriel", label: "Reçoit par courriel le suivi de ses demandes", type: "case", defaut: true },
  { nom: "clesMagnetiques", label: "Clé(s) magnétique(s) — numéros", placeholder: "ex. 04512, 04513", pleineLargeur: true },
  ...champsAdresse({ adresse: "adressePostale", groupe: "Adresse postale (si n'habite pas l'unité)" }),
  { nom: "contactUrgenceNom", label: "Nom", groupe: "Contact d'urgence" },
  { nom: "contactUrgenceLien", label: "Lien (conjoint, fille…)" },
  { nom: "contactUrgenceTel", label: "Téléphone", typeHtml: "tel" },
  { nom: "mobiliteReduite", label: "♿ Mobilité réduite : a besoin d'aide pour évacuer", type: "case", groupe: "Évacuation" },
  { nom: "besoinsParticuliers", label: "Précisions pour l'évacuation (fauteuil roulant, malentendant, oxygène…)", pleineLargeur: true },
  { nom: "notes", label: "Notes", type: "long", lignes: 2, groupe: "Notes" },
];

// Anciens : ont vendu toutes leurs fractions ; un copropriétaire qui n'est
// pas encore relié à une unité reste avec les actuels
const FILTRES = [
  { code: "ACTUELS", label: "Actuels" },
  { code: "ANCIENS", label: "Anciens" },
  { code: "TOUS", label: "Tous" },
];
const estAncien = (c) => c.proprietes.length === 0 && (c._count?.proprietes || 0) > 0;
const dansFiltre = (filtre) => (c) => filtre === "TOUS" || (filtre === "ANCIENS") === estAncien(c);

// Quote-part détenue, bâtiment par bâtiment (100 % dans chaque bâtiment) :
// un seul chiffre s'il n'en a que dans un, sinon une ligne par bâtiment
export function QuotePartDetenue({ proprietes, grand = true }) {
  const groupes = quotePartParBatiment(proprietes);
  if (groupes.length === 0) return null;
  if (groupes.length === 1) {
    const g = groupes[0];
    return (
      <>
        <div style={{ fontSize: grand ? 15 : 13.5, fontWeight: 800 }}>{pourcent(g.quotePart)}</div>
        <div style={{ color: "var(--text-muted)" }}>{g.fractions} fraction{g.fractions > 1 ? "s" : ""}</div>
      </>
    );
  }
  return groupes.map((g) => (
    <div key={g.batimentId || "sans"} style={{ whiteSpace: "nowrap" }}>
      <strong style={{ fontSize: 13.5 }}>{pourcent(g.quotePart)}</strong>
      <span style={{ color: "var(--text-muted)" }}> · {g.nom || "Sans bâtiment"}</span>
    </div>
  ));
}

export default function CoproprietairesClient({ coproprietaires, plusieurs = false }) {
  const router = useRouter();
  const [formulaire, setFormulaire] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("ACTUELS");
  const q = recherche.trim().toLowerCase();
  const trouves = coproprietaires.filter((c) => !q || correspondRecherche(q, c.nom, c.courriel, c.telephone, c.clesMagnetiques, ...c.proprietes.flatMap((p) => [p.unite.numero, p.unite.batiment?.nom])));
  const affiches = trouves.filter(dansFiltre(filtre));
  const ailleurs = trouves.length - affiches.length;
  const nombre = { ACTUELS: coproprietaires.filter((c) => !estAncien(c)).length, ANCIENS: coproprietaires.filter(estAncien).length, TOUS: coproprietaires.length };
  return (
    <div className="conteneur-page">
      <BandeauCopro icone="👥" titre="Copropriétaires" sousTitre="Coordonnées, fractions détenues, quote-part et accès au portail." />
      <NavCopro actif="/copropriete/coproprietaires" />
      <div style={{ marginBottom: 14 }}>
        <BoutonPlein icone={formulaire ? null : "plus"} onClick={() => setFormulaire((v) => !v)}>{formulaire ? "Annuler" : "Nouveau copropriétaire"}</BoutonPlein>
      </div>
      {formulaire && <Formulaire champs={champsCoproprietaire} initial={{ avisCourriel: true }} url="/api/copropriete/coproprietaires" bouton="Ajouter" onFini={(d) => router.push(`/copropriete/coproprietaires/${d.id}`)} />}
      <Recherche valeur={recherche} onChange={setRecherche} placeholder="Nom, courriel, téléphone, unité, clé magnétique…" />
      {nombre.ANCIENS > 0 && <ChoixPuces label="Copropriétaires à afficher" options={FILTRES.map((f) => ({ ...f, nombre: nombre[f.code] }))} valeur={filtre} onChange={setFiltre} />}
      {q && ailleurs > 0 && (
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
          {ailleurs} autre{ailleurs > 1 ? "s" : ""} correspond{ailleurs > 1 ? "ent" : ""} à la recherche — <button type="button" onClick={() => setFiltre("TOUS")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: "var(--accent)" }}>voir tous</button>
        </p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {affiches.map((c) => {
          const actif = c.proprietes.length > 0;
          return (
            <CarteListe
              key={c.id} href={`/copropriete/coproprietaires/${c.id}`} couleur={actif ? "var(--success)" : "var(--border)"}
              titre={c.nom}
              sousTitre={[c.telephone, c.courriel].filter(Boolean).join(" · ") || "Aucune coordonnée"}
              bas={<>
                {c.proprietes.map((p) => <Pastille key={p.unite.id} couleur="var(--bleu)" fond="var(--bleu-fond)">{libelleUnite(p.unite, plusieurs)}{p.partDetenue < 100 ? ` (${pourcent(p.partDetenue, 0)})` : ""}</Pastille>)}
                {actif && c.mobiliteReduite && <PastilleMobilite />}
                {estAncien(c) && <Pastille couleur="var(--text-muted)" fond="var(--surface-alt)">Ancien copropriétaire</Pastille>}
                {!actif && !estAncien(c) && <Pastille couleur="var(--avertissement)" fond="var(--avertissement-fond)">Aucune unité inscrite</Pastille>}
                {c.portail && <Pastille couleur="var(--success)" fond="var(--success-fond)">🌐 Portail</Pastille>}
              </>}
              droite={actif && <QuotePartDetenue proprietes={c.proprietes} />}
            />
          );
        })}
        {affiches.length === 0 && <Vide>{q ? "Aucun copropriétaire ne correspond à la recherche." : filtre === "ANCIENS" ? "Aucun ancien copropriétaire." : "Aucun copropriétaire."}</Vide>}
      </div>
    </div>
  );
}
