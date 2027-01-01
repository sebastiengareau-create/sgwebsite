"use client";

// La fiche d'un client des abonnements : ses chemises en tête, ses chiffres ; à
// droite, ce qu'il doit et comment le joindre ; à gauche, ses abonnements, ses
// factures, ses coordonnées, son appli, ses dépenses et ses documents.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ETATS_FACTURE, argent, etatFacture, etatRentabilite, jourISO, joursRetard, libellePeriode, montantPeriode, noteFacturation, pourcent, rentabilite, soldeFacture, trouver } from "@/lib/abonnementsCalculs";
import { C, courte, etatClientAbo, etatEntente, fournisseurDe, papierClient, phraseClientAbo, signe } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { CarteLignes, CarteListe } from "../../../components/CarteDossier";
import ModifierCoordonnees from "../../../components/ModifierCoordonnees";
import { Composer } from "../../ApercuAbo";
import { Cote, FicheAbo } from "../../PageAbo";
import { FormulaireDepense } from "../../depenses/composants";
import { DocumentsEnvoyes, EnvoiDocuments } from "../../documents/composants";
import { Icone, Link, Section, dateCourte, envoyer, useAgir, useCoordonnees } from "../../ui";
import Installation from "./Installation";

const FORMULAIRE = "modifier-client-abo";

