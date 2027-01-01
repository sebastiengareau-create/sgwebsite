"use client";

// Une écriture faite à la main : correction, ajustement, dépense payée de sa
// poche. À gauche, sa date et ses comptes ; à côté, le total des deux colonnes :
// l'écriture ne s'enregistre que si les débits égalent les crédits.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { rond } from "@/lib/comptaVisuel";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { Cote, Creation } from "../../../components/CadrePage";
import { Champ, Details, Icone, dateCourte, envoyer, useAgir } from "../../../components/PiecesPage";
import Etape from "../../../secretaire/nouveau/Etape";

const GROUPES = [["ACTIF", "Ce que tu as"], ["PASSIF", "Ce que tu dois"], ["CAPITAUX_PROPRES", "Capitaux propres"], ["REVENU", "Revenus"], ["DEPENSE", "Dépenses"]];
const C = "/gerant/comptabilite", FORMULAIRE = "ecriture";
const nouvelleLigne = (champs) => ({ id: Math.random().toString(36).slice(2), compteNumero: "", debit: "", credit: "", ...champs });
const nombre = (v) => parseFloat(v) || 0;

// modele : une écriture à corriger (corriger) ou à copier ; compteDepart : le
// compte de la première ligne
export default function EcritureManuelleClient({ comptes, modele, corriger, compteDepart }) {
  const router = useRouter();
  const [date, setDate] = useState((corriger && modele.date) || dateAujourdhuiQuebec());
  const [reference, setReference] = useState((corriger && modele.reference) || "");
  const [description, setDescription] = useState(modele?.description || "");
  const [lignes, setLignes] = useState(() => (modele ? modele.lignes.map(nouvelleLigne) : [nouvelleLigne({ compteNumero: compteDepart }), nouvelleLigne()]));
  const { agir, occupe, message } = useAgir();

  const debit = lignes.reduce((s, l) => s + nombre(l.debit), 0), credit = lignes.reduce((s, l) => s + nombre(l.credit), 0), ecart = debit - credit;
  const juste = Math.abs(ecart) < 0.005 && debit > 0, completes = lignes.filter((l) => l.compteNumero && (nombre(l.debit) > 0 || nombre(l.credit) > 0));
  const manque = !description.trim() ? "Décris l'écriture." : completes.length < lignes.length ? "Chaque ligne a besoin d'un compte et d'un montant." : !juste ? "Les deux colonnes doivent arriver au même total." : "";
  const nomCompte = (numero) => comptes.find((c) => c.numero === numero)?.nom;

  // Une ligne n'a qu'un côté à la fois : remplir l'un vide l'autre
  const changer = (id, champ, valeur) => setLignes((ls) => ls.map((l) => (l.id !== id ? l : { ...l, [champ]: valeur, ...(valeur && champ === "debit" && { credit: "" }), ...(valeur && champ === "credit" && { debit: "" }) })));
  // L'écart se met d'un clic dans la dernière ligne sans montant
  const vide = lignes.findLast((l) => !l.debit && !l.credit);

  async function soumettre(e) {
    e.preventDefault();
    if (manque || occupe) return;
    const corps = { date, reference: reference.trim() || undefined, description: description.trim(), lignes: lignes.map((l) => ({ compteNumero: l.compteNumero, debit: nombre(l.debit), credit: nombre(l.credit) })) };
    const d = await agir("garder", () => envoyer(corriger ? `/api/comptabilite/ecritures/${modele.id}` : "/api/comptabilite/ecritures-manuelles", corriger ? "PUT" : "POST", corps), (r) => `Écriture ${r.numero || modele?.numero} enregistrée.`);
    if (!d) return;
    if (corriger) return router.push(`${C}?vue=ecritures&mois=${date.slice(0, 7)}&ecriture=${modele.id}`);
    setReference(""); setDescription(""); setLignes([nouvelleLigne(), nouvelleLigne()]);
  }

  const papiers = [
    { id: "ecriture", href: "#comptes", entete: dateCourte(date), nom: description.trim() || "Ton écriture", montant: rond(Math.max(debit, credit)), tampon: juste ? "Équilibrée" : "À remplir", couleur: juste ? "#1f7a3d" : "#8a5a10", texte: "L'écriture que tu remplis" },
    ...completes.slice(0, 2).map((l) => ({ id: l.id, href: "#comptes", entete: `Compte ${l.compteNumero}`, nom: nomCompte(l.compteNumero), montant: rond(nombre(l.debit) || nombre(l.credit)), detail: l.debit ? "débit" : "crédit", texte: nomCompte(l.compteNumero) })),
  ];
  const cote = (
    <Cote titre={description.trim() || (corriger ? modele.numero : "Nouvelle écriture")} sous={dateCourte(date)} couleur={juste ? "#2f8f4f" : "#b7791f"}>
      <div className="corps">
        <section><div className="abo-solde"><b>{argent(Math.max(debit, credit))}</b><span>{juste ? "équilibrée" : "à équilibrer"}</span></div></section>
        <section><Details paires={[["Débits", argent(debit)], ["Crédits", argent(credit)], ["Écart", !juste && ecart !== 0 && argent(Math.abs(ecart))]]} />
          {vide && Math.abs(ecart) >= 0.005 && <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => changer(vide.id, ecart > 0 ? "credit" : "debit", Math.abs(ecart).toFixed(2))}>Mettre {argent(Math.abs(ecart))} au {ecart > 0 ? "crédit" : "débit"}</button></div>}
        </section>
        {manque && <section><p className="doux">{manque}</p></section>}
      </div>
      <div className="pied"><button type="submit" form={FORMULAIRE} className="bon-bouton grand plein" disabled={!!manque || !!occupe}>{occupe ? "Un instant…" : corriger ? "Enregistrer la correction" : "Enregistrer l'écriture"}</button></div>
    </Cote>
  );
  return (
    <Creation message={message} cote={cote} retour={[corriger ? `${C}/journal` : C, corriger ? "Journal" : "Comptabilité"]}
      bandeau={{ decor: "rapports", titre: corriger ? `Corriger l'écriture ${modele.numero}` : "Nouvelle écriture", phrase: corriger ? "La date, la description et les comptes seront remplacés." : "Une correction, un ajustement, un achat payé de ta poche. L'argent va du crédit au débit.", papiers }}>
      <form id={FORMULAIRE} onSubmit={soumettre}>
        <Etape icone="crayon" titre="Quoi et quand">
          <div className="abo-champs">
            <Champ label="Description" large><input className="champ" required value={description} placeholder="Frais bancaires de novembre" onChange={(e) => setDescription(e.target.value)} /></Champ>
            <Champ label="Date"><input className="champ" type="date" required max="9999-12-31" value={date} onChange={(e) => setDate(e.target.value)} /></Champ>
            <Champ label="Référence, au besoin"><input className="champ" value={reference} placeholder="AJ-125" onChange={(e) => setReference(e.target.value)} /></Champ>
          </div>
        </Etape>
        <div id="comptes" className="adm-ancre"><Etape icone="balance" titre="Les comptes" aide="débit : ce qui reçoit ; crédit : d'où ça vient">
          <div className="ecr-lignes">
            <p aria-hidden="true"><span>Compte</span><span>Débit</span><span>Crédit</span></p>
            {lignes.map((l, i) => (
              <div key={l.id}>
                <select className="champ" value={l.compteNumero} aria-label={`Compte de la ligne ${i + 1}`} onChange={(e) => changer(l.id, "compteNumero", e.target.value)}>
                  <option value="">Choisir un compte…</option>
                  {GROUPES.map(([type, nom]) => { const siens = comptes.filter((c) => c.type === type); return siens.length > 0 && <optgroup key={type} label={nom}>{siens.map((c) => <option key={c.numero} value={c.numero}>{c.numero} {c.nom}</option>)}</optgroup>; })}
                </select>
                {["debit", "credit"].map((cle) => <input key={cle} className="champ" type="number" min={0} step="0.01" inputMode="decimal" placeholder={cle === "debit" ? "Débit" : "Crédit"} aria-label={`${cle === "debit" ? "Débit" : "Crédit"} de la ligne ${i + 1}`} value={l[cle]} onChange={(e) => changer(l.id, cle, e.target.value)} />)}
                <button type="button" className="gri-geste" aria-label={`Retirer la ligne ${i + 1}`} title="Retirer" disabled={lignes.length <= 2} onClick={() => setLignes((ls) => ls.filter((x) => x.id !== l.id))}>×</button>
              </div>
            ))}
          </div>
          <button type="button" className="gri-ajout" onClick={() => setLignes((ls) => [...ls, nouvelleLigne()])}><Icone nom="plus" taille={15} />Une ligne</button>
        </Etape></div>
      </form>
    </Creation>
  );
}
