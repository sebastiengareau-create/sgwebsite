"use client";

// Accueil des Documents : en tête, le bureau illustré (BureauDocuments.js)
// — un classeur par destinataire, ses modèles en dossiers, le bac des
// courriels du mois —, puis la recherche, le choix des lettres aux employés
// ou aux clients et une carte par modèle (lib/documentsVisuel.js) : ses
// champs remplis tout seuls, ce qui reste à compléter, son usage par
// courriel ; Rédiger, Modifier, Envoi groupé.

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CHAMPS, DESTINATAIRES } from "@/lib/documents";
import {
  COULEURS_DESTINATAIRES, pluriel, libelleDestinataires, resumeModele, usageModeles, usageDe, resumeDocuments, phraseDocuments,
  tiroirsClasseur, filtrerModeles, quandLisible,
} from "@/lib/documentsVisuel";
import HeroRue from "../../components/HeroRue";
import { Icone, BoutonPlein, BoutonContour, Avatar, Pastille, FOND_MARQUE } from "../../components/StyleSection";
import BureauDocuments from "./BureauDocuments";

// Cartes : deux colonnes au bureau, une au téléphone ; le modèle en
// modification prend toute la largeur
const GRILLE = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 360px), 1fr))", gap: 12, alignItems: "start" };

// envois : l'historique des courriels de la dernière année, sans les
// destinataires ni le texte (usage des modèles et courriels du mois) ;
// visuel : ciel du moment et prénom
export default function DocumentsClient({ modeles, destinataires, pour, envois = [], visuel = null, nomEntreprise = "" }) {
  const router = useRouter();
  const [nouveau, setNouveau] = useState(false);
  const [enEdition, setEnEdition] = useState(null);
  const [destinataire, setDestinataire] = useState("");
  const [recherche, setRecherche] = useState("");
  const [choisi, setChoisi] = useState(null);

  const usage = useMemo(() => usageModeles(envois), [envois]);
  const resume = useMemo(() => resumeDocuments(modeles, envois, destinataires), [modeles, envois, destinataires]);
  const tiroirs = useMemo(() => tiroirsClasseur(modeles, destinataires, usage), [modeles, destinataires, usage]);
  const liste = filtrerModeles(modeles, { destinataire, terme: recherche });

  function apresEnregistrement() {
    setNouveau(false);
    setEnEdition(null);
    router.refresh();
  }
  function choisirTiroir(d) {
    setDestinataire((x) => (x === d ? "" : d));
    setChoisi(null);
  }
  // Onglet d'un dossier : sa carte en vue, surlignée
  function montrerModele(id) {
    setDestinataire("");
    setRecherche("");
    setChoisi(id);
  }
  useEffect(() => {
    if (!choisi) return;
    const t = setTimeout(() => document.getElementById(`modele-${choisi}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
    return () => clearTimeout(t);
  }, [choisi]);

  const puces = [
    `📄 ${pluriel(resume.total, "modèle")}`,
    ...destinataires.length > 1 ? destinataires.map((d) => `${d === "EMPLOYE" ? "👷" : "🙋"} ${resume.parDestinataire[d]} aux ${libelleDestinataires(d)}`) : [],
    `✉️ ${pluriel(resume.mois.courriels, "courriel")} ce mois-ci`,
    resume.mois.echecs > 0 && `⚠️ ${pluriel(resume.mois.echecs, "échec")}`,
    resume.dernier && `🕘 dernier envoi ${quandLisible(resume.dernier.date)}`,
  ].filter(Boolean);

  return (
    <div className="conteneur-page">
      {visuel && (
        <HeroRue
          visuel={visuel} badge="📄 DOCUMENTS" phrase={phraseDocuments(resume, destinataires)} puces={puces}
          scene={<BureauDocuments tiroirs={tiroirs} envoisMois={resume.mois.courriels} choisi={destinataire} visuel={visuel} nomEntreprise={nomEntreprise}
            onTiroir={choisirTiroir} onModele={montrerModele} onHistorique={() => router.push("/gerant/documents/historique")} />}
        >
          <div style={{ marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
            Lettres prêtes à imprimer ou à envoyer, remplies à partir de la fiche d&apos;un employé ou d&apos;un client.
          </div>
        </HeroRue>
      )}

      {pour && (
        <div style={{
          position: "relative", overflow: "hidden", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "14px 0 0",
          background: `linear-gradient(150deg, color-mix(in srgb, ${COULEURS_DESTINATAIRES[destinataires[0]]} 10%, var(--surface)) 0%, var(--surface) 70%)`,
          border: "1px solid var(--border)", borderRadius: 16, padding: "12px 16px 12px 20px",
        }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: COULEURS_DESTINATAIRES[destinataires[0]] }} />
          <Avatar nom={pour.nom} taille={40} />
          <span style={{ flex: 1, minWidth: 180, fontSize: 14 }}>
            Lettre pour <strong>{pour.nom}</strong> — choisis un modèle, puis « Rédiger ».
          </span>
          <Link href="/gerant/documents" style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-ombre)", textDecoration: "none" }}>Voir tous les modèles</Link>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, margin: "14px 0" }}>
        <BoutonPlein icone={nouveau ? null : "plus"} onClick={() => { setNouveau((v) => !v); setEnEdition(null); }}>
          {nouveau ? "Annuler" : "Nouveau modèle"}
        </BoutonPlein>
        <BoutonContour href="/gerant/documents/historique" icone="horloge">Historique des courriels</BoutonContour>
      </div>

      {nouveau && <FormulaireModele destinataires={destinataires} onEnregistre={apresEnregistrement} onAnnule={() => setNouveau(false)} />}

      {/* Lettres aux employés ou aux clients */}
      {destinataires.length > 1 && (
        <div role="tablist" aria-label="Modèles à afficher" style={{ display: "grid", gridTemplateColumns: `repeat(${destinataires.length + 1}, minmax(0, 1fr))`, gap: 8, marginBottom: 10 }}>
          {["", ...destinataires].map((d) => {
            const actif = destinataire === d;
            const couleur = d ? COULEURS_DESTINATAIRES[d] : "var(--marque, var(--accent))";
            return (
              <button key={d || "tous"} type="button" role="tab" aria-selected={actif} onClick={() => { setDestinataire(d); setChoisi(null); }} className="carte-chiffre-lien" style={{
                position: "relative", overflow: "hidden", textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: "10px 12px 10px 16px", borderRadius: 14, minWidth: 0,
                border: `1.5px solid ${actif ? "transparent" : "var(--border)"}`,
                background: actif ? (d ? `linear-gradient(135deg, ${couleur}, color-mix(in srgb, ${couleur} 70%, #000))` : FOND_MARQUE) : `linear-gradient(150deg, color-mix(in srgb, ${couleur} 10%, var(--surface)) 0%, var(--surface) 75%)`,
                color: actif ? "#fff" : "var(--text)",
              }}>
                {!actif && <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: couleur }} />}
                <span style={{ display: "block", fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d ? `${libelleDestinataires(d).charAt(0).toUpperCase()}${libelleDestinataires(d).slice(1)}` : "Tous"}</span>
                <span style={{ display: "block", fontSize: 22, fontWeight: 800, lineHeight: 1.15, color: actif ? "#fff" : couleur }}>{d ? resume.parDestinataire[d] : resume.total}</span>
              </button>
            );
          })}
        </div>
      )}

      <div style={{ position: "relative", marginBottom: 12 }}>
        <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", display: "flex" }}>
          <Icone nom="loupe" taille={18} couleur="var(--text-muted)" />
        </span>
        <input
          value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom du modèle ou mot dans la lettre…" aria-label="Chercher un modèle"
          style={{ width: "100%", padding: "11px 12px 11px 40px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 14, boxSizing: "border-box" }}
        />
      </div>

      <div style={GRILLE}>
        {liste.map((m) => enEdition === m.id ? (
          <div key={m.id} id={`modele-${m.id}`} style={{ gridColumn: "1 / -1" }}>
            <FormulaireModele modele={m} destinataires={destinataires} onEnregistre={apresEnregistrement} onAnnule={() => setEnEdition(null)} />
          </div>
        ) : (
          <CarteModele key={m.id} m={m} usage={usageDe(usage, m)} pour={pour} surligne={choisi === m.id} onModifier={() => { setEnEdition(m.id); setNouveau(false); }} />
        ))}
      </div>
      {liste.length === 0 && (
        <div style={{ textAlign: "center", padding: "30px 16px", background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16, color: "var(--text-muted)", fontSize: 14 }}>
          {recherche.trim() ? `Aucun modèle ne correspond à « ${recherche.trim()} ».` : "Aucun modèle ici — « Nouveau modèle » pour en créer un."}
        </div>
      )}
    </div>
  );
}

