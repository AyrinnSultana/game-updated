// Fehime Hoca’yla 2026 anıları — oynanabilir anı oyunu (prosedürel canvas)
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

let W = 720;
let H = 1280;
let scale = 1;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  scale = window.innerWidth / 720;
  W = 720;
  H = window.innerHeight / scale;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---------- Ses ----------
let audioCtx = null;
function tone(f, d = 0.3, type = 'sine', delay = 0, v = 0.1) {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  const n = audioCtx.currentTime + delay;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0.001, n);
  g.gain.exponentialRampToValueAtTime(v, n + 0.03);
  g.gain.exponentialRampToValueAtTime(0.001, n + d);
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start(n);
  o.stop(n + d + 0.05);
}
function chime() {
  [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sine', i * 0.07, 0.08));
}
function birthdaySong() {
  [[392, 0], [392, 0.28], [440, 0.56], [392, 1.05], [523, 1.55], [494, 2.05]].forEach(([f, t]) => tone(f, 0.45, 'triangle', t, 0.13));
}

// ---------- Kıyafetler ----------
const OUTFITS = [
  { name: 'Bordo Şal & Kırmızı Triko', hijab: '#881337', trim: '#4c0519', coat: '#b91c1c', pants: '#1e293b' },
  { name: 'Zümrüt Yeşili Şal & Lacivert', hijab: '#059669', trim: '#064e3b', coat: '#1e3a8a', pants: '#334155' },
  { name: 'Gök Mavisi Şal & Krem', hijab: '#0284c7', trim: '#0369a1', coat: '#f5e6c8', pants: '#64748b' }
];

// ---------- Durum ----------
let started = false;
let sceneIndex = 0;
let outfit = 0;
let t = 0;
let flags = {};
let particles = [];
let pops = [];
let player = { x: 360, y: 0, tx: 360, ty: 0, face: 1, walk: 0 };
let pendingSpot = null;
let cat = { x: 520, y: 0, tx: 520, ty: 0, purr: 0 };
let drive = { x: 360, tx: 360, dist: 0, picked: 0, walkers: [], done: false };
let rain = Array.from({ length: 90 }, () => ({ x: Math.random() * 720, y: Math.random() * 1600, s: 14 + Math.random() * 8 }));
let confetti = [];

const floorTop = () => H * 0.42;
const floorBot = () => H - 230;

// ---------- Sahneler (altyazılar korunmuştur) ----------
const SCENES = [
  { id: 'home', badge: '07:30', title: "Antalya'daki Ev", hint: 'Gardıroba yürüyün, kahveyi için, Ares’i sevin', icon: '☀️', cap: 'Antalya sabahı... Zarif şalı ve sıcak kahvesiyle güne hazır.' },
  { id: 'driving', badge: '08:00', title: 'Antalya Sahil Yolu (Volkswagen)', hint: 'Parmağınızla sürün, yoldaki öğrencileri alın', icon: '🚗', cap: 'Beydağları ve palmiyeler eşliğinde Volkswagen ile yurda doğru...', drive: true },
  { id: 'entrance', badge: '08:30', title: 'TDV Antalya Kız Yurdu — Giriş', hint: 'Parmak izi okuyucuya yürüyün', icon: '👆', cap: 'Parmak izi okuyucu: "Hoş geldiniz Fehime Hocam!"' },
  { id: 'corridor', badge: '08:45', title: 'Yurt Koridoru & Asansör', hint: 'Öğrencilerin yanına gidip günaydınlaşın', icon: '😊', cap: '"Günaydın Hocam!" — .' },
  { id: 'yemekhane', badge: '09:00', title: 'Yemekhane', hint: 'Sağ üstteki Ayrin’e yürüyün', icon: '🥐', cap: 'Sağ üst köşeden Ayrin el sallıyor: "Günaydın Hocam!" — "Afiyet olsun kuzum!"' },
  { id: 'office', badge: '10:30', title: 'Müdire Odası — Fehime Hoca', hint: 'Odadaki detayları keşfedin', icon: '🏛️', cap: 'Sokrates, dalış paletleri, okçuluk yayı, kamp feneri ve Türk kahvesi...' },
  { id: 'jan_piano', badge: '15 Ocak 2026', title: 'Piyano & Şarkılar', hint: 'Piyanoya gidip tuşlara dokunun', icon: '🎹', cap: 'Piyano tuşları ve birlikte söylenen şarkılar...', cal: 'Piyano & Şarkılar 🎹' },
  { id: 'feb1_kepez', badge: '1 Şubat 2026', title: "Kepez'de Sağanak Yağmur", hint: 'Yağmurda dikkatle sürün, öğrencileri alın', icon: '🌧️', cap: "Kepez'de sağanak yağmur; direksiyonda güven veren sakinlik.", cal: "Kepez'de Sağanak Yağmur 🌧️", drive: true, rain: true },
  { id: 'feb4_cinema', badge: '4 Şubat 2026', title: 'Sinema Salonu', hint: 'Koltuğa oturun ve perdeye dokunun', icon: '🎬', cap: 'Salonda Greenland film izlerken durdurulamayan kahkahalar...', cal: 'Sinema Salonu 🎬' },
  { id: 'apr5_waterfall', badge: '5 Nisan 2026', title: 'Dağlar ve Şelaleler', hint: 'Şelaleye ve piknik örtüsüne yürüyün', icon: '🏞️', cap: 'Şelale serinliği ve doğada yenilenen ruhlar.', cal: 'Dağlar ve Şelaleler 🏞️' },
  { id: 'apr29_competition', badge: '29 Nisan 2026', title: 'Yarışma Sahnesi', hint: 'Sahneye yaklaşıp alkışlayın', icon: '🏆', cap: 'Sahnede sunum heyecanı, tribünde gururla alkışlayan o bakış ve zafer!', cal: 'Yarışma Sahnesi 🏆' },
  { id: 'jun18_kaleici', badge: '18 Haziran 2026', title: 'Bir Kase Kiraz', hint: 'Kiraz kasesini Ayrin’e uzatın', icon: '🍒', cap: 'Kaleiçi taş sokakları, ailesi ve bir kase kırmızı kiraz...', cal: 'Kaleiçi & Bir Kase Kiraz 🍒' },
  { id: 'oct20_akdeniz', badge: '20 Ekim 2026', title: 'Akdeniz Üni Topluluk GÜNLERI', hint: 'Tost masasına gidin', icon: '🏹', cap: 'Akdeniz Üniversitesi topluluk günleri, ve sıcak tost ikramı.', cal: 'Akdeniz Üniversitesi topluluk günleri 🏹' },
  { id: 'always_coffee', badge: 'Her Zaman', title: 'Ofiste İki Fincan Kahve', hint: 'Köpüklü kahveye dokunun', icon: '☕', cap: 'İki fincan bol köpüklü kahve, kırk yıllık hatır.', cal: 'Öğleden Sonra Kahvesi ☕', dateText: 'Her Zaman' },
  { id: 'always_talk', badge: 'Her Zaman', title: 'Dertleşmek & Sabır', hint: 'Ayrin’in yanına gidin', icon: '💬', cap: 'Sabırla dinlenen dertler, hafifleyen kalpler...', cal: 'Dertleşmek & Rehberlik 💬', dateText: 'Her Zaman' },
  { id: 'sometimes_walk', badge: 'Bazen', title: 'Kısa Bir Nefes', hint: 'Sahilde yürüyün, deniz kabuklarını toplayın', icon: '🌊', cap: 'Sıkılınca Konyaaltı sahilinde alınan derin bir nefes.', cal: 'Konyaaltı Sahil Yürüyüşü 🌊', dateText: 'Bazen' },
  { id: 'dec8_birthday', badge: '8 Aralık 2026', title: 'Sürpriz Doğum Günü Kutlaması', hint: 'Pastaya yürüyüp mumları üfleyin!', icon: '🎂', cap: 'Sarı çiçekler, mum ışığı ve en güzel dilekler...', cal: 'Özel Bir Gün... 🎂💛' }
];

// Etkileşim noktaları: fy = zemin içindeki oran
function spotsFor(id) {
  const S = {
    home: [
      { x: 120, fy: 0.05, label: 'Gardırobu Aç 🧕', act: () => $('wardrobe').classList.remove('hidden') },
      { x: 430, fy: 0.45, label: 'Kahve İç ☕', act: () => { flags.coffee = true; pop('☕ Mis gibi!'); } },
      { x: () => cat.x, fy: () => (cat.y - floorTop()) / (floorBot() - floorTop()), label: 'Ares’i Sev 🐈', act: () => { cat.purr = 3; pop('Mırrr... 💕'); } }
    ],
    entrance: [{ x: 540, fy: 0.1, label: 'Parmak İzi Okut', act: () => { flags.scanned = true; pop('Hoş geldiniz! ✓'); } }],
    corridor: [{ x: 420, fy: 0.3, label: 'Günaydın Kızlar! ❤️', act: () => { flags.greeted = true; pop('Günaydın Hocam!'); } }],
    yemekhane: [{ x: 600, fy: 0.05, label: 'Afiyet Olsun Ayrin! ☕', act: () => { flags.ayrin = true; pop('Afiyet olsun kuzum!'); } }],
    office: [
      { x: 130, fy: 0.0, label: 'Sokrates 🏛️', act: () => pop('“Sorgulanmamış hayat yaşanmaya değmez”') },
      { x: 360, fy: 0.0, label: 'Okçuluk Yayı 🏹', act: () => pop('🎯 Tam isabet!') },
      { x: 590, fy: 0.0, label: 'Dalış & Kamp 🤿', act: () => pop('🤿⛺ Maceralar!') }
    ],
    jan_piano: [{ x: 360, fy: 0.05, label: 'Nota Çal 🎵', act: pianoNote }],
    feb4_cinema: [{ x: 360, fy: 0.4, label: 'Kahkaha At 😂', act: () => { flags.laugh = 3; pop('😂😂😂'); } }],
    apr5_waterfall: [
      { x: 360, fy: 0.05, label: 'Serinle 💦', act: () => pop('💦 Ferahlık!') },
      { x: 160, fy: 0.7, label: 'Piknik 🧺', act: () => pop('🧺 Afiyet!') }
    ],
    apr29_competition: [{ x: 360, fy: 0.3, label: 'Alkışla & Kupa 👏', act: () => { flags.won = true; pop('🏆 Zafer!'); } }],
    jun18_kaleici: [{ x: 500, fy: 0.4, label: 'Kirazı Uzat 🍒', act: () => { flags.cherry = true; pop('🍒 Teşekkürler Hocam!'); } }],
    oct20_akdeniz: [{ x: 470, fy: 0.4, label: 'Tost Molası 🥪', act: () => pop('🥪 Sıcacık!') }],
    always_coffee: [{ x: 360, fy: 0.45, label: 'Kahveyi Yudumla ☕', act: () => pop('☕ Kırk yıllık hatır') }],
    always_talk: [{ x: 500, fy: 0.4, label: 'Tebessüm Et 🥹', act: () => { flags.comforted = true; pop('💛'); } }],
    sometimes_walk: [0, 1, 2, 3].map((i) => ({ x: 100 + i * 170, fy: 0.3 + (i % 2) * 0.4, label: 'Kabuk Topla 🐚', shell: i, act: () => { flags['s' + i] = true; pop('🐚 ' + Object.keys(flags).filter((k) => k[0] === 's').length + '/4'); } })),
    dec8_birthday: [{ x: 360, fy: 0.3, label: 'Mumları Üfle 🕯️', act: blowCandles }]
  };
  return S[id] || [];
}
const val = (v) => (typeof v === 'function' ? v() : v);
const spotPos = (s) => ({ x: val(s.x), y: floorTop() + val(s.fy) * (floorBot() - floorTop()) });

function pianoNote() {
  const sc = [262, 294, 330, 349, 392, 440, 494, 523];
  flags.n = (flags.n || 0) + 1;
  tone(sc[flags.n % 8], 0.5, 'triangle', 0, 0.13);
  pops.push({ x: 300 + Math.random() * 120, y: floorTop() - 60, text: ['🎵', '🎶', '🎼'][flags.n % 3], life: 1 });
}
function blowCandles() {
  if (flags.blown) {
    $('ending').classList.remove('hidden');
    return;
  }
  flags.blown = true;
  birthdaySong();
  burst(360, floorTop() - 40);
  setTimeout(() => $('ending').classList.remove('hidden'), 2600);
}

// ---------- Efektler ----------
function burst(x, y) {
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14;
    particles.push({ x, y, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4 - 2, e: ['✨', '❤️', '💛'][i % 3], life: 1 });
  }
}
function pop(text) {
  chime();
  burst(player.x, player.y - 120);
  pops.push({ x: player.x, y: player.y - 170, text, life: 1 });
}

