"use client";

// Documents des Abonnements : envoi de PDF de la bibliothèque aux clients,
// et liste des documents envoyés à un client (sa fiche), avec la preuve que
// chaque PDF a été produit.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TYPES_ENVOI, trouver, tailleLisible, empreinteCourte } from "@/lib/abonnementsCalculs";
import { Champ, champStyle, Erreur, Vide, BoutonTexte, boutonPrincipal, lien, Link, Succes } from "../ui";

// « 12 déc. 2026, 14 h 05 »
export function dateHeure(d) {
  if (!d) return "";
  return new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" })
    .format(new Date(d)).replace(/^1 /, "1er ");
}

const caseStyle = { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, cursor: "pointer", padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)" };

// Envoi de documents de la bibliothèque. Un seul client (clientFixe) : on
// choisit les documents ; un document (documentFixe) : on choisit les clients.
export function EnvoiDocuments({ documents, clients = [], clientFixe = null, documentFixe = null, courriel, onFini }) {
  const router = useRouter();
  const [docs, setDocs] = useState(documentFixe ? [documentFixe] : []);
  const [choisis, setChoisis] = useState(clientFixe ? [clientFixe.id] : []);
  const [a, setA] = useState("");
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [resultat, setResultat] = useState(null);
  const basculer = (liste, setListe, id) => setListe(liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id]);
  const actifs = clients.filter((c) => c.actif);
  const total = documents.filter((d) => docs.includes(d.id)).reduce((t, d) => t + d.taille, 0);

  if (!courriel) return <Vide>L&apos;envoi de courriel n&apos;est pas configuré pour cette installation (RESEND_API_KEY).</Vide>;
  if (!documents.length) return <Vide>Aucun document dans la bibliothèque. <Link href="/abonnements/documents" style={lien}>Ajoutez-en un</Link> d&apos;abord.</Vide>;

  async function envoyer() {
    setErreur("");
    setResultat(null);
    setEnCours(true);
    const res = await fetch("/api/abonnements/documents/envoyer", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentIds: docs, clientIds: choisis, message, a: clientFixe ? a : "" }),
    });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Erreur.");
    setResultat(data);
    router.refresh();
    if (!data.echecs?.length && onFini) onFini(data);
  }

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {!documentFixe && (
        <Champ label="Documents à joindre">
          <div style={{ display: "grid", gap: 6 }}>
            {documents.map((d) => (
              <label key={d.id} style={{ ...caseStyle, borderColor: docs.includes(d.id) ? "var(--accent)" : "var(--border)" }}>
                <input type="checkbox" checked={docs.includes(d.id)} onChange={() => basculer(docs, setDocs, d.id)} style={{ marginTop: 3 }} />
                <span><strong>📄 {d.titre}</strong> <span style={{ color: "var(--text-muted)", fontSize: 12 }}>· {tailleLisible(d.taille)}</span>
                  {d.description && <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{d.description}</span>}</span>
              </label>
            ))}
          </div>
        </Champ>
      )}
      {!clientFixe && (
        <Champ label={`Clients (${choisis.length} choisi${choisis.length > 1 ? "s" : ""})`}>
          <div style={{ display: "flex", gap: 12, marginBottom: 6, flexWrap: "wrap" }}>
            <BoutonTexte onClick={() => setChoisis(actifs.map((c) => c.id))}>Tous les clients actifs ({actifs.length})</BoutonTexte>
            {choisis.length > 0 && <BoutonTexte onClick={() => setChoisis([])} couleur="var(--text-muted)">Aucun</BoutonTexte>}
          </div>
          {clients.length === 0 ? <Vide>Aucun client.</Vide> : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 6, maxHeight: 260, overflowY: "auto" }}>
              {clients.map((c) => (
                <label key={c.id} style={{ ...caseStyle, borderColor: choisis.includes(c.id) ? "var(--accent)" : "var(--border)" }}>
                  <input type="checkbox" checked={choisis.includes(c.id)} onChange={() => basculer(choisis, setChoisis, c.id)} style={{ marginTop: 3 }} />
                  <span>{c.nom}{!c.actif && <span style={{ color: "var(--text-muted)", fontSize: 12 }}> · sans abonnement actif</span>}</span>
                </label>
              ))}
            </div>
          )}
        </Champ>
      )}
      {clientFixe && (
        <Champ label={`Envoyer à (vide : ${clientFixe.courrielDefaut || "le courriel du client"})`}>
          <input type="email" value={a} onChange={(e) => setA(e.target.value)} placeholder={clientFixe.courrielDefaut || "courriel@exemple.com"} style={champStyle} />
        </Champ>
      )}
      <Champ label="Message (facultatif, ajouté au courriel)">
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} placeholder="Ex. : Voici la marche à suivre pour tirer le maximum du logiciel." style={{ ...champStyle, resize: "vertical" }} />
      </Champ>
      {total > 30 * 1024 * 1024 && <Erreur texte={`Ces documents font ${tailleLisible(total)} ensemble : 30 Mo au plus par courriel.`} />}
      <Erreur texte={erreur} />
      {resultat && (
        <div style={{ fontSize: 13 }}>
          <Succes texte={resultat.envoyes.length ? `✅ Envoyé à ${resultat.envoyes.map((x) => `${x.nom} (${x.a})`).join(", ")}` : ""} />
          {resultat.echecs.map((x) => <p key={x.clientId} style={{ color: "var(--danger)", margin: "0 0 4px", fontWeight: 600 }}>❌ {x.nom} : {x.erreur}</p>)}
        </div>
      )}
      <button type="button" onClick={envoyer} disabled={enCours || !docs.length || !choisis.length} className="bouton-3d" style={{ ...boutonPrincipal, opacity: enCours || !docs.length || !choisis.length ? 0.6 : 1 }}>
        {enCours ? "Envoi…" : `✉️ Envoyer${docs.length > 1 ? ` les ${docs.length} documents` : ""}${!clientFixe && choisis.length > 1 ? ` à ${choisis.length} clients` : ""}`}
      </button>
    </div>
  );
}

