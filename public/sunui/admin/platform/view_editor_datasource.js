(function() {
  'use strict';

  var activeComponent = null;

  $(document).on('componentSelected', function(e, component) {
    activeComponent = component;
  });

  $(document).on('componentDeselected', function() {
    activeComponent = null;
  });

  // ===== 文字图形库：可选的徽章/标签/印章/图章样式 =====
  // Text graphic library: selectable badge/label/seal/stamp designs.
  var GRAPHIC_LIBRARY = [
    { id: 'starburst-ribbon', no: 1, nameKey: 'formFieldComp.graphicLibStarburst', textColor: 'white', defaultColor: '#165DFF', defaultText: 'BIG\nSALE', width: { small: 110, medium: 140, large: 180 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 180" aria-hidden="true" focusable="false"> <path d="M84 126 66 174 96 160 110 176 124 160 154 174 136 126Z" fill="currentColor" opacity="0.85"/> <path d="M84 126 66 174 96 160 110 176 124 160 154 174 136 126Z" fill="#000000" opacity="0.08" transform="translate(2,3)"/> <polygon points="110.0 16.0 116.9 29.5 127.1 18.2 130.3 33.0 143.0 24.8 142.3 40.0 156.7 35.3 152.0 49.7 167.2 49.0 159.0 61.7 173.8 64.9 162.5 75.1 176.0 82.0 162.5 88.9 173.8 99.1 159.0 102.3 167.2 115.0 152.0 114.3 156.7 128.7 142.3 124.0 143.0 139.2 130.3 131.0 127.1 145.8 116.9 134.5 110.0 148.0 103.1 134.5 92.9 145.8 89.7 131.0 77.0 139.2 77.7 124.0 63.3 128.7 68.0 114.3 52.8 115.0 61.0 102.3 46.2 99.1 57.5 88.9 44.0 82.0 57.5 75.1 46.2 64.9 61.0 61.7 52.8 49.0 68.0 49.7 63.3 35.3 77.7 40.0 77.0 24.8 89.7 33.0 92.9 18.2 103.1 29.5" fill="currentColor"/> <polygon points="110.0 16.0 116.9 29.5 127.1 18.2 130.3 33.0 143.0 24.8 142.3 40.0 156.7 35.3 152.0 49.7 167.2 49.0 159.0 61.7 173.8 64.9 162.5 75.1 176.0 82.0 162.5 88.9 173.8 99.1 159.0 102.3 167.2 115.0 152.0 114.3 156.7 128.7 142.3 124.0 143.0 139.2 130.3 131.0 127.1 145.8 116.9 134.5 110.0 148.0 103.1 134.5 92.9 145.8 89.7 131.0 77.0 139.2 77.7 124.0 63.3 128.7 68.0 114.3 52.8 115.0 61.0 102.3 46.2 99.1 57.5 88.9 44.0 82.0 57.5 75.1 46.2 64.9 61.0 61.7 52.8 49.0 68.0 49.7 63.3 35.3 77.7 40.0 77.0 24.8 89.7 33.0 92.9 18.2 103.1 29.5" fill="#ffffff" opacity="0.14" transform="translate(-1.5,-1.5) scale(0.985) translate(1.7,1.7)"/> <circle cx="110" cy="82" r="44" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.9"/> <circle cx="110" cy="82" r="38" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.45" stroke-dasharray="3 4"/> <path d="M74 60 A44 44 0 0 1 146 60" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.18" stroke-linecap="round"/> </svg>' },
    { id: 'scalloped-circle', no: 2, nameKey: 'formFieldComp.graphicLibScalloped', textColor: 'white', defaultColor: '#165DFF', defaultText: 'SUPER\nSALE', width: { small: 130, medium: 160, large: 200 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 170" aria-hidden="true" focusable="false"><path d="M84 132 66 166 96 154 110 170 124 154 154 166 136 132Z" fill="currentColor" opacity="0.85"/><path d="M84 132 66 166 96 154 110 170 124 154 154 166 136 132Z" fill="#000000" opacity="0.08" transform="translate(0,2)"/><polygon points="110.0 10.0 117.8 16.5 127.1 12.2 133.0 20.6 143.0 18.8 146.5 28.4 156.7 29.3 157.6 39.5 167.2 43.0 165.4 53.0 173.8 58.9 169.5 68.2 176.0 76.0 169.5 83.8 173.8 93.1 165.4 99.0 167.2 109.0 157.6 112.5 156.7 122.7 146.5 123.6 143.0 133.2 133.0 131.4 127.1 139.8 117.8 135.5 110.0 142.0 102.2 135.5 92.9 139.8 87.0 131.4 77.0 133.2 73.5 123.6 63.3 122.7 62.4 112.5 52.8 109.0 54.6 99.0 46.2 93.1 50.5 83.8 44.0 76.0 50.5 68.2 46.2 58.9 54.6 53.0 52.8 43.0 62.4 39.5 63.3 29.3 73.5 28.4 77.0 18.8 87.0 20.6 92.9 12.2 102.2 16.5" fill="currentColor"/><circle cx="110" cy="76" r="44" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.85"/><circle cx="110" cy="76" r="38" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.5"/><path d="M110 38a38 38 0 0 1 0 76 38 38 0 0 1 0-76Z" fill="#ffffff" opacity="0.10"/><path d="M66 76a44 44 0 0 1 44-44v6a38 38 0 0 0-38 38Z" fill="#ffffff" opacity="0.18"/></svg>' },
    { id: 'folded-corner', no: 3, nameKey: 'formFieldComp.graphicLibFolded', textColor: 'white', defaultColor: '#165DFF', defaultText: 'SALE\n70% OFF', width: { small: 150, medium: 190, large: 240 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 150" aria-hidden="true" focusable="false"> <path d="M10 10h160l40 40v90H10Z" fill="currentColor"/> <path d="M10 10h160l40 40v90H10Z" fill="none" stroke="#000000" stroke-width="1.5" opacity="0.12" stroke-linejoin="round"/> <path d="M170 10l40 40h-40Z" fill="#ffffff" opacity="0.22"/> <path d="M170 10v40h40" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.55" stroke-linejoin="round"/> <path d="M20 20h150l30 30v80H20Z" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.75" stroke-linejoin="round"/> <path d="M20 20h150l30 30" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.35" stroke-linejoin="round"/> <path d="M10 10h160l40 40v6H10Z" fill="#ffffff" opacity="0.10"/> <path d="M10 140h200v10H10Z" fill="#000000" opacity="0.08"/> </svg>' },
    { id: 'dotted-circle', no: 4, nameKey: 'formFieldComp.graphicLibDotted', textColor: 'white', defaultColor: '#165DFF', defaultText: '70%\nDISCOUNT', width: { small: 100, medium: 125, large: 160 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true" focusable="false"> <circle cx="100" cy="103" r="94" fill="#000000" opacity="0.10"/> <circle cx="100" cy="100" r="94" fill="currentColor"/> <circle cx="100" cy="100" r="94" fill="none" stroke="#000000" stroke-width="1.5" opacity="0.12"/> <path d="M100 6a94 94 0 0 1 66.5 27.5A94 94 0 0 0 33.5 33.5 94 94 0 0 1 100 6z" fill="#ffffff" opacity="0.14"/> <circle cx="100" cy="100" r="84" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round" opacity="0.95"/> <circle cx="100" cy="100" r="76" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.55"/> <circle cx="100" cy="100" r="70" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.28"/> <circle cx="100" cy="100" r="94" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.35"/> </svg>' },
    { id: 'shield', no: 5, nameKey: 'formFieldComp.graphicLibShield', textColor: 'white', defaultColor: '#165DFF', defaultText: '50%\nOFF', width: { small: 100, medium: 130, large: 160 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 210" aria-hidden="true" focusable="false"> <defs> <clipPath id="shieldClip"> <path d="M90 8 168 38V108c0 48-38 78-78 94-40-16-78-46-78-94V38Z"/> </clipPath> </defs> <path d="M90 8 168 38V108c0 48-38 78-78 94-40-16-78-46-78-94V38Z" fill="currentColor"/> <g> <path d="M90 8 168 38V108c0 48-38 78-78 94-40-16-78-46-78-94V38Z" fill="#ffffff" opacity="0.12" transform="translate(-6,-6)"/> <path d="M90 8 168 38V108c0 48-38 78-78 94-40-16-78-46-78-94V38Z" fill="#000000" opacity="0.10" transform="translate(6,6)"/> <rect x="0" y="0" width="180" height="70" fill="#ffffff" opacity="0.10"/> </g> <path d="M90 22 156 46V108c0 40-31 66-66 80-35-14-66-40-66-80V46Z" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.85" stroke-linejoin="round"/> <path d="M90 34 146 54V108c0 34-26 56-56 68-30-12-56-34-56-68V54Z" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.45" stroke-linejoin="round"/> <path d="M90 8 168 38V108c0 48-38 78-78 94-40-16-78-46-78-94V38Z" fill="none" stroke="#000000" stroke-width="1.5" opacity="0.18" stroke-linejoin="round"/> </svg>' },
    { id: 'medal', no: 6, nameKey: 'formFieldComp.graphicLibMedal', textColor: 'white', defaultColor: '#165DFF', defaultText: '已审批', width: { small: 120, medium: 150, large: 190 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140" aria-hidden="true" focusable="false"> <path d="M74 92 50 134 84 124 96 144 110 104Z" fill="currentColor" opacity="0.72"/> <path d="M146 92 170 134 136 124 124 144 110 104Z" fill="currentColor" opacity="0.72"/> <path d="M74 92 50 134 84 124 96 144 110 104Z" fill="#000000" opacity="0.08"/> <path d="M146 92 170 134 136 124 124 144 110 104Z" fill="#000000" opacity="0.08"/> <circle cx="110" cy="64" r="56" fill="currentColor"/> <circle cx="110" cy="64" r="56" fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="2 7" opacity="0.9"/> <circle cx="110" cy="64" r="47" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.85"/> <circle cx="110" cy="64" r="40" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.45"/> <path d="M110 8a56 56 0 0 0-56 56 56 56 0 0 0 2 14 56 56 0 0 1 54-42 56 56 0 0 1 54 42 56 56 0 0 0 2-14 56 56 0 0 0-56-56Z" fill="#ffffff" opacity="0.14"/> <circle cx="110" cy="64" r="56" fill="none" stroke="#000000" stroke-width="1.5" opacity="0.1"/> </svg>' },
    { id: 'luggage-tag', no: 7, nameKey: 'formFieldComp.graphicLibLuggage', textColor: 'white', defaultColor: '#165DFF', defaultText: '已审批', width: { small: 160, medium: 200, large: 250 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 120" aria-hidden="true" focusable="false"><path d="M70 20H258a18 18 0 0 1 18 18v44a18 18 0 0 1-18 18H70L32 60Z" fill="#000000" opacity="0.10" transform="translate(0 4)"/><path d="M62 60C48 44 32 32 16 12" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.9"/><path d="M62 60C50 46 36 36 22 20" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.45"/><defs><mask id="efGraphicHole"><rect width="280" height="120" fill="#ffffff"/><circle cx="62" cy="60" r="7.5" fill="#000000"/></mask></defs><g><path d="M70 20H258a18 18 0 0 1 18 18v44a18 18 0 0 1-18 18H70L32 60Z" fill="currentColor"/><path d="M70 20H258a18 18 0 0 1 18 18v44a18 18 0 0 1-18 18H70L32 60Z" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="2" stroke-linejoin="round"/><path d="M80 28H256a10 10 0 0 1 10 10v4H72Z" fill="#ffffff" opacity="0.14"/><path d="M72 78H266v4a10 10 0 0 1-10 10H80Z" fill="#000000" opacity="0.08"/><path d="M70 22V98" stroke="#ffffff" stroke-width="1.2" opacity="0.25"/><path d="M84 34H254a6 6 0 0 1 6 6v40a6 6 0 0 1-6 6H84L56 60Z" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round" opacity="0.35"/><path d="M84 34H254a6 6 0 0 1 6 6v40a6 6 0 0 1-6 6H84L56 60Z" fill="none" stroke="rgba(0,0,0,0.10)" stroke-width="1" stroke-linejoin="round" transform="translate(0 1)"/></g><circle cx="62" cy="60" r="11.5" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.95"/><circle cx="62" cy="60" r="9" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1.5"/><circle cx="62" cy="60" r="3.2" fill="#ffffff" opacity="0.9"/></svg>' },
    { id: 'seal', no: 8, nameKey: 'formFieldComp.graphicLibSeal', textColor: 'auto', defaultColor: '#165DFF', defaultText: '已审批', width: { small: 88, medium: 112, large: 144 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true" focusable="false"> <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" stroke-width="7"/> <circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.55"/> <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" stroke-width="2.5"/> <circle cx="100" cy="100" r="72" fill="none" stroke="currentColor" stroke-width="1" opacity="0.4"/> <path d="M100 18 104.6 28.4 115.8 29.9 107.5 38.1 109.5 49.2 100 43.9 90.5 49.2 92.5 38.1 84.2 29.9 95.4 28.4Z" fill="currentColor"/> <path d="M100 26 103.2 33.4 111.2 34.5 105.2 40.4 106.7 48.4 100 44.6 93.3 48.4 94.8 40.4 88.8 34.5 96.8 33.4Z" fill="#ffffff" opacity="0.18"/> <path d="M70 174H130" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity="0.85"/> <path d="M78 180H122" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/> <path d="M100 8A92 92 0 0 1 192 100" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.14"/> <path d="M100 192A92 92 0 0 1 8 100" fill="none" stroke="#000000" stroke-width="3" stroke-linecap="round" opacity="0.08"/> </svg>' },
    { id: 'stamp', no: 9, nameKey: 'formFieldComp.graphicLibStamp', textColor: 'auto', defaultColor: '#165DFF', defaultText: '已审批', width: { small: 160, medium: 200, large: 250 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" aria-hidden="true" focusable="false"> <g transform="rotate(-0.6 120 60)"> <rect x="6" y="6" width="228" height="108" rx="12" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/> <rect x="6" y="6" width="228" height="108" rx="12" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.18"/> <rect x="17" y="17" width="206" height="86" rx="5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4" stroke-linecap="round"/> <rect x="24" y="24" width="192" height="72" rx="3" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.4"/> </g> <g transform="rotate(0.5 120 60)"> <rect x="8" y="8" width="228" height="108" rx="14" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3"/> </g> <rect x="10" y="10" width="220" height="100" rx="10" fill="#000000" opacity="0.05"/> </svg>' },
    { id: 'vintage-scallop', no: 10, nameKey: 'formFieldComp.graphicLibVintageScallop', textColor: 'auto', defaultColor: '#165DFF', defaultText: 'VINTAGE\nStyle', width: { small: 130, medium: 160, large: 200 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200" aria-hidden="true" focusable="false"> <polygon points="110 16 118.7 22.5 128.7 18.1 135.8 26.4 146.4 24.3 151.5 34 162.4 34.3 165.2 44.8 175.7 47.6 176 58.5 185.7 63.6 183.6 74.2 191.9 81.3 187.5 91.3 194 100 187.5 108.7 191.9 118.7 183.6 125.8 185.7 136.4 176 141.5 175.7 152.4 165.2 155.2 162.4 165.7 151.5 166 146.4 175.7 135.8 173.6 128.7 181.9 118.7 177.5 110 184 101.3 177.5 91.3 181.9 84.2 173.6 73.6 175.7 68.5 166 57.6 165.7 54.8 155.2 44.3 152.4 44 141.5 34.3 136.4 36.4 125.8 28.1 118.7 32.5 108.7 26 100 32.5 91.3 28.1 81.3 36.4 74.2 34.3 63.6 44 58.5 44.3 47.6 54.8 44.8 57.6 34.3 68.5 34 73.6 24.3 84.2 26.4 91.3 18.1 101.3 22.5" fill="#ffffff" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/> <polygon points="110 22 117.8 27.9 126.8 23.9 133.2 31.4 142.7 29.5 147.3 38.3 157.2 38.6 159.7 48.1 169.2 50.6 169.5 60.6 178.3 65.2 176.4 74.9 183.9 81.3 179.9 90.3 185.8 98.1 179.9 105.9 183.9 114.9 176.4 121.3 178.3 131 169.5 135.6 169.2 145.6 159.7 148.1 157.2 157.6 147.3 157.9 142.7 166.7 133.2 164.8 126.8 172.3 117.8 168.3 110 174.2 102.2 168.3 93.2 172.3 86.8 164.8 77.3 166.7 72.7 157.9 62.8 157.6 60.3 148.1 50.8 145.6 50.5 135.6 41.7 131 43.6 121.3 36.1 114.9 40.1 105.9 34.2 98.1 40.1 90.3 36.1 81.3 43.6 74.9 41.7 65.2 50.5 60.6 50.8 50.6 60.3 48.1 62.8 38.6 72.7 38.3 77.3 29.5 86.8 31.4 93.2 23.9 102.2 27.9" fill="none" stroke="currentColor" stroke-width="1" opacity="0.45" stroke-linejoin="round"/> <circle cx="110" cy="100" r="62" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.8"/> <circle cx="110" cy="100" r="58" fill="none" stroke="currentColor" stroke-width="1" opacity="0.55"/> <path d="M74 100C74 84 90 78 110 84 130 78 146 84 146 100 146 116 130 122 110 116 90 122 74 116 74 100Z" fill="none" stroke="currentColor" stroke-width="1" opacity="0.5"/> <path d="M110 16C118.7 22.5 128.7 18.1 135.8 26.4 146.4 24.3 151.5 34 162.4 34.3 165.2 44.8 175.7 47.6 176 58.5 185.7 63.6 183.6 74.2 191.9 81.3 187.5 91.3 194 100 187.5 108.7" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.18" stroke-linecap="round"/> <path d="M110 184C101.3 177.5 91.3 181.9 84.2 173.6 73.6 175.7 68.5 166 57.6 165.7 54.8 155.2 44.3 152.4 44 141.5 34.3 136.4 36.4 125.8 28.1 118.7 32.5 108.7 26 100 32.5 91.3" fill="none" stroke="#000000" stroke-width="1.2" opacity="0.08" stroke-linecap="round"/> <circle cx="110" cy="100" r="62" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.15"/> </svg>' },
    { id: 'premium-circle', no: 11, nameKey: 'formFieldComp.graphicLibPremiumCircle', textColor: 'white', defaultColor: '#165DFF', defaultText: 'PREMIUM', width: { small: 110, medium: 140, large: 175 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 210" aria-hidden="true" focusable="false"> <defs> <clipPath id="pcClip"> <circle cx="110" cy="100" r="94"/> </clipPath> </defs> <circle cx="110" cy="100" r="94" fill="currentColor"/> <g> <ellipse cx="110" cy="52" rx="94" ry="46" fill="#ffffff" opacity="0.10"/> <ellipse cx="110" cy="168" rx="94" ry="40" fill="#000000" opacity="0.10"/> </g> <circle cx="110" cy="100" r="94" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.35"/> <circle cx="110" cy="100" r="86" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.55"/> <circle cx="110" cy="100" r="79" fill="none" stroke="#ffffff" stroke-width="6" stroke-dasharray="0.1 15" stroke-linecap="round" opacity="0.95"/> <circle cx="110" cy="100" r="68" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.6"/> <circle cx="110" cy="100" r="64" fill="none" stroke="#ffffff" stroke-width="0.8" opacity="0.3"/> <path d="M84 50 87.5 58.5 96.5 59 89.5 65 91.5 74 84 69.5 76.5 74 78.5 65 71.5 59 80.5 58.5Z" fill="#ffffff"/> <path d="M110 44 113.5 52.5 122.5 53 115.5 59 117.5 68 110 63.5 102.5 68 104.5 59 97.5 53 106.5 52.5Z" fill="#ffffff"/> <path d="M136 50 139.5 58.5 148.5 59 141.5 65 143.5 74 136 69.5 128.5 74 130.5 65 123.5 59 132.5 58.5Z" fill="#ffffff"/> <path d="M74 160H146V176L110 166 74 176Z" fill="#ffffff" opacity="0.95"/> <path d="M74 160H146V163L110 168 74 163Z" fill="#000000" opacity="0.08"/> </svg>' },
    { id: 'gear-badge', no: 12, nameKey: 'formFieldComp.graphicLibGear', textColor: 'white', defaultColor: '#165DFF', defaultText: 'WISH', width: { small: 110, medium: 140, large: 175 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" aria-hidden="true" focusable="false"><polygon points="110.0 12.0 115.8 21.2 122.8 12.8 127.4 22.7 135.4 15.3 138.6 25.7 147.5 19.5 149.4 30.2 159.0 25.1 159.4 36.0 169.7 32.3 168.7 43.1 179.3 40.7 176.9 51.3 187.7 50.3 184.0 60.6 194.9 61.0 189.8 70.6 200.5 72.5 194.3 81.4 204.7 84.6 197.3 92.6 207.2 97.2 198.8 104.2 208.0 110.0 198.8 115.8 207.2 122.8 197.3 127.4 204.7 135.4 194.3 138.6 200.5 147.5 189.8 149.4 194.9 159.0 184.0 159.4 187.7 169.7 176.9 168.7 179.3 179.3 168.7 176.9 169.7 187.7 159.4 184.0 159.0 194.9 149.4 189.8 147.5 200.5 138.6 194.3 135.4 204.7 127.4 197.3 122.8 207.2 115.8 198.8 110.0 208.0 104.2 198.8 97.2 207.2 92.6 197.3 84.6 204.7 81.4 194.3 72.5 200.5 70.6 189.8 61.0 194.9 60.6 184.0 50.3 187.7 51.3 176.9 40.7 179.3 43.1 168.7 32.3 169.7 36.0 159.4 25.1 159.0 30.2 149.4 19.5 147.5 25.7 138.6 15.3 135.4 22.7 127.4 12.8 122.8 21.2 115.8 12.0 110.0 21.2 104.2 12.8 97.2 22.7 92.6 15.3 84.6 25.7 81.4 19.5 72.5 30.2 70.6 25.1 61.0 36.0 60.6 32.3 50.3 43.1 51.3 40.7 40.7 51.3 43.1 50.3 32.3 60.6 36.0 61.0 25.1 70.6 30.2 72.5 19.5 81.4 25.7 84.6 15.3 92.6 22.7 97.2 12.8 104.2 21.2" fill="currentColor"/><circle cx="110" cy="110" r="78" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.7"/><circle cx="110" cy="110" r="70" fill="none" stroke="#ffffff" stroke-width="0.8" opacity="0.35"/><circle cx="110" cy="110" r="63" fill="#ffffff" opacity="0.12"/><path d="M110 47a63 63 0 0 1 54.6 31.5" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.18" stroke-linecap="round"/><circle cx="110" cy="110" r="58" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><circle cx="110" cy="110" r="52" fill="none" stroke="#ffffff" stroke-width="0.8" opacity="0.25"/></svg>' },
    { id: 'welcome-label', no: 13, nameKey: 'formFieldComp.graphicLibWelcomeLabel', textColor: 'auto', defaultColor: '#165DFF', defaultText: 'Welcome', width: { small: 170, medium: 210, large: 250 }, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 140" aria-hidden="true" focusable="false"> <path d="M18 36C18 20 38 16 56 24 76 14 98 14 118 24 138 14 160 14 180 24 198 16 202 28 202 42V104C202 120 182 124 164 116 144 126 122 126 102 116 82 126 60 126 40 116 22 124 18 112 18 98Z" fill="#ffffff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/> <path d="M24 40C24 28 40 24 56 31 76 22 98 22 118 31 138 22 160 22 180 31 196 24 196 34 196 44V100C196 112 180 116 164 109 144 118 122 118 102 109 82 118 60 118 40 109 26 116 24 106 24 96Z" fill="none" stroke="currentColor" stroke-width="1" opacity="0.35" stroke-linejoin="round"/> <path d="M30 42C30 34 44 30 58 36 78 28 98 28 118 36 138 28 158 28 178 36 190 30 190 38 190 46V58C150 48 70 48 30 58Z" fill="#ffffff" opacity="0.18"/> <path d="M108 84 114 90 108 96 102 90Z" fill="currentColor" opacity="0.55"/> <rect x="52" y="102" width="116" height="2" rx="1" fill="currentColor" opacity="0.28"/> <rect x="62" y="110" width="96" height="2" rx="1" fill="currentColor" opacity="0.2"/> <rect x="74" y="118" width="72" height="2" rx="1" fill="currentColor" opacity="0.14"/> </svg>' },
    { id: 'department-seal', no: 14, nameKey: 'formFieldComp.graphicLibDepartmentSeal', textColor: 'auto', defaultColor: '#c62828', defaultText: '部门名称', width: { small: 100, medium: 125, large: 160 }, svg: '<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="100" cy="100" r="82" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="100" cy="100" r="76" fill="none" stroke="currentColor" stroke-width="1" opacity="0.35"/><path d="M100 21 104.1 30.2 114.2 31.6 106.7 39.1 108.5 49.1 100 44.3 91.5 49.1 93.3 39.1 85.8 31.6 95.9 30.2Z" fill="currentColor"/><path d="M74 166H126" stroke="currentColor" stroke-width="2.5" opacity="0.9"/></svg>' },
    { id: 'finance-stamp', no: 15, nameKey: 'formFieldComp.graphicLibFinanceStamp', textColor: 'auto', defaultColor: '#c62828', defaultText: '财务专用章', width: { small: 180, medium: 220, large: 270 }, svg: '<svg viewBox="0 0 280 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><rect x="4" y="4" width="272" height="122" rx="8" fill="none" stroke="currentColor" stroke-width="6"/><rect x="14" y="14" width="252" height="102" rx="4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M140 22 143.5 30.5 152.5 31 145.5 37 147.5 46 140 41.5 132.5 46 134.5 37 127.5 31 136.5 30.5Z" fill="currentColor"/><path d="M34 104H246" stroke="currentColor" stroke-width="1.5" opacity="0.55"/></svg>' },
    { id: 'person-seal', no: 16, nameKey: 'formFieldComp.graphicLibPersonSeal', textColor: 'auto', defaultColor: '#c62828', defaultText: '姓名', width: { small: 90, medium: 110, large: 140 }, svg: '<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><rect x="5" y="5" width="150" height="150" rx="6" fill="none" stroke="currentColor" stroke-width="7"/><rect x="15" y="15" width="130" height="130" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="25" cy="25" r="2.2" fill="currentColor" opacity="0.55"/><circle cx="135" cy="25" r="2.2" fill="currentColor" opacity="0.55"/><circle cx="25" cy="135" r="2.2" fill="currentColor" opacity="0.55"/><circle cx="135" cy="135" r="2.2" fill="currentColor" opacity="0.55"/></svg>' },
    { id: 'custom', no: 0, nameKey: 'formFieldComp.graphicLibCustom', custom: true, width: { small: 120, medium: 160, large: 200 }, svg: '' }
  ];

  var LEGACY_GRAPHIC_PRESETS = { badge: 'medal', tag: 'luggage-tag', seal: 'seal', stamp: 'stamp' };

  function graphicEntry(id) {
    if (!id) { return null; }
    id = LEGACY_GRAPHIC_PRESETS[id] || id;
    for (var i = 0; i < GRAPHIC_LIBRARY.length; i++) {
      if (GRAPHIC_LIBRARY[i].id === id) { return GRAPHIC_LIBRARY[i]; }
    }
    return null;
  }

  window.efGraphicLibrary = GRAPHIC_LIBRARY;
  window.efGraphicEntry = graphicEntry;

  function graphicWidth(preset, size) {
    var entry = graphicEntry(preset) || graphicEntry('medal');
    var widths = (entry && entry.width) || { small: 120, medium: 160, large: 200 };
    return widths[size] || widths.medium;
  }

  function graphicDefaultTextColor(preset, color) {
    var entry = graphicEntry(preset);
    return (entry && entry.textColor === 'auto') ? color : '#ffffff';
  }

  window.efGraphicWidth = graphicWidth;
  window.efGraphicDefaultTextColor = graphicDefaultTextColor;
  window.efGraphicPresetSvg = function (preset) {
    var entry = graphicEntry(preset);
    return entry ? entry.svg : '';
  };

  /**
   * 为实例内的 id/url(#id)/href="#id" 加唯一后缀，避免多个图形共用遮罩或渐变。
   * Give every id inside an SVG instance a unique suffix so masks/gradients do not collide.
   */
  function efUniqueSvgIds(markup) {
    var text = String(markup || '');
    if (!text) { return text; }
    var uid = 'ef' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var ids = {};
    text = text.replace(/\bid="([^"]+)"/g, function (m, id) {
      var next = id + '_' + uid;
      ids[id] = next;
      return 'id="' + next + '"';
    });
    text = text.replace(/url\(#([^)\s]+)\)/g, function (m, id) {
      return ids[id] ? 'url(#' + ids[id] + ')' : m;
    });
    text = text.replace(/href="#([^"]+)"/g, function (m, id) {
      return ids[id] ? 'href="#' + ids[id] + '"' : m;
    });
    return text;
  }
  window.efUniqueSvgIds = efUniqueSvgIds;

  /**
   * 生成文字图形标记（SVG 图形 + 可编辑文字层）。
   * Builds the text-graphic markup: decorative SVG plus an editable text layer.
   */
  function graphicMarkup(opts) {
    opts = opts || {};
    var preset = String(opts.preset || 'medal');
    var entry = graphicEntry(preset) || graphicEntry('medal');
    preset = entry.id;
    var size = opts.size || 'medium';
    var color = opts.color || entry.defaultColor || '#165DFF';
    var textColor = opts.textColor || (entry.textColor === 'auto' ? color : '#ffffff');
    var text = opts.text != null ? String(opts.text) : (entry.defaultText || t('formControl.graphicPlaceholder'));
    var svg = String(opts.svg || '').trim() || entry.svg;
    // 每个图形实例使用独立的 id / unique ids per instance
    svg = efUniqueSvgIds(svg);
    var width = opts.width || graphicWidth(preset, size);
    return '<div class="ef-graphic ef-graphic-preset-' + esc(preset) + ' ef-graphic-size-' + esc(size) + '"'
      + ' data-graphic-preset="' + esc(preset) + '" data-graphic-size="' + esc(size) + '"'
      + ' data-graphic-color="' + esc(color) + '" data-graphic-text-color="' + esc(textColor) + '"'
      + ' data-graphic-text="' + esc(text) + '" style="width:' + width + 'px;color:' + esc(color) + ';">'
      + svg
      + '<span class="ef-graphic-text" style="color:' + esc(textColor) + ';">' + esc(text) + '</span>'
      + '</div>';
  }

  window.efGraphicMarkup = graphicMarkup;
  window.efGraphicWidth = graphicWidth;
  window.efGraphicDefaultTextColor = graphicDefaultTextColor;

  /**
   * 前端 SVG 安全过滤：去掉脚本、事件、外链与 style，只保留绘图标签。
   * Client-side SVG sanitizer: strips scripts, events, external refs and styles.
   */
  window.efSanitizeSvg = function (markup) {
    var text = String(markup || '').trim();
    if (!text) { return ''; }
    var doc;
    try {
      doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    } catch (e) {
      return '';
    }
    if (!doc || doc.getElementsByTagName('parsererror').length) { return ''; }
    var svg = doc.documentElement;
    if (!svg || String(svg.nodeName).toLowerCase() !== 'svg') { return ''; }

    var allowedTags = {
      svg: 1, g: 1, path: 1, rect: 1, circle: 1, ellipse: 1, line: 1, polyline: 1, polygon: 1,
      text: 1, tspan: 1, defs: 1, lineargradient: 1, radialgradient: 1, stop: 1,
      clippath: 1, mask: 1, pattern: 1, use: 1, title: 1, desc: 1
    };
    var allowedAttrs = {
      id: 1, class: 1, viewbox: 1, xmlns: 1, width: 1, height: 1,
      x: 1, y: 1, x1: 1, y1: 1, x2: 1, y2: 1, cx: 1, cy: 1, r: 1, rx: 1, ry: 1,
      d: 1, points: 1, fill: 1, 'fill-opacity': 1, 'fill-rule': 1,
      stroke: 1, 'stroke-width': 1, 'stroke-linecap': 1, 'stroke-linejoin': 1,
      'stroke-dasharray': 1, 'stroke-dashoffset': 1, 'stroke-opacity': 1,
      opacity: 1, transform: 1, offset: 1, 'stop-color': 1, 'stop-opacity': 1,
      gradientunits: 1, gradienttransform: 1, clippathunits: 1, maskunits: 1,
      patternunits: 1, patterncontentunits: 1, 'font-family': 1, 'font-size': 1,
      'font-weight': 1, 'text-anchor': 1, 'dominant-baseline': 1, 'letter-spacing': 1,
      dx: 1, dy: 1, rotate: 1, href: 1, role: 1, 'aria-hidden': 1, focusable: 1
    };

    function cleanNode(el) {
      Array.prototype.slice.call(el.children).forEach(function (child) {
        var tag = String(child.nodeName).toLowerCase();
        if (!allowedTags[tag]) {
          el.removeChild(child);
          return;
        }
        Array.prototype.slice.call(child.attributes).forEach(function (attr) {
          var name = String(attr.name).toLowerCase();
          var value = String(attr.value || '');
          if (name.indexOf('on') === 0 || !allowedAttrs[name]) {
            child.removeAttribute(attr.name);
            return;
          }
          if ((name === 'href' || name === 'xlink:href') && value.charAt(0) !== '#') {
            child.removeAttribute(attr.name);
          }
          if ((name === 'fill' || name === 'stroke') && value.toLowerCase().indexOf('url(') !== -1
            && !/^url\(\s*#[\w-]+\s*\)$/i.test(value)) {
            child.removeAttribute(attr.name);
          }
        });
        cleanNode(child);
      });
    }
    cleanNode(svg);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    try {
      return new XMLSerializer().serializeToString(svg);
    } catch (e) {
      return '';
    }
  };

  // 控件预览 HTML（设计画布中展示的占位控件）/ widget preview HTML shown on the design canvas.
  function getWidgetHtml(fieldType) {
    switch (fieldType) {
      case 'text':
        return '<div class="ef-textarea-wrapper ef-textarea-rounded"><textarea class="ef-textarea" rows="3" style="min-height: 82px;"></textarea></div>';
      case 'boolean':
      case 'switch':
        return '<button type="button" role="switch" aria-checked="false" class="ef-switch ef-switch-type-circle"><span class="ef-switch-handle"><span class="ef-switch-handle-icon"></span></span></button>';
      case 'date':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium date-picker" readonly placeholder="' + esc(t('formControl.pickDate')) + '"><i class="fa-regular fa-calendar ef-input-icon-btn is-static"></i></span>';
      case 'datetime':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium datetime-picker" readonly placeholder="' + esc(t('formControl.pickDateTime')) + '"><i class="fa-regular fa-calendar-days ef-input-icon-btn is-static"></i></span>';
      case 'time':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium time-picker" readonly placeholder="' + esc(t('formControl.pickTime')) + '"><i class="fa-regular fa-clock ef-input-icon-btn is-static"></i></span>';
      case 'week':
        // 与 /test/date 一致的原生 week 输入；运行期由 date.js 移除 readonly。
        // 右侧图标沿用日期控件的 ef-input-icon-btn，原生指示器由 date.js 隐藏。
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="week" class="ef-input ef-input-size-medium week-picker" readonly><i class="fa-regular fa-calendar-plus ef-input-icon-btn is-static"></i></span>';
      case 'month':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="month" class="ef-input ef-input-size-medium month-picker" readonly placeholder="' + esc(t('formControl.pickMonth')) + '"><i class="fa-regular fa-calendar-minus ef-input-icon-btn is-static"></i></span>';
      case 'daterange':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium daterange-picker" readonly placeholder="' + esc(t('formControl.pickDateRange')) + '"><i class="fa-regular fa-calendar ef-input-icon-btn is-static"></i></span>';
      case 'datetimerange':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36 ef-input-with-icon" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium datetimerange-picker" readonly placeholder="' + esc(t('formControl.pickDateTimeRange')) + '"><i class="fa-regular fa-calendar-days ef-input-icon-btn is-static"></i></span>';
      case 'country':
        return selectPreview(t('formControl.pickCountry'));
      case 'language':
        return selectPreview(t('formControl.pickLanguage'));
      case 'locale':
        return selectPreview(t('formControl.pickLocale'));
      case 'timezone':
        return selectPreview(t('formControl.pickTimezone'));
      case 'currency':
        return selectPreview(t('formControl.pickCurrency'));
      case 'number':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.intPlaceholder')) + '"></span>';
      case 'money':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><span class="ef-input-prefix" style="padding: 0 12px; color: #94a3b8;">¥</span><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.intPlaceholder')) + '"></span>';
      case 'integer':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.intPlaceholder')) + '"></span>';
      case 'percent':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px; display: flex; align-items: center;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.intPlaceholder')) + '"><span style="margin-left: -22px; color: #94a3b8; pointer-events: none;">%</span></span>';
      case 'email':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.emailPlaceholder')) + '"></span>';
      case 'url':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.urlPlaceholder')) + '"></span>';
      case 'tel':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.telPlaceholder')) + '"></span>';
      case 'color':
        return '<span class="ef-color-field" data-color-field-preview="1">'
          + '<span class="ef-color-swatch" style="--ef-color:#3370FF;"></span>'
          + '<input type="text" class="ef-color-value ef-input ef-input-size-medium" readonly value="#3370FF">'
          + '<span class="ef-color-clear" aria-hidden="true"><i class="fa-solid fa-xmark"></i></span>'
          + '</span>';
      case 'file':
        return uploadPreview(t('formControl.uploadFile'), 'fa-solid fa-file-arrow-up');
      case 'entityRef':
        return selectPreview(t('formControl.pickEntity'));
      case 'treeSelect':
        return '<div style="border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;font-size:12px;color:#64748b;"><div><i class="fa-solid fa-caret-right" style="margin-right:4px;"></i>' + esc(t('formControl.treePlaceholder')) + '</div></div>';
      case 'transfer':
        // 与表单里的穿梭框一致：标准选择器外观，实际选择在弹窗内完成
        // Same as the runtime transfer: a standard selector view; the dual-list picker is in a modal.
        return '<span class="ef-transfer-view ef-select-view ef-select-view-single ef-select-view-size-medium ef-select-view-search ef-input-rounded" style="display:inline-flex;align-items:center;min-height:36px;width:100%;"><input class="ef-select-view-input" placeholder="' + esc(t('formControl.transferPlaceholder')) + '" readonly tabindex="-1"><span class="ef-select-view-value ef-select-view-value-hidden"></span><span class="ef-select-view-suffix"><span class="ef-select-view-icon"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg></span></span></span>';
      case 'relationSummary':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.summaryPlaceholder')) + '"></span>';
      case 'tags':
        return '<span class="ef-tags-input ef-tags-rounded" data-tags-preview="1" aria-hidden="true">' +
          '<span class="ef-tags-list"><span class="ef-tag"><span class="ef-tag-text">' + esc(t('formControl.tagsSample')) + '</span></span></span>' +
          '<input type="text" class="ef-tags-entry" readonly tabindex="-1" placeholder="' + esc(t('formControl.tagsPlaceholder')) + '"></span>';
      case 'staticText':
        return '<span class="ef-description-text" style="display:block;color:#334155;font-size:13px;text-align:left;">' + esc(t('formControl.descriptionPlaceholder')) + '</span>';
      case 'graphic':
        return graphicMarkup({ preset: 'medal', text: t('formControl.graphicPlaceholder') });
      case 'badge':
        return '<span class="ef-label ef-label-primary ef-badge" data-badge-type="primary" data-badge-size="medium">' + esc(t('formControl.badgePlaceholder')) + '</span>';
      case 'progress':
        return '<div class="ef-progress" data-show-text="right" data-state="ok">' +
          '<div class="ef-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="60">' +
          '<div class="ef-progress-fill" style="width:60%;background:#3370ff;"></div></div>' +
          '<span class="ef-progress-text">60%</span></div>';
      case 'autoNumber':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly value="NO-20260101-0001"></span>';
      case 'signature':
        return '<div style="border:1px dashed #cbd5e1;border-radius:6px;height:72px;background:#fff;color:#cbd5e1;display:flex;align-items:center;justify-content:center;font-size:12px;"><i class="fa-solid fa-signature" style="margin-right:6px;"></i>' + esc(t('formControl.signaturePlaceholder')) + '</div>';
      case 'regionAddress':
        return '<div style="display:flex;gap:6px;"><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"><span class="ef-select-view-value" style="color:#94a3b8;">' + esc(t('formControl.regionProvince')) + '</span></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"><span class="ef-select-view-value" style="color:#94a3b8;">' + esc(t('formControl.regionCity')) + '</span></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"><span class="ef-select-view-value" style="color:#94a3b8;">' + esc(t('formControl.regionDistrict')) + '</span></span></div>';
      case 'address':
        return '<div style="display:flex;flex-direction:column;gap:6px;"><div style="display:flex;gap:6px;"><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"></span><span class="ef-select-view ef-select-view-single" style="flex:1;min-height:32px;"></span></div><span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:32px;display:block;"><input type="text" class="ef-input ef-input-size-medium" placeholder="' + esc(t('formControl.addressDetailPlaceholder')) + '"></span></div>';
      case 'collection':
        return '<div style="border:1px dashed #cbd5e1;border-radius:6px;padding:8px;font-size:12px;color:#94a3b8;">' +
          '<div style="display:flex;gap:8px;padding:4px 6px;border-bottom:1px solid #eef2f7;">' +
          '<span style="flex:1">' + esc(t('formControl.colColumn')) + ' 1</span>' +
          '<span style="flex:1">' + esc(t('formControl.colColumn')) + ' 2</span></div>' +
          '<div style="display:flex;gap:8px;padding:6px 6px 2px;"><span style="flex:1">—</span><span style="flex:1">—</span></div>' +
          '<div style="margin-top:4px;color:#3370ff;"><i class="fa-solid fa-plus"></i> ' + esc(t('formControl.colAddRow')) + '</div></div>';
      case 'section':
        return '<div style="width:100%;font-weight:600;color:#1e293b;font-size:15px;">' + esc(t('formControl.sectionTitlePlaceholder')) + '<div style="height:1px;background:#e2e8f0;margin:6px 0;"></div></div>';
      case 'duration':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.autoCalc')) + '"></span>';
      case 'company':
        return companyPreview(t('formControl.pickCompany'));
      case 'department':
        return departmentPreview(t('formControl.pickDepartment'));
      case 'user':
        return userPreview(t('formControl.userSearchPlaceholder'));
      case 'positionLevel':
        return orgScopePreview(t('formControl.pickPositionLevel'), 'positionLevel');
      case 'position':
        return orgScopePreview(t('formControl.pickPosition'), 'position');
      case 'radio':
        return '<span class="ef-radio-group">' + optionPreview('radio') + '</span>';
      case 'checkbox':
        return '<span class="ef-checkbox-group">' + optionPreview('checkbox') + '</span>';
      case 'select':
        return '<span class="ef-select-view-single ef-select ef-select-view ef-select-view-size-medium ef-select-view-search ef-input-rounded ef-input-h36" style="height: 36px;"><input class="ef-select-view-input" placeholder="' + esc(t('formControl.pickPlaceholder')) + '" readonly tabindex="-1"><span class="ef-select-view-value ef-select-view-value-hidden"></span><span class="ef-select-view-suffix"><span class="ef-select-view-icon"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg></span></span></span>';
      case 'cascadeSelect':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickCascade')) + '"></span>';
      case 'multiLevelSelect':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickMultiLevel')) + '"></span>';
      case 'countryRegion':
        // 国家地区：选择器外观，选择在弹窗内完成 / country/region: selector view, choose in a modal
        return '<span class="ef-country-region" style="display:block;width:100%;"><span class="ef-country-region-view ef-select-view ef-select-view-single ef-select-view-size-medium ef-select-view-search ef-input-rounded" style="display:inline-flex;align-items:center;min-height:36px;width:100%;"><input class="ef-select-view-input" placeholder="' + esc(t('formControl.countryRegionPlaceholder')) + '" readonly tabindex="-1"><span class="ef-select-view-value ef-select-view-value-hidden"></span><span class="ef-select-view-suffix"><span class="ef-select-view-icon"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-select-caret" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"></path></svg></span></span></span></span>';
      case 'dataSource':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickDataSource')) + '"></span>';
      case 'relatedForm':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickRelatedForm')) + '"></span>';
      case 'formula':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.autoFormula')) + '"></span>';
      case 'image':
        return uploadPreview(t('formControl.uploadImage'), 'fa-regular fa-image');
      case 'attachment':
        return uploadPreview(t('formControl.uploadAttachment'), 'fa-solid fa-paperclip');
      case 'location':
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height:36px; display:flex; align-items:center;"><input type="text" class="ef-input ef-input-size-medium" readonly placeholder="' + esc(t('formControl.pickLocation')) + '"><i class="fa-solid fa-location-dot" style="margin-left:-24px;color:#94a3b8;pointer-events:none;"></i></span>';
      case 'embed':
        return '<span class="ef-form-widget-embed-note" style="color:#94a3b8;font-size:12px;">' + esc(t('formControl.embedHidden')) + '</span>';
      case 'descriptionText':
        return '<span class="ef-description-text" style="display:block;width:100%;box-sizing:border-box;color:#334155;font-size:13px;text-align:left;white-space:normal;word-break:break-word;">' + esc(t('formControl.descriptionPlaceholder')) + '</span>';
      case 'textBlock':
        // 文本就是一段文字（可设为超链接），不渲染输入框 / text renders as plain text (optionally a link)
        return '<a class="ef-text-block-content" draggable="false" style="display:block;width:100%;box-sizing:border-box;color:#334155;font-size:13px;text-align:left;white-space:normal;word-break:break-word;text-decoration:none;cursor:default;">' + esc(t('formControl.descriptionPlaceholder')) + '</a>';
      case 'link':
        return '<a href="javascript:void(0)" class="ef-link">' + esc(t('formControl.linkPlaceholder')) + '</a>';
      case 'divider':
        return '<hr style="border:none;border-top:1px dashed #cbd5e1;margin:8px 0;">';
      default:
        return '<span class="ef-input-wrapper ef-input-rounded ef-input-h36" style="height: 36px;"><input type="text" class="ef-input ef-input-size-medium" clearable="true"></span>';
    }
  }

  function selectPreview(placeholder) {
    return '<span class="ef-select-view ef-select-view-single ef-select-view-size-medium" style="display:inline-flex;align-items:center;min-height:36px;">' +
      '<span class="ef-select-view-value" style="color:#94a3b8;">' + esc(placeholder) + '</span>' +
      '<i class="fa-solid fa-caret-down" style="margin-left:6px;color:#94a3b8;"></i></span>';
  }

  // 通用范围选择器预览（公司/职务级别/岗位）/ generic scope-selector preview
  function orgScopePreview(placeholder, types) {
    var id = 'org_' + Math.random().toString(36).slice(2, 9);
    return '<div class="ef-org-selector-wrap">'
      + '<div class="ef-org-selector" data-types="' + esc(types) + '" data-multiple="0" data-value="" data-target="' + id + '" data-placeholder="' + esc(placeholder) + '"></div>'
      + '<input type="hidden" id="' + id + '" name="" value="">'
      + '</div>';
  }

  var _svgSearch = '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-search" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter"><path d="M33.072 33.071c6.248-6.248 6.248-16.379 0-22.627-6.249-6.249-16.38-6.249-22.628 0-6.248 6.248-6.248 16.379 0 22.627 6.248 6.248 16.38 6.248 22.628 0Zm0 0 8.485 8.485"></path></svg>';

  // 部门选择器预览：与框架部门选择器结构一致 / department selector preview (matches the framework control)
  function departmentPreview(placeholder) {
    var id = 'dept_' + Math.random().toString(36).slice(2, 9);
    var cid = id + '_c';
    return '<div class="ef-deparment-element">'
      + '<span class="ef-department-view-single ef-department ef-department-view ef-department-view-size-medium ef-department-view-search ef-input-rounded" style="width:100%;text-align:left;" chosen="false" id="' + id + '" contentid="' + cid + '" data-search-url="/api/admin/org/department/searchByKey" data-modal-url="/admin/org/department/singleSelect">'
      + '<div class="ef-department-selection-container">'
      + '<div class="ef-department-selection"><span class="ef-department-selection-span"><ul></ul></span></div>'
      + '<input class="ef-department-view-input" placeholder="' + esc(placeholder) + '" mode="single" chose="false">'
      + '<input type="hidden" value="">'
      + '</div>'
      + '<span class="ef-department-view-value ef-department-view-value-hidden"></span>'
      + '<span class="ef-department-view-suffix show-department-modal"><span class="ef-department-view-icon">' + _svgSearch + '</span></span>'
      + '</span></div>'
      + '<div class="ef-trigger-popup ef-trigger-position-bl" trigger-placement="bl" style="z-index:1001;pointer-events:auto;min-width:260px;width:fit-content;" id="' + cid + '" parentid="' + id + '"><div class="ef-trigger-popup-wrapper"><div class="ef-trigger-content"><div class="ef-department-dropdown"><div class="ef-scrollbar ef-scrollbar-type-embed"><div class="ef-scrollbar-container ef-department-dropdown-list-wrapper"><ul class="ef-department-dropdown-list"></ul></div></div></div></div></div></div>';
  }

  // 公司选择器预览：框架已实现的公司选择器（通用范围选择器，types=company）
  // Company selector preview: the framework's dedicated company selector (scope selector, types=company).
  function companyPreview(placeholder) {
    return orgScopePreview(placeholder, 'company');
  }

  // 用户选择器预览：结构与真实用户选择器一致（含搜索结果下拉面板，输入关键字自动补齐）
  // User-selector preview matching the real control, including its search-result dropdown panel.
  function userPreview(placeholder) {
    var id = 'user_' + Math.random().toString(36).slice(2, 9);
    var cid = id + '_c';
    return '<span class="ef-user-view-single ef-user ef-user-view ef-user-view-size-medium ef-user-view-search ef-input-rounded" style="width:100%;" chosen="false" id="' + id + '" contentid="' + cid + '" data-search-url="/api/admin/org/user/searchByKey" data-modal-url="/admin/org/user/singleSelect">'
      + '<div class="ef-user-selection-container">'
      + '<div class="ef-user-selection"><span class="ef-user-selection-span"><ul></ul></span></div>'
      + '<input class="ef-user-view-input" placeholder="' + esc(placeholder) + '" mode="single" chose="false">'
      + '<input type="hidden" value="">'
      + '</div>'
      + '<span class="ef-user-view-value ef-user-view-value-hidden"></span>'
      + '<span class="ef-user-view-suffix show-user-modal"><span class="ef-user-view-icon">' + _svgSearch + '</span></span>'
      + '</span>'
      + '<div class="ef-trigger-popup ef-trigger-position-bl" trigger-placement="bl" style="z-index:1001;pointer-events:auto;min-width:300px;width:100%;display:none;" id="' + cid + '" parentid="' + id + '">'
      + '<div class="ef-trigger-popup-wrapper"><div class="ef-trigger-content"><div class="ef-user-dropdown">'
      + '<div class="ef-scrollbar ef-scrollbar-type-embed"><div class="ef-scrollbar-container ef-user-dropdown-list-wrapper">'
      + '<ul class="ef-user-dropdown-list"></ul>'
      + '</div></div></div></div></div></div>';
  }

  function uploadPreview(text, icon) {
    return '<span class="ef-upload-zone" style="display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border:1px dashed #cbd5e1;border-radius:6px;color:#94a3b8;font-size:12.5px;">' +
      '<i class="' + icon + '"></i>' + esc(text) + '</span>';
  }

  function optionPreview(kind) {
    // 与运行期一致的单选/复选标记；整个选项可点 / same markup as runtime, full-option hit area
    var html = '';
    for (var i = 0; i < 2; i++) {
      var checked = (kind === 'radio' && i === 0);
      html += '<label class="ef-' + kind + (checked ? ' ef-' + kind + '-checked' : '') + '">'
        + '<input type="' + kind + '" disabled' + (checked ? ' checked' : '') + ' class="ef-' + kind + '-target">'
        + '<span class="ef-icon-hover ef-' + kind + '-icon-hover' + (checked ? ' ef-icon-hover-disabled' : '') + '">'
        + '<span class="ef-' + kind + '-icon"></span>'
        + '</span>'
        + '<span class="ef-' + kind + '-label">' + esc(t('formControl.optionLabel')) + (i + 1) + '</span>'
        + '</label>';
    }
    return html;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function bindFieldToRow($row, fieldName, fieldType, label) {
    $row.find('.ef-form-label').each(function() {
      $(this).attr('data-field-name', fieldName).find('label').text(label);
    });
    $row.find('.ef-form-widget').each(function() {
      var $widget = $(this);
      $widget.attr('data-field-name', fieldName).attr('data-field-type', fieldType);
      var hasRealContent = $widget.children().not('.ef-component-close-btn').not('.unbound-placeholder').length > 0;
      if (!hasRealContent) {
        $widget.empty();
        $widget.append(getWidgetHtml(fieldType));
      }
    });
    if ($row.find('> .drag-handle').length === 0) {
      $row.prepend('<div class="drag-handle" draggable="true"><i class="fa fa-grip-vertical"></i></div>');
    }
    // 已插入文档的行：立即挂载组织类选择器，避免刚绑定后控件看不见
    // Row already in the document: mount org selectors immediately so the control is visible.
    if ($row.closest('body').length && typeof window.efHydrateAllOrgWidgets === 'function') {
      window.efHydrateAllOrgWidgets();
    }
  }

  function findExistingRowByType(fieldType) {
    var $rows = $('.editor-field-row');
    var $match = $rows.filter(function() {
      return $(this).find('.ef-form-widget').data('field-type') === fieldType;
    });
    if ($match.length) return $match.first();
    var $any = $rows.filter(function() {
      return $(this).find('.ef-form-widget').data('field-type');
    });
    return $any.length ? $any.first() : null;
  }

  function buildEmptyRow() {
    var $newRow = $([
      '<div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal editor-field-row">',
        '<div class="ef-col ef-col-8 ef-form-item-label-col editor-col">',
          '<div class="ef-component ef-form-label">',
            '<label class="ef-form-item-label"></label>',
          '</div>',
        '</div>',
        '<div class="ef-col ef-col-16 ef-form-item-wrapper-col editor-col">',
          '<div class="ef-form-item-content-wrapper">',
            '<div class="ef-form-item-content ef-form-item-content-flex">',
              '<div class="ef-component ef-form-widget">',
              '</div>',
            '</div>',
          '</div>',
        '</div>',
      '</div>'
    ].join(''));
    $newRow.prepend('<div class="drag-handle" draggable="true"><i class="fa fa-grip-vertical"></i></div>');
    return $newRow;
  }

  function appendRow($newRow) {
    // 只写入真实画布，避免把克隆到结构弹窗里的 .section-content 当作落点
    // Only target the real canvas, not the cloned .section-content inside the structure modal.
    var $canvas = $('#canvas');
    var $itemBlock = ($canvas.length ? $canvas : $(document)).find('.item-block').last();
    if ($itemBlock.length) {
      $itemBlock.closest('.ef-row').before($newRow);
      return;
    }
    var $sectionContent = ($canvas.length ? $canvas : $(document)).find('.section-content').first();
    if (!$sectionContent.length) { $sectionContent = $('.section-content').first(); }
    $sectionContent.append($newRow);
  }

  function createBoundRow(fieldName, fieldType, label, opts) {
    opts = opts || {};
    var $newRow;
    var $template = opts.fresh ? null : findExistingRowByType(fieldType);

    if ($template) {
      $newRow = $template.clone(true, true);
      $newRow.removeAttr('style').removeClass('dragging drop-target');
    } else {
      $newRow = buildEmptyRow();
    }

    bindFieldToRow($newRow, fieldName, fieldType, label);
    appendRow($newRow);
    // 新行刚插入：立即挂载组织类选择器（职务级别/岗位/公司等）
    // Newly appended row: mount org selectors right away (position level / position / company).
    if (typeof window.efHydrateAllOrgWidgets === 'function') { window.efHydrateAllOrgWidgets(); }

    if (!opts.silent && window.$.alert) {
      window.$.alert.success('\u5df2\u7ed1\u5b9a\u5b57\u6bb5: ' + label);
    }

    return $newRow;
  }

  // 生成独立控件字段名（与实体属性名不冲突）/ generate a field name for a standalone control.
  function generateFieldName(fieldType) {
    var base = 'f_' + String(fieldType).replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
    var n = 1;
    ($('#canvas').length ? $('#canvas') : $(document)).find('.editor-field-row').each(function() {
      var nm = $(this).find('.ef-form-widget').attr('data-field-name') || '';
      if (nm.indexOf(base + '_') === 0) {
        var k = parseInt(nm.substring((base + '_').length), 10);
        if (!isNaN(k) && k >= n) n = k + 1;
      }
    });
    return base + '_' + n;
  }

  function selectRow($row) {
    if (!$row || !$row.length) return;
    var $widget = $row.find('.ef-form-widget');
    if (!$widget.length) return;
    $('.ef-component').removeClass('selected');
    $widget.addClass('selected');
    $(document).trigger('componentSelected', [$widget[0]]);
  }

  // 供「表单控件」调色板调用：创建独立控件字段 / called by the form-control palette.
  window.efCreateFormField = function(fieldType, label) {
    // 合并后的「文本」以纯文本模式落地，内容类型在属性面板切换
    // The merged "Text" block starts as plain text; its content type is switched in the panel.
    var canvasType = (fieldType === 'textBlock') ? 'descriptionText' : fieldType;
    var fieldName = generateFieldName(fieldType);
    var $row = createBoundRow(fieldName, canvasType, label, { fresh: true, silent: true });
    if (fieldType === 'textBlock') {
      // 文本占满整行/整格，且不显示字段标题 / text fills the row or cell and has no field label
      var $textWidget = $row.find('.ef-form-widget');
      $textWidget.addClass('ef-text-block').css({ width: '100%', display: 'flex' });
      $textWidget.empty().append(window.efFormWidgetHtml ? window.efFormWidgetHtml('textBlock') : '');
      $row.find('.ef-form-label').attr('data-hide-label', 'true');
    }
    if (fieldType === 'graphic' || fieldType === 'badge') {
      // 文字图形/徽章本身就是标签，不重复显示字段标题 / the graphic is the label itself
      $row.find('.ef-form-label').attr('data-hide-label', 'true');
    }
    selectRow($row);
    if (window.efPromptFieldAlias) { window.efPromptFieldAlias(); }
    return fieldName;
  };

  // 供画布拖拽到表格单元格等场景使用：返回单个控件预览 HTML / 生成字段名
  // Exposed for dropping a control into a table cell etc.: widget preview HTML / field name.
  window.efFormWidgetHtml = function (fieldType) { return getWidgetHtml(fieldType); };
  window.efNewFieldName = function (fieldType) { return generateFieldName(fieldType); };

  $(document).on('click', '.model-properties table tr td', function(e) {
    e.stopPropagation();

    var $td = $(this);
    var $tr = $td.closest('tr');
    var fieldName = $tr.data('field-name');
    var fieldType = $tr.data('field-type');
    var label = $tr.data('label');
    var isLabelCell = $td.index() === 0;

    var $targetRow = null;
    if (activeComponent) {
      $targetRow = $(activeComponent).closest('.editor-field-row');
    }
    if (!$targetRow || !$targetRow.length) {
      $targetRow = $('.unbound-placeholder').closest('.editor-field-row').first();
    }
    if (!$targetRow || !$targetRow.length) {
      var $selectedCol = window.__selectedEmptyCol__ ? $(window.__selectedEmptyCol__) : null;
      if ($selectedCol && $selectedCol.length) {
        $targetRow = $selectedCol.closest('.editor-field-row');
      }
    }

    if ($targetRow && $targetRow.length) {
      if (isLabelCell) {
        var $label = $targetRow.find('.ef-form-label');
        if (!$label.length) {
          $targetRow.find('.ef-form-item-label-col')
            .append('<div class="ef-component ef-form-label"><label class="ef-form-item-label"></label></div>');
          $label = $targetRow.find('.ef-form-label');
        }
        $label.attr('data-field-name', fieldName).find('label').text(label);
        var $widget = $targetRow.find('.ef-form-widget');
        if ($widget.length) {
          $widget.attr('data-field-name', fieldName);
        }
      } else {
        var $widget = $targetRow.find('.ef-form-widget');
        if (!$widget.length) {
          $targetRow.find('.ef-form-item-content-flex')
            .append('<div class="ef-component ef-form-widget"></div>');
        }
        bindFieldToRow($targetRow, fieldName, fieldType, label);
      }

      // 清除空列选中状态
      $('.editor-col.selected').removeClass('selected');
      window.__selectedEmptyCol__ = null;
    } else {
      createBoundRow(fieldName, fieldType, label);
    }

    if (window.$.alert) {
      window.$.alert.success('\u5df2\u7ed1\u5b9a\u5b57\u6bb5: ' + label);
    }
  });

  // 统一组件目录：点击表单控件（kind=field）新建独立控件 / unified catalog: click a field control
  $(document).on('click', '.designer-palette .palette-item[data-kind="field"]', function() {
    var fieldType = $(this).data('field-type') || $(this).attr('data-field-type');
    var label = $(this).data('label') || fieldType;
    if (!fieldType) return;
    window.efCreateFormField(fieldType, label);
  });
  // 进度条：设计画布的默认配置与即时预览 / progress bar defaults & canvas preview
  var PROGRESS_DEFAULTS = {
    'progress-source': 'fixed',
    'progress-value': '0.6',
    'progress-scale': 'ratio',
    'progress-show-text': 'right',
    'progress-decimals': '0',
    'progress-height': '8',
    'progress-rounded': 'true',
    'progress-color': '#3370ff',
    'progress-track-color': '#e2e8f0',
    'progress-empty-text': '\u2014'
  };

  function ensureProgressDefaults($w) {
    Object.keys(PROGRESS_DEFAULTS).forEach(function (key) {
      if ($w.attr('data-' + key) === undefined) {
        $w.attr('data-' + key, PROGRESS_DEFAULTS[key]);
      }
    });
  }

  function progressPreviewPercent($w) {
    var source = $w.attr('data-progress-source') || 'fixed';
    var scale = $w.attr('data-progress-scale') || 'ratio';
    if (source === 'fixed') {
      var value = parseFloat($w.attr('data-progress-value'));
      if (isNaN(value)) { return null; }
      return scale === 'ratio' ? value * 100 : value;
    }
    // 绑定字段/比值在设计态没有真实数据：用示例值 / sample value in design mode
    return 60;
  }

  // 初始化单个进度条控件（补齐默认属性并绘制画布预览）
  // Initialize one progress widget: fill defaults and paint the canvas preview.
  window.efInitProgressWidget = function ($w) {
    if (!$w || !$w.length) { return; }
    ensureProgressDefaults($w);
    if (window.efPaintProgress) {
      window.efPaintProgress($w, progressPreviewPercent($w));
    }
  };

  function hydrateProgressWidgets() {
    $('.ef-form-widget[data-field-type="progress"]').each(function () {
      window.efInitProgressWidget($(this));
    });
  }
  window.efHydrateProgressWidgets = hydrateProgressWidgets;

  // 已保存的穿梭框若是旧的双栏内联样式，替换为新的选择器外观
  // Upgrade saved transfer widgets from the old inline dual-list preview to the selector view.
  function hydrateTransferWidgets() {
    $('.ef-form-widget[data-field-type="transfer"]').each(function () {
      var $w = $(this);
      if (!$w.find('.ef-transfer-view').length) {
        $w.empty().append(getWidgetHtml('transfer'));
      }
      $w.find('.ef-transfer-view').toggleClass('ef-input-rounded', $w.attr('data-rounded') !== 'false');
    });
  }
  window.efHydrateTransferWidgets = hydrateTransferWidgets;

  // 已保存的国家地区控件：补齐三级预览，并按 data-rounded 同步圆角
  // Upgrade saved countryRegion widgets to the 3-level preview and apply the rounded flag.
  function hydrateCountryRegionWidgets() {
    $('.ef-form-widget[data-field-type="countryRegion"]').each(function () {
      var $w = $(this);
      if (!$w.find('.ef-country-region-view').length) {
        $w.empty().append(getWidgetHtml('countryRegion'));
      }
      $w.find('.ef-country-region-view').toggleClass('ef-input-rounded', $w.attr('data-rounded') !== 'false');
    });
  }
  window.efHydrateCountryRegionWidgets = hydrateCountryRegionWidgets;

  // 语言控件：按「采用区域设置（Locale）」同步画布预览占位文案（语言 / 区域设置）
  // Language widgets: sync the canvas placeholder text for language vs locale mode.
  function hydrateLanguageWidgets() {
    $('.ef-form-widget[data-field-type="language"], .ef-form-widget[data-field-type="locale"]').each(function () {
      var $w = $(this);
      var useLocale = $w.attr('data-field-type') === 'locale' || $w.attr('data-use-locale') === 'true';
      var custom = String($w.attr('data-placeholder') || '').trim();
      var label = custom || t(useLocale ? 'formControl.pickLocale' : 'formControl.pickLanguage');
      $w.find('.ef-select-view-value').first().text(label);
      $w.find('.ef-select-view-input').first().attr('placeholder', label);
    });
  }
  window.efHydrateLanguageWidgets = hydrateLanguageWidgets;

  // 画布中已保存的组织类控件（用户/部门/公司/职务级别/岗位）若是旧占位样式，替换为框架真实选择器结构
  // Upgrade saved org controls (user/department/company/position level/position) to the framework selectors.
  function hydrateOrgWidgets() {
    $('.ef-form-widget[data-field-type="user"]').each(function () {
      var $w = $(this);
      if (!$w.find('.ef-user-view-single').length) { $w.empty().append(getWidgetHtml('user')); }
      $w.find('.ef-user-view').toggleClass('ef-input-rounded', $w.attr('data-rounded') !== 'false');
      $w.find('.ef-user-view-input').attr('mode', $w.attr('data-multiple') === 'true' ? 'multiple' : 'single');
    });
    $('.ef-form-widget[data-field-type="department"]').each(function () {
      var $w = $(this);
      if (!$w.find('.ef-department-view-single').length) { $w.empty().append(getWidgetHtml('department')); }
      $w.find('.ef-department-view').toggleClass('ef-input-rounded', $w.attr('data-rounded') !== 'false');
      $w.find('.ef-department-view-input').attr('mode', $w.attr('data-multiple') === 'true' ? 'multiple' : 'single');
    });
    // 多选部门：初始化“一键清空”按钮 / init the clear-all button for multiple-select controls
    if (window.efSetupDeptClearAll) { window.efSetupDeptClearAll(); }
    // 公司/职务级别/岗位：通用范围选择器 / company, position level & position: generic scope selector
    var scopeTypes = { company: 'company', positionLevel: 'positionLevel', position: 'position' };
    Object.keys(scopeTypes).forEach(function (fieldType) {
      $('.ef-form-widget[data-field-type="' + fieldType + '"]').each(function () {
        var $w = $(this);
        if (!$w.find('.ef-org-selector').length) { $w.empty().append(getWidgetHtml(fieldType)); }
        var $sel = $w.find('.ef-org-selector');
        $sel.attr('data-types', scopeTypes[fieldType]);
        $sel.attr('data-multiple', $w.attr('data-multiple') === 'true' ? '1' : '0');
        // 设计器「占位文本」优先 / the designer's placeholder wins
        var ph = $w.attr('data-placeholder') || $sel.attr('data-placeholder') || '';
        if (ph) {
          $sel.attr('data-placeholder', ph);
          $sel.find('.scope-search').attr('placeholder', ph);
        }
        // 通用范围选择器是空容器，需要实例化后才可见 / the scope selector is an empty container until instantiated
        if (window.EfScopeSelector && $sel.length) {
          var inst = $sel.data('efScopeInstance');
          if (!inst && !$sel.data('efScopeInit')) {
            $sel.data('efScopeInit', true);
            try {
              new window.EfScopeSelector($sel[0], {
                types: [scopeTypes[fieldType]],
                value: [],
                multiple: $w.attr('data-multiple') === 'true',
                placeholder: ph || undefined
              });
            } catch (err) { /* ignore */ }
          } else if (inst) {
            // 已由声明式初始化（默认多选）挂载时，按控件属性校正 / fix the mode when declarative init ran first
            if (typeof inst.setMultiple === 'function') { inst.setMultiple($w.attr('data-multiple') === 'true'); }
            if (ph) {
              inst.options.placeholder = ph;
              if (inst.$search) { inst.$search.attr('placeholder', ph); }
            }
          }
        }
        $w.toggleClass('ef-widget-no-border', $w.attr('data-border') === 'false');
        $w.toggleClass('ef-widget-no-rounded', $w.attr('data-rounded') === 'false');
      });
    });
    // 重新挂载后校正必填/常规底色 / re-apply backgrounds after hydrating the control markup
    if (typeof window.efApplyRequiredBg === 'function') {
      $('.ef-form-widget[data-required="true"], .ef-form-widget[data-regular-bg]').each(function () {
        try { window.efApplyRequiredBg(this); } catch (err) { /* ignore */ }
      });
    }
  }
  window.efHydrateOrgWidgets = hydrateOrgWidgets;
  var hydrateAll = function () {
    hydrateOrgWidgets();
    hydrateProgressWidgets();
    hydrateTransferWidgets();
    hydrateCountryRegionWidgets();
    hydrateLanguageWidgets();
    // 人员控件重建后补上「一键清空」按钮 / re-add the clear-all button after re-rendering user widgets
    if (typeof window.efSetupUserClearAll === 'function') { window.efSetupUserClearAll(); }
  };
  // 供新建/拖拽控件后立即挂载 / call right after creating or dropping a control
  window.efHydrateAllOrgWidgets = hydrateAll;
  $(document).ready(hydrateAll);
  $(document).on('cell-selection-changed', hydrateAll);

})();
