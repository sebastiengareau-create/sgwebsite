"use client";

// La fiche d'un véhicule à vendre : sa pancarte en tête, puis celles de deux
// autres ; ses quatre chiffres ; à droite, sa photo et la suite à lui donner ; à
// gauche, son compte, sa vente et ses renseignements. Modifier, vendre ou
// ouvrir un bon prennent la place du dossier (Formulaires.js). Calculs et
// textes : lib/vehiculesVenteVisuel.js ; styles : .emp-fiche, .veh-*.

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent, nombre } from "@/lib/format";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import { ETATS_VENTE, coutantDe, dort, etatVente, joursEnStock, margeDe, montantRond, nomCourt, pancarte, phraseVehicule, prixDe, profitDe, texteDuree } from "@/lib/vehiculesVenteVisuel";
import BandeauPhoto from "../../../../components/BandeauPhoto";
import CarteBarres from "../../../../components/CarteBarres";
import { CarteLignes, Tete } from "../../../../components/CarteDossier";
import { envoyer } from "../../../../components/PanneauApercu";
import { Icone } from "../../../../components/StyleSection";
import { CompteVehicule, PhotoVente, gestesVehicule } from "../ApercuVehicule";
import { Encaisser, ModifierVehicule, NouveauBon, Vendre } from "./Formulaires";

const PAGE = "/secretaire/inventaire/vehicules", FORMULAIRE = "fiche-vehicule";

