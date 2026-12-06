// Documents PDF de la copropriété (pdfkit) :
//   - recuCotisation : reçu d'un paiement des charges communes, avec le solde
//     du compte de l'unité après ce paiement ;
//   - bonCommandeTravail : bon de commande des travaux confiés à un
//     fournisseur — le contrat qu'on lui remet (travaux, endroit, date,
//     montant autorisé, conditions générales et propres au bon, signatures).
import PDFDocument from "pdfkit";
import { argentPdf } from "./format";
import { MODES_PAIEMENT, CATEGORIES_TRAVAUX, libelle, soldeUnite } from "./coproprieteCalculs";

const NOIR = "#17150f";
const GRIS = "#666666";
const MARGE = 58;
const LARGEUR = 612 - MARGE * 2;

const date = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d)).replace(/^1 /, "1er ");
const argent = (n) => argentPdf(n);
const pdfTexte = (t) => String(t ?? "").replace(/−/g, "-").replace(/→/g, "à").replace(/≈/g, "env.");

// Conditions générales de tout bon de commande remis à un fournisseur.
// donneur « le syndicat », du « du syndicat », au « au syndicat » ; lieux :
// où l'accès se coordonne ; occupants : qui est avisé 24 heures d'avance
export function conditionsBon({ donneur = "le syndicat", du = "du syndicat", au = "au syndicat", lieux = "aux parties communes et aux unités", occupants = "les copropriétaires concernés" } = {}) {
  return [
    "Le fournisseur exécute les travaux selon les règles de l'art, les codes et règlements en vigueur, et détient les licences (RBQ) et assurances (responsabilité civile) requises.",
    `Le montant autorisé ne peut être dépassé sans l'accord écrit ${du}, donné avant les travaux supplémentaires.`,
    `L'accès ${lieux} se coordonne avec ${donneur} ; ${occupants} sont avisés au moins 24 heures à l'avance, sauf urgence.`,
    "Les lieux sont laissés propres ; les rebuts et matériaux restants sont enlevés par le fournisseur.",
    `La facture rappelle le numéro de ce bon de commande et est adressée ${au}. Elle est payée après la fin des travaux, sur réception.`,
    "Les travaux et les matériaux sont garantis selon la loi et les garanties du fabricant ; le fournisseur corrige sans frais toute malfaçon signalée pendant la garantie.",
  ];
}
export const CONDITIONS_BON = conditionsBon();

function nouveauDoc(titreDoc) {
  const doc = new PDFDocument({ size: "LETTER", margin: MARGE, bufferPages: true, info: { Title: titreDoc, Producer: "Gestion de copropriété" } });
  const morceaux = [];
  const fini = new Promise((resolve, reject) => {
    doc.on("data", (m) => morceaux.push(m));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);
  });
  return { doc, fini };
}

// Le syndicat (l'entreprise) à gauche, le lieu et la date à droite
function enTete(doc, entreprise, le) {
  doc.fillColor(NOIR).font("Helvetica-Bold").fontSize(12).text(pdfTexte(entreprise.nomEntreprise), MARGE, MARGE, { width: 300 });
  doc.font("Helvetica").fontSize(9).fillColor(GRIS);
  const ville = [entreprise.ville, entreprise.province, entreprise.codePostal].filter(Boolean).join(" ");
  for (const l of [entreprise.adresseLigne1, ville || entreprise.adresseLigne2, entreprise.telephone, entreprise.courriel]) if (l) doc.text(pdfTexte(l), { width: 300 });
  const bas = doc.y;
  doc.fillColor(NOIR).fontSize(10).text(pdfTexte(`${entreprise.ville ? `${entreprise.ville}, le ` : "Le "}${date(le)}`), MARGE + 300, MARGE, { width: LARGEUR - 300, align: "right" });
  doc.y = Math.max(bas, doc.y) + 22;
  doc.x = MARGE;
}

function titre(doc, texte, sousTitre) {
  doc.font("Helvetica-Bold").fontSize(15).fillColor(NOIR).text(pdfTexte(texte), MARGE, doc.y, { width: LARGEUR });
  if (sousTitre) doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(pdfTexte(sousTitre));
  doc.moveDown(1);
}

function intertitre(doc, texte) {
  if (doc.y > 660) doc.addPage();
  doc.moveDown(0.4);
  doc.font("Helvetica-Bold").fontSize(9).fillColor(GRIS).text(pdfTexte(texte.toUpperCase()), MARGE, doc.y, { width: LARGEUR, characterSpacing: 0.5 });
  doc.moveDown(0.3);
}

