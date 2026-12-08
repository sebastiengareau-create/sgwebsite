"use client";

// Annonce d'un logement à louer : en-tête illustré, partage (lien et code
// QR), contenu de l'annonce, photos, et les demandes des candidats — visite,
// note, retenir (locataire et bail créés), refuser. Serveur : lib/relocation.js.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import EnTeteFiche from "../../EnTeteFiche";
import ChampArgent from "@/app/components/ChampArgent";
import { Avatar, TEINTES } from "../../../components/StyleSection";
import { ChoixPuces } from "../../../copropriete/ui";
import { compresserImage } from "@/lib/images";
import { SERVICES_BAIL, ANIMAUX, FUMEUR, argent, dateLisible, nomLogement, libelle } from "@/lib/immobilierCalculs";
import {
  STATUTS_ANNONCE, STATUTS_CANDIDAT, CANDIDAT_OUVERT, MAX_PHOTOS_ANNONCE, disponibiliteLisible, ordreCandidats, resumeCandidats, datesNouveauBail, servicesAnnonce,
} from "@/lib/relocationCalculs";
import { Retour, Section, Vide, useApi, Erreur, Champ, champStyle, boutonPrincipal, grille2, BoutonSupprimer, lien as styleLien, TEINTE_IMMO } from "../../ui";

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const statutDe = (liste, code) => liste.find((s) => s.code === code) || liste[0];
const jourIso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const petitBouton = { padding: "7px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", color: "var(--text)" };
const boutonViolet = { ...petitBouton, border: "none", background: "var(--immo-fort)", color: "#fff", fontWeight: 800 };
const heureLisible = (d) => new Intl.DateTimeFormat("fr-CA", { timeZone: "America/Toronto", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(d));
// Date enregistrée → « 2027-06-12T18:30 » à l'heure du Québec (champ datetime-local)
function heureLocale(d) {
  if (!d) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export default function AnnonceClient({ annonce: a, facade, lien, qr, courriel, candidatInitial }) {
  const router = useRouter();
  const { appeler, erreur } = useApi();
  const [copie, setCopie] = useState(false);
  const s = statutDe(STATUTS_ANNONCE, a.statut);
  const r = resumeCandidats(a.candidats);
  const louee = a.statut === "LOUEE";

  async function action(nom, confirmation) {
    if (confirmation && !window.confirm(confirmation)) return;
    if (await appeler(`/api/immobilier/annonces/${a.id}`, "PATCH", { action: nom })) router.refresh();
  }
  async function copier() {
    try {
      await navigator.clipboard.writeText(lien);
      setCopie(true);
      setTimeout(() => setCopie(false), 2500);
    } catch {
      window.prompt("Copie le lien de l'annonce :", lien);
    }
  }

  const actions = [
    a.statut === "BROUILLON" && { label: "🚀 Publier l'annonce", onClick: () => action("PUBLIER") },
    a.statut === "RETIREE" && { label: "🚀 Remettre en ligne", onClick: () => action("REPUBLIER") },
    louee && a.bailId && { label: "📜 Voir le bail", href: `/immobilier/baux/${a.bailId}` },
    a.statut === "PUBLIEE" && { label: "👁 Voir l'annonce", href: lien, nouvelOnglet: true },
    a.statut === "PUBLIEE" && { label: copie ? "✅ Lien copié" : "🔗 Copier le lien", onClick: copier },
    a.statut === "BROUILLON" && { label: "👁 Aperçu", href: `${lien}?apercu=1`, nouvelOnglet: true },
    a.statut === "PUBLIEE" && { label: "⏸ Retirer", onClick: () => action("RETIRER", "Retirer l'annonce ? Sa page ne sera plus offerte ; les demandes restent ici.") },
  ].filter(Boolean);

  return (
    <div className="conteneur-page">
      <Retour href="/immobilier/location">À louer</Retour>
      <EnTeteFiche
        facade={facade} vous={[a.logement.id]}
        badge={`📌 ANNONCE · ${s.label.toUpperCase()}`}
        titre={a.titre}
        phrase={`${a.logement.immeuble.nom} · ${nomLogement(a.logement)} — ${argent(a.loyer)} par mois${louee ? "" : ` · ${disponibiliteLisible(a.disponibleLe).toLowerCase()}`}`}
        puces={[
          r.total === 0 ? "📭 Aucune demande" : `📬 ${pluriel(r.total, "demande", "demandes")}`,
          r.aTraiter > 0 && `🆕 ${pluriel(r.aTraiter, "nouvelle", "nouvelles")}`,
          r.visites > 0 && `🗓️ ${pluriel(r.visites, "visite prévue", "visites prévues")}`,
          `📷 ${a.photos.length === 0 ? "Aucune photo" : pluriel(a.photos.length, "photo", "photos")}`,
          a.publieeLe && a.statut === "PUBLIEE" && `🌐 En ligne depuis le ${dateLisible(a.publieeLe)}`,
        ].filter(Boolean)}
        actions={actions}
      />
      <Erreur texte={erreur} />
      {a.statut === "PUBLIEE" && <Partage lien={lien} qr={qr} copier={copier} copie={copie} annonce={a} />}
      <Demandes a={a} courriel={courriel} candidatInitial={candidatInitial} />
      {louee ? <Resume a={a} /> : <Contenu a={a} />}
      <Photos a={a} />
      {!louee && (
        <div style={{ textAlign: "right", margin: "4px 0 20px" }}>
          <BoutonSupprimer url={`/api/immobilier/annonces/${a.id}`} confirmation={`Supprimer l'annonce${a.candidats.length ? ` et ses ${a.candidats.length} demandes` : ""} ? Sa page ne sera plus offerte.`} onFini={() => router.push("/immobilier/location")}>Supprimer l'annonce</BoutonSupprimer>
        </div>
      )}
    </div>
  );
}

// ---------- Partage : lien et code QR ----------

function Partage({ lien, qr, copier, copie, annonce }) {
  return (
    <Section titre="Partager l'annonce" icone="globe" teinte={TEINTES.bleu} sousTitre="Son lien se colle dans Marketplace, Kijiji, un courriel ou un texto ; le code QR se met sur une affiche.">
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div aria-label="Code QR de l'annonce" style={{ width: 132, height: 132, flexShrink: 0, borderRadius: 12, overflow: "hidden", border: "1px solid var(--border)", background: "#fff", padding: 4 }} dangerouslySetInnerHTML={{ __html: qr }} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 4 }}>Adresse publique de l'annonce</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input readOnly value={lien} onFocus={(e) => e.target.select()} style={{ ...champStyle, flex: 1, minWidth: 200, fontSize: 12.5 }} />
            <button type="button" onClick={copier} style={boutonViolet}>{copie ? "✅ Copié" : "🔗 Copier"}</button>
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 10, fontSize: 13, fontWeight: 700 }}>
            <a href={`/immobilier/location/${annonce.id}/affiche`} target="_blank" rel="noopener noreferrer" style={styleLien}>🖨 Affiche à imprimer</a>
            <a href={`mailto:?subject=${encodeURIComponent(annonce.titre)}&body=${encodeURIComponent(`${annonce.titre} — ${argent(annonce.loyer)} par mois\n${lien}`)}`} style={styleLien}>✉️ Envoyer par courriel</a>
            <a href={`sms:?&body=${encodeURIComponent(`${annonce.titre} : ${lien}`)}`} style={styleLien}>💬 Texto</a>
          </div>
        </div>
      </div>
    </Section>
  );
}

