"use client";

import { useMemo, useState } from "react";
import BandeauSection from "../../components/BandeauSection";
import { Avatar } from "../../components/StyleSection";
import { alertesInstallation, etatConnexion, etatVersion, niveauInstallation, phraseParc, resumeParc, trierParc } from "@/lib/parcCalculs";
import { NavAbo, Section, Statistique, Recherche, Vide, Link, lien, boutonContour } from "../ui";
import { BoutonVerifier, COULEURS_NIVEAU, LignesSante, PastilleNiveau, infosSuivi } from "./composants";

const FILTRES = [
  { code: "TOUS", label: "Toutes" },
  { code: "A_VOIR", label: "À voir" },
  { code: "EN_RETARD", label: "Version en retard" },
  { code: "A_JOUR", label: "À jour" },
];

function dansFiltre(inst, filtre, quand) {
  if (filtre === "A_VOIR") return ["danger", "attention"].includes(niveauInstallation(inst, quand));
  const v = etatVersion(inst, quand).code;
  if (filtre === "EN_RETARD") return v === "EN_RETARD" || v === "DEPLOIEMENT";
  if (filtre === "A_JOUR") return v === "A_JOUR";
  return true;
}

export default function ParcClient({ installations, maintenant, github }) {
  const quand = new Date(maintenant);
  const [filtre, setFiltre] = useState("TOUS");
  const [recherche, setRecherche] = useState("");
  const r = resumeParc(installations, quand);
  const alertes = installations.flatMap((i) => alertesInstallation(i, quand)).sort((a, b) => (a.niveau === b.niveau ? 0 : a.niveau === "danger" ? -1 : 1));
  const erreurGithub = installations.map((i) => i.sante?.github?.erreur).find((e) => e && /GITHUB_|Dépôt GitHub/.test(e));

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return trierParc(installations, quand)
      .filter((i) => dansFiltre(i, filtre, quand))
      .filter((i) => !q || `${i.nom} ${i.branche || ""} ${i.sante?.details?.profil || ""} ${i.adresseRailway || ""}`.toLowerCase().includes(q));
    // quand vient de maintenant : même valeur tant que la page n'est pas rechargée
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [installations, filtre, recherche, maintenant]);

  return (
    <div className="conteneur-page">
      <BandeauSection icone="🛰️" titre="Parc des installations" sousTitre="L'appli de chaque client : en ligne, version qui roule et modifications en attente, sauvegarde, base de données et modules.">
        <p style={{ color: "#fff", fontWeight: 700, fontSize: 14, margin: "10px 0 0", textShadow: "0 1px 6px rgba(0,0,0,0.35)" }}>{phraseParc(r)}</p>
      </BandeauSection>
      <NavAbo actif="/abonnements/parc" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={r.total} label="Installations" note={r.aConfigurer ? `${r.aConfigurer} à configurer` : "Toutes configurées"} teinte="var(--marque, var(--accent))" />
        <Statistique valeur={`${r.enLigne} / ${r.total}`} label="En ligne" note={r.horsLigne ? `${r.horsLigne} hors ligne` : "Aucune panne"} teinte={r.horsLigne ? "var(--danger)" : "var(--success)"} couleur={r.horsLigne ? "var(--danger)" : undefined} />
        <Statistique valeur={r.aJour} label="À jour" note={r.enRetard ? `${r.enRetard} en retard${r.modifications ? ` (jusqu'à ${r.modifications} modifications)` : ""}` : "Aucune en retard"} teinte="#2b6cb0" />
        <Statistique valeur={r.sauvegardes} label="Sauvegardes à voir" note={r.sauvegardes ? "En échec ou en retard" : "Toutes à jour"} teinte={r.sauvegardes ? "var(--danger)" : "var(--success)"} couleur={r.sauvegardes ? "var(--danger)" : undefined} />
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        <BoutonVerifier plein libelle="↻ Vérifier tout le parc" />
        <Link href="/abonnements/clients" style={boutonContour}>👥 Clients</Link>
      </div>

      {erreurGithub && (
        <div className="carte" style={{ marginBottom: 14, borderLeft: `4px solid ${COULEURS_NIVEAU.attention}`, fontSize: 13.5 }}>
          <strong>Modifications en attente invisibles.</strong> {erreurGithub}
          <div style={{ color: "var(--text-muted)", fontSize: 12.5, marginTop: 4 }}>
            Jeton GitHub à accès fin, limité au dépôt {github.depot || "du logiciel"}, permission « Contents : Read-only » — dans les variables Railway de kontrolshop.
          </div>
        </div>
      )}

      {alertes.length > 0 && (
        <Section titre="À voir" sousTitre="Ce qui demande une action">
          {alertes.map((a) => (
            <div key={a.cle} className="ligne-info" style={{ fontSize: 13.5, padding: "6px 0", color: COULEURS_NIVEAU[a.niveau], fontWeight: 600 }}>
              {a.niveau === "danger" ? "🔴" : "🟠"} {a.texte}
            </div>
          ))}
        </Section>
      )}

      <Section titre="Installations" sousTitre={`${liste.length} sur ${installations.length}`}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {FILTRES.map((f) => {
            const n = installations.filter((i) => dansFiltre(i, f.code, quand)).length;
            return (
              <button key={f.code} type="button" onClick={() => setFiltre(f.code)} className="onglet" aria-pressed={filtre === f.code}
                style={{ padding: "6px 12px", borderRadius: 11, fontSize: 12.5, fontWeight: 700, cursor: "pointer", border: "1px solid var(--border)", background: filtre === f.code ? "var(--fond-marque)" : "var(--surface)", color: filtre === f.code ? "#fff" : "var(--text-muted)" }}>
                {f.label} ({n})
              </button>
            );
          })}
        </div>
        {installations.length > 4 && <Recherche valeur={recherche} onChange={setRecherche} placeholder="Chercher un client, une branche, un profil…" />}
        {installations.length === 0 ? (
          <Vide>
            Aucune installation inscrite. Dans la fiche de chaque client (<Link href="/abonnements/clients" style={lien}>Clients</Link>), section Installation : son adresse Railway, puis « Générer le jeton » à copier dans la variable JETON_SANTE de son projet Railway.
          </Vide>
        ) : liste.length === 0 ? (
          <Vide>Aucune installation dans cette vue.</Vide>
        ) : (
          <div className="colonnes-tableau">
            {liste.map((inst) => <CarteInstallation key={inst.id} inst={inst} maintenant={maintenant} />)}
          </div>
        )}
      </Section>
    </div>
  );
}

function CarteInstallation({ inst, maintenant }) {
  const quand = new Date(maintenant);
  const niveau = niveauInstallation(inst, quand);
  const c = etatConnexion(inst, quand);
  const { adresse, branche, surveillance } = infosSuivi(inst);
  const actifs = inst.client?.abonnements || [];
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="carte" style={{ margin: 0, borderLeft: `4px solid ${COULEURS_NIVEAU[niveau]}`, background: `linear-gradient(180deg, color-mix(in srgb, ${COULEURS_NIVEAU[niveau]} 5%, var(--surface)), var(--surface) 70px)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <Avatar nom={inst.nom} taille={38} alerte={niveau === "danger"} titreAlerte="Alerte" />
          <div style={{ minWidth: 0, flex: 1 }}>
            <Link href={`/abonnements/clients/${inst.clientId}`} style={{ fontWeight: 800, fontSize: 15, color: "var(--text)", textDecoration: "none" }}>{inst.nom}</Link>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.35 }}>
              {[branche && `⎇ ${branche}`, surveillance, !actifs.length && "sans abonnement actif"].filter(Boolean).join(" · ")}
            </div>
          </div>
          <PastilleNiveau niveau={c.niveau}>{{ EN_LIGNE: "En ligne", HORS_LIGNE: "Hors ligne", BASE: "Base", SANS_JETON: "Sans jeton", INATTENDU: "À vérifier", INCONNU: "Jamais vérifiée", A_CONFIGURER: "À configurer" }[c.code]}</PastilleNiveau>
        </div>
        <LignesSante inst={inst} maintenant={maintenant} lienGithub={inst.lienGithub} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
          {adresse && <a href={adresse} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 13 }}>Ouvrir l&apos;appli ↗</a>}
          <Link href={`/abonnements/clients/${inst.clientId}`} style={{ ...lien, fontSize: 13 }}>Fiche du client</Link>
          <span style={{ marginLeft: "auto" }}>{adresse && <BoutonVerifier clientId={inst.clientId} libelle="↻ Vérifier" />}</span>
        </div>
      </div>
    </div>
  );
}
