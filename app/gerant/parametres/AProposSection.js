import { obtenirInfosEntreprise } from "@/lib/config";
import { versionEnLigne } from "@/lib/version";
import Image from "next/image";
import { NOM_LOGICIEL, SLOGAN, COURRIEL_SOUTIEN, LIBELLE_SECTEUR, LOGO_METAL, SITE_WEB } from "@/lib/marque";
import { LogoKontrolshop } from "../../components/LogoKontrolshop";
import { Details, Section } from "../../components/PiecesPage";

// À propos du logiciel : la marque kontrolshop et comment nous joindre, au bas
// des Paramètres
export default async function AProposSection() {
  const { nomEntreprise } = await obtenirInfosEntreprise();
  return (
    <Section id="a-propos" icone="bulle" titre="À propos">
      <div className="par-marque">
        {/* Logo métal du secteur (kontrolshop Premium, Garage…), sans secteur pour kontrolshop lui-même ; sinon le logo dessiné */}
        {LOGO_METAL ? <Image src={LOGO_METAL} alt={`${NOM_LOGICIEL} ${LIBELLE_SECTEUR}`.trim()} width={300} height={150} /> : <LogoKontrolshop taille={56} />}
        <b>{SLOGAN}</b>
      </div>
      <Details paires={[
        ["Logiciel", LIBELLE_SECTEUR ? `${NOM_LOGICIEL} ${LIBELLE_SECTEUR}` : NOM_LOGICIEL],
        ["Utilisé par", nomEntreprise],
        ["Version", versionEnLigne().replace(/^Version /, "")],
        ["Site web", <a key="s" href={SITE_WEB} target="_blank" rel="noopener">{SITE_WEB.replace(/^https:\/\//, "")}</a>],
        ["Soutien", <a key="c" href={`mailto:${COURRIEL_SOUTIEN}`}>{COURRIEL_SOUTIEN}</a>],
      ]} />
    </Section>
  );
}
