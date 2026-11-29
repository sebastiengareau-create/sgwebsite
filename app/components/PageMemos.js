"use client";

// Page Mémos de l'Immobilier ou de la Copropriété (/immobilier/memos,
// /copropriete/memos) : tous les mémos internes, avec la recherche et les
// filtres (type, immeuble ou bâtiment, administrateur, « Mes rappels »,
// rappels à faire), un nouveau mémo rattaché à qui l'on veut, et les
// boutons Appeler, Texto, Courriel de chaque mémo. ?memo=<id> : ce mémo en
// tête, surligné (lien de la cloche et de « À faire »).

import { useEffect, useMemo, useState } from "react";
import { champStyle } from "../elevage/ui";
import { Icone, Pastille, TEINTES } from "./StyleSection";
import { CarteMemo, Composer, FormulaireMemo, TEINTE_MODULE, BoutonsContact } from "./FilMemos";
import EnvoiGroupe from "./EnvoiGroupe";
import { TYPES_MEMO, filtrerMemos, trierMemos, rappelDu, jourQuebec } from "@/lib/memosCalculs";

const PAR_PAGE = 30;

// memoChoisi, rappelsInitial (« DUS », « A_FAIRE »), mesInitial : de l'adresse
export default function PageMemos({ entete, module, memos, lieux = {}, listeLieux = [], administrateurs = [], personnes = [], moi, textosDirects, courrielConfigure, memoChoisi = null, rappelsInitial = "", mesInitial = false }) {
  const [recherche, setRecherche] = useState("");
  const [type, setType] = useState("");
  const [lieuId, setLieuId] = useState("");
  const [responsableId, setResponsableId] = useState("");
  const [rappels, setRappels] = useState(rappelsInitial);
  const [mesRappels, setMesRappels] = useState(mesInitial);
  const [formulaire, setFormulaire] = useState(false);
  const [edition, setEdition] = useState(null);
  const [envoi, setEnvoi] = useState(null);
  const [groupe, setGroupe] = useState(false);
  const [nombre, setNombre] = useState(PAR_PAGE);
  const [personneId, setPersonneId] = useState("");
  const aujourdhui = jourQuebec();

  const filtres = { recherche, type, lieuId, responsableId, rappels, mesRappels, moi: moi.id };
  const trouves = useMemo(() => {
    const liste = trierMemos(filtrerMemos(memos, filtres, { lieux, aujourdhui }));
    // Le mémo ouvert depuis la cloche, en tête
    const i = liste.findIndex((m) => m.id === memoChoisi);
    return i > 0 ? [liste[i], ...liste.slice(0, i), ...liste.slice(i + 1)] : liste;
  }, [memos, recherche, type, lieuId, responsableId, rappels, mesRappels, memoChoisi]); // eslint-disable-line react-hooks/exhaustive-deps
  const affiches = trouves.slice(0, nombre);

  useEffect(() => {
    if (!memoChoisi) return;
    document.getElementById(`memo-${memoChoisi}`)?.scrollIntoView({ block: "center" });
  }, [memoChoisi]);

  const dus = memos.filter((m) => rappelDu(m, aujourdhui));
  const mesDus = dus.filter((m) => m.responsableId === moi.id).length;
  const aVenir = memos.filter((m) => m.rappelLe && !m.faitLe && !rappelDu(m, aujourdhui)).length;
  const actifs = [recherche, type, lieuId, responsableId, rappels, mesRappels].filter(Boolean).length;
  const ouvrirContact = (canal, personne) => { setEnvoi({ canal, personne }); setFormulaire(false); setEdition(null); setGroupe(false); };
  const commun = { module, personnes, lieux: listeLieux, administrateurs, moi };
  const personne = personnes.find((p) => `${p.type}:${p.cibleId}` === personneId);
  const teinte = TEINTE_MODULE[module];

  const puce = (actif, onClick, contenu, couleur = teinte.couleur) => (
    <button type="button" onClick={onClick} aria-pressed={actif} style={{
      display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 11px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit",
      fontSize: 12.5, fontWeight: 700, border: `1px solid ${actif ? couleur : "var(--border)"}`, background: actif ? couleur : "var(--surface)", color: actif ? "#fff" : "var(--text)",
    }}>{contenu}</button>
  );

  return (
    <div className="conteneur-page">
      {entete}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Chiffre valeur={memos.length} label="mémos" teinte={teinte} />
        <Chiffre valeur={dus.length} label={dus.length > 1 ? "rappels à faire" : "rappel à faire"} teinte={dus.length ? TEINTES.rouge : TEINTES.vert} onClick={() => { setRappels(rappels === "DUS" ? "" : "DUS"); setMesRappels(false); }} actif={rappels === "DUS"} />
        <Chiffre valeur={mesDus} label={mesDus > 1 ? "pour moi aujourd'hui" : "pour moi aujourd'hui"} teinte={mesDus ? TEINTES.ambre : TEINTES.neutre} onClick={() => { setMesRappels(!mesRappels); setRappels(""); }} actif={mesRappels} />
        <Chiffre valeur={aVenir} label="rappels à venir" teinte={TEINTES.bleu} onClick={() => { setRappels(rappels === "A_FAIRE" ? "" : "A_FAIRE"); setMesRappels(false); }} actif={rappels === "A_FAIRE"} />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 10 }}>
        <button type="button" onClick={() => { setFormulaire((v) => !v); setEdition(null); setEnvoi(null); setGroupe(false); }} style={{
          display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: "inherit",
          background: teinte.degrade, color: "#fff", fontSize: 14, fontWeight: 700,
        }}><Icone nom="plus" taille={17} />{formulaire ? "Annuler" : "Nouveau mémo"}</button>
        {listeLieux.length > 0 && (
          <button type="button" onClick={() => { setGroupe((v) => !v); setFormulaire(false); setEnvoi(null); setEdition(null); }} aria-pressed={groupe} style={{
            display: "inline-flex", alignItems: "center", gap: 7, padding: "9px 14px", borderRadius: 12, cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700,
            border: `1.5px solid ${teinte.couleur}`, background: groupe ? teinte.fond : "var(--surface)", color: "var(--text)",
          }}>📣 Écrire à tous</button>
        )}
        {personnes.some((p) => p.telephone || p.courriel) && (
          <select value={personneId} onChange={(e) => setPersonneId(e.target.value)} aria-label="Joindre quelqu'un" style={{ ...champStyle, width: "auto", maxWidth: "100%", marginBottom: 0 }}>
            <option value="">📞 Joindre quelqu'un…</option>
            {personnes.filter((p) => p.telephone || p.courriel).map((p) => <option key={`${p.type}:${p.cibleId}`} value={`${p.type}:${p.cibleId}`}>{p.libelle} — {p.detail}</option>)}
          </select>
        )}
        {personne && <BoutonsContact personne={personne} onContact={(canal, p) => { ouvrirContact(canal, p); setPersonneId(""); }} />}
      </div>

      {envoi && <Composer key={`${envoi.canal}:${envoi.personne.cibleId}`} module={module} canal={envoi.canal} personne={envoi.personne} textosDirects={textosDirects} courrielConfigure={courrielConfigure} onFini={() => setEnvoi(null)} />}
      {formulaire && <FormulaireMemo {...commun} onFini={() => setFormulaire(false)} />}
      {groupe && <EnvoiGroupe module={module} lieux={listeLieux} textosDirects={textosDirects} courrielConfigure={courrielConfigure} onFini={() => setGroupe(false)} />}

      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 12, marginBottom: 14 }}>
        <div style={{ position: "relative", marginBottom: 8 }}>
          <span style={{ position: "absolute", left: 10, top: 9, color: "var(--text-muted)" }}><Icone nom="loupe" taille={16} /></span>
          <input type="search" value={recherche} onChange={(e) => { setRecherche(e.target.value); setNombre(PAR_PAGE); }} placeholder="Chercher un nom, un mot du mémo…" aria-label="Chercher" style={{ ...champStyle, paddingLeft: 34, marginBottom: 0 }} />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
          {puce(!type, () => setType(""), "Tous")}
          {TYPES_MEMO.map((t) => <span key={t.code}>{puce(type === t.code, () => setType(type === t.code ? "" : t.code), `${t.icone} ${t.label}`, t.couleur)}</span>)}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {listeLieux.length > 1 && (
            <select value={lieuId} onChange={(e) => setLieuId(e.target.value)} aria-label={module === "IMMO" ? "Immeuble" : "Bâtiment"} style={{ ...champStyle, width: "auto", maxWidth: "100%", marginBottom: 0 }}>
              <option value="">{module === "IMMO" ? "Tous les immeubles" : "Tous les bâtiments"}</option>
              {listeLieux.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
            </select>
          )}
          {administrateurs.length > 1 && (
            <select value={responsableId} onChange={(e) => setResponsableId(e.target.value)} aria-label="Administrateur" style={{ ...champStyle, width: "auto", maxWidth: "100%", marginBottom: 0 }}>
              <option value="">Tous les administrateurs</option>
              {administrateurs.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
            </select>
          )}
          {puce(mesRappels, () => { setMesRappels(!mesRappels); setRappels(""); }, "🔔 Mes rappels")}
          {actifs > 0 && <button type="button" onClick={() => { setRecherche(""); setType(""); setLieuId(""); setResponsableId(""); setRappels(""); setMesRappels(false); }} style={{ background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Tout effacer</button>}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "0 2px 8px", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{trouves.length} mémo{trouves.length > 1 ? "s" : ""}{actifs ? " trouvés" : ""}</span>
        {rappels === "DUS" && <Pastille couleur="var(--danger)" fond="var(--danger-fond)">Rappels d'aujourd'hui ou en retard</Pastille>}
      </div>
      {trouves.length === 0 && (
        <p style={{ fontSize: 13.5, color: "var(--text-muted)", background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 14, padding: 16, textAlign: "center" }}>
          {memos.length === 0 ? `Aucun mémo encore. Note un appel, une visite, une plainte ou une entente avec un ${module === "IMMO" ? "locataire" : "copropriétaire"} — depuis sa fiche ou ici.` : "Aucun mémo ne correspond à ces filtres."}
        </p>
      )}
      {affiches.map((m) => (edition?.id === m.id
        ? <FormulaireMemo key={m.id} {...commun} memo={m} onFini={() => setEdition(null)} />
        : <CarteMemo key={m.id} module={module} memo={m} surligne={m.id === memoChoisi} onContact={ouvrirContact} onModifier={(x) => { setEdition(x); setFormulaire(false); }} />))}
      {trouves.length > nombre && (
        <button type="button" onClick={() => setNombre((n) => n + PAR_PAGE)} style={{ width: "100%", padding: 11, borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13.5, color: "var(--text)" }}>
          Voir {Math.min(PAR_PAGE, trouves.length - nombre)} de plus ({trouves.length - nombre} autres)
        </button>
      )}
    </div>
  );
}

function Chiffre({ valeur, label, teinte, onClick, actif }) {
  const contenu = (
    <>
      <span style={{ fontSize: 24, fontWeight: 800, color: teinte.couleur, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{valeur}</span>
      <span style={{ fontSize: 12.5, color: "var(--text-muted)", fontWeight: 600 }}>{label}</span>
    </>
  );
  const style = {
    display: "flex", flexDirection: "column", gap: 4, textAlign: "left", padding: "12px 14px", borderRadius: 14, fontFamily: "inherit",
    border: `1px solid ${actif ? teinte.couleur : "var(--border)"}`, boxShadow: actif ? `0 0 0 3px color-mix(in srgb, ${teinte.couleur} 22%, transparent)` : "none",
    background: `linear-gradient(150deg, color-mix(in srgb, ${teinte.couleur} 10%, var(--surface)) 0%, var(--surface) 75%)`,
  };
  return onClick ? <button type="button" onClick={onClick} aria-pressed={actif} style={{ ...style, cursor: "pointer", color: "inherit" }}>{contenu}</button> : <div style={style}>{contenu}</div>;
}
