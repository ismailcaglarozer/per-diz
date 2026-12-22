/* Taş çizimi: rakamlar ve harfler yazı tipine bağlı kalmasın diye çizgiyle tanımlı. */
(function (kok, kur) {
  if (typeof module === 'object' && module.exports) module.exports = kur();
  else kok.Tas = kur();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RENK = [
    { ad: 'kırmızı', kod: '#C2302A' },
    { ad: 'siyah', kod: '#2A2622' },
    { ad: 'mavi', kod: '#1C5FAE' },
    { ad: 'sarı', kod: '#B87400' }
  ];
  /* [genişlik, yol] — yükseklik hep 54 */
  const YOL = {
    0: [36, 'M18 0C6 0 0 10 0 27S6 54 18 54 36 44 36 27 30 0 18 0Z'],
    1: [13, 'M0 10 13 0V54'],
    2: [36, 'M1 14C2 5 9 0 18 0 28 0 35 6 35 15 35 23 30 28 23 35L2 54H36'],
    3: [36, 'M2 7C6 2 11 0 18 0 28 0 34 5 34 13 34 21 28 25 19 25H14M19 25C29 25 36 30 36 39 36 48 29 54 18 54 10 54 4 51 0 45'],
    4: [38, 'M28 54V0L0 38H38'],
    5: [36, 'M32 0H6L3 24C7 21 12 19.5 18 19.5 29 19.5 36 26 36 36.5 36 47 29 54 17 54 10 54 4 51 0 46'],
    6: [36, 'M30 3C27 1 23 0 20 0 7 0 0 12 0 32 0 46 7 54 18 54 29 54 36 47 36 37 36 27 29 21 19 21 9 21 1 27 0 36'],
    7: [36, 'M0 0H36L13 54'],
    8: [36, 'M18 25C8 25 3 20 3 12.5 3 5 9 0 18 0S33 5 33 12.5 28 25 18 25C7 25 0 31 0 39.5S7 54 18 54 36 48 36 39.5 29 25 18 25Z'],
    9: [36, 'M6 51C9 53 13 54 16 54 29 54 36 42 36 22 36 8 29 0 18 0 7 0 0 7 0 17 0 27 7 33 17 33 27 33 35 27 36 18'],
    P: [35, 'M0 54V0H18C29 0 35 6 35 16S29 32 18 32H0'],
    E: [32, 'M32 0H0V54H32M0 26H26'],
    R: [35, 'M0 54V0H18C29 0 35 6 35 16S29 32 18 32H0M19 32 35 54'],
    D: [36, 'M0 0V54H12C28 54 36 44 36 27S28 0 12 0Z'],
    'İ': [0, 'M0 11V54M0 -7H.01'],
    Z: [35, 'M0 0H35L0 54H35']
  };
  /* Her rengin kendi işareti: kalp, kare, üçgen, baklava */
  const ISARET = [
    '<path d="M50 109C44 104 40.500 100.500 40.500 96.500 40.500 91 47.500 90 50 94.500 52.500 90 59.500 91 59.500 96.500 59.500 100.500 56 104 50 109Z"/>',
    '<rect x="43" y="93" width="14" height="14" rx="1.5"/>',
    '<path d="M50 91.5 59 107H41Z" stroke-width="1.5" stroke-linejoin="round"/>',
    '<path d="M50 90 59 100 50 110 41 100Z" stroke-width="1.5" stroke-linejoin="round"/>'
  ];
  const ARA = 17;

  /* 100x125 kutuda taşın yüzü (gövdesiz) */
  function yuz(r, yazi) {
    const h = [...String(yazi)].map(c => YOL[c]);
    const en = h.reduce((t, g) => t + g[0], 0) + ARA * (h.length - 1);
    let x = 50 - en / 2, yol = '';
    for (const g of h) {
      yol += '<path transform="translate(' + x + ' 22)" d="' + g[1] + '"/>';
      x += g[0] + ARA;
    }
    const k = RENK[r].kod;
    return '<g fill="none" stroke="' + k + '" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round">' + yol + '</g>' +
      '<g fill="' + k + '" stroke="' + k + '" stroke-width="0">' + ISARET[r] + '</g>';
  }
  function svg(r, yazi) {
    return '<svg viewBox="0 0 100 125" aria-hidden="true" focusable="false">' + yuz(r, yazi) + '</svg>';
  }
  /* Görseller için gövdesiyle birlikte taş */
  function govdeli(r, yazi, x, y, olcek, aci) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + olcek + ') rotate(' + (aci || 0) + ' 50 62)">' +
      '<rect x="0" y="9" width="100" height="125" rx="15" fill="#0B2A25" opacity=".28"/>' +
      '<rect x="0" y="6" width="100" height="125" rx="15" fill="#CDB88C"/>' +
      '<rect width="100" height="125" rx="15" fill="#F8F0DD"/>' + yuz(r, yazi) + '</g>';
  }
  return { RENK, svg, govdeli };
});