// ---------- Sahne yönetimi ----------
function goTo(i) {
  sceneIndex = i;
  t = 0;
  flags = {};
  particles = [];
  pops = [];
  pendingSpot = null;
  const s = SCENES[i];
  player.x = player.tx = 140;
  player.y = player.ty = floorBot() - 40;
  cat.x = cat.tx = 520;
  cat.y = cat.ty = floorBot() - 20;
  drive = { x: 360, tx: 360, dist: 0, picked: 0, walkers: [], done: false };
  confetti = s.id === 'dec8_birthday' ? Array.from({ length: 60 }, () => ({ x: Math.random() * 720, y: -Math.random() * H, c: ['#facc15', '#fb7185', '#38bdf8', '#f97316'][Math.floor(Math.random() * 4)], v: 1 + Math.random() * 2, r: Math.random() * 6 })) : [];
  $('badge').textContent = s.badge;
  $('htitle').textContent = s.title;
  $('hint').textContent = s.hint;
  $('score').textContent = `${i + 1}/${SCENES.length}`;
  if (s.cal) {
    $('calDate').textContent = s.dateText || s.badge;
    $('calSub').textContent = s.cal;
    $('cal').classList.remove('hidden');
    tone(587, 0.25, 'triangle');
    tone(880, 0.35, 'triangle', 0.12);
    setTimeout(() => $('cal').classList.add('hidden'), 1500);
  }
  setCaption();
}

