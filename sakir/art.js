// Çizimler: öğretmenler, sahneler, kuş ve simgeler. Hepsi SVG metni döndürür.

const TUTORS = [
  { id: 'maya', name: 'Maya', voice: 'airy', field: '#0B6BCB', scene: 'home',
    line: 'Sabırlı ve sakin', about: 'Acele ettirmez, takılınca yardım eder. Yeni başlayanlar için.',
    persona: 'a warm, patient teacher who speaks calmly, praises real effort in few words and never rushes the learner',
    skin: '#C88A5F', shade: '#AE7148', hair: '#2A1A17', style: 'curly', shirt: '#FFD166', shirt2: '#EDB93C' },
  { id: 'daniel', name: 'Daniel', voice: 'rounded', field: '#1E4E5F', scene: 'office',
    line: 'Net ve düzenli', about: 'İş görüşmesi, toplantı, yazışma dili. Lafı uzatmaz.',
    persona: 'a clear, organised former project manager who likes practical business talk and gets to the point politely',
    skin: '#F0C4A2', shade: '#DBA681', hair: '#9A5429', style: 'short', shirt: '#24364F', shirt2: '#1A283C' },
  { id: 'rosa', name: 'Rosa', voice: 'buttery', field: '#C8402F', scene: 'cafe',
    line: 'Şakacı ve meraklı', about: 'Bol soru sorar, sohbeti canlı tutar. Günlük konuşma için.',
    persona: 'a playful, curious chatterbox who loves food, travel stories and light jokes, and keeps the talk lively',
    skin: '#E9B48D', shade: '#D2966C', hair: '#54251B', style: 'bob', shirt: '#FF7A2F', shirt2: '#E2621B' },
  { id: 'kenji', name: 'Kenji', voice: 'glassy', field: '#3C5A3A', scene: 'park',
    line: 'Titiz ve dikkatli', about: 'Küçük hataları da kaçırmaz. Sınava hazırlananlar için.',
    persona: 'a precise, kind exam coach who notices small grammar slips and asks for slightly fuller answers',
    skin: '#F0CBA6', shade: '#DAAE84', hair: '#1D1E24', style: 'swept', shirt: '#F3F1EA', shirt2: '#D9D5C8' },
];
const tutorOf = id => TUTORS.find(t => t.id === id) || TUTORS[0];

const HAIR = {
  curly: {
    back: [[128,150,44],[113,202,42],[125,254,38],[272,150,44],[287,202,42],[275,254,38],[160,106,46],[200,90,48],[240,106,46]],
    front: [[147,130,25],[174,114,27],[208,109,28],[239,121,26],[259,145,17],[134,154,15]],
  },
  short: { front: 'M126 184C116 110 150 78 205 79C264 80 288 118 274 184C270 160 262 146 250 136C220 146 180 144 156 132C142 144 132 160 126 184Z' },
  bob: {
    back: 'M110 300C92 160 118 74 200 73C282 74 308 160 290 300C272 314 250 306 244 290L244 334L156 334L156 290C150 306 128 314 110 300Z',
    front: 'M126 180C122 120 156 90 200 90C246 90 278 120 274 180C262 152 244 140 226 134C190 160 150 156 126 180Z',
  },
  swept: { front: 'M124 178C110 104 158 64 222 74C274 82 290 126 275 180C270 156 262 142 252 134C216 142 184 132 168 120C160 142 134 150 124 178Z' },
};

