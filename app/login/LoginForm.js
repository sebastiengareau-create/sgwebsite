"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import LogoClient from "../components/LogoClient";
import { SignatureKontrolshop } from "../components/LogoKontrolshop";
import { Icone } from "../components/StyleSection";
import { CLIENT } from "@/lib/client";
import { startAuthentication, browserSupportsWebAuthn, browserSupportsWebAuthnAutofill, WebAuthnAbortService } from "@simplewebauthn/browser";

// Page de connexion : une photo du métier de la déclinaison sur toute la
// page (lib/fondConnexion.js), un voile de la couleur de l'installation et,
// au centre, la carte de connexion (mot de passe, puis code de la double
// vérification).
// fond : { src, position } de la photo (page.js)
// dejaConnecte : { nom, accueil } si la session est encore valide (page.js)

// Garde-fou : une page qui refuse l'accès renvoie ici même quand on est
// connecté — un deuxième renvoi en moins de 15 secondes n'est pas refait.
const CLE_RETOUR = "retour-connexion";
const DELAI_RETOUR_MS = 15 * 1000;
// Appareil déjà entré avec sa clé d'accès : elle se relance toute seule
const CLE_UTILISEE = "cle-acces-utilisee"; // aussi posé par Mon compte (MonCompteClient.js)

