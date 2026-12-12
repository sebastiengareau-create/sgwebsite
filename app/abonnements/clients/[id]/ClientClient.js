"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../../components/BandeauSection";
import { FREQUENCES, trouver, argent, soldeClient, montantPeriode, revenuMensuel, joursRetard, jourISO, libellePeriode, rentabilite, etatRentabilite, pourcent } from "@/lib/abonnementsCalculs";
import { ListeDepenses, NouvelleDepense } from "../../depenses/composants";
import { EnvoiDocuments, DocumentsEnvoyes } from "../../documents/composants";
import { BoutonVerifier, JetonSante, LignesSante, infosSuivi } from "../../parc/composants";
import { SURVEILLANCES } from "@/lib/parcCalculs";
import { NavAbo, Section, Formulaire, CHAMPS_CLIENT, CHAMPS_INSTALLATION, CHAMPS_SUIVI, CarteListe, Vide, Details, PastilleStatut, PastilleEtat, couleurEtat, dateCourte, bouton, boutonContour, lien, BoutonTexte, Link, Statistique, NoteFacturation } from "../../ui";

export default function ClientClient({ client: c, depenses, contexte, auto, aujourdhui, envoyes, bibliotheque, courriel, courrielDefaut, parc, maintenant }) {
  const [envoi, setEnvoi] = useState(false);
  const router = useRouter();
  const [modifier, setModifier] = useState(false);
  const [modifierInstallation, setModifierInstallation] = useState(false);
  const inst = c.installationAbo || {};
  // Parc des installations : branche suivie et fréquence en plus, puis l'état de son appli
  const champsInstallation = parc ? [...CHAMPS_INSTALLATION, ...CHAMPS_SUIVI] : CHAMPS_INSTALLATION;
  const suivi = parc ? infosSuivi(inst) : null;
  const actifs = c.abonnements.filter((a) => a.statut === "ACTIF");
  const mensuel = actifs.reduce((t, a) => t + revenuMensuel(a), 0);
  const ouvertes = c.facturesAbonnement.filter((f) => f.statut === "IMPAYEE");
  const solde = soldeClient(ouvertes);
  const retard = ouvertes.filter((f) => joursRetard(f, aujourdhui) > 0);
  const annee = aujourdhui.slice(0, 4);
  const factureAnnee = c.facturesAbonnement.filter((f) => f.statut !== "ANNULEE" && jourISO(f.dateEmission).startsWith(annee)).reduce((t, f) => t + f.total, 0);
  // Rentabilité de l'année : ses factures moins sa part des dépenses
  const r = rentabilite({ factures: c.facturesAbonnement.map((f) => ({ ...f, clientId: c.id })), depenses, du: `${annee}-01-01`, au: `${annee}-12-31` });
  const sienne = r.clients.find((x) => x.clientId === c.id) || { revenus: 0, depenses: 0, marge: 0, taux: null };
  const etat = etatRentabilite(sienne.taux);
  const [suppression, setSuppression] = useState({ enCours: false, erreur: "" });
  const adresse = [c.adresse, [c.ville, c.province].filter(Boolean).join(" "), c.codePostal].filter(Boolean).join(", ");

  // Ce qui part avec lui, dit avant de confirmer
  async function supprimer() {
    const actives = c.facturesAbonnement.filter((f) => f.statut !== "ANNULEE");
    const recu = c.facturesAbonnement.reduce((t, f) => t + (f.montantPaye || 0), 0);
    const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
    const morceaux = [
      c.abonnements.length && `${pluriel(c.abonnements.length, "abonnement")} (et ${c.abonnements.length > 1 ? "leurs ententes" : "son entente"})`,
      c.facturesAbonnement.length && `${pluriel(c.facturesAbonnement.length, "facture")}${recu > 0.005 ? `, avec ${argent(recu)} de paiements reçus` : ""}`,
      depenses.length && `sa part de ${pluriel(depenses.length, "dépense")} (elle passe aux frais généraux ; les factures des fournisseurs restent)`,
    ].filter(Boolean);
    const question = `Supprimer ${c.nom} ?${morceaux.length ? `\n\nSeront aussi supprimés : ${morceaux.join(" ; ")}.` : ""}${actives.length ? "\n\nSes factures et ses paiements seront retirés de la comptabilité." : ""}\n\nC'est définitif.`;
    if (!window.confirm(question)) return;
    if (recu > 0.005 && window.prompt(`Ce client a payé ${argent(recu)}. Pour confirmer, écris SUPPRIMER :`)?.trim().toUpperCase() !== "SUPPRIMER") return;
    setSuppression({ enCours: true, erreur: "" });
    const res = await fetch(`/api/abonnements/clients/${c.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setSuppression({ enCours: false, erreur: data.erreur || "Erreur." });
    if (data.avertissement) window.alert(data.avertissement);
    router.push("/abonnements/clients");
    router.refresh();
  }

  return (
    <div className="conteneur-page">
      <BandeauSection icone="👤" titre={c.nom} sousTitre={[c.numero, adresse].filter(Boolean).join(" · ") || "Client"} />
      <NavAbo actif="/abonnements/clients" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={argent(mensuel)} label="Par mois" note={`${actifs.length} abonnement${actifs.length > 1 ? "s" : ""} actif${actifs.length > 1 ? "s" : ""}`} teinte="var(--success)" />
        <Statistique valeur={argent(solde)} label="À recevoir" note={retard.length ? `${retard.length} en retard` : `${ouvertes.length} facture${ouvertes.length > 1 ? "s" : ""} ouverte${ouvertes.length > 1 ? "s" : ""}`} teinte="#b7791f" couleur={retard.length ? "var(--danger)" : undefined} />
        <Statistique valeur={argent(factureAnnee)} label={`Facturé en ${annee}`} teinte="#2b6cb0" />
        <Statistique valeur={argent(sienne.depenses)} label={`Dépenses en ${annee}`} note={`${depenses.length} dépense${depenses.length > 1 ? "s" : ""} à son nom`} teinte="#c05621" />
        <Statistique
          valeur={`${sienne.marge < 0 ? "−" : ""}${argent(Math.abs(sienne.marge))}`} label={`Marge en ${annee} · ${pourcent(sienne.taux)}`}
          note={<>{etat.label} · <Link href="/abonnements/rentabilite?periode=annee" style={lien}>tous les clients</Link></>}
          teinte={etat.couleur} couleur={sienne.marge < 0 ? "var(--danger)" : undefined}
        />
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <Link href={`/abonnements/nouveau?client=${c.id}`} className="bouton-3d" style={{ ...bouton, textDecoration: "none" }}>+ Abonnement</Link>
        <Link href={`/abonnements/factures/nouvelle?client=${c.id}`} style={boutonContour}>+ Facture ponctuelle</Link>
        {c.telephone && <a href={`tel:${c.telephone}`} style={boutonContour}>📞 Appeler</a>}
        {c.courriel && <a href={`mailto:${c.courriel}`} style={boutonContour}>✉️ Écrire</a>}
      </div>

      <Section titre="Coordonnées" droite={!modifier && <BoutonTexte onClick={() => setModifier(true)}>Modifier</BoutonTexte>}>
        {modifier ? (
          <Formulaire champs={CHAMPS_CLIENT} initial={c} url={`/api/abonnements/clients/${c.id}`} methode="PATCH" cadre={false} onFini={() => { setModifier(false); router.refresh(); }}>
            <div style={{ textAlign: "center", marginTop: 8 }}><BoutonTexte onClick={() => setModifier(false)} couleur="var(--text-muted)">Annuler</BoutonTexte></div>
          </Formulaire>
        ) : (
          <Details paires={[["Courriel", c.courriel || "—"], ["Téléphone", c.telephone || "—"], ["Adresse", adresse || "—"], ["Client depuis", dateCourte(jourISO(c.creeLe))]]} />
        )}
      </Section>

      <Section titre="Installation" sousTitre="Où roule son appli" droite={!modifierInstallation && <BoutonTexte onClick={() => setModifierInstallation(true)}>Modifier</BoutonTexte>}>
        {modifierInstallation ? (
          <Formulaire champs={champsInstallation} initial={{ ...inst, branche: inst.branche || "", surveillance: inst.surveillance || "HEURE" }} url={`/api/abonnements/clients/${c.id}/installation`} methode="PATCH" cadre={false} onFini={() => { setModifierInstallation(false); router.refresh(); }}>
            <div style={{ textAlign: "center", marginTop: 8 }}><BoutonTexte onClick={() => setModifierInstallation(false)} couleur="var(--text-muted)">Annuler</BoutonTexte></div>
          </Formulaire>
        ) : (
          <Details paires={[
            ...CHAMPS_INSTALLATION.map((ch) => [ch.label, valeurInstallation(inst[ch.nom])]),
            ...(parc ? [["Branche Git", suivi.branche || "—"], ["Vérifier son appli", SURVEILLANCES.find((x) => x.code === (inst.surveillance || "HEURE"))?.label]] : []),
          ]} />
        )}
        {parc && (
          <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid var(--border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
              <strong style={{ fontSize: 14 }}>🛰️ État de son appli</strong>
              <span style={{ display: "inline-flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <Link href="/abonnements/parc" style={{ ...lien, fontSize: 12.5 }}>Tout le parc</Link>
                {suivi.adresse && <BoutonVerifier clientId={c.id} libelle="↻ Vérifier" />}
              </span>
            </div>
            {suivi.adresse
              ? <LignesSante inst={inst} maintenant={maintenant} lienGithub={inst.lienGithub} />
              : <p style={{ color: "var(--text-muted)", fontSize: 13, margin: "4px 0" }}>Inscris son adresse Railway (Modifier) : kontrolshop vérifiera son appli chaque heure.</p>}
            <JetonSante clientId={c.id} configure={Boolean(inst.jetonConfigure)} />
          </div>
        )}
      </Section>

      <Section titre="Abonnements">
        {c.abonnements.length === 0 ? <Vide>Aucun abonnement. « + Abonnement » pour lui en créer un.</Vide> : (
          <div style={{ display: "grid", gap: 8 }}>
            {c.abonnements.map((a) => (
              <CarteListe
                key={a.id} href={`/abonnements/${a.id}`}
                titre={a.titre}
                sousTitre={a.statut === "ACTIF" ? null : `Depuis le ${dateCourte(jourISO(a.dateDebut))}`}
                bas={<><PastilleStatut statut={a.statut} />{a.ententes[0]?.statut === "SIGNEE" && <span style={{ fontSize: 12, fontWeight: 700, color: "var(--success)" }}>✅ Entente signée</span>}<NoteFacturation abonnement={a} auto={auto} aujourdhui={aujourdhui} /></>}
                droite={<><div style={{ fontWeight: 800 }}>{argent(montantPeriode(a.lignes))}</div><div style={{ color: "var(--text-muted)" }}>par {trouver(FREQUENCES, a.frequence)?.court}</div></>}
              />
            ))}
          </div>
        )}
      </Section>

      <Section titre="Factures" sousTitre={c.facturesAbonnement.length ? `${c.facturesAbonnement.length} facture${c.facturesAbonnement.length > 1 ? "s" : ""}` : null}>
        {c.facturesAbonnement.length === 0 ? <Vide>Aucune facture.</Vide> : (
          <div style={{ display: "grid", gap: 8 }}>
            {c.facturesAbonnement.map((f) => (
              <CarteListe
                key={f.id} href={`/abonnements/factures/${f.id}`} couleur={couleurEtat(f)}
                titre={f.numero}
                sousTitre={`${f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "Facture ponctuelle"} · émise le ${dateCourte(jourISO(f.dateEmission))}`}
                droite={<><div style={{ fontWeight: 800 }}>{argent(f.total)}</div><PastilleEtat facture={f} /></>}
              />
            ))}
          </div>
        )}
      </Section>
      <Section
        titre="Documents" id="documents"
        sousTitre="Tout ce qui lui a été envoyé — entente, lettre de bienvenue, factures, documents — avec la confirmation que chaque PDF a été généré par le système"
        droite={<BoutonTexte onClick={() => setEnvoi(!envoi)}>{envoi ? "Fermer" : "📎 Envoyer un document"}</BoutonTexte>}
      >
        {envoi && (
          <div style={{ marginBottom: 12, paddingBottom: 12, borderBottom: "1px solid var(--border)" }}>
            <EnvoiDocuments documents={bibliotheque} clientFixe={{ id: c.id, courrielDefaut }} courriel={courriel} onFini={() => setEnvoi(false)} />
          </div>
        )}
        <DocumentsEnvoyes items={envoyes} />
      </Section>

      <Section titre="Dépenses" sousTitre="Ce que ce client coûte : hébergement, services en ligne, sous-traitance… (sa part d'une facture partagée)">
        <NouvelleDepense {...contexte} clientId={c.id} libelle="+ Dépense pour ce client" />
        <ListeDepenses depenses={depenses} {...contexte} pourClient={c.id} vide="Aucune dépense à son nom." />
      </Section>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 12.5 }}>
        <Link href="/abonnements/clients" style={lien}>← Tous les clients</Link>
        <BoutonTexte onClick={supprimer} couleur="var(--danger)">{suppression.enCours ? "Suppression…" : "🗑 Supprimer ce client"}</BoutonTexte>
      </div>
      {suppression.erreur && <p style={{ color: "var(--danger)", fontSize: 13, fontWeight: 600 }}>{suppression.erreur}</p>}
    </div>
  );
}

// Une adresse web s'ouvre d'un clic ; le reste s'affiche tel quel
function valeurInstallation(v) {
  if (!v) return "—";
  if (/^https?:\/\//i.test(v)) return <a href={v} target="_blank" rel="noreferrer" style={{ ...lien, wordBreak: "break-all" }}>{v.replace(/^https?:\/\//i, "")}</a>;
  return <span style={{ wordBreak: "break-word" }}>{v}</span>;
}
