import Link from "next/link";
import EnTete from "../../components/EnTete";
import BandeauSection from "../../components/BandeauSection";

// Page d'un réglage d'Administrateur : bandeau, retour, et l'avis « module
// inactif » à la place des réglages
export default function PageReglage({ session, icone, titre, sousTitre, inactif, children }) {
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "20px 16px 0" }}>
        <BandeauSection icone={icone} titre={titre} sousTitre={sousTitre} />
        <Link href="/gerant/administrateur" style={{ display: "inline-block", fontSize: 13, color: "var(--text-muted)", textDecoration: "none", margin: "0 0 12px" }}>← Retour à Administrateur</Link>
        {inactif && <p style={{ fontSize: 14, color: "var(--text-muted)", margin: 0 }}>{inactif}</p>}
      </div>
      {!inactif && children}
    </div>
  );
}
