// Icônes dessinées au trait, et le K de kontrolshop (mêmes formes que
// app/components/LogoKontrolshop.js)
const t = (d) => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
export const IC = {
  recherche: t('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  guide: t('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M8 10h13M8 14.5h13M14 10v4.5"/>'),
  films: t('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.7h4M3 14.3h4M17 9.7h4M17 14.3h4"/>'),
  series: t('<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M6 5h12M8.500 2.500h7"/>'),
  reglages: t('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  etoile: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/></svg>',
  etoileVide: t('<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>'),
  revoir: t('<path d="M4 12a8 8 0 1 0 2.600-5.900"/><path d="M4 4v4.500h4.500M12 8v4.300l3 1.700"/>'),
  cloche: t('<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7zM10 20.500h4"/>'),
  lecture: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.500v15l12.500-7.500z"/></svg>',
  pause: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.200" height="14" rx="1"/><rect x="13.800" y="5" width="4.200" height="14" rx="1"/></svg>',
  audio: t('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18.200 6.500a8 8 0 0 1 0 11"/>'),
  texte: t('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 14.500h4M13.500 14.500H17M7 11h10"/>'),
  image: t('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 12h10M9.500 9.500L7 12l2.500 2.500M14.500 9.500L17 12l-2.500 2.500"/>'),
  debut: t('<path d="M6 5v14M19 5.500v13L9.500 12z"/>'),
  coche: t('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
  deplacer: t('<path d="M12 4v16M8 7.500L12 3.500l4 4M8 16.500l4 4 4-4"/>'),
  masquer: t('<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM4.500 19.500l15-15"/>'),
  suivre: t('<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 3.500h8M12 11v6M9 14h6"/>'),
  trier: t('<path d="M4 7h16M4 12h11M4 17h6"/>'),
  plus: t('<path d="M12 5v14M5 12h14"/>'),
};
export const K = '<svg class="k" viewBox="478 240 240 292" aria-hidden="true"><path d="M632 254A162 162 0 0 1 632 520" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="7" stroke-linecap="round" stroke-dasharray="5 15"/><rect x="493" y="267" width="47" height="240" rx="4" fill="currentColor"/><path d="M551 409l25-26 110 104-32 31z" fill="currentColor"/><path class="aiguille" d="M560 370L660 286" stroke-width="22" stroke-linecap="round"/><circle class="aiguille" cx="540" cy="387" r="17.500" fill="none" stroke-width="17"/></svg>';
export const MARQUE = '<span class="marque">' + K + '<span><b>kontrol</b>shop <i>tv</i></span></span>';
