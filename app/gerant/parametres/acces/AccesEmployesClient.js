"use client";

// Rôles et accès : un tableau, une ligne par section de cette version, une
// colonne par rôle. Une case touchée est enregistrée tout de suite. À côté, les
// rôles : leur nom, qui les a. Le niveau 4 voit toujours tout.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { Page, Tuiles } from "../../../components/CadrePage";
import { Icone, Link, Section, envoyer, useAgir } from "../../../components/PiecesPage";
import { Avatar } from "../../../components/StyleSection";
import { TOUTES_LES_SECTIONS } from "./sections";

const TOTAL = "NIVEAU4", REGLABLES = ["GERANT", "SECRETAIRE", "MECANICIEN"], ROLES = [TOTAL, ...REGLABLES];
const NIVEAUX = { MECANICIEN: 1, SECRETAIRE: 2, GERANT: 3, NIVEAU4: 4 };
const TEINTES = { NIVEAU4: "#c0392b", GERANT: "#b7791f", SECRETAIRE: "#2563a8", MECANICIEN: "#2f8f4f" };

// sectionsOffertes : ni retirées du profil, ni d'un module inactif (ce qui est
// coché pour une section cachée est gardé tel quel) ; niveauMax : un rôle plus
// élevé que celui de la personne se voit, mais ne se change pas
export default function AccesEmployesClient({ niveauMax = 99, sectionsOffertes, employes, defautsRolesInit, nomsRolesInit, liens }) {
  const sections = TOUTES_LES_SECTIONS.filter((s) => sectionsOffertes.includes(s.cle));
  const [acces, setAcces] = useState(defautsRolesInit);
  const [noms, setNoms] = useState(nomsRolesInit);
  const [edition, setEdition] = useState(null); // { role, nom } : le rôle qu'on renomme
  const { agir, occupe, message } = useAgir();
  const bloque = (role) => NIVEAUX[role] > niveauMax, qui = (role) => employes.filter((e) => e.role === role);
  const ouvertes = (role) => (role === TOTAL ? sections.length : sections.filter((s) => acces[role]?.includes(s.cle)).length);

  async function basculer(role, s) {
    const avant = acces[role] || [], suite = avant.includes(s.cle) ? avant.filter((c) => c !== s.cle) : [...avant, s.cle];
    setAcces((a) => ({ ...a, [role]: suite }));
    const d = await agir(role, () => envoyer("/api/administrateur/role-defaut", "PATCH", { role, sections: suite }), `${s.nom} : ${suite.includes(s.cle) ? "ouvert" : "fermé"} pour ${noms[role]}.`);
    if (!d) setAcces((a) => ({ ...a, [role]: avant }));
  }
  async function renommer(e) {
    e.preventDefault();
    const { role } = edition, nom = edition.nom.trim();
    if (await agir(role, () => envoyer("/api/administrateur/nom-role", "PATCH", { role, nom }), "Rôle renommé.")) { setNoms((n) => ({ ...n, [role]: nom })); setEdition(null); }
  }

  const papiers = REGLABLES.map((role) => ({ id: role, genre: "casier", href: "#tableau", entete: "Rôle", nom: noms[role], detail: pluriel(ouvertes(role), "section"), pied: [`${qui(role).length}`, qui(role).length > 1 ? "employés" : "employé"], texte: `${noms[role]} : ${ouvertes(role)} sections sur ${sections.length}` }));
  return (
    <Page message={message} bandeau={{ decor: "employes", titre: "Rôles et accès", phrase: "Coche ce que chaque rôle peut ouvrir. Ça vaut tout de suite, pour tous ceux qui ont ce rôle.", papiers }}
      menu={<Tuiles nom="Configuration" actif="/gerant/parametres/acces" liens={liens} />}
      cartes={ROLES.map((role) => <CarteBarres key={role} icone={role === TOTAL ? "bouclier" : "personne"} teinte={TEINTES[role]} titre={noms[role]} valeur={role === TOTAL ? "Tout" : `${ouvertes(role)} sur ${sections.length}`} note={qui(role).length ? pluriel(qui(role).length, "employé") : "personne"} barres={[]} />)}>
      <div className="cadre-deux">
        <section id="tableau" className="bon-carte acces-table" aria-label="Ce que chaque rôle peut ouvrir">
          <table>
            <thead><tr><th scope="col">Section</th>{REGLABLES.map((role) => <th key={role} scope="col" style={{ "--c": TEINTES[role] }}>{noms[role]}{bloque(role) && <small><Icone nom="cadenas" taille={13} />au-dessus du tien</small>}</th>)}</tr></thead>
            <tbody>{sections.map((s) => (
              <tr key={s.cle}>
                <th scope="row"><span><i><Icone nom={s.icone} taille={17} /></i><span>{s.nom}{s.sous && <small>{s.sous}</small>}</span></span></th>
                {REGLABLES.map((role) => <td key={role}><label style={{ "--c": TEINTES[role] }}><input type="checkbox" checked={!!acces[role]?.includes(s.cle)} disabled={bloque(role) || occupe === role} aria-label={`${s.nom}, ${noms[role]}`} onChange={() => basculer(role, s)} /></label></td>)}
              </tr>
            ))}</tbody>
          </table>
        </section>
        <div>
          <Section icone="utilisateurs" titre="Les rôles" sous={`${noms[TOTAL]} voit toujours tout. Le rôle de quelqu'un se change sur sa fiche.`} droite={<Link className="bon-bouton" href="/gerant/employes">Employés</Link>}>
            <ul className="acces-roles">{ROLES.map((role) => (
              <li key={role}>
                {edition?.role === role ? (
                  <form className="par-adresse" onSubmit={renommer}><input className="champ" autoFocus value={edition.nom} aria-label="Nouveau nom du rôle" onChange={(e) => setEdition({ role, nom: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEdition(null)} /><button type="submit" className="bon-bouton plein" disabled={!edition.nom.trim() || !!occupe}>Enregistrer</button></form>
                ) : (
                  <header><b style={{ "--c": TEINTES[role] }}>{noms[role]}</b>{!bloque(role) && <button type="button" className="bon-bouton" title={`Renommer ${noms[role]}`} onClick={() => setEdition({ role, nom: noms[role] })}><Icone nom="crayon" taille={15} />Renommer</button>}</header>
                )}
                <div>{qui(role).map((e) => <Link key={e.id} href={`/gerant/employes/${e.id}`}><Avatar nom={e.nom} taille={24} />{e.nom}</Link>)}{!qui(role).length && <small>Personne</small>}</div>
              </li>
            ))}</ul>
          </Section>
        </div>
      </div>
    </Page>
  );
}
