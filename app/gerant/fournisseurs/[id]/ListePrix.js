"use client";

// Liste de prix du fournisseur, sur sa fiche (lib/catalogueFournisseur.js,
// /api/fournisseurs/[id]/catalogue) : importer son fichier Excel ou CSV —
// d'abord un aperçu de ce qui change (nouveaux articles, hausses, baisses,
// retirés, pièces de l'inventaire touchées), puis « Appliquer » — chercher
// dans la liste, vider la liste, et les derniers imports.

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Tete } from "../../../components/CarteDossier";
import { Icone } from "../../../components/StyleSection";
import { argent } from "@/lib/format";

const nb = (n) => Number(n || 0).toLocaleString("fr-CA");
const pluriel = (n, mot) => `${nb(n)} ${mot}${n > 1 ? "s" : ""}`;
const DATE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Toronto" });
const NOMS_COLONNES = { numero: "Numéro", description: "Description", coutant: "Coûtant", prixSuggere: "Prix suggéré", codeBarre: "Code-barres", marque: "Marque" };

export default function ListePrix({ fournisseur, nbArticles, imports }) {
  const router = useRouter();
  const refFichier = useRef(null);
  const [fichier, setFichier] = useState(null);
  const [apercu, setApercu] = useState(null);
  const [majCoutants, setMajCoutants] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [fait, setFait] = useState(null);
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState(null);

  async function envoyer(f, mode) {
    setErreur("");
    setEnCours(true);
    const donnees = new FormData();
    donnees.append("fichier", f);
    donnees.append("mode", mode);
    donnees.append("majCoutants", majCoutants ? "1" : "0");
    const res = await fetch(`/api/fournisseurs/${fournisseur.id}/catalogue`, { method: "POST", body: donnees }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(false);
    if (!res?.ok) { setErreur(data?.erreur || "L'import n'a pas fonctionné."); return null; }
    return data;
  }

  async function choisir(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setFait(null);
    setFichier(f);
    setApercu(await envoyer(f, "apercu"));
  }

  async function appliquer() {
    const r = await envoyer(fichier, "appliquer");
    if (!r) return;
    setFait(r);
    setApercu(null);
    setFichier(null);
    router.refresh();
  }

  async function vider() {
    if (!window.confirm(`Vider la liste de prix de ${fournisseur.nom} (${pluriel(nbArticles, "article")}) ? Les pièces de l'inventaire ne sont pas touchées.`)) return;
    setEnCours(true);
    await fetch(`/api/fournisseurs/${fournisseur.id}/catalogue`, { method: "DELETE" }).catch(() => null);
    setEnCours(false);
    setResultats(null);
    router.refresh();
  }

  async function chercher(e) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    const res = await fetch(`/api/fournisseurs/${fournisseur.id}/catalogue?q=${encodeURIComponent(q.trim())}`).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setResultats(res?.ok ? data.articles : []);
  }

  const dernier = imports[0];
  return (
    <section className="bon-carte" id="liste-prix">
      <Tete icone="listePlate" titre="Liste de prix" />
      <div className="corps-carte">
        <p className="doux">{nbArticles > 0
          ? `${pluriel(nbArticles, "article")}${dernier ? `, importée le ${DATE.format(new Date(dernier.creeLe))}${dernier.creePar ? ` par ${dernier.creePar}` : ""}` : ""}.`
          : "Importe la liste de prix de ce fournisseur (Excel ou CSV) : ses pièces se cherchent ensuite dans les commandes et les bons, sans être mises en inventaire."}</p>

        <input ref={refFichier} type="file" accept=".xlsx,.xls,.csv" onChange={choisir} style={{ display: "none" }} />
        {!apercu && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {enCours
              ? <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-muted)" }}>Lecture du fichier…</span>
              : <button type="button" className={`bon-bouton${nbArticles > 0 ? "" : " plein"}`} onClick={() => refFichier.current?.click()}><Icone nom="plus" taille={15} />{nbArticles > 0 ? "Importer une nouvelle liste" : "Importer la liste de prix"}</button>}
            {nbArticles > 0 && !enCours && (
              <button type="button" className="bon-bouton danger" onClick={vider}>Vider la liste</button>
            )}
          </div>
        )}
        {!apercu && !nbArticles && (
          <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0 0" }}>
            Colonnes reconnues : numéro (obligatoire), description, coûtant ou prix net, prix suggéré (PDSF), code-barres, marque. Une nouvelle liste remplace la précédente.
          </p>
        )}
        {erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 13, fontWeight: 700, margin: "10px 0 0" }}>{erreur}</p>}

        {fait && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: "var(--success-fond)", border: "1px solid var(--success)", fontSize: 13 }}>
            <strong>{pluriel(fait.nbArticles, "article")}</strong> dans la liste de {fournisseur.nom}
            {fait.piecesMaj > 0 && ` · coûtant mis à jour pour ${pluriel(fait.piecesMaj, "pièce")} de l'inventaire`}.
          </div>
        )}

        {apercu && <Apercu apercu={apercu} fournisseur={fournisseur} majCoutants={majCoutants} setMajCoutants={setMajCoutants} enCours={enCours}
          onAppliquer={appliquer} onAnnuler={() => { setApercu(null); setFichier(null); }} />}

        {nbArticles > 0 && !apercu && (
          <form onSubmit={chercher} style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Numéro ou description…" aria-label="Chercher dans la liste de prix"
              style={{ flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13.5 }} />
            <button type="submit" className="bon-bouton" aria-label="Chercher" title="Chercher"><Icone nom="loupe" taille={16} /></button>
          </form>
        )}
        {resultats && !apercu && (
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
            {resultats.length === 0 && <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>Rien trouvé dans la liste.</p>}
            {resultats.map((a) => (
              <div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 10px", borderRadius: 10, background: "var(--bg)", border: "1px solid var(--border)" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{a.description}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "ui-monospace, monospace" }}>{a.numero}{a.marque ? ` · ${a.marque}` : ""}</div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0, fontSize: 13 }}>
                  <div style={{ fontWeight: 800 }}>{a.coutant != null ? argent(a.coutant) : "—"}</div>
                  {a.prixSuggere != null && <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>PDSF {argent(a.prixSuggere)}</div>}
                </div>
              </div>
            ))}
          </div>
        )}

        {imports.length > 0 && !apercu && (
          <details style={{ marginTop: 14 }}>
            <summary style={{ fontSize: 12.5, fontWeight: 700, cursor: "pointer", color: "var(--text-muted)" }}>Derniers imports</summary>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7 }}>
              {imports.map((i) => (
                <li key={i.id}>
                  {DATE.format(new Date(i.creeLe))} — {i.fichier} : {pluriel(i.nbArticles, "article")}
                  {[i.nbNouveaux && `${nb(i.nbNouveaux)} nouveaux`, i.nbHausses && `${nb(i.nbHausses)} hausses`, i.nbBaisses && `${nb(i.nbBaisses)} baisses`, i.nbRetires && `${nb(i.nbRetires)} retirés`, i.nbPiecesMaj && `${nb(i.nbPiecesMaj)} pièces mises à jour`].filter(Boolean).map((t) => ` · ${t}`).join("")}
                  {i.creePar ? ` (${i.creePar})` : ""}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}

// Aperçu de l'import : chiffres, colonnes reconnues, les plus grosses
// variations de prix, les pièces de l'inventaire touchées, puis Appliquer
function Apercu({ apercu: a, fournisseur, majCoutants, setMajCoutants, enCours, onAppliquer, onAnnuler }) {
  const chiffres = [
    { libelle: "Articles", valeur: a.nbArticles, couleur: "var(--text)" },
    { libelle: "Nouveaux", valeur: a.nouveaux, couleur: "var(--bleu, #3b74c9)" },
    { libelle: "Hausses", valeur: a.nbHausses, couleur: "var(--danger)" },
    { libelle: "Baisses", valeur: a.nbBaisses, couleur: "var(--success)" },
    { libelle: "Retirés", valeur: a.nbRetires, couleur: "var(--text-muted)" },
  ];
  return (
    <div style={{ marginTop: 6 }}>
      <p style={{ fontSize: 13.5, margin: "0 0 10px" }}>
        <strong>{a.fichier}</strong> — {a.premierImport ? "première liste de ce fournisseur." : "comparée à la liste actuelle."}
        <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
          Colonnes reconnues : {a.colonnes.map((c) => NOMS_COLONNES[c] || c).join(", ")}
          {a.doublons > 0 && ` · ${pluriel(a.doublons, "numéro")} en double (la dernière ligne gardée)`}
          {a.nbIgnores > 0 && ` · ${pluriel(a.nbIgnores, "ligne")} ignorée${a.nbIgnores > 1 ? "s" : ""} (${a.ignores.slice(0, 3).map((i) => `ligne ${i.ligne} : ${i.raison}`).join(", ")}${a.nbIgnores > 3 ? "…" : ""})`}
        </span>
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: 8, marginBottom: 12 }}>
        {chiffres.filter((c) => !a.premierImport || ["Articles"].includes(c.libelle)).map((c) => (
          <div key={c.libelle} style={{ padding: "8px 10px", borderRadius: 12, background: "var(--bg)", border: "1px solid var(--border)" }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{c.libelle}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: c.couleur, fontVariantNumeric: "tabular-nums" }}>{nb(c.valeur)}</div>
          </div>
        ))}
      </div>

      {[["Plus grosses hausses", a.hausses, a.nbHausses, "var(--danger)"], ["Plus grosses baisses", a.baisses, a.nbBaisses, "var(--success)"]].map(([titre, liste, n, couleur]) => liste.length > 0 && (
        <details key={titre} style={{ marginBottom: 8 }} open={titre.includes("hausses")}>
          <summary style={{ fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{titre} ({nb(n)})</summary>
          <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
            {liste.map((l) => (
              <div key={l.numero} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12.5, padding: "4px 0", borderBottom: "1px dashed var(--border)" }}>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span style={{ fontFamily: "ui-monospace, monospace" }}>{l.numero}</span> · {l.description}</span>
                <span style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{argent(l.avant)} → <strong>{argent(l.apres)}</strong> {l.ecart != null && <span style={{ color: couleur, fontWeight: 800 }}>{l.ecart > 0 ? "+" : ""}{String(l.ecart).replace(".", ",")} %</span>}</span>
              </div>
            ))}
          </div>
        </details>
      ))}
      {a.nbRetires > 0 && (
        <details style={{ marginBottom: 8 }}>
          <summary style={{ fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Retirés de la liste ({nb(a.nbRetires)})</summary>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5 }}>{a.retires.map((r) => <li key={r.numero}>{r.numero} · {r.description}</li>)}</ul>
        </details>
      )}

      {a.nbPieces > 0 && (
        <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: "color-mix(in srgb, var(--marque, var(--accent)) 7%, var(--surface))", border: "1px solid var(--border)" }}>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, cursor: "pointer" }}>
            <input type="checkbox" checked={majCoutants} onChange={(e) => setMajCoutants(e.target.checked)} style={{ width: 18, height: 18, marginTop: 1 }} />
            <span>
              <strong>Mettre à jour le coûtant chez {fournisseur.nom} de {pluriel(a.nbPieces, "pièce")} de l&apos;inventaire</strong>
              <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>Le prix proposé dans les commandes suivra la liste. Le coût moyen du stock, lui, ne change qu&apos;aux réceptions.</span>
            </span>
          </label>
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 3 }}>
            {a.pieces.map((p) => (
              <div key={p.pieceId} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12.5 }}>
                <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.nom} <span style={{ color: "var(--text-muted)" }}>({p.numero}{p.nouveauLien ? ` = ${p.numeroArticle}` : ""})</span></span>
                <span style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{p.avant != null ? `${argent(p.avant)} → ` : "lien ajouté · "}<strong>{argent(p.apres)}</strong></span>
              </div>
            ))}
            {a.nbPieces > a.pieces.length && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>… et {nb(a.nbPieces - a.pieces.length)} autres</span>}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        {enCours
          ? <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-muted)", padding: "10px 0" }}>Enregistrement de la liste…</span>
          : <button type="button" className="bon-bouton plein" onClick={onAppliquer}>Appliquer la liste ({pluriel(a.nbArticles, "article")})</button>}
        {!enCours && <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>}
      </div>
    </div>
  );
}