function setCaption(nearSpot) {
  const s = SCENES[sceneIndex];
  $('capText').textContent = s.icon + ' ' + s.cap;
  const box = $('capBtns');
  box.innerHTML = '';
  const add = (label, fn, alt) => {
    const b = document.createElement('button');
    b.className = 'btn' + (alt ? ' alt' : '');
    b.textContent = label;
    b.onclick = (e) => { e.stopPropagation(); fn(); };
    box.appendChild(b);
  };
  if (nearSpot) {
    add(nearSpot.label, () => { nearSpot.act(); setCaption(nearSpot); });
  }
  if (s.id === 'dec8_birthday') {
    if (flags.blown) add('Kutlama Kartını Aç 💌', () => $('ending').classList.remove('hidden'));
  } else {
    add('Devam →', () => goTo(sceneIndex + 1), !!nearSpot);
  }
}

// ---------- Girdi ----------
let touchActive = false;
function toDesign(e) {
  return { x: e.clientX / scale, y: e.clientY / scale };
}
canvas.addEventListener('pointerdown', (e) => {
  if (!started) return;
  touchActive = true;
  const p = toDesign(e);
  const s = SCENES[sceneIndex];
  if (s.drive) {
    drive.tx = Math.max(150, Math.min(570, p.x));
    return;
  }
  pendingSpot = null;
  for (const sp of spotsFor(s.id)) {
    const q = spotPos(sp);
    if (Math.hypot(q.x - p.x, q.y - 60 - p.y) < 110) {
      pendingSpot = sp;
      player.tx = q.x - 50 * Math.sign(q.x - player.x || 1);
      player.ty = Math.min(floorBot(), Math.max(floorTop(), q.y + 30));
      return;
    }
  }
  player.tx = Math.max(40, Math.min(680, p.x));
  player.ty = Math.max(floorTop(), Math.min(floorBot(), p.y));
});
canvas.addEventListener('pointermove', (e) => {
  if (touchActive && SCENES[sceneIndex].drive) {
    drive.tx = Math.max(150, Math.min(570, toDesign(e).x));
  }
});
window.addEventListener('pointerup', () => { touchActive = false; });