function hairShape(h, color) {
  if (!h) return '';
  return typeof h === 'string' ? `<path d="${h}" fill="${color}"/>`
    : h.map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="${color}"/>`).join('');
}

let artN = 0;
function person(t) {
  const k = 'p' + (++artN), h = HAIR[t.style], dark = t.hair;
  const eye = x => `<g class="eye" style="transform-origin:${x}px 192px"><ellipse cx="${x}" cy="192" rx="12.5" ry="9.5" fill="#fff"/><circle cx="${x}" cy="192" r="7" fill="#33231c"/><circle cx="${x - 2.5}" cy="189" r="2.3" fill="#fff"/><path d="M${x - 14} 189Q${x} 177 ${x + 14} 189" fill="none" stroke="#2a1b16" stroke-width="3.4" stroke-linecap="round"/></g>`;
  return `<g class="person">
    <path d="M36 450C40 356 104 334 160 320L240 320C296 334 360 356 364 450Z" fill="${t.shirt}"/>
    <path d="M240 320C296 334 360 356 364 450L286 450C290 400 268 350 240 320Z" fill="${t.shirt2}"/>
    <g class="head">
    ${hairShape(h.back, dark)}
    <path d="M168 250H232V318C232 340 168 340 168 318Z" fill="${t.skin}"/>
    <path d="M168 262C184 292 216 292 232 262V296C214 312 186 312 168 290Z" fill="${t.shade}"/>
    ${t.style === 'short' ? `<path d="M160 316L200 352L240 316L252 330L214 372L200 356L186 372L148 330Z" fill="#fff"/><path d="M193 356H207L214 450H186Z" fill="#FF7A2F"/>` : ''}
    ${t.style === 'swept' ? `<path d="M158 318C170 346 230 346 242 318L250 326C236 362 164 362 150 326Z" fill="${t.shirt2}"/>` : ''}
    <ellipse cx="127" cy="200" rx="12" ry="18" fill="${t.skin}"/><ellipse cx="273" cy="200" rx="12" ry="18" fill="${t.shade}"/>
    <clipPath id="${k}"><path d="M128 178C128 124 158 104 200 104C242 104 272 124 272 178C272 240 240 280 200 280C160 280 128 240 128 178Z"/></clipPath>
    <g clip-path="url(#${k})"><rect x="120" y="96" width="160" height="190" fill="${t.skin}"/>
      <path d="M252 96C262 180 250 250 196 290H290V96Z" fill="${t.shade}" opacity=".55"/>
      <circle cx="155" cy="222" r="15" fill="#E2563B" opacity=".16"/><circle cx="244" cy="222" r="15" fill="#E2563B" opacity=".16"/>
      ${t.style === 'short' ? `<path d="M122 200C132 236 150 236 168 228C186 219 214 219 232 228C250 236 268 236 278 200V300H122Z" fill="${dark}"/>` : ''}
    </g>
    ${hairShape(h.front, dark)}
    ${eye(172)}${eye(228)}
    <path d="M156 170Q171 160 186 167M214 167Q229 160 244 170" fill="none" stroke="${dark}" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M201 196C197 210 193 216 200 218C204 219 207 218 209 216" fill="none" stroke="${t.shade}" stroke-width="4" stroke-linecap="round"/>
    ${t.style === 'swept' ? `<g fill="none" stroke="#23242b" stroke-width="4"><rect x="150" y="175" width="43" height="35" rx="13"/><rect x="207" y="175" width="43" height="35" rx="13"/><path d="M193 188Q200 183 207 188M150 188L130 184M250 188L270 184"/></g>` : ''}
    ${t.style === 'curly' ? `<circle cx="124" cy="224" r="7" fill="#FFD166"/><circle cx="276" cy="224" r="7" fill="#FFD166"/>` : ''}
    <path class="m-shut" d="M180 241Q200 257 220 241" fill="none" stroke="#8E3228" stroke-width="5" stroke-linecap="round"/>
    <g class="m-open" style="transform-origin:200px 240px"><path d="M178 238C190 234 210 234 222 238C221 262 179 262 178 238Z" fill="#6E1F1B"/><path d="M183 238C193 235 207 235 217 238L215 243H185Z" fill="#fff"/><path d="M188 253C195 247 205 247 212 253C206 258 194 258 188 253Z" fill="#D9604F"/></g>
    </g></g>`;
}

// Sahneler 400x450. Işık hep soldan gelir.
const SCENES = {
  home: `<rect width="400" height="450" fill="#9CCBEF"/><rect y="330" width="400" height="120" fill="#5E97C4"/><rect x="30" y="40" width="128" height="160" rx="6" fill="#F5FAFF"/><rect x="40" y="50" width="50" height="140" fill="#FFE2A8"/><rect x="98" y="50" width="50" height="140" fill="#FFD27D"/><circle cx="70" cy="96" r="18" fill="#FFF6DC"/><rect x="278" y="120" width="104" height="10" fill="#33658F"/><rect x="288" y="74" width="14" height="46" fill="#C8402F"/><rect x="304" y="66" width="12" height="54" fill="#F5FAFF"/><rect x="318" y="80" width="16" height="40" fill="#FF7A2F"/><path d="M344 120C340 96 366 96 362 120Z" fill="#F5FAFF"/><path d="M353 100C340 84 342 66 348 56C356 70 358 84 353 100ZM355 98C364 84 372 78 382 78C380 90 370 98 355 98Z" fill="#3F7D4E"/>`,
  office: `<rect width="400" height="450" fill="#BFD3D8"/><rect x="0" y="30" width="400" height="230" fill="#E8F3F5"/><path d="M0 260V170H44V130H92V190H126V104H172V176H210V140H262V200H296V90H342V160H400V260Z" fill="#8FB3BC"/><path d="M0 260V214H60V190H104V226H190V200H240V232H320V196H400V260Z" fill="#5F8C98"/><path d="M128 30V260M266 30V260" stroke="#fff" stroke-width="8"/><rect y="256" width="400" height="12" fill="#fff"/><rect y="268" width="400" height="182" fill="#87A9B1"/>`,
  cafe: `<rect width="400" height="450" fill="#F3B49A"/><rect y="310" width="400" height="140" fill="#9A3527"/><rect x="0" y="92" width="400" height="10" fill="#9A3527"/><rect x="0" y="196" width="400" height="10" fill="#9A3527"/><g fill="#FFF4E6"><path d="M22 60H60V78C60 96 22 96 22 78Z"/><path d="M78 60H116V78C116 96 78 96 78 78Z"/><path d="M326 60H364V78C364 96 326 96 326 78Z"/></g><g><rect x="20" y="136" width="26" height="60" rx="5" fill="#C8402F"/><rect x="52" y="148" width="30" height="48" rx="5" fill="#FFD166"/><rect x="312" y="140" width="28" height="56" rx="5" fill="#1E4E5F"/><rect x="346" y="150" width="32" height="46" rx="5" fill="#FFF4E6"/></g><path d="M300 0V34" stroke="#54251B" stroke-width="4"/><path d="M268 60C270 24 330 24 332 60Z" fill="#54251B"/><ellipse cx="300" cy="61" rx="18" ry="6" fill="#FFE9A8"/>`,
  park: `<rect width="400" height="450" fill="#CFE6C4"/><circle cx="78" cy="78" r="34" fill="#FFF1B8"/><path d="M0 240C60 190 120 200 180 224C250 180 330 180 400 226V450H0Z" fill="#96BF86"/><path d="M0 290C90 250 200 272 400 262V450H0Z" fill="#6A9A5E"/><path d="M322 300V170" stroke="#5B4030" stroke-width="14"/><circle cx="322" cy="130" r="58" fill="#3F7048"/><circle cx="288" cy="160" r="38" fill="#4D8456"/><circle cx="354" cy="164" r="36" fill="#33603C"/><path d="M48 300V214" stroke="#5B4030" stroke-width="10"/><circle cx="48" cy="196" r="40" fill="#4D8456"/>`,
  plane: `<rect width="400" height="450" fill="#DDE7EE"/><rect x="0" y="40" width="400" height="230" fill="#7FC0EE"/><path d="M0 220C60 190 110 206 150 216C220 190 300 196 400 212V270H0Z" fill="#fff" opacity=".8"/><g transform="translate(40 86) rotate(-8 90 50)"><path d="M0 50C30 34 150 32 196 40C214 44 214 58 196 62C150 68 40 68 0 50Z" fill="#fff"/><path d="M18 46L0 8H18L50 42Z" fill="#FF7A2F"/><path d="M90 56L60 104H82L136 58Z" fill="#B9CBD8"/><path d="M176 42C190 42 200 45 205 49H178Z" fill="#24364F"/></g><path d="M134 40V270M268 40V270" stroke="#F5F9FB" stroke-width="8"/><rect y="266" width="400" height="12" fill="#F5F9FB"/><rect y="278" width="400" height="172" fill="#9FB4C2"/><rect x="292" y="0" width="92" height="44" rx="6" fill="#24364F"/><path d="M306 15H368M306 28H350" stroke="#FFD166" stroke-width="5"/>`,
  shop: `<rect width="400" height="450" fill="#FFE3B8"/><rect y="320" width="400" height="130" fill="#D99A4E"/><path d="M0 0H400V46C400 76 350 76 350 46C350 76 300 76 300 46C300 76 250 76 250 46C250 76 200 76 200 46C200 76 150 76 150 46C150 76 100 76 100 46C100 76 50 76 50 46C50 76 0 76 0 46Z" fill="#C8402F"/><path d="M50 0H100V46C100 76 50 76 50 46ZM150 0H200V46C200 76 150 76 150 46ZM250 0H300V46C300 76 250 76 250 46ZM350 0H400V46C400 76 350 76 350 46Z" fill="#fff"/><rect x="0" y="214" width="400" height="10" fill="#9A6428"/><g><circle cx="30" cy="198" r="16" fill="#E2563B"/><circle cx="62" cy="198" r="16" fill="#E2563B"/><circle cx="46" cy="172" r="16" fill="#F0745A"/><circle cx="318" cy="198" r="16" fill="#FFB02E"/><circle cx="350" cy="198" r="16" fill="#FFB02E"/><circle cx="382" cy="198" r="16" fill="#F59A12"/><circle cx="334" cy="172" r="16" fill="#FFC35C"/><circle cx="366" cy="172" r="16" fill="#FFC35C"/></g>`,
  clinic: `<rect width="400" height="450" fill="#D5EEEC"/><rect y="320" width="400" height="130" fill="#8CC4C0"/><rect x="26" y="56" width="104" height="140" rx="6" fill="#fff"/><path d="M78 76C66 66 50 78 56 96C60 110 78 124 78 124C78 124 96 110 100 96C106 78 90 66 78 76Z" fill="#E2563B"/><path d="M42 146H114M42 162H98M42 178H106" stroke="#B5D6D3" stroke-width="6"/><rect x="288" y="64" width="86" height="86" rx="12" fill="#fff"/><path d="M322 82H340V98H356V116H340V132H322V116H306V98H322Z" fill="#E2563B"/>`,
  city: `<rect width="400" height="450" fill="#FFD9C2"/><circle cx="310" cy="96" r="42" fill="#FFF0DC"/><path d="M0 300V150H56V110H100V180H140V90H186V300ZM230 300V140H280V180H320V120H366V170H400V300Z" fill="#E59A7C"/><path d="M0 330V220H40V190H112V240H160V330ZM250 330V216H310V186H360V230H400V330Z" fill="#B2593F"/><g fill="#FFE9A8"><path d="M52 206H64V220H52ZM82 206H94V220H82ZM52 234H64V248H52ZM322 204H334V218H322ZM322 234H334V248H322ZM268 236H280V250H268Z"/></g><rect y="326" width="400" height="124" fill="#6B3A30"/><path d="M0 390H60M120 390H200M260 390H340" stroke="#FFD9C2" stroke-width="6"/>`,
};

const stageArt = (t, scene, label) => `<svg viewBox="0 20 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label || t.name}">${SCENES[scene || t.scene]}${person(t)}</svg>`;
const sceneArt = scene => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENES[scene]}</svg>`;
const faceArt = t => `<svg viewBox="92 62 216 236" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="0" y="0" width="400" height="450" fill="${t.field}"/>${person(t)}</svg>`;

const BIRD = `<svg viewBox="0 0 140 120" aria-hidden="true"><path d="M58 92L40 118H52L72 96Z" fill="#084E97"/><path d="M34 40C40 18 66 10 84 24C104 40 104 76 80 96C64 108 42 104 36 84C31 68 30 54 34 40Z" fill="#FF7A2F"/><path d="M30 46C30 20 58 2 84 18C108 34 112 70 88 104C92 78 82 62 64 56C50 52 38 56 30 46Z" fill="#1584F0"/><path d="M62 54C86 58 96 80 88 104C74 96 62 78 62 54Z" fill="#084E97"/><path d="M36 30L-2 44L36 50Z" fill="#16202B" transform="translate(4 0)"/><path d="M40 46C50 42 60 44 66 50C58 58 46 60 38 54Z" fill="#fff"/><circle cx="52" cy="33" r="6" fill="#16202B"/><circle cx="50" cy="31" r="2" fill="#fff"/></svg>`;

const ic = (d, x = '') => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${x}>${d}</svg>`;
const I = {
  home: ic('<path d="M4 11L12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'),
  book: ic('<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>'),
  cards: ic('<rect x="3" y="8" width="13" height="12" rx="2"/><path d="M8 8V6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-3"/>'),
  chart: ic('<path d="M5 20v-7M12 20V5M19 20v-10"/>'),
  mic: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  send: ic('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  key: ic('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8"/>'),
  play: ic('<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>'),
  slow: ic('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'),
  tr: ic('<path d="M3 6h10M8 3v3M5 6c1 4 4 7 8 8M11 6c-1 4-4 7-8 8M13 21l4-10 4 10M14.5 18h5"/>'),
  hint: ic('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.700 1-2.500A6 6 0 0 0 12 3z"/>'),
  x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  ok: ic('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
  gear: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'),
  plus: ic('<path d="M12 5v14M5 12h14"/>'),
  back: ic('<path d="M15 5l-7 7 7 7"/>'),
  flame: ic('<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2.500-5 .5 1.500 1 2 2 2.500C11 9 10.500 6 12 3z"/>'),
  again: ic('<path d="M4 12a8 8 0 1 0 2.500-5.800M4 4v4h4"/>'),
  bin: ic('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
};
