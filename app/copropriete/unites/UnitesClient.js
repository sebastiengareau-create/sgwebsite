"use client";

import { avecRappels } from "@/lib/memosCalculs";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import { BoutonPlein } from "../../components/StyleSection";
import { correspondRecherche } from "@/lib/recherche";
import PhotoBatiment from "../../components/PhotoBatiment";
import { adresseComplete } from "@/lib/photoBatiment";
import { adresseComplete as adresseLisible } from "@/lib/adresse";
import { FacadeIllustree } from "../../components/RueIllustree";
import { PlanEtages, LegendePlan, COULEURS_PLAN } from "../PlanUnites";
import { etatUnite, ETATS_UNITE, batimentsPourRue } from "@/lib/coproprieteVisuel";
import {
  TYPES_UNITE, TYPES_ESPACE, MODES_ESPACE, argent, pourcent, libelle, trouver, nomsProprietaires, nomUnite, libelleUnite, seulGroupe,
} from "@/lib/coproprieteCalculs";
import {
  NavCopro, Section, Formulaire, Onglets, ChoixPuces, Recherche, Vide, BoutonTexte, BoutonSupprimer, Tableau, cellule, celluleDroite, valeursDe, champsAdresse,
} from "../ui";

// Fiche de l'unité, par blocs (ChampsFormulaire : groupe)
export const champsUnite = (batiments) => [
  ...(batiments.length > 0 ? [{ nom: "batimentId", label: "Bâtiment", type: "choix", vide: "—", options: batiments.map((b) => ({ code: b.id, label: b.nom })), pleineLargeur: true, groupe: "Unité" }] : []),
  { nom: "numero", label: "Numéro d'unité", groupe: "Unité" },
  { nom: "type", label: "Type", type: "choix", options: TYPES_UNITE, defaut: "LOGEMENT" },
  { nom: "etage", label: "Étage" },
  { nom: "superficie", label: "Superficie (pi²)", type: "nombre" },
  { nom: "quotePart", label: "Quote-part (%)", type: "nombre", placeholder: "ex. 2,345", groupe: "Quote-part et cadastre" },
  { nom: "numeroLot", label: "Numéro de lot (cadastre)" },
  { nom: "notes", label: "Notes", type: "long", lignes: 2, groupe: "Notes" },
];

export const champsEspace = (batiments, unites) => [
  { nom: "type", label: "Type", type: "choix", options: TYPES_ESPACE, defaut: "STATIONNEMENT" },
  { nom: "numero", label: "Numéro" },
  { nom: "uniteId", label: "Attribué à l'unité", type: "choix", vide: "— libre —", options: unites.map((u) => ({ code: u.id, label: nomUnite(u) })) },
  { nom: "mode", label: "Statut", type: "choix", options: MODES_ESPACE, defaut: "USAGE_RESTREINT" },
  { nom: "fraisMensuel", label: "Frais mensuels ($)", type: "argent" },
  { nom: "emplacement", label: "Emplacement", placeholder: "Garage P1, casier B…" },
  ...(batiments.length > 0 ? [{ nom: "batimentId", label: "Bâtiment", type: "choix", vide: "—", options: batiments.map((b) => ({ code: b.id, label: b.nom })) }] : []),
  { nom: "notes", label: "Notes", type: "long", lignes: 2 },
];

// Par blocs ; l'adresse au format de l'appli (champsAdresse)
export const champsBatiment = [
  { nom: "nom", label: "Nom", placeholder: "Bâtiment A, Phase 1…", groupe: "Bâtiment" },
  { nom: "nbEtages", label: "Nombre d'étages", type: "nombre" },
  { nom: "anneeConstruction", label: "Année de construction", type: "nombre" },
  { nom: "entrepreneur", label: "Entrepreneur (construit par)", placeholder: "Construction ABC inc." },
  ...champsAdresse({ groupe: "Adresse" }),
  { nom: "notes", label: "Notes", type: "long", lignes: 2, groupe: "Notes" },
];