// ---------- Güncelleme ----------
let lastNear = null;
function update(dt) {
  t += dt;
  const s = SCENES[sceneIndex];
  if (s.drive) {
    drive.x += (drive.tx - drive.x) * Math.min(1, dt * (s.rain ? 4 : 7));
    drive.dist += dt * (s.rain ? 220 : 320);
    if (Math.random() < dt * 0.7) {
      drive.walkers.push({ side: Math.random() < 0.5 ? 175 : 545, y: -80, got: false, col: ['#f472b6', '#38bdf8', '#a78bfa', '#facc15'][Math.floor(Math.random() * 4)] });
    }
    drive.walkers.forEach((w) => {
      w.y += dt * (s.rain ? 220 : 320);
      if (!w.got && Math.abs(w.y - (floorBot() - 60)) < 70 && Math.abs(w.side - drive.x) < 110) {
        w.got = true;
        drive.picked++;
        chime();
        burst(drive.x, floorBot() - 120);
        pops.push({ x: drive.x, y: floorBot() - 200, text: 'Öğrenci bindi! 🎒 ' + drive.picked, life: 1 });
      }
    });
    drive.walkers = drive.walkers.filter((w) => w.y < H + 100);
    $('score').textContent = '🎒 ' + drive.picked;
    return;
  }
  const dx = player.tx - player.x;
  const dy = player.ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    const sp = Math.min(d, 260 * dt);
    player.x += (dx / d) * sp;
    player.y += (dy / d) * sp;
    if (Math.abs(dx) > 2) player.face = Math.sign(dx);
    player.walk += dt * 10;
  } else {
    player.walk = 0;
    if (pendingSpot) {
      pendingSpot.act();
      pendingSpot = null;
    }
  }
  if (s.id === 'home') {
    if (Math.hypot(cat.tx - cat.x, cat.ty - cat.y) < 5 && Math.random() < dt * 0.5) {
      cat.tx = 80 + Math.random() * 560;
      cat.ty = floorTop() + 40 + Math.random() * (floorBot() - floorTop() - 40);
    }
    if (cat.purr <= 0) {
      cat.x += Math.sign(cat.tx - cat.x) * Math.min(Math.abs(cat.tx - cat.x), 70 * dt);
      cat.y += Math.sign(cat.ty - cat.y) * Math.min(Math.abs(cat.ty - cat.y), 50 * dt);
    }
    cat.purr -= dt;
  }
  let near = null;
  for (const sp of spotsFor(s.id)) {
    const q = spotPos(sp);
    if (Math.hypot(q.x - player.x, q.y - player.y) < 130) near = sp;
  }
  if ((near && near.label) !== (lastNear && lastNear.label)) {
    lastNear = near;
    setCaption(near);
  }
}

