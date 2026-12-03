"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../components/BandeauSection";
import { argent, soldeClient, etatFacture, revenuMensuel } from "@/lib/abonnementsCalculs";
import { NavAbo, Section, Formulaire, CHAMPS_CLIENT, Recherche, CarteListe, Vide, BoutonTexte, bouton } from "../ui";

export default function ClientsClient({ clients, aujourdhui }) {
  const router = useRouter();
  const [ajout, setAjout] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [tous, setTous] = useState(false);

  const enrichis = useMemo(() => clients.map((c) => {
    const actifs = c.abonnements.filter((a) => a.statut === "ACTIF");
    return {
      ...c, actifs,
      mensuel: actifs.reduce((t, a) => t + revenuMensuel(a), 0),
      solde: soldeClient(c.facturesAbonnement),
      retard: c.facturesAbonnement.some((f) => etatFacture(f, aujourdhui) === "EN_RETARD"),
    };
  }), [clients, aujourdhui]);
  // Par défaut, seulement les clients des abonnements (avec un abonnement ou une facture)
  const avecAbo = enrichis.filter((c) => c.abonnements.length || c.facturesAbonnement.length);
  const base = tous || avecAbo.length === 0 ? enrichis : avecAbo;
  const q = recherche.trim().toLowerCase();
  const liste = base.filter((c) => !q || `${c.nom} ${c.courriel || ""} ${c.telephone || ""} ${c.ville || ""} ${c.numero || ""}`.toLowerCase().includes(q));

  return (
    <div className="conteneur-page">
      <BandeauSection icone="👥" titre="Clients" sousTitre="Vos clients abonnés : coordonnées, forfaits et solde." />
      <NavAbo actif="/abonnements/clients" />
      {ajout ? (
        <Formulaire champs={CHAMPS_CLIENT} url="/api/abonnements/clients" bouton="Ajouter le client" onFini={(d) => router.push(`/abonnements/clients/${d.id}`)}>
          <div style={{ textAlign: "center", marginTop: 8 }}><BoutonTexte onClick={() => setAjout(false)} couleur="var(--text-muted)">Annuler</BoutonTexte></div>
        </Formulaire>
      ) : (
        <div style={{ marginBottom: 12 }}><button type="button" onClick={() => setAjout(true)} className="bouton-3d" style={bouton}>+ Nouveau client</button></div>
      )}
      <Recherche valeur={recherche} onChange={setRecherche} placeholder="Chercher un nom, un courriel, une ville…" />
      <Section
        titre={tous || avecAbo.length === 0 ? "Tous les clients" : "Clients des abonnements"}
        sousTitre={`${liste.length} client${liste.length > 1 ? "s" : ""}`}
        droite={avecAbo.length > 0 && avecAbo.length < enrichis.length && <BoutonTexte onClick={() => setTous(!tous)}>{tous ? "Seulement les abonnés" : `Voir les ${enrichis.length}`}</BoutonTexte>}
      >
        {liste.length === 0 ? <Vide>{clients.length ? "Aucun client ne correspond." : "Aucun client pour l'instant."}</Vide> : (
          <div style={{ display: "grid", gap: 8 }}>
            {liste.map((c) => (
              <CarteListe
                key={c.id} href={`/abonnements/clients/${c.id}`} couleur={c.retard ? "var(--danger)" : c.actifs.length ? "var(--success)" : "var(--border)"}
                titre={c.nom}
                sousTitre={[c.actifs.length ? `${c.actifs.length} abonnement${c.actifs.length > 1 ? "s" : ""} actif${c.actifs.length > 1 ? "s" : ""}` : "Aucun abonnement actif", c.courriel, c.ville].filter(Boolean).join(" · ")}
                droite={<>
                  {c.mensuel > 0 && <div style={{ fontWeight: 800 }}>{argent(c.mensuel)}<span style={{ fontWeight: 600, color: "var(--text-muted)" }}> / mois</span></div>}
                  {c.solde > 0 && <div style={{ color: c.retard ? "var(--danger)" : "#b7791f", fontWeight: 700 }}>{argent(c.solde)} à recevoir</div>}
                </>}
              />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