const ONGLETS = [
  { code: "UNITES", label: "Unités" },
  { code: "ESPACES", label: "Stationnements et rangements" },
  { code: "BATIMENTS", label: "Bâtiments" },
];

export default function UnitesClient({ unites, batiments, espaces, soldes, retards = {}, vueRue, demandesDe = {}, visuel, ongletInitial, rappelsFen = {} }) {
  const [onglet, setOnglet] = useState(ONGLETS.some((o) => o.code === ongletInitial) ? ongletInitial : "UNITES");
  return (
    <div className="conteneur-page">
      <BandeauCopro icone="🏠" titre="Unités" sousTitre="Parties privatives, quotes-parts, stationnements, rangements et bâtiments." />
      <NavCopro actif="/copropriete/unites" />
      <Onglets options={ONGLETS} valeur={onglet} onChange={setOnglet} />
      {onglet === "UNITES" && <ListeUnites unites={unites} batiments={batiments} soldes={soldes} retards={retards} demandesDe={demandesDe} rappelsFen={rappelsFen} />}
      {onglet === "ESPACES" && <ListeEspaces espaces={espaces} batiments={batiments} unites={unites} />}
      {onglet === "BATIMENTS" && <ListeBatiments batiments={batiments} vueRue={vueRue} unites={unites} retards={retards} demandesDe={demandesDe} visuel={visuel} rappelsFen={rappelsFen} />}
    </div>
  );
}

// Vue de la liste des unités, retenue sur cet appareil
const VUES_UNITES = [{ code: "PLAN", label: "🗺️ Plan par étages" }, { code: "TABLEAU", label: "☰ Tableau" }];
const CLE_VUE = "copro-vue-unites";

