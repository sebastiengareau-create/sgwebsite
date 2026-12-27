"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BoutonEnLigne from "../../components/BoutonEnLigne";
import BandeauSection from "../../components/BandeauSection";
import { COURRIEL_SOUTIEN } from "@/lib/marque";
import { Icone, TEINTES, GroupeLiens, CarteLien, Panneau, Pastille, TitreGroupe } from "../../components/StyleSection";

export default function AdministrateurClient({ modules, atelierDemo, troupeauDemo, coproDemo, immoDemo, paieDemo, quartsDemo, verrouilleInit, estDeveloppeur, themeInit, tailleTexteInit }) {
  const router = useRouter();
  const [enCoursId, setEnCoursId] = useState(null);
  const [verrouille, setVerrouille] = useState(verrouilleInit);
  const [verrouillageEnCours, setVerrouillageEnCours] = useState(false);
  const [theme, setTheme] = useState(themeInit);
  const [themeEnCours, setThemeEnCours] = useState(false);
  const [tailleTexte, setTailleTexte] = useState(tailleTexteInit);
  const [tailleEnCours, setTailleEnCours] = useState(false);

  async function choisirTheme(nouveauTheme) {
    if (nouveauTheme === theme) return;
    setThemeEnCours(true);
    setTheme(nouveauTheme);
    await fetch("/api/parametres", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme_developpeur: nouveauTheme }),
    });
    setThemeEnCours(false);
    router.refresh();
  }

  async function choisirTailleTexte(nouvelleTaille) {
    if (nouvelleTaille === tailleTexte) return;
    setTailleEnCours(true);
    setTailleTexte(nouvelleTaille);
    await fetch("/api/parametres", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taille_texte_developpeur: nouvelleTaille }),
    });
    setTailleEnCours(false);
    router.refresh();
  }

  async function basculerVerrouillage() {
    const nouveauStatut = !verrouille;
    if (nouveauStatut) {
      if (!window.confirm("Verrouiller l'accès complet à ce logiciel maintenant ? Plus personne (sauf toi) ne pourra rien faire tant que ce ne sera pas décoché.")) return;
    }
    setVerrouillageEnCours(true);
    await fetch("/api/administrateur/verrouillage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verrouille: nouveauStatut }),
    });
    setVerrouille(nouveauStatut);
    setVerrouillageEnCours(false);
    router.refresh();
  }

  async function toggle(moduleId, nouveauStatut) {
    setEnCoursId(moduleId);
    const res = await fetch("/api/administrateur/modules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module: moduleId, actif: nouveauStatut }),
    });
    setEnCoursId(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      window.alert(data.erreur || "Le changement n'a pas pu être enregistré.");
    }
    router.refresh();
  }

  const nbActifs = modules.filter((m) => m.actif).length;

  const actif = (id) => !!modules.find((m) => m.id === id)?.actif;

  return (
    <div className="conteneur-page">
      <BandeauSection icone="⚙️" titre="Administrateur" sousTitre="Visible seulement par toi. Active ou désactive des modules complets sur cette installation." />

      {estDeveloppeur && <BoutonEnLigne />}

      <GroupeLiens
        titre="Configuration" teinte={TEINTES.ambre}
        liens={[
          { href: "/gerant/administrateur/entreprise", icone: "immeuble", label: "Informations de l'entreprise", detail: "Nom, adresse, téléphone, responsable" },
          { href: "/gerant/administrateur/google-places", icone: "epingle", label: "Google — adresses", detail: "Clé API pour compléter les adresses" },
          { href: "/gerant/administrateur/textos", icone: "bulle", label: "Textos (Twilio)", detail: actif("textos") ? "Envois automatiques, essai et journal" : "Module inactif" },
          { href: "/gerant/administrateur/paiement-en-ligne", icone: "banque", label: "Paiement en ligne (Stripe)", detail: actif("paiement_en_ligne") ? "Dépôt demandé et derniers paiements" : "Module inactif" },
        ]}
      />
      <GroupeLiens
        titre="Données" teinte={TEINTES.bleu}
        liens={[
          { href: "/gerant/administrateur/sauvegarde", icone: "boite", label: "Sauvegarde des données", detail: "Télécharger ou recevoir une copie" },
        ]}
      />

      <Panneau
        titre="Modules"
        action={<Pastille couleur="var(--success)" fond="var(--success-fond)">{nbActifs} actif{nbActifs > 1 ? "s" : ""} sur {modules.length}</Pastille>}
      >
        <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>
          Utile pour ajuster ce qu'un client voit, une fois ce logiciel revendu à d'autres garages.
        </p>
        {modules.map((m, i) => (
          <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 4px", borderTop: i === 0 ? "none" : "1px solid var(--border)", opacity: m.pasEncoreConstruit ? 0.5 : 1 }}>
            <span style={{ flexShrink: 0, width: 40, height: 40, borderRadius: 12, background: m.actif ? TEINTES.vert.fond : "var(--surface-alt)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              <Icone nom={ICONES_MODULES[m.id] || "reglages"} taille={20} couleur={m.actif ? TEINTES.vert.couleur : "var(--text-muted)"} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{m.label}</div>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{m.description}</div>
              {m.pasEncoreConstruit && (
                <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>Pas encore construit — l'interrupteur n'a pas d'effet pour l'instant.</div>
              )}
            </div>
            <Interrupteur
              actif={m.actif} couleur="var(--success)" libelle={`${m.actif ? "Désactiver" : "Activer"} le module ${m.label}`}
              onClick={() => toggle(m.id, !m.actif)} disabled={enCoursId === m.id || m.pasEncoreConstruit}
            />
          </div>
        )).flatMap((ligne, i) => {
          // Options du forfait d'un module (ex. Immobilier relié à la
          // comptabilité) : sous lui, offertes seulement quand il est actif
          const m = modules[i];
          if (!m.actif || !m.options?.length) return [ligne];
          return [ligne, ...m.options.map((o) => (
            <div key={o.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 4px 12px 52px" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>↳ {o.label}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{o.description}</div>
              </div>
              <Interrupteur
                actif={o.actif} couleur="var(--success)" libelle={`${o.actif ? "Désactiver" : "Activer"} l'option ${o.label}`}
                onClick={() => toggle(o.id, !o.actif)} disabled={enCoursId === o.id}
              />
            </div>
          ))];
        })}
      </Panneau>

      {atelierDemo && <AtelierDemo etat={atelierDemo} />}
      {troupeauDemo && <TroupeauDemo etat={troupeauDemo} />}
      {paieDemo && <PaieDemo etat={paieDemo} />}
      {quartsDemo && <QuartsDemo etat={quartsDemo} />}
      {coproDemo && <CoproDemo etat={coproDemo} />}
      {immoDemo && <ImmoDemo etat={immoDemo} />}

      {estDeveloppeur && (
        <Panneau titre="Affichage">
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>Pour toi seulement.</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Segments
              options={[["sombre", "🌙 Sombre"], ["clair", "☀️ Clair"]]}
              valeur={theme === "sombre" ? "sombre" : "clair"} onChange={choisirTheme} disabled={themeEnCours}
            />
            <Segments
              options={[["normal", "Texte normal"], ["grand", "Texte plus gros"]]}
              valeur={tailleTexte === "grand" ? "grand" : "normal"} onChange={choisirTailleTexte} disabled={tailleEnCours}
            />
          </div>
        </Panneau>
      )}

      <section style={{ marginBottom: 24 }}>
        <TitreGroupe couleur="var(--danger)">Zone sensible</TitreGroupe>
        <div style={{ position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--danger)", borderRadius: 16, padding: "14px 16px 14px 20px", marginBottom: 10 }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: "var(--danger)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ flexShrink: 0, width: 40, height: 40, borderRadius: 12, background: "var(--danger-fond)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              <Icone nom="cadenas" taille={20} couleur="var(--danger)" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>Verrouiller l'accès complet</div>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                Ex. en cas de défaut de paiement — bloque toute l'installation pour tout le monde (sauf toi) et affiche
                un message pour contacter {COURRIEL_SOUTIEN}.
              </div>
            </div>
            <Interrupteur actif={verrouille} couleur="var(--danger)" libelle={verrouille ? "Déverrouiller l'accès" : "Verrouiller l'accès"} onClick={basculerVerrouillage} disabled={verrouillageEnCours} />
          </div>
          {verrouille && (
            <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: "var(--danger)" }}>
              🔒 Actuellement verrouillé — personne d'autre que toi ne peut utiliser le logiciel.
            </div>
          )}
        </div>
        <CarteLien
          href="/gerant/administrateur/reinitialisation" icone="poubelle" teinte={TEINTES.rouge}
          label="Réinitialisation" detail="Effacer les données de l'installation"
        />
      </section>
    </div>
  );
}

// Atelier de démonstration (lib/atelierDemo.js) : clients, véhicules,
// inventaire, bons, factures, soumissions et rendez-vous pour présenter le
// logiciel — se charge dans un atelier sans bon, se retire d'un coup
function AtelierDemo({ etat }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");

  async function appeler(methode) {
    setEnCours(true);
    setMessage("");
    const res = await fetch("/api/administrateur/atelier-demo", { method: methode });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    setMessage(!res.ok ? data.erreur || "L'opération a échoué."
      : methode === "POST" ? `Atelier de démonstration chargé : ${data.clients} clients, ${data.bons} bons, ${data.factures} factures, ${data.inspections} inspections${data.pneus ? `, ${data.pneus} jeux de pneus` : ""}.`
      : `Atelier de démonstration retiré : ${data.clients} clients, ${data.bons} bons.${data.gardes > 0 ? ` ${data.gardes} pièce(s), fournisseur(s) ou employé(s) gardés : ils servent à un vrai dossier.` : ""}`);
    router.refresh();
  }
  function retirer() {
    if (window.confirm(`Retirer l'atelier de démonstration ? Ses ${etat.clients} clients disparaissent avec leurs véhicules, leurs ${etat.bons} bons (y compris ceux ajoutés pendant les essais), leurs factures et leurs paiements, ainsi que les pièces, fournisseurs et employés de démonstration. Les vrais dossiers ne sont pas touchés.`)) appeler("DELETE");
  }

  const bouton = { padding: "9px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  return (
    <Panneau titre="Atelier de démonstration">
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>
        Pour présenter ou essayer le logiciel : huit clients et leurs véhicules, un inventaire avec des pièces sous le minimum, deux mécaniciens, des bons à chaque étape (en attente, chrono en marche, à facturer), dix semaines de factures (payées, en retard, payée en partie), des soumissions, des rendez-vous, des inspections numériques (approuvée par le client, envoyée en attente de réponse, en cours, et des points à revoir au rendez-vous de demain) et des pneus entreposés (visibles avec le module Entreposage de pneus).
      </p>
      {etat.charge ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>Atelier de démonstration chargé : {etat.clients} clients, {etat.bons} bons.</span>
          <a href="/gerant" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Voir la vue d'ensemble</a>
          <button type="button" onClick={retirer} disabled={enCours} style={{ ...bouton, marginLeft: "auto", background: "var(--surface)", border: "1px solid var(--danger)", color: "var(--danger)" }}>{enCours ? "…" : "Retirer l'atelier de démonstration"}</button>
        </div>
      ) : etat.bonsAtelier > 0 ? (
        <p style={{ fontSize: 13.5, margin: 0 }}>L'atelier contient déjà {etat.bonsAtelier} bon{etat.bonsAtelier > 1 ? "s" : ""} de travail : l'atelier de démonstration ne se charge que dans un atelier sans bon.</p>
      ) : (
        <button type="button" onClick={() => appeler("POST")} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "Chargement…" : "Charger l'atelier de démonstration"}</button>
      )}
      {message && <p style={{ fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{message}</p>}
    </Panneau>
  );
}

// Troupeau de démonstration du module Élevage (lib/elevageDemo.js) : se
// charge dans un troupeau vide, se retire d'un coup
function TroupeauDemo({ etat }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");

  async function appeler(methode) {
    setEnCours(true);
    setMessage("");
    const res = await fetch("/api/administrateur/elevage-demo", { method: methode });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    setMessage(!res.ok ? data.erreur || "L'opération a échoué." : methode === "POST" ? `${data.betes} bêtes de démonstration ajoutées.` : `${data.betes} bêtes de démonstration retirées.`);
    router.refresh();
  }
  function retirer() {
    if (window.confirm(`Retirer les ${etat.demo} bêtes de démonstration, avec leurs pesées, leurs paquets et leurs ventes ? Les vraies bêtes ne sont pas touchées.`)) appeler("DELETE");
  }

  const bouton = { padding: "9px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  return (
    <Panneau titre="Troupeau de démonstration">
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>
        Pour présenter le module Élevage : neuf bêtes wagyu avec leurs pesées, frais et soins, une vache gestante, deux bêtes abattues avec leurs paquets, et des ventes sur neuf mois.
      </p>
      {etat.demo > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>{etat.demo} bêtes de démonstration dans le troupeau.</span>
          <a href="/elevage" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Voir le troupeau</a>
          <button type="button" onClick={retirer} disabled={enCours} style={{ ...bouton, marginLeft: "auto", background: "var(--surface)", border: "1px solid var(--danger)", color: "var(--danger)" }}>{enCours ? "…" : "Retirer le troupeau de démonstration"}</button>
        </div>
      ) : etat.betes > 0 ? (
        <p style={{ fontSize: 13.5, margin: 0 }}>Le troupeau contient déjà {etat.betes} bête{etat.betes > 1 ? "s" : ""} : le troupeau de démonstration ne se charge que dans un troupeau vide.</p>
      ) : (
        <button type="button" onClick={() => appeler("POST")} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "Chargement…" : "Charger le troupeau de démonstration"}</button>
      )}
      {message && <p style={{ fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{message}</p>}
    </Panneau>
  );
}

const ICONES_MODULES = {
  calendrier: "calendrier", comptabilite: "banque", paie: "calculatrice", notifications: "alerte",
  documents: "document", jobs_deplacement: "vehicule", elevage: "drapeau", copropriete: "immeuble", immobilier: "maison", abonnements: "echange",
};

// Interrupteur marche/arrêt, bien visible même éteint (thème clair ou sombre)
function Interrupteur({ actif, couleur, libelle, onClick, disabled }) {
  return (
    <button
      type="button" role="switch" aria-checked={actif} aria-label={libelle}
      onClick={onClick} disabled={disabled}
      style={{
        width: 50, height: 30, borderRadius: 999, border: "none", position: "relative", flexShrink: 0,
        cursor: disabled ? "not-allowed" : "pointer", background: actif ? couleur : "var(--border)", transition: "background 0.15s",
      }}
    >
      <span style={{
        position: "absolute", top: 3, left: actif ? 23 : 3, width: 24, height: 24, borderRadius: "50%",
        background: "white", boxShadow: "0 1px 3px rgba(0,0,0,0.25)", transition: "left 0.15s",
      }} />
    </button>
  );
}

// Choix entre deux ou trois options, en onglets
function Segments({ options, valeur, onChange, disabled }) {
  return (
    <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 12, background: "var(--bg)" }}>
      {options.map(([cle, libelle]) => {
        const actif = valeur === cle;
        return (
          <button
            key={cle} type="button" onClick={() => onChange(cle)} disabled={disabled}
            style={{
              flex: 1, padding: "10px 12px", borderRadius: 9, border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700,
              background: actif ? "var(--fond-marque)" : "transparent", color: actif ? "#fff" : "var(--text-muted)",
            }}
          >
            {libelle}
          </button>
        );
      })}
    </div>
  );
}