// Une lettre en vignette : la page, son en-tête à la couleur du destinataire
function PageVignette({ couleur }) {
  return (
    <span aria-hidden="true" style={{ flexShrink: 0, width: 42, height: 54, borderRadius: 4, background: "#fffdf6", border: "1px solid #d8d1bf", boxShadow: "2px 3px 0 rgba(0,0,0,0.08)", padding: "6px 6px 0", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 3 }}>
      <span style={{ height: 4, width: "60%", borderRadius: 2, background: couleur }} />
      {[90, 100, 75, 100, 60].map((l, k) => <span key={k} style={{ height: 2, width: `${l}%`, borderRadius: 1, background: "#d8d1bf" }} />)}
    </span>
  );
}

function CarteModele({ m, usage, pour, surligne, onModifier }) {
  const r = resumeModele(m);
  const couleur = COULEURS_DESTINATAIRES[m.destinataire] || "#7c838c";
  return (
    <article id={`modele-${m.id}`} className="carte-lien" style={{
      position: "relative", overflow: "hidden", borderRadius: 16, padding: "14px 16px 14px 20px", minWidth: 0,
      background: `linear-gradient(160deg, color-mix(in srgb, ${couleur} 7%, var(--surface)) 0%, var(--surface) 55%)`,
      border: `1px solid ${surligne ? couleur : "var(--border)"}`,
      boxShadow: surligne ? `0 0 0 3px color-mix(in srgb, ${couleur} 30%, transparent)` : undefined,
    }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: couleur }} />
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <PageVignette couleur={couleur} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 16, fontWeight: 800, minWidth: 0 }}>{m.nom}</span>
            <Pastille couleur={couleur} fond={`color-mix(in srgb, ${couleur} 14%, transparent)`}>{DESTINATAIRES[m.destinataire]?.libelle || m.destinataire}</Pastille>
          </div>
          {r.objet && <div style={{ fontSize: 12.5, color: "var(--text-muted)", fontStyle: "italic", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>« {r.objet} »</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 7 }}>
            {r.champs.length > 0 && (
              <span title={r.libellesChamps.join(" · ")} style={puce(couleur)}>🔗 {pluriel(r.champs.length, "champ")} rempli{r.champs.length > 1 ? "s" : ""} tout seul{r.champs.length > 1 ? "s" : ""}</span>
            )}
            {r.aCompleter > 0 && <span title="Passages entre [crochets] à écrire à la main avant d'imprimer" style={puce("#d08a12")}>✍️ {r.aCompleter} à compléter</span>}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 7 }}>
            {usage.courriels > 0
              ? <>✉️ Envoyée par courriel {usage.courriels} fois · dernière fois {quandLisible(usage.dernier)}</>
              : "Pas encore envoyée par courriel cette année"}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <Link href={`/gerant/documents/rediger?modele=${m.id}${pour ? `&pour=${pour.id}` : ""}`} style={{ ...bouton, flex: "1 1 120px", background: FOND_MARQUE, borderColor: "transparent", color: "#fff" }}>
          <Icone nom="crayon" taille={15} /> Rédiger
        </Link>
        <button type="button" onClick={onModifier} style={{ ...bouton, flex: "1 1 90px" }}>Modifier</button>
        {m.destinataire === "CLIENT" && !pour && (
          <Link href={`/gerant/documents/envoi-groupe?modele=${m.id}`} style={{ ...bouton, flex: "1 1 150px", color: couleur, borderColor: `color-mix(in srgb, ${couleur} 45%, var(--border))` }}>
            <Icone nom="utilisateurs" taille={15} /> Envoi groupé
          </Link>
        )}
      </div>
    </article>
  );
}

