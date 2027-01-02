"use client";

// Bail officiel : en premier choix, la plateforme du TAL (lib/bailTal.js) :
// le bail se remplit et se signe sur la plateforme du TAL ; la fiche reprend les données du bail dans l'ordre
// du formulaire, avec un bouton « Copier » par case ; le PDF signé se dépose
// ensuite ici (documents du bail, catégorie BAIL_TAL, visible au locataire).
// Mode côte à côte (fiche à gauche, plateforme à droite) : tal/CoteACote.js.
// Autre choix : le formulaire obligatoire rempli par l'appli et signé en
// ligne (lib/pdfBailFormulaire.js).

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { TEINTES } from "../../../components/StyleSection";
import { ficheBailTal, texteFiche, manquesFiche, URL_BAIL_TAL, URL_FORMULAIRE_TAL, CATEGORIE_BAIL_TAL, JOURS_CONSERVATION_TAL, formulaireBailValide } from "@/lib/bailTal";
import { dateLisible, nomsLocataires } from "@/lib/immobilierCalculs";
import { TEINTE_IMMO, Section, BoutonTexte, Erreur, champStyle, labelStyle, boutonPrincipal, aujourdhui, lien } from "../../ui";

// Copie dans le presse-papiers, même sans l'API moderne (page en http)
async function copier(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    const zone = document.createElement("textarea");
    zone.value = texte;
    zone.setAttribute("readonly", "");
    zone.style.position = "fixed";
    zone.style.opacity = "0";
    document.body.appendChild(zone);
    zone.select();
    const ok = document.execCommand("copy");
    zone.remove();
    return ok;
  }
}

function BoutonCopier({ texte, libelle = "Copier", style }) {
  const [fait, setFait] = useState(false);
  const vide = !texte;
  return (
    <button
      type="button"
      disabled={vide}
      onClick={async () => { if (await copier(texte)) { setFait(true); setTimeout(() => setFait(false), 1500); } }}
      className="bouton-copier"
      style={{ opacity: vide ? 0.35 : 1, ...style }}
      aria-label={vide ? "Rien à copier" : `${libelle} : ${texte}`}
    >
      {fait ? "✓ Copié" : libelle}
    </button>
  );
}

const etape = { border: "1px solid var(--border)", borderRadius: 12, padding: "12px 14px", marginBottom: 10, background: "var(--surface-alt)" };
const titreEtape = { fontSize: 14, fontWeight: 800, margin: "0 0 4px", display: "flex", alignItems: "center", gap: 8 };
const numero = { width: 22, height: 22, borderRadius: 999, background: "var(--accent)", color: "#221f18", fontSize: 12.5, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 };
const texte = { fontSize: 13, margin: "0 0 10px", lineHeight: 1.5 };

// Le formulaire rempli par l'appli n'est offert que tant qu'il est valide
// (FORMULAIRE_BAIL_VALIDE_JUSQUAU, lib/bailTal.js)
const formulaireEchu = () => !formulaireBailValide(aujourdhui());

