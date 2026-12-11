"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../components/BandeauSection";
import { tailleLisible, empreinteCourte } from "@/lib/abonnementsCalculs";
import { NavAbo, Section, Champ, champStyle, Erreur, Vide, BoutonTexte, boutonPrincipal, boutonContour, lien, Link, dateCourte, Succes } from "../ui";
import { EnvoiDocuments, dateHeure } from "./composants";

// Abonnements → Documents : PDF explicatifs (marche à suivre, guide…) à
// envoyer aux clients ; chaque envoi paraît aussi sur la fiche du client.
export default function DocumentsClient({ documents, clients, courriel }) {
  const [ouvert, setOuvert] = useState(null); // id du document dont l'envoi est ouvert
  return (
    <div className="conteneur-page">
      <BandeauSection icone="📁" titre="Documents" sousTitre="Vos PDF explicatifs à envoyer aux clients : marche à suivre, guides, conditions…" />
      <NavAbo actif="/abonnements/documents" />
      <Ajout />
      <Section titre="Bibliothèque" sousTitre={documents.length ? `${documents.length} document${documents.length > 1 ? "s" : ""} · chaque envoi est noté sur la fiche du client` : null}>
        {documents.length === 0 ? <Vide>Aucun document. Ajoutez un PDF ci-dessus.</Vide> : (
          <div style={{ display: "grid", gap: 10 }}>
            {documents.map((d) => (
              <CarteDocument key={d.id} d={d} clients={clients} courriel={courriel} ouvert={ouvert === d.id} basculer={() => setOuvert(ouvert === d.id ? null : d.id)} />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

function Ajout() {
  const router = useRouter();
  const fichier = useRef(null);
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [nom, setNom] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  async function ajouter() {
    const f = fichier.current?.files?.[0];
    if (!f) return setErreur("Choisissez un fichier PDF.");
    setErreur("");
    setSucces("");
    setEnCours(true);
    const donnees = new FormData();
    donnees.append("fichier", f);
    donnees.append("titre", titre);
    donnees.append("description", description);
    const res = await fetch("/api/abonnements/documents", { method: "POST", body: donnees });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || (res.status === 413 ? "Fichier trop volumineux." : "Erreur."));
    setSucces(`✅ « ${titre || f.name} » ajouté à la bibliothèque.`);
    setTitre("");
    setDescription("");
    setNom("");
    fichier.current.value = "";
    router.refresh();
  }

  return (
    <Section titre="Ajouter un document" sousTitre="Un PDF de 15 Mo au plus">
      <div style={{ display: "grid", gap: 8 }}>
        <label style={{ ...boutonContour, justifyContent: "center", cursor: "pointer", borderStyle: "dashed" }}>
          📎 {nom || "Choisir un PDF…"}
          <input ref={fichier} type="file" accept="application/pdf,.pdf" onChange={(e) => {
            const f = e.target.files?.[0];
            setNom(f ? `${f.name} · ${tailleLisible(f.size)}` : "");
            if (f && !titre) setTitre(f.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "));
          }} style={{ display: "none" }} />
        </label>
        <Champ label="Titre"><input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. : Marche à suivre — Immobilier" style={champStyle} /></Champ>
        <Champ label="Description (facultatif)"><input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Pour qui, à quel moment l'envoyer…" style={champStyle} /></Champ>
        <Erreur texte={erreur} />
        <Succes texte={succes} />
        <button type="button" onClick={ajouter} disabled={enCours} className="bouton-3d" style={boutonPrincipal}>{enCours ? "Ajout…" : "Ajouter à la bibliothèque"}</button>
      </div>
    </Section>
  );
}

function CarteDocument({ d, clients, courriel, ouvert, basculer }) {
  const router = useRouter();
  const [modifier, setModifier] = useState(false);
  const [v, setV] = useState({ titre: d.titre, description: d.description || "" });
  const [voirEnvois, setVoirEnvois] = useState(false);
  const [erreur, setErreur] = useState("");
  const remplacer = useRef(null);
  const clientsRecus = [...new Map(d.envois.map((e) => [e.client.id, e.client])).values()];

  async function appeler(methode, corps) {
    setErreur("");
    const res = await fetch(`/api/abonnements/documents/${d.id}`, {
      method: methode, ...(corps instanceof FormData ? { body: corps } : corps ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setErreur(data.erreur || "Erreur."); return false; }
    router.refresh();
    return true;
  }
  async function supprimer() {
    if (!window.confirm(`Retirer « ${d.titre} » de la bibliothèque ?${d.envois.length ? "\n\nLes envois déjà faits restent notés sur la fiche des clients (titre et empreinte), sans le PDF." : ""}`)) return;
    await appeler("DELETE");
  }
  async function remplacerFichier(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const donnees = new FormData();
    donnees.append("fichier", f);
    if (await appeler("PATCH", donnees)) e.target.value = "";
  }

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, background: "var(--surface)" }}>
      {modifier ? (
        <div style={{ display: "grid", gap: 8 }}>
          <Champ label="Titre"><input value={v.titre} onChange={(e) => setV({ ...v, titre: e.target.value })} style={champStyle} /></Champ>
          <Champ label="Description"><input value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} style={champStyle} /></Champ>
          <div style={{ display: "flex", gap: 12 }}>
            <BoutonTexte onClick={async () => { if (await appeler("PATCH", v)) setModifier(false); }}>Enregistrer</BoutonTexte>
            <BoutonTexte onClick={() => setModifier(false)} couleur="var(--text-muted)">Annuler</BoutonTexte>
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>📄 {d.titre}</div>
              {d.description && <div style={{ fontSize: 13, marginTop: 2 }}>{d.description}</div>}
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>
                {d.nomFichier} · {tailleLisible(d.taille)} · ajouté le {dateCourte(d.creeLe)}{d.creePar ? ` par ${d.creePar}` : ""} · empreinte {empreinteCourte(d.empreinte)}
              </div>
            </div>
            <a href={`/api/abonnements/documents/${d.id}/pdf`} target="_blank" rel="noreferrer" style={{ ...lien, fontSize: 13 }}>Ouvrir le PDF</a>
          </div>
          <div style={{ fontSize: 12.5, marginTop: 6, fontWeight: 700, color: clientsRecus.length ? "var(--success)" : "var(--text-muted)" }}>
            {clientsRecus.length ? (
              <>✅ Envoyé à {clientsRecus.length} client{clientsRecus.length > 1 ? "s" : ""} · <BoutonTexte onClick={() => setVoirEnvois(!voirEnvois)}>{voirEnvois ? "masquer" : "voir"}</BoutonTexte></>
            ) : "Pas encore envoyé"}
          </div>
          {voirEnvois && (
            <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5 }}>
              {d.envois.map((e) => <li key={e.id}><Link href={`/abonnements/clients/${e.client.id}`} style={lien}>{e.client.nom}</Link> — {dateHeure(e.envoyeLe)} à {e.a}</li>)}
            </ul>
          )}
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8, fontSize: 13 }}>
            <BoutonTexte onClick={basculer}>{ouvert ? "Fermer l'envoi" : "✉️ Envoyer à des clients"}</BoutonTexte>
            <BoutonTexte onClick={() => setModifier(true)}>Modifier</BoutonTexte>
            <BoutonTexte onClick={() => remplacer.current?.click()}>Remplacer le PDF</BoutonTexte>
            <input ref={remplacer} type="file" accept="application/pdf,.pdf" onChange={remplacerFichier} style={{ display: "none" }} />
            <BoutonTexte onClick={supprimer} couleur="var(--danger)">Supprimer</BoutonTexte>
          </div>
        </>
      )}
      <Erreur texte={erreur} />
      {ouvert && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
          <EnvoiDocuments documents={[d]} documentFixe={d.id} clients={clients} courriel={courriel} />
        </div>
      )}
    </div>
  );
}