const puce = (couleur) => ({ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 9px", borderRadius: 999, fontSize: 11.5, fontWeight: 700, color: couleur, background: `color-mix(in srgb, ${couleur} 12%, transparent)` });

const bouton = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13, fontWeight: 700, padding: "9px 14px", borderRadius: 10,
  border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", cursor: "pointer", textDecoration: "none", fontFamily: "inherit", boxSizing: "border-box",
};
const boutonSecondaire = bouton;

// Création (sans modele) ou modification d'un modèle
function FormulaireModele({ modele, destinataires, onEnregistre, onAnnule }) {
  const [nom, setNom] = useState(modele?.nom || "");
  const [destinataire, setDestinataire] = useState(modele?.destinataire || destinataires[0]);
  const [contenu, setContenu] = useState(modele?.contenu || "");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const zoneTexte = useRef(null);

  // Insère {champ} là où est le curseur
  function insererChamp(cle) {
    const zone = zoneTexte.current;
    const debut = zone?.selectionStart ?? contenu.length;
    const fin = zone?.selectionEnd ?? contenu.length;
    const jeton = `{${cle}}`;
    setContenu(contenu.slice(0, debut) + jeton + contenu.slice(fin));
    requestAnimationFrame(() => {
      zone?.focus();
      zone?.setSelectionRange(debut + jeton.length, debut + jeton.length);
    });
  }

  async function enregistrer() {
    setEnCours(true);
    setErreur("");
    const res = await fetch(modele ? `/api/documents/modeles/${modele.id}` : "/api/documents/modeles", {
      method: modele ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, destinataire, contenu }),
    });
    setEnCours(false);
    if (!res.ok) return setErreur((await res.json().catch(() => ({}))).erreur || "Erreur lors de l'enregistrement.");
    onEnregistre();
  }

  async function supprimer() {
    if (!window.confirm(`Supprimer le modèle « ${modele.nom} » ?`)) return;
    setEnCours(true);
    const res = await fetch(`/api/documents/modeles/${modele.id}`, { method: "DELETE" });
    setEnCours(false);
    if (!res.ok) return setErreur((await res.json().catch(() => ({}))).erreur || "Erreur lors de la suppression.");
    onEnregistre();
  }

  return (
    <div style={{ background: "var(--surface)", border: "1.5px solid var(--marque, var(--accent))", borderRadius: 16, padding: 16, marginBottom: 18 }}>
      <label className="etiquette">Nom du modèle</label>
      <input value={nom} onChange={(e) => setNom(e.target.value)} className="champ" placeholder="ex. Lettre de référence" />
      {destinataires.length > 1 && (
        <>
          <label className="etiquette">Destinataire</label>
          <select value={destinataire} onChange={(e) => setDestinataire(e.target.value)} className="champ">
            {destinataires.map((d) => <option key={d} value={d}>{DESTINATAIRES[d].libelle}</option>)}
          </select>
        </>
      )}
      <label className="etiquette">Texte de la lettre</label>
      <textarea ref={zoneTexte} value={contenu} onChange={(e) => setContenu(e.target.value)} className="champ" rows={16} style={{ fontFamily: "inherit", lineHeight: 1.5, resize: "vertical" }} />
      <div style={{ fontSize: 11, color: "var(--text-muted)", margin: "8px 0 6px" }}>
        Champs remplis automatiquement — touche pour l'insérer. Écris entre [crochets] ce qui reste à compléter à la main.
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {Object.entries(CHAMPS[destinataire]).map(([cle, libelle]) => (
          <button key={cle} type="button" onClick={() => insererChamp(cle)} title={`{${cle}}`} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "5px 11px", borderRadius: 999, fontSize: 12, fontWeight: 600, border: "none", background: `color-mix(in srgb, ${COULEURS_DESTINATAIRES[destinataire] || "#7c838c"} 13%, transparent)`, color: COULEURS_DESTINATAIRES[destinataire] || "var(--text)", cursor: "pointer" }}>
            <span style={{ fontWeight: 800 }}>+</span>
            {libelle}
          </button>
        ))}
      </div>
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12, marginBottom: 0 }}>{erreur}</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        <button onClick={enregistrer} disabled={enCours} style={{ ...boutonSecondaire, background: FOND_MARQUE, borderColor: "transparent", color: "#fff" }}>Enregistrer</button>
        <button onClick={onAnnule} disabled={enCours} style={boutonSecondaire}>Annuler</button>
        {modele && (
          <button onClick={supprimer} disabled={enCours} style={{ ...boutonSecondaire, marginLeft: "auto", color: "var(--danger)" }}>
            <Icone nom="poubelle" taille={15} /> Supprimer
          </button>
        )}
      </div>
    </div>
  );
}
