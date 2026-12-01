// PDF de la liste des commandes de pièces (/api/commandes-fournisseurs/pdf) :
// les commandes de la vue choisie à l'écran (en cours, reçues, annulées ou
// toutes, sous-filtre et recherche compris), groupées par état — reçues en
// partie, en route, à passer, reçues, annulées —, chacune avec son
// fournisseur, sa date, ses pièces reçues sur commandées et son total avant
// taxes ; sous-total par état et total de la liste. Les commandes à relancer
// sont marquées. Retourne un Buffer.
const PDFDocument = require("pdfkit");
const { argentPdf } = require("./format");
const {
  VUES_COMMANDES, FILTRES_EN_COURS, totalCommande, piecesCommandees, piecesRecues, aRelancer,
} = require("./commandesVisuel");

const NOIR = "#17150f";
const GRIS = "#666666";
const GRIS_CLAIR = "#999999";
const ORANGE = "#c4541c";
const MARGE = 50;
const LARGEUR_UTILE = 612 - MARGE * 2; // LETTER
const BAS_PAGE = 720;

const COLONNES = [
  { cle: "numero", label: "Commande", largeur: 70, align: "left" },
  { cle: "fournisseur", label: "Fournisseur", largeur: 150, align: "left" },
  { cle: "date", label: "Date", largeur: 95, align: "left" },
  { cle: "pieces", label: "Pièces", largeur: 80, align: "right" },
  { cle: "total", label: "Total avant taxes", largeur: 117, align: "right" },
];
const ORDRE_ETATS = ["RECUE_PARTIELLE", "ENVOYEE", "BROUILLON", "RECUE", "ANNULEE"];
const TITRES_ETATS = { RECUE_PARTIELLE: "Reçues en partie", ENVOYEE: "En route", BROUILLON: "À passer (brouillons)", RECUE: "Reçues", ANNULEE: "Annulées" };

const dateFr = (d) => new Date(d).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" });
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function xColonne(i) {
  let x = MARGE;
  for (let k = 0; k < i; k++) x += COLONNES[k].largeur;
  return x;
}

function enTeteTableau(doc) {
  const y = doc.y;
  doc.fontSize(8.5).font("Helvetica-Bold").fillColor(GRIS_CLAIR);
  COLONNES.forEach((c, i) => doc.text(c.label.toUpperCase(), xColonne(i), y, { width: c.largeur - 4, align: c.align }));
  doc.moveDown(0.5);
  doc.strokeColor(NOIR).lineWidth(0.75).moveTo(MARGE, doc.y).lineTo(MARGE + LARGEUR_UTILE, doc.y).stroke();
  doc.moveDown(0.4);
}

// Nouvelle page au besoin, avec les en-têtes du tableau
function place(doc, hauteur) {
  if (doc.y + hauteur <= BAS_PAGE) return;
  doc.addPage();
  enTeteTableau(doc);
}

/**
 * commandes : déjà filtrées et triées (filtrerCommandes), avec fournisseur
 * et lignes ; options : { vue, etat, recherche, nomEntreprise, maintenant }
 */