// ---------- Çizim yardımcıları ----------
function rr(x, y, w, h, r, fill, stroke, lw = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function circ(x, y, r, c) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function shadow(x, y, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
}
function room(wall1, wall2, floor) {
  const g = ctx.createLinearGradient(0, 0, 0, floorTop());
  g.addColorStop(0, wall1);
  g.addColorStop(1, wall2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, floorTop());
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorTop(), W, H - floorTop());
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  for (let y = floorTop() + 40; y < H; y += 50) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}
function sky(c1, c2) {
  const g = ctx.createLinearGradient(0, 0, 0, floorTop());
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, floorTop());
}
function palm(x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-6, -150, 12, 150);
  ctx.fillStyle = '#15803d';
  [-2.6, -1.9, -1.2, -0.5, 0.3].forEach((a) => {
    ctx.save();
    ctx.translate(0, -150);
    ctx.rotate(a + Math.sin(t * 1.5) * 0.06);
    ctx.beginPath();
    ctx.ellipse(40, 0, 45, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}
function mountains(y, c1, c2) {
  [[c1, 160], [c2, 90]].forEach(([c, h], k) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 120) ctx.lineTo(x + 60, y - h * (0.5 + 0.5 * Math.abs(Math.sin(x * 0.013 + k))));
    ctx.lineTo(W, y);
    ctx.fill();
  });
}
function label(text, x, y, size = 24, c = '#fff') {
  ctx.fillStyle = c;
  ctx.font = `700 ${size}px Fredoka`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

// Güzel yüzlü Fehime Hoca
function fehime(x, y, face = 1, sc = 1.6, walk = 0) {
  const o = OUTFITS[outfit];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face * sc, sc);
  shadow(0, 2, 26);
  const sw = Math.sin(walk) * 6;
  rr(-12 + sw * 0.3, -32, 10, 32, 4, o.pants);
  rr(2 - sw * 0.3, -32, 10, 32, 4, o.pants);
  rr(-20, -82, 40, 56, 12, o.coat, 'rgba(0,0,0,0.25)', 2);
  ctx.fillStyle = o.coat;
  ctx.save(); ctx.translate(-18, -76); ctx.rotate(sw * 0.04); rr(-6, 0, 10, 36, 5, o.coat, 'rgba(0,0,0,0.2)', 1.5); ctx.restore();
  // şal
  ctx.fillStyle = o.hijab;
  ctx.beginPath();
  ctx.arc(0, -104, 22, Math.PI, 0);
  ctx.lineTo(24, -70);
  ctx.quadraticCurveTo(0, -60, -24, -70);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = o.trim; ctx.lineWidth = 2; ctx.stroke();
  // yüz
  ctx.fillStyle = '#fbe3cc';
  ctx.beginPath(); ctx.ellipse(3, -101, 13, 15.5, 0, 0, Math.PI * 2); ctx.fill();
  // gözler (yeşil, kirpikli)
  [[-2, -103], [9, -103]].forEach(([ex, ey]) => {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, ey, 3.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    circ(ex + 0.4, ey, 1.9, '#16a34a');
    circ(ex + 0.6, ey, 0.9, '#052e16');
    circ(ex + 1.2, ey - 0.8, 0.5, '#fff');
    ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(ex, ey + 1, 3.6, 1.15 * Math.PI, 1.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex, ey - 2, 3.8, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
  });
  // allık & dudak
  ctx.fillStyle = 'rgba(244,114,182,0.35)';
  ctx.beginPath(); ctx.ellipse(-4, -96, 3, 2, 0, 0, Math.PI * 2); ctx.ellipse(12, -96, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9466f';
  ctx.beginPath(); ctx.ellipse(4, -92.5, 3.6, 1.6, 0, 0, Math.PI); ctx.fill();
  ctx.restore();
}
function person(x, y, sc, top, hair, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((opts.face || 1) * sc, sc);
  shadow(0, 2, 22);
  rr(-11, -30, 9, 30, 3, '#27272a');
  rr(2, -30, 9, 30, 3, '#27272a');
  rr(-17, -76, 34, 50, 10, top);
  if (opts.hijab) {
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, -96, 19, Math.PI, 0); ctx.lineTo(20, -68); ctx.lineTo(-20, -68); ctx.fill();
  } else {
    circ(0, -96, 17, hair);
    if (opts.pony) { ctx.beginPath(); ctx.ellipse(-16, -86, 7, 16, 0.4, 0, Math.PI * 2); ctx.fill(); }
  }
  circ(2, -94, 12.5, opts.skin || '#f8d3b0');
  circ(-2, -95, 1.4, '#1e293b');
  circ(7, -95, 1.4, '#1e293b');
  if (opts.glasses) {
    ctx.strokeStyle = '#292524'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-2, -95, 3.6, 0, 7); ctx.moveTo(10.6, -95); ctx.arc(7, -95, 3.6, 0, 7); ctx.stroke();
  }
  ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (opts.sad) ctx.arc(3, -84, 3, 1.15 * Math.PI, 1.85 * Math.PI);
  else ctx.arc(3, -90, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}
const ayrin = (x, y, f = -1, sad = false) => person(x, y, 1.6, '#4a2c36', '#1c1917', { face: f, glasses: true, pony: true, skin: '#d99b66', sad });

function ares(x, y) {
  const bob = cat.purr > 0 ? Math.sin(t * 20) * 1 : 0;
  shadow(x, y + 2, 34);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 10; i++) circ(x - 20 + i * 4, y - 18 + Math.sin(i * 2) * 3, 14, '#fdfdfd');
  circ(x + 24, y - 32 + bob, 15, '#ffffff');
  ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x + 24, y - 32 + bob, 15, 0, 7); ctx.stroke();
  [[14, -44], [32, -44]].forEach(([ex, ey]) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + ex - 6, y + ey + 6 + bob); ctx.lineTo(x + ex, y + ey - 6 + bob); ctx.lineTo(x + ex + 6, y + ey + 6 + bob); ctx.fill(); });
  circ(x + 19, y - 33 + bob, 2.4, '#38bdf8');
  circ(x + 30, y - 33 + bob, 2.4, '#38bdf8');
  circ(x + 25, y - 27 + bob, 1.6, '#f9a8d4');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 24, y - 16); ctx.quadraticCurveTo(x - 46, y - 30 + Math.sin(t * 3) * 8, x - 38, y - 52); ctx.stroke();
  ctx.lineCap = 'butt';
  label('Ares', x + 4, y + 22, 16, '#7c2d12');
}

function wardrobe(x, y) {
  rr(x - 100, y - 300, 200, 300, 12, '#7c3a12', '#451a03', 5);
  rr(x - 90, y - 290, 180, 230, 6, '#3b1d0b');
  ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 88, y - 278); ctx.lineTo(x + 88, y - 278); ctx.stroke();
  const cols = ['#1e293b', '#881337', '#f5f5f4', '#059669', '#1e3a8a', '#57534e', '#7c2d12', '#0284c7', '#18181b', '#fef3c7', '#6d28d9', '#334155'];
  cols.forEach((c, i) => {
    const cx = x - 82 + i * 15;
    ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, y - 278); ctx.lineTo(cx - 6, y - 270); ctx.lineTo(cx + 6, y - 270); ctx.stroke();
    rr(cx - 7, y - 270, 14, i % 3 === 0 ? 200 : 120, 3, c, 'rgba(0,0,0,0.3)', 1);
    if (i % 3 !== 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(cx - 3, y - 270); ctx.lineTo(cx, y - 258); ctx.lineTo(cx + 3, y - 270); ctx.fill(); }
  });
  for (let i = 0; i < 4; i++) rr(x - 80 + i * 42, y - 50, 34, 40, 4, ['#9f1239', '#0f766e', '#0369a1', '#a16207'][i], '#451a03', 2);
  label('Gardırop', x, y - 308, 18, '#7c2d12');
}

