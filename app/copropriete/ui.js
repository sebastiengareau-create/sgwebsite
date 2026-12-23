"use client";

// Éléments communs aux écrans de la copropriété. Les briques génériques
// (champs, onglets, tableau, appel à l'API) sont celles de l'élevage.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { TitreSection } from "../components/ui";
import { Pastille, Icone } from "../components/StyleSection";
import { champStyle, labelStyle, boutonPrincipal, boutonLien, grille2, Champ, Erreur, useApi } from "../elevage/ui";
import { trouver, taille } from "@/lib/coproprieteCalculs";
import ChampArgent from "../components/ChampArgent";
import { ChampAdresse, ChampVille, ChampCodePostal } from "../components/ChampsAdresse";
import SelectProvince from "../components/SelectProvince";
import ChoixFournisseur from "../components/ChoixFournisseur";
import { formaterTelephone } from "@/lib/telephone";
import { PROVINCE_DEFAUT, decouperAdresse, normaliserCodePostal, provinceDuCodePostal } from "@/lib/adresse";

export { champStyle, labelStyle, boutonPrincipal, boutonLien, grille2, Champ, Erreur, useApi };
export { Onglets, Statistique, Tableau, cellule, celluleDroite, aujourdhui } from "../elevage/ui";

// Menu de la copropriété : chaque écran avec son icône sur une tuile, le
// libellé dessous — tous de la même forme. Une rangée qui défile au doigt sur
// un téléphone, deux rangées égales sur une tablette, une seule dès 1000 px
// (.nav-section .nav-copro, app/globals.css)
export const LIENS_COPRO = [
  { href: "/copropriete", label: "Accueil", icone: "grille" },
  { href: "/copropriete/batiments", label: "Bâtiments", icone: "immeuble" },
  { href: "/copropriete/unites", label: "Unités", icone: "maison" },
  { href: "/copropriete/coproprietaires", label: "Copropriétaires", icone: "utilisateurs" },
  { href: "/copropriete/finances", label: "Charges", icone: "banque" },
  { href: "/copropriete/entretien", label: "Entretien", icone: "outils" },
  { href: "/copropriete/assemblees", label: "Assemblées", icone: "urne" },
  { href: "/copropriete/documents", label: "Documents", icone: "document" },
  { href: "/copropriete/memos", label: "Mémos", icone: "bulle" },
];

