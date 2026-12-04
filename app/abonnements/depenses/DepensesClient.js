"use client";

import { useMemo, useState } from "react";
import BandeauSection from "../../components/BandeauSection";
import { CATEGORIES_DEPENSE_ABO, argent, arrondi, jourISO, coutDepense } from "@/lib/abonnementsCalculs";
import { NavAbo, Section, Statistique, Recherche, champStyle, lien, Link } from "../ui";
import { ListeDepenses, NouvelleDepense } from "./composants";

export default function DepensesClient({ depenses, clients, fournisseurs, taxes, lienActif, aujourdhui, nouvelle }) {
  const [recherche, setRecherche] = useState("");
  const [categorie, setCategorie] = useState("");
  const [client, setClient] = useState("");

  const mois = aujourdhui.slice(0, 7);
  const annee = aujourdhui.slice(0, 4);
  const chiffres = useMemo(() => {
    const du = (filtre) => arrondi(depenses.filter((d) => filtre(jourISO(d.date))).reduce((s, d) => s + coutDepense(d), 0));
    const generaux = arrondi(depenses.filter((d) => jourISO(d.date).startsWith(annee)).reduce((s, d) => s + coutDepense(d) - d.parts.reduce((t, p) => t + p.montant, 0), 0));
    const aPayer = depenses.filter((d) => d.statutFacture === "IMPAYEE");
    return { mois: du((j) => j.startsWith(mois)), annee: du((j) => j.startsWith(annee)), generaux, aPayer: aPayer.length, montantAPayer: arrondi(aPayer.reduce((s, d) => s + d.montant, 0)) };
  }, [depenses, mois, annee]);

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return depenses
      .filter((d) => !categorie || d.categorie === categorie)
      .filter((d) => !client || (client === "_generaux" ? coutDepense(d) - d.parts.reduce((s, p) => s + p.montant, 0) > 0.004 : d.parts.some((p) => p.clientId === client)))
      .filter((d) => !q || `${d.description} ${d.payeA || ""} ${d.reference || ""} ${d.parts.map((p) => p.client.nom).join(" ")}`.toLowerCase().includes(q));
  }, [depenses, recherche, categorie, client]);

  return (
    <div className="conteneur-page">
      <BandeauSection icone="💸" titre="Dépenses" sousTitre="Ce que coûte chaque client : hébergement, services en ligne, sous-traitance…" />
      <NavAbo actif="/abonnements/depenses" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={argent(chiffres.mois)} label="Ce mois-ci" teinte="#c05621" />
        <Statistique valeur={argent(chiffres.annee)} label={`En ${annee}`} teinte="#2b6cb0" />
        <Statistique valeur={argent(chiffres.generaux)} label="Frais généraux" note={`en ${annee}, attribués à aucun client`} teinte="#718096" />
        {lienActif && <Statistique valeur={argent(chiffres.montantAPayer)} label="À payer" note={`${chiffres.aPayer} facture${chiffres.aPayer > 1 ? "s" : ""} aux comptes à payer`} teinte="#d08a12" />}
      </div>

      <NouvelleDepense clients={clients} fournisseurs={fournisseurs} taxes={taxes} lienActif={lienActif} ouvertDepart={nouvelle} />

      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 12px" }}>
        {lienActif
          ? <>Chaque dépense est aussi une facture du fournisseur aux <Link href="/gerant/comptabilite/comptes-a-payer" style={lien}>comptes à payer</Link> : elle se paie là, et se corrige ici. </>
          : <>Le lien avec la comptabilité n'est pas actif : les dépenses restent ici, sans aller aux comptes à payer. </>}
        La <Link href="/abonnements/rentabilite" style={lien}>rentabilité par client</Link> en tient compte.
      </p>

      <Section titre="Toutes les dépenses" sousTitre={`${liste.length} sur ${depenses.length}`}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0 10px" }}>
          <Recherche valeur={recherche} onChange={setRecherche} placeholder="Chercher (description, fournisseur, client…)" />
          <select value={categorie} onChange={(e) => setCategorie(e.target.value)} style={{ ...champStyle, padding: "11px 12px", borderRadius: 12 }} aria-label="Catégorie">
            <option value="">Toutes les catégories</option>
            {CATEGORIES_DEPENSE_ABO.map((c) => <option key={c.code} value={c.code}>{c.icone} {c.label}</option>)}
          </select>
          <select value={client} onChange={(e) => setClient(e.target.value)} style={{ ...champStyle, padding: "11px 12px", borderRadius: 12 }} aria-label="Client">
            <option value="">Tous les clients</option>
            <option value="_generaux">Frais généraux</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </div>
        <ListeDepenses
          depenses={liste} clients={clients} fournisseurs={fournisseurs} taxes={taxes} lienActif={lienActif}
          vide={depenses.length ? "Aucune dépense ne correspond." : "Aucune dépense encore. « + Nouvelle dépense » pour inscrire la première facture d'un fournisseur."}
        />
      </Section>
    </div>
  );
}