export default function ClientClient({ client, depenses, contexte, auto, aujourdhui, envoyes, bibliotheque, courriel, courrielDefaut, parc, maintenant }) {
  const router = useRouter();
  const { agir, occupe, message, setMessage } = useAgir();
  const [partie, setPartie] = useState(null); // coordonnées en modification
  const [depense, setDepense] = useState(null); // { d, dupliquer } ou {} : nouvelle
  const [envoi, setEnvoi] = useState(false);
  const [enregistre, setEnregistre] = useState(false);
  const haut = useRef(null);
  const montrer = () => requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const modifier = (ou) => { setMessage(null); setDepense(null); setPartie(ou); montrer(); };
  const ouvrirDepense = (x) => { setMessage(null); setPartie(null); setDepense(x); montrer(); };
  const fait = (texte, alerte) => { setPartie(null); setDepense(null); setMessage({ texte, alerte }); router.refresh(); montrer(); };
  useEffect(() => { if (window.location.hash === "#documents") setTimeout(() => document.getElementById("documents")?.scrollIntoView({ block: "start" }), 250); }, []);

  const c = { ...client, etat: etatClientAbo(client, aujourdhui) }, e = c.etat, factures = c.facturesAbonnement, annee = aujourdhui.slice(0, 4);
  const delAnnee = factures.filter((f) => f.statut !== "ANNULEE" && jourISO(f.dateEmission).startsWith(annee));
  const parMois = Array.from({ length: Number(aujourdhui.slice(5, 7)) }, (_, i) => `${annee}-${String(i + 1).padStart(2, "0")}`).slice(-6).map((cle) => { const total = delAnnee.filter((f) => jourISO(f.dateEmission).startsWith(cle)).reduce((t, f) => t + f.total, 0); return { cle, total, couleur: C.BLEU, titre: `${cle} : ${argent(total)}` }; });
  // La rentabilité de l'année : ses factures moins sa part des dépenses
  const r = rentabilite({ factures: factures.map((f) => ({ ...f, clientId: c.id })), depenses, du: `${annee}-01-01`, au: `${annee}-12-31` }).clients.find((x) => x.clientId === c.id) || { revenus: 0, depenses: 0, marge: 0, taux: null };
  const rent = etatRentabilite(r.taux), dues = factures.filter((f) => f.statut === "IMPAYEE"), adresse = [c.adresse, [c.ville, c.province].filter(Boolean).join(" "), c.codePostal].filter(Boolean).join(", ");

  // Un abonnement par chemise ; sans abonnement, la sienne
  const papiers = c.abonnements.length ? [...c.abonnements].sort((a, b) => (a.statut !== "ACTIF") - (b.statut !== "ACTIF")).slice(0, 3).map((a) => ({
    id: a.id, href: `/abonnements/${a.id}`, genre: "dossier", nom: a.titre, detail: c.nom, montant: `${argent(montantPeriode(a.lignes)).replace(/,00/, "")} / ${a.frequence === "ANNUEL" ? "an" : "mois"}`,
    tampon: a.statut === "ACTIF" ? (etatEntente(a).code === "SIGNEE" ? "Entente signée" : "À signer") : a.statut === "SUSPENDU" ? "Suspendu" : "Terminé", couleur: a.statut !== "ACTIF" ? "#6b7280" : etatEntente(a).code === "SIGNEE" ? "#24713c" : "#8a5a06", texte: `Abonnement ${a.titre}`,
  })) : [{ ...papierClient(c), href: "#coordonnees" }];

  // Ce qui part avec lui, dit avant de confirmer
  async function supprimer() {
    const actives = factures.filter((f) => f.statut !== "ANNULEE"), recu = factures.reduce((t, f) => t + (f.montantPaye || 0), 0);
    const morceaux = [
      c.abonnements.length && `${pluriel(c.abonnements.length, "abonnement")} (et ${c.abonnements.length > 1 ? "leurs ententes" : "son entente"})`,
      factures.length && `${pluriel(factures.length, "facture")}${recu > 0.005 ? `, avec ${argent(recu)} de paiements reçus` : ""}`,
      depenses.length && `sa part de ${pluriel(depenses.length, "dépense")} (elle passe aux frais généraux ; les factures des fournisseurs restent)`,
    ].filter(Boolean);
    if (!window.confirm(`Supprimer ${c.nom} ?${morceaux.length ? `\n\nSeront aussi supprimés : ${morceaux.join(" ; ")}.` : ""}${actives.length ? "\n\nSes factures et ses paiements seront retirés de la comptabilité." : ""}\n\nC'est définitif.`)) return;
    if (recu > 0.005 && window.prompt(`Ce client a payé ${argent(recu)}. Pour confirmer, écris SUPPRIMER :`)?.trim().toUpperCase() !== "SUPPRIMER") return;
    try {
      setMessage(null);
      const d = await envoyer(`/api/abonnements/clients/${c.id}`, "DELETE");
      if (d.avertissement) window.alert(d.avertissement);
      router.push("/abonnements/clients");
      router.refresh();
    } catch (err) {
      setMessage({ texte: err.message, alerte: true });
      montrer();
    }
  }
  const retard = dues.find((f) => joursRetard(f, aujourdhui) > 0) || dues[dues.length - 1];
  const rappeler = retard && courriel && courrielDefaut && joursRetard(retard, aujourdhui) > 0 && retard.envoyeeLe;
  const rappel = () => agir("rappel", () => envoyer(`/api/abonnements/factures/${retard.id}/envoyer`, "POST", { rappel: true }), (d) => `Rappel de la facture ${retard.numero} envoyé à ${d.a}.`).then(montrer);

  return (
    <FicheAbo haut={haut} message={message} retour={["/abonnements/clients", "Clients"]}
      bandeau={{ decor: "dossiers", titre: c.nom, phrase: phraseClientAbo(c), papiers }}
      boutons={partie ? <button key="enregistrer" type="submit" form={FORMULAIRE} className="bouton-bandeau" disabled={enregistre}><Icone nom="crochet" taille={17} />{enregistre ? "Un instant…" : "Enregistrer"}</button> : <button key="modifier" type="button" className="bouton-bandeau" onClick={() => modifier("coordonnees")}><Icone nom="crayon" taille={17} />Modifier</button>}
      cartes={<>
        <CarteBarres icone="echange" teinte={C.VERT} titre="Revenu par mois" valeur={argent(e.mensuel)} note={e.actifs.length ? `${pluriel(e.actifs.length, "abonnement")}` : "aucun abonnement actif"} barres={e.actifs.map((a) => ({ cle: a.id, total: montantPeriode(a.lignes), couleur: C.VERT, titre: `${a.titre} : ${argent(montantPeriode(a.lignes))}` }))} />
        <CarteBarres icone="document" teinte={e.solde > 0 ? e.couleur : C.GRIS} titre="À recevoir" valeur={argent(e.solde)} note={e.retard > 0 ? `${pluriel(e.retard, "jour")} de retard` : dues.length ? pluriel(dues.length, "facture") : "rien"} barres={dues.slice(0, 7).map((f) => ({ cle: f.id, total: soldeFacture(f), couleur: e.couleur, titre: `${f.numero} : ${argent(soldeFacture(f))}` }))} />
        <CarteBarres icone="calendrier" teinte={C.BLEU} titre={`Facturé en ${annee}`} valeur={argent(delAnnee.reduce((t, f) => t + f.total, 0))} note={delAnnee.length ? pluriel(delAnnee.length, "facture") : "aucune facture"} barres={parMois} />
        <CarteBarres icone="tendance" teinte={r.marge < 0 ? C.ROUGE : r.revenus ? C.VERT : C.GRIS} titre={`Marge en ${annee}`} valeur={signe(r.marge)} note={r.taux == null ? "rien de facturé" : `${pourcent(r.taux)}, ${rent.label.toLowerCase()}`} href="/abonnements/rentabilite?periode=annee" barres={[{ cle: "revenus", total: r.revenus, couleur: C.VERT, titre: `Facturé : ${argent(r.revenus)}` }, { cle: "depenses", total: r.depenses, couleur: C.AMBRE, titre: `Dépenses : ${argent(r.depenses)}` }]} />
      </>}
      formulaire={partie ? <Correction client={c} partie={partie} onEnCours={setEnregistre} onFait={() => fait("Coordonnées enregistrées.")} onAnnuler={() => setPartie(null)} />
        : depense && <FormulaireDepense {...contexte} clientId={c.id} depense={depense.d} dupliquer={depense.dupliquer} onFini={(d) => fait(d.avertissement || (depense.d && !depense.dupliquer ? "Dépense corrigée." : "Dépense ajoutée."), !!d.avertissement)} onAnnuler={() => setDepense(null)} />}
      cote={(
        <Cote titre={c.nom} sous={c.numero || "Client"} couleur={e.couleur} badge={<span className={`facture-statut ${e.classe}`}>{e.code === "RETARD" ? "En retard" : e.code === "SANS" ? "Inactif" : e.texte}</span>}>
          <div className="corps">
            <section className="abo-solde"><b>{argent(e.solde)}</b><span>à recevoir</span><p className={e.retard > 0 ? "tard" : undefined}>{e.retard > 0 ? `${pluriel(e.retard, "jour")} de retard` : e.solde > 0 ? "Aucune facture en retard" : "Rien à payer"}</p></section>
            {dues.length > 0 && <section><ul className="abo-factures">{dues.slice(0, 5).map((f) => <li key={f.id}><Link href={`/abonnements/factures/${f.id}`}><b>{f.numero}</b><small>échéance le {courte(f.dateEcheance)}</small><span>{argent(soldeFacture(f))}</span></Link></li>)}</ul></section>}
          </div>
          <div className="pied">
            {rappeler ? <button type="button" className="principal" disabled={!!occupe} onClick={rappel}><Icone nom="courriel" taille={18} />{occupe ? "Envoi…" : retard.rappelEnvoyeLe ? "Envoyer un autre rappel" : "Envoyer un rappel"}</button>
              : retard ? <Link className="principal" href={`/abonnements/factures/${retard.id}`}><Icone nom="document" taille={18} />Ouvrir la facture {retard.numero}</Link>
                : c.abonnements.length ? <Link className="principal" href={`/abonnements/factures/nouvelle?client=${c.id}`}><Icone nom="document" taille={18} />Facture ponctuelle</Link>
                  : <Link className="principal" href={`/abonnements/nouveau?client=${c.id}`}><Icone nom="plus" taille={18} />Créer son abonnement</Link>}
            {rappeler && <p className="ntf-mot-pied">Facture {retard.numero}, à {courrielDefaut}</p>}
            <div className="autres">
              {c.telephone && <a href={Composer(c.telephone)}><Icone nom="telephone" taille={16} />Appeler</a>}
              {c.courriel && <a href={`mailto:${c.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a>}
              {retard && <Link href={`/abonnements/factures/nouvelle?client=${c.id}`}><Icone nom="document" taille={16} />Facturer</Link>}
            </div>
            <div className="liens"><Link href={`/abonnements/nouveau?client=${c.id}`}>Nouvel abonnement</Link><a href="#documents">Ses documents</a></div>
          </div>
        </Cote>
      )}
      compte={<><p>Le supprimer retire aussi ses abonnements, ses factures et ses paiements, des livres compris.</p><button type="button" className="bon-bouton danger" onClick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer ce client</button></>}>
      <div className="paires">
        <div>
          <CarteListe icone="echange" titre="Abonnements" lignes={c.abonnements} vide="Aucun abonnement encore." action={<Link className="bon-bouton" href={`/abonnements/nouveau?client=${c.id}`} style={{ marginLeft: "auto" }}><Icone nom="plus" taille={15} />Ajouter</Link>} ligne={(a) => {
            const note = noteFacturation(a, auto, aujourdhui), x = etatEntente(a);
            return <li key={a.id}><Link href={`/abonnements/${a.id}`}><span>{a.titre}<small>{a.statut !== "ACTIF" ? (a.statut === "SUSPENDU" ? "Suspendu" : "Terminé") : [note?.texte.replace(/ · /g, ", "), x.texte].filter(Boolean).join(". ")}</small></span><b>{argent(montantPeriode(a.lignes))}<small>par {a.frequence === "ANNUEL" ? "an" : "mois"}</small></b></Link></li>;
          }} />
          <CarteListe icone="document" titre="Factures" lignes={factures} vide="Aucune facture." ligne={(f) => {
            const x = trouver(ETATS_FACTURE, etatFacture(f, aujourdhui));
            return <li key={f.id}><Link href={`/abonnements/factures/${f.id}`}><span>{f.numero}<em style={{ "--c": x.couleur }}>{x.label}</em><small>{f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : `Ponctuelle, le ${courte(f.dateEmission)}`}</small></span><b>{argent(f.total)}</b></Link></li>;
          }} />
        </div>
        <div>
          <div id="coordonnees"><CarteLignes icone="personne" titre="Coordonnées" partie="coordonnees" onModifier={modifier} lignes={[["Courriel", c.courriel, "coordonnees"], ["Téléphone", c.telephone, "coordonnees"], ["Adresse", adresse.length > 4 ? adresse : null, "adresse"], ["Client depuis", dateCourte(jourISO(c.creeLe))]]} /></div>
          <CarteListe icone="etiquette" titre="Dépenses" lignes={depenses} vide="Aucune dépense à son nom : hébergement, services en ligne, sous-traitance…" action={<button type="button" className="bon-bouton" onClick={() => ouvrirDepense({})}><Icone nom="plus" taille={15} />Ajouter</button>} ligne={(d) => (
            <li key={d.id}><span>{d.description}<small>{fournisseurDe(d)}, {courte(d.date)}{d.parts.length > 1 && `, partagée entre ${d.parts.length}`}</small></span><b>{argent(d.parts.find((p) => p.clientId === c.id)?.montant || 0)}</b>
              <button type="button" className="bon-bouton" onClick={() => ouvrirDepense({ d, dupliquer: true })} aria-label={`Refaire le mois suivant : ${d.description}`} title="Refaire le mois suivant"><Icone nom="echange" taille={15} /></button>
              <button type="button" className="bon-bouton" onClick={() => ouvrirDepense({ d })} aria-label={`Corriger : ${d.description}`} title="Corriger"><Icone nom="crayon" taille={15} /></button></li>
          )} />
        </div>
      </div>
      <Installation client={c} parc={parc} maintenant={maintenant} onFait={(texte) => { setMessage({ texte }); router.refresh(); montrer(); }} />
      <Section id="documents" icone="livre" titre="Documents envoyés" droite={<button type="button" className="bon-bouton" aria-expanded={envoi} onClick={() => setEnvoi(!envoi)}><Icone nom="courriel" taille={15} />{envoi ? "Fermer" : "Envoyer un document"}</button>}>
        {envoi && <div className="abo-encadre"><EnvoiDocuments documents={bibliotheque} clientFixe={{ id: c.id, courrielDefaut }} courriel={courriel} onFini={(d) => { setEnvoi(false); fait(`Envoyé à ${d.envoyes.map((x) => x.a).join(", ")}.`); }} /></div>}
        <DocumentsEnvoyes items={envoyes} />
      </Section>
    </FicheAbo>
  );
}

const Correction = ({ client, onFait, ...reste }) => <ModifierCoordonnees id={FORMULAIRE} titre="Modifier le client" f={useCoordonnees(`/api/abonnements/clients/${client.id}`, "PATCH", client, onFait)} {...reste} />;
