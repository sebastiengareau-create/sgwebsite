"use client";

// Fiche d'un kit (lib/kits.js) : sur les tablettes, ses pièces ; à droite, son
// prix, ce qu'il coûte et combien le stock permet d'en faire ; à gauche, son
// contenu, ses ventes sur les bons et ses changements.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { argent, nombre } from "@/lib/format";
import { coutantKit, kitsDisponibles } from "@/lib/kits";
import { arrondirQte, formaterQte } from "@/lib/quantites";
import CarteBarres from "../../../components/CarteBarres";
import { Cote, Fiche, Rang } from "../../../components/CadrePage";
import { Details, Icone, Section, dateCourte, dateHeure, envoyer, useAgir } from "../../../components/PiecesPage";
import FormulaireKit from "../FormulaireKit";
import { ImagePiece } from "../VisuelPiece";

const PAGE = "/secretaire/inventaire", BLEU = "#2563a8", VERT = "#2f8f4f", ROUGE = "#c0392b", GRIS = "#6b7280";

export default function KitDetailClient({ kit, pieces, categories, coutHoraireDefaut }) {
  const router = useRouter(), { agir, occupe, message, setMessage } = useAgir();
  const [edition, setEdition] = useState(false);
  const cout = coutantKit(kit.composantsKit), possibles = kitsDisponibles(kit.composantsKit), marge = kit.prix - cout.total, pourcent = kit.prix > 0 ? `${nombre((marge / kit.prix) * 100, 0)} % du prix` : "sans prix de vente";
  const contenu = kit.composantsKit.filter((c) => c.pieceId), manque = kit.actif && possibles === 0, manquantes = contenu.filter((c) => arrondirQte(c.piece.qte) < arrondirQte(c.qte)), couleur = !kit.actif ? GRIS : manque ? ROUGE : VERT;
  const vendus = kit.utilisee.reduce((s, u) => s + u.qte, 0), nomCategorie = categories.find((c) => c.code === kit.categorie)?.nom || kit.categorie, api = `/api/inventaire/${kit.id}`;
  const basculer = () => window.confirm(kit.actif ? `Désactiver le kit « ${kit.nom} » ? Il n'apparaîtra plus dans les choix des bons ; son historique reste.` : `Réactiver le kit « ${kit.nom} » ?`) && agir("actif", () => envoyer(api, "PATCH", { actif: !kit.actif }), kit.actif ? "Kit désactivé." : "Kit réactivé.");
  const supprimer = async () => { if (window.confirm(`Supprimer le kit « ${kit.nom} » ? Ses pièces restent dans l'inventaire.`) && await agir("suppr", () => envoyer(api, "DELETE"))) router.push(PAGE); };

  return (
    <Fiche retour={[PAGE, "Inventaire"]} message={message}
      bandeau={{ decor: "inventaire", titre: kit.nom, phrase: !kit.actif ? "Ce kit est désactivé : il n'est plus offert sur les bons." : manque ? `Il manque ${manquantes.map((c) => c.piece.nom).slice(0, 2).join(" et ")} pour en faire un.` : possibles === null ? "Un kit de main-d'œuvre, sans pièce." : `Le stock permet d'en faire ${possibles}.`,
        papiers: contenu.slice(0, 3).map((c) => ({ id: c.id, href: `${PAGE}/${c.pieceId}`, genre: "etiquette", entete: c.piece.numero, numero: c.piece.emplacement, nom: c.piece.nom, pied: [`${formaterQte(c.piece.qte)} en stock`, `${formaterQte(c.qte)} par kit`], texte: `${c.piece.nom}, ${formaterQte(c.piece.qte)} en stock` })) }}
      boutons={!edition && <button type="button" className="bouton-bandeau" onClick={() => { setMessage(null); setEdition(true); }}><Icone nom="crayon" taille={16} /><span>Modifier</span></button>}
      cartes={<>
        <CarteBarres icone="boite" teinte={couleur} titre="Kits possibles" valeur={possibles === null ? "Toujours" : nombre(possibles, 0)} note={possibles === null ? "aucune pièce dedans" : "avec le stock actuel"} barres={[]} />
        <CarteBarres icone="etiquette" teinte={BLEU} titre="Prix de vente" valeur={argent(kit.prix)} note={`coûtant ${argent(cout.total)}`} barres={[]} />
        <CarteBarres icone="tendance" teinte={marge >= 0 ? VERT : ROUGE} titre="Marge" valeur={argent(marge)} note={pourcent} barres={[]} />
        <CarteBarres icone="presse" teinte={BLEU} titre="Vendus" valeur={formaterQte(vendus)} note={kit.utilisee.length ? `sur ${pluriel(kit.utilisee.length, "bon")}` : "aucun encore"} barres={[]} />
      </>}
      cote={(
        <Cote titre={kit.numero} sous={nomCategorie} couleur={couleur} badge={<span className="abo-etat" style={{ "--c": couleur }}>{!kit.actif ? "Désactivé" : manque ? "Il en manque" : "Offert"}</span>}>
          <div className="corps">
            {manquantes.length > 0 && <section><p className="abo-refus"><Icone nom="alerte" taille={16} /><span>{manquantes.map((c) => `${c.piece.nom} : ${formaterQte(c.piece.qte)} en stock, il en faut ${formaterQte(c.qte)}`).join(". ")}.</span></p></section>}
            <section><Details paires={[["Pièces", argent(cout.pieces)], ["Main-d'œuvre", cout.mainOeuvre > 0 && argent(cout.mainOeuvre)], ["Coûtant", argent(cout.total)], ["Prix de vente", argent(kit.prix)], ["Marge", <b key="m" style={{ color: marge < 0 ? "var(--danger)" : undefined }}>{argent(marge)}</b>]]} /></section>
            <section><p className="doux">Sur un bon, la main-d&apos;œuvre est comprise dans le prix : les heures poinçonnées ne sont pas facturées en plus.</p></section>
          </div>
          <div className="pied"><button type="button" className="bon-bouton grand" onClick={() => setEdition(true)}>Modifier le kit</button><button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={basculer}>{kit.actif ? "Désactiver" : "Réactiver"}</button></div>
        </Cote>
      )}
      formulaire={edition && <FormulaireKit {...{ kit, pieces, categories, coutHoraireDefaut }} onEnregistre={() => { setEdition(false); setMessage({ texte: "Kit enregistré." }); router.refresh(); }} onAnnuler={() => setEdition(false)} />}
      compte={<><p>Il ne sert plus ? Ses pièces restent dans l&apos;inventaire.</p><button type="button" className="bon-bouton danger" disabled={!!occupe} onClick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer ce kit</button></>}>
      <Section icone="liste" titre="Ce qu'il contient">
        <div className="abo-rangs">{kit.composantsKit.map((c) => {
          if (!c.pieceId) return <Rang key={c.id} icone="horloge" couleur={BLEU} titre={c.description || "Main-d'œuvre"} sous={`${formaterQte(c.qte)} h à ${argent(c.coutHoraire || 0)}`} montant={argent(c.qte * (c.coutHoraire || 0))} />;
          const court = arrondirQte(c.piece.qte) < arrondirQte(c.qte);
          return <Rang key={c.id} href={`${PAGE}/${c.pieceId}`} image={<span className="im photo"><ImagePiece piece={c.piece} nomCategorie={categories.find((x) => x.code === c.piece.categorie)?.nom} taille={40} /></span>} titre={`${formaterQte(c.qte)} × ${c.piece.nom}`} sous={`${c.piece.numero}${c.piece.actif ? "" : ", désactivée"}`} etat={`${formaterQte(c.piece.qte)} en stock`} etatCouleur={court ? ROUGE : VERT} montant={argent(c.qte * c.piece.coutant)} />;
        })}</div>
      </Section>
      <Section icone="presse" titre="Ses ventes" sous={kit.utilisee.length ? undefined : "Il n'a pas encore été ajouté à un bon."}>
        {kit.utilisee.length > 0 && <div className="abo-rangs">{kit.utilisee.map((u) => <Rang key={u.id} href={`/bons/${u.probleme.bon.id}`} icone="presse" couleur={BLEU} titre={u.probleme.bon.client.nom} sous={`Bon ${u.probleme.bon.numero}, ${dateCourte(u.probleme.bon.creeLe)}`} montant={argent(u.qte * u.prix)} montantSous={u.qte === 1 ? undefined : `${formaterQte(u.qte)} × ${argent(u.prix)}`} />)}</div>}
      </Section>
      {kit.historique.length > 0 && <Section icone="horloge" titre="Ses changements"><div className="abo-rangs">{kit.historique.map((h) => <Rang key={h.id} icone="crayon" couleur={GRIS} titre={h.champ} sous={[h.ancienneValeur && `avant : ${h.ancienneValeur}`, `maintenant : ${h.nouvelleValeur || "vide"}`].filter(Boolean).join(", ")} montantSous={`${dateHeure(h.modifieLe)}${h.modifiePar ? `, ${h.modifiePar}` : ""}`} />)}</div></Section>}
    </Fiche>
  );
}