// ---------- Contenu de l'annonce ----------

function Contenu({ a }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const [v, setV] = useState(() => ({
    titre: a.titre, loyer: a.loyer ? Number(a.loyer).toFixed(2) : "", disponibleLe: jourIso(a.disponibleLe), dureeMois: String(a.dureeMois || 12),
    stationnement: a.stationnement || "", animaux: a.animaux || "", fumeur: a.fumeur || "", description: a.description || "", visites: a.visites || "",
    services: (a.services || "").split(",").filter(Boolean),
  }));
  const [ok, setOk] = useState(false);
  const maj = (k) => (e) => { setOk(false); setV((x) => ({ ...x, [k]: e.target.value })); };
  const basculer = (code) => { setOk(false); setV((x) => ({ ...x, services: x.services.includes(code) ? x.services.filter((c) => c !== code) : [...x.services, code] })); };

  async function enregistrer(publier) {
    const corps = { ...v, loyer: String(v.loyer).replace(/\s/g, "").replace(",", "."), ...(publier ? { action: "PUBLIER" } : {}) };
    if (await appeler(`/api/immobilier/annonces/${a.id}`, "PATCH", corps)) {
      setOk(true);
      router.refresh();
    }
  }

  return (
    <Section titre="Annonce" icone="crayon" teinte={TEINTE_IMMO} sousTitre="Ce que les candidats voient sur la page de l'annonce.">
      <Champ label="Titre"><input value={v.titre} onChange={maj("titre")} maxLength={120} style={champStyle} /></Champ>
      <div style={grille2}>
        <Champ label="Loyer demandé (par mois)"><ChampArgent value={v.loyer} onChange={maj("loyer")} style={champStyle} /></Champ>
        <Champ label="Libre à partir du"><input type="date" max="9999-12-31" value={v.disponibleLe} onChange={maj("disponibleLe")} style={champStyle} /></Champ>
        <Champ label="Durée du bail (mois)"><input inputMode="numeric" value={v.dureeMois} onChange={maj("dureeMois")} style={champStyle} /></Champ>
        <Champ label="Stationnement"><input value={v.stationnement} onChange={maj("stationnement")} placeholder="1 place extérieure" style={champStyle} /></Champ>
        <Champ label="Animaux">
          <select value={v.animaux} onChange={maj("animaux")} style={champStyle}>
            <option value="">— Non précisé —</option>
            {ANIMAUX.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
        </Champ>
        <Champ label="Tabac et cannabis">
          <select value={v.fumeur} onChange={maj("fumeur")} style={champStyle}>
            <option value="">— Non précisé —</option>
            {FUMEUR.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
        </Champ>
      </div>
      <Champ label="Le loyer comprend">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {SERVICES_BAIL.map((x) => {
            const actif = v.services.includes(x.code);
            return (
              <button key={x.code} type="button" onClick={() => basculer(x.code)} aria-pressed={actif} style={{ padding: "6px 11px", borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", border: actif ? "1px solid transparent" : "1px solid var(--border)", background: actif ? "var(--immo-fort)" : "var(--surface)", color: actif ? "#fff" : "var(--text)" }}>
                {actif ? "✓ " : ""}{x.label}
              </button>
            );
          })}
        </div>
      </Champ>
      <Champ label="Description">
        <textarea value={v.description} onChange={maj("description")} rows={6} maxLength={4000} placeholder="Grand 4 ½ lumineux au 2e étage, planchers de bois franc, près des écoles et du parc…" style={{ ...champStyle, resize: "vertical" }} />
      </Champ>
      <Champ label="Visites">
        <input value={v.visites} onChange={maj("visites")} maxLength={500} placeholder="Sur rendez-vous, en semaine après 17 h et le samedi" style={champStyle} />
      </Champ>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={() => enregistrer(false)} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "10px 18px" }}>{enCours ? "…" : "Enregistrer"}</button>
        {a.statut === "BROUILLON" && <button type="button" onClick={() => enregistrer(true)} disabled={enCours} style={{ ...boutonViolet, padding: "10px 16px", fontSize: 13.5 }}>🚀 Enregistrer et publier</button>}
        {ok && <span style={{ fontSize: 12.5, color: "var(--success)", fontWeight: 700 }}>✓ Enregistré</span>}
      </div>
    </Section>
  );
}

// Annonce d'un logement loué : en lecture
function Resume({ a }) {
  const services = servicesAnnonce(a.services);
  return (
    <Section titre="Annonce" icone="crayon" teinte={TEINTE_IMMO} sousTitre="Le logement est loué : l'annonce reste au dossier.">
      <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
        <div><strong>{argent(a.loyer)}</strong> par mois · bail de {a.dureeMois} mois</div>
        {services.length > 0 && <div style={{ color: "var(--text-muted)" }}>Comprend : {services.join(", ")}</div>}
        {a.animaux && <div style={{ color: "var(--text-muted)" }}>Animaux : {libelle(ANIMAUX, a.animaux).toLowerCase()}</div>}
        {a.description && <p style={{ whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{a.description}</p>}
      </div>
    </Section>
  );
}

// ---------- Photos ----------

function Photos({ a }) {
  const router = useRouter();
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [envoi, setEnvoi] = useState("");
  const reste = MAX_PHOTOS_ANNONCE - a.photos.length;

  async function ajouter(e) {
    const fichiers = [...(e.target.files || [])].slice(0, reste);
    e.target.value = "";
    for (const [i, f] of fichiers.entries()) {
      setEnvoi(`Photo ${i + 1} sur ${fichiers.length}…`);
      try {
        const url = await compresserImage(f, 1600, 0.78);
        if (!(await appeler(`/api/immobilier/annonces/${a.id}/photos`, "POST", { url }))) break;
      } catch {
        setErreur(`${f.name} : image illisible.`);
        break;
      }
    }
    setEnvoi("");
    router.refresh();
  }
  async function photo(id, methode, corps) {
    if (await appeler(`/api/immobilier/annonces/${a.id}/photos/${id}`, methode, corps)) router.refresh();
  }

  return (
    <Section
      titre="Photos" icone="camera" teinte={TEINTES.neutre}
      sousTitre={`${a.photos.length} sur ${MAX_PHOTOS_ANNONCE} — la première sert de vignette. Elles sont réduites avant l'envoi.`}
      droite={reste > 0 && a.statut !== "LOUEE" && (
        <label style={{ ...boutonViolet, display: "inline-block" }}>
          📷 Ajouter
          <input type="file" accept="image/*" multiple onChange={ajouter} style={{ display: "none" }} />
        </label>
      )}
    >
      {envoi && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 8 }}>{envoi}</div>}
      <Erreur texte={erreur} />
      {a.photos.length === 0
        ? <Vide>Aucune photo. Une annonce avec photos reçoit bien plus de demandes : salon, cuisine, chambres, salle de bain, façade.</Vide>
        : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
            {a.photos.map((p, i) => (
              <div key={p.id} style={{ position: "relative", borderRadius: 12, overflow: "hidden", border: i === 0 ? "2px solid var(--immo-fort)" : "1px solid var(--border)", aspectRatio: "4 / 3", background: "var(--surface-2, #f4f2ee)" }}>
                <img src={`/api/immobilier/annonces/${a.id}/photos/${p.id}`} alt={`Photo ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                {i === 0 && <span style={{ position: "absolute", left: 6, top: 6, fontSize: 11, fontWeight: 800, color: "#fff", background: "var(--immo-fort)", borderRadius: 999, padding: "2px 8px" }}>Vignette</span>}
                {a.statut !== "LOUEE" && (
                  <div style={{ position: "absolute", right: 6, bottom: 6, display: "flex", gap: 4 }}>
                    {i > 0 && <button type="button" disabled={enCours} onClick={() => photo(p.id, "PATCH", { action: "PREMIERE" })} title="Mettre en premier" aria-label="Mettre en premier" style={boutonPhoto}>⭐</button>}
                    <button type="button" disabled={enCours} onClick={() => window.confirm("Retirer cette photo ?") && photo(p.id, "DELETE")} title="Retirer" aria-label="Retirer la photo" style={boutonPhoto}>✕</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </Section>
  );
}
const boutonPhoto = { width: 30, height: 30, borderRadius: 9, border: "none", background: "rgba(20,10,40,0.65)", color: "#fff", fontSize: 13, cursor: "pointer" };

// ---------- Demandes des candidats ----------

function Demandes({ a, courriel, candidatInitial }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const ouverts = a.candidats.filter((c) => CANDIDAT_OUVERT.includes(c.statut)).length;
  const ecartes = a.candidats.filter((c) => ["REFUSE", "DESISTE"].includes(c.statut)).length;
  const [filtre, setFiltre] = useState(ouverts > 0 || a.candidats.length === 0 ? "OUVERTS" : "TOUS");
  const options = [
    { code: "OUVERTS", label: "À l'étude", nombre: ouverts },
    { code: "RETENU", label: "Retenu", nombre: a.candidats.filter((c) => c.statut === "RETENU").length },
    { code: "ECARTES", label: "Écartés", nombre: ecartes },
    { code: "TOUS", label: "Toutes", nombre: a.candidats.length },
  ];
  const liste = ordreCandidats(a.candidats).filter((c) => filtre === "TOUS" || (filtre === "OUVERTS" ? CANDIDAT_OUVERT.includes(c.statut) : filtre === "ECARTES" ? ["REFUSE", "DESISTE"].includes(c.statut) : c.statut === filtre));
  const nonRetenus = a.candidats.filter((c) => c.statut !== "RETENU").length;

  async function effacer() {
    if (!window.confirm(`Effacer les ${nonRetenus} demandes non retenues ? Leurs renseignements personnels seront supprimés pour de bon.`)) return;
    if (await appeler(`/api/immobilier/annonces/${a.id}`, "PATCH", { action: "EFFACER_CANDIDATS" })) router.refresh();
  }

  return (
    <Section
      id="demandes" titre="Demandes des candidats" icone="utilisateurs" teinte={TEINTES.bleu}
      sousTitre={a.candidats.length === 0 ? null : `${pluriel(a.candidats.length, "demande reçue", "demandes reçues")}`}
    >
      {a.candidats.length === 0 ? (
        <Vide>{a.statut === "PUBLIEE" ? "Aucune demande pour l'instant. Partage le lien de l'annonce : chaque demande arrivera ici et dans la cloche." : "Publie l'annonce pour recevoir des demandes."}</Vide>
      ) : (
        <>
          <ChoixPuces options={options} valeur={filtre} onChange={setFiltre} label="Demandes à montrer" />
          {liste.length === 0 ? <Vide>Aucune demande ici.</Vide> : (
            <div style={{ display: "grid", gap: 10 }}>
              {liste.map((c) => <CarteCandidat key={c.id} c={c} a={a} courriel={courriel} enEvidence={c.id === candidatInitial} />)}
            </div>
          )}
        </>
      )}
      {["LOUEE", "RETIREE"].includes(a.statut) && nonRetenus > 0 && (
        <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 12, background: "var(--immo-fond)", fontSize: 12.5, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ flex: 1, minWidth: 200 }}>Le logement est {a.statut === "LOUEE" ? "loué" : "retiré"} : les renseignements des candidats non retenus n'ont plus d'utilité (Loi 25).</span>
          <button type="button" onClick={effacer} disabled={enCours} style={petitBouton}>🧹 Effacer les {nonRetenus} demandes</button>
        </div>
      )}
      <Erreur texte={erreur} />
    </Section>
  );
}

function CarteCandidat({ c, a, courriel, enEvidence }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const [ouvert, setOuvert] = useState(null); // VISITE | RETENIR | NOTE
  const s = statutDe(STATUTS_CANDIDAT, c.statut);
  const ouvertEtude = CANDIDAT_OUVERT.includes(c.statut);
  useEffect(() => {
    if (enEvidence) document.getElementById(`candidat-${c.id}`)?.scrollIntoView({ block: "center" });
  }, [enEvidence, c.id]);

  async function statut(code, confirmation) {
    if (confirmation && !window.confirm(confirmation)) return;
    if (await appeler(`/api/immobilier/candidats/${c.id}`, "PATCH", { statut: code })) router.refresh();
  }
  const tel = c.telephone ? c.telephone.replace(/[^\d+]/g, "") : null;
  const details = [
    c.occupants && `👥 ${pluriel(c.occupants, "occupant", "occupants")}`,
    c.animaux && `🐾 ${c.animaux}`,
    c.emmenagementLe && `📅 Emménagement le ${dateLisible(c.emmenagementLe)}`,
    c.consentementCredit && "✅ Consent à la vérification de crédit",
  ].filter(Boolean);

  return (
    <div id={`candidat-${c.id}`} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderLeft: `4px solid ${s.couleur}`, borderRadius: 14, padding: 12, outline: enEvidence ? "2px solid var(--immo-fort)" : "none", opacity: ["REFUSE", "DESISTE"].includes(c.statut) ? 0.72 : 1 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <Avatar nom={c.nom} taille={38} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap" }}>
            <strong style={{ fontSize: 14.5 }}>{c.nom}</strong>
            <span style={{ fontSize: 11.5, fontWeight: 800, color: s.couleur }}>{s.icone} {s.label}</span>
          </div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 1 }}>Reçue le {dateLisible(c.creeLe)}</div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 6, fontSize: 12.5, fontWeight: 700 }}>
            {tel && <a href={`tel:${tel}`} style={styleLien}>📞 {c.telephone}</a>}
            {tel && <a href={`sms:${tel}`} style={styleLien}>💬 Texto</a>}
            {c.courriel && <a href={`mailto:${c.courriel}?subject=${encodeURIComponent(a.titre)}`} style={styleLien}>✉️ {c.courriel}</a>}
          </div>
          {c.statut === "VISITE" && c.visiteLe && (
            <div style={{ marginTop: 8, fontSize: 13, fontWeight: 700, color: "#9a5a12", background: "color-mix(in srgb, #D98A2B 12%, transparent)", borderRadius: 10, padding: "6px 10px", display: "inline-block" }}>🗓️ Visite {heureLisible(c.visiteLe)}</div>
          )}
          {details.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>{details.map((d) => <span key={d} style={{ fontSize: 12, padding: "2px 8px", borderRadius: 999, background: "var(--immo-fond)", color: "var(--text)" }}>{d}</span>)}</div>}
          {(c.adresseActuelle || c.locateurActuel) && (
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 8, lineHeight: 1.5 }}>
              {c.adresseActuelle && <div>🏠 Adresse actuelle : {c.adresseActuelle}</div>}
              {c.locateurActuel && <div>🔎 Propriétaire actuel (référence) : {c.locateurActuel}</div>}
              {c.consentementCredit && c.dateNaissance && <div>🎂 Date de naissance : {dateLisible(c.dateNaissance)}</div>}
            </div>
          )}
          {c.message && <p style={{ fontSize: 13, margin: "8px 0 0", whiteSpace: "pre-wrap", background: "var(--bg)", borderRadius: 10, padding: "8px 10px" }}>« {c.message} »</p>}
          {c.note && ouvert !== "NOTE" && <div style={{ fontSize: 12.5, marginTop: 8, color: "var(--text-muted)" }}>📝 {c.note}</div>}
          {c.statut === "RETENU" && a.bailId && <div style={{ marginTop: 8, fontSize: 13, fontWeight: 700 }}><Link href={`/immobilier/baux/${a.bailId}`} style={styleLien}>📜 Voir son bail</Link>{c.locataireId && <> · <Link href={`/immobilier/locataires/${c.locataireId}`} style={styleLien}>🧑 Sa fiche</Link></>}</div>}

          {c.statut !== "RETENU" && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
              {ouvertEtude && a.statut !== "LOUEE" && <button type="button" onClick={() => setOuvert(ouvert === "RETENIR" ? null : "RETENIR")} style={boutonViolet}>✅ Retenir</button>}
              {ouvertEtude && <button type="button" onClick={() => setOuvert(ouvert === "VISITE" ? null : "VISITE")} style={petitBouton}>🗓️ {c.visiteLe ? "Changer la visite" : "Visite"}</button>}
              <button type="button" onClick={() => setOuvert(ouvert === "NOTE" ? null : "NOTE")} style={petitBouton}>📝 Note</button>
              {ouvertEtude && <button type="button" disabled={enCours} onClick={() => statut("REFUSE", `Refuser la demande de ${c.nom} ?`)} style={{ ...petitBouton, color: "var(--danger)" }}>✕ Refuser</button>}
              {ouvertEtude && <button type="button" disabled={enCours} onClick={() => statut("DESISTE")} style={petitBouton}>↩︎ Désisté</button>}
              {!ouvertEtude && <button type="button" disabled={enCours} onClick={() => statut("NOUVEAU")} style={petitBouton}>Remettre à l'étude</button>}
            </div>
          )}
          {ouvert === "VISITE" && <FormVisite c={c} courriel={courriel} onFini={() => setOuvert(null)} />}
          {ouvert === "NOTE" && <FormNote c={c} onFini={() => setOuvert(null)} />}
          {ouvert === "RETENIR" && <FormRetenir c={c} a={a} />}
          <Erreur texte={erreur} />
        </div>
      </div>
    </div>
  );
}

const cadreForm = { marginTop: 10, padding: 12, borderRadius: 12, background: "var(--immo-fond)", border: "1px solid color-mix(in srgb, var(--immo-fort) 25%, transparent)" };

function FormVisite({ c, courriel, onFini }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const [quand, setQuand] = useState(heureLocale(c.visiteLe));
  const [aviser, setAviser] = useState(Boolean(courriel && c.courriel));
  const [avis, setAvis] = useState("");
  async function enregistrer() {
    const r = await appeler(`/api/immobilier/candidats/${c.id}`, "PATCH", { visiteLe: quand, statut: quand ? "VISITE" : "NOUVEAU", aviser: aviser && Boolean(quand) });
    if (!r) return;
    if (r.avertissement) setAvis(r.avertissement);
    else onFini();
    router.refresh();
  }
  return (
    <div style={cadreForm}>
      <Champ label="Date et heure de la visite">
        <input type="datetime-local" value={quand} onChange={(e) => setQuand(e.target.value)} style={champStyle} />
      </Champ>
      {c.courriel && (
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 10, cursor: courriel ? "pointer" : "default", opacity: courriel ? 1 : 0.6 }}>
          <input type="checkbox" checked={aviser} disabled={!courriel} onChange={(e) => setAviser(e.target.checked)} />
          Confirmer la visite à {c.nom.split(" ")[0]} par courriel{!courriel && " (envoi de courriel non configuré)"}
        </label>
      )}
      {avis && <div style={{ fontSize: 12.5, color: "#9a5a12", marginBottom: 8 }}>{avis}</div>}
      <Erreur texte={erreur} />
      <button type="button" onClick={enregistrer} disabled={enCours} style={boutonViolet}>{enCours ? "…" : quand ? "Enregistrer la visite" : "Retirer la visite"}</button>
    </div>
  );
}

function FormNote({ c, onFini }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const [note, setNote] = useState(c.note || "");
  async function enregistrer() {
    if (await appeler(`/api/immobilier/candidats/${c.id}`, "PATCH", { note })) {
      onFini();
      router.refresh();
    }
  }
  return (
    <div style={cadreForm}>
      <Champ label="Note interne (jamais montrée au candidat)">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} placeholder="Référence du propriétaire actuel vérifiée, très bonne impression à la visite…" style={{ ...champStyle, resize: "vertical" }} />
      </Champ>
      <Erreur texte={erreur} />
      <button type="button" onClick={enregistrer} disabled={enCours} style={boutonViolet}>{enCours ? "…" : "Enregistrer la note"}</button>
    </div>
  );
}

function FormRetenir({ c, a }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const defaut = datesNouveauBail(a);
  const [v, setV] = useState({ dateDebut: jourIso(defaut.dateDebut), dateFin: jourIso(defaut.dateFin), loyer: Number(a.loyer).toFixed(2), jourPaiement: "1" });
  const maj = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  async function retenir() {
    if (!window.confirm(`Retenir ${c.nom} ? Son locataire et son bail seront créés, et l'annonce passera à « Louée ».`)) return;
    const r = await appeler(`/api/immobilier/candidats/${c.id}/retenir`, "POST", { ...v, loyer: String(v.loyer).replace(/\s/g, "").replace(",", "."), jourPaiement: Number(v.jourPaiement) || 1 });
    if (r?.bailId) router.push(`/immobilier/baux/${r.bailId}`);
  }
  return (
    <div style={cadreForm}>
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>Bail de {c.nom}</div>
      <div style={grille2}>
        <Champ label="Début du bail"><input type="date" max="9999-12-31" value={v.dateDebut} onChange={maj("dateDebut")} style={champStyle} /></Champ>
        <Champ label="Fin du bail"><input type="date" max="9999-12-31" value={v.dateFin} onChange={maj("dateFin")} style={champStyle} /></Champ>
        <Champ label="Loyer (par mois)"><ChampArgent value={v.loyer} onChange={maj("loyer")} style={champStyle} /></Champ>
        <Champ label="Jour du paiement"><input inputMode="numeric" value={v.jourPaiement} onChange={maj("jourPaiement")} style={champStyle} /></Champ>
      </div>
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 10px", lineHeight: 1.45 }}>
        Le bail reprend les services, les animaux et l'usage du tabac de l'annonce ; le loyer le plus bas des 12 derniers mois (section G) est calculé d'après les baux précédents du logement. Prépare ensuite le bail officiel depuis sa fiche.
      </p>
      <Erreur texte={erreur} />
      <button type="button" onClick={retenir} disabled={enCours} style={boutonViolet}>{enCours ? "…" : "✅ Créer le locataire et le bail"}</button>
    </div>
  );
}
