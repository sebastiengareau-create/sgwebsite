// PDF du barème de l'atelier (/api/bareme-temps/pdf) : les types de travaux
// appris des poinçons (typesDeTravaux, lib/baremeTemps.js), recherche
// comprise — le travail, combien de fois, le temps habituel (médiane des 30
// dernières fois), la fourchette, le temps proposé à la soumission et la
// dernière fois. Retourne un Buffer.
const PDFDocument = require("pdfkit");
const { heuresLisibles, fourchetteLisible, MIN_TRAVAUX } = require("./baremeTemps");

const NOIR = "#17150f";
const GRIS = "#666666";
const GRIS_CLAIR = "#999999";
const FOND = "#f4f1ea";
const MARGE = 50;
const LARGEUR_UTILE = 612 - MARGE * 2; // LETTER
const BAS_PAGE = 720;

const COLONNES = [
  { cle: "travail", label: "Travail", largeur: 186, align: "left" },
  { cle: "fois", label: "Fois", largeur: 36, align: "right" },
  { cle: "habituel", label: "Habituel", largeur: 70, align: "right" },
  { cle: "fourchette", label: "Fourchette", largeur: 92, align: "right" },
  { cle: "propose", label: "Proposé", largeur: 56, align: "right" },
  { cle: "dernier", label: "Dernière fois", largeur: 72, align: "right" },
];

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

/**
 * types : typesDeTravaux(…) (filtrés par la recherche au besoin) ;
 * options : { nbTravaux, recherche, nomEntreprise, maintenant }
 */
function genererPdfBareme(types, { nbTravaux = 0, recherche = "", nomEntreprise = "", maintenant = new Date() } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: MARGE, bufferPages: true });
    const morceaux = [];
    doc.on("data", (c) => morceaux.push(c));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);

    doc.fillColor(NOIR).fontSize(18).font("Helvetica-Bold").text(nomEntreprise || "L'atelier", MARGE, MARGE);
    doc.fontSize(13).font("Helvetica-Bold").text("Barème de l'atelier", MARGE, doc.y + 4);
    doc.fontSize(9).font("Helvetica").fillColor(GRIS)
      .text(`Au ${dateFr(maintenant)} — ${pluriel(types.length, "type")} de travaux appris de ${pluriel(nbTravaux, "tâche")} facturée${nbTravaux > 1 ? "s" : ""} depuis deux ans${recherche ? ` — recherche « ${recherche} »` : ""}`, MARGE, doc.y + 2);
    doc.moveDown(0.8);

    // D'où viennent ces temps
    const yEncadre = doc.y;
    const explication = "Ces temps viennent des poinçons de l'équipe, pas d'un guide : c'est le temps que l'atelier prend vraiment. "
      + "Le temps habituel est la médiane des 30 dernières fois ; la fourchette va du quart le plus rapide au quart le plus lent ; "
      + `le temps proposé à la soumission est arrondi au quart d'heure. Un travail paraît dès qu'il a été fait ${MIN_TRAVAUX} fois.`;
    doc.fontSize(8.5).font("Helvetica");
    const hauteur = doc.heightOfString(explication, { width: LARGEUR_UTILE - 16 }) + 12;
    doc.rect(MARGE, yEncadre, LARGEUR_UTILE, hauteur).fill(FOND);
    doc.fillColor(GRIS).text(explication, MARGE + 8, yEncadre + 6, { width: LARGEUR_UTILE - 16 });
    doc.y = yEncadre + hauteur;
    doc.moveDown(1);
    enTeteTableau(doc);

    types.forEach((t, k) => {
      doc.fontSize(9.5).font("Helvetica-Bold");
      const hTravail = doc.heightOfString(t.libelle, { width: COLONNES[0].largeur - 4 });
      const hauteurLigne = hTravail + (t.variantes > 1 ? 11 : 0) + 8;
      if (doc.y + hauteurLigne > BAS_PAGE) { doc.addPage(); enTeteTableau(doc); }
      const y = doc.y;
      if (k % 2 === 1) doc.rect(MARGE - 4, y - 3, LARGEUR_UTILE + 8, hauteurLigne).fill("#faf8f3");
      doc.fillColor(NOIR).fontSize(9.5).font("Helvetica-Bold").text(t.libelle, xColonne(0), y, { width: COLONNES[0].largeur - 4 });
      if (t.variantes > 1) doc.fontSize(7.5).font("Helvetica").fillColor(GRIS_CLAIR).text(`écrit de ${t.variantes} façons`, xColonne(0), y + hTravail + 1, { width: COLONNES[0].largeur - 4 });
      const valeurs = {
        fois: String(t.n),
        habituel: heuresLisibles(t.mediane),
        fourchette: fourchetteLisible(t.bas, t.haut),
        propose: `${String(t.propose).replace(".", ",")} h`,
        dernier: t.dernier ? dateFr(t.dernier) : "—",
      };
      COLONNES.slice(1).forEach((col, i) => {
        doc.fontSize(9.5).font(col.cle === "habituel" ? "Helvetica-Bold" : "Helvetica").fillColor(NOIR)
          .text(valeurs[col.cle], xColonne(i + 1), y, { width: col.largeur - 4, align: col.align, lineBreak: false });
      });
      doc.y = y + hauteurLigne;
    });

    if (!types.length) {
      doc.font("Helvetica-Oblique").fontSize(10).fillColor(GRIS_CLAIR)
        .text(recherche ? "Aucun travail ne correspond à cette recherche." : `Le barème se remplit tout seul : un travail y paraît dès qu'il a été fait ${MIN_TRAVAUX} fois sur des bons facturés.`, MARGE, doc.y);
    }

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      const bas = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // sous la marge sans ouvrir de page
      doc.fontSize(8).font("Helvetica").fillColor(GRIS_CLAIR)
        .text(`${nomEntreprise ? `${nomEntreprise} — ` : ""}Barème de l'atelier au ${dateFr(maintenant)} — page ${i + 1} / ${pages.count}`, MARGE, 760, { width: LARGEUR_UTILE, align: "right", lineBreak: false });
      doc.page.margins.bottom = bas;
    }
    doc.end();
  });
}

module.exports = { genererPdfBareme };
