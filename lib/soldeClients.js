// Comptes clients à recevoir, d'après une somme (Prisma _sum) sur les
// factures impayées : le total des factures moins ce qui est déjà payé — une
// facture payée en partie reste « Impayée », mais seul son solde est dû. Les
// factures de retour (négatives, à remettre au client) viennent en
// diminution, comme au compte 1100 du grand livre.
//
//   const r = await prisma.facture.aggregate({ where: { statut: "IMPAYEE" }, _sum: SOMMES_SOLDE_CLIENTS });
//   soldeClients(r._sum)
const SOMMES_SOLDE_CLIENTS = { totalAvecTaxes: true, montantPaye: true };

function soldeClients(sommes) {
  return Math.round(((sommes?.totalAvecTaxes || 0) - (sommes?.montantPaye || 0)) * 100) / 100;
}

module.exports = { SOMMES_SOLDE_CLIENTS, soldeClients };
