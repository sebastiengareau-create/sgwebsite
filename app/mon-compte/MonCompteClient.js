"use client";

// Mon compte : clés d'accès (passkeys) de la personne connectée — connexion
// par Face ID, empreinte ou NIP de l'appareil, sans mot de passe.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import BandeauSection from "../components/BandeauSection";
import MaSignature from "../components/MaSignature";
import { TitrePanneau, stylePanneau, TEINTES, BoutonPlein, Pastille } from "../components/StyleSection";

const DATE = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeZone: "America/Toronto" });
const DATE_HEURE = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" });

function nomAppareil() {
  const a = navigator.userAgent || "";
  if (/iPhone/i.test(a)) return "iPhone";
  if (/iPad/i.test(a)) return "iPad";
  if (/Android/i.test(a)) return /Mobile/i.test(a) ? "Téléphone Android" : "Tablette Android";
  if (/Macintosh|Mac OS X/i.test(a)) return "Mac";
  if (/Windows/i.test(a)) return "Ordinateur Windows";
  if (/CrOS/i.test(a)) return "Chromebook";
  if (/Linux/i.test(a)) return "Ordinateur Linux";
  return "Cet appareil";
}

export default function MonCompteClient({ moi, cles, maSignature }) {
  const router = useRouter();
  const [possible, setPossible] = useState(true);
  const [domaine, setDomaine] = useState("");
  const [nom, setNom] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [fait, setFait] = useState("");
  const [edition, setEdition] = useState(null);

  useEffect(() => {
    setPossible(browserSupportsWebAuthn());
    setDomaine(window.location.hostname);
    setNom(nomAppareil());
  }, []);

  async function creer() {
    setErreur(""); setFait(""); setEnCours(true);
    try {
      const o = await fetch("/api/moi/cles-acces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ etape: "options" }) });
      const od = await o.json().catch(() => ({}));
      if (!o.ok) return setErreur(od.erreur || "Impossible de créer la clé.");
      let reponse;
      try {
        reponse = await startRegistration({ optionsJSON: od.options });
      } catch (e) {
        if (e?.name === "InvalidStateError" || e?.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") return setErreur("Cet appareil a déjà une clé d'accès pour ton compte.");
        if (e?.name === "NotAllowedError" || e?.name === "AbortError") return; // annulé
        return setErreur("L'appareil n'a pas pu créer la clé. Vérifie qu'un verrouillage (Face ID, empreinte ou NIP) est activé.");
      }
      const r = await fetch("/api/moi/cles-acces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ etape: "enregistrer", reponse, nom }) });
      const rd = await r.json().catch(() => ({}));
      if (!r.ok) return setErreur(rd.erreur || "Clé refusée.");
      // La page de connexion la proposera d'elle-même sur cet appareil (LoginForm.js)
      try { localStorage.setItem("cle-acces-utilisee", "1"); } catch {}
      setFait(`Clé « ${rd.cle.nom} » créée. À ta prochaine connexion, touche « Se connecter avec une clé d'accès ».`);
      router.refresh();
    } finally {
      setEnCours(false);
    }
  }

  async function appeler(url, methode, corps) {
    setErreur(""); setFait("");
    const r = await fetch(url, { method: methode, headers: corps ? { "Content-Type": "application/json" } : undefined, body: corps ? JSON.stringify(corps) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErreur(d.erreur || "Erreur."); return false; }
    router.refresh();
    return true;
  }
  async function supprimer(c) {
    if (!window.confirm(`Supprimer la clé « ${c.nom} » ? Cet appareil ne pourra plus te connecter sans mot de passe.`)) return;
    await appeler(`/api/moi/cles-acces?id=${encodeURIComponent(c.id)}`, "DELETE");
  }
  async function renommer(c) {
    if (await appeler("/api/moi/cles-acces", "PATCH", { id: c.id, nom: edition.nom })) setEdition(null);
  }

  const ailleurs = cles.filter((c) => domaine && c.rpId !== domaine).length;

  return (
    <div className="conteneur-page conteneur-formulaire">
      <BandeauSection icone="👤" titre="Mon compte" sousTitre={`${moi.nom}${moi.courriel ? ` · ${moi.courriel}` : ""} · ${moi.role}`} />

      <div style={stylePanneau}>
        <TitrePanneau icone="cadenas" teinte={TEINTES.vert} titre="Clés d'accès" sousTitre="Se connecter sans mot de passe, avec Face ID, l'empreinte ou le NIP de l'appareil" />
        {moi.developpeur ? (
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>L&apos;accès développeur n&apos;a pas de clé d&apos;accès : il se connecte avec son mot de passe.</p>
        ) : (
          <>
            <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 12px", lineHeight: 1.5 }}>
              Une clé d&apos;accès remplace le mot de passe : à la connexion, touche « 🔑 Se connecter avec une clé d&apos;accès » et confirme avec ton visage, ton empreinte ou le NIP de l&apos;appareil. Plus rapide, et plus sûr : rien à retenir ni à se faire voler, et elle ne fonctionne que sur cette appli. Ton mot de passe reste valide au besoin.
            </p>

            {cles.length === 0 && <p style={{ fontSize: 13.5, margin: "0 0 12px" }}>Aucune clé d&apos;accès pour l&apos;instant.</p>}
            {cles.map((c) => (
              <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  {edition?.id === c.id ? (
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input value={edition.nom} maxLength={60} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} className="champ" style={{ fontSize: 14, maxWidth: 240 }} autoFocus />
                      <button type="button" onClick={() => renommer(c)} style={lien}>Enregistrer</button>
                      <button type="button" onClick={() => setEdition(null)} style={{ ...lien, color: "var(--text-muted)" }}>Annuler</button>
                    </div>
                  ) : (
                    <div style={{ fontSize: 14.5, fontWeight: 700 }}>🔑 {c.nom} {c.synchronisee && <Pastille couleur="var(--success)" fond="var(--success-fond)">synchronisée</Pastille>}</div>
                  )}
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                    Créée le {DATE.format(new Date(c.creeLe))} · {c.utiliseeLe ? `dernière connexion le ${DATE_HEURE.format(new Date(c.utiliseeLe))}` : "jamais utilisée"}
                    {domaine && c.rpId !== domaine && ` · pour l'adresse ${c.rpId}`}
                  </div>
                </div>
                {edition?.id !== c.id && (
                  <div style={{ display: "flex", gap: 14 }}>
                    <button type="button" onClick={() => setEdition({ id: c.id, nom: c.nom })} style={lien}>Renommer</button>
                    <button type="button" onClick={() => supprimer(c)} style={{ ...lien, color: "var(--danger)" }}>Supprimer</button>
                  </div>
                )}
              </div>
            ))}
            {ailleurs > 0 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "4px 0 0" }}>Une clé ne fonctionne qu&apos;à l&apos;adresse où elle a été créée : crée-en une ici aussi pour te connecter par {domaine}.</p>}

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14, marginTop: 6 }}>
              {possible ? (
                <>
                  <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>Nom de cet appareil</label>
                  <input value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} className="champ" style={{ fontSize: 14, maxWidth: 320, marginBottom: 10 }} />
                  <div>
                    <BoutonPlein icone="cadenas" onClick={enCours ? undefined : creer}>{enCours ? "Création…" : "Créer une clé d'accès sur cet appareil"}</BoutonPlein>
                  </div>
                  <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "10px 0 0", lineHeight: 1.5 }}>
                    Sur iPhone, iPad et Mac, la clé est gardée dans le trousseau iCloud et suit tes appareils Apple ; sur Android, dans le Gestionnaire de mots de passe de Google. Sur un autre appareil, ouvre cette page et crée sa clé, ou utilise ton téléphone : à la connexion, choisis « Utiliser un téléphone » et lis le code QR. Pas de clé sur une tablette partagée de l&apos;atelier : chacun y garde son mot de passe.
                  </p>
                </>
              ) : (
                <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>Ce navigateur ne connaît pas les clés d&apos;accès. Ouvre cette page dans Safari, Chrome ou Edge à jour.</p>
              )}
              {erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, margin: "10px 0 0" }}>{erreur}</p>}
              {fait && <p role="status" style={{ color: "var(--success)", fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>✓ {fait}</p>}
            </div>
          </>
        )}
      </div>

      <div id="ma-signature" style={{ ...stylePanneau, scrollMarginTop: 80 }}>
        <TitrePanneau icone="personne" teinte={TEINTES.vert} titre="Ma signature" sousTitre="Dessinée une fois, pour signer d'un clic les documents de l'appli" />
        <MaSignature signature={maSignature} nomDefaut={moi.nom} />
      </div>
    </div>
  );
}

const lien = { background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 13, fontWeight: 700, color: "var(--accent)" };