function genererPdfListeCommandes(commandes, { vue = "encours", etat = "", recherche = "", nomEntreprise = "", maintenant = new Date() } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: MARGE, bufferPages: true });
    const morceaux = [];
    doc.on("data", (c) => morceaux.push(c));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);

    const total = commandes.reduce((s, c) => s + totalCommande(c), 0);
    const filtres = [
      VUES_COMMANDES[vue]?.libelle || "Toutes",
      etat && FILTRES_EN_COURS[etat]?.court,
      recherche && `recherche « ${recherche} »`,
    ].filter(Boolean).join(" · ");

    doc.fillColor(NOIR).fontSize(18).font("Helvetica-Bold").text(nomEntreprise || "Commandes de pièces", MARGE, MARGE);
    doc.fontSize(13).font("Helvetica-Bold").text("Commandes de pièces", MARGE, doc.y + 4);
    doc.fontSize(9).font("Helvetica").fillColor(GRIS)
      .text(`Au ${dateFr(maintenant)} — ${filtres} — ${pluriel(commandes.length, "commande")}, ${argentPdf(total)} avant taxes`, MARGE, doc.y + 2);
    doc.moveDown(1);
    enTeteTableau(doc);

    for (const cleEtat of ORDRE_ETATS) {
      const groupe = commandes.filter((c) => c.statut === cleEtat);
      if (!groupe.length) continue;
      const sousTotal = groupe.reduce((s, c) => s + totalCommande(c), 0);
      place(doc, 40);
      doc.moveDown(0.3);
      doc.fontSize(10).font("Helvetica-Bold").fillColor(NOIR)
        .text(`${TITRES_ETATS[cleEtat]} (${groupe.length})`, MARGE, doc.y, { continued: false });
      doc.moveDown(0.3);

      for (const c of groupe) {
        place(doc, 28);
        const relancer = aRelancer(c, maintenant);
        const commandees = piecesCommandees(c);
        const recues = piecesRecues(c);
        const quand = c.statut === "BROUILLON" ? `créée ${dateFr(c.creeLe)}` : c.dateEnvoi ? `passée ${dateFr(c.dateEnvoi)}` : `créée ${dateFr(c.creeLe)}`;
        const valeurs = {
          numero: c.numero,
          fournisseur: c.fournisseur?.nom || "—",
          date: quand,
          pieces: c.statut === "RECUE_PARTIELLE" || c.statut === "RECUE" ? `${recues} / ${commandees}` : String(commandees),
          total: argentPdf(totalCommande(c)),
        };
        const y = doc.y;
        doc.fontSize(9).font("Helvetica").fillColor(NOIR);
        COLONNES.forEach((col, i) => doc.text(valeurs[col.cle], xColonne(i), y, { width: col.largeur - 4, align: col.align, lineBreak: false, ellipsis: true }));
        doc.y = y;
        doc.moveDown(1);
        if (relancer || c.note) {
          doc.fontSize(8).font("Helvetica-Oblique").fillColor(relancer ? ORANGE : GRIS)
            .text([relancer && "À relancer chez le fournisseur", c.note].filter(Boolean).join(" — "), xColonne(1), doc.y - 2, { width: LARGEUR_UTILE - COLONNES[0].largeur });
          doc.moveDown(0.7);
        }
      }
      place(doc, 20);
      doc.fontSize(9).font("Helvetica-Bold").fillColor(GRIS)
        .text(`Sous-total ${TITRES_ETATS[cleEtat].toLowerCase()} : ${argentPdf(sousTotal)}`, MARGE, doc.y, { width: LARGEUR_UTILE, align: "right" });
      doc.moveDown(0.6);
    }

    if (!commandes.length) {
      doc.font("Helvetica-Oblique").fontSize(10).fillColor(GRIS_CLAIR).text("Aucune commande dans cette liste.", MARGE, doc.y);
    } else {
      place(doc, 30);
      doc.strokeColor(NOIR).lineWidth(0.75).moveTo(MARGE, doc.y).lineTo(MARGE + LARGEUR_UTILE, doc.y).stroke();
      doc.moveDown(0.4);
      doc.fontSize(11).font("Helvetica-Bold").fillColor(NOIR)
        .text(`Total : ${argentPdf(total)} avant taxes`, MARGE, doc.y, { width: LARGEUR_UTILE, align: "right" });
    }

    // Pied de page : numéros de page
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      const bas = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // sous la marge sans ouvrir de page
      doc.fontSize(8).font("Helvetica").fillColor(GRIS_CLAIR)
        .text(`${nomEntreprise ? `${nomEntreprise} — ` : ""}Commandes de pièces au ${dateFr(maintenant)} — page ${i + 1} / ${pages.count}`, MARGE, 760, { width: LARGEUR_UTILE, align: "right", lineBreak: false });
      doc.page.margins.bottom = bas;
    }
    doc.end();
  });
}

module.exports = { genererPdfListeCommandes };