export default function BailOfficiel({ bail, officiel, locateur }) {
  const { document: doc, reconduction, origine } = officiel;
  const [depot, setDepot] = useState(false);
  const TITRE = "Bail officiel";

  if (doc) {
    const genere = doc.genre === "BAIL_FORMULAIRE";
    const demandes = (doc.signatures || []).filter((x) => x.statut !== "ANNULE");
    const signees = demandes.filter((x) => x.statut === "SIGNE").length;
    const attente = genere && !doc.signeLe;
    return (
      <Section
        titre={TITRE} icone="presse" teinte={attente ? TEINTES.ambre : TEINTES.vert}
        sousTitre={
          doc.signeLe ? `Signé électroniquement le ${dateLisible(doc.signeLe)}`
            : attente ? (demandes.length ? `Formulaire rempli — signatures : ${signees} sur ${demandes.length}` : "Formulaire rempli — à faire signer")
              : doc.date ? `Signé le ${dateLisible(doc.date)}, déposé ici` : "Signé et déposé ici"
        }
        droite={<BoutonTexte onClick={() => setDepot((v) => !v)}>{depot ? "Annuler" : "Refaire"}</BoutonTexte>}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13.5 }}>
          <a href={`/api/immobilier/documents/${doc.id}${doc.signeLe ? "?version=signee" : ""}`} target="_blank" rel="noreferrer" style={{ ...lien, fontWeight: 700 }}>🏛️ {doc.titre}{doc.signeLe ? " (avec les signatures)" : ""}</a>
          {!doc.signeLe && signees > 0 && <a href={`/api/immobilier/documents/${doc.id}?version=signatures`} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 12.5, fontWeight: 700 }}>👁 signatures reçues ({signees} sur {demandes.length})</a>}
          <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
            {genere ? "rempli par l'appli" : "déposé"} le {dateLisible(doc.creeLe)}{doc.visibleLocataire ? " · visible dans l'espace du locataire" : " · pas montré au locataire"}
          </span>
        </div>
        {attente && <p style={{ ...texte, margin: "8px 0 0" }}>Le suivi des signatures (liens, relances) se fait dans <strong>Documents du bail</strong>, plus bas. Signé sur papier ? Dépose le bail numérisé avec « Refaire ».</p>}
        {depot && <PreparerOuDeposer bail={bail} officiel={officiel} locateur={locateur} onFini={() => setDepot(false)} />}
      </Section>
    );
  }

  if (reconduction) {
    return (
      <Section
        titre={TITRE} icone="presse" teinte={TEINTES.neutre}
        sousTitre="Reconduction : pas de nouveau formulaire"
        droite={<BoutonTexte onClick={() => setDepot((v) => !v)}>{depot ? "Annuler" : "Préparer ou déposer"}</BoutonTexte>}
      >
        <p style={{ ...texte, margin: 0 }}>
          Ce bail continue celui du {dateLisible(origine.dateDebut)} avec le même locataire : il se reconduit de plein droit, sans nouveau formulaire. Le bail officiel reste celui signé au début.{" "}
          {origine.document
            ? <a href={`/api/immobilier/documents/${origine.document.id}`} target="_blank" rel="noreferrer" style={{ ...lien, fontWeight: 700 }}>🏛️ Ouvrir le bail officiel</a>
            : <>Il n'est pas encore déposé : <Link href={`/immobilier/baux/${origine.id}`} style={{ ...lien, fontWeight: 700 }}>dépose-le dans le bail du {dateLisible(origine.dateDebut)}</Link>.</>}
        </p>
        {depot && <PreparerOuDeposer bail={bail} officiel={officiel} locateur={locateur} onFini={() => setDepot(false)} />}
      </Section>
    );
  }

  // Bail commencé depuis longtemps ou terminé : seulement le dépôt du bail signé (papier numérisé ou PDF)
  if (!officiel.nouveau) {
    return (
      <Section
        titre={TITRE} icone="presse" teinte={TEINTES.neutre}
        sousTitre="Aucun bail signé ici"
        droite={<BoutonTexte onClick={() => setDepot((v) => !v)}>{depot ? "Annuler" : "Préparer ou déposer"}</BoutonTexte>}
      >
        <p style={{ ...texte, margin: 0 }}>Remplis le bail sur la plateforme du TAL{formulaireEchu() ? "" : " (ou fais remplir le formulaire par l'appli)"}, ou dépose le bail déjà signé (PDF, ou papier numérisé) pour le garder ici et le montrer au locataire.</p>
        {depot && <PreparerOuDeposer bail={bail} officiel={officiel} locateur={locateur} onFini={() => setDepot(false)} />}
      </Section>
    );
  }

  return (
    <Section titre={TITRE} icone="presse" teinte={TEINTE_IMMO} sousTitre="Le formulaire obligatoire, rempli et signé sur la plateforme du TAL">
      <div style={etape}>
        <PlateformeTal bail={bail} />
        <p style={{ ...titreEtape, marginTop: 16 }}><span style={numero}>2</span> Recopier les renseignements du bail</p>
        <Fiche bail={bail} officiel={officiel} locateur={locateur} ouvertAuDepart={false} />
        <p style={{ ...titreEtape, marginTop: 16 }}><span style={numero}>3</span> Déposer le bail signé</p>
        <Depot bail={bail} />
      </div>
      {formulaireEchu() ? <AncienFormulaire /> : (
        <details style={{ ...etape, marginBottom: 0 }}>
          <summary style={{ ...titreEtape, cursor: "pointer", margin: 0 }}>Autre choix : bail rempli par l'appli et signé en ligne</summary>
          <div style={{ marginTop: 12 }}>
            <FormulaireRempli bail={bail} officiel={officiel} locateur={locateur} />
          </div>
        </details>
      )}
    </Section>
  );
}

