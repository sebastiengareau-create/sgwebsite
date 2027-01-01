"use client";

import { useState } from "react";
import { pieceCorrespond } from "@/lib/codesBarres";
import { coutantKit, kitsDisponibles } from "@/lib/kits";
import { argent, nombre } from "@/lib/format";
import { attributsChampQte, formaterQte } from "@/lib/quantites";
import { Champ, Icone, Refus, Section } from "../../components/PiecesPage";

// Création ou modification d'un kit (lib/kits.js) : nom, prix de vente, et
// son contenu — des pièces de l'inventaire et de la main-d'œuvre. Le coûtant
// et la marge se calculent à mesure.
// pieces : fiches d'inventaire choisissables { id, nom, numero, qte, coutant,
// fraction } — une pièce vendue en fraction se met au dixième (4,5 L d'huile).
// kit : le kit à modifier (avec composantsKit), absent pour un nouveau.
export default function FormulaireKit({ kit, pieces, categories, coutHoraireDefaut, onEnregistre, onAnnuler }) {
  const [nom, setNom] = useState(kit?.nom || "");
  const [numero, setNumero] = useState(kit?.numero || "");
  const [prix, setPrix] = useState(kit ? String(kit.prix) : "");
  const [categorie, setCategorie] = useState(kit?.categorie || categories[0]?.code || "PIECE");
  const [composants, setComposants] = useState(() => (kit?.composantsKit || []).map((c) => ({
    cle: c.id, pieceId: c.pieceId, description: c.description || "", qte: String(c.qte), coutHoraire: c.coutHoraire != null ? String(c.coutHoraire) : "",
  })));
  const [recherche, setRecherche] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const pieceParId = new Map(pieces.map((p) => [p.id, p]));
  const suggestions = recherche.trim()
    ? pieces.filter((p) => !composants.some((c) => c.pieceId === p.id) && pieceCorrespond(p, recherche)).slice(0, 8)
    : [];

  // Tel que le calcul le verra une fois enregistré
  const composantsCalcul = composants.map((c) => ({
    pieceId: c.pieceId || null, qte: Number(String(c.qte).replace(",", ".")) || 0, coutHoraire: Number(c.coutHoraire) || 0, piece: pieceParId.get(c.pieceId),
  }));
  const cout = coutantKit(composantsCalcul);
  const possibles = kitsDisponibles(composantsCalcul);
  const prixVente = Number(prix) || 0;
  const marge = prixVente - cout.total;

  function ajouterPiece(p) {
    setComposants((liste) => [...liste, { cle: `n${Date.now()}`, pieceId: p.id, description: "", qte: "1", coutHoraire: "" }]);
    setRecherche("");
  }
  function ajouterMainOeuvre() {
    setComposants((liste) => [...liste, { cle: `n${Date.now()}`, pieceId: null, description: "Main-d'œuvre", qte: "0.5", coutHoraire: String(coutHoraireDefaut) }]);
  }
  function changer(cle, champ, valeur) {
    setComposants((liste) => liste.map((c) => (c.cle === cle ? { ...c, [champ]: valeur } : c)));
  }
  function retirer(cle) {
    setComposants((liste) => liste.filter((c) => c.cle !== cle));
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch(kit ? `/api/inventaire/kits/${kit.id}` : "/api/inventaire/kits", {
      method: kit ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom, numero, prix, categorie,
        composants: composants.map((c) => (c.pieceId
          ? { pieceId: c.pieceId, qte: c.qte }
          : { description: c.description, qte: c.qte, coutHoraire: c.coutHoraire })),
      }),
    });
    setEnCours(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErreur(data.erreur || "Erreur lors de l'enregistrement.");
      return;
    }
    onEnregistre(data);
  }

  const marquer = { "--c": marge < 0 ? "var(--danger)" : "var(--success)" };
  return (
    <Section icone="outils" titre={kit ? "Modifier le kit" : "Nouveau kit"} sous="Il se facture à son prix, comme une pièce. Sur un bon, ses pièces sortent du stock et sa main-d'œuvre est comprise.">
      <form onSubmit={enregistrer}>
        <div className="abo-champs">
          <Champ label="Nom du kit"><input required autoFocus={!kit} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Changement d'huile" className="champ" /></Champ>
          <Champ label="Prix de vente ($)"><input required type="number" min={0} step="0.01" value={prix} onChange={(e) => setPrix(e.target.value)} className="champ" /></Champ>
          <Champ label="Numéro"><input value={numero} onChange={(e) => setNumero(e.target.value)} required={!!kit} placeholder="Le prochain : KIT-002" className="champ" /></Champ>
          <Champ label="Catégorie"><select value={categorie} onChange={(e) => setCategorie(e.target.value)} className="champ">{categories.map((c) => <option key={c.code} value={c.code}>{c.nom}</option>)}</select></Champ>
        </div>
        <p className="re-titre">Ce qu&apos;il contient</p>
        <div className="kit-lignes">
          {composants.map((c) => {
            const piece = pieceParId.get(c.pieceId);
            return (
              <div key={c.cle}>
                {c.pieceId ? <><span><b>{piece?.nom || "Pièce introuvable"}</b><small>{piece ? `${piece.numero}, ${formaterQte(piece.qte)} en stock, coûtant ${argent(piece.coutant || 0)}` : ""}</small></span><label>Qté <input type="number" {...attributsChampQte(piece?.fraction)} value={c.qte} onChange={(e) => changer(c.cle, "qte", e.target.value)} className="champ" /></label></>
                  : <><input value={c.description} onChange={(e) => changer(c.cle, "description", e.target.value)} placeholder="Main-d'œuvre" aria-label="Description de la main-d'œuvre" className="champ" /><label><input type="number" min={0} step="0.05" value={c.qte} onChange={(e) => changer(c.cle, "qte", e.target.value)} aria-label="Heures" className="champ" /> h à</label><label><input type="number" min={0} step="0.01" value={c.coutHoraire} onChange={(e) => changer(c.cle, "coutHoraire", e.target.value)} aria-label="Coût par heure" className="champ" /> $</label></>}
                <button type="button" className="bon-bouton" onClick={() => retirer(c.cle)} aria-label="Retirer du kit">✕</button>
              </div>
            );
          })}
        </div>
        <div className="kit-ajout"><input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Ajouter une pièce : nom ou numéro" aria-label="Ajouter une pièce" className="champ" /><button type="button" className="bon-bouton" onClick={ajouterMainOeuvre}><Icone nom="horloge" taille={16} />Main-d&apos;œuvre</button></div>
        {suggestions.length > 0 && <div className="pn-client">{suggestions.map((p) => <button key={p.id} type="button" onClick={() => ajouterPiece(p)}><Icone nom="plus" taille={16} /><span><b>{p.nom}</b><small>{p.numero}, {formaterQte(p.qte)} en stock</small></span></button>)}</div>}
        <dl className="kit-compte"><div><dt>Coûtant</dt><dd>{argent(cout.total)}</dd></div><div style={marquer}><dt>Marge</dt><dd>{argent(marge)}{prixVente > 0 ? `, ${nombre((marge / prixVente) * 100, 0)} %` : ""}</dd></div>{possibles !== null && <div style={{ "--c": possibles ? undefined : "var(--danger)" }}><dt>Possibles avec le stock</dt><dd>{possibles}</dd></div>}</dl>
        <Refus texte={erreur} />
        <div className="bon-boutons"><button type="submit" disabled={enCours} className="bon-bouton plein">{enCours ? "Un instant…" : kit ? "Enregistrer" : "Créer le kit"}</button>{onAnnuler && <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>}</div>
      </form>
    </Section>
  );
}