// Tableau à deux colonnes : [libellé, valeur] (les valeurs vides sont sautées)
function lignes(doc, paires, { largeurLibelle = 190 } = {}) {
  for (const [l, v] of paires) {
    if (v == null || v === "") continue;
    if (doc.y > 700) doc.addPage();
    const y = doc.y;
    doc.font("Helvetica").fontSize(10).fillColor(GRIS).text(pdfTexte(l), MARGE, y, { width: largeurLibelle });
    const h1 = doc.y;
    doc.font("Helvetica-Bold").fillColor(NOIR).text(pdfTexte(v), MARGE + largeurLibelle, y, { width: LARGEUR - largeurLibelle });
    doc.y = Math.max(h1, doc.y) + 3;
  }
  doc.x = MARGE;
  doc.moveDown(0.6);
}

function paragraphe(doc, texte, { taille = 10, couleur = NOIR } = {}) {
  doc.font("Helvetica").fontSize(taille).fillColor(couleur).text(pdfTexte(texte), MARGE, doc.y, { width: LARGEUR, lineGap: 2 });
  doc.moveDown(0.5);
}

// Lignes de signature côte à côte : [[libellé, nom], …]
function signatures(doc, cases) {
  if (doc.y > 620) doc.addPage();
  doc.moveDown(2);
  const y = doc.y + 30;
  const largeur = Math.min(240, (LARGEUR - 30 * (cases.length - 1)) / cases.length);
  cases.forEach(([libelleCase, nom], i) => {
    const x = MARGE + i * (largeur + 30);
    doc.strokeColor(NOIR).lineWidth(0.6).moveTo(x, y).lineTo(x + largeur, y).stroke();
    doc.font("Helvetica-Bold").fontSize(9).fillColor(NOIR).text(pdfTexte(libelleCase), x, y + 4, { width: largeur });
    if (nom) doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(pdfTexte(nom), x, doc.y, { width: largeur });
    doc.font("Helvetica").fontSize(9).fillColor(GRIS).text("Date : ____________________", x, doc.y + 6, { width: largeur });
  });
  doc.x = MARGE;
  doc.moveDown(1);
}

function piedPage(doc, texte) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const bas = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const page = range.count > 1 ? ` — page ${i - range.start + 1} de ${range.count}` : "";
    doc.font("Helvetica").fontSize(7.5).fillColor(GRIS).text(pdfTexte(`${texte}${page}`), MARGE, 792 - 36, { width: LARGEUR, align: "center" });
    doc.page.margins.bottom = bas;
  }
}

const adresseBatiment = (b) => (b ? [b.adresse, [b.ville, b.province, b.codePostal].filter(Boolean).join(" ")].filter(Boolean).join(", ") : "");

// N° du reçu d'un paiement : « R-2026-AB12CD »
export const numeroRecu = (p) => `R-${new Date(p.date).getUTCFullYear()}-${p.id.slice(-6).toUpperCase()}`;

// Reçu d'un paiement des charges communes.
// unite : { numero, batiment, proprietes: [{ coproprietaire: { nom } }], charges, paiements }
// paiement : { id, date, montant, mode, reference, note, creeLe }
export async function recuCotisation(unite, entreprise, paiement) {
  const { doc, fini } = nouveauDoc(`Reçu ${numeroRecu(paiement)}`);
  enTete(doc, entreprise, paiement.date);
  titre(doc, "Reçu — charges communes", `Reçu n° ${numeroRecu(paiement)}`);
  // Solde du compte de l'unité après ce paiement (charges datées jusqu'au
  // paiement, paiements reçus avant ou en même temps)
  const jusquA = (x) => new Date(x.date) <= new Date(paiement.date);
  const anterieur = (p) => new Date(p.date) < new Date(paiement.date) || (jusquA(p) && new Date(p.creeLe) <= new Date(paiement.creeLe));
  const solde = soldeUnite({ charges: unite.charges.filter(jusquA), paiements: unite.paiements.filter(anterieur) });
  const proprietaires = unite.proprietes.map((p) => p.coproprietaire.nom).join(", ");
  lignes(doc, [
    ["Reçu de", proprietaires || `Propriétaire de l'unité ${unite.numero}`],
    ["Pour l'unité", `${unite.numero}${unite.batiment?.nom ? ` — ${unite.batiment.nom}` : ""}`],
    ["Adresse", adresseBatiment(unite.batiment)],
    ["Montant reçu", argent(paiement.montant)],
    ["Date du paiement", date(paiement.date)],
    ["Mode de paiement", paiement.mode ? libelle(MODES_PAIEMENT, paiement.mode) : null],
    ["Référence", paiement.reference],
    ["Note", paiement.note],
    ["Solde du compte après ce paiement", solde > 0.005 ? `${argent(solde)} dû` : solde < -0.005 ? `${argent(-solde)} payé d'avance` : "0,00 $ — compte à jour"],
  ], { largeurLibelle: 210 });
  signatures(doc, [["Reçu par", entreprise.personneResponsable ? `${entreprise.personneResponsable}, pour ${entreprise.nomEntreprise}` : entreprise.nomEntreprise]]);
  piedPage(doc, `${entreprise.nomEntreprise} — reçu à conserver`);
  doc.end();
  return fini;
}