export function NavCopro({ actif }) {
  const nav = useRef(null);
  useEffect(() => {
    const el = nav.current?.querySelector("[aria-current=page]");
    if (el && nav.current.scrollWidth > nav.current.clientWidth) nav.current.scrollLeft = el.offsetLeft - (nav.current.clientWidth - el.offsetWidth) / 2;
  }, [actif]);
  return (
    <nav ref={nav} className="nav-section nav-copro" aria-label="Copropriété" style={{ "--n": LIENS_COPRO.length }}>
      {LIENS_COPRO.map((l) => {
        const estActif = l.href === actif;
        return (
          <Link
            key={l.href} href={l.href} aria-current={estActif ? "page" : undefined}
            style={{
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5, textAlign: "center",
              fontSize: 12.5, fontWeight: 700, lineHeight: 1.15, padding: "9px 8px 8px", borderRadius: 11, textDecoration: "none", minWidth: 0,
              background: estActif ? "linear-gradient(120deg, #1d4d98, var(--copro-fort))" : "transparent", color: estActif ? "#fff" : "var(--text-muted)",
            }}
          >
            <span
              style={{
                width: 30, height: 30, borderRadius: 9, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                background: estActif ? "rgba(255,255,255,0.2)" : "linear-gradient(145deg, rgba(255,255,255,0.3), rgba(255,255,255,0) 58%), var(--copro-fort)",
                boxShadow: estActif ? "inset 0 0 0 1px rgba(255,255,255,0.25)" : "0 3px 8px color-mix(in srgb, var(--copro-fort) 28%, transparent)",
              }}
            >
              <Icone nom={l.icone} taille={17} couleur="#fff" />
            </span>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Retour({ href, children }) {
  return <Link href={href} style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← {children}</Link>;
}

// Carte de section d'une fiche, avec un bouton à droite au besoin
export function Section({ titre, children, droite, id }) {
  return (
    <div className="carte" id={id} style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <TitreSection>{titre}</TitreSection>
        {droite}
      </div>
      {children}
    </div>
  );
}

export function BoutonTexte({ onClick, children, couleur = "var(--accent)", disabled }) {
  return <button type="button" onClick={onClick} disabled={disabled} style={{ ...boutonLien, color: couleur, fontWeight: 700 }}>{children}</button>;
}

// Bouton d'envoi par courriel (reçu, relevé, avis de retard) : POST à url,
// réponse { envoyes, sansCourriel } ou { erreur } ; le résultat remplace le
// bouton. confirmation : question posée avant l'envoi
export function EnvoiCourriel({ url, children = "✉️ Envoyer", confirmation, onFait, taille = 12.5 }) {
  const [etat, setEtat] = useState("");
  async function envoyer() {
    if (confirmation && !window.confirm(confirmation)) return;
    setEtat("…");
    const res = await fetch(url, { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok && !d.envoyes) { setEtat(d.erreur || "Envoi impossible."); return; }
    setEtat(`Envoyé (${d.envoyes})${d.sansCourriel?.length ? ` · sans courriel : ${d.sansCourriel.join(", ")}` : ""}`);
    onFait?.(d);
  }
  if (etat && etat !== "…") return <span role="status" style={{ fontSize: taille - 0.5, fontWeight: 700, color: etat.startsWith("Envoyé") ? "var(--success)" : "var(--danger)" }}>{etat}</span>;
  return <button type="button" onClick={envoyer} disabled={etat === "…"} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--accent)", fontWeight: 700, fontSize: taille, fontFamily: "inherit", padding: 0 }}>{etat === "…" ? "Envoi…" : children}</button>;
}

// Pastille de statut / priorité d'une liste { code, label, couleur }
export function PastilleCode({ liste, code }) {
  const x = trouver(liste, code);
  if (!x) return null;
  return <Pastille couleur={x.couleur || "var(--text-muted)"} fond={`${x.couleur || "#888888"}22`}>{x.label}</Pastille>;
}

export function Vide({ children }) {
  return <p style={{ color: "var(--text-muted)", fontSize: 13, margin: "4px 0" }}>{children}</p>;
}

// ---------- Formulaires décrits par une liste de champs ----------
// champs : [{ nom, label, type: "texte" | "long" | "date" | "nombre" |
// "argent" (affiché « 350,00 $ », transmis « 350.00 ») | "choix" | "case" |
// "adresse" | "ville" | "province" | "codePostal" (bloc d'adresse, voir
// champsAdresse), options: [{ code, label }], vide: "— libellé —",
// placeholder, pleineLargeur, groupe }]
// groupe : titre d'un bloc de champs ; dès qu'un champ en a un, la fiche se
// présente par blocs sur deux colonnes alignées (pleineLargeur : sur les deux)

// Bloc d'adresse au format de l'appli, comme les fiches client et
// fournisseur : Adresse (n° et rue — les suggestions Google remplissent le
// reste), App. au besoin, Ville (municipalités du secteur postal), Province
// et Code postal (le secteur fixe la province). Les noms sont ceux des
// champs du modèle ; à placer dans une fiche par blocs (groupe).
export function champsAdresse({ adresse = "adresse", app, ville = "ville", province = "province", codePostal = "codePostal", label = "Adresse", groupe } = {}) {
  const lies = { adresse, app, ville, province, codePostal };
  return [
    { nom: adresse, label, type: "adresse", lies, pleineLargeur: true, placeholder: "123 rue Principale", ...(groupe && { groupe }) },
    ...(app ? [{ nom: app, label: "App.", lies }] : []),
    { nom: ville, label: "Ville", type: "ville", lies, pleineLargeur: !app },
    { nom: province, label: "Province", type: "province", lies },
    { nom: codePostal, label: "Code postal", type: "codePostal", lies, placeholder: "J3B 6V5" },
  ];
}

const grilleGroupe = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "0 10px", alignItems: "end" };
const titreGroupe = { fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, textTransform: "uppercase", color: "var(--text-muted)", margin: "6px 0 6px", paddingTop: 8, borderTop: "1px solid var(--border)" };

// Titre d'un bloc de fiche, pour les fiches montées à la main (ex. le bail),
// pareil à ceux de ChampsFormulaire ; droite : bouton ou compte à droite
export function TitreGroupe({ children, premier = false, droite }) {
  return (
    <div style={{ ...titreGroupe, ...(premier ? { borderTop: "none", paddingTop: 0 } : {}), display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
      <span>{children}</span>
      {droite}
    </div>
  );
}

export function ChampsFormulaire({ champs: tous, valeurs, maj }) {
  // visibleSi(valeurs) : champ montré seulement selon les autres (ex. « Payé
  // à » en texte libre quand aucun fournisseur n'est choisi)
  const champs = tous.filter((c) => !c.visibleSi || c.visibleSi(valeurs));
  if (champs.some((c) => c.groupe)) {
    const groupes = [];
    for (const c of champs) {
      const titre = c.groupe || groupes.at(-1)?.titre || "";
      if (groupes.at(-1)?.titre !== titre) groupes.push({ titre, champs: [] });
      groupes.at(-1).champs.push(c);
    }
    return groupes.map((g, i) => (
      <div key={g.titre || i}>
        {g.titre && <div style={{ ...titreGroupe, ...(i === 0 ? { borderTop: "none", paddingTop: 0 } : {}) }}>{g.titre}</div>}
        <div style={grilleGroupe}>
          {g.champs.map((c) => (
            <div key={c.nom} style={c.pleineLargeur || c.type === "long" || c.type === "case" ? { gridColumn: "1 / -1" } : undefined}>
              <UnChamp c={c} valeurs={valeurs} maj={maj} />
            </div>
          ))}
        </div>
      </div>
    ));
  }
  const enGrille = champs.filter((c) => !c.pleineLargeur && c.type !== "long" && c.type !== "case");
  const pleins = champs.filter((c) => c.pleineLargeur || c.type === "long" || c.type === "case");
  return (
    <>
      <div style={grille2}>{enGrille.map((c) => <UnChamp key={c.nom} c={c} valeurs={valeurs} maj={maj} />)}</div>
      {pleins.map((c) => <UnChamp key={c.nom} c={c} valeurs={valeurs} maj={maj} />)}
    </>
  );
}

function UnChamp({ c, valeurs, maj }) {
  const v = valeurs[c.nom] ?? "";
  const changer = (e) => maj(c.nom, c.type === "case" ? e.target.checked : e.target.value);
  if (c.type === "case") {
    return (
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 10, cursor: "pointer" }}>
        <input type="checkbox" checked={Boolean(v)} onChange={changer} />
        {c.label}
      </label>
    );
  }
  let entree;
  if (c.type === "fournisseur") {
    // Choix du fournisseur, avec « ➕ Nouveau fournisseur… » créé sur place
    entree = <ChoixFournisseur valeur={v} onChange={(x) => maj(c.nom, x)} options={c.options} vide={c.vide} style={champStyle} />;
  } else if (c.type === "choix") {
    entree = (
      <select value={v} onChange={changer} style={champStyle}>
        {c.vide !== undefined && <option value="">{c.vide}</option>}
        {c.options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
      </select>
    );
  } else if (c.type === "long") {
    entree = <textarea value={v} onChange={changer} rows={c.lignes || 3} placeholder={c.placeholder} style={{ ...champStyle, resize: "vertical" }} />;
  } else if (c.type === "date") {
    entree = <input type="date" max="9999-12-31" value={v} onChange={changer} style={champStyle} />;
  } else if (c.type === "adresse") {
    const l = c.lies;
    // Adresse choisie dans les suggestions : tout le bloc se remplit ; avec
    // une case App. à part, le n° et la rue ici et l'unité dans App.
    const choisir = (a) => {
      const rue = l.app && a.unite && (a.numero || a.rue) ? [a.numero, a.rue].filter(Boolean).join(" ") : a.adresse;
      if (rue) maj(c.nom, rue);
      if (l.app && a.unite) maj(l.app, a.unite);
      if (a.ville) maj(l.ville, a.ville);
      if (a.province) maj(l.province, a.province);
      if (a.codePostal) maj(l.codePostal, a.codePostal);
    };
    entree = <ChampAdresse valeur={v} onChange={(x) => maj(c.nom, x)} onChoisir={choisir} placeholder={c.placeholder} style={champStyle} />;
  } else if (c.type === "ville") {
    entree = <ChampVille valeur={v} onChange={(x) => maj(c.nom, x)} codePostal={valeurs[c.lies.codePostal]} style={champStyle} />;
  } else if (c.type === "province") {
    entree = <SelectProvince valeur={v} onChange={(x) => maj(c.nom, x)} style={champStyle} />;
  } else if (c.type === "codePostal") {
    const l = c.lies;
    // Le secteur (« J3B ») fixe la province, et la ville s'il n'en a qu'une
    const secteur = ({ province, villes }) => {
      if (province) maj(l.province, province);
      if (!String(valeurs[l.ville] || "").trim() && villes.length === 1) maj(l.ville, villes[0]);
    };
    entree = <ChampCodePostal valeur={v} onChange={(x) => maj(c.nom, x)} onSecteur={secteur} onBlur={() => maj(c.nom, normaliserCodePostal(v) || "")} placeholder={c.placeholder} style={champStyle} />;
  } else if (c.type === "argent") {
    entree = <ChampArgent value={v} onChange={changer} placeholder={c.placeholder || "0,00 $"} negatif={c.negatif !== false} style={champStyle} />;
  } else {
    // Téléphone : mis sous la forme (450) 555-1234 en sortant de la case
    const tel = c.typeHtml === "tel";
    entree = <input value={v} onChange={changer} onBlur={tel ? (e) => maj(c.nom, formaterTelephone(e.target.value)) : undefined} inputMode={c.type === "nombre" ? "decimal" : undefined} placeholder={c.placeholder} type={c.typeHtml || "text"} style={champStyle} />;
  }
  return <Champ label={c.label}>{entree}</Champ>;
}

// Valeurs d'un formulaire à partir d'un élément enregistré (dates en
// « 2026-11-05 », nombres avec virgule, vide plutôt que null)
export function valeursDe(element, champs) {
  const valeurs = Object.fromEntries(champs.map((c) => {
    const v = element?.[c.nom];
    if (c.type === "case") return [c.nom, v == null ? Boolean(c.defaut) : Boolean(v)];
    if (v == null) return [c.nom, c.defaut ?? ""];
    if (c.type === "date") return [c.nom, String(v).slice(0, 10)];
    if (c.type === "nombre") return [c.nom, String(v).replace(".", ",")];
    if (c.type === "argent") return [c.nom, Number.isFinite(Number(v)) ? Number(v).toFixed(2) : String(v)];
    return [c.nom, String(v)];
  }));
  for (const c of champs) if (c.type === "adresse") completerAdresse(valeurs, c.lies, !element);
  return valeurs;
}

// Bloc d'adresse à l'ouverture d'une fiche : une adresse écrite d'un bloc
// (« 145 rue du Quai, Saint-Jean-sur-Richelieu (Québec) J3B 6X2 ») est
// répartie dans ses cases ; la province vient du code postal, sinon QC
function completerAdresse(valeurs, l, nouvelle) {
  const plein = (n) => String(valeurs[n] || "").trim();
  if (plein(l.adresse).includes(",") && !plein(l.ville) && !plein(l.codePostal)) {
    const d = decouperAdresse(valeurs[l.adresse]);
    for (const n of ["adresse", "ville", "province", "codePostal"]) if (d[n]) valeurs[l[n]] = d[n];
  }
  if (!plein(l.province) && (nouvelle || plein(l.adresse) || plein(l.ville) || plein(l.codePostal))) {
    valeurs[l.province] = provinceDuCodePostal(valeurs[l.codePostal]) || PROVINCE_DEFAUT;
  }
}

// Formulaire complet : champs + bouton, envoyé à l'API (POST ou PATCH).
// extra : valeurs fixes ajoutées à l'envoi (ex. { uniteId }).
export function Formulaire({ champs, initial, url, methode = "POST", extra, bouton = "Enregistrer", onFini, cadre = true, avantEnvoi, children }) {
  const [valeurs, setValeurs] = useState(() => ({ ...valeursDe(null, champs), ...initial }));
  const { appeler, enCours, erreur, setErreur } = useApi();
  const maj = (nom, v) => setValeurs((x) => ({ ...x, [nom]: v }));

  async function envoyer() {
    let corps = { ...valeurs, ...extra };
    if (avantEnvoi) {
      const r = await avantEnvoi(corps);
      if (r?.erreur) return setErreur(r.erreur);
      if (r === false) return;
      if (r?.corps) corps = r.corps;
    }
    const data = await appeler(url, methode, corps);
    if (data) onFini?.(data, corps);
  }

  const contenu = (
    <>
      <ChampsFormulaire champs={champs} valeurs={valeurs} maj={maj} />
      {typeof children === "function" ? children({ valeurs, maj }) : children}
      <Erreur texte={erreur} />
      <button type="button" onClick={envoyer} disabled={enCours} className="bouton-3d" style={boutonPrincipal}>{enCours ? "…" : bouton}</button>
    </>
  );
  if (!cadre) return contenu;
  return <div style={{ background: "var(--surface)", border: "1px solid var(--accent)", borderRadius: 16, padding: 16, marginBottom: 16 }}>{contenu}</div>;
}

// Bouton « Supprimer » avec confirmation
export function BoutonSupprimer({ url, confirmation, onFini, children = "Supprimer" }) {
  const { appeler, enCours, erreur } = useApi();
  async function supprimer() {
    if (!window.confirm(confirmation)) return;
    if (await appeler(url, "DELETE")) onFini?.();
  }
  return (
    <>
      <BoutonTexte onClick={supprimer} couleur="var(--danger)" disabled={enCours}>{enCours ? "…" : children}</BoutonTexte>
      {erreur && <span style={{ color: "var(--danger)", fontSize: 12, marginLeft: 8 }}>{erreur}</span>}
    </>
  );
}

// ---------- Fichiers ----------

// Envoi de fichiers (multipart) : photos du téléphone, PDF…
export function EnvoiFichiers({ url, champsFixes = {}, libelle = "📎 Ajouter des photos ou fichiers", accept = "image/*,.pdf,.doc,.docx,.xls,.xlsx" }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function envoyer(e) {
    const fichiers = [...(e.target.files || [])];
    e.target.value = "";
    if (fichiers.length === 0) return;
    setErreur("");
    setEnCours(true);
    const fd = new FormData();
    for (const [k, v] of Object.entries(champsFixes)) fd.append(k, v);
    for (const f of fichiers) fd.append("fichier", f);
    const res = await fetch(url, { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Envoi impossible.");
    router.refresh();
  }
  return (
    <div style={{ marginTop: 8 }}>
      <label className="bouton-3d" style={{ display: "inline-block", padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
        {enCours ? "Envoi…" : libelle}
        <input type="file" multiple accept={accept} onChange={envoyer} disabled={enCours} style={{ display: "none" }} />
      </label>
      <Erreur texte={erreur} />
    </div>
  );
}

// Vignettes des photos, liste des autres fichiers
export function ListeFichiers({ fichiers, base = "/api/copropriete/fichiers", supprimable = true }) {
  const images = fichiers.filter((f) => f.typeMime.startsWith("image/") && !/heic|heif/.test(f.typeMime));
  const autres = fichiers.filter((f) => !images.includes(f));
  if (fichiers.length === 0) return <Vide>Aucune photo ni pièce jointe.</Vide>;
  return (
    <>
      {images.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8, marginBottom: 8 }}>
          {images.map((f) => (
            <div key={f.id} style={{ position: "relative" }}>
              <a href={`${base}/${f.id}`} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${base}/${f.id}`} alt={f.nom} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 10, border: "1px solid var(--border)" }} />
              </a>
              {supprimable && <div style={{ textAlign: "right" }}><BoutonSupprimer url={`${base}/${f.id}`} confirmation={`Supprimer la photo ${f.nom} ?`}>✕</BoutonSupprimer></div>}
            </div>
          ))}
        </div>
      )}
      {autres.map((f) => (
        <div key={f.id} className="ligne-info">
          <a href={`${base}/${f.id}`} target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>📄 {f.nom}</a>
          <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ color: "var(--text-muted)", fontSize: 12 }}>{taille(f.taille)}</span>
            {supprimable && <BoutonSupprimer url={`${base}/${f.id}`} confirmation={`Supprimer ${f.nom} ?`}>✕</BoutonSupprimer>}
          </span>
        </div>
      ))}
    </>
  );
}

// Choix en pastilles, avec le nombre de chacune (comme les filtres des
// comptes à recevoir) : options [{ code, label, nombre }]
export function ChoixPuces({ options, valeur, onChange, label, children }) {
  return (
    <div role="group" aria-label={label} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
      {options.map((o) => {
        const actif = valeur === o.code;
        return (
          <button
            key={o.code} type="button" onClick={() => onChange(o.code)} aria-pressed={actif}
            style={{ padding: "7px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", border: actif ? "1px solid transparent" : "1px solid var(--border)", background: actif ? "var(--fond-marque, var(--accent))" : "var(--surface)", color: actif ? "#fff" : "var(--text)" }}
          >
            {o.label}{o.nombre != null && <span style={{ opacity: 0.8, fontWeight: 600 }}> {o.nombre}</span>}
          </button>
        );
      })}
      {children}
    </div>
  );
}

// Boîte de recherche avec loupe
export function Recherche({ valeur, onChange, placeholder }) {
  return (
    <input
      value={valeur} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      style={{ ...champStyle, marginBottom: 12, padding: "11px 12px", fontSize: 14, borderRadius: 12, background: "var(--surface)" }}
    />
  );
}

// Carte cliquable d'une liste (bande de couleur à gauche)
export function CarteListe({ href, couleur = "var(--border)", titre, sousTitre, droite, bas, image }) {
  return (
    <Link href={href} style={{ textDecoration: "none", color: "inherit", display: "block" }}>
      <div style={{ position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "13px 16px 13px 20px", display: "flex", justifyContent: "space-between", gap: 12 }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: couleur }} />
        {image}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{titre}</div>
          {sousTitre && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>{sousTitre}</div>}
          {bas && <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>{bas}</div>}
        </div>
        {droite && <div style={{ textAlign: "right", flexShrink: 0, fontSize: 12.5 }}>{droite}</div>}
      </div>
    </Link>
  );
}

// « Unité 101 · Bâtiment A · Garage P1 », ou « Parties communes »
export function Endroit({ x }) {
  const morceaux = [x.batiment?.nom, x.emplacement].filter(Boolean).join(" · ");
  if (!x.unite) return morceaux || "Parties communes";
  return <><Link href={`/copropriete/unites/${x.unite.id}`} style={{ color: "var(--accent)" }}>Unité {x.unite.numero}</Link>{morceaux && ` · ${morceaux}`}</>;
}
