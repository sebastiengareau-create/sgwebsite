import { infosLocateur as obtenirInfosEntreprise } from "@/lib/locateurImmo";
import { annoncePublique } from "@/lib/relocation";
import { sessionImmo } from "@/lib/immobilier";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { SECTEURS } from "@/lib/marque";
import { StylePortail } from "../../components/EnTetePortail";
import AnnoncePubliqueClient from "./AnnoncePubliqueClient";

// Page publique d'un logement à louer (Immobilier → À louer) : l'annonce et
// le formulaire de demande. Protégée par son lien secret, jamais indexée.
// ?apercu=1 : un gestionnaire connecté voit l'annonce avant sa publication.
export const metadata = { title: "Logement à louer", robots: { index: false, follow: false } };

export default async function AnnoncePublique(props) {
  const { jeton } = await props.params;
  const { apercu } = (await props.searchParams) || {};
  const entreprise = await obtenirInfosEntreprise();
  const gestion = apercu === "1" && Boolean(await sessionImmo());
  const a = await annoncePublique(jeton, { apercu: gestion });
  const infos = { nom: entreprise.nomEntreprise, telephone: entreprise.telephone, courriel: entreprise.courriel };

  if (!a || a.ferme) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
        <div style={{ maxWidth: 440, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>{a?.ferme ? "🔑" : "🔒"}</div>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
          <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>
            {a?.ferme ? `« ${a.titre} » n'est plus offert. Merci de votre intérêt !` : "Cette annonce n'existe pas ou n'est plus en ligne."}
            {entreprise.telephone ? ` Pour nos autres logements : ${entreprise.telephone}.` : ""}
          </p>
        </div>
      </div>
    );
  }

  return (
    <StylePortail variante="immobilier" couleur={SECTEURS.immobilier.couleur}>
      <AnnoncePubliqueClient
        jeton={jeton} entreprise={infos} visuel={momentQuebec()} apercu={gestion && a.statut !== "PUBLIEE" ? a.id : null}
        annonce={JSON.parse(JSON.stringify(a))}
      />
    </StylePortail>
  );
}