function ListeUnites({ unites, batiments, soldes, retards = {}, demandesDe = {}, rappelsFen = {} }) {
  const router = useRouter();
  const [formulaire, setFormulaire] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [vue, setVue] = useState("PLAN");
  useEffect(() => {
    const retenue = window.localStorage.getItem(CLE_VUE);
    if (VUES_UNITES.some((v) => v.code === retenue)) setVue(retenue);
  }, []);
  const choisirVue = (v) => { setVue(v); window.localStorage.setItem(CLE_VUE, v); };
  const q = recherche.trim().toLowerCase();
  const affichees = unites.filter((u) => !q || correspondRecherche(q, u.numero, nomsProprietaires(u), u.batiment?.nom, ...u.occupants.flatMap((o) => [o.nom, o.clesMagnetiques]), ...u.proprietes.map((p) => p.coproprietaire.clesMagnetiques)));
  // Quotes-parts : 100 % dans chaque bâtiment
  const qpDe = Object.fromEntries(groupesParBatiment(unites, batiments).map((g) => [g.cle, g.unites.reduce((s, u) => s + (u.quotePart || 0), 0)]));
  const ecartDe = (cle) => Math.abs((qpDe[cle] ?? 100) - 100) > 0.001;
  const groupesQp = Object.keys(qpDe);
  const ecarts = groupesQp.filter(ecartDe);
  const ecart = ecarts.length > 0;
  // État de chaque unité, comme sur la rue illustrée et le plan du bâtiment
  const etats = Object.fromEntries(unites.map((u) => [u.id, etatUnite({ enRetard: retards[u.id] || 0, demandes: demandesDe[u.id] || 0, proprietaires: u.proprietes.length })]));

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <BoutonPlein icone={formulaire ? null : "plus"} onClick={() => setFormulaire((v) => !v)}>{formulaire ? "Annuler" : "Nouvelle unité"}</BoutonPlein>
        <span style={{ fontSize: 12.5, color: ecart ? "var(--danger)" : "var(--text-muted)", fontWeight: ecart ? 700 : 400 }}>
          {unites.length} unité{unites.length > 1 ? "s" : ""} · quotes-parts : {groupesQp.length > 1
            ? (ecart ? `à vérifier dans ${ecarts.length} bâtiment${ecarts.length > 1 ? "s" : ""} (100 % par bâtiment)` : "100 % dans chaque bâtiment")
            : <>{pourcent(qpDe[groupesQp[0]] || 0)}{ecart && " (devrait faire 100 %)"}</>}
        </span>
      </div>
      {formulaire && <Formulaire champs={champsUnite(batiments)} url="/api/copropriete/unites" bouton="Ajouter l'unité" onFini={(d) => router.push(`/copropriete/unites/${d.id}`)} />}
      <Recherche valeur={recherche} onChange={setRecherche} placeholder="Numéro, propriétaire, locataire, clé magnétique…" />
      <ChoixPuces label="Vue" options={VUES_UNITES} valeur={vue} onChange={choisirVue} />
      <LegendePlan etats={Object.fromEntries(affichees.map((u) => [u.id, etats[u.id]]))} />
      {groupesParBatiment(affichees, batiments).map((g) => (
        <div key={g.cle} className="carte" style={{ marginBottom: 14 }}>
          {g.titre && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", margin: "0 0 10px" }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>
                🏢 {g.id ? <Link href={`/copropriete/batiments/${g.id}`} style={{ color: "inherit", textDecoration: "none" }}>{g.titre}</Link> : g.titre}
                <span style={{ marginLeft: 8, fontSize: 12.5, fontWeight: ecartDe(g.cle) ? 800 : 500, color: ecartDe(g.cle) ? "var(--danger)" : "var(--text-muted)" }}>
                  {g.unites.length} unité{g.unites.length > 1 ? "s" : ""} · quotes-parts {pourcent(qpDe[g.cle] || 0)}{ecartDe(g.cle) && " (devrait faire 100 %)"}
                </span>
              </span>
              {g.id && <Link href={`/copropriete/batiments/${g.id}`} style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>Fiche du bâtiment</Link>}
            </div>
          )}
          {vue === "PLAN" ? (
            <PlanEtages unites={g.unites} etats={etats} soldes={soldes} rappelsFen={rappelsFen} />
          ) : (
            <TableauUnites unites={g.unites} etats={etats} soldes={soldes} retards={retards} />
          )}
        </div>
      ))}
      {affichees.length === 0 && <Vide>Aucune unité.</Vide>}
    </>
  );
}

// Vue compacte : une ligne par unité
function TableauUnites({ unites, etats, soldes, retards }) {
  return (
    <Tableau entetes={["Unité", "Propriétaire", "Étage", "Quote-part", "Solde"]} alignDroite={[3, 4]}>
      {unites.map((u) => {
        const type = trouver(TYPES_UNITE, u.type);
        const solde = Math.round((soldes[u.id] || 0) * 100) / 100;
        const retard = (retards[u.id] || 0) > 0.005;
        const locataires = u.occupants.filter((o) => o.type === "LOCATAIRE");
        return (
          <tr key={u.id}>
            <td style={{ ...cellule, whiteSpace: "nowrap", borderLeft: `3px solid ${COULEURS_PLAN[etats[u.id]] || "var(--border)"}` }}>
              <Link href={`/copropriete/unites/${u.id}`} style={{ fontWeight: 800, color: "var(--text)", textDecoration: "none" }}>{u.type !== "LOGEMENT" && `${type?.icone || ""} `}{u.numero}</Link>
              {[...u.proprietes.map((p) => p.coproprietaire), ...u.occupants].some((x) => x.mobiliteReduite) && <span title="Mobilité réduite : aide pour évacuer"> ♿</span>}
            </td>
            <td style={cellule}>
              {nomsProprietaires(u) || <span style={{ color: "var(--avertissement)", fontWeight: 700 }}>Aucun propriétaire</span>}
              {locataires.length > 0 && <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>louée à {locataires.map((o) => o.nom).join(", ")}</span>}
            </td>
            <td style={{ ...cellule, color: "var(--text-muted)" }}>{u.etage || "—"}</td>
            <td style={celluleDroite}>{pourcent(u.quotePart)}</td>
            <td style={{ ...celluleDroite, fontWeight: 700, color: solde > 0.005 ? (retard ? "var(--danger)" : "var(--text)") : solde < -0.005 ? "var(--success)" : "var(--text-muted)" }}>
              {Math.abs(solde) > 0.005 ? (solde > 0 ? argent(solde) : `Crédit ${argent(-solde)}`) : "—"}
              {retard && <span style={{ display: "block", fontSize: 11, fontWeight: 700 }}>en retard</span>}
            </td>
          </tr>
        );
      })}
    </Tableau>
  );
}

