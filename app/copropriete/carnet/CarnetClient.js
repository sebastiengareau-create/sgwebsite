"use client";

// Carnet d'entretien de la Loi 16 — écran (Copropriété → Entretien → Carnet).
// Serveur : lib/carnetEntretien.js ; calculs : lib/carnetCalculs.js.
import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import { Pastille } from "../../components/StyleSection";
import { argent, dateLisible } from "@/lib/coproprieteCalculs";
import {
  ORDRES_PROFESSIONNELS, ETATS_COMPOSANTE, CATEGORIES_COMPOSANTES, COMPOSANTES_SUGGEREES,
  libelleCarnet, echeanceCarnet, etatRemplacement, planRemplacements,
} from "@/lib/carnetCalculs";
import {
  NavCopro, Section, Formulaire, ChoixPuces, PastilleCode, Vide, BoutonTexte, BoutonSupprimer, valeursDe, useApi, Erreur, Statistique, Tableau, cellule, celluleDroite, champStyle, boutonPrincipal,
} from "../ui";

const COULEURS_ECHEANCE = { EN_RETARD: "#C2453B", BIENTOT: "#C98A1B", A_FAIRE: "#2F6FB0", OK: "#3E8E5A" };
const COULEURS_REMPLACEMENT = { DEPASSE: "#C2453B", BIENTOT: "#C98A1B", OK: "#3E8E5A", INCONNU: "#8A8A8A" };

const champsCarnet = [
  { nom: "professionnel", label: "Professionnel qui l'a préparé", placeholder: "Nom, titre" },
  { nom: "firme", label: "Firme" },
  { nom: "ordre", label: "Ordre professionnel", type: "choix", options: ORDRES_PROFESSIONNELS, vide: "—" },
  { nom: "numeroMembre", label: "N° de membre" },
  { nom: "dateCarnet", label: "Date du carnet (ou de sa dernière mise à jour)", type: "date" },
  { nom: "notes", label: "Notes", type: "long" },
];

const champsComposante = [
  { nom: "nom", label: "Composante" },
  { nom: "categorie", label: "Catégorie", type: "choix", options: CATEGORIES_COMPOSANTES },
  { nom: "emplacement", label: "Emplacement" },
  { nom: "etat", label: "État", type: "choix", options: ETATS_COMPOSANTE },
  { nom: "anneeInstallation", label: "Année d'installation", type: "nombre" },
  { nom: "dureeVie", label: "Durée de vie (ans)", type: "nombre" },
  { nom: "anneeRemplacement", label: "Remplacement prévu (année, selon le carnet)", type: "nombre" },
  { nom: "coutRemplacement", label: "Coût de remplacement prévu", type: "argent" },
  { nom: "derniereInspection", label: "Dernière inspection", type: "date" },
  { nom: "entretienRequis", label: "Entretien requis", type: "long" },
  { nom: "notes", label: "Notes", type: "long" },
];

// Nombres saisis avec virgule → nombres
const nombres = (corps) => {
  const c = { ...corps };
  for (const n of ["anneeInstallation", "dureeVie", "anneeRemplacement"]) c[n] = c[n] === "" || c[n] == null ? null : Number(String(c[n]).replace(",", "."));
  return { corps: c };
};

export default function CarnetClient({ groupes, batimentInitial }) {
  const [choix, setChoix] = useState(groupes.some((g) => g.batiment?.id === batimentInitial) ? batimentInitial : (groupes[0]?.batiment?.id || ""));
  const g = groupes.find((x) => (x.batiment?.id || "") === choix) || groupes[0];
  return (
    <div className="conteneur-page">
      <BandeauCopro icone="📘" titre="Carnet d'entretien" sousTitre="Loi 16 : composantes des parties communes, entretien, remplacements prévus et travaux faits (art. 1070.2 C.c.Q.)." />
      <NavCopro actif="/copropriete/entretien" />
      {groupes.length > 1 && (
        <ChoixPuces
          label="Bâtiment" valeur={choix} onChange={setChoix}
          options={groupes.map((x) => ({ code: x.batiment?.id || "", label: x.batiment?.nom || "Copropriété", nombre: x.carnet?.composantes?.length || null }))}
        />
      )}
      {g && <Carnet key={choix} g={g} />}
    </div>
  );
}

