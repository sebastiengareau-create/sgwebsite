"use client";

// Page publique d'un logement à louer : en-tête illustré (l'immeuble sous le
// ciel du moment, le logement marqué d'un 📍), photos, ce que le loyer
// comprend, puis le formulaire de demande. Serveur : lib/relocation.js.

import { useState } from "react";
import EnTetePortail from "@/app/components/EnTetePortail";
import { RueIllustree } from "@/app/components/RueIllustree";
import { TitrePanneau, stylePanneau, TEINTES } from "@/app/components/StyleSection";
import { Erreur, boutonPrincipal, labelStyle, champStyle } from "@/app/copropriete/ui";
import { argent, nomLogement } from "@/lib/immobilierCalculs";
import { disponibiliteLisible, faitsAnnonce, servicesAnnonce } from "@/lib/relocationCalculs";
import { formaterTelephone } from "@/lib/telephone";

const TEINTE_IMMO = { couleur: "var(--immo)", fond: "var(--immo-fond)" };

function Bloc({ icone = "liste", teinte = TEINTE_IMMO, titre, sousTitre, children, id }) {
  return (
    <div id={id} style={stylePanneau}>
      <TitrePanneau icone={icone} teinte={teinte} titre={titre} sousTitre={sousTitre} />
      {children}
    </div>
  );
}

export default function AnnoncePubliqueClient({ jeton, entreprise, visuel, annonce: a, apercu }) {
  const l = a.logement;
  const i = l.immeuble;
  const infos = Object.fromEntries(i.logements.map((lg) => [lg.id, lg.id === l.id ? { etat: "VACANT", vous: true, texte: "À louer" } : { etat: "OK", texte: "" }]));
  const faits = faitsAnnonce(a, l);
  const services = servicesAnnonce(a.services);
  const adresse = [i.adresse, i.ville].filter(Boolean).join(", ");
  const urlPhoto = (p) => (apercu ? `/api/immobilier/annonces/${apercu}/photos/${p.id}` : `/api/annonce/${jeton}/photos/${p.id}`);

  return (
    <div className="portail-page">
      <EnTetePortail
        entreprise={entreprise} espace="Logement à louer" visuel={visuel}
        badge="📌 À LOUER" phrase={a.titre}
        puces={[`💵 ${argent(a.loyer)} par mois`, `🔑 ${disponibiliteLisible(a.disponibleLe)}`, ...(adresse ? [`📍 ${adresse}`] : [])]}
        scene={<RueIllustree immeubles={[i]} infos={infos} moment={visuel.moment} saison={visuel.saison} hauteurMax={210} />}
      />
      {apercu && (
        <div style={{ ...stylePanneau, border: "1.5px dashed var(--marque)", fontSize: 13.5 }}>
          👁 <strong>Aperçu</strong> — l'annonce n'est pas en ligne : les candidats ne la voient pas encore, et le formulaire ne s'envoie pas.
        </div>
      )}
      <Galerie photos={a.photos} urlPhoto={urlPhoto} titre={a.titre} />
      <Bloc icone="immeuble" titre={`${nomLogement(l)}${l.pieces ? ` · ${l.pieces}` : ""}`} sousTitre={adresse || i.nom}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <span style={{ fontSize: 26, fontWeight: 900, color: "var(--marque)" }}>{argent(a.loyer)}</span>
          <span style={{ fontSize: 13.5, color: "var(--text-muted)" }}>par mois · {disponibiliteLisible(a.disponibleLe).toLowerCase()}</span>
        </div>
        {faits.length > 0 && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {faits.map((f) => <span key={f.texte} style={{ fontSize: 12.5, padding: "4px 10px", borderRadius: 999, background: "var(--immo-fond)" }}>{f.icone} {f.texte}</span>)}
          </div>
        )}
        {a.description && <p style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap", margin: "0 0 4px" }}>{a.description}</p>}
      </Bloc>
      {services.length > 0 && (
        <Bloc icone="crochet" teinte={TEINTES.vert} titre="Le loyer comprend">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {services.map((x) => <span key={x} style={{ fontSize: 13, fontWeight: 700, padding: "5px 11px", borderRadius: 999, background: "color-mix(in srgb, var(--success) 12%, transparent)" }}>✓ {x}</span>)}
          </div>
        </Bloc>
      )}
      {a.visites && (
        <Bloc icone="calendrier" teinte={TEINTES.ambre} titre="Visites">
          <p style={{ fontSize: 14, margin: 0 }}>{a.visites}</p>
        </Bloc>
      )}
      <Demande jeton={jeton} apercu={Boolean(apercu)} titre={a.titre} />
      <p style={{ textAlign: "center", fontSize: 12, color: "var(--text-muted)", margin: "18px 0 0" }}>
        {entreprise.nom}{entreprise.telephone ? ` · ${entreprise.telephone}` : ""}{entreprise.courriel ? ` · ${entreprise.courriel}` : ""}
      </p>
    </div>
  );
}