// Premier choix : le formulaire du TAL, rempli et signé sur sa plateforme
// (mode côte à côte : tal/CoteACote.js)
function PlateformeTal({ bail }) {
  return (
    <>
      <p style={titreEtape}><span style={numero}>1</span> Remplir et signer sur la plateforme du TAL</p>
      <p style={texte}>
        Le formulaire officiel du TAL, toujours à jour, s'achète et se remplit en ligne. Chaque partie signe à partir de son courriel.
        Le TAL ne garde le bail que {JOURS_CONSERVATION_TAL} jours : télécharge-le et dépose-le ici dès qu'il est signé.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <Link href={`/immobilier/baux/${bail.id}/tal`} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", display: "inline-block", textDecoration: "none" }}>🏛️ Remplir le bail du TAL côte à côte</Link>
        <a href={URL_FORMULAIRE_TAL} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 13 }}>ou ouvrir le formulaire dans un onglet ↗</a>
        <a href={URL_BAIL_TAL} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 13 }}>Page d'information du TAL ↗</a>
      </div>
      <p style={{ ...texte, fontSize: 12, color: "var(--text-muted)", margin: "6px 0 0" }}>Côte à côte : la fiche à gauche, avec le menu, et la plateforme du TAL à droite — copier, coller, puis déposer le bail signé, sans changer d'onglet.</p>
    </>
  );
}

// Depuis le 1er janvier 2027 : seul le formulaire du TAL vaut pour un nouveau bail
function AncienFormulaire() {
  return (
    <p style={{ ...texte, fontSize: 12.5, color: "var(--text-muted)", margin: "0 2px" }}>
      Le formulaire que l'appli remplissait n'est plus valide pour un bail conclu depuis le 1er janvier 2027 : le nouveau formulaire s'obtient seulement auprès du TAL (en ligne, ou sur papier).
    </p>
  );
}

function PreparerOuDeposer({ bail, officiel, locateur, onFini }) {
  return (
    <div style={{ marginTop: 12 }}>
      <div style={etape}><PlateformeTal bail={bail} /></div>
      {!formulaireEchu() && (
        <details style={etape}>
          <summary style={{ ...titreEtape, cursor: "pointer", margin: 0 }}>Autre choix : bail rempli par l'appli et signé en ligne</summary>
          <div style={{ marginTop: 12 }}>
            <FormulaireRempli bail={bail} officiel={officiel} locateur={locateur} onFini={onFini} />
          </div>
        </details>
      )}
      <div style={{ ...etape, marginBottom: 0 }}>
        <p style={titreEtape}>Ou déposer un bail déjà signé</p>
        <Depot bail={bail} onFini={onFini} />
      </div>
    </div>
  );
}