// Unités regroupées par bâtiment (un même numéro peut revenir dans chaque
// bâtiment) ; sans bâtiment du tout, une seule liste sans titre
function groupesParBatiment(unites, batiments) {
  if (batiments.length === 0) return [{ cle: "toutes", titre: null, unites }];
  const groupes = batiments.map((b) => ({ cle: b.id, id: b.id, titre: b.nom, unites: unites.filter((u) => u.batimentId === b.id) }));
  const seules = unites.filter((u) => !batiments.some((b) => b.id === u.batimentId));
  if (seules.length) groupes.push({ cle: "sans", titre: "Sans bâtiment", unites: seules });
  return groupes.filter((g) => g.unites.length > 0);
}

function ListeEspaces({ espaces, batiments, unites }) {
  const [formulaire, setFormulaire] = useState(false);
  const [edition, setEdition] = useState(null);
  const champs = champsEspace(batiments, unites);
  const plusieurs = !seulGroupe(unites);
  return (
    <>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
        Stationnements et rangements qui ne sont pas des fractions (parties communes à usage restreint ou loués). Ceux qui sont des fractions s'ajoutent comme unités. Les frais mensuels s'ajoutent aux cotisations de l'unité.
      </p>
      <div style={{ marginBottom: 14 }}>
        <BoutonPlein icone={formulaire ? null : "plus"} onClick={() => setFormulaire((v) => !v)}>{formulaire ? "Annuler" : "Nouvel espace"}</BoutonPlein>
      </div>
      {formulaire && <Formulaire champs={champs} url="/api/copropriete/espaces" bouton="Ajouter" onFini={() => setFormulaire(false)} />}
      {edition && (
        <Formulaire key={edition.id} champs={champs} initial={valeursDe(edition, champs)} url={`/api/copropriete/espaces/${edition.id}`} methode="PATCH" bouton={`Enregistrer ${edition.numero}`} onFini={() => setEdition(null)} />
      )}
      <div className="carte">
        {espaces.length === 0 ? <Vide>Aucun stationnement ni rangement inscrit.</Vide> : (
          <Tableau entetes={["Espace", "Unité", "Statut", "Frais / mois", ""]} alignDroite={[3]}>
            {espaces.map((e) => (
              <tr key={e.id}>
                <td style={cellule}>{trouver(TYPES_ESPACE, e.type)?.icone} <strong>{e.numero}</strong>{e.emplacement && <span style={{ color: "var(--text-muted)" }}> · {e.emplacement}</span>}</td>
                <td style={cellule}>{e.unite ? <a href={`/copropriete/unites/${e.unite.id}`} style={{ color: "var(--accent)" }}>{libelleUnite(e.unite, plusieurs, { mot: "" })}</a> : <span style={{ color: "var(--success)" }}>Libre</span>}</td>
                <td style={cellule}>{libelle(MODES_ESPACE, e.mode)}</td>
                <td style={celluleDroite}>{e.fraisMensuel > 0 ? argent(e.fraisMensuel) : "—"}</td>
                <td style={{ ...cellule, whiteSpace: "nowrap", textAlign: "right" }}>
                  <BoutonTexte onClick={() => setEdition(e)}>Modifier</BoutonTexte>{" · "}
                  <BoutonSupprimer url={`/api/copropriete/espaces/${e.id}`} confirmation={`Supprimer l'espace ${e.numero} ?`}>✕</BoutonSupprimer>
                </td>
              </tr>
            ))}
          </Tableau>
        )}
      </div>
    </>
  );
}