function Galerie({ photos, urlPhoto, titre }) {
  const [choisie, setChoisie] = useState(0);
  if (photos.length === 0) return null;
  const p = photos[Math.min(choisie, photos.length - 1)];
  return (
    <div style={{ ...stylePanneau, padding: 8 }}>
      <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", aspectRatio: "16 / 10", background: "#1d1530" }}>
        <img src={urlPhoto(p)} alt={`${titre} — photo ${choisie + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        {photos.length > 1 && (
          <>
            <button type="button" aria-label="Photo précédente" onClick={() => setChoisie((choisie - 1 + photos.length) % photos.length)} style={{ ...fleche, left: 8 }}>‹</button>
            <button type="button" aria-label="Photo suivante" onClick={() => setChoisie((choisie + 1) % photos.length)} style={{ ...fleche, right: 8 }}>›</button>
            <span style={{ position: "absolute", right: 10, bottom: 10, fontSize: 12, fontWeight: 800, color: "#fff", background: "rgba(20,10,40,0.6)", borderRadius: 999, padding: "3px 9px" }}>{choisie + 1} / {photos.length}</span>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div style={{ display: "flex", gap: 6, marginTop: 8, overflowX: "auto" }}>
          {photos.map((x, n) => (
            <button key={x.id} type="button" onClick={() => setChoisie(n)} aria-label={`Photo ${n + 1}`} aria-pressed={n === choisie} style={{ flexShrink: 0, width: 64, height: 48, padding: 0, borderRadius: 8, overflow: "hidden", cursor: "pointer", border: n === choisie ? "2px solid var(--marque)" : "1px solid var(--border)", background: "none" }}>
              <img src={urlPhoto(x)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
const fleche = { position: "absolute", top: "50%", transform: "translateY(-50%)", width: 38, height: 38, borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.88)", fontSize: 24, lineHeight: 1, cursor: "pointer", color: "#2d1b5e", boxShadow: "0 2px 8px rgba(0,0,0,0.2)" };

const VIDE = { nom: "", courriel: "", telephone: "", occupants: "", emmenagementLe: "", animaux: "", adresseActuelle: "", locateurActuel: "", message: "", consentementCredit: false, dateNaissance: "", site: "" };

function Demande({ jeton, apercu, titre }) {
  const [v, setV] = useState(VIDE);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [fait, setFait] = useState(false);
  const maj = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function envoyer(e) {
    e.preventDefault();
    if (apercu) return setErreur("Aperçu : le formulaire ne s'envoie pas tant que l'annonce n'est pas en ligne.");
    setEnvoi(true);
    setErreur("");
    try {
      const r = await fetch(`/api/annonce/${jeton}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) setErreur(data.erreur || "La demande n'a pas pu être envoyée. Réessayez.");
      else setFait(true);
    } catch {
      setErreur("Pas de connexion : réessayez dans un instant.");
    }
    setEnvoi(false);
  }

  if (fait) {
    return (
      <Bloc id="demande" icone="crochet" teinte={TEINTES.vert} titre="Demande envoyée — merci !">
        <p style={{ fontSize: 14, margin: 0, lineHeight: 1.6 }}>
          Nous avons bien reçu votre demande pour « {titre} ».{v.courriel ? " Un accusé de réception vous est envoyé par courriel." : ""} Nous vous contacterons pour une visite si votre demande correspond.
        </p>
      </Bloc>
    );
  }

  const champ = (k, label, props = {}) => (
    <label style={{ display: "block", marginBottom: 10 }}>
      <span style={labelStyle}>{label}</span>
      <input value={v[k]} onChange={maj(k)} style={champStyle} {...props} />
    </label>
  );
  return (
    <Bloc id="demande" icone="courriel" titre="Demander ce logement" sousTitre="Quelques renseignements pour qu'on vous réponde ; une visite suivra.">
      <form onSubmit={envoyer}>
        <div className="grille-deux-portail" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", columnGap: 12 }}>
          {champ("nom", "Nom complet *", { autoComplete: "name", required: true, maxLength: 120 })}
          {champ("telephone", "Téléphone", { type: "tel", autoComplete: "tel", onBlur: (e) => setV((x) => ({ ...x, telephone: formaterTelephone(e.target.value) })) })}
          {champ("courriel", "Courriel", { type: "email", autoComplete: "email", maxLength: 160 })}
          {champ("occupants", "Nombre d'occupants", { inputMode: "numeric", maxLength: 2 })}
          {champ("emmenagementLe", "Date d'emménagement souhaitée", { type: "date", max: "9999-12-31" })}
          {champ("animaux", "Animaux (s'il y a lieu)", { placeholder: "Un chat", maxLength: 200 })}
        </div>
        {champ("adresseActuelle", "Adresse actuelle", { autoComplete: "street-address", maxLength: 300 })}
        {champ("locateurActuel", "Propriétaire actuel (nom et téléphone, pour une référence)", { maxLength: 300 })}
        <label style={{ display: "block", marginBottom: 10 }}>
          <span style={labelStyle}>Message</span>
          <textarea value={v.message} onChange={maj("message")} rows={4} maxLength={2000} placeholder="Présentez-vous en quelques mots, dites quand vous êtes disponible pour une visite…" style={{ ...champStyle, resize: "vertical" }} />
        </label>
        {/* Case piège invisible : remplie seulement par les robots */}
        <input value={v.site} onChange={maj("site")} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -10000, width: 1, height: 1, opacity: 0 }} />
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, lineHeight: 1.5, margin: "4px 0 10px", cursor: "pointer" }}>
          <input type="checkbox" checked={v.consentementCredit} onChange={maj("consentementCredit")} style={{ marginTop: 3 }} />
          <span>Facultatif : je consens à ce que le propriétaire vérifie mon dossier de crédit pour cette location. Ma date de naissance sert seulement à cette vérification.</span>
        </label>
        {v.consentementCredit && champ("dateNaissance", "Date de naissance", { type: "date", max: "9999-12-31", autoComplete: "bday" })}
        <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5, margin: "0 0 12px" }}>
          Indiquez au moins un téléphone ou un courriel. Ne transmettez jamais votre numéro d'assurance sociale ni de dépôt : un propriétaire ne peut pas les exiger. Vos renseignements servent seulement à étudier votre demande et sont effacés une fois le logement loué.
        </p>
        <Erreur texte={erreur} />
        <button type="submit" disabled={envoi} className="bouton-3d" style={boutonPrincipal}>{envoi ? "Envoi…" : "📨 Envoyer ma demande"}</button>
      </form>
    </Bloc>
  );
}