// Le formulaire obligatoire rempli par l'appli (BAIL_FORMULAIRE), à faire
// signer en ligne par le locateur et les locataires
function FormulaireRempli({ bail, officiel, locateur, onFini }) {
  const router = useRouter();
  const [signer, setSigner] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const { alertes } = manquesFiche(ficheBailTal({ bail, entreprise: locateur, locateur: locateur.fiche, loyerAncien: officiel.loyerAncien }));
  const sansCourriel = bail.locataires.filter((l) => !l.courriel);
  async function generer() {
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/immobilier/baux/${bail.id}/documents`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "BAIL_FORMULAIRE", dateAvis: aujourdhui(), faireSigner: signer }),
    });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Préparation impossible.");
    if (data.signature?.envoi?.erreur) setErreur(`Bail prêt et signatures demandées, mais courriels non envoyés : ${data.signature.envoi.erreur} Transmets les liens depuis Documents du bail.`);
    router.refresh();
    onFini?.();
  }
  return (
    <>
      <p style={titreEtape}>Bail rempli par l'appli</p>
      <p style={texte}>
        Le formulaire obligatoire du bail de logement, rempli avec les données du bail (sections A à H), puis signé en ligne par le locateur et chaque locataire.
        Les signatures se placent dans la section H et le certificat de signature est joint.
      </p>
      <p style={{ ...texte, fontSize: 12.5 }}>
        Locateur : <strong>{(locateur.fiche?.locateurs || []).map((l) => l.nom).filter(Boolean).join(" et ") || "à inscrire"}</strong>
        {" · "}<Link href="/immobilier/locateur" style={{ ...lien, fontWeight: 700 }}>Fiche du locateur (adresse, téléphones…)</Link>
      </p>
      <p style={{ ...texte, fontSize: 12, color: "var(--text-muted)" }}>Formulaire de la Régie du logement : valide pour les baux conclus jusqu'au 31 décembre 2026.</p>
      {alertes.length > 0 && (
        <ul style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 600, margin: "0 0 10px 18px", padding: 0 }}>
          {alertes.map((a) => <li key={a}>{a.replace(/^[A-H] · /, "").replace("sur la plateforme du TAL", "en ligne")}</li>)}
        </ul>
      )}
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, margin: "0 0 12px", cursor: "pointer" }}>
        <input type="checkbox" checked={signer} onChange={(e) => setSigner(e.target.checked)} style={{ marginTop: 2 }} />
        <span>Faire signer en ligne par le locateur et {bail.locataires.length > 1 ? "les locataires" : "le locataire"}
          <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{signer ? `Chacun reçoit un lien personnel par courriel${sansCourriel.length ? ` (sans courriel : ${sansCourriel.map((l) => l.nom).join(", ")} — lien à transmettre)` : ""}.` : "Le PDF est préparé pour être imprimé et signé sur papier."}</span>
        </span>
      </label>
      <Erreur texte={erreur} />
      <button type="button" onClick={generer} disabled={enCours} className="bouton-3d" style={boutonPrincipal}>{enCours ? "Préparation…" : signer ? "📄 Préparer le bail et l'envoyer à signer" : "📄 Préparer le bail"}</button>
    </>
  );
}

// La fiche à recopier, section par section
export function Fiche({ bail, officiel, locateur, ouvertAuDepart = true }) {
  const sections = ficheBailTal({ bail, entreprise: locateur, locateur: locateur.fiche, loyerAncien: officiel.loyerAncien });
  const { vides, alertes } = manquesFiche(sections);
  const [ouvert, setOuvert] = useState(ouvertAuDepart);
  return (
    <>
      <p style={texte}>Les données du bail, dans l'ordre des sections du formulaire. Touche « Copier » puis colle dans la case du TAL.</p>
      {alertes.length > 0 && (
        <ul style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 600, margin: "0 0 10px 18px", padding: 0 }}>
          {alertes.map((a) => <li key={a}>{a}</li>)}
        </ul>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
        <BoutonCopier texte={texteFiche(sections)} libelle="📋 Tout copier" style={{ padding: "7px 12px", fontSize: 12.5 }} />
        <BoutonTexte onClick={() => setOuvert((v) => !v)}>{ouvert ? "Replier la fiche" : "Voir la fiche"}</BoutonTexte>
        {vides.length > 0 && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{vides.length} case{vides.length > 1 ? "s" : ""} à compléter (Bail → Modifier)</span>}
      </div>
      {ouvert && sections.map((s) => (
        <div key={s.lettre} style={{ marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 800, margin: "0 0 2px" }}>
            <span style={{ ...numero, borderRadius: 6, background: "var(--bleu-fond)", color: "var(--bleu)" }}>{s.lettre}</span>
            {s.titre}
          </div>
          {s.groupes.map((g, n) => (
            <div key={`${s.lettre}-${n}`}>
              {g.titre && <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.4, textTransform: "uppercase", color: "var(--text-muted)", margin: "8px 0 0" }}>{g.titre}</div>}
              {g.champs.map((c) => (
                <div key={c.libelle} className="ligne-fiche">
                  <span className="libelle">{c.libelle}</span>
                  <span className="valeur">
                    {c.valeur ? c.valeur : <em style={{ color: "var(--text-muted)", fontWeight: 400 }}>{c.facultatif ? "— facultatif" : "à inscrire"}</em>}
                    {c.note && <span className="note">{c.note}</span>}
                    {c.alerte && <span className="note" style={{ color: "var(--danger)", fontWeight: 600 }}>{c.alerte}</span>}
                  </span>
                  <BoutonCopier texte={c.copie ?? c.valeur} />
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

// Dépôt du PDF : dans les documents du bail, catégorie BAIL_TAL ; s'il
// n'est pas encore signé, signature demandée en ligne aux parties
export function Depot({ bail, onFini }) {
  const router = useRouter();
  const [fichier, setFichier] = useState(null);
  const [date, setDate] = useState(aujourdhui());
  const [signe, setSigne] = useState(true);
  const [visible, setVisible] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const pdf = fichier && (fichier.type === "application/pdf" || /\.pdf$/i.test(fichier.name));

  async function deposer() {
    if (!fichier) return setErreur("Choisis le PDF du bail signé.");
    if (!signe && !pdf) return setErreur("La signature en ligne demande un PDF.");
    setErreur("");
    setEnCours(true);
    const fd = new FormData();
    const champs = {
      titre: `Bail de logement (formulaire du TAL) — ${nomsLocataires(bail)}`.slice(0, 200),
      categorie: CATEGORIE_BAIL_TAL,
      date,
      description: signe ? "Bail signé, sur le formulaire du Tribunal administratif du logement." : "Bail sur le formulaire du Tribunal administratif du logement ; signatures demandées en ligne.",
      bailId: bail.id,
      logementId: bail.logement.id,
      visibleLocataire: visible ? "oui" : "",
      aSigner: signe ? "" : "oui", // signé en ligne ensuite : les automatisations attendent les signatures
    };
    for (const [k, v] of Object.entries(champs)) fd.append(k, v);
    fd.append("fichier", fichier);
    const res = await fetch("/api/immobilier/documents", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setEnCours(false);
      return setErreur(data.erreur || "Dépôt impossible.");
    }
    if (!signe) {
      const r = await fetch(`/api/immobilier/documents/${data.id}/signatures`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locataireIds: bail.locataires.map((l) => l.id), locateur: true, envoyer: true }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setErreur(`Bail déposé, mais signatures non demandées : ${d.erreur || "erreur"}. Fais-le depuis Documents du bail.`);
    }
    setEnCours(false);
    setFichier(null);
    router.refresh();
    onFini?.();
  }

  return (
    <div style={{ marginTop: 0 }}>
      <p style={texte}>Le PDF va dans les documents du bail et, au choix, dans l'espace du locataire. Il reste ici pour de bon.</p>
      <label style={labelStyle}>Bail signé : PDF de la plateforme du TAL, ou bail papier numérisé</label>
      <input type="file" accept="application/pdf,.pdf,image/*" onChange={(e) => setFichier(e.target.files?.[0] || null)} style={{ fontSize: 13, marginBottom: 10, maxWidth: "100%" }} />
      <label style={labelStyle}>Date de signature du bail</label>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...champStyle, maxWidth: 200 }} />
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, margin: "4px 0 8px", cursor: "pointer" }}>
        <input type="checkbox" checked={signe} onChange={(e) => setSigne(e.target.checked)} style={{ marginTop: 2 }} />
        <span>Déjà signé par toutes les parties<span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{signe ? "Décoche si le bail n'est pas signé : le locateur et les locataires recevront un lien pour le signer en ligne ici." : "Le locateur et chaque locataire recevront par courriel un lien pour signer le PDF en ligne (suivi dans Documents du bail)."}</span></span>
      </label>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, margin: "0 0 12px", cursor: "pointer" }}>
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> Visible dans l'espace du locataire
      </label>
      <Erreur texte={erreur} />
      <button type="button" onClick={deposer} disabled={enCours} className="bouton-3d" style={boutonPrincipal}>{enCours ? "Dépôt…" : "Déposer le bail officiel"}</button>
    </div>
  );
}
