"use client";

// Importer le fichier de la banque : on le choisit, l'appli reconnaît son
// format et saute les doublons. S'il contient plusieurs comptes, on dit lequel.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { Refus, Section, dateCourte } from "../../../components/PiecesPage";

export default function Importation({ compte, onFini, onFermer }) {
  const router = useRouter();
  const [fichier, setFichier] = useState(null), [comptes, setComptes] = useState(null), [occupe, setOccupe] = useState(false), [refus, setRefus] = useState("");

  async function importer(numeroCompte) {
    if (!fichier) return;
    setOccupe(true); setRefus("");
    const corps = new FormData();
    corps.append("fichier", fichier); corps.append("compteTresorerieId", compte.id);
    if (numeroCompte) corps.append("numeroCompte", numeroCompte);
    const res = await fetch("/api/comptabilite/transactions-bancaires", { method: "POST", body: corps }).catch(() => null), d = (await res?.json().catch(() => null)) || {};
    setOccupe(false);
    if (!res?.ok) return setRefus(d.erreur || "Le fichier n'a pas pu être importé.");
    if (d.choixCompte) return setComptes(d.choixCompte);
    router.refresh();
    onFini(`${pluriel(d.importees, "transaction")} du ${dateCourte(d.debut)} au ${dateCourte(d.fin)}.${d.dejaImportees ? ` ${d.dejaImportees} déjà là, sautée${d.dejaImportees > 1 ? "s" : ""}.` : ""}`);
  }
  // Pas d'attribut accept : l'iPhone et certains Android ne connaissent pas les
  // .ofx, .qfx et .qbo et les grisent. Le serveur refuse un fichier illisible.
  return (
    <Section icone="document" titre={`Importer le relevé, ${compte.nom}`} sous="Le fichier que ta banque te laisse télécharger. Une période déjà importée ne crée pas de doublons." droite={<button type="button" className="bon-bouton" onClick={onFermer}>Fermer</button>}>
      <div className="par-adresse"><input className="champ" type="file" aria-label="Fichier de la banque" onChange={(e) => { setFichier(e.target.files?.[0] || null); setComptes(null); setRefus(""); }} /><button type="button" className="bon-bouton plein" disabled={!fichier || occupe} onClick={() => importer()}>{occupe ? "Un instant…" : "Importer"}</button></div>
      {comptes && <div className="abo-encadre"><p>Ce fichier contient plusieurs comptes. Lequel est {compte.nom} ?</p><div className="bon-boutons">{comptes.map((c) => <button key={c.numero || "?"} type="button" className="bon-bouton" disabled={occupe} onClick={() => importer(c.numero)}>Compte {c.numero || "sans numéro"}, {pluriel(c.nombre, "transaction")}</button>)}</div></div>}
      <Refus texte={refus} />
      <details className="cpt-aide"><summary>Où trouver le fichier ?</summary><p>Dans ta banque en ligne, ouvre le compte, choisis la période, puis télécharge les transactions (pas le relevé en PDF). Prends <b>OFX</b>, <b>QFX (Quicken)</b> ou <b>QBO (QuickBooks)</b> : ils donnent aussi le solde du compte. <b>CSV</b> fonctionne aussi. Garde le même format d&apos;une fois à l&apos;autre.</p></details>
    </Section>
  );
}
