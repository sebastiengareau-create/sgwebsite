import EnTete from "../../components/EnTete";
import { Page, RienIci, Tuiles } from "../../components/CadrePage";
import { LIENS_ADMIN } from "./menu";

// La page d'un réglage dont le module est inactif
export default function ModuleInactif({ session, titre, adresse, phrase }) {
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <Page bandeau={{ decor: "reglages", titre, phrase, papiers: [{ id: "module", genre: "tablette", href: "/gerant/administrateur", nom: titre, detail: "module", tampon: "Inactif", couleur: "#5b6470", texte: `${titre} : module inactif` }] }} menu={<Tuiles nom="Administrateur" actif={adresse} liens={LIENS_ADMIN} />}>
        <section className="factures-liste bons-liste"><RienIci icone="grille">Rien à régler tant que le module est inactif.</RienIci></section>
      </Page>
    </div>
  );
}