// Bon de commande (contrat) remis à un fournisseur — commun à la
// Copropriété (bonCommandeTravail) et à l'Immobilier (réparations).
// b : { numero, titre, categorie (libellé), endroit, datePrevue, demande
// (texte), description, coutEstime, paiement (texte), conditions,
// fournisseur { nom, adresse, ville, province, codePostal, telephone,
// courriel }, signataire « Pour le syndicat », et donneur, du, au, lieux,
// occupants des conditions (conditionsBon) }
export async function bonCommandePdf(b, entreprise, le = new Date()) {
  const { doc, fini } = nouveauDoc(`Bon de commande ${b.numero}`);
  enTete(doc, entreprise, le);
  titre(doc, `Bon de commande ${b.numero}`, "Contrat de travaux — à signer et à retourner avant le début des travaux");

  intertitre(doc, "Les parties");
  const f = b.fournisseur || {};
  const villeF = [f.ville, f.province, f.codePostal].filter(Boolean).join(" ");
  lignes(doc, [
    ["Donneur d'ouvrage", entreprise.nomEntreprise],
    ["Représenté par", entreprise.personneResponsable],
    ["Fournisseur (entrepreneur)", f.nom || "À préciser"],
    ["Adresse du fournisseur", [f.adresse, villeF].filter(Boolean).join(", ")],
    ["Téléphone", f.telephone],
    ["Courriel", f.courriel],
  ]);

  intertitre(doc, "Les travaux");
  lignes(doc, [
    ["Travaux", b.titre],
    ["Catégorie", b.categorie],
    ["Endroit", b.endroit],
    ["Date prévue", b.datePrevue ? date(b.datePrevue) : `À convenir avec ${b.donneur || "le syndicat"}`],
    ["Demande d'origine", b.demande],
  ]);
  if (b.description) paragraphe(doc, b.description);

  intertitre(doc, "Prix");
  lignes(doc, [
    ["Montant autorisé", b.coutEstime != null ? `${argent(b.coutEstime)}, taxes en sus` : "Selon la soumission du fournisseur, à approuver avant les travaux"],
    ["Paiement", b.paiement],
  ]);

  intertitre(doc, "Conditions");
  conditionsBon(b).forEach((c, i) => paragraphe(doc, `${i + 1}. ${c}`, { taille: 9.5 }));
  if (b.conditions?.trim()) {
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(NOIR).text("Conditions propres à ce bon", MARGE, doc.y, { width: LARGEUR });
    doc.moveDown(0.2);
    paragraphe(doc, b.conditions.trim(), { taille: 9.5 });
  }

  signatures(doc, [
    [b.signataire || "Pour le syndicat", entreprise.personneResponsable || entreprise.nomEntreprise],
    ["Pour le fournisseur", f.nom || ""],
  ]);
  piedPage(doc, `${entreprise.nomEntreprise} — bon de commande ${b.numero}`);
  doc.end();
  return fini;
}

// Bon de commande d'un bon de travail de la copropriété.
// t : TravailCopro avec fournisseur, batiment (adresse), unite, demande
export function bonCommandeTravail(t, entreprise, le = new Date()) {
  const endroit = [t.batiment?.nom, adresseBatiment(t.batiment), t.unite ? `unité ${t.unite.numero}` : null, t.emplacement].filter(Boolean).join(" — ");
  return bonCommandePdf({
    numero: t.numero, titre: t.titre, description: t.description, datePrevue: t.datePrevue, coutEstime: t.coutEstime, conditions: t.conditions, fournisseur: t.fournisseur,
    categorie: t.categorie ? libelle(CATEGORIES_TRAVAUX, t.categorie) : null,
    endroit: endroit || "Parties communes",
    demande: t.demande ? `${t.demande.numero} — ${t.demande.titre}` : null,
    paiement: t.fondsPrevoyance ? "Par le syndicat, à même le fonds de prévoyance, sur réception de la facture" : "Par le syndicat, sur réception de la facture",
  }, entreprise, le);
}
