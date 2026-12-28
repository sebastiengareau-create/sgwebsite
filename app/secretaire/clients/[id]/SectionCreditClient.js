"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import { CarteListe } from "../../../components/CarteDossier";
import SelecteurCompteMode, { compteParDefaut } from "../../../components/SelecteurCompteMode";
import { Icone } from "../../../components/StyleSection";

const LABEL_TYPE = {
  TROP_PAYE: "Trop-payé",
  DEPOT: "Excédent de dépôt",
  APPLIQUE: "Appliqué",
  REMBOURSE: "Remboursé",
  RETOUR: "Retour de pièce",
  GESTE: "Geste commercial",
};

// Crédit client (lib/creditClient.js) : solde, historique des mouvements et
// remboursement. Le crédit se garde à l'encaissement d'une facture (trop-payé)
// ou depuis un dépôt plus grand que sa facture, et s'applique sur la facture
// d'un bon (« Appliquer … sur la facture »). Le gérant peut aussi accorder
// un geste commercial (peutAccorderGeste).
export default function SectionCreditClient({ clientId, credits, comptesTresorerie, peutModifier, peutAccorderGeste = false, maintenant }) {
  const router = useRouter();
  const solde = Math.round(credits.reduce((s, c) => s + c.montant, 0) * 100) / 100;
  const [panneau, setPanneau] = useState(null); // "rembourser" ou "geste"
  const [montant, setMontant] = useState("");
  const [texte, setTexte] = useState(""); // la référence, ou la raison du geste
  const [modePaiement, setModePaiement] = useState("COMPTANT");
  const [compteTresorerieId, setCompteTresorerieId] = useState(() => compteParDefaut(comptesTresorerie));
  const [erreur, setErreur] = useState("");
  const [avertissement, setAvertissement] = useState("");
  const [enCours, setEnCours] = useState(false);

  if (credits.length === 0 && !peutAccorderGeste) return null;

  function ouvrir(quoi) {
    setErreur("");
    setMontant(quoi === "rembourser" ? solde.toFixed(2) : "");
    setTexte("");
    setPanneau(quoi);
  }
  async function appel(url, method, corps) {
    setErreur("");
    setAvertissement("");
    setEnCours(true);
    const res = await fetch(url, { method, ...(corps && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(false);
    if (!res?.ok) return setErreur(data?.erreur || "Pas de réponse du serveur. Réessaie.");
    if (data.avertissementComptable) setAvertissement(`Enregistré, mais aucune écriture comptable créée : ${data.avertissementComptable}.`);
    setPanneau(null);
    router.refresh();
  }
  function valider(e) {
    e.preventDefault();
    const m = Number(montant);
    if (panneau === "geste") {
      if (!(m > 0)) return setErreur("Entre le montant du geste.");
      if (!texte.trim()) return setErreur("Indique la raison du geste.");
      return appel(`/api/clients/${clientId}/geste`, "POST", { montant: m, note: texte });
    }
    if (!(m > 0)) return setErreur("Entre le montant remboursé.");
    if (m > solde + 0.005) return setErreur(`Le client n'a que ${argent(solde)} de crédit.`);
    appel(`/api/clients/${clientId}/credit`, "POST", { montant: m, modePaiement, compteTresorerieId, reference: texte });
  }
  const retirer = (c) => window.confirm(`Retirer ce mouvement de ${argent(Math.abs(c.montant))} ? Son écriture comptable sera supprimée (entré par erreur).`) && appel(`/api/credits/${c.id}`, "DELETE");

  const geste = panneau === "geste", peutRembourser = peutModifier && solde > 0.005;
  return (
    <CarteListe
      icone="cadeau" titre="Crédit" lignes={credits} vide="Aucun crédit à son compte."
      ligne={(c) => {
        const facture = c.facture || c.paiementFacture?.facture;
        return (
          <li key={c.id}>
            <span>{LABEL_TYPE[c.type] || c.type}{facture?.bonId && <>, <Link href={`/bons/${facture.bonId}`}>{facture.numero}</Link></>}
              <small>{[dateFacture(c.date, maintenant), LABEL_MODE_PAIEMENT[c.modePaiement], c.compteTresorerie?.nom, c.reference && `réf. ${c.reference}`, c.note].filter(Boolean).join(", ")}</small></span>
            <b className={c.montant >= 0 ? "plus" : undefined}>{c.montant >= 0 ? "+ " : "− "}{argent(Math.abs(c.montant))}</b>
            {/* un crédit lié à un paiement se retire sur la facture */}
            {peutModifier && !c.paiementFactureId && <button type="button" className="bon-bouton danger" onClick={() => retirer(c)} disabled={enCours} aria-label="Retirer ce mouvement" title="Retirer ce mouvement"><Icone nom="poubelle" taille={14} /></button>}
          </li>
        );
      }}
    >
      {solde > 0.005 && <p className="rien"><b>{argent(solde)} disponibles</b>, à appliquer sur la facture d&apos;un prochain bon ou à rembourser.</p>}
      {panneau ? (
        <form className="fiche-form" onSubmit={valider}>
          <b>{geste ? "Geste commercial" : "Rembourser le client"}</b>
          <div className="deux">
            <input type="number" inputMode="decimal" min={0} step="0.01" placeholder="Montant ($)" aria-label="Montant" value={montant} onChange={(e) => setMontant(e.target.value)} className="champ" autoFocus />
            <input placeholder={geste ? "Raison (ex. retard de livraison)" : "Référence ou no de chèque"} aria-label={geste ? "Raison" : "Référence"} maxLength={geste ? 300 : undefined} value={texte} onChange={(e) => setTexte(e.target.value)} className="champ" />
          </div>
          {geste ? <p>Crédit offert, à utiliser sur une prochaine facture (dépense « Gestes commerciaux »). Les taxes de cette facture restent normales. Pour réduire le prix d&apos;un travail précis, utilise plutôt l&apos;escompte du bon.</p>
            : <SelecteurCompteMode {...{ comptes: comptesTresorerie, compteTresorerieId, setCompteTresorerieId, modePaiement, setModePaiement }} />}
          <div className="bon-boutons">
            <button type="submit" className="bon-bouton plein" disabled={enCours}>{enCours ? "Un instant…" : `${geste ? "Accorder" : "Rembourser"} ${argent(Number(montant) || 0)}`}</button>
            <button type="button" className="bon-bouton" onClick={() => setPanneau(null)}>Annuler</button>
          </div>
        </form>
      ) : (peutRembourser || peutAccorderGeste) && (
        <div className="bon-boutons">
          {peutRembourser && <button type="button" className="bon-bouton" onClick={() => ouvrir("rembourser")}><Icone nom="banque" taille={15} />Rembourser</button>}
          {peutAccorderGeste && <button type="button" className="bon-bouton" onClick={() => ouvrir("geste")}><Icone nom="cadeau" taille={15} />Geste commercial</button>}
        </div>
      )}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {avertissement && <p className="rien">{avertissement}</p>}
    </CarteListe>
  );
}
