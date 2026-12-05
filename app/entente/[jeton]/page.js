import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise, lignesEnteteEntreprise } from "@/lib/config";
import { ententeParJeton } from "@/lib/abonnements";
import LogoClient from "../../components/LogoClient";
import EntenteClient from "./EntenteClient";

// Page publique de l'entente de service d'un abonnement : le client la lit,
// puis la signe ou la refuse (lib/abonnements.js, repondreEntente).
// Protégée par le lien secret envoyé au signataire ; jamais indexée.
export const metadata = { robots: { index: false, follow: false } };

export default async function PageEntente(props) {
  const { jeton } = await props.params;
  const [entreprise, e] = await Promise.all([obtenirInfosEntreprise(), ententeParJeton(jeton)]);

  if (!e || !["ENVOYEE", "SIGNEE", "REFUSEE"].includes(e.statut)) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "var(--bg)" }}>
        <div style={{ maxWidth: 420, textAlign: "center", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 24 }}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>🔒</div>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>{entreprise.nomEntreprise}</h1>
          <p style={{ fontSize: 14, margin: 0, color: "var(--text-muted)" }}>
            Ce lien n&apos;est plus valide. Communiquez avec nous{entreprise.telephone ? ` (${entreprise.telephone})` : ""}.
          </p>
        </div>
      </div>
    );
  }

  // Première ouverture : notée (certificat de signature)
  if (!e.vuLe) await prisma.ententeAbonnement.update({ where: { id: e.id }, data: { vuLe: new Date() } });

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", padding: "20px 16px 40px" }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 14, paddingBottom: 14, marginBottom: 16, borderBottom: "2px solid var(--text)" }}>
          <LogoClient alt={entreprise.nomEntreprise} width={84} height={56} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{entreprise.nomEntreprise}</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.45 }}>
              {lignesEnteteEntreprise(entreprise).map((l) => <div key={l}>{l}</div>)}
            </div>
          </div>
        </header>
        <EntenteClient
          jeton={jeton}
          telephone={entreprise.telephone}
          {...JSON.parse(JSON.stringify({
            entente: {
              titre: e.titre, contenu: e.contenu, statut: e.statut, signataireNom: e.signataireNom, nomInscrit: e.nomInscrit,
              signature: e.statut === "SIGNEE" ? e.signature : null, reponduLe: e.reponduLe, empreinteSignee: e.empreinteSignee, client: e.abonnement.client.nom,
              fournisseur: e.fournisseurSignature ? { nom: e.fournisseurNom, signature: e.fournisseurSignature, le: e.fournisseurSigneLe, entreprise: entreprise.nomEntreprise } : null,
            },
          }))}
        />
      </div>
    </div>
  );
}