function Carnet({ g }) {
  const batimentId = g.batiment?.id || null;
  const carnet = g.carnet || { composantes: [] };
  const composantes = carnet.composantes || [];
  const annee = new Date().getFullYear();
  const e = echeanceCarnet(carnet);
  const plan = planRemplacements(composantes, annee, 10);
  const [modifier, setModifier] = useState(!g.carnet?.dateCarnet && !g.carnet?.professionnel);
  const aRemplacer = composantes.filter((c) => etatRemplacement(c, annee).niveau === "DEPASSE").length;
  const pdf = `/api/copropriete/carnet/pdf${batimentId ? `?batiment=${batimentId}` : ""}`;

  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={dateLisible(e.limite)} label={carnet.dateCarnet ? "Prochaine mise à jour" : "Premier carnet au plus tard"} teinte={COULEURS_ECHEANCE[e.etat]} note={e.texte} />
        <Statistique valeur={composantes.length} label="Composantes au carnet" />
        <Statistique valeur={aRemplacer} label="À remplacer cette année ou en retard" teinte={aRemplacer ? "#C2453B" : "#3E8E5A"} />
        <Statistique valeur={argent(plan.total)} label="Remplacements prévus sur 10 ans" note={plan.sansCout ? `${plan.sansCout} sans coût prévu` : null} />
      </div>

      <Section titre="Le carnet" droite={<span style={{ display: "flex", gap: 12 }}><a href={pdf} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", fontWeight: 700, fontSize: 13 }}>📄 PDF</a><BoutonTexte onClick={() => setModifier((v) => !v)}>{modifier ? "Fermer" : "Modifier"}</BoutonTexte></span>}>
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
          Le carnet est préparé par un professionnel (ingénieur, architecte, technologue, évaluateur agréé…) et mis à jour au moins tous les 5 ans ; les syndicats existants ont jusqu&apos;au 15 août 2028 pour le premier. Ce registre en reprend le contenu et le tient à jour avec les travaux faits.
        </p>
        {modifier ? (
          <Formulaire
            champs={champsCarnet} initial={valeursDe(carnet, champsCarnet)} url="/api/copropriete/carnet" methode="PATCH" extra={{ batimentId }}
            onFini={() => setModifier(false)} cadre={false}
          >
            {({ valeurs, maj }) => (
              <div style={{ marginBottom: 10 }}>
                <label style={{ fontSize: 12.5, fontWeight: 700 }}>Carnet du professionnel (Documents, catégorie « Carnet d&apos;entretien »)</label>
                <select value={valeurs.documentId ?? carnet.documentId ?? ""} onChange={(ev) => maj("documentId", ev.target.value)} style={champStyle}>
                  <option value="">— aucun —</option>
                  {g.documents.map((d) => <option key={d.id} value={d.id}>{d.titre}{d.date ? ` (${String(d.date).slice(0, 10)})` : ""}</option>)}
                </select>
                {g.documents.length === 0 && <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Dépose d&apos;abord le PDF du professionnel dans Documents, catégorie « Carnet d&apos;entretien ».</div>}
              </div>
            )}
          </Formulaire>
        ) : (
          <div style={{ fontSize: 13.5, display: "grid", gap: 4 }}>
            <div><Pastille couleur={COULEURS_ECHEANCE[e.etat]} fond={`${COULEURS_ECHEANCE[e.etat]}22`}>{e.texte}</Pastille></div>
            <div>Préparé par : <b>{[carnet.professionnel, carnet.firme].filter(Boolean).join(", ") || "à préciser"}</b>{carnet.ordre && ` · ${libelleCarnet(ORDRES_PROFESSIONNELS, carnet.ordre)}`}{carnet.numeroMembre && ` n° ${carnet.numeroMembre}`}</div>
            <div>Date du carnet : <b>{carnet.dateCarnet ? dateLisible(carnet.dateCarnet) : "pas encore préparé"}</b></div>
            {carnet.documentId && <div><a href={`/api/copropriete/documents/${carnet.documentId}`} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", fontWeight: 700 }}>📎 Carnet du professionnel</a></div>}
            {carnet.notes && <div style={{ whiteSpace: "pre-wrap", color: "var(--text-muted)" }}>{carnet.notes}</div>}
          </div>
        )}
      </Section>

      <Composantes batimentId={batimentId} composantes={composantes} annee={annee} />

      <Section titre="Remplacements prévus — 10 ans">
        {plan.annees.length === 0 ? <Vide>Aucun remplacement prévu : indique l&apos;année d&apos;installation et la durée de vie, ou l&apos;année prévue au carnet.</Vide> : (
          <Tableau entetes={["Année", "Composantes", "Coût prévu"]} alignDroite={[2]}>
            {plan.annees.map((x) => (
              <tr key={x.annee}>
                <td style={cellule}><b>{x.annee}</b></td>
                <td style={cellule}>{x.composantes.map((c) => c.nom).join(", ")}</td>
                <td style={celluleDroite}>{x.total ? argent(x.total) : "—"}</td>
              </tr>
            ))}
            <tr><td style={cellule}><b>Total</b></td><td style={cellule}>{plan.sansCout ? `${plan.sansCout} sans coût prévu` : ""}</td><td style={celluleDroite}><b>{argent(plan.total)}</b></td></tr>
          </Tableau>
        )}
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0 0" }}>À comparer avec l&apos;étude du fonds de prévoyance : Charges → Fonds.</p>
      </Section>

      <Travaux travaux={g.travaux} composantes={composantes} />
    </>
  );
}

function Composantes({ batimentId, composantes, annee }) {
  const [ajout, setAjout] = useState(false);
  const [suggestions, setSuggestions] = useState(false);
  const [ouverte, setOuverte] = useState(null);
  return (
    <Section titre={`Composantes (${composantes.length})`} droite={<span style={{ display: "flex", gap: 12 }}>
      <BoutonTexte onClick={() => { setSuggestions((v) => !v); setAjout(false); }}>{suggestions ? "Fermer" : "Proposées"}</BoutonTexte>
      <BoutonTexte onClick={() => { setAjout((v) => !v); setSuggestions(false); }}>{ajout ? "Annuler" : "+ Ajouter"}</BoutonTexte>
    </span>}>
      {suggestions && <Suggestions batimentId={batimentId} composantes={composantes} onFini={() => setSuggestions(false)} />}
      {ajout && <Formulaire champs={champsComposante} initial={{ categorie: "AUTRE", etat: "BON" }} url="/api/copropriete/carnet" extra={{ batimentId }} avantEnvoi={nombres} onFini={() => setAjout(false)} bouton="Ajouter" />}
      {composantes.length === 0 && !ajout && !suggestions && <Vide>Aucune composante. « Proposées » ajoute d&apos;un coup les composantes courantes, à ajuster selon le carnet du professionnel.</Vide>}
      <div style={{ display: "grid", gap: 8 }}>
        {composantes.map((c) => {
          const r = etatRemplacement(c, annee);
          return (
            <div key={c.id} style={{ border: "1px solid var(--border)", borderLeft: `4px solid ${COULEURS_REMPLACEMENT[r.niveau]}`, borderRadius: 12, padding: "10px 12px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 800 }}>{c.nom}{c.emplacement && <span style={{ fontWeight: 400, color: "var(--text-muted)" }}> · {c.emplacement}</span>}</div>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                    {libelleCarnet(CATEGORIES_COMPOSANTES, c.categorie)}{c.anneeInstallation && ` · installée en ${c.anneeInstallation}`}{c.dureeVie && ` · ${c.dureeVie} ans`}{c._count?.travaux ? ` · ${c._count.travaux} intervention${c._count.travaux > 1 ? "s" : ""}` : ""}
                  </div>
                </div>
                <div style={{ textAlign: "right", fontSize: 12.5 }}>
                  <PastilleCode liste={ETATS_COMPOSANTE} code={c.etat} />
                  <div style={{ color: COULEURS_REMPLACEMENT[r.niveau], fontWeight: 700, marginTop: 4 }}>{r.texte}</div>
                  {c.coutRemplacement ? <div>{argent(c.coutRemplacement)}</div> : null}
                </div>
              </div>
              {c.entretienRequis && <div style={{ fontSize: 12.5, marginTop: 6 }}>🔧 {c.entretienRequis}</div>}
              {c.derniereInspection && <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>Dernière inspection : {dateLisible(c.derniereInspection)}</div>}
              <div style={{ display: "flex", gap: 14, marginTop: 6 }}>
                <BoutonTexte onClick={() => setOuverte(ouverte === c.id ? null : c.id)}>{ouverte === c.id ? "Fermer" : "Modifier"}</BoutonTexte>
                <BoutonSupprimer url={`/api/copropriete/carnet/composantes/${c.id}`} confirmation={`Retirer « ${c.nom} » du carnet ?`}>Retirer</BoutonSupprimer>
              </div>
              {ouverte === c.id && (
                <div style={{ marginTop: 8 }}>
                  <Formulaire champs={champsComposante} initial={valeursDe(c, champsComposante)} url={`/api/copropriete/carnet/composantes/${c.id}`} methode="PATCH" avantEnvoi={nombres} onFini={() => setOuverte(null)} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function Suggestions({ batimentId, composantes, onFini }) {
  const deja = new Set(composantes.map((c) => c.nom.toLowerCase()));
  const offertes = COMPOSANTES_SUGGEREES.filter(([nom]) => !deja.has(nom.toLowerCase()));
  const [choisies, setChoisies] = useState(() => new Set());
  const { appeler, enCours, erreur } = useApi();
  const basculer = (nom) => setChoisies((s) => { const x = new Set(s); if (x.has(nom)) x.delete(nom); else x.add(nom); return x; });
  if (offertes.length === 0) return <Vide>Toutes les composantes proposées sont déjà au carnet.</Vide>;
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--accent)", borderRadius: 16, padding: 14, marginBottom: 12 }}>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 8 }}>Durées de vie typiques, à remplacer par celles du carnet du professionnel.</div>
      <div style={{ marginBottom: 8 }}>
        <BoutonTexte onClick={() => setChoisies(new Set(choisies.size === offertes.length ? [] : offertes.map(([n]) => n)))}>{choisies.size === offertes.length ? "Tout décocher" : "Tout cocher"}</BoutonTexte>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 4 }}>
        {offertes.map(([nom, cat, duree]) => (
          <label key={nom} style={{ display: "flex", gap: 8, fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={choisies.has(nom)} onChange={() => basculer(nom)} />
            <span>{nom} <span style={{ color: "var(--text-muted)" }}>· {duree} ans · {libelleCarnet(CATEGORIES_COMPOSANTES, cat).split(/[ :,]/)[0]}</span></span>
          </label>
        ))}
      </div>
      <Erreur texte={erreur} />
      <button type="button" className="bouton-3d" style={{ ...boutonPrincipal, marginTop: 10 }} disabled={enCours || choisies.size === 0}
        onClick={async () => { if (await appeler("/api/copropriete/carnet", "POST", { batimentId, suggestions: [...choisies] })) onFini(); }}>
        {enCours ? "…" : `Ajouter ${choisies.size || ""} composante${choisies.size > 1 ? "s" : ""}`}
      </button>
    </div>
  );
}

// Travaux faits (bons terminés), à rattacher à une composante
function Travaux({ travaux, composantes }) {
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  async function rattacher(id, composanteId) {
    setErreur("");
    const res = await fetch(`/api/copropriete/travaux/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ composanteId: composanteId || null }) });
    if (!res.ok) setErreur((await res.json().catch(() => ({}))).erreur || "Erreur.");
    router.refresh();
  }
  return (
    <Section titre={`Travaux faits (${travaux.length})`}>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>Les bons de travail terminés du bâtiment. Rattache chacun à sa composante : il paraît alors au carnet et dans son PDF.</p>
      <Erreur texte={erreur} />
      {travaux.length === 0 ? <Vide>Aucun bon de travail terminé.</Vide> : (
        <Tableau entetes={["Date", "Bon", "Composante", "Fournisseur", "Coût"]} alignDroite={[4]}>
          {travaux.map((t) => (
            <tr key={t.id}>
              <td style={{ ...cellule, whiteSpace: "nowrap" }}>{t.dateFin ? dateLisible(t.dateFin) : "—"}</td>
              <td style={cellule}><a href={`/copropriete/travaux/${t.id}`} style={{ color: "var(--accent)", fontWeight: 700 }}>{t.numero}</a> {t.titre}{t.fondsPrevoyance ? " · fonds de prévoyance" : ""}</td>
              <td style={cellule}>
                <select value={t.composanteId || ""} onChange={(ev) => rattacher(t.id, ev.target.value)} style={{ ...champStyle, padding: "5px 6px", fontSize: 12.5, minWidth: 150 }}>
                  <option value="">—</option>
                  {composantes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </td>
              <td style={cellule}>{t.fournisseur?.nom || "—"}</td>
              <td style={celluleDroite}>{t.coutReel ? argent(t.coutReel) : "—"}</td>
            </tr>
          ))}
        </Tableau>
      )}
    </Section>
  );
}