function drawSpots(id) {
  spotsFor(id).forEach((sp) => {
    if (sp.shell !== undefined) {
      if (flags['s' + sp.shell]) return;
      const q = spotPos(sp);
      label('🐚', q.x, q.y, 34);
      return;
    }
    const q = spotPos(sp);
    ctx.globalAlpha = 0.5 + Math.sin(t * 4) * 0.3;
    label('▼', q.x, q.y - 150 + Math.sin(t * 4) * 6, 26, '#f97316');
    ctx.globalAlpha = 1;
  });
}

// ---------- Sahne çizimleri ----------
function drawScene(id) {
  const ft = floorTop();
  const fb = floorBot();
  if (id === 'home') {
    room('#fef3c7', '#fde68a', '#c2722a');
    rr(250, ft - 300, 220, 170, 14, '#7dd3fc', '#78350f', 7);
    ctx.fillStyle = '#0284c7'; ctx.fillRect(254, ft - 180, 212, 46);
    circ(420, ft - 250, 22, '#fde047');
    palm(310, ft - 134, 0.5);
    rr(540, ft - 230, 140, 200, 8, '#92400e', '#451a03', 3);
    [0, 1, 2].forEach((r) => ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'].forEach((c, i) => rr(552 + i * 25, ft - 215 + r * 62, 18, 46, 3, c)));
    wardrobe(120, ft + 20);
    ctx.fillStyle = '#fecdd3'; ctx.beginPath(); ctx.ellipse(380, ft + 200, 230, 70, 0, 0, 7); ctx.fill();
    rr(380, ft + 140, 110, 50, 10, '#78350f');
    rr(420, ft + 118, 26, 22, 5, '#fff', '#78350f', 2);
    label('♨️', 433, ft + 108 - Math.sin(t * 3) * 4, 20);
  } else if (id === 'entrance' || id === 'corridor' || id === 'office' || id === 'always_coffee' || id === 'always_talk') {
    room('#fffbeb', '#fef3c7', id === 'entrance' || id === 'corridor' ? '#cbd5e1' : '#b45309');
    if (id === 'entrance') {
      rr(60, 60, 600, 60, 14, '#0f766e', '#fde047', 3);
      label('TDV ANTALYA KIZ ÖĞRENCİ YURDU', 360, 100, 24);
      rr(250, ft - 230, 180, 250, 12, '#cbd5e1', '#64748b', 4);
      rr(510, ft - 80, 60, 90, 10, '#1e293b', '#38bdf8', 3);
      rr(522, ft - 62, 36, 40, 4, flags.scanned ? '#22c55e' : '#0ea5e9');
      palm(660, ft + 10, 0.8);
    } else if (id === 'corridor') {
      rr(60, ft - 260, 150, 150, 10, '#bae6fd', '#92400e', 4);
      rr(530, ft - 250, 150, 260, 8, '#94a3b8', '#475569', 4);
      label('ASANSÖR', 605, ft - 262, 16, '#475569');
      const wave = flags.greeted ? Math.sin(t * 10) * 6 : 0;
      person(400, fb - 140 + wave, 1.5, '#f472b6', '#451a03');
      person(480, fb - 120, 1.5, '#38bdf8', '#78350f', { hijab: true });
    } else {
      ctx.fillStyle = '#fffbeb';
      rr(80, ft - 280, 100, 120, 6, '#fffbeb', '#78350f', 4);
      circ(130, ft - 230, 22, '#a8a29e');
      label('SOKRATES', 130, ft - 172, 12, '#44403c');
      if (id === 'office') {
        label('🏹', 360, ft - 180, 60);
        label('🤿⛺', 590, ft - 180, 50);
      }
      rr(240, ft + 140, 240, 70, 14, '#78350f', '#451a03', 3);
      label(id === 'always_talk' ? '🫖 ❤️' : '☕ 🍬 ☕', 360, ft + 135, 34);
      if (id !== 'office') ayrin(560, fb - 60, -1, id === 'always_talk' && !flags.comforted);
    }
  } else if (id === 'yemekhane') {
    room('#fff7ed', '#ffedd5', '#fed7aa');
    rr(240, 40, 240, 50, 12, '#ea580c');
    label('YEMEKHANE 🥐☕', 360, 75, 24);
    rr(40, ft + 40, 180, 60, 12, '#92400e');
    label('🫖🥯🧀🫒', 130, ft + 30, 30);
    rr(280, ft + 220, 160, 50, 10, '#fff', '#d97706');
    person(330, ft + 210, 1.4, '#a78bfa', '#292524');
    ayrin(610, ft + 40, -1);
    label(flags.ayrin ? '👋' : '', 570, ft - 120 + Math.sin(t * 8) * 6, 34);
    rr(540, ft + 40, 140, 40, 10, '#fff', '#d97706');
  } else if (id === 'jan_piano') {
    room('#fef3c7', '#fde68a', '#92400e');
    rr(220, ft - 200, 280, 200, 12, '#292524', '#0c0a09', 4);
    rr(240, ft - 70, 240, 34, 4, '#fff', '#1c1917', 2);
    for (let k = 0; k < 12; k++) ctx.fillRect(252 + k * 19, ft - 70, 10, 20);
    label('🎼', 360, ft - 120, 40);
    ayrin(600, fb - 80);
  } else if (id === 'feb4_cinema') {
    ctx.fillStyle = '#181028'; ctx.fillRect(0, 0, W, H);
    rr(90, 60, 540, 260, 12, '#fef9c3', '#f59e0b', 4);
    label('🎬 😂 🍿', 360, 200, 50, '#451a03');
    ctx.fillStyle = 'rgba(254,240,138,0.07)';
    ctx.beginPath(); ctx.moveTo(360, H); ctx.lineTo(90, 60); ctx.lineTo(630, 60); ctx.fill();
    for (let r = 0; r < 3; r++) for (let x = 70; x < 720; x += 110) rr(x - 35, ft + 60 + r * 150, 70, 80, 12, '#991b1b', '#450a0a');
    ayrin(470, ft + 180, -1);
    if (flags.laugh > 0) { flags.laugh -= 1 / 60; label('😂', 470, ft - 30 + Math.sin(t * 9) * 6, 34); }
  } else if (id === 'apr5_waterfall') {
    sky('#7dd3fc', '#dcfce7');
    mountains(ft, '#15803d', '#16a34a');
    ctx.fillStyle = '#22c55e'; ctx.fillRect(0, ft, W, H);
    rr(290, 80, 140, ft - 60, 18, '#0ea5e9', '#bae6fd', 4);
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 4;
    for (let y = 90; y < ft; y += 40) { const o = (t * 120) % 40; [320, 360, 400].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, y + o); ctx.lineTo(x, y + o + 18); ctx.stroke(); }); }
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(360, ft + 30, 180, 40, 0, 0, 7); ctx.fill();
    rr(80, ft + 0.7 * (fb - ft) - 30, 170, 60, 10, '#fecdd3', '#e11d48');
    ayrin(600, fb - 100);
  } else if (id === 'apr29_competition') {
    room('#1e1b4b', '#312e81', '#312e81');
    rr(200, 60, 320, 150, 10, '#fff', '#6366f1', 4);
    label('SUNUM & YARIŞMA', 360, 120, 22, '#312e81');
    if (flags.won) label('🏆 🥇', 360, 180, 44);
    rr(80, ft - 40, 560, 70, 10, '#78350f', '#fde047');
    ctx.fillStyle = 'rgba(254,240,138,0.15)'; ctx.beginPath(); ctx.moveTo(360, 0); ctx.lineTo(220, ft); ctx.lineTo(500, ft); ctx.fill();
    ayrin(330, ft - 30, 1);
    rr(370, ft - 110, 40, 70, 6, '#b45309');
    for (let x = 60; x < 720; x += 90) { circ(x, fb + 20, 20, '#0f172a'); rr(x - 24, fb + 40, 48, 50, 10, '#0f172a'); }
  } else if (id === 'jun18_kaleici') {
    sky('#38bdf8', '#fef3c7');
    ctx.fillStyle = '#0284c7'; ctx.fillRect(400, ft - 120, 320, 120);
    rr(20, ft - 340, 330, 340, 8, '#d6d3d1', '#78716c', 4);
    rr(70, ft - 300, 220, 120, 8, '#fef3c7', '#78350f', 4);
    ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.moveTo(50, ft - 300); ctx.lineTo(180, ft - 370); ctx.lineTo(310, ft - 300); ctx.fill();
    ctx.fillStyle = '#e7e5e4'; ctx.fillRect(0, ft, W, H);
    rr(250, ft + 140, 340, 60, 12, '#fff', '#b45309');
    person(220, ft + 130, 1.5, '#0f766e', '#57534e', { hijab: true });
    ayrin(620, ft + 140);
    label(flags.cherry ? '🍒🍒🍒' : '🍒🍒', flags.cherry ? 540 : 440, ft + 140, 30);
  } else if (id === 'oct20_akdeniz') {
    sky('#7dd3fc', '#bae6fd');
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, ft, W, H);
    palm(40, ft, 0.9); palm(690, ft, 0.9);
    [[90, '#0f766e', '🏹 OKÇULUK'], [400, '#0369a1', '🤿 SUALTI']].forEach(([x, c, n]) => { rr(x, ft - 200, 230, 180, 12, '#fef3c7', c); rr(x, ft - 230, 230, 36, 8, c); label(n, x + 115, ft - 204, 18); });
    rr(380, ft + 200, 200, 50, 10, '#fff', '#b45309');
    label('🥪 🥤 🥪', 480, ft + 195, 28);
    ayrin(330, fb - 60, 1);
    person(620, fb - 90, 1.9, '#0f766e', '#292524');
    label('Mikail Hoca', 620, fb - 300, 16, '#0f766e');
  } else if (id === 'sometimes_walk') {
    sky('#38bdf8', '#e0f2fe');
    mountains(ft - 70, '#0284c7', '#38bdf8');
    ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, ft - 70, W, 80);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, ft + 8 + Math.sin(x * 0.05 + t * 3) * 5); ctx.stroke();
    ctx.fillStyle = '#fde68a'; ctx.fillRect(0, ft + 10, W, H);
    palm(60, ft + 40, 0.9); palm(670, ft + 40, 0.9);
    ayrin(player.x + 90, player.y + 10, player.face);
  } else if (id === 'dec8_birthday') {
    room('#2e1065', '#701a75', '#fef3c7');
    for (let x = 30; x < W; x += 50) circ(x, 150 + Math.sin(x * 0.05) * 16, 7, (x / 50) % 2 < 1 ? '#fde047' : '#fb7185');
    rr(80, 60, 560, 54, 14, '#be123c', '#fde047');
    label('🎂 İYİ Kİ DOĞDUNUZ FEHİME HOCAM! 🎂', 360, 96, 22);
    [100, 620].forEach((x, i) => { ctx.fillStyle = i ? '#fb7185' : '#facc15'; ctx.beginPath(); ctx.ellipse(x, 260 + Math.sin(t * 2 + i) * 8, 30, 38, 0, 0, 7); ctx.fill(); });
    const ty = ft + 0.3 * (fb - ft);
    rr(250, ty - 40, 220, 70, 12, '#fff', '#e11d48');
    label('🌼🌼', 290, ty - 45, 30);
    rr(370, ty - 80, 70, 40, 6, '#fda4af', '#e11d48', 2);
    [385, 405, 425].forEach((cx) => { ctx.fillStyle = '#facc15'; ctx.fillRect(cx - 2, ty - 98, 4, 18); if (!flags.blown) { ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(cx, ty - 104 + Math.sin(t * 14 + cx), 4, 7, 0, 0, 7); ctx.fill(); } });
    ayrin(560, fb - 60);
    person(170, fb - 20, 1.5, '#f472b6', '#451a03', { hijab: true });
    confetti.forEach((c) => { c.y += c.v; c.r += 0.05; if (c.y > H) c.y = -10; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-5, -3, 10, 6); ctx.restore(); });
  }
}

