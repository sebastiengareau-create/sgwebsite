"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icone, TEINTES, CarteChiffre, Pastille, TitrePanneau, TitreGroupe, BoutonAction, LigneDetail, stylePanneau } from "../../../components/StyleSection";
import HeroRue from "../../../components/HeroRue";
import BoutonTexto from "../../../components/BoutonTexto";
import ChezLeClient from "./ChezLeClient";
import TuileVehicule from "../../../components/TuileVehicule";
import { vehiculesDuClient, phraseClient } from "@/lib/garageVisuel";
import { CLIENT } from "@/lib/client";
import SelectProvince from "../../../components/SelectProvince";
import { ChampAdresse, ChampVille, ChampCodePostal, remplisseurAdresse } from "../../../components/ChampsAdresse";
import { ligneVille } from "@/lib/adresse";
import DossierVehicules from "./DossierVehicules";
import SectionCreditClient from "./SectionCreditClient";
import CartePortail from "./CartePortail";
import { libelleVehicule } from "@/lib/vehicules";
import { formaterTelephone } from "@/lib/telephone";
import { argent } from "@/lib/format";

const STATUTS_BON = { EN_ATTENTE: "En attente", EN_COURS: "En cours", TERMINE: "Facturé" };
const ETATS_SOUMISSION = {
  EN_ATTENTE: { texte: "En attente", couleur: "var(--avertissement)", fond: "var(--avertissement-fond)" },
  ACCEPTEE: { texte: "Acceptée → bon", couleur: "var(--success)", fond: "var(--success-fond)" },
  FACTUREE: { texte: "Facturée", couleur: "var(--success)", fond: "var(--success-fond)" },
};
const JOUR_MS = 86400000;

const dateCourte = (d) => new Date(d).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" });
const anneeDe = (d) => new Intl.DateTimeFormat("fr-CA", { year: "numeric", timeZone: "America/Toronto" }).format(new Date(d));
const QUAND_RDV = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });

export default function ClientDetailClient({ client, peutRedigerLettre, comptesTresorerie = [], peutModifierCredit = false, peutAccorderGeste = false, portail = null, enChrono = {}, prochainRdv = null, visuel = null }) {
  const router = useRouter();
  const [modeEdition, setModeEdition] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const [nom, setNom] = useState(client.nom);
  const [telephone, setTelephone] = useState(client.telephone || "");
  const [courriel, setCourriel] = useState(client.courriel || "");
  const [adresse, setAdresse] = useState(client.adresse || "");
  const [ville, setVille] = useState(client.ville || "");
  const [province, setProvince] = useState(client.province || "");
  const [codePostal, setCodePostal] = useState(client.codePostal || "");
  const remplir = remplisseurAdresse({ ville, setAdresse, setVille, setProvince, setCodePostal });
  const [garantieProlongee, setGarantieProlongee] = useState(client.garantieProlongee || "");

  const facturesImpayees = client.bons
    .filter((b) => b.facture?.statut === "IMPAYEE" && b.facture.totalAvecTaxes > 0) // un retour (négatif) n'est pas dû
    .map((b) => ({ ...b.facture, bonId: b.id }))
    .sort((a, b) => new Date(a.dateEmission) - new Date(b.dateEmission));
  const soldeDu = facturesImpayees.reduce((s, f) => s + f.totalAvecTaxes - f.montantPaye, 0);

  async function sauvegarder(e, confirmerDoublon = false) {
    e?.preventDefault();
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/clients/${client.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, telephone, courriel, adresse, ville, province, codePostal, garantieProlongee, confirmerDoublon }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.doublonPossible && window.confirm(`${data.erreur}\n\nEnregistrer quand même ?`)) {
        return sauvegarder(null, true);
      }
      setErreur(data.erreur || "Erreur.");
      return;
    }
    setModeEdition(false);
    router.refresh();
  }

  async function supprimer() {
    if (!window.confirm(`Supprimer le client "${client.nom}" ? Impossible si des bons de travail lui sont associés.`)) return;
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/clients/${client.id}`, { method: "DELETE" });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de la suppression.");
      return;
    }
    router.push("/secretaire/clients");
  }

  const soldeCredit = Math.round(client.credits.reduce((s, c) => s + c.montant, 0) * 100) / 100;
  const facturesClient = client.bons.filter((b) => b.facture);
  const totalFacture = facturesClient.reduce((s, b) => s + (b.facture.totalAvecTaxes || 0), 0);
  const contacts = [
    client.telephone && { href: `tel:${client.telephone.replace(/[^\d+]/g, "")}`, icone: "telephone", label: "Appeler" },
    client.courriel && { href: `mailto:${client.courriel}`, icone: "courriel", label: "Écrire" },
    peutRedigerLettre && { href: `/gerant/documents?destinataire=CLIENT&pour=${client.id}`, icone: "document", label: "Lettre" },
  ].filter(Boolean);

  // En-tête : chez le client, ses véhicules (à l'atelier d'abord)
  const vr = CLIENT.typeVehicules === "vr";
  const vehiculesScene = vehiculesDuClient(client.vehicules, client.bons, enChrono);
  const nbAtelier = vehiculesScene.filter((v) => v.etat).length;
  const phrase = phraseClient({ vehicules: vehiculesScene, depuis: new Date(client.creeLe), derniereVisite: client.bons[0] ? new Date(client.bons[0].creeLe) : null });
  const prenom = String(client.nom || "").trim().split(/\s+/)[0];
  const puces = [
    soldeDu > 0.005 ? `💳 ${argent(soldeDu)} à payer` : "✅ Compte à jour",
    nbAtelier > 0 && `🔧 ${nbAtelier} ${vr ? "VR" : `véhicule${nbAtelier > 1 ? "s" : ""}`} à l'atelier`,
    prochainRdv && `📅 ${QUAND_RDV.format(new Date(prochainRdv))}`,
    soldeCredit > 0.005 && `💙 ${argent(soldeCredit)} de crédit`,
    client.garantieProlongee && `🛡️ Garantie prolongée #${client.garantieProlongee}`,
  ].filter(Boolean);

  // Historique des bons, par année (le plus récent en haut)
  const annees = [];
  for (const b of client.bons) {
    const a = anneeDe(b.creeLe);
    if (annees.at(-1)?.annee !== a) annees.push({ annee: a, bons: [] });
    annees.at(-1).bons.push(b);
  }

  return (
    <div className="conteneur-page">
      <Link href="/secretaire/clients" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← Retour aux clients</Link>

      {/* En-tête : chez le client, sous le ciel du moment */}
      <div style={{ marginTop: 10, marginBottom: 14 }}>
        {visuel ? (
          <HeroRue
            visuel={visuel} titre={client.nom} phrase={phrase} puces={puces}
            badge={`👤 CLIENT${client.numero ? ` #${client.numero}` : ""}`}
            scene={<ChezLeClient vehicules={vehiculesScene} vr={vr} visuel={visuel} nom={client.nom} cle={client.id} />}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
              {contacts.filter((c) => c.icone === "telephone").map((c) => <a key={c.label} href={c.href} className="contact-ciel plein"><Icone nom={c.icone} taille={16} /> {c.label}</a>)}
              <BoutonTexto telephone={client.telephone} message={`Bonjour ${prenom}, `} clientId={client.id} className="contact-ciel" style={{}} />
              {contacts.filter((c) => c.icone !== "telephone").map((c) => <a key={c.label} href={c.href} className="contact-ciel"><Icone nom={c.icone} taille={16} /> {c.label}</a>)}
              {!modeEdition && <button type="button" className="contact-ciel" onClick={() => setModeEdition(true)}><Icone nom="crayon" taille={16} /> Modifier</button>}
            </div>
          </HeroRue>
        ) : (
          <div style={{ ...stylePanneau, fontSize: 21, fontWeight: 800 }}>{client.nom}</div>
        )}
      </div>

      {erreur && <p style={{ color: "var(--danger)", fontSize: 12, marginBottom: 10 }}>{erreur}</p>}

      {modeEdition ? (
        <div style={stylePanneau}>
          <TitrePanneau icone="crayon" titre="Modifier les coordonnées" />
          <label className="etiquette">Nom</label>
          <input value={nom} onChange={(e) => setNom(e.target.value)} className="champ" />
          <label className="etiquette">Téléphone</label>
          <input value={telephone} type="tel" onChange={(e) => setTelephone(e.target.value)} onBlur={(e) => setTelephone(formaterTelephone(e.target.value))} className="champ" />
          <label className="etiquette">Courriel</label>
          <input type="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} className="champ" />
          <label className="etiquette">Adresse</label>
          <ChampAdresse valeur={adresse} onChange={setAdresse} onChoisir={remplir.onChoisir} className="champ" />
          <label className="etiquette">Ville</label>
          <ChampVille valeur={ville} onChange={setVille} codePostal={codePostal} className="champ" />
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}>
              <label className="etiquette">Province</label>
              <SelectProvince valeur={province} onChange={setProvince} className="champ" />
            </div>
            <div style={{ width: 110 }}>
              <label className="etiquette">Code postal</label>
              <ChampCodePostal valeur={codePostal} onChange={setCodePostal} onSecteur={remplir.onSecteur} className="champ" />
            </div>
          </div>
          <label className="etiquette">Garantie prolongée — numéro de contrat</label>
          <input value={garantieProlongee} onChange={(e) => setGarantieProlongee(e.target.value)} className="champ" style={{ marginBottom: 14 }} />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button onClick={sauvegarder} disabled={enCours} className="bouton-3d" style={{ padding: 12, borderRadius: 12, fontWeight: 700, fontSize: 14 }}>
              {enCours ? "…" : "Sauvegarder"}
            </button>
            <BoutonAction icone="bloque" couleur="var(--text-muted)" onClick={() => setModeEdition(false)}>Annuler</BoutonAction>
          </div>
        </div>
      ) : (
        <>
          <div className="grille-trois" style={{ marginBottom: 24 }}>
            <CarteChiffre
              titre="Solde dû" montant={argent(soldeDu)}
              couleur={soldeDu > 0.005 ? "var(--danger)" : "var(--success)"} teinte={soldeDu > 0.005 ? "var(--danger)" : "var(--success)"}
              note={facturesImpayees.length > 0 ? `${facturesImpayees.length} facture${facturesImpayees.length > 1 ? "s" : ""} impayée${facturesImpayees.length > 1 ? "s" : ""}` : "À jour — aucune facture impayée"}
            />
            <CarteChiffre
              titre="Crédit client" montant={argent(soldeCredit)} teinte="var(--bleu)"
              couleur={soldeCredit > 0.005 ? "var(--bleu)" : "var(--text)"}
              note={soldeCredit > 0.005 ? "À appliquer ou rembourser" : "Aucun crédit disponible"}
            />
            <CarteChiffre
              titre="Facturé" montant={argent(totalFacture)} teinte="var(--accent)"
              note={`${client.bons.length} bon${client.bons.length !== 1 ? "s" : ""} · ${client.vehicules.length} véhicule${client.vehicules.length !== 1 ? "s" : ""}`}
            />
          </div>

          <div style={stylePanneau}>
            <TitrePanneau icone="personne" teinte={TEINTES.bleu} titre="Coordonnées" />
            <LigneDetail label="Numéro" valeur={client.numero} premiere />
            <LigneDetail label="Téléphone" valeur={client.telephone && <a href={`tel:${client.telephone.replace(/[^\d+]/g, "")}`} style={{ color: "inherit" }}>{client.telephone}</a>} />
            <LigneDetail label="Courriel" valeur={client.courriel && <a href={`mailto:${client.courriel}`} style={{ color: "inherit" }}>{client.courriel}</a>} />
            <LigneDetail label="Adresse" valeur={client.adresse} />
            <LigneDetail label="Ville" valeur={ligneVille(client) || null} />
          </div>

          {facturesImpayees.length > 0 && (
            <div style={stylePanneau}>
              <TitrePanneau icone="alerte" teinte={TEINTES.rouge} titre="Factures impayées" sousTitre="Touche une facture pour ouvrir son bon." />
              {facturesImpayees.map((f, i) => {
                const jours = Math.floor((Date.now() - new Date(f.dateEmission)) / JOUR_MS);
                return (
                  <Link key={f.id} href={`/bons/${f.bonId}`} style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "var(--text)", padding: "10px 2px", borderTop: i === 0 ? "none" : "1px solid var(--border)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>Facture #{f.numero}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 3 }}>
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Émise le {dateCourte(f.dateEmission)}</span>
                        {jours > 30
                          ? <Pastille couleur="var(--danger)" fond="var(--danger-fond)">Depuis {jours} j</Pastille>
                          : <Pastille couleur="var(--avertissement)" fond="var(--avertissement-fond)">Depuis {jours} j</Pastille>}
                      </div>
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 800, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{argent(f.totalAvecTaxes - f.montantPaye)}</span>
                    <Icone nom="chevron" taille={18} couleur="var(--text-muted)" />
                  </Link>
                );
              })}
            </div>
          )}

          {portail && <CartePortail client={client} portail={portail} />}

          <SectionCreditClient clientId={client.id} credits={client.credits} comptesTresorerie={comptesTresorerie} peutModifier={peutModifierCredit} peutAccorderGeste={peutAccorderGeste} />

          <DossierVehicules clientId={client.id} vehicules={client.vehicules} vr={vr} aLAtelier={Object.fromEntries(vehiculesScene.filter((v) => v.etat).map((v) => [v.id, v]))} />

          <div style={stylePanneau}>
            <TitrePanneau icone="outils" teinte={TEINTES.ambre} titre="Historique des bons" sousTitre={client.bons.length === 0 ? "Aucun bon encore." : `${client.bons.length} bon${client.bons.length !== 1 ? "s" : ""}, le plus récent en haut`} />
            {annees.map(({ annee, bons }) => {
              const facture = bons.reduce((t, b) => t + (b.facture?.totalAvecTaxes || 0), 0);
              return (
                <div key={annee} style={{ marginTop: 14 }}>
                  <TitreGroupe couleur="var(--marque, var(--accent))" droite={<span style={{ fontSize: 12.5, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{bons.length} bon{bons.length > 1 ? "s" : ""}{facture ? ` · ${argent(facture)}` : ""}</span>}>{annee}</TitreGroupe>
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
                    {bons.map((b) => {
                      const etat = etatBon(b);
                      return (
                        <Link key={b.id} href={`/bons/${b.id}`} className="ligne-bon-client" style={{ "--teinte": etat.couleur }}>
                          <TuileVehicule cle={b.vehicule?.id || b.id} vr={vr} taille={44} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                              <span style={{ fontSize: 14, fontWeight: 700 }}>Bon #{b.numero}</span>
                              <Pastille couleur={etat.couleur} fond={etat.fond}>{etat.texte}</Pastille>
                            </div>
                            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {dateCourte(b.creeLe)}{b.vehicule && ` · ${libelleVehicule(b.vehicule) || b.vehicule.plaque}`}
                            </div>
                          </div>
                          {b.facture && <span style={{ fontSize: 14, fontWeight: 800, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{argent(b.facture.totalAvecTaxes)}</span>}
                          <Icone nom="chevron" taille={18} couleur="var(--text-muted)" />
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {client.soumissions.length > 0 && (
            <div style={stylePanneau}>
              <TitrePanneau icone="document" teinte={TEINTES.vert} titre="Soumissions" sousTitre={`${client.soumissions.length} soumission${client.soumissions.length !== 1 ? "s" : ""}`} />
              {client.soumissions.map((s, i) => {
                const etat = ETATS_SOUMISSION[s.statut] || { texte: s.statut, couleur: "var(--text-muted)", fond: "var(--surface-alt)" };
                return (
                  <Link key={s.id} href={s.bonId ? `/bons/${s.bonId}` : `/secretaire/operations/soumissions/${s.id}/modifier`} style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "var(--text)", padding: "10px 2px", borderTop: i === 0 ? "none" : "1px solid var(--border)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 14, fontWeight: 700 }}>Soumission #{s.numero}</span>
                        <Pastille couleur={etat.couleur} fond={etat.fond}>{etat.texte}</Pastille>
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {dateCourte(s.creeLe)}{s.vehiculeInfo && ` · ${s.vehiculeInfo}`}
                      </div>
                    </div>
                    <Icone nom="chevron" taille={18} couleur="var(--text-muted)" />
                  </Link>
                );
              })}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 16 }}>
            <BoutonAction icone="crayon" onClick={() => setModeEdition(true)}>Modifier</BoutonAction>
            <BoutonAction icone="poubelle" couleur="var(--danger)" onClick={supprimer} disabled={enCours}>Supprimer</BoutonAction>
          </div>
        </>
      )}
    </div>
  );
}

// État d'un bon : facture payée / impayée, sinon statut du travail
function etatBon(b) {
  if (b.facture?.statut === "IMPAYEE") return { texte: "Facturé — impayé", couleur: "var(--danger)", fond: "var(--danger-fond)" };
  if (b.facture?.statut === "PAYEE") return { texte: "Facturé — payé", couleur: "var(--success)", fond: "var(--success-fond)" };
  if (b.statut === "EN_COURS") return { texte: "En cours", couleur: "var(--bleu)", fond: "var(--bleu-fond)" };
  if (b.statut === "EN_ATTENTE") return { texte: "En attente", couleur: "var(--avertissement)", fond: "var(--avertissement-fond)" };
  return { texte: STATUTS_BON[b.statut] || b.statut, couleur: "var(--text-muted)", fond: "var(--surface-alt)" };
}