// vv, voisins : presenterVehicule (lib/tableauVehiculesVente.js) ; faire : le
// formulaire à ouvrir en arrivant ; heure : celle du serveur
export default function VehiculeVenteDetailClient({ vv, voisins, clients, comptesTresorerie, taux, peutBon, estGerant, faire, heure }) {
  const router = useRouter();
  const maintenant = new Date(heure), vente = vv.vente, e = ETATS_VENTE[etatVente(vv)];
  const permis = { modifier: true, bon: peutBon && !vente, vendre: !vente && !vv.bonsOuverts, encaisser: vente?.statut === "IMPAYEE" };
  const [partie, setPartie] = useState(permis[faire] ? faire : null);
  const [message, setMessage] = useState(null); // { texte, alerte }
  const [enCours, setEnCours] = useState(false);
  const haut = useRef(null);

  const montrer = () => requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function ouvrir(quoi) {
    setMessage(null);
    setPartie(quoi);
    montrer();
  }
  function fait(texte, alerte) {
    setPartie(null);
    setMessage({ texte, alerte: !!alerte });
    router.refresh();
    montrer();
  }
  async function agir(question, action, suite) {
    if (question && !window.confirm(question)) return;
    setEnCours(true);
    setMessage(null);
    try {
      suite(await action());
    } catch (err) {
      setMessage({ texte: err.message, alerte: true });
    } finally {
      setEnCours(false);
    }
  }
  const supprimer = () => agir(`Supprimer la fiche ${vv.numero} ? À faire seulement pour une fiche entrée par erreur.`, () => envoyer(`/api/vehicules-a-vendre/${vv.id}`, "DELETE"), () => { router.push(PAGE); router.refresh(); });
  const impayer = () => agir(null, () => envoyer(`/api/vehicules-a-vendre/${vv.id}/vente`, "PATCH", { statut: "IMPAYEE" }), (d) => fait(d.avertissementComptable ? `Remise à encaisser, mais l'écriture comptable n'a pas suivi : ${d.avertissementComptable}.` : "Vente remise à encaisser.", d.avertissementComptable));
  const annulerVente = () => agir(`Annuler la vente ${vente.numero} ? La facture et ses écritures comptables sont retirées définitivement, et le véhicule revient en stock.`, () => envoyer(`/api/vehicules-a-vendre/${vv.id}/vente`, "DELETE"), () => fait("Vente annulée : le véhicule est de retour en stock."));

  const papiers = [vv, ...voisins].map((v) => { const p = pancarte(v, maintenant); return { id: v.id, href: `${PAGE}/${v.id}`, genre: "pancarte", ...p, texte: `${p.nom}, ${p.pied[0]}` }; });
  const profit = profitDe(vv), jours = joursEnStock(vv, maintenant), bons = Math.round((coutantDe(vv) - vv.coutantAchat) * 100) / 100;
  const gestes = gestesVehicule(vv, peutBon).map((g) => ({ ...g, ouvre: g.href.includes("?faire=") }));
  const bouton = (g, classe) => (g.ouvre
    ? <button key={g.cle} type="button" className={classe} onClick={() => ouvrir(g.cle)}><Icone nom={g.icone} taille={17} />{g.nom}</button>
    : <Link key={g.cle} className={classe} href={g.href} {...(g.dehors && { target: "_blank", rel: "noopener" })}><Icone nom={g.icone} taille={17} />{g.nom}</Link>);
  const annuler = () => setPartie(null);

  return (
    <div className="conteneur-page-large emp-fiche fiche-cartes veh-fiche">
      <BandeauPhoto decor="vente" titre={nomCourt(vv)} phrase={phraseVehicule(vv, maintenant)} papiers={papiers}>
        <div className="rangee">
          {/* key : deux boutons distincts, sinon le clic sur Modifier enverrait aussitôt le formulaire */}
          {partie === "modifier" ? <button key="enregistrer" type="submit" form={FORMULAIRE} className="bouton-bandeau" disabled={enCours}><Icone nom="crochet" taille={17} />{enCours ? "Un instant…" : "Enregistrer"}</button>
            : <button key="modifier" type="button" className="bouton-bandeau" onClick={() => ouvrir("modifier")}><Icone nom="crayon" taille={16} />Modifier<span className="long">la fiche</span></button>}
          <Link className="bouton-bandeau second" href={PAGE}><Icone nom="chevronGauche" taille={18} /><span>Véhicules</span></Link>
        </div>
      </BandeauPhoto>
      <div ref={haut} className="suite">
        {message && <p className={`rap-message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}
        {partie === "modifier" ? <ModifierVehicule id={FORMULAIRE} {...{ vv, enCours, setEnCours }} onAnnuler={annuler} onFait={() => fait("Fiche enregistrée.")} />
          : partie === "vendre" ? <Vendre {...{ vv, clients, comptesTresorerie, taux }} onAnnuler={annuler} onFait={fait} />
          : partie === "bon" ? <NouveauBon vv={vv} onAnnuler={annuler} />
          : partie === "encaisser" ? <Encaisser {...{ vv, comptesTresorerie }} onAnnuler={annuler} onFait={fait} />
          : (
            <>
              <div className="factures-cartes"><div className="grille">
                <CarteBarres icone="balance" teinte="#d98b1c" titre={vente ? "Coûtant à la vente" : "Coûtant"} valeur={montantRond(coutantDe(vv))} note={bons > 0 ? `dont ${montantRond(bons)} de travaux` : "l'achat seulement"} barres={[{ cle: "achat", total: vv.coutantAchat, couleur: "#d98b1c", titre: `Achat : ${argent(vv.coutantAchat)}` }, { cle: "bons", total: bons, couleur: "#2563a8", titre: `Bons : ${argent(bons)}` }]} />
                <CarteBarres icone="etiquette" teinte="#2563a8" titre={vente ? "Vendu" : "Prix demandé"} valeur={prixDe(vv) > 0 ? montantRond(prixDe(vv)) : "—"} note={prixDe(vv) > 0 ? "avant taxes" : "à mettre"} onClick={vente ? undefined : () => ouvrir("modifier")} barres={[{ cle: "coutant", total: coutantDe(vv), couleur: "#d98b1c", titre: "Coûtant" }, { cle: "prix", total: prixDe(vv), couleur: "#2563a8", titre: "Prix" }]} />
                <CarteBarres icone="tendance" teinte={profit < 0 ? "#c0392b" : "#2f8f4f"} titre={profit < 0 ? "Perte" : vente ? "Profit" : "Profit prévu"} valeur={profit === null ? "—" : montantRond(Math.abs(profit))} note={profit === null ? "selon le prix" : `${nombre(Math.abs(margeDe(vv)), 0)} % du prix`} barres={[{ cle: "profit", total: Math.abs(profit || 0), couleur: profit < 0 ? "#c0392b" : "#2f8f4f", titre: "Profit" }]} />
                <CarteBarres icone="calendrier" teinte={dort(vv, maintenant) ? "#c0392b" : "#7c5cc4"} titre={vente ? "Resté en stock" : "En stock"} valeur={texteDuree(jours).replace("aujourd'hui", "1 jour")} note={vente ? `vendu le ${dateFacture(vente.dateEmission, maintenant)}` : `depuis le ${dateFacture(vv.dateAchat || vv.creeLe, maintenant)}`} barres={[]} />
              </div></div>
              <div className="nbon-grille">
                <aside className="facture-apercu bon-apercu ntf-apercu nbon-apercu veh-apercu" aria-label="Sur la pelouse" style={{ "--c": e.couleur }}>
                  <header><div><h2>{vv.numero}</h2><span>{prixDe(vv) > 0 ? `${montantRond(prixDe(vv))}, avant taxes` : "Prix à mettre"}</span></div><span className={`facture-statut ${e.classe}`}><Icone nom={e.icone} taille={13} />{e.nom}</span></header>
                  <div className="corps">
                    <PhotoVente v={vv} />
                    {vv.description && <section><p className="veh-description">{vv.description}</p></section>}
                  </div>
                  <div className="pied">
                    {bouton(gestes[0], "principal")}
                    {gestes.length > 1 && <div className="autres">{gestes.slice(1).map((g) => bouton(g))}</div>}
                  </div>
                </aside>
                <div>
                  <div className="paires">
                    <div>
                      <section className="bon-carte"><Tete icone="calculatrice" titre="Ce qu'il coûte et rapporte" /><CompteVehicule v={vv} />
                        {!vente && <p className="rien">Un bon fait dessus se facture sans taxes, et son montant s&apos;ajoute au coûtant.</p>}
                      </section>
                    </div>
                    <div>
                      {vente && (
                        <section className="bon-carte">
                          <Tete icone="document" titre={`Facture ${vente.numero}`} />
                          <dl>
                            <div><dt>Acheteur</dt><dd><Link href={`/secretaire/clients/${vente.client.id}`}>{vente.client.nom}</Link></dd></div>
                            <div><dt>Prix de vente</dt><dd>{argent(vente.prixVente)}</dd></div>
                            <div><dt>TPS</dt><dd>{argent(vente.tpsMontant)}</dd></div>
                            <div><dt>TVQ</dt><dd>{argent(vente.tvqMontant)}</dd></div>
                            <div><dt>Total</dt><dd>{argent(vente.totalAvecTaxes)}</dd></div>
                            {vente.statut === "PAYEE" && <div><dt>Payée</dt><dd>{[`le ${dateFacture(vente.datePaiement, maintenant)}`, LABEL_MODE_PAIEMENT[vente.modePaiement] || vente.modePaiement, vente.compteTresorerie?.nom, vente.referenceVersement && `réf. ${vente.referenceVersement}`].filter(Boolean).join(", ")}</dd></div>}
                          </dl>
                          {vente.note && <p className="rien">{vente.note}</p>}
                        </section>
                      )}
                      <CarteLignes icone="vehicule" titre="Le véhicule" partie="modifier" onModifier={() => ouvrir("modifier")} lignes={[
                        ["NIV", vv.vehicule.niv], ["Plaque", vv.vehicule.plaque], ["Kilométrage", vv.kilometrage != null ? `${nombre(vv.kilometrage, 0)} km` : null],
                        ["Provenance", vv.provenance], ["Date d'achat", vv.dateAchat ? dateFacture(vv.dateAchat, maintenant) : null],
                      ].filter(([nom, valeur]) => valeur || !vente || nom === "Kilométrage")} />
                    </div>
                  </div>
                  {vente ? (
                    <div className="compte">
                      <p>{vente.statut === "PAYEE" ? "Vendu et payé." : "Une vente défaite remet le véhicule en stock."}</p>
                      {vente.statut === "PAYEE" && <button type="button" className="bon-bouton" onClick={impayer} disabled={enCours}><Icone nom="echange" taille={16} />Marquer impayée</button>}
                      {estGerant && <button type="button" className="bon-bouton danger" onClick={annulerVente} disabled={enCours}><Icone nom="poubelle" taille={16} />Annuler la vente</button>}
                    </div>
                  ) : !vv.bons.length && (
                    <div className="compte"><p>Entré par erreur ? Tant qu&apos;il n&apos;a pas de bon, sa fiche peut s&apos;effacer.</p><button type="button" className="bon-bouton danger" onClick={supprimer} disabled={enCours}><Icone nom="poubelle" taille={16} />Supprimer</button></div>
                  )}
                </div>
              </div>
            </>
          )}
      </div>
    </div>
  );
}
