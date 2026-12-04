"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../../components/BandeauSection";
import { FREQUENCES, trouver, argent, soldeClient, montantPeriode, revenuMensuel, joursRetard, jourISO, libellePeriode, rentabilite, etatRentabilite, pourcent } from "@/lib/abonnementsCalculs";
import { ListeDepenses, NouvelleDepense } from "../../depenses/composants";
import { NavAbo, Section, Formulaire, CHAMPS_CLIENT, CarteListe, Vide, Details, PastilleStatut, PastilleEtat, couleurEtat, dateCourte, bouton, boutonContour, lien, BoutonTexte, Link, Statistique } from "../../ui";

export default function ClientClient({ client: c, depenses, contexte, aujourdhui }) {
  const router = useRouter();
  const [modifier, setModifier] = useState(false);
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
  const adresse = [c.adresse, [c.ville, c.province].filter(Boolean).join(" "), c.codePostal].filter(Boolean).join(", ");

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

      <Section titre="Abonnements">
        {c.abonnements.length === 0 ? <Vide>Aucun abonnement. « + Abonnement » pour lui en créer un.</Vide> : (
          <div style={{ display: "grid", gap: 8 }}>
            {c.abonnements.map((a) => (
              <CarteListe
                key={a.id} href={`/abonnements/${a.id}`}
                titre={a.titre}
                sousTitre={a.statut === "ACTIF" ? `Prochaine facture le ${dateCourte(jourISO(a.prochaineFacturation))}` : `Depuis le ${dateCourte(jourISO(a.dateDebut))}`}
                bas={<><PastilleStatut statut={a.statut} />{a.ententes[0]?.statut === "SIGNEE" && <span style={{ fontSize: 12, fontWeight: 700, color: "var(--success)" }}>✅ Entente signée</span>}</>}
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
      <Section titre="Dépenses" sousTitre="Ce que ce client coûte : hébergement, services en ligne, sous-traitance… (sa part d'une facture partagée)">
        <NouvelleDepense {...contexte} clientId={c.id} libelle="+ Dépense pour ce client" />
        <ListeDepenses depenses={depenses} {...contexte} pourClient={c.id} vide="Aucune dépense à son nom." />
      </Section>

      <p style={{ fontSize: 12.5 }}><Link href="/abonnements/clients" style={lien}>← Tous les clients</Link></p>
    </div>
  );
}