export default function LoginForm({ nomEntreprise, fond, dejaConnecte }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deconnecteInactivite = searchParams.get("deconnecte") === "inactivite";
  const sortieVoulue = searchParams.get("sortie") === "1";
  const [courriel, setCourriel] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);
  // Double vérification : null, ou { courriel } quand un code a été envoyé
  const [etapeCode, setEtapeCode] = useState(null);
  const [code, setCode] = useState("");
  const [memoriser, setMemoriser] = useState(true);
  const [voirMotDePasse, setVoirMotDePasse] = useState(false);
  // Encore connecté : renvoyé tout seul dans l'appli, sauf si on en revient
  // à l'instant (accès refusé) — le bouton « Continuer » reste alors offert
  const [renvoi, setRenvoi] = useState(!!dejaConnecte);
  // Clés d'accès (lib/clesAcces.js) : offertes si le navigateur les connaît
  const [clesPossibles, setClesPossibles] = useState(false);

  useEffect(() => {
    if (!dejaConnecte) return;
    let dernier = 0;
    try { dernier = Number(sessionStorage.getItem(CLE_RETOUR)) || 0; } catch {}
    if (Date.now() - dernier < DELAI_RETOUR_MS) { setRenvoi(false); return; }
    try { sessionStorage.setItem(CLE_RETOUR, String(Date.now())); } catch {}
    window.location.replace(dejaConnecte.accueil);
  }, [dejaConnecte]);

  // Clé d'accès (lib/clesAcces.js), de trois façons :
  // - "bouton" : « Se connecter avec une clé d'accès » ;
  // - "lancement" : sur un appareil déjà entré avec sa clé, la fenêtre de
  //   l'appareil s'ouvre dès l'arrivée sur la page (sauf après « Déconnexion ») ;
  // - "clavier" : la clé proposée par le clavier dans le champ courriel.
  // → "ok", "annule" (fenêtre fermée, ou refusée sans un toucher) ou "erreur"
  async function connecterAvecCle(mode = "bouton") {
    const silencieux = mode !== "bouton";
    let enCours = !silencieux;
    if (!silencieux) { setErreur(""); setChargement(true); }
    try {
      const o = await fetch("/api/auth/cle-acces/options", { method: "POST" });
      const od = await o.json().catch(() => ({}));
      if (!o.ok) { if (!silencieux) setErreur(od.erreur || "Clé d'accès indisponible."); return "erreur"; }
      const reponse = await startAuthentication({ optionsJSON: od.options, useBrowserAutofill: mode === "clavier" });
      if (silencieux) { enCours = true; setChargement(true); }
      const res = await fetch("/api/auth/cle-acces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reponse }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Clé supprimée ou refusée : ne plus la relancer toute seule ici
        try { localStorage.removeItem(CLE_UTILISEE); } catch {}
        setErreur(data.erreur || "Clé d'accès refusée.");
        return "erreur";
      }
      try { localStorage.setItem(CLE_UTILISEE, "1"); } catch {}
      entrer();
      return "ok";
    } catch (e) {
      const annule = e?.name === "NotAllowedError" || e?.name === "AbortError" || e?.code === "ERROR_CEREMONY_ABORTED";
      if (!silencieux && !annule) setErreur("La clé d'accès n'a pas fonctionné sur cet appareil. Connecte-toi avec ton mot de passe.");
      return annule ? "annule" : "erreur";
    } finally {
      if (enCours) setChargement(false);
    }
  }

  useEffect(() => {
    if (!browserSupportsWebAuthn()) return;
    setClesPossibles(true);
    let actif = true;
    const clavier = () => browserSupportsWebAuthnAutofill().then((oui) => { if (oui && actif) connecterAvecCle("clavier"); }).catch(() => {});
    let dejaUtilisee = false;
    try { dejaUtilisee = localStorage.getItem(CLE_UTILISEE) === "1"; } catch {}
    if (dejaUtilisee && !dejaConnecte && !sortieVoulue) {
      // Fenêtre fermée, ou refusée par le navigateur sans un toucher : le
      // bouton reste, et le clavier propose la clé
      connecterAvecCle("lancement").then((r) => { if (r !== "ok" && actif) clavier(); });
    } else {
      clavier();
    }
    return () => { actif = false; WebAuthnAbortService.cancelCeremony(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // « / » mène à sa page d'arrivée selon ses accès (lib/accueil.js)
  function entrer() {
    router.push("/");
    router.refresh();
  }

  async function seConnecter(e) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courriel, motDePasse }),
    });
    setChargement(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Courriel ou mot de passe incorrect.");
      return;
    }
    const data = await res.json();
    if (data.etape === "code") {
      setCode("");
      setEtapeCode({ courriel: data.courriel });
      return;
    }
    entrer();
  }

  async function validerCode(e) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    const res = await fetch("/api/auth/login/code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, memoriser }),
    });
    setChargement(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErreur(data.erreur || "Code incorrect.");
      setCode("");
      if (data.expire) setEtapeCode(null); // retour au mot de passe
      return;
    }
    entrer();
  }

  // Carte de droite (ou du bas, au téléphone) : le mot de passe, ou le code
  // de la double vérification
  const carte = etapeCode ? (
    <form onSubmit={validerCode} className="connexion-carte">
      <span className="connexion-logo"><LogoClient alt={nomEntreprise} width={160} height={107} priority /></span>
      <h1 className="connexion-titre">Vérification</h1>
      <p className="connexion-sous">
        Un code à 6 chiffres vient d&apos;être envoyé à {etapeCode.courriel}. Il est valide 10 minutes.
      </p>

      <label htmlFor="code-connexion" className="connexion-etiquette">Code reçu par courriel</label>
      <input
        id="code-connexion" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={7}
        value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
        className="connexion-champ" style={{ fontSize: 22, letterSpacing: 6, textAlign: "center" }}
        placeholder="000000"
      />
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
        <input type="checkbox" checked={memoriser} onChange={(e) => setMemoriser(e.target.checked)} style={{ width: 18, height: 18 }} />
        Ne plus demander sur cet appareil pendant 30 jours
      </label>

      {erreur && <p role="alert" className="connexion-erreur">{erreur}</p>}

      <button type="submit" disabled={chargement} className="connexion-bouton">
        {chargement ? "Vérification…" : "Valider"}
      </button>
      <button
        type="button" onClick={() => { setEtapeCode(null); setErreur(""); }}
        style={{ width: "100%", marginTop: 10, padding: 10, background: "none", border: "none", color: "var(--text-muted)", fontSize: 13, textDecoration: "underline", cursor: "pointer" }}
      >
        Recommencer la connexion
      </button>
    </form>
  ) : (
    <form onSubmit={seConnecter} className="connexion-carte">
      <span className="connexion-logo"><LogoClient alt={nomEntreprise} width={160} height={107} priority /></span>
      <h1 className="connexion-titre">{nomEntreprise}</h1>
      <p className="connexion-sous">Connecte-toi pour continuer</p>

      {dejaConnecte && (
        <p className="connexion-avis">
          {renvoi ? "Retour à l’appli…" : <>Tu es encore connecté{dejaConnecte.nom ? ` (${dejaConnecte.nom})` : ""}. <a href={dejaConnecte.accueil} style={{ fontWeight: 700, color: "inherit" }}>Continuer</a></>}
        </p>
      )}
      {deconnecteInactivite && (
        <p className="connexion-avis">Déconnecté après une période d&apos;inactivité.</p>
      )}

      <label htmlFor="courriel-connexion" className="connexion-etiquette">Courriel</label>
      <input
        id="courriel-connexion"
        type="email"
        autoComplete="username webauthn"
        required
        value={courriel}
        onChange={(e) => setCourriel(e.target.value)}
        className="connexion-champ"
        placeholder="toi@tondomaine.com"
      />

      <label htmlFor="mdp-connexion" className="connexion-etiquette">Mot de passe</label>
      <div style={{ position: "relative" }}>
        <input
          id="mdp-connexion"
          type={voirMotDePasse ? "text" : "password"}
          autoComplete="current-password"
          required
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
          className="connexion-champ"
          style={{ paddingRight: 46 }}
        />
        <button
          type="button" onClick={() => setVoirMotDePasse((v) => !v)}
          aria-label={voirMotDePasse ? "Cacher le mot de passe" : "Afficher le mot de passe"} title={voirMotDePasse ? "Cacher" : "Afficher"}
          className="connexion-oeil"
        >
          <Icone nom={voirMotDePasse ? "oeilBarre" : "oeil"} taille={19} />
        </button>
      </div>

      {erreur && <p role="alert" className="connexion-erreur">{erreur}</p>}

      <button type="submit" disabled={chargement} className="connexion-bouton">
        {chargement ? "Connexion…" : "Se connecter"}
      </button>
      {clesPossibles && (
        <>
          <div className="connexion-ou"><span>ou</span></div>
          <button type="button" onClick={() => connecterAvecCle("bouton")} disabled={chargement} className="connexion-bouton-cle">
            <Icone nom="cle" taille={18} /> Se connecter avec une clé d&apos;accès
          </button>
          <p className="connexion-aide-cle">Face ID, empreinte ou NIP de l&apos;appareil — à créer une fois dans Mon compte.</p>
        </>
      )}

      {/* Marque du logiciel — discrète, sous le formulaire du client */}
      <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
        <SignatureKontrolshop />
      </div>
    </form>
  );

  return (
    <div className="connexion">
      <Image src={fond.src} alt="" fill priority sizes="100vw" quality={75} className="connexion-fond" style={{ objectPosition: fond.position }} />
      <div className="connexion-voile" aria-hidden="true" />
      {CLIENT.ecranDemo && <span className="connexion-demo">DÉMO</span>}
      <main className="connexion-zone">{carte}</main>
    </div>
  );
}