// Copropriété de démonstration du module Copropriété (lib/coproprieteDemo.js) :
// se charge dans une copropriété vide, se retire d'un coup
function CoproDemo({ etat }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");

  async function appeler(methode) {
    setEnCours(true);
    setMessage("");
    const res = await fetch("/api/administrateur/copropriete-demo", { method: methode });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    const resume = `${data.unites} unités, ${data.coproprietaires} copropriétaires, ${data.demandes} demandes, ${data.travaux} bons de travail`;
    setMessage(!res.ok ? data.erreur || "L'opération a échoué." : methode === "POST" ? `Copropriété de démonstration chargée : ${resume}.` : `Copropriété de démonstration retirée : ${resume}.`);
    router.refresh();
  }
  function retirer() {
    if (window.confirm(`Retirer la copropriété de démonstration ? Son immeuble disparaît avec ses ${etat.unites} unités, ses copropriétaires, ses charges et paiements, ses demandes et bons de travail (y compris ceux ajoutés pendant les essais), ses entretiens, ses documents et ses budgets. Un vrai immeuble ajouté à côté n'est pas touché.`)) appeler("DELETE");
  }

  const bouton = { padding: "9px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  return (
    <Panneau titre="Copropriété de démonstration">
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>
        Pour présenter le module Copropriété : un immeuble de 13 unités et ses copropriétaires, stationnements et rangements, deux budgets, six mois de cotisations et de paiements (une unité en retard, une cotisation spéciale), des demandes et des bons de travail à chaque étape, l'entretien préventif, des documents et quatre accès au portail.
      </p>
      {etat.charge ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>Copropriété de démonstration chargée : {etat.unites} unités.</span>
          <a href="/copropriete" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Voir la copropriété</a>
          <button type="button" onClick={retirer} disabled={enCours} style={{ ...bouton, marginLeft: "auto", background: "var(--surface)", border: "1px solid var(--danger)", color: "var(--danger)" }}>{enCours ? "…" : "Retirer la copropriété de démonstration"}</button>
        </div>
      ) : !etat.vide ? (
        <p style={{ fontSize: 13.5, margin: 0 }}>La copropriété contient déjà des immeubles, des unités, des copropriétaires ou un budget : la copropriété de démonstration ne se charge que dans une copropriété vide.</p>
      ) : (
        <button type="button" onClick={() => appeler("POST")} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "Chargement…" : "Charger la copropriété de démonstration"}</button>
      )}
      {message && <p style={{ fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{message}</p>}
    </Panneau>
  );
}

