/* MAZGAL FROM HELL - herní data: chata, předměty, lotroviny, díly, hlášky, dokumenty.
   Všechny postavy, vynálezy a teorie jsou smyšlené. */
window.K = window.K || {};
(function (K) {
  'use strict';

  // ---------------------------------------------------------------- MÍSTNOSTI
  // s = pás, po kterém se chodí (L levý dvorek, G přízemí, C sklep), a..b = rozsah na ose x
  K.ROOMS = {
    yardl:  { s: 'L', a: -23,   b: -12.6, name: 'Zadní dvorek', out: true },
    bed:    { s: 'G', a: -12.4, b: -3.5,  name: 'Ložnice' },
    living: { s: 'G', a: -3.5,  b: 7,     name: 'Obývák' },
    work:   { s: 'G', a: 7,     b: 16.5,  name: 'Dílna' },
    porch:  { s: 'G', a: 16.5,  b: 24,    name: 'Veranda' },
    yardr:  { s: 'G', a: 24,    b: 34.6,  name: 'Dvorek', out: true },
    energo: { s: 'C', a: -15.4, b: 0,     name: 'Energocentrála' },
    server: { s: 'C', a: 0,     b: 16.4,  name: 'Serverovna' }
  };
  K.roomAt = function (s, x) {
    let last = null;
    for (const id in K.ROOMS) { const r = K.ROOMS[id]; if (r.s !== s) continue; if (x < r.b) return id; last = id; }
    return last;
  };
  K.STRIPS = { L: [-22.6, -13], G: [-12, 34.2], C: [-15, 16] };

  // Okno používá jen hráč. Cestička za chatou, poklop i žebřík slouží oběma.
  K.LINKS = {
    window: { a: { s: 'L', x: -13.1 }, b: { s: 'G', x: -11.7 }, len: 2.6, who: 'player', name: 'Okno do ložnice' },
    behind: { a: { s: 'L', x: -13.6 }, b: { s: 'G', x: 25.6 },  len: 10,  who: 'all',    name: 'Cestička za chatou' },
    hatch:  { a: { s: 'L', x: -14.8 }, b: { s: 'C', x: -14.4 }, len: 4.6, who: 'all',    name: 'Poklop do sklepa', room: 'energo' },
    ladder: { a: { s: 'G', x: 15.7 },  b: { s: 'C', x: 15.6 },  len: 4.6, who: 'all',    name: 'Žebřík do sklepa', room: 'server' }
  };

  // ---------------------------------------------------------------- MÍSTA
  // kind: use (Mazgal tu něco dělá), box (hledání předmětů), hide (úkryt), exit
  const S = K.SPOTS = {
    wood:     { kind: 'box',  x: -21.7, s: 'L', name: 'Hranice dřeva' },
    ibc:      { kind: 'use',  x: -19.8, s: 'L', name: 'Nádrž na dešťovku', act: 'Ranní hygiena', icon: '🚿', anim: 'wash', dur: 6 },
    solar:    { kind: 'use',  x: -17.8, s: 'L', name: 'Solární panely', act: 'Leští solární panely', icon: '☀️', anim: 'polish', dur: 7 },
    tarp:     { kind: 'hide', x: -16.2, s: 'L', name: 'Pod modrou plachtou' },

    bed:      { kind: 'use',  x: -10.9, s: 'G', name: 'Postel', act: 'Spí (s jedním okem na síti)', icon: '🛏️', anim: 'sleep', dur: 9 },
    underbed: { kind: 'hide', x: -9.9,  s: 'G', name: 'Pod postelí' },
    night:    { kind: 'box',  x: -8.85, s: 'G', name: 'Noční stolek' },
    wall:     { kind: 'use',  x: -7.5,  s: 'G', name: 'Zeď teorií', act: 'Rozvíjí teorii o Googlu', icon: '🧵', anim: 'theorize', dur: 7 },
    pcbed:    { kind: 'use',  x: -5.8,  s: 'G', name: 'Noční velín', act: 'Hádá se s umělou inteligencí', icon: '🤖', anim: 'type', dur: 7 },
    charger:  { kind: 'use',  x: -4.3,  s: 'G', name: 'Nabíjecí oltář', act: 'Kontroluje nabití telefonů', icon: '🔋', anim: 'checkphone', dur: 6 },

    closet:   { kind: 'hide', x: -2.7,  s: 'G', name: 'Skříň po babičce' },
    fridge:   { kind: 'use',  x: -1.35, s: 'G', name: 'Lednička s energeťáky', act: 'Doplňuje energii', icon: '🥫', anim: 'drink', dur: 6 },
    firewall: { kind: 'use',  x: 0.2,   s: 'G', name: 'Firewall z Androidů', act: 'Kontroluje firewall', icon: '📱', anim: 'inspect', dur: 7 },
    router:   { kind: 'use',  x: 1.75,  s: 'G', name: 'Postkvantový router', act: 'Ladí postkvantový router', icon: '📡', anim: 'tune', dur: 6 },
    pc:       { kind: 'use',  x: 3.1,   s: 'G', name: 'Počítač v obýváku', act: 'Googlí, co chystá Google', icon: '🖥️', anim: 'type', dur: 7 },
    chair:    { kind: 'use',  x: 4.65,  s: 'G', name: 'Oblíbené křeslo', act: 'Přemýšlí v křesle', icon: '🛋️', anim: 'sit', dur: 8 },
    drawer:   { kind: 'box',  x: 5.55,  s: 'G', name: 'Šuplík pod televizí' },
    tv:       { kind: 'use',  x: 6.15,  s: 'G', name: 'Stará televize', act: 'Kouká na videa', icon: '📺', anim: 'watch', dur: 7 },

    shelf:    { kind: 'box',  x: 7.95,  s: 'G', name: 'Regál se součástkami' },
    carton:   { kind: 'hide', x: 9.0,   s: 'G', name: 'Krabice od serveru' },
    bench:    { kind: 'use',  x: 10.55, s: 'G', name: 'Pokusný stůl', act: 'Pokus číslo 4 812', icon: '🔬', anim: 'tinker', dur: 8 },
    hdd:      { kind: 'use',  x: 12.2,  s: 'G', name: 'Analogový superpočítač', act: 'Počítá harddisky', icon: '💽', anim: 'count', dur: 7 },
    board:    { kind: 'use',  x: 13.55, s: 'G', name: 'Tabule s výpočty', act: 'Vědecká práce', icon: '🧮', anim: 'draw', dur: 7 },
    mixer:    { kind: 'use',  x: 14.75, s: 'G', name: 'Notifikační pult', act: 'Zkouší výstražná hlášení', icon: '🔔', anim: 'buttons', dur: 6 },

    slippers: { kind: 'use',  x: 17.35, s: 'G', name: 'Venkovní pantofle', act: 'Přezouvá se', icon: '🥿', anim: 'shoes', dur: 5 },
    trunk:    { kind: 'hide', x: 18.55, s: 'G', name: 'Truhla na verandě' },
    rocking:  { kind: 'use',  x: 19.95, s: 'G', name: 'Houpací křeslo', act: 'Medituje nad sítí', icon: '🪑', anim: 'rock', dur: 8 },
    cam:      { kind: 'use',  x: 21.4,  s: 'G', name: 'Kamera na stativu', act: 'Natáčí video', icon: '🎥', anim: 'record', dur: 8 },
    pot:      { kind: 'box',  x: 22.4,  s: 'G', name: 'Květináč s kabely' },
    mat:      { kind: 'use',  x: 23.4,  s: 'G', name: 'Rohožka', act: 'Otírá si pantofle', icon: '🧽', anim: 'wipe', dur: 3.5 },

    bush:     { kind: 'hide', x: 26.6,  s: 'G', name: 'Křoví' },
    antenna:  { kind: 'use',  x: 28.2,  s: 'G', name: 'Anténa na vesmír', act: 'Poslouchá vesmír', icon: '🛰️', anim: 'crank', dur: 7 },
    mailbox:  { kind: 'box',  x: 29.7,  s: 'G', name: 'Poštovní schránka' },
    wc:       { kind: 'use',  x: 31.3,  s: 'G', name: 'Kadibudka', act: 'Přemýšlí v kadibudce', icon: '🚽', anim: 'wcsit', dur: 7 },
    exit:     { kind: 'exit', x: 33.6,  s: 'G', name: 'Branka ven' },

    barrel:   { kind: 'hide', x: -12.7, s: 'C', name: 'Sud' },
    crate:    { kind: 'box',  x: -11.3, s: 'C', name: 'Bedna od brambor' },
    pyramid:  { kind: 'use',  x: -8.7,  s: 'C', name: 'Pyramidový zářič', act: 'Dobíjí se pod pyramidou', icon: '🔺', anim: 'meditate', dur: 8 },
    bike:     { kind: 'use',  x: -5.4,  s: 'C', name: 'Kolo-generátor', act: 'Šlape proud', icon: '🚲', anim: 'ride', dur: 7 },
    potato:   { kind: 'use',  x: -2.4,  s: 'C', name: 'Bramborová baterie', act: 'Měří brambory', icon: '🥔', anim: 'measure', dur: 6 },
    rack:     { kind: 'hide', x: 1.3,   s: 'C', name: 'Prázdný rack' },
    server:   { kind: 'use',  x: 3.6,   s: 'C', name: 'Domácí server', act: 'Kontroluje servery', icon: '🗄️', anim: 'type', dur: 7 },
    fan:      { kind: 'use',  x: 6.1,   s: 'C', name: 'Chlazení z větráků', act: 'Chladí si hlavu', icon: '🌀', anim: 'cool', dur: 6 },
    printer:  { kind: 'use',  x: 8.1,   s: 'C', name: 'Tiskárna výzkumu', act: 'Tiskne výzkum', icon: '🖨️', anim: 'read', dur: 7 },
    fuse:     { kind: 'use',  x: 10.1,  s: 'C', name: 'Pojistková skříň', act: 'Kontroluje pojistky', icon: '⚡', anim: 'buttons', dur: 5 },
    jars:     { kind: 'box',  x: 12.1,  s: 'C', name: 'Police se zavařeninami' }
  };
  for (const id in S) { S[id].id = id; S[id].room = K.roomAt(S[id].s, S[id].x); }

  // ---------------------------------------------------------------- PŘEDMĚTY
  K.ITEMS = {
    usb: ['Flashka', '💾'], foto: ['Fotky koček', '🐈'], usbcat: ['Flashka plná koček', '😼'],
    mouse: ['Rozbitá myš', '🖱️'], whoop: ['CD Nejlepší prdy 1998', '💿'], sim: ['SIM karta s budíkem', '⏰'],
    magnet: ['Obří magnet', '🧲'], floppy: ['Disketa AKTUALIZACE', '💾'], diary: ['Čtenářský deník 3. B', '📓'],
    toner: ['Přetlakovaný toner', '🧨'], paper: ['Čtvrtka', '📄'], crayons: ['Voskovky', '🖍️'], drawing: ['Výkres brambor', '🥔'],
    dice: ['Hrací kostky', '🎲'], foil: ['Alobal', '🌯'], sticker: ['Samolepka „1 %“', '🪫'], vhs: ['Kazeta Okna 98', '📼'],
    chilli: ['Chilli omáčka Peklo', '🌶️'], flour: ['Hladká mouka', '🌾'], glue: ['Vteřinové lepidlo', '🧴'],
    soap: ['Mazlavé mýdlo', '🧼'], saw: ['Pilka', '🪚'], klubko: ['Klubko kabelů', '🧶'], spring: ['Pružina z traktoru', '🌀'],
    filter: ['Filtr „Kočička“', '🐱'], paint: ['Černá barva', '🖌️'], dye: ['Modré barvivo', '🫐'], wrench: ['Klíč 13', '🔧'],
    banger: ['Dělobuch', '🧨'], string: ['Provázek', '🧵'], rocket: ['Dělobuch na provázku', '🚀'],
    oil: ['Olej na řetěz', '🛢️'], fork: ['Vidlička', '🍴'], cactus: ['Kaktus', '🌵'], poster: ['Plakát „Google tě má rád“', '💌']
  };
  K.RECIPES = [['usb', 'foto', 'usbcat'], ['paper', 'crayons', 'drawing'], ['banger', 'string', 'rocket']];

  // ---------------------------------------------------------------- LOTROVINY
  // t = čas přípravy, dur = délka reakce, seq = [čas, animace], fx = [čas, efekt, parametr]
  // to = kam Mazgal po reakci rovnou běží (kombo!), lure = past ho sama přivolá
  const P = K.PRANKS = {
    unplug: { spot: 'firewall', short: 'Odpojit telefon', name: 'Odpojit telefon z firewallu', hint: 'Dvacet telefonů. Kdo by si všiml jednoho?', pts: 100, t: 1.8, to: 'router', dur: 6,
      seq: [[0, 'inspect'], [1, 'shock'], [1.8, 'countfast'], [4, 'faint']], fx: [[0.8, 'fwred'], [1, 'alarm'], [4.6, 'thud'], [4.8, 'stars']] },
    ring: { spot: 'firewall', item: 'sim', short: 'Budík pro Androidy', name: 'Rozezvonit všechny Androidy naráz', hint: 'Jeden budík, dvacet reproduktorů.', pts: 150, t: 2, lure: true, to: 'charger', dur: 6.4,
      seq: [[0, 'answermany'], [3.8, 'spin'], [5.2, 'dizzy']], fx: [[0, 'phonesring'], [5.2, 'stars']] },
    cats: { spot: 'pc', item: 'usbcat', short: 'Kočky v Googlu', name: 'Nahradit výsledky Googlu kočkami', hint: 'Flashka sama nestačí. Chce to obsah.', pts: 140, t: 2.4, to: 'router', dur: 6.4,
      seq: [[0, 'type'], [1.4, 'shock'], [2.4, 'melt'], [4.6, 'stomp']], fx: [[0.6, 'screen', ['pc', 'cats']], [1.2, 'catrain'], [2.4, 'hearts'], [4.6, 'steam']] },
    mouse: { spot: 'pc', item: 'mouse', short: 'Rozbitá myš', name: 'Vyměnit mu myš za rozbitou', hint: 'Myš jako myš. Tahle jen míří jinam.', pts: 130, t: 1.8, to: 'pcbed', dur: 6.2,
      seq: [[0, 'type'], [1, 'scratch'], [2, 'swat'], [4.8, 'dizzy']], fx: [[1, 'mouserun'], [4.6, 'pop'], [4.8, 'stars']] },
    sounds: { spot: 'pc', item: 'whoop', short: 'Neslušné zvuky', name: 'Vyměnit zvuky počítače', hint: 'Každá notifikace si zaslouží fanfáru.', pts: 130, t: 2.4, to: 'fridge', dur: 6,
      seq: [[0, 'type'], [0.9, 'embarrassed'], [2.6, 'sniff'], [4.2, 'coverears']], fx: [[0.8, 'fart'], [1.7, 'fart'], [2.5, 'fart'], [3.7, 'fart']] },
    lang: { spot: 'pcbed', short: 'Počítač v čínštině', name: 'Přepnout počítač do čínštiny', hint: 'Bez hesla, bez dozoru. Nǐ hǎo!', pts: 90, t: 2, to: 'router', dur: 5.8,
      seq: [[0, 'type'], [1.2, 'shock'], [2.2, 'upsidehead'], [4.2, 'headdesk']], fx: [[0.6, 'screen', ['pcbed', 'lang']], [1.2, 'glyphs'], [4.5, 'thud']] },
    model: { spot: 'pcbed', item: 'floppy', short: 'Jiný model AI', name: 'Přepnout mu model umělé inteligence', hint: 'Na disketě je verze, která odpovídá jen „Nevím“.', pts: 160, t: 2.4, to: 'wall', dur: 6.6,
      seq: [[0, 'type'], [1.2, 'argue'], [3.4, 'rage'], [5.2, 'cry']], fx: [[0.5, 'screen', ['pcbed', 'model']], [1, 'aisay', 'Nevím. Zeptejte se strýce.'], [3, 'aisay', 'Jsem jiný model. Těší mě.'], [3.6, 'steam'], [5.2, 'tears']] },
    disks: { spot: 'hdd', short: 'Domino z disků', name: 'Přerovnat harddisky do domina', hint: 'Srovnané podle abecedy. Zatím.', pts: 110, t: 2.4, to: 'board', dur: 6,
      seq: [[0, 'count'], [1, 'shock'], [1.6, 'juggle'], [3.8, 'hopfoot']], fx: [[1, 'dominoes'], [3.7, 'thud']] },
    magnet: { spot: 'hdd', item: 'magnet', short: 'Magnet na disky', name: 'Magnet do superpočítače', hint: 'Co se k harddiskům hodí nejmíň na světě?', pts: 170, t: 2, to: 'bench', dur: 6.6,
      seq: [[0, 'count'], [0.9, 'pulled'], [2.6, 'armored'], [5, 'faint']], fx: [[0.9, 'disksfly'], [5.5, 'thud']] },
    kill: { spot: 'server', short: 'Vypnout server', name: 'Vypnout domácí server', hint: 'Zástrčka jako každá jiná.', pts: 110, t: 1.8, to: 'fuse', dur: 6,
      seq: [[0, 'type'], [1.2, 'shock'], [2, 'cpr'], [4.6, 'cry']], fx: [[0.9, 'powerdown'], [2.2, 'heartbeat'], [3, 'heartbeat'], [3.8, 'heartbeat'], [4.6, 'tears']] },
    update: { spot: 'server', item: 'floppy', short: 'Věčná aktualizace', name: 'Falešná aktualizace serveru', hint: 'Zbývá 99 %. Zbývá 99 %. Zbývá 99 %.', pts: 180, t: 2.4, to: 'printer', dur: 7.4,
      seq: [[0, 'type'], [1, 'wait'], [4.4, 'old'], [6.2, 'shock']], fx: [[0.6, 'screen', ['server', 'update']], [1.4, 'clockfx'], [2.4, 'growbeard']] },
    docs: { spot: 'printer', item: 'diary', short: 'Deník do tiskárny', name: 'Vyměnit výzkum za čtenářský deník', hint: 'Babička od třetí B. Hluboké dílo.', pts: 140, t: 2, to: 'server', dur: 6.4,
      seq: [[0, 'read'], [1.8, 'eureka'], [3.4, 'overheat'], [5.4, 'faint']], fx: [[1.8, 'bulb'], [3.4, 'steam'], [4.2, 'steam'], [5.9, 'thud']] },
    toner: { spot: 'printer', item: 'toner', short: 'Toner pod tlakem', name: 'Přetlakovaný toner', hint: 'Purpurová je dobrá barva na výzkum.', pts: 150, t: 2, to: 'fan', dur: 5.8,
      seq: [[0, 'read'], [1.1, 'explode'], [2.1, 'sooty'], [4, 'cough']], fx: [[1.1, 'explosion'], [1.2, 'tint', 'purple']] },
    potatoes: { spot: 'wall', item: 'drawing', short: 'Bramborová teorie', name: 'Diagramy nahradit bramborami', hint: 'Čtvrtka, voskovky a špetka talentu.', pts: 150, t: 2.4, to: 'charger', dur: 6.2,
      seq: [[0, 'theorize'], [1.4, 'scratch'], [3, 'eureka'], [4.8, 'stomp']], fx: [[0.2, 'wallart', 'potato'], [1.4, 'potatorain'], [3, 'bulb'], [4.8, 'steam']] },
    poster: { spot: 'wall', item: 'poster', short: 'Plakát od Googlu', name: 'Pověsit plakát „Google tě má rád“', hint: 'Trocha lásky do paranoidní domácnosti.', pts: 160, t: 2, to: 'pcbed', dur: 6,
      seq: [[0, 'theorize'], [1.2, 'scared'], [2.6, 'pray'], [4.4, 'panicrun']], fx: [[0.2, 'wallart', 'google'], [1.2, 'hearts'], [1.3, 'alarm']] },
    dice: { spot: 'board', item: 'dice', short: 'Náhodné výpočty', name: 'Výpočty nahradit náhodnými čísly', hint: 'Náhoda je taky matematika.', pts: 130, t: 2.2, to: 'hdd', dur: 6.2,
      seq: [[0, 'draw'], [1.4, 'scratch'], [3, 'overheat'], [5.2, 'headdesk']], fx: [[0.2, 'boardart'], [1.4, 'digits'], [3, 'steam'], [4, 'steam'], [5.4, 'thud']] },
    wifi: { spot: 'router', short: 'Jiné jméno Wi-Fi', name: 'Přejmenovat jeho Wi-Fi', hint: 'Heslo má na lístečku. Na routeru.', pts: 90, t: 2, to: 'pc', dur: 5.8,
      seq: [[0, 'tune'], [1.2, 'shock'], [2.2, 'crouchhide'], [4.4, 'stomp']], fx: [[0.3, 'sign', 'Wi-Fi: GOOGLE_DODÁVKA_3'], [2.2, 'question'], [4.4, 'steam']] },
    foil: { spot: 'router', item: 'foil', short: 'Router v alobalu', name: 'Zabalit router do alobalu', hint: 'Co stíní signál a zároveň svačinu?', pts: 130, t: 2.4, to: 'firewall', dur: 6,
      seq: [[0, 'tune'], [1.2, 'shakebox'], [3.4, 'hit'], [4.8, 'cry']], fx: [[0.1, 'foilwrap'], [1.2, 'nosignal'], [3.6, 'pop'], [4.8, 'tears']] },
    cable: { spot: 'charger', short: 'Schovat nabíječku', name: 'Schovat oblíbenou nabíječku', hint: 'Bez jednoho kablíku se impérium zhroutí.', pts: 90, t: 1.6, to: 'firewall', dur: 6,
      seq: [[0, 'checkphone'], [1.2, 'sniffloor'], [4, 'cry']], fx: [[1.2, 'question'], [2.6, 'question'], [4, 'tears']] },
    lowbatt: { spot: 'charger', item: 'sticker', short: 'Vybitá baterie', name: 'Falešná vybitá baterie', hint: 'Jedno procento stačí, aby dospělý muž zpanikařil.', pts: 120, t: 1.6, to: 'fuse', dur: 6,
      seq: [[0, 'checkphone'], [1, 'shock'], [1.8, 'panicrun'], [4.4, 'hugphone']], fx: [[1, 'lowbatt'], [2, 'heartbeat'], [3, 'heartbeat'], [4, 'heartbeat']] },
    tverror: { spot: 'tv', item: 'vhs', short: 'Porucha v televizi', name: 'Nekonečná chyba Windows v televizi', hint: 'Program, který nikdy neskončí.', pts: 120, t: 2, to: 'chair', dur: 6.2,
      seq: [[0, 'watch'], [1.4, 'hypno'], [4, 'hit'], [5.2, 'electro']], fx: [[0.4, 'screen', ['tv', 'bsod']], [1.4, 'spiral'], [4.2, 'thud'], [5.2, 'zap'], [5.2, 'xray', 0.8]] },
    drink: { spot: 'fridge', item: 'chilli', short: 'Ostrý energeťák', name: 'Vyměnit mu energeťák', hint: 'Taky to nakopne. Jen z druhé strany.', pts: 110, t: 1.6, to: 'charger', dur: 6.2,
      seq: [[0, 'drink'], [1.4, 'redface'], [2.6, 'breathfire'], [4.8, 'panicrun']], fx: [[1.4, 'tint', 'red'], [2.6, 'fire'], [4.8, 'steam'], [5.6, 'tint', '']] },
    bench: { spot: 'bench', short: 'Zpackaný pokus', name: 'Přeházet pokusné zařízení', hint: 'Červený drátek, modrý drátek… kdo by si to pamatoval.', pts: 110, t: 2.4, to: 'board', dur: 5.8,
      seq: [[0, 'tinker'], [1.2, 'explode'], [2.2, 'spikehair'], [4.2, 'cough']], fx: [[1.2, 'explosion'], [1.3, 'tint', 'green'], [2.2, 'smoke']] },
    flour: { spot: 'fan', item: 'flour', short: 'Mouka do větráku', name: 'Mouka do větráku', hint: 'Chlazení s příchutí bábovky.', pts: 150, t: 2, to: 'server', dur: 6.2,
      seq: [[0, 'cool'], [1, 'blown'], [2.6, 'ghost'], [4.6, 'sneeze']], fx: [[1, 'flourboom'], [1.4, 'tint', 'white'], [5.1, 'flourboom']] },
    notif: { spot: 'mixer', short: 'Falešný poplach', name: 'Spustit všechny notifikace v dílně', hint: 'Tolik tlačítek a všechna červená.', pts: 120, t: 1.8, lure: true, to: 'bench', dur: 6.2,
      seq: [[0, 'coverears'], [2, 'buttonsfast'], [4.4, 'vibrate']], fx: [[0, 'sirens'], [2, 'soundwaves'], [4.4, 'stars']] },
    glue: { spot: 'slippers', item: 'glue', short: 'Přilepené pantofle', name: 'Přilepit pantofle', hint: 'Ať má pevný postoj.', pts: 150, t: 2, to: 'rocking', dur: 6.4,
      seq: [[0, 'shoes'], [1.1, 'stuckfeet'], [4.4, 'faceplant'], [5.6, 'dizzy']], fx: [[1.4, 'stretch'], [2.6, 'stretch'], [4.4, 'pop'], [4.8, 'thud']] },
    soap: { spot: 'mat', item: 'soap', short: 'Mýdlo na rohožce', name: 'Namydlit rohožku', hint: 'Klasika, která vždycky zklouzne.', pts: 110, t: 1.4, to: 'slippers', dur: 5.2,
      seq: [[0, 'slip'], [2.4, 'dizzy'], [4, 'shake']], fx: [[0.1, 'whistle'], [0.5, 'bubbles'], [1, 'thud'], [1.2, 'stars']] },
    saw: { spot: 'rocking', item: 'saw', short: 'Nařezané houpadlo', name: 'Nařezat houpací křeslo', hint: 'Ještě chvilku vydrží. Přesně jednu.', pts: 140, t: 2.6, to: 'cam', dur: 6,
      seq: [[0, 'rock'], [1.4, 'chairfall'], [3.4, 'dizzy'], [4.8, 'stomp']], fx: [[1.4, 'chairbreak'], [1.5, 'thud'], [3.4, 'stars'], [4.8, 'steam']] },
    cables: { spot: 'chair', item: 'klubko', short: 'Křeslo v kabelech', name: 'Zamotat křeslo do kabelů', hint: 'Ať má konečně všechno pohromadě.', pts: 120, t: 2.4, to: 'tv', dur: 6.4,
      seq: [[0, 'sit'], [1, 'wrapped'], [4, 'hopwrapped'], [5.3, 'faint']], fx: [[1, 'wrap'], [5.8, 'thud']] },
    spring: { spot: 'chair', item: 'spring', short: 'Katapult z křesla', name: 'Katapultovací křeslo', hint: 'Do polstrování patří něco z traktoru.', pts: 170, t: 2.4, to: 'fridge', dur: 6.2,
      seq: [[0, 'sit'], [1.1, 'launch'], [3.4, 'splat'], [4.9, 'dizzy']], fx: [[1.1, 'boing'], [1.6, 'ceiling'], [3.4, 'thud'], [4.9, 'stars']] },
    filter: { spot: 'cam', item: 'filter', short: 'Kočičí filtr', name: 'Kočičí filtr do živého vysílání', hint: 'Vážné téma si žádá vážnou tvář.', pts: 150, t: 1.8, to: 'pc', dur: 6.4,
      seq: [[0, 'record'], [1.6, 'record'], [3, 'shock'], [3.8, 'melt'], [5.2, 'facepalm']], fx: [[0.8, 'catears'], [1.4, 'meow'], [2.8, 'viewers'], [4, 'hearts']] },
    paint: { spot: 'solar', item: 'paint', short: 'Začerněné panely', name: 'Začernit solární panely', hint: 'Slunce si taky někdy zaslouží volno.', pts: 130, t: 2.2, to: 'ibc', dur: 6,
      seq: [[0, 'polish'], [1.2, 'shock'], [2.2, 'shakefist'], [4.4, 'cry']], fx: [[0.2, 'solarblack'], [1.2, 'question'], [4.4, 'tears']] },
    dye: { spot: 'ibc', item: 'dye', short: 'Barva do nádrže', name: 'Modré barvivo do nádrže', hint: 'Ranní hygiena s následky.', pts: 130, t: 1.6, to: 'solar', dur: 6,
      seq: [[0, 'wash'], [1.6, 'admire'], [3, 'shock'], [4, 'scrub']], fx: [[1.2, 'spray', '#3a78e0'], [1.4, 'tint', 'blue'], [4, 'bubbles']] },
    polka: { spot: 'antenna', item: 'wrench', short: 'Dechovka z antény', name: 'Přeladit anténu na dechovku', hint: 'Třináctkou jde přeladit celý vesmír.', pts: 150, t: 2.2, to: 'wc', dur: 7,
      seq: [[0, 'crank'], [1.2, 'scared'], [2, 'polka'], [6, 'dizzy']], fx: [[1.2, 'polka'], [6, 'stars']] },
    rocket: { spot: 'wc', item: 'rocket', short: 'Raketová kadibudka', name: 'Kadibudka na oběžnou dráhu', hint: 'Dělobuch chce doutnák.', pts: 200, t: 2.4, to: 'antenna', dur: 7.2,
      seq: [[0, 'wcsit'], [1.4, 'rocketride'], [5, 'faceplant'], [6.2, 'spikehair']], fx: [[0.6, 'fuse'], [1.4, 'rocketgo'], [5, 'rocketland'], [5.1, 'thud']] },
    pyramid: { spot: 'pyramid', short: 'Pyramida naruby', name: 'Otočit pyramidu vzhůru nohama', hint: 'Faraon by plakal. Mazgal poletí.', pts: 130, t: 2.2, to: 'potato', dur: 6.6,
      seq: [[0, 'meditate'], [1.4, 'levitate'], [4.6, 'splat'], [5.8, 'dizzy']], fx: [[0.6, 'pyraglow'], [1.4, 'rays'], [4.6, 'thud'], [5.8, 'stars']] },
    bike: { spot: 'bike', item: 'oil', short: 'Splašené kolo', name: 'Naolejovat kolo-generátor', hint: 'Bez tření není brzda.', pts: 150, t: 2, to: 'potato', dur: 6.4,
      seq: [[0, 'ride'], [1.2, 'ridefast'], [3.4, 'ejected'], [5.2, 'dizzy']], fx: [[1.2, 'sparks'], [2.2, 'sparks'], [3.4, 'boing'], [4.6, 'thud'], [5.2, 'stars']] },
    polar: { spot: 'potato', short: 'Přepólovat brambory', name: 'Přepólovat bramborovou baterii', hint: 'Prohoď rané s pozdními.', pts: 120, t: 2, to: 'bike', dur: 6,
      seq: [[0, 'measure'], [1, 'electro'], [3, 'spikehair'], [4.6, 'shake']], fx: [[1, 'zap'], [1, 'xray', 1.8], [1.6, 'potatorain'], [3, 'smoke']] },
    fork: { spot: 'fuse', item: 'fork', short: 'Vidlička v pojistkách', name: 'Vidlička v pojistkách', hint: 'Příbor patří do skříně. Do téhle.', pts: 150, t: 1.8, to: 'server', dur: 6,
      seq: [[0, 'buttons'], [1, 'electro'], [3, 'sooty'], [4.4, 'polka']], fx: [[1, 'zap'], [1, 'xray', 2], [1, 'blackout'], [3, 'tint', 'ash']] },
    cactus: { spot: 'bed', item: 'cactus', short: 'Kaktus v posteli', name: 'Kaktus pod peřinu', hint: 'Zelený, pichlavý, pohodlný.', pts: 150, t: 1.8, to: 'charger', dur: 6.2,
      seq: [[0, 'sleep'], [1.4, 'launch'], [3.6, 'splat'], [4.8, 'hopbutt']], fx: [[1.4, 'boing'], [1.4, 'ouch'], [1.9, 'ceiling'], [3.6, 'thud']] }
  };
  for (const id in P) P[id].id = id;

  // ---------------------------------------------------------------- DÍLY
  // day = čtyři fáze dne (ráno, odpoledne, večer, noc) se zastávkami Mazgala
  // closed = zamčené místnosti, bots = hlídací vysavače, sight = na jak daleko tě zahlédne u práce
  const C2 = ['server', 'energo'], C1 = ['energo'];
  K.LEVELS = [
    { name: 'Pilotní díl', closed: C2, days: 4, need: 2, sight: 1.6, speed: 1.9,
      intro: 'Mazgal vyhlásil svou chatu za nejbezpečnější místo v Česku.',
      tip: 'Nastraž past a schovej se, než Mazgal přijde.',
      pranks: ['cable', 'unplug', 'drink'], items: { pot: ['chilli'] }, doc: ['porch', 18.0],
      day: [['bed', 'charger', 'fridge'], ['bench', 'firewall'], ['tv', 'charger'], ['firewall', 'bed']] },
    { name: 'Kočičí algoritmus', closed: C2, days: 4, need: 3, sight: 1.7, speed: 1.95,
      intro: 'Podle Mazgala kočky vynalezl Google. Dodej mu důkazy.',
      tip: 'Některé věci jde v batohu spojit: klikni na jednu a pak na druhou.',
      pranks: ['cats', 'wifi', 'soap', 'tverror'], items: { shelf: ['usb'], night: ['foto'], mailbox: ['soap'], pot: ['vhs'] }, doc: ['bed', -8.2],
      day: [['bed', 'charger', 'pc'], ['router', 'fridge', 'mat'], ['cam', 'tv'], ['pc', 'bed']] },
    { name: 'Postkvantový internet', closed: C2, days: 4, need: 4, sight: 1.8, speed: 2.0,
      intro: 'Nový router je tak bezpečný, že se nepřipojí ani Mazgal.',
      tip: 'Po pasti Mazgal běží jinam. Nastraž i tam a máš kombo!',
      pranks: ['foil', 'mouse', 'cables', 'lang', 'polka'], items: { drawer: ['foil'], shelf: ['klubko', 'mouse'], pot: ['wrench'] }, doc: ['yardr', 30.4],
      day: [['bed', 'pcbed', 'router'], ['antenna', 'pc', 'fridge'], ['chair', 'tv'], ['firewall', 'pcbed']] },
    { name: 'To je vědecká práce!', closed: C2, days: 4, need: 4, sight: 1.9, speed: 2.05,
      intro: 'Superpočítač ze sta harddisků. Zatím jich napočítal devadesát devět.',
      tip: 'Hlasité pasti ho přivolají. Nejdřív si najdi úkryt.',
      pranks: ['disks', 'bench', 'dice', 'notif', 'potatoes'], items: { drawer: ['dice', 'crayons'], mailbox: ['paper'] }, doc: ['work', 9.7],
      day: [['bed', 'wall', 'fridge'], ['bench', 'hdd', 'board'], ['mixer', 'router'], ['firewall', 'bed']] },
    { name: 'Hlídač 3000', closed: C2, days: 4, need: 4, sight: 2.0, speed: 2.1,
      intro: 'Mazgal přilepil telefon na vysavač. Teď tě hlídá.',
      tip: 'Hlídač vidí jen pohyb. Stůj, nebo se plíž (C).',
      pranks: ['paint', 'dye', 'saw', 'glue', 'rocket'], items: { shelf: ['paint', 'saw'], night: ['dye'], drawer: ['glue', 'string'], wood: ['banger'] }, doc: ['yardl', -20.8],
      bots: [{ s: 'G', a: 8, b: 15 }],
      day: [['bed', 'ibc', 'solar'], ['bench', 'slippers', 'rocking'], ['wc', 'antenna', 'fridge'], ['charger', 'bed']] },
    { name: 'Serverovna', closed: C1, days: 4, need: 5, sight: 2.1, speed: 2.1,
      intro: 'Ve sklepě běží celý internet. Teda ta vytištěná část.',
      tip: 'Do sklepa vede žebřík z dílny.',
      pranks: ['kill', 'docs', 'flour', 'fork', 'sounds', 'cable'], items: { night: ['diary'], jars: ['flour'], drawer: ['fork'], shelf: ['whoop'] }, doc: ['server', 13.6],
      bots: [{ s: 'G', a: -2.5, b: 6 }],
      day: [['bed', 'charger', 'pc'], ['printer', 'server', 'fan'], ['fuse', 'server', 'fridge'], ['firewall', 'bed']] },
    { name: 'Tajemství pyramid', days: 4, need: 5, sight: 2.2, speed: 2.15,
      intro: 'Pyramida ve sklepě vysílá Wi-Fi. Prý.',
      tip: 'Oknem do ložnice prolezeš jen ty.',
      pranks: ['pyramid', 'polar', 'bike', 'poster', 'cactus', 'dye'], items: { mailbox: ['poster'], pot: ['cactus'], shelf: ['oil'], jars: ['dye'] }, doc: ['energo', -9.9],
      bots: [{ s: 'C', a: -10, b: -1 }],
      day: [['bed', 'ibc', 'wall'], ['pyramid', 'bike', 'potato'], ['server', 'fridge', 'pcbed'], ['firewall', 'bed']] },
    { name: 'Živé vysílání', closed: C1, days: 4, need: 5, sight: 2.3, speed: 2.2,
      intro: 'Mazgal dnes živě odhalí VŠECHNO. Sedmi divákům.',
      tip: 'Dokud Mazgal zuří, počítá se kombo.',
      pranks: ['filter', 'saw', 'spring', 'lowbatt', 'toner', 'tverror', 'wifi'],
      items: { night: ['filter', 'saw'], shelf: ['spring'], pot: ['sticker'], jars: ['toner'], mailbox: ['vhs'] }, doc: ['living', 2.4],
      bots: [{ s: 'G', a: -2.5, b: 14 }],
      day: [['bed', 'charger', 'printer'], ['router', 'fuse', 'chair', 'tv'], ['rocking', 'cam', 'pc'], ['firewall', 'bed']] },
    { name: 'Google zase přepnulo model', days: 4, need: 6, sight: 2.4, speed: 2.25,
      intro: 'Umělá inteligence mu řekla „Nevím“. Je válka.',
      tip: 'V seznamu pastí uvidíš, kam po které poběží.',
      pranks: ['model', 'poster', 'ring', 'cats', 'cable', 'magnet', 'docs'],
      items: { jars: ['floppy'], mailbox: ['poster', 'usb'], drawer: ['sim'], night: ['foto'], crate: ['magnet'], pot: ['diary'] }, doc: ['server', 4.8],
      bots: [{ s: 'G', a: -11, b: 6 }],
      day: [['bed', 'pcbed', 'wall', 'charger'], ['pc', 'hdd', 'bench'], ['printer', 'server', 'firewall'], ['fridge', 'bed']] },
    { name: 'Noční směna', days: 4, need: 6, sight: 2.4, speed: 2.3,
      intro: 'V noci prý Google spí. Mazgal bohužel ne.',
      tip: 'Žebřík, poklop a okno: honičku vyhraješ dokola.',
      pranks: ['cactus', 'update', 'fork', 'drink', 'flour', 'bike', 'notif'],
      items: { pot: ['cactus'], night: ['floppy'], mailbox: ['fork'], shelf: ['oil'], crate: ['chilli'], jars: ['flour'] }, doc: ['bed', -6.7],
      bots: [{ s: 'C', a: 1, b: 14 }],
      day: [['pcbed', 'fridge', 'charger'], ['bike', 'potato', 'server'], ['fan', 'fuse', 'mixer'], ['firewall', 'bed']] },
    { name: 'Velký bezpečnostní audit', days: 5, need: 7, sight: 2.5, speed: 2.35,
      intro: 'Audit chaty: čtyřicet slabin a jedna ponožka.',
      tip: 'Dva Hlídači. Plížení je tvůj kamarád.',
      pranks: ['ring', 'magnet', 'dice', 'glue', 'paint', 'pyramid', 'toner', 'mouse', 'rocket'],
      items: { crate: ['sim', 'dice'], jars: ['magnet', 'glue'], shelf: ['mouse', 'string'], wood: ['paint'], night: ['toner'], pot: ['banger'] }, doc: ['energo', -4.0],
      bots: [{ s: 'G', a: -11, b: 6 }, { s: 'C', a: 1, b: 14 }],
      day: [['bed', 'charger', 'firewall', 'pc'], ['hdd', 'board', 'slippers', 'wc'], ['solar', 'pyramid', 'printer'], ['fridge', 'bed']] },
    { name: 'Mazgal From Hell', days: 5, need: 8, sight: 2.6, speed: 2.4,
      intro: 'Mazgal dnes zapne stroj na všechno. Ukaž jim to!',
      tip: 'Deset lotrovin, dva Hlídači, jeden Mazgal.',
      pranks: ['model', 'spring', 'magnet', 'update', 'polar', 'bike', 'foil', 'rocket', 'potatoes', 'filter'],
      items: { night: ['spring', 'paper'], shelf: ['floppy', 'oil'], jars: ['magnet', 'floppy'], crate: ['foil', 'banger'], mailbox: ['filter', 'string'], pot: ['crayons'] }, doc: ['yardl', -18.8],
      bots: [{ s: 'G', a: -11, b: 14 }, { s: 'C', a: -10, b: 13 }],
      day: [['bed', 'pcbed', 'wall', 'router'], ['hdd', 'bench', 'potato', 'bike'], ['server', 'cam', 'wc', 'chair'], ['firewall', 'bed']] }
  ];
  K.PHASES = ['Ráno', 'Odpoledne', 'Večer', 'Noc'];

  // ---------------------------------------------------------------- CO JEŠTĚ CHYBÍ (hlášky jsou v js/hlasky.js a js/hlasky-wuandelle.js)
  K.NEED = {
    usbcat: 'flashku nacpanou kočkami', mouse: 'nějakou rozbitou myš', whoop: 'neslušné zvuky na CD', sim: 'budík, co vzbudí všechny telefony',
    magnet: 'silný magnet', floppy: 'podezřelou disketu', diary: 'nějaké hluboké literární dílo', toner: 'náplň pod tlakem', drawing: 'mistrovský výkres brambor',
    dice: 'generátor náhody', foil: 'něco lesklého na svačiny', sticker: 'falešný ukazatel baterie', vhs: 'správnou videokazetu', chilli: 'něco hodně ostrého',
    flour: 'něco bílého a sypkého', glue: 'něco, co drží navěky', soap: 'něco kluzkého', saw: 'pořádnou pilku', klubko: 'hodně, hodně kabelů',
    spring: 'pořádnou pružinu', filter: 'něco roztomilého na objektiv', paint: 'černou barvu', dye: 'něco, co obarví vodu', wrench: 'klíč, nejlíp třináctku',
    rocket: 'dělobuch s doutnákem', oil: 'něco na promazání', fork: 'něco vodivého z kuchyně', cactus: 'něco pichlavého', poster: 'milostný vzkaz od Googlu'
  };

  // ---------------------------------------------------------------- SBĚRATELSKÉ DOKUMENTY (art = SVG náčrt)
  K.DOCS = [
    { t: 'Spis 1: Firewall z Androidů', b: 'Každý telefon hlídá telefon vedle sebe. Poslední hlídá první. Kdo hlídá mě? To je v příloze, kterou někdo ukradl.',
      art: '<g id="p"><rect x="40" y="40" width="26" height="46" rx="4"/><path d="M50 78h6"/></g><rect x="117" y="24" width="26" height="46" rx="4"/><rect x="194" y="40" width="26" height="46" rx="4"/><rect x="194" y="110" width="26" height="46" rx="4"/><rect x="40" y="110" width="26" height="46" rx="4"/><rect x="117" y="122" width="26" height="46" rx="4"/><path d="M70 56l42-12M148 44l42 14M207 90v16M190 140l-42 8M112 148l-42-10M53 106V90"/><circle cx="130" cy="97" r="13"/><path d="M125 95h2M134 95h2M125 103q5-4 11 0"/>' },
    { t: 'Spis 2: Kočka jako vyhledávač', b: 'Kočka najde všechno, co jste nehledali. Google dělá totéž. Shoda? Kočka má navíc ouška a lepší ochranu soukromí.',
      art: '<ellipse cx="130" cy="120" rx="52" ry="40"/><circle cx="130" cy="66" r="28"/><path d="M108 50l-4-24 20 14M152 50l4-24-20 14M120 64h3M138 64h3M124 76q6 6 12 0M100 70l-24-6M100 76l-24 4M160 70l24-6M160 76l24 4M180 130q40 0 30-40"/><rect x="96" y="108" width="68" height="16" rx="8"/><circle cx="154" cy="116" r="4"/>' },
    { t: 'Spis 3: Postkvantový internet', b: 'Kvantový internet je a není připojený zároveň. Postkvantový už jen není. Tím je nejbezpečnější na světě.',
      art: '<rect x="60" y="90" width="140" height="40" rx="6"/><path d="M76 90V40M104 90V30M156 90V30M184 90V40M80 110h4M96 110h4M112 110h4M150 110h36"/><path d="M50 60q-14 20 0 40M36 50q-22 30 0 60M210 60q14 20 0 40M224 50q22 30 0 60"/><path d="M100 150l60 24M160 150l-60 24"/>' },
    { t: 'Spis 4: Analogový superpočítač', b: 'Sto harddisků = jeden mozek. Když na ně foukneš, spočítají vítr. Výsledek: fičí. Odchylka: průvan.',
      art: '<rect x="50" y="130" width="70" height="16"/><rect x="54" y="112" width="70" height="16"/><rect x="48" y="94" width="70" height="16"/><rect x="56" y="76" width="70" height="16"/><rect x="50" y="58" width="70" height="16"/><circle cx="180" cy="104" r="42"/><circle cx="180" cy="104" r="12"/><path d="M180 104l34-34M206 62l12 4-4 12M100 50q10-20 30-14M124 28l8 8-10 6"/>' },
    { t: 'Spis 5: Hlídač 3000', b: 'Vysavač s telefonem na hlavě. Vidí jen pohyb, jako dinosaurus. Dinosauři vyhynuli, ale měli čistý koberec.',
      art: '<ellipse cx="130" cy="120" rx="76" ry="24"/><path d="M54 120v14q0 24 76 24t76-24v-14"/><rect x="112" y="46" width="36" height="62" rx="5"/><circle cx="130" cy="66" r="8"/><path d="M122 86q8 8 16 0M100 60L60 36M160 60l40-24M52 30l10 4M208 30l-10 4"/>' },
    { t: 'Spis 6: Papírová záloha internetu', b: 'Vytištěno 800 stran internetu. Zbývá: zbytek. Kocour lehl na písmeno K. Od té doby nevíme nic o kvantech.',
      art: '<path d="M70 40h70l24 24v90H70zM140 40v24h24M84 70h40M84 84h64M84 98h64M84 112h50"/><path d="M90 160h90V80M100 170h90V90"/><path d="M84 130h30l6-10 8 18 6-8h14"/>' },
    { t: 'Spis 7: Pyramida jako Wi-Fi vysílač', b: 'Velká pyramida má čtyři strany. Router má čtyři antény. Náhoda? Pán ze čtvrtého řádku by se divil!',
      art: '<path d="M40 150L130 36l90 114zM130 36l28 114M70 112h108M96 78h60"/><circle cx="126" cy="98" r="10"/><circle cx="126" cy="98" r="3"/><path d="M112 26q18-18 36 0M102 14q28-26 56 0"/><path d="M20 150h220"/>' },
    { t: 'Spis 8: Anatomie živého vysílání', b: 'Diváků: 7. Z toho roboti: 3. Z toho moje telefony: 3. Poslední divák je podezřelý.',
      art: '<rect x="80" y="50" width="80" height="50" rx="6"/><circle cx="120" cy="75" r="16"/><circle cx="120" cy="75" r="7"/><path d="M160 66l30-14v46l-30-14M120 100l-34 66M120 100l34 66M120 100v66M94 44h20"/><path d="M30 60q12-12 24 0M36 70q6-6 12 0"/>' },
    { t: 'Spis 9: Google přepíná modely', b: 'Pondělí: chytrý. Úterý: hloupý. Středa: zdvořilý. Závěr: uvnitř se střídají tři strýcové.',
      art: '<circle cx="70" cy="90" r="24"/><circle cx="130" cy="90" r="24"/><circle cx="190" cy="90" r="24"/><path d="M62 86h2M76 86h2M62 98q8 8 16 0M122 86h2M136 86h2M122 100h16M182 86h2M196 86h2M182 102q8-8 16 0"/><path d="M90 56q20-20 40 0M124 44l8 12-14 2M150 128q20 20 40 0M182 140l10-14-14 0"/><path d="M56 70q14-14 28 0M176 68h28l-14-14z"/>' },
    { t: 'Spis 10: Spánek v pohotovostním režimu', b: 'Levá půlka mozku spí, pravá hlídá. Ve tři ráno se střídají a pohádají se o deku.',
      art: '<path d="M30 140h200M40 140V80M220 140v-30M40 110h180v30M50 110q0-22 26-22h20q10 10 10 22"/><circle cx="78" cy="84" r="16"/><path d="M70 82h5M82 80v5M130 60h16l-16 18h16M160 36h22l-22 24h22"/>' },
    { t: 'Spis 11: Audit chaty', b: 'Slabiny: okno, druhé okno, dveře, komín, já. Doporučení: zrušit okna i mě. Komín ponechat z citových důvodů.',
      art: '<path d="M40 150V84l150-20v86zM30 88l172-24M176 62V28h12v32"/><rect x="60" y="96" width="50" height="26"/><path d="M76 96v26M93 96v26"/><rect x="130" y="100" width="24" height="50"/><path d="M160 116h30M164 116v30M172 116v30M180 116v30"/><circle cx="85" cy="109" r="24"/><circle cx="142" cy="122" r="28"/><path d="M212 40l16-14M220 60l18-4"/>' },
    { t: 'Spis 12: Stroj na všechno', b: 'Telefony + harddisky + brambory + pyramida = odpověď na všechno. Vyšlo mi „42 %, zbývá aktualizace“. Spis uzavřen. Zatím.',
      art: '<path d="M100 60l30-40 30 40zM70 60h120v50H70z"/><circle cx="96" cy="86" r="14"/><circle cx="164" cy="86" r="14"/><path d="M118 80h24M118 92h24M80 110v30M130 110v30M180 110v30"/><ellipse cx="80" cy="154" rx="20" ry="13"/><ellipse cx="130" cy="154" rx="20" ry="13"/><ellipse cx="180" cy="154" rx="20" ry="13"/><path d="M190 80h30v-30M70 80H40V50M212 52l8-12 8 12M32 52l8-12 8 12"/>' }
  ];
})(window.K);