function drawDrive(s) {
  const roadL = 110;
  const roadR = 610;
  ctx.fillStyle = s.rain ? '#1e293b' : '#0284c7';
  ctx.fillRect(0, 0, roadL, H);
  ctx.fillStyle = s.rain ? '#334155' : '#fde68a';
  ctx.fillRect(roadR, 0, W - roadR, H);
  ctx.fillStyle = s.rain ? '#0f172a' : '#475569';
  ctx.fillRect(roadL, 0, roadR - roadL, H);
  ctx.fillStyle = '#f8fafc';
  for (let y = -80 + (drive.dist % 120); y < H; y += 120) ctx.fillRect(355, y, 10, 60);
  for (let y = -200 + (drive.dist % 260); y < H; y += 260) {
    if (s.rain) { ctx.fillStyle = '#64748b'; ctx.fillRect(650, y, 6, 120); circ(653, y, 40, 'rgba(254,240,138,0.25)'); }
    else palm(660, y + 150, 0.6);
  }
  drive.walkers.forEach((w) => { if (!w.got) person(w.side, w.y, 1.3, w.col, '#451a03', { hijab: Math.random() < 0 }); });
  const cy = floorBot() - 40;
  const cx = drive.x;
  shadow(cx, cy + 10, 70);
  rr(cx - 60, cy - 190, 120, 200, 30, '#f8fafc', '#334155', 4);
  rr(cx - 48, cy - 160, 96, 50, 12, '#bae6fd', '#0284c7', 3);
  circ(cx, cy - 75, 12, OUTFITS[outfit].hijab);
  circ(cx, cy - 72, 7, '#fbe3cc');
  circ(cx, cy - 180, 9, '#1d4ed8');
  label('VW', cx, cy - 176, 9);
  [-42, 42].forEach((dx) => { ctx.fillStyle = '#fef08a'; ctx.fillRect(cx + dx - 8, cy - 196, 16, 8); });
  if (drive.picked) label('🎒'.repeat(Math.min(4, drive.picked)), cx, cy - 20, 20);
  if (s.rain) {
    ctx.strokeStyle = 'rgba(186,230,253,0.6)'; ctx.lineWidth = 2;
    rain.forEach((r) => { r.y = (r.y + r.s) % H; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 4, r.y + 18); ctx.stroke(); });
    ctx.save(); ctx.translate(cx + 20, cy - 112); ctx.rotate(Math.sin(t * 8) * 0.6); ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -36); ctx.stroke(); ctx.restore();
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  const s = SCENES[sceneIndex];
  if (s.drive) {
    drawDrive(s);
  } else {
    drawScene(s.id);
    drawSpots(s.id);
    if (s.id === 'home') {
      const items = [{ y: cat.y, f: () => ares(cat.x, cat.y) }, { y: player.y, f: () => fehime(player.x, player.y, player.face, 1.6, player.walk) }];
      items.sort((a, b) => a.y - b.y).forEach((i) => i.f());
    } else {
      fehime(player.x, player.y, player.face, 1.6, player.walk);
    }
  }
  particles.forEach((p) => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life -= 0.02;
    ctx.globalAlpha = Math.max(0, p.life);
    label(p.e, p.x, p.y, 22);
  });
  pops.forEach((p) => {
    p.life -= 0.012;
    const e = 1 - (1 - (1 - p.life)) ** 3;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
    label(p.text, p.x, p.y - e * 60, 28, '#be123c');
  });
  ctx.globalAlpha = 1;
  particles = particles.filter((p) => p.life > 0);
  pops = pops.filter((p) => p.life > 0);
}

// ---------- Kıyafet seçimi ----------
OUTFITS.forEach((o, i) => {
  const b = document.createElement('button');
  b.className = 'btn alt';
  b.innerHTML = `<span style="display:inline-block;width:18px;height:18px;border-radius:6px;background:${o.hijab};vertical-align:middle"></span> ${o.name}`;
  b.onclick = () => { outfit = i; $('wardrobe').classList.add('hidden'); pop('✨ Çok zarif!'); };
  $('wbtns').appendChild(b);
});

$('startBtn').onclick = () => {
  started = true;
  chime();
  $('title').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('cap').classList.remove('hidden');
  goTo(0);
};
$('restartBtn').onclick = () => { $('ending').classList.add('hidden'); goTo(0); };

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (started) update(dt);
  render();
  requestAnimationFrame(loop);
}
goTo(0);
requestAnimationFrame(loop);