// Immobilier de démonstration du module Immobilier (lib/immobilierDemo.js) :
// se charge dans un parc immobilier vide, se retire d'un coup
function ImmoDemo({ etat }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");

  async function appeler(methode) {
    setEnCours(true);
    setMessage("");
    const res = await fetch("/api/administrateur/immobilier-demo", { method: methode });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    const resume = `${data.immeubles} immeubles, ${data.logements} logements, ${data.locataires} locataires, ${data.reparations} réparations`;
    setMessage(!res.ok ? data.erreur || "L'opération a échoué." : methode === "POST" ? `Immobilier de démonstration chargé : ${resume}.` : `Immobilier de démonstration retiré : ${resume}.`);
    router.refresh();
  }
  function retirer() {
    if (window.confirm(`Retirer l'immobilier de démonstration ? Ses ${etat.immeubles} immeubles disparaissent avec leurs logements, baux, loyers et paiements, dépenses, réparations et documents (y compris ceux ajoutés pendant les essais), et ses locataires. Un vrai immeuble ajouté à côté n'est pas touché.`)) appeler("DELETE");
  }

  const bouton = { padding: "9px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  return (
    <Panneau titre="Immobilier de démonstration">
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>
        Pour présenter le module Immobilier : trois immeubles (triplex, sixplex, immeuble mixte avec deux commerces), leurs locataires et leurs baux (un à renouveler, des avis de modification à envoyer, un logement vacant), douze mois de loyers et de paiements avec des retards, un an de dépenses, des réparations à chaque étape et des documents (avis de modification, rappel de retard, avis de visite, état des lieux et fiches de bail générés par l'appli ; assurance qui expire bientôt) et trois locataires avec accès à leur portail.
      </p>
      {etat.charge ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>Immobilier de démonstration chargé : {etat.immeubles} immeubles, {etat.logements} logements.</span>
          <a href="/immobilier" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Voir l'immobilier</a>
          <button type="button" onClick={retirer} disabled={enCours} style={{ ...bouton, marginLeft: "auto", background: "var(--surface)", border: "1px solid var(--danger)", color: "var(--danger)" }}>{enCours ? "…" : "Retirer l'immobilier de démonstration"}</button>
        </div>
      ) : !etat.vide ? (
        <p style={{ fontSize: 13.5, margin: 0 }}>Le module contient déjà des immeubles ou des locataires : l'immobilier de démonstration ne se charge que dans un parc vide.</p>
      ) : (
        <button type="button" onClick={() => appeler("POST")} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "Chargement…" : "Charger l'immobilier de démonstration"}</button>
      )}
      {message && <p style={{ fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{message}</p>}
    </Panneau>
  );
}

// Paie de démonstration du module Paie (lib/paieDemo.js) : se charge s'il
// n'y a encore aucun lot de paie, se retire d'un coup
function PaieDemo({ etat }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");

  async function appeler(methode) {
    setEnCours(true);
    setMessage("");
    const res = await fetch("/api/administrateur/paie-demo", { method: methode });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    setMessage(!res.ok ? data.erreur || "L'opération a échoué."
      : methode === "POST" ? `Paie de démonstration chargée : ${data.employes} employés, ${data.lots} lots, ${data.paies} paies.`
      : `Paie de démonstration retirée : ${data.employes} employés, ${data.paies} paies, ${data.lots} lots.${data.gardes > 0 ? ` ${data.gardes} employé(s) de démonstration désactivé(s) plutôt que supprimé(s) : ils ont servi à un vrai dossier.` : ""}`);
    router.refresh();
  }
  function retirer() {
    if (window.confirm(`Retirer la paie de démonstration ? Ses ${etat.employes} employés disparaissent avec leurs ${etat.paies} paies (y compris celles faites pendant les essais), les écritures de ces paies, leurs heures et leurs retenues. Les vrais employés et leurs paies ne sont pas touchés.`)) appeler("DELETE");
  }

  const bouton = { padding: "9px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  return (
    <Panneau titre="Paie de démonstration">
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>
        Pour présenter le module Paie sans toucher aux vrais employés : quatre employés fictifs (trois à l'heure, une à salaire ; REER, assurance collective, vacances à 6 %), dix semaines d'heures poinçonnées avec une semaine d'heures supplémentaires, trois lots comptabilisés (talons, cumulatifs, remises à payer) et le lot de la dernière période en brouillon, prêt à traiter.
      </p>
      {etat.charge ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>Paie de démonstration chargée : {etat.employes} employés, {etat.paies} paies.</span>
          <a href="/gerant/paie" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Voir la paie</a>
          <button type="button" onClick={retirer} disabled={enCours} style={{ ...bouton, marginLeft: "auto", background: "var(--surface)", border: "1px solid var(--danger)", color: "var(--danger)" }}>{enCours ? "…" : "Retirer la paie de démonstration"}</button>
        </div>
      ) : etat.lots > 0 ? (
        <p style={{ fontSize: 13.5, margin: 0 }}>Il y a déjà {etat.lots} lot{etat.lots > 1 ? "s" : ""} de paie : la paie de démonstration ne se charge que s'il n'y en a encore aucun.</p>
      ) : (
        <button type="button" onClick={() => appeler("POST")} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "Chargement…" : "Charger la paie de démonstration"}</button>
      )}
      {message && <p style={{ fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{message}</p>}
    </Panneau>
  );
}

// Pointage de démonstration du module Pointage de quart (lib/quartsDemo.js) :
// se charge s'il n'y a encore aucune période de feuille de temps, se retire d'un coup
function QuartsDemo({ etat }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");

  async function appeler(methode) {
    setEnCours(true);
    setMessage("");
    const res = await fetch("/api/administrateur/quarts-demo", { method: methode });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    setMessage(!res.ok ? data.erreur || "L'opération a échoué."
      : methode === "POST" ? `Pointage de démonstration chargé : ${data.employes} employés, ${data.quarts} pointages, une période verrouillée et la période en cours.`
      : `Pointage de démonstration retiré : ${data.employes} employés, ${data.quarts} pointages.${data.gardes > 0 ? ` ${data.gardes} employé(s) de démonstration désactivé(s) plutôt que supprimé(s) : ils ont servi à un vrai dossier.` : ""}`);
    router.refresh();
  }
  function retirer() {
    if (window.confirm(`Retirer le pointage de démonstration ? Ses ${etat.employes} employés disparaissent avec leurs ${etat.quarts} pointages, leur temps, leur journal de corrections, la période verrouillée et les deux bons « flotte de démonstration ». Les vrais employés et leurs pointages ne sont pas touchés.`)) appeler("DELETE");
  }

  const bouton = { padding: "9px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  return (
    <Panneau titre="Pointage de démonstration">
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "-6px 0 12px" }}>
        Pour présenter le pointage de quart et les feuilles de temps sans toucher aux vrais employés : trois employés fictifs qui pointent depuis six semaines (efficacité élevée, moyenne et faible), une période approuvée et verrouillée avec heures supplémentaires, prime et corrections au journal, et la période en cours avec ce qu'un gérant doit régler (départ non pointé, temps hors quart, quart resté ouvert). Crée aussi un client et deux bons « flotte de démonstration » à 0 $ pour porter le temps sur les bons.
      </p>
      {etat.charge ? (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 700 }}>Pointage de démonstration chargé : {etat.employes} employés, {etat.quarts} pointages.</span>
          <a href="/gerant/feuilles-temps" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--accent-ombre)" }}>Voir les feuilles de temps</a>
          <button type="button" onClick={retirer} disabled={enCours} style={{ ...bouton, marginLeft: "auto", background: "var(--surface)", border: "1px solid var(--danger)", color: "var(--danger)" }}>{enCours ? "…" : "Retirer le pointage de démonstration"}</button>
        </div>
      ) : etat.periodes > 0 ? (
        <p style={{ fontSize: 13.5, margin: 0 }}>Il y a déjà {etat.periodes} période{etat.periodes > 1 ? "s" : ""} de feuille de temps : le pointage de démonstration ne se charge que s'il n'y en a encore aucune.</p>
      ) : (
        <button type="button" onClick={() => appeler("POST")} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "Chargement…" : "Charger le pointage de démonstration"}</button>
      )}
      {message && <p style={{ fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{message}</p>}
    </Panneau>
  );
}
