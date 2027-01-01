"use client";

// Soldes d'ouverture : ce qui existait déjà avant de tenir les livres ici (le
// solde en banque, ce qu'on doit…). L'appli équilibre toute seule avec le
// compte « Soldes d'ouverture ».

import { useState } from "react";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { rond } from "@/lib/comptaVisuel";
import { Cote, Creation } from "../../../components/CadrePage";
import { Details, Icone, envoyer, useAgir } from "../../../components/PiecesPage";

const GENRES = [["ACTIF", "Ce que tu as", "banque", "débit"], ["PASSIF", "Ce que tu dois", "document", "crédit"], ["CAPITAUX_PROPRES", "Capitaux propres", "balance", "crédit"], ["REVENU", "Revenus déjà faits", "tendance", "crédit"], ["DEPENSE", "Dépenses déjà faites", "etiquette", "débit"]];

export default function OuvertureClient({ comptes }) {
  const [montants, setMontants] = useState({});
  const { agir, occupe, message } = useAgir();
  const montant = (c) => Number(montants[c.numero]) || 0, total = (type) => comptes.filter((c) => c.type === type).reduce((s, c) => s + montant(c), 0);
  const debit = total("ACTIF") + total("DEPENSE"), credit = total("PASSIF") + total("CAPITAUX_PROPRES") + total("REVENU"), remplis = comptes.filter((c) => montant(c) > 0);

  async function enregistrer(e) {
    e.preventDefault();
    const d = await agir("garder", () => envoyer("/api/comptabilite/ouverture", "POST", { soldes: remplis.map((c) => ({ compteNumero: c.numero, montant: montant(c) })) }), `${pluriel(remplis.length, "solde")} d'ouverture aux livres.`);
    if (d) setMontants({});
  }
  const papiers = [["ACTIF", "Ce que tu as"], ["PASSIF", "Ce que tu dois"]].map(([type, nom]) => ({ id: type, href: `#${type}`, entete: "Au départ", nom, montant: rond(total(type)), texte: nom }));
  return (
    <Creation message={message} retour={["/gerant/comptabilite", "Comptabilité"]} bandeau={{ decor: "rapports", titre: "Soldes d'ouverture", phrase: "Ce qui existait avant que tu tiennes tes livres ici, comme le solde de ta banque. Laisse vide ce qui ne s'applique pas.", papiers }}
      cote={
        <Cote titre="Tes soldes au départ" sous={remplis.length ? pluriel(remplis.length, "compte rempli", "comptes remplis") : "Rien de rempli encore"} couleur="#2563a8">
          <div className="corps">
            <section><Details paires={[["Débits", argent(debit)], ["Crédits", argent(credit)], ["Contrepartie", argent(Math.abs(debit - credit))]]} /></section>
            <section><p className="doux">La contrepartie va toute seule au compte « Soldes d&apos;ouverture » : rien à calculer.</p></section>
          </div>
          <div className="pied"><button type="submit" form="ouverture" className="bon-bouton grand plein" disabled={!!occupe || !remplis.length}>{occupe ? "Un instant…" : "Inscrire aux livres"}</button></div>
        </Cote>
      }>
      <form id="ouverture" onSubmit={enregistrer}>
        {GENRES.map(([type, nom, icone, cote]) => {
          const siens = comptes.filter((c) => c.type === type), somme = total(type);
          return siens.length > 0 && (
            <details key={type} id={type} className="bon-carte ouv-genre" open={type === "ACTIF" || type === "PASSIF"}>
              <summary><i><Icone nom={icone} taille={18} /></i><h2>{nom}</h2><small>{somme ? argent(somme) : `au ${cote}`}</small><Icone nom="chevron" taille={17} /></summary>
              <div>{siens.map((c) => <label key={c.id}><em>{c.numero}</em><span>{c.nom}</span><input className="champ" type="number" min={0} step="0.01" inputMode="decimal" placeholder="0,00" value={montants[c.numero] || ""} onChange={(e) => setMontants((m) => ({ ...m, [c.numero]: e.target.value }))} /></label>)}</div>
            </details>
          );
        })}
      </form>
    </Creation>
  );
}