// Les documents envoyés à un client, le plus récent d'abord
export function DocumentsEnvoyes({ items }) {
  const [type, setType] = useState("");
  if (!items.length) return <Vide>Aucun document envoyé à ce client pour l&apos;instant.</Vide>;
  const types = TYPES_ENVOI.filter((t) => items.some((x) => x.type === t.code));
  const liste = type ? items.filter((x) => x.type === type) : items;
  return (
    <div>
      {types.length > 1 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {[{ code: "", label: "Tous", icone: "" }, ...types].map((t) => {
            const n = t.code ? items.filter((x) => x.type === t.code).length : items.length;
            const actif = type === t.code;
            return (
              <button key={t.code || "tous"} type="button" onClick={() => setType(t.code)}
                style={{ padding: "5px 10px", borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: "pointer", border: "1px solid var(--border)", background: actif ? "var(--fond-marque)" : "var(--surface)", color: actif ? "#fff" : "var(--text)" }}>
                {t.icone} {t.label} {n}
              </button>
            );
          })}
        </div>
      )}
      <div style={{ display: "grid", gap: 8 }}>
        {liste.map((x) => <LigneDocument key={x.cle} x={x} />)}
      </div>
    </div>
  );
}

function LigneDocument({ x }) {
  const t = trouver(TYPES_ENVOI, x.type) || { icone: "📄", label: "Document" };
  const echec = x.statut === "ECHEC";
  return (
    <div style={{ border: "1px solid var(--border)", borderLeft: `4px solid ${echec ? "var(--danger)" : "var(--success)"}`, borderRadius: 10, padding: "9px 12px", background: "var(--surface)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>{t.icone} {x.titre}</div>
        {x.url && <a href={x.url} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 13 }}>Ouvrir le PDF</a>}
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
        {t.label} · {echec ? "tenté" : "envoyé"} le {dateHeure(x.date)}{x.a ? ` à ${x.a}` : ""}{x.envoyePar ? ` · par ${x.envoyePar}` : ""}
      </div>
      <div style={{ fontSize: 12.5, marginTop: 4, fontWeight: 700, color: echec ? "var(--danger)" : "var(--success)" }}>
        {echec ? `❌ Non envoyé : ${x.erreur || "refusé par le service de courriel"}`
          : x.preuve?.taille ? `✅ PDF généré par le système et envoyé — ${x.preuve.nomFichier} · ${tailleLisible(x.preuve.taille)} · empreinte ${empreinteCourte(x.preuve.empreinte)}`
          : x.preuve?.empreinte ? `✅ PDF généré par le système et envoyé — empreinte ${empreinteCourte(x.preuve.empreinte)}`
          : x.ancien && x.url ? "✅ Envoyé (avant le journal des documents : le PDF s'ouvre tel qu'il est aujourd'hui)"
          : x.ancien ? "✅ Envoyé (avant le journal des documents : aucune copie du PDF)"
          : "✅ Envoyé"}
      </div>
    </div>
  );
}
