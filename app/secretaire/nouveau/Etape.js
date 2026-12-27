import { Icone } from "../../components/StyleSection";

// Une étape d'un formulaire de création : nouveau bon, soumission, rendez-vous
export default function Etape({ icone, titre, aide, className = "", children }) {
  return (
    <section className={`bon-carte etape ${className}`}>
      <header className="bon-tete"><i><Icone nom={icone} taille={18} /></i><h2>{titre}</h2>{aide && <span>{aide}</span>}</header>
      <div className="corps">{children}</div>
    </section>
  );
}