function ListeBatiments({ batiments, vueRue, unites, retards = {}, demandesDe, visuel, rappelsFen = {} }) {
  const [formulaire, setFormulaire] = useState(false);
  const [edition, setEdition] = useState(null);
  // Façade illustrée (une fenêtre par unité) quand il n'y a ni photo ni vue de la rue
  const facades = Object.fromEntries(batimentsPourRue(batiments, unites).map((b) => [b.id, b]));
  const infos = avecRappels(Object.fromEntries(unites.map((u) => {
    const etat = etatUnite({ enRetard: retards[u.id] || 0, demandes: demandesDe[u.id] || 0, proprietaires: u.proprietes.length });
    return [u.id, { etat, texte: [`Unité ${u.numero}`, nomsProprietaires(u), ETATS_UNITE[etat].toLowerCase()].filter(Boolean).join(" · ") }];
  })), rappelsFen);
  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <BoutonPlein icone={formulaire ? null : "plus"} onClick={() => setFormulaire((v) => !v)}>{formulaire ? "Annuler" : "Nouveau bâtiment"}</BoutonPlein>
      </div>
      {formulaire && <Formulaire champs={champsBatiment} url="/api/copropriete/batiments" bouton="Ajouter le bâtiment" onFini={() => setFormulaire(false)} />}
      {batiments.length === 0 && <Vide>Aucun bâtiment : facultatif pour un immeuble seul, utile pour plusieurs bâtiments ou phases.</Vide>}
      {batiments.map((b) => (
        <Section key={b.id} titre={`🏢 ${b.nom}`} droite={<span style={{ display: "flex", gap: 12 }}><Link href={`/copropriete/batiments/${b.id}`} style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>Plan par étages</Link><BoutonTexte onClick={() => setEdition(edition?.id === b.id ? null : b)}>{edition?.id === b.id ? "Annuler" : "Modifier"}</BoutonTexte></span>}>
          {edition?.id === b.id ? (
            <Formulaire cadre={false} champs={champsBatiment} initial={valeursDe(b, champsBatiment)} url={`/api/copropriete/batiments/${b.id}`} methode="PATCH" onFini={() => setEdition(null)} />
          ) : (
            <>
              <PhotoBatiment
                urlApi={`/api/copropriete/batiments/${b.id}/photo`} photoLe={b.photo?.ajouteeLe} adresse={adresseComplete(b)} vueRue={vueRue} hauteur={200}
                illustration={visuel && facades[b.id] && <FacadeIllustree immeuble={facades[b.id]} infos={infos} moment={visuel.moment} saison={visuel.saison} hauteur={200} />}
              />
              <div className="ligne-info"><span>Adresse</span><span>{adresseLisible(b) || "—"}</span></div>
              <div className="ligne-info"><span>Unités</span><span>{b._count.unites}</span></div>
              {b.anneeConstruction && <div className="ligne-info"><span>Construit en</span><span>{b.anneeConstruction}</span></div>}
              {b.entrepreneur && <div className="ligne-info"><span>Construit par</span><span>{b.entrepreneur}</span></div>}
              {b.nbEtages != null && <div className="ligne-info"><span>Étages</span><span>{b.nbEtages}</span></div>}
              {b.notes && <p style={{ fontSize: 13, whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{b.notes}</p>}
              <div style={{ marginTop: 8 }}><BoutonSupprimer url={`/api/copropriete/batiments/${b.id}`} confirmation={`Supprimer ${b.nom} ? Ses unités resteront, sans bâtiment ; ses budgets sont supprimés (les cotisations déjà générées restent).`} /></div>
            </>
          )}
        </Section>
      ))}
    </>
  );
}
