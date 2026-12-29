(() => {
'use strict';

/* ================= Datos ================= */
const CARTAS = [
  { id: 'encuentro-inesperado', nombre: 'Un encuentro inesperado' },
  { id: 'masajista', nombre: 'El masajista' },
  { id: 'secuestro', nombre: 'El secuestro' },
  { id: 'uber', nombre: 'El Uber' },
  { id: 'dados-del-destino', nombre: 'Los dados del destino' },
  { id: 'mision-imposible', nombre: 'Misión imposible' },
];
const IMG = (n) => `assets/cartas/${n}.webp`;
const CLAVE = 'jpd-v1';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

/* ================= Estado ================= */
let E = { nick: '', card: null, revealed: false, enviada: false, lugar: '', fecha: '', hora: '',
  hist: [], recib: [], usos: [], semCred: [], comodines: 0, desde: '', alarma: { on: false, dias: 8, hora: '18:00' }, alarma2: { on: true, antes: 60 }, alarmaVista: '', posponer: 0, notifDia: '' };
try { E = { ...E, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch (_) {}
let enTuto = false;   // durante el tutorial se usan datos de mentira y nada se guarda
const guardar = () => { if (enTuto) return; try { localStorage.setItem(CLAVE, JSON.stringify(E)); } catch (_) {} if (typeof sincronizarPush === 'function') sincronizarPush(); };
const carta = () => CARTAS.find((c) => c.id === E.card) || null;

/* ================= Sonidos ================= */
const SND = {
  whoosh: Object.assign(new Audio('assets/audio/whoosh.mp3'), { volume: 0.22, preload: 'auto' }),
  campanas: Object.assign(new Audio('assets/audio/campanitas.wav'), { volume: 0.7, preload: 'auto' }),
  elegir: Object.assign(new Audio('assets/audio/elegir.mp3'), { volume: 0.75, preload: 'auto' }),
  jackpot: Object.assign(new Audio('assets/audio/jackpot.mp3'), { volume: 0.7, preload: 'auto' }),
  barajar: Object.assign(new Audio('assets/audio/barajar.mp3'), { volume: 0.8, preload: 'auto' }),
  caida: Object.assign(new Audio('assets/audio/caida.mp3'), { volume: 1, preload: 'auto' }),
};
let sonidoListo = false;
function desbloquearSonido() {
  if (sonidoListo) return;
  sonidoListo = true;
  Object.values(SND).forEach((a) => {
    a.muted = true;
    const p = a.play();
    const fin = () => { a.pause(); a.currentTime = 0; a.muted = false; };
    if (p && p.then) p.then(fin).catch(() => { a.muted = false; sonidoListo = false; }); else fin();
  });
}
function sonar(n) { try { const a = SND[n]; a.currentTime = 0; a.play().catch(() => {}); } catch (_) {} }
document.addEventListener('pointerdown', desbloquearSonido, { once: false, passive: true });

/* ================= Pantallas ================= */
let actual = 'bienvenida';
let tCaratula = 0;
function ir(nombre) {
  $$('.pantalla').forEach((p) => p.classList.remove('activa', 'sale'));
  const s = $('#s-' + nombre);
  s.classList.add('activa');
  s.scrollTop = 0;
  actual = nombre;
  if (nombre !== 'baraja' && typeof cancelarBaraje === 'function') cancelarBaraje();
  if (nombre !== 'carta') clearTimeout(tCaratula);
  if (nombre === 'inicio') pintarInicio();
  if (nombre === 'baraja') armarMazo();
  if (nombre === 'invitacion') pintarInvitacion();
  if (nombre === 'calendario') { calSel = ''; calMes = new Date(); calMes.setDate(1); pintarCalendario(); }
}
$$('[data-ir]').forEach((b) => b.addEventListener('click', () => {
  const d = b.dataset.ir;
  // "carta" sin carta escogida vuelve al inicio
  ir(d === 'carta' && !E.card ? 'inicio' : d);
  if (d === 'carta' && E.card) mostrarCarta(false);
}));

/* ================= Modal ================= */
function modal({ titulo, texto = '', input = null, si = 'Aceptar', no = 'Cancelar' }) {
  return new Promise((res) => {
    const m = $('#modal'), inp = $('#modal-in');
    $('#modal-t').textContent = titulo;
    $('#modal-p').textContent = texto;
    inp.hidden = input === null;
    if (input !== null) inp.value = input;
    $('#modal-si').textContent = si;
    $('#modal-no').textContent = no;
    m.hidden = false;
    if (input !== null) setTimeout(() => { inp.focus(); inp.select(); }, 60);
    const cierra = (v) => { m.hidden = true; $('#modal-si').onclick = $('#modal-no').onclick = null; res(v); };
    $('#modal-si').onclick = () => cierra(input !== null ? inp.value.trim() : true);
    $('#modal-no').onclick = () => cierra(null);
  });
}

/* ================= Bienvenida y nombre ================= */
function entrarDesdeBienvenida() {
  const b = $('#s-bienvenida');
  if (!b.classList.contains('activa')) return;
  b.classList.add('sale');
  setTimeout(() => { if (!E.tutoVisto) iniciarTuto(); else ir(E.nick ? 'inicio' : 'apodo'); }, 650);
}
$('#s-bienvenida').addEventListener('click', entrarDesdeBienvenida);
setTimeout(() => { if (E.tutoVisto) entrarDesdeBienvenida(); }, 2800); // la primera vez espera el toque (el audio del tutorial lo necesita)

const inApodo = $('#in-apodo');
inApodo.addEventListener('input', () => { $('#b-apodo').disabled = inApodo.value.trim().length < 1; });
function confirmarApodo() {
  const v = inApodo.value.trim();
  if (!v) return;
  E.nick = v; guardar(); ir('inicio');
}
$('#b-apodo').addEventListener('click', confirmarApodo);
inApodo.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirmarApodo(); });

$('#b-nombre').addEventListener('click', async () => {
  const v = await modal({ titulo: 'Tu nombre', texto: 'Cámbialo cuando quieras. Tu carta no se toca.', input: E.nick, si: 'Guardar' });
  if (v) { E.nick = v; guardar(); pintarInicio(); }
});

/* ================= Inicio ================= */
// El trazo nace de la última vocal del nombre, como el rabito de la L de Lucía en Great Vibes, y se abre hacia la izquierda
function ajustarTrazo(caja = $('#b-nombre')) {
  const t = caja.querySelector('.nombre-texto'), img = caja.querySelector('.trazo');
  if (!t.firstChild || !img) return;
  const txt = t.textContent;
  let k = -1;
  for (let i = txt.length - 1; i >= 0; i--) { if (/[aeiouáéíóúüAEIOUÁÉÍÓÚÜ]/.test(txt[i])) { k = i; break; } }
  if (k < 0) k = txt.length - 1;
  const r = document.createRange();
  r.setStart(t.firstChild, k); r.setEnd(t.firstChild, k + 1);
  const rv = r.getBoundingClientRect(), cb = caja.getBoundingClientRect();
  if (!rv.width) return;
  const fs = parseFloat(getComputedStyle(t).fontSize);
  const W = Math.max(96, fs * 1.9), Hh = W * 450 / 700;
  // el rabito (el de la L de Lucía en Great Vibes) nace en el pie de la última vocal: su punto de salida está al 56,2 % del ancho
  let left = rv.left + rv.width * 0.92 - cb.left - W * 0.562;
  if (left < -4) left = -4;
  img.style.width = W + 'px';
  img.style.left = left + 'px';
  const sonda = document.createElement('span');
  sonda.style.cssText = 'display:inline-block;width:0;height:0';
  t.appendChild(sonda);
  const base = sonda.getBoundingClientRect().bottom; // línea base real del texto
  sonda.remove();
  img.style.top = (base - cb.top - fs * 0.10) + 'px';    // el rabito arranca justo en la línea base, sin tapar las letras
  caja.style.paddingBottom = Math.max(14, Hh + (base - rv.bottom) - fs * 0.02) + 'px';
}
window.ajustarTrazoEn = ajustarTrazo;
window.addEventListener('resize', () => { if (actual === 'inicio') ajustarTrazo(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (actual === 'inicio') ajustarTrazo(); });
function pintarInicio() {
  $('#t-nombre').textContent = E.nick;
  ajustarTrazo();
  const c = carta();
  const mini = $('#mini-img');
  if (c) {
    mini.src = IMG(c.id + '-situacion'); mini.alt = 'Tu carta'; mini.hidden = false;
    mini.classList.remove('difuminada');
    $('#mini-vacio').hidden = true;
  } else { mini.hidden = true; mini.removeAttribute('src'); $('#mini-vacio').hidden = false; }
  $('#b-baraja').disabled = !!c;
  $('#b-invitar').disabled = !c || !!E.enviada;   // una sola invitación por carta
  $('#b-reiniciar').hidden = !c;
  pintarAvisoInicio();
  setTimeout(revisarAlarma, 300);
  $('#t-estado').textContent = !c
    ? 'Escoge una carta de la baraja para empezar.'
    : E.enviada
      ? 'Invitación enviada. Para cambiar de carta, toca Reiniciar.'
      : 'Tu carta ya salió. Puedes enviar la invitación una sola vez.';
}
$('#b-baraja').addEventListener('click', () => ir('baraja'));
$('#b-invitar').addEventListener('click', () => { if (E.card && !E.enviada) ir('invitacion'); });
$('#b-mini').addEventListener('click', () => { if (E.card) { ir('carta'); mostrarCarta(false); } });
$('#b-reiniciar').addEventListener('click', async () => {
  const ok = await modal({ titulo: 'Reiniciar', texto: 'Se quita la carta escogida y se desbloquean los botones. Tu nombre se queda.', si: 'Reiniciar' });
  if (!ok) return;
  E.card = null; E.revealed = false; E.enviada = false; E.lugar = E.fecha = E.hora = ''; guardar();
  pintarInicio();
});

/* ================= Baraja ================= */
function mezclar(a) {
  a = [...a];
  const r = new Uint32Array(a.length);
  (crypto || window.crypto).getRandomValues(r);
  for (let i = a.length - 1; i > 0; i--) { const j = r[i] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const azar = (n) => { const r = new Uint32Array(1); crypto.getRandomValues(r); return r[0] % n; };

let ordenMazo = [];
function ordenNuevo() {
  // siempre al azar y nunca igual al anterior; la carta que salió la vez pasada no vuelve al mismo lugar
  const antes = (E.ultimoOrden || []).join('|');
  let o, intentos = 0;
  do {
    o = mezclar(CARTAS);
    intentos++;
  } while (intentos < 50 && (o.map((c) => c.id).join('|') === antes || (E.ultima && E.ultimoOrden && o.findIndex((c) => c.id === E.ultima) === E.ultimoOrden.indexOf(E.ultima))));
  E.ultimoOrden = o.map((c) => c.id); guardar();
  return o;
}
function armarMazo() {
  cambiarModo('manual');
  const cont = $('#mazo');
  cont.innerHTML = ''; cont.classList.remove('elegida');
  ordenMazo = ordenNuevo();
  const W = cont.clientWidth || 340, Hh = cont.clientHeight || 440;
  const cw = Math.min(window.innerWidth * 0.56, 240), ch = cw * 88 / 63;
  const dx = Math.max(14, (W - cw) / 5), dy = Math.max(16, (Hh - ch) / 5);
  const ox = (W - (cw + dx * 5)) / 2;
  // las cartas más lejanas quedan debajo; la portada cubre la primera. Solo se asoma el borde de cada una.
  ordenMazo.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'naipe' + (i === 0 ? ' portada' : ''); b.style.left = ox + dx * i + 'px'; b.style.top = dy * i + 'px'; b.style.zIndex = 20 - i;
    b.style.setProperty('--dx', (i * 4) + 'px');
    b.setAttribute('aria-label', 'Carta ' + (i + 1));
    b.innerHTML = i === 0 ? `<img src="${IMG('portada')}" alt="">` : `<span class="borde"><svg class="g1" viewBox="-32 -32 64 64"><use href="#gema"/></svg><svg class="g2" viewBox="-32 -32 64 64"><use href="#gema"/></svg></span>`;
    b.addEventListener('click', () => elegirManual(c.id, b));
    cont.appendChild(b);
  });
  armarBaraje();
  if (!$('#v-manual').hidden) barajeoInicial();
}
function elegirManual(id, el) {
  const cont = $('#mazo');
  if (cont.classList.contains('elegida')) return;
  cont.classList.add('elegida');
  el.classList.add('sale'); sonar('elegir');
  setTimeout(() => sacarCarta(id), 380);
}
$('#m-manual').addEventListener('click', () => { if ($('#m-manual').classList.contains('activo')) return; armarMazo(); }); // al volver a «Escojo yo» se vuelve a barajar y las 6 cartas caen con su sonido
$('#m-barajar').addEventListener('click', () => cambiarModo('barajar'));
function cambiarModo(m) {
  if ($('#m-manual').classList.contains('activo') === (m === 'manual')) return; // ya está en esa pestaña: no se reinicia nada
  cancelarBaraje(); $('#mazo').classList.remove('barajando'); $$('#mazo .escena-sobre').forEach((e) => e.remove());
  $('#m-manual').classList.toggle('activo', m === 'manual');
  $('#m-barajar').classList.toggle('activo', m === 'barajar');
  $('#v-manual').hidden = m !== 'manual';
  $('#v-barajar').hidden = m !== 'barajar';
}

/* ---- Barajar: dos montones que se entrelazan; el movimiento sigue al sonido (rápido al principio, frenando al final) ---- */
let barajando = false, genBaraje = 0;
const NHOJAS = 14;
// ---- Barajar sincronizado con el audio (873126, "Cards being shuffled, 3 takes") ----
// Analizado con librosa: hay TRES barajadas audibles —0,10–1,45 s, 2,00–3,15 s y 4,70–6,68 s— y silencio entre ellas.
// ENV_BARAJE = volumen del audio cada 20 ms (0–99). El avance del movimiento sigue ese volumen: sube cuando el sonido sube,
// se detiene cuando se hace silencio, y se corta con el golpe final de cada barajada.
const ENV_BARAJE = [0, 1, 1, 0, 0, 1, 3, 9, 15, 15, 13, 17, 19, 16, 13, 14, 14, 18, 19, 21, 17, 18, 19, 27, 26, 22, 16, 20, 28, 32, 29, 23, 16, 23, 45, 52, 38, 34, 30, 31, 41, 58, 54, 44, 31, 44, 44, 53, 49, 42, 28, 25, 41, 50, 45, 47, 47, 35, 74, 74, 91, 91, 81, 91, 99, 81, 56, 36, 22, 13, 9, 5, 3, 4, 6, 7, 9, 9, 8, 6, 4, 4, 4, 4, 3, 2, 2, 2, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 12, 13, 18, 19, 16, 10, 8, 5, 3, 5, 6, 7, 10, 17, 24, 21, 9, 14, 21, 24, 20, 23, 25, 23, 37, 39, 36, 29, 25, 34, 36, 33, 28, 24, 48, 65, 55, 49, 30, 29, 42, 58, 58, 71, 56, 46, 67, 73, 67, 61, 54, 44, 32, 18, 10, 6, 3, 2, 2, 4, 5, 4, 4, 5, 6, 6, 3, 1, 1, 1, 1, 2, 3, 4, 3, 2, 2, 2, 1, 1, 2, 2, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 3, 4, 4, 3, 2, 1, 2, 2, 2, 2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 2, 2, 2, 0, 1, 1, 6, 10, 15, 15, 14, 35, 38, 21, 14, 24, 36, 35, 30, 30, 29, 22, 40, 39, 29, 19, 21, 40, 42, 52, 40, 35, 40, 45, 49, 24, 15, 12, 6, 25, 29, 22, 18, 12, 8, 22, 24, 20, 18, 21, 27, 20, 18, 31, 27, 9, 15, 26, 27, 38, 32, 16, 22, 35, 44, 33, 38, 39, 48, 41, 31, 29, 13, 9, 33, 53, 43, 31, 45, 39, 22, 17, 33, 31, 9, 5, 40, 42, 35, 28, 36, 29, 29, 11, 11, 25, 26, 23, 12, 35, 39, 38, 34, 15, 9, 4, 3, 1, 0, 0, 1, 1];
const TOMAS = [[0.10, 1.45], [2.00, 3.15], [4.70, 6.68]];
const PASO_ENV = 0.02, LATENCIA = 0.04;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function mueve(el, a, b, dur, delay = 0, ease = 'cubic-bezier(.3,.7,.3,1)') {
  return el.animate([{ transform: a }, { transform: b }], { duration: Math.max(1, dur), delay, fill: 'forwards', easing: ease }).finished;
}
function jit(k) { return (azar(1000) / 1000 - 0.5) * k; }
function anchoHoja() { return Math.min(window.innerWidth * 0.5, 210); }
function construirPila(esc) {
  esc.innerHTML = '';
  const cw = anchoHoja();
  esc.style.setProperty('--cw', cw + 'px');
  for (let i = 0; i < NHOJAS; i++) {
    const d = document.createElement('div');
    d.className = 'hoja'; d.style.zIndex = i * 4;
    d.style.transform = `translate(0, ${-i * 1.6}px) rotate(0deg)`;
    d.innerHTML = `<img src="${IMG(i === NHOJAS - 1 ? 'portada' : 'patronaje')}" alt="">`;
    esc.appendChild(d);
  }
}
// energía acumulada: el movimiento avanza más cuando el audio suena más fuerte
const CUM = (() => { const c = [0]; ENV_BARAJE.forEach((v) => c.push(c[c.length - 1] + Math.pow(v / 99, 0.3))); return c; })();
function cumEn(t) {
  const x = Math.max(0, Math.min(ENV_BARAJE.length, t / PASO_ENV)), i = Math.floor(x);
  return i >= ENV_BARAJE.length ? CUM[ENV_BARAJE.length] : CUM[i] + (CUM[i + 1] - CUM[i]) * (x - i);
}
const sua = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
const cl = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
const lerp = (a, b, u) => a + (b - a) * u;
function ponerH(c, idx, x, y, r, alto) {
  c.style.transform = `translate(${x}px, ${-idx * 1.6 + y}px) rotate(${r}deg)`;
  c.style.zIndex = Math.round(idx * 4) + (alto ? 200 : 0);
}
// ---- Cómo suena el audio: cada toma es un RIFFLE continuo (cartas que se van soltando una a una, cada vez más densas) y termina de golpe.
// Por eso en cada toma TODAS las cartas se mueven de una en una mientras suena, y solo se acomodan al final del sonido.
const TOMAS_B = [[0.12, 1.36], [2.04, 3.06], [4.68, 6.64]];
const ENV_SUAVE = ENV_BARAJE.map((_, i) => { let s = 0, k = 0; for (let d = -3; d <= 3; d++) { const v = ENV_BARAJE[i + d]; if (v !== undefined) { s += v; k++; } } return s / k; });
const CUMB = (() => { const c = [0]; ENV_SUAVE.forEach((v) => c.push(c[c.length - 1] + Math.pow(v / 99, 0.5) + 0.02)); return c; })();
function cumB(t) { const x = Math.max(0, Math.min(ENV_SUAVE.length, t / PASO_ENV)), i = Math.floor(x); return i >= ENV_SUAVE.length ? CUMB[ENV_SUAVE.length] : CUMB[i] + (CUMB[i + 1] - CUMB[i]) * (x - i); }
const progB = (t, a, b) => cl((cumB(t) - cumB(a)) / (cumB(b) - cumB(a)));
const win = (r, p, n, W) => sua((p * (n + W) - r) / W); // la carta de orden r se mueve cuando le toca; el avance p (0–1) lo da el volumen del audio
function poner(c, idx, x, y, r, z) { c.style.transform = `translate(${x}px, ${-idx * 1.6 + y}px) rotate(${r}deg)`; c.style.zIndex = z; }
const ESTILOS = [
  { nombre: 'puente', // dos montones; las cartas caen una de cada lado, intercaladas, sobre el montón del centro
    plan: (n) => { const m = n / 2; return Array.from({ length: n }, (_, i) => (i < m ? 2 * i : 2 * (i - m) + 1)); },
    pose(c, i, p, cw, f, n) {
      const m = n / 2, lado = i < m ? -1 : 1, j = i < m ? i : i - m, off = cw * 0.36;
      const ab = sua(p / 0.1), pm = cl((p - 0.1) / 0.9), u = win(f[i], pm, n, 3), sen = Math.sin(Math.PI * u);
      poner(c, lerp(j, f[i], u), lado * off * ab * (1 - u), -30 * sen, lado * 6 * ab * (1 - u), u > 0 && u < 1 ? 300 + f[i] : Math.round(lerp(j, f[i], u) * 4));
    } },
  { nombre: 'chorro', // todas las cartas pasan, una a una y en arco, de un montón a otro (queda en orden inverso)
    plan: (n) => Array.from({ length: n }, (_, i) => n - 1 - i),
    pose(c, i, p, cw, f, n) {
      const off = cw * 0.3, ab = sua(p / 0.08), ce = sua((p - 0.9) / 0.1), pm = cl((p - 0.08) / 0.82), u = win(f[i], pm, n, 2.5), sen = Math.sin(Math.PI * u);
      const x = u <= 0 ? -off * ab : u >= 1 ? off * (1 - ce) : lerp(-off, off, u);
      poner(c, lerp(i, f[i], u), x, -64 * sen, 18 * sen, u > 0 && u < 1 ? 300 + f[i] : Math.round(lerp(i, f[i], u) * 4));
    } },
  { nombre: 'abajo', // las cartas de arriba se van deslizando, una a una, hacia debajo del mazo
    plan: (n) => { const k = 10; return Array.from({ length: n }, (_, i) => (i >= n - k ? k - 1 - (n - 1 - i) : i + k)); },
    pose(c, i, p, cw, f, n) {
      const k = 10, r = n - 1 - i;
      if (i < n - k) { let sub = 0; for (let q = 0; q < k; q++) sub += win(q, p, k, 3); const idx = i + sub; poner(c, idx, 0, 0, 0, Math.round(idx * 4)); return; }
      const u = win(r, p, k, 3), s2 = Math.sin(Math.PI * u), idx = lerp(i, f[i], u);
      poner(c, idx, cw * 0.40 * s2, -14 * s2, 8 * s2, u <= 0 ? i * 4 : u >= 1 ? f[i] * 4 : u > 0.5 ? 0 : 300 + r);
    } },
  // ---- Las versiones de antes, readaptadas al riffle del audio: ahora cada paquete o carta se mueve cuando le toca, siguiendo el volumen ----
  { nombre: 'mano', // paquetes de 3 cartas de arriba que pasan, uno tras otro, a otro montón
    plan: (n) => Array.from({ length: n }, (_, i) => n - 1 - i),
    pose(c, i, p, cw, f, n) {
      const off = cw * 0.3, ab = sua(p / 0.08), ce = sua((p - 0.9) / 0.1), pm = cl((p - 0.08) / 0.82), J = Math.ceil(n / 3), jj = Math.floor((n - 1 - i) / 3);
      const u = win(jj, pm, J, 1.6), sen = Math.sin(Math.PI * u);
      const x = u <= 0 ? -off * ab : u >= 1 ? off * (1 - ce) : lerp(-off, off, u);
      poner(c, lerp(i, f[i], u), x, -52 * sen, 10 * sen, u > 0 && u < 1 ? 300 + f[i] : Math.round(lerp(i, f[i], u) * 4));
    } },
  { nombre: 'corte-abajo', // la mitad de arriba se levanta a un lado y sus cartas van cayendo, una a una, debajo de la otra mitad
    plan: (n) => { const m = Math.floor(n / 2); return Array.from({ length: n }, (_, i) => (i >= m ? i - m : i + (n - m))); },
    pose(c, i, p, cw, f, n) {
      const m = Math.floor(n / 2), off = cw * 0.34, ab = sua(p / 0.12), pm = cl((p - 0.12) / 0.88), k = n - m;
      if (i < m) { let sub = 0; for (let q = 0; q < k; q++) sub += win(q, pm, k, 3); const idx = i + sub; poner(c, idx, 0, 0, 0, Math.round(idx * 4)); return; }
      const u = win(n - 1 - i, pm, k, 3), sen = Math.sin(Math.PI * u);
      poner(c, lerp(i, f[i], u), lerp(off * ab, 0, u), lerp(-34 * ab, 0, u) - 40 * sen, lerp(8 * ab, 0, u), u <= 0 ? i * 4 + 100 : u >= 1 ? f[i] * 4 : u > 0.5 ? 0 : 300 + i);
    } },
  { nombre: 'corte-arriba', // la mitad de abajo se saca a un lado y sus cartas van cayendo, una a una, encima de la otra mitad
    plan: (n) => { const m = Math.floor(n / 2); return Array.from({ length: n }, (_, i) => (i >= m ? i - m : i + (n - m))); },
    pose(c, i, p, cw, f, n) {
      const m = Math.floor(n / 2), off = cw * 0.34, ab = sua(p / 0.12), pm = cl((p - 0.12) / 0.88);
      if (i >= m) { const idx = lerp(i, i - m, ab); poner(c, idx, 0, 0, 0, Math.round(idx * 4)); return; }
      const u = win(i, pm, m, 3), sen = Math.sin(Math.PI * u);
      poner(c, lerp(i, f[i], u), lerp(-off * ab, 0, u), lerp(-34 * ab, 0, u) - 40 * sen, lerp(-8 * ab, 0, u), u > 0 && u < 1 ? 300 + i : Math.round(lerp(i, f[i], u) * 4) + (u <= 0 ? 0 : 0));
    } },
  { nombre: 'abanico', // las cartas se abren en abanico una a una y se recogen, una a una, en otro orden
    plan: (n) => mezclar(Array.from({ length: n }, (_, i) => i)),
    pose(c, i, p, cw, f, n) {
      const u = i / (n - 1) - 0.5, p1 = cl(p / 0.5), p2 = cl((p - 0.5) / 0.5), s1 = win(i, p1, n, 4), s2 = win(f[i], p2, n, 4);
      const fx = u * cw * 0.5, fy = Math.abs(u) * 34 - 10, fr = u * 50;
      poner(c, lerp(i, f[i], s2), lerp(fx * s1, 0, s2), lerp(fy * s1, 0, s2), lerp(fr * s1, 0, s2), s2 > 0 && s2 < 1 ? 300 + f[i] : Math.round(lerp(i, f[i], s2) * 4) + (s1 > 0 && s2 <= 0 ? 10 : 0));
    } },
];
// Las tres barajadas del audio, cada una con un estilo distinto en orden aleatorio; en los silencios las cartas quedan quietas
async function correrBaraje(esc, g) {
  let hojas = [...esc.children];
  const n = hojas.length, cw = anchoHoja();
  const estilos = mezclar(ESTILOS).slice(0, TOMAS_B.length); // cada vez salen 3 estilos distintos, en orden al azar, de los 7 disponibles
  const t0 = performance.now();
  sonar('barajar');
  const esperaHasta = async (seg) => { const d = seg * 1000 - (performance.now() - t0); if (d > 0) await espera(d); };
  for (let k = 0; k < TOMAS_B.length; k++) {
    const [ini, fin] = TOMAS_B[k], est = estilos[k % estilos.length], plan = est.plan(n);
    await esperaHasta(ini);
    if (g !== genBaraje) return null;
    await new Promise((resolve) => {
      const cuadro = () => {
        if (g !== genBaraje) return resolve();
        const t = (performance.now() - t0) / 1000 - LATENCIA;
        const p = t >= fin ? 1 : progB(Math.max(t, ini), ini, fin);
        hojas.forEach((c, i) => est.pose(c, i, p, cw, plan, n));
        if (t >= fin) return resolve();
        requestAnimationFrame(cuadro);
      };
      requestAnimationFrame(cuadro);
    });
    if (g !== genBaraje) return null;
    const nuevo = new Array(n); hojas.forEach((c, i) => { nuevo[plan[i]] = c; });
    hojas = nuevo;
    hojas.forEach((c, i) => poner(c, i, 0, 0, 0, i * 4));
  }
  return g === genBaraje ? hojas : null;
}
function cancelarBaraje() {
  genBaraje++; barajando = false;
  try { SND.barajar.pause(); } catch (_) {}
}
function armarBaraje() {
  construirPila($('#escena-baraje'));
  barajando = false;
  $('#b-barajar').disabled = false;
}
$('#b-barajar').addEventListener('click', async () => {
  if (barajando) return;
  barajando = true; $('#b-barajar').disabled = true;
  const g = ++genBaraje;
  const esc = $('#escena-baraje');
  const hojas = await correrBaraje(esc, g);
  if (!hojas) return;
  // Azar parejo: todas las cartas tienen exactamente la misma posibilidad (solo se excluye la que acaba de salir, para no repetirla dos veces seguidas)
  const posibles = CARTAS.filter((c) => c.id !== E.ultima);
  const elegida = posibles[azar(posibles.length)];
  const arriba = hojas[hojas.length - 1];
  sonar('elegir'); sonar('jackpot');
  await mueve(arriba, getComputedStyle(arriba).transform, `translate(0, ${-NHOJAS * 1.6 - 70}px) scale(1.18) rotate(-4deg)`, 520, 0, 'cubic-bezier(.2,.9,.3,1.1)');
  if (g !== genBaraje) return;
  await espera(150);
  sacarCarta(elegida.id);
});
// Modo "Escojo yo": al abrir la baraja se ve la misma secuencia de barajeo y las cartas quedan una sobre otra para escoger
async function barajeoInicial() {
  const cont = $('#mazo');
  const g = ++genBaraje;
  cont.classList.add('barajando');
  const esc = document.createElement('div');
  esc.className = 'escena-baraje escena-sobre';
  cont.appendChild(esc);
  construirPila(esc);
  const hojas = await correrBaraje(esc, g);
  if (!hojas) return;
  esc.style.transition = 'opacity .25s'; esc.style.opacity = '0';
  cont.querySelectorAll('.naipe').forEach((n, i) => { n.style.transitionDelay = i * 70 + 'ms'; });
  sonar('caida'); // las 6 cartas caen una sobre otra y quedan listas para escoger
  cont.classList.remove('barajando');
  setTimeout(() => { esc.remove(); cont.querySelectorAll('.naipe').forEach((n) => { n.style.transitionDelay = ''; }); }, 700);
}

/* ================= Carta ================= */
function sacarCarta(id) {
  E.card = id; E.ultima = id; E.revealed = false; E.enviada = false; E.lugar = E.fecha = E.hora = ''; guardar();
  ir('carta');
  mostrarCarta(true);
}
let viendoCaratula = false;
function voltear(haciaDorso) {
  const flip = $('#carta-flip');
  sonar('whoosh');
  flip.classList.toggle('volteada', haciaDorso);
  viendoCaratula = !haciaDorso;
  pintarAccionesCarta();
}
function programarVolteo() {
  clearTimeout(tCaratula);
  if (enTuto) return; // en el tutorial el volteo lo marca la narración
  tCaratula = setTimeout(() => voltear(true), 5000); // la carátula se ve 5 s y luego la carta se voltea
}
function mostrarCarta(conAnimacion) {
  const c = carta();
  if (!c) return ir('inicio');
  clearTimeout(tCaratula);
  $('#t-carta').textContent = 'Tu carta';
  $('#img-patron').src = IMG(c.id + '-situacion');
  $('#img-resp').src = IMG(c.id + '-descripcion');
  $('#img-velo').src = IMG('patronaje');
  const flip = $('#carta-flip'), dorso = $('.dorso');
  flip.classList.remove('entra', 'volteada');
  dorso.classList.add('sin-trans');
  dorso.classList.toggle('revelada', !!E.revealed);
  void dorso.offsetWidth;
  if (!conAnimacion) dorso.classList.remove('sin-trans'); else setTimeout(() => dorso.classList.remove('sin-trans'), 50);
  limpiarChispas();
  if (conAnimacion) {
    viendoCaratula = true; pintarAccionesCarta();
    void flip.offsetWidth;
    flip.classList.add('entra');
    flip.addEventListener('animationend', () => flip.classList.remove('entra'), { once: true });
    sonar('whoosh');
    setTimeout(programarVolteo, 800);
  } else {
    viendoCaratula = false; pintarAccionesCarta();
    flip.style.transition = 'none';
    flip.classList.add('volteada');
    void flip.offsetWidth;
    flip.style.transition = '';
  }
}
function pintarAccionesCarta() {
  // mientras se ve la carátula no hay ningún botón: todos aparecen juntos cuando la carta se voltea
  const ver = viendoCaratula;
  $('#b-revelar').hidden = !!E.revealed || ver;
  $('#b-ver-caratula').hidden = ver;
  $('#b-ocultar').hidden = !E.revealed || ver;
  $('#pista').hidden = !E.revealed || ver;
  $('#b-volver-inicio').hidden = ver;
  $('#s-carta .atras').hidden = ver;
}
$('#b-ver-caratula').addEventListener('click', () => { voltear(false); programarVolteo(); });
$('#b-revelar').addEventListener('click', () => {
  E.revealed = true; guardar();
  $('.dorso').classList.add('revelada');
  pintarAccionesCarta();
  sonar('campanas');
  chispas(3200);
});
$('#b-ocultar').addEventListener('click', () => {
  E.revealed = false; guardar();
  $('.dorso').classList.remove('revelada');
  pintarAccionesCarta();
});
$('#b-volver-inicio').addEventListener('click', () => ir('inicio'));

/* ---- Visor para leer las instrucciones grandes ---- */
$('.dorso').addEventListener('click', () => {
  if (!E.revealed || viendoCaratula) return;
  const c = carta(); if (!c) return;
  const img = $('#visor-img');
  img.src = IMG(c.id + '-descripcion');
  $('#visor').hidden = false;
  const sc = $('.visor-scroll');
  const centrar = () => { sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2; sc.scrollTop = 0; };
  img.complete ? centrar() : (img.onload = centrar);
});
$('#visor-x').addEventListener('click', () => { $('#visor').hidden = true; });

/* ---- Chispas (canvas) ---- */
let rafChispas = 0;
function limpiarChispas() {
  cancelAnimationFrame(rafChispas);
  const cv = $('#chispas'); const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
}
function chispas(ms) {
  const cv = $('#chispas'), g = cv.getContext('2d');
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const W = cv.width, H = cv.height;
  const ps = [];
  const N = 110;
  for (let i = 0; i < N; i++) ps.push({
    x: Math.random() * W, y: H * (0.15 + Math.random() * 0.8), t0: Math.random() * ms * 0.55,
    vida: 900 + Math.random() * 1500, tam: (8 + Math.random() * 22) * dpr, vy: -(10 + Math.random() * 60) * dpr / 1000,
    fr: 2 + Math.random() * 4, ph: Math.random() * 6.28, blanco: Math.random() < 0.35,
  });
  const ini = performance.now();
  const estrella = (x, y, s, a, blanco) => {
    g.save(); g.translate(x, y); g.globalAlpha = a;
    g.fillStyle = blanco ? '#FFFBF0' : '#FFD76E';
    g.shadowColor = '#FFE7A1'; g.shadowBlur = s * 0.9;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4, rr = i % 2 ? s * 0.16 : s * 0.5; g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
    g.closePath(); g.fill(); g.restore();
  };
  cancelAnimationFrame(rafChispas);
  const paso = (now) => {
    const t = now - ini;
    g.clearRect(0, 0, W, H);
    let vivas = 0;
    for (const p of ps) {
      const e = t - p.t0;
      if (e < 0) { vivas++; continue; }
      if (e > p.vida) continue;
      vivas++;
      const u = e / p.vida;
      const tw = 0.55 + 0.45 * Math.sin(p.fr * e / 160 + p.ph);
      estrella(p.x, p.y + p.vy * e, p.tam * (0.6 + 0.4 * tw), Math.sin(Math.PI * u) * tw, p.blanco);
    }
    if (vivas) rafChispas = requestAnimationFrame(paso); else g.clearRect(0, 0, W, H);
  };
  rafChispas = requestAnimationFrame(paso);
}

/* ================= Invitación ================= */
let videoBlob = null, videoDe = null;
function textoInvitacion() {
  const d = E.fecha ? new Date(E.fecha + 'T12:00:00') : null;
  const fecha = d ? d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  let hora = '';
  if (E.hora) { const [h, m] = E.hora.split(':').map(Number); hora = new Date(2000, 0, 1, h, m).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true }); }
  return `💌 Te invito a jugar un juego hecho solo para dos.\n\n📍 Lugar: ${E.lugar || '…'}\n📅 Fecha: ${fecha || '…'}\n🕒 Hora: ${hora || '…'}`;
}
function listoInvitacion() { return !!(E.lugar.trim() && E.fecha && E.hora); }
function pintarInvitacion() {
  const c = carta(); if (!c || E.enviada) return ir('inicio');
  $('#inv-mini').src = IMG(c.id + '-situacion');
  $('#inv-mini').classList.remove('difuminada');
  $('#f-lugar').value = E.lugar; $('#f-fecha').value = E.fecha; $('#f-hora').value = E.hora;
  $('#f-fecha').min = new Date().toISOString().slice(0, 10);
  refrescarInvitacion();
  $('#inv-aviso').textContent = '';
}
function refrescarInvitacion() {
  $('#inv-mensaje').textContent = textoInvitacion();
  const ok = listoInvitacion();
  $('#b-enviar').disabled = !ok;
  clearTimeout(tPrepara);
  if (ok && SERVICIO && !enTuto) tPrepara = setTimeout(() => crearEnlaceServicio().catch(() => {}), 900);   // se prepara con tiempo (sin crear uno por cada letra) para que el menú de compartir abra al instante
}
['#f-lugar', '#f-fecha', '#f-hora'].forEach((s) => $(s).addEventListener('input', () => {
  E.lugar = $('#f-lugar').value; E.fecha = $('#f-fecha').value; E.hora = $('#f-hora').value; guardar(); refrescarInvitacion();
}));
const aviso = (t) => { $('#inv-aviso').textContent = t; };
function marcarEnviada(tarde) {
  E.enviada = true; E.hist.push({ f: hoyISO(), lugar: E.lugar.trim(), fecha: E.fecha, hora: E.hora }); guardar();
  enlaceListo = null;   // ese enlace ya salió: el siguiente sobre que se genere será uno nuevo
  $('#b-enviar').disabled = true;
  aviso('Listo. Tú elegiste a quién se la enviaste. Solo se puede enviar una vez; para cambiar de carta, Reiniciar.');
  setTimeout(() => ir('inicio'), tarde ? 4500 : 2600);
}
// El video no se manda ni se puede descargar desde la aplicación: se envía un enlace a una página web (ver.html) donde se reproduce una sola vez
const SERVICIO = 'https://juego-solo-para-dos-invitaciones.servicio-un-solo-uso.workers.dev';   // dirección del servicio de un solo uso (servicio-un-solo-uso/); vacío = solo vale por aparato
let enlaceListo = null, tPrepara = 0;
function clavesDatos() { return JSON.stringify([E.card, E.lugar.trim(), E.fecha, E.hora]); }
async function crearEnlaceServicio() {
  const k = clavesDatos();
  if (enlaceListo && enlaceListo.k === k) return enlaceListo.p;
  const p = fetch(SERVICIO + '/crear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ c: E.card, l: E.lugar.trim(), f: E.fecha, h: E.hora }) })
    .then((r) => { if (!r.ok) throw new Error('crear'); return r.json(); })
    .then((d) => SERVICIO + '/i/' + d.id);
  enlaceListo = { k, p };
  p.catch(() => { if (enlaceListo && enlaceListo.p === p) enlaceListo = null; });
  return p;
}
function enlaceInvitacion() {
  const t = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => x.toString(16).padStart(2, '0')).join('');
  const o = JSON.stringify({ c: E.card, l: E.lugar.trim(), f: E.fecha, h: E.hora, t });
  const b = btoa(unescape(encodeURIComponent(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return new URL('ver.html', location.href).href + '#' + b;
}
const textoEnvio = (enlace) => textoInvitacion() + '\n\n🎬 Ábrela aquí (se ve una sola vez): ' + enlace;
async function compartir() {
  if (enTuto || !listoInvitacion()) return;
  let enlace;
  try { enlace = SERVICIO ? await crearEnlaceServicio() : enlaceInvitacion(); }
  catch (_) { aviso('No se pudo crear la invitación. Revisa tu internet e intenta de nuevo.'); return; }
  const t = textoEnvio(enlace);
  if (navigator.share) {
    try { await navigator.share({ title: 'Juego solo para dos', text: t }); marcarEnviada(); }
    catch (e) { aviso(e && e.name === 'AbortError' ? 'Cancelaste el envío. No se mandó nada.' : 'No se pudo abrir el menú de enviar. Intenta de nuevo.'); }
    return;
  }
  // computador o navegador sin menú de compartir: se abre WhatsApp con el mensaje
  window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
  aviso('Se abrió WhatsApp con el mensaje y el enlace. Tú eliges a quién se lo envías.');
  marcarEnviada(true);
}
$('#b-enviar').addEventListener('click', compartir);

/* ================= Arranque ================= */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
/* ---- Tutorial: va antes del apodo, usa datos de mentira y recorre toda la aplicación ---- */
const VOZ = {
  '01a': 'Bienvenidos a Juego solo para dos. Te voy a mostrar, paso a paso, cómo se juega.',
  '02a': 'Cuando termine este recorrido, te pediré un apodo. Aparecerá aquí arriba, y podrás cambiarlo cuando quieras, tocándolo.',
  '03a': 'Toca Baraja de cartas.',
  '03c': 'Al hacer clic, se abren dos opciones. La primera se llama Escojo yo.',
  '03b': 'Las seis cartas caen una sobre otra, y tú tocas la que quieras.',
  '04a': 'La carta sale y muestra su carátula. Aquí la ves borrosa, pero eso es solo en el tutorial: cuando juegues de verdad, la verás completa. Después de unos segundos, se voltea.',
  '04b': 'Y al tocar Revelar, aparecen las instrucciones.',
  '04c': 'Las instrucciones también salen borrosas, solo en el tutorial. Cuando juegues de verdad, las leerás completas.',
  '05a': 'La segunda opción es Barajar.',
  '05c': 'Tocas el botón, y el azar escoge la carta por ti.',
  '05b': 'Y la carta que salga, es la que se juega.',
  '06a': 'Al volver al inicio, tu carta queda guardada en este recuadro. Tócala para volver a verla.',
  '07a': 'Ahora, Enviar invitación.',
  '07b': 'Escribe el lugar, la fecha y la hora. Tu pareja recibirá un enlace, y verá un video de un sobre que se abre, una sola vez, en el aparato donde lo abra.',
  '08a': 'Toca Enviar.',
  '08b': 'Se abre el menú del celular. Elige WhatsApp.',
  '08c': 'Recorre tus contactos, y busca a esa persona especial.',
  '08d': 'Se envía el mensaje con un enlace. Tú decides a quién.',
  '08f': 'Tu pareja toca el enlace, y se abre una página web. Al tocar Abrir, se reproduce el video del sobre.',
  '08g': 'Y si alguien toca ese mismo enlace otra vez, ya no se abre. Se ve una sola vez.',
  '08e': 'Todo esto es una simulación. No se mandó nada.',
  '09a': 'Si prefieres el correo, toca Enviar otra vez, y en el menú elige Correo.',
  '09b': 'Escribe la dirección de tu pareja.',
  '09c': 'El mensaje ya trae los datos y el enlace. Toca Enviar.',
  '09d': 'Recuerda: es solo una demostración. Nada se manda de verdad.',
  '10a': 'Solo se envía una invitación por carta. Para empezar de nuevo, toca Reiniciar. Tu apodo no se borra.',
  '12a': "Y cuando es tu pareja quien te invita a ti, toca Recibí una invitación.",
  '12b': "Escribe el día, la hora y el lugar que te enviaron. Si tienes la aplicación, el video de la invitación también te lo recuerda.",
  '12c': "La invitación queda anotada como aceptada, y aparece en el calendario.",
  '13a': "Toca Calendario y alarmas.",
  '13b': "Aquí ves cada invitación que enviaste y cada una que recibiste, y cuántos días llevas sin invitar.",
  '14a': "La primera alarma te recuerda invitar. Si pasan los días que tú elijas sin enviar una invitación, suena. Por defecto, son ocho.",
  '14b': "La segunda alarma te recuerda tus citas. Te avisa a la hora que elijas, antes de cada invitación que aceptaste.",
  '14c': "Así se ve y se oye el aviso. Y suena aunque la aplicación esté cerrada: tú lo apagas deslizándolo.",
  '15a': "Y también hay comodines. Cada semana en la que envías o recibes dos invitaciones, ganas uno.",
  '15b': "Con un comodín puedes liberarte de una invitación de tu pareja, sin reproches. Mientras no tengas un comodín, el botón de liberarme está apagado.",
  '11a': 'Y ahora ya sabes. Una carta, un lugar, una hora… y dos personas decididas a no pensar en nada más. Que empiece el juego. Lo que pase después, será un secreto entre ustedes.',
};
// La voz sigue hablando mientras no suena nada de la aplicación; cuando suena la aplicación (barajar, caída, campanitas…) la voz espera.
const PASOS = [
  { run: async (v, w, d) => { demo(); ir('inicio'); caja('abajo'); await d('01a'); } },
  { run: async (v, w, d) => { demo(); ir('inicio'); await w(450); foco($('#b-nombre')); await d('02a'); } },
  { run: async (v, w, d) => {
    demo(); ir('inicio'); await w(450); foco($('#b-baraja')); await d('03a'); await d('03c'); foco(null);
    await tocar($('#b-baraja'), w); caja('abajo'); await w(1200); falsoMostrar(''); toque($('#m-manual')); await w(6500);                                    // aquí suena el barajado: la voz calla
    await d('03b');
    const nz = $$('#mazo .naipe')[3]; await tocar(nz.querySelector('.borde'), w);
  } },
  { run: async (v, w, d) => {
    demo(true); ir('carta'); mostrarCarta(true); caja('arriba');
    await w(700); await d('04a'); await w(300); voltear(true); await w(1300);  // el volteo suena: la voz calla
    foco($('#b-revelar')); await d('04b'); foco(null); await tocar($('#b-revelar'), w); await w(3500);  // campanitas y chispas: la voz calla
    caja('arriba'); await d('04c');
  } },
  { run: async (v, w, d) => {
    demo(); ir('baraja'); caja('abajo'); await w(900); foco($('#m-barajar')); await d('05a'); foco(null); await tocar($('#m-barajar'), w); await w(500);
    foco($('#b-barajar')); await d('05c'); foco(null); await tocar($('#b-barajar'), w);
    await w(8600); await d('05b');                                  // barajado y jackpot: la voz calla; luego sale la carta
  } },
  { run: async (v, w, d) => { demo(true); ir('inicio'); caja('abajo'); await w(450); foco($('#b-mini')); await d('06a'); } },
  { run: async (v, w, d) => {
    demo(true); ir('inicio'); caja('abajo'); await w(450); foco($('#b-invitar')); await d('07a'); foco(null);
    await tocar($('#b-invitar'), w); await w(600); await Promise.all([llenarInvitacion(w), d('07b')]);
  } },
  { run: async (v, w, d) => { demo(true, true); ir('invitacion'); caja('abajo'); refrescarInvitacion(); await escenaWhatsapp(w, d); } },
  { run: async (v, w, d) => { demo(true, true); ir('invitacion'); caja('abajo'); refrescarInvitacion(); await escenaCorreo(w, d); } },
  { run: async (v, w, d) => { demo(true); E.enviada = true; ir('inicio'); caja('abajo'); await w(450); foco($('#b-reiniciar')); await d('10a'); } },
  { run: async (v, w, d) => {   // recibir una invitación
    demo(true); ir('inicio'); caja('abajo'); await w(450); foco($('#b-recibi-inicio')); await d('12a'); foco(null);
    await tocar($('#b-recibi-inicio'), w); await w(500); caja('abajo');
    await Promise.all([llenarRecibida(w), d('12b')]);
    await tocar($('#rec-si'), w); await w(900); await d('12c');
  } },
  { run: async (v, w, d) => {   // el calendario
    demoCal(); ir('inicio'); caja('abajo'); await w(450); foco($('#b-calendario')); await d('13a'); foco(null);
    await tocar($('#b-calendario'), w); await w(900); caja('abajo'); await d('13b');
  } },
  { run: async (v, w, d) => {   // las dos alarmas
    demoCal(); ir('calendario'); caja('abajo'); await w(500);
    await vista($('#card-al1'), w); foco($('#card-al1')); await d('14a');
    await vista($('#card-al2'), w); foco($('#card-al2')); await d('14b'); foco(null);
    mostrarAlarma({ titulo: 'Tu invitación', texto: 'Mañana a las 7:00 p. m. en Parque Central. La aceptaste: no se te olvide.', ir: false, masTxt: 'Recordarme en 15 minutos' });
    await w(4200); cerrarAlarma(); await d('14c');
  } },
  { run: async (v, w, d) => {   // los comodines
    demoCal(); ir('calendario'); caja('abajo'); await w(500);
    await vista($('#cal-benef'), w); foco($('#cal-benef')); await d('15a');
    const bl = $('#cal-recib .b-lib'); if (bl) { await vista(bl, w); foco(bl); } await d('15b'); foco(null);
  } },
  { run: async (v, w, d) => { demo(true); E.enviada = true; ir('inicio'); caja('abajo'); await d('11a'); } },
];
let tutoI = 0, respaldoE = null, tokTuto = 0;
const tutoAudio = new Audio();   // una sola voz, reutilizada: así el celular no la bloquea entre fragmentos
const VOL0 = Object.fromEntries(Object.entries(SND).map(([k, a]) => [k, a.volume]));
const foco = (el) => {
  const f = $('#tuto-foco');
  if (!el || el.hidden) { f.style.display = 'none'; return; }
  const r = el.getBoundingClientRect();
  Object.assign(f.style, { display: 'block', left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
  caja(r.top + r.height / 2 > window.innerHeight / 2 ? 'arriba' : 'abajo');
};
// muestra un toque (círculo dorado) sobre el elemento y luego lo pulsa: se ve quién toca qué
async function tocar(el, w) { if ($('#falso').hidden) falsoMostrar(''); toque(el); await w(750); el.click(); }
const caja = (pos) => $('.tuto-caja').classList.toggle('arriba', pos === 'arriba');
// datos de mentira: nada de esto toca lo guardado de verdad
function demo(conCarta = false, conDatos = false) {
  if (!conCarta) { E.card = null; E.revealed = false; }
  else if (!E.card) E.card = CARTAS[1].id;
  E.enviada = false; E.hist = []; E.recib = []; E.comodines = 0; E.desde = '';
  if (conDatos) {
    const m = new Date(Date.now() + 86400000);
    E.lugar = 'Restaurante La Terraza'; E.fecha = m.toISOString().slice(0, 10); E.hora = '20:30';
  } else E.lugar = E.fecha = E.hora = '';
}
// datos de mentira para el calendario del tutorial
function demoCal() {
  demo(true);
  const h = (n) => isoDe(new Date(Date.now() + n * 864e5));
  E.desde = h(-12); E.hist = [{ f: h(-9), lugar: 'Restaurante La Terraza', fecha: h(-7), hora: '20:30' }];
  E.recib = [{ id: 'demo1', f: h(-1), fecha: h(1), hora: '19:00', lugar: 'Parque Central', estado: 'aceptada' }];
  E.comodines = 0; E.alarma = { on: true, dias: 8, hora: '18:00' }; E.alarma2 = { on: true, antes: 60 };
  calMes = new Date(); calMes.setDate(1); calSel = '';
}
async function llenarRecibida(w) {
  const m = new Date(Date.now() + 2 * 864e5);
  for (const [s, txt] of [['#rec-fecha', m.toISOString().slice(0, 10)], ['#rec-hora', '19:00'], ['#rec-lugar', 'Parque Central']]) {
    const el = $(s);
    if (el.type === 'text') { for (let i = 1; i <= txt.length; i++) { el.value = txt.slice(0, i); el.dispatchEvent(new Event('input')); await w(55); } }
    else { el.value = txt; el.dispatchEvent(new Event('input')); }
    await w(450);
  }
}
const vista = async (el, w) => { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); await w(700); };
async function llenarInvitacion(w) {
  const m = new Date(Date.now() + 86400000);
  const campos = [['#f-lugar', 'Restaurante La Terraza'], ['#f-fecha', m.toISOString().slice(0, 10)], ['#f-hora', '20:30']];
  for (const [s, txt] of campos) {
    const el = $(s);
    if (el.type === 'text') { for (let i = 1; i <= txt.length; i++) { el.value = txt.slice(0, i); el.dispatchEvent(new Event('input')); await w(55); } }
    else { el.value = txt; el.dispatchEvent(new Event('input')); }
    await w(450);
  }
}
/* ---- Pantallas de mentira (compartir, WhatsApp, correo) ---- */
const falsoMostrar = (html) => { const f = $('#falso'); f.innerHTML = html; f.hidden = false; return f; };
const falsoOcultar = () => { const f = $('#falso'); f.hidden = true; f.innerHTML = ''; };
function toque(el) {
  const f = $('#falso'), r = el.getBoundingClientRect(), s = document.createElement('span');
  s.className = 'fk-toque'; s.style.left = r.left + r.width / 2 + 'px'; s.style.top = r.top + r.height / 2 + 'px';
  f.appendChild(s); el.classList.add('fk-sel'); setTimeout(() => s.remove(), 900);
}
async function escribirFalso(el, txt, w, ms) { for (let i = 1; i <= txt.length; i++) { el.textContent = txt.slice(0, i); await w(ms); } }
const FK_HOJA = `<div class="fk-velo"></div><div class="fk-hoja"><div class="fk-asa"></div><p class="fk-tit">Compartir con…</p><div class="fk-apps">
  <div class="fk-ap" data-a="wa"><i style="background:#25D366">💬</i><span>WhatsApp</span></div>
  <div class="fk-ap" data-a="co"><i style="background:#EA4335">✉️</i><span>Correo</span></div>
  <div class="fk-ap"><i style="background:#4285F4">💾</i><span>Guardar</span></div>
  <div class="fk-ap"><i style="background:#8e44ad">📨</i><span>Mensajes</span></div></div></div>`;
const FK_CONTACTOS = ['Mamá 🌷', 'Camila (trabajo)', 'Papá', 'Sofi', 'Dr. Ruiz', 'Vecina Marta', 'Tío Pepe', 'Pareja ❤️', 'Yoga martes'];
const fkContactos = () => `<div class="fk-tel"><div class="fk-barra wa">←&nbsp; Enviar a…</div><div class="fk-caja-lista"><div class="fk-lista">${
  FK_CONTACTOS.map((n, i) => `<div class="fk-fila"${n.startsWith('Pareja') ? ' data-par' : ''}><b style="background:hsl(${i * 47},45%,62%)">${n[0]}</b><span>${n}</span><em></em></div>`).join('')}</div></div></div>`;
const FALSO_ENLACE = 'invitacion.ejemplo/k7Qx9…';   // enlace de mentira para el tutorial: no es una dirección real
const fkLink = (txt) => aHtml(txt).replace(FALSO_ENLACE, `<span class="fk-link">${FALSO_ENLACE}</span>`);
const fkChat = (txt) => `<div class="fk-tel"><div class="fk-barra wa">←&nbsp; <b class="fk-av">P</b> Pareja ❤️</div><div class="fk-chat"><div class="fk-burbuja"><p>${txt}</p><small>20:12 <u>✓✓</u></small></div></div><div class="fk-entrada"><span>Mensaje</span><button class="fk-enviar wa">➤</button></div></div>`;
const fkCorreo = (txt) => `<div class="fk-tel"><div class="fk-barra co">✕&nbsp; Mensaje nuevo <button class="fk-enviar co">Enviar</button></div><div class="fk-campo"><label>Para</label><span class="fk-para"></span></div><div class="fk-campo"><label>Asunto</label><span class="fk-asunto"></span></div><div class="fk-cuerpo">${txt}</div><div class="fk-ok">Mensaje enviado ✓</div></div>`;
const fkWeb = (c) => `<div class="fk-tel"><div class="fk-url">🔒 ${FALSO_ENLACE}</div><div class="fk-pag">${c}</div></div>`;
const aHtml = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>');
const textoFalso = () => textoEnvio(FALSO_ENLACE);
async function escenaWhatsapp(w, d) {
  const f = falsoMostrar(''); await w(300);
  toque($('#b-enviar')); await d('08a'); await w(300);
  f.innerHTML = FK_HOJA; await w(300); await d('08b');
  toque(f.querySelector('[data-a=wa]')); await w(900);
  f.innerHTML = fkContactos(); await w(500);
  const lis = f.querySelector('.fk-lista'), h = lis.firstElementChild.offsetHeight;
  lis.style.transform = `translateY(-${h * 4}px)`;
  await Promise.all([d('08c'), w(3100)]);
  const par = f.querySelector('[data-par]'); toque(par); await w(1100);
  f.innerHTML = fkChat(fkLink(textoFalso()));
  const envio = (async () => { await w(2200); toque(f.querySelector('.fk-enviar')); await w(500); f.querySelector('.fk-burbuja').classList.add('enviada'); })();
  await Promise.all([d('08d'), envio]); await w(500);
  // lo que ve la pareja: toca el enlace, se abre la página, se reproduce el sobre (carta difuminada) y el enlace queda gastado
  const chat = f.innerHTML;
  toque(f.querySelector('.fk-link')); await w(900);
  f.innerHTML = fkWeb(`<h2>Tienes una invitación</h2><p>Se ve una sola vez, en este aparato.</p><button class="fk-abrir">Abrir</button>`);
  await d('08f');
  toque(f.querySelector('.fk-abrir')); await w(900);
  f.querySelector('.fk-pag').innerHTML = `<video class="fk-pvideo" src="assets/video/tutorial.mp4" playsinline></video>`;
  const vid = f.querySelector('.fk-pvideo');
  await new Promise((fin) => {   // la voz calla mientras suena el video
    const t = setTimeout(fin, 15000); vid.onended = () => { clearTimeout(t); fin(); };
    vid.play().catch(() => { vid.muted = true; vid.play().catch(fin); });
  });
  await w(200);
  { const fe = new Date((E.fecha || new Date(Date.now() + 86400000).toISOString().slice(0, 10)) + 'T12:00:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    f.querySelector('.fk-pag').innerHTML = `<h2>Te espero</h2><div class="fk-datos"><div>📍 Lugar: ${aHtml(E.lugar || 'Restaurante La Terraza')}</div><div>📅 Fecha: ${fe}</div><div>🕒 Hora: 8:30 p. m.</div></div><p>Esta invitación ya se abrió y no se puede volver a ver.</p>`; await w(3200); }
  f.innerHTML = chat; await w(700);
  toque(f.querySelector('.fk-link')); await w(900);
  f.innerHTML = fkWeb(`<h2>Ya se abrió</h2><p>Esta invitación se ve una sola vez.</p>`);
  await d('08g'); await w(400);
  await d('08e'); await w(600);
  falsoOcultar();
}
async function escenaCorreo(w, d) {
  const f = falsoMostrar(''); await w(300);
  toque($('#b-enviar')); await w(700);
  f.innerHTML = FK_HOJA; await w(300); await d('09a');
  toque(f.querySelector('[data-a=co]')); await w(900);
  f.innerHTML = fkCorreo(fkLink(textoFalso())); await w(400);
  await Promise.all([d('09b'), (async () => { await w(300); await escribirFalso(f.querySelector('.fk-para'), 'pareja@correo.com', w, 90); await escribirFalso(f.querySelector('.fk-asunto'), 'Una invitación para ti', w, 50); })()]);
  await w(300); await d('09c');
  toque(f.querySelector('.fk-enviar')); await w(600); f.querySelector('.fk-ok').classList.add('ver');
  await d('09d'); await w(600);
  falsoOcultar();
}
function pasoTuto() {
  const tk = ++tokTuto, vivo = () => tk === tokTuto;
  const w = (ms) => new Promise((res, rej) => setTimeout(() => (vivo() ? res() : rej('x')), ms));
  // d(id): la voz dice ese fragmento y la promesa termina cuando acaba de hablar
  const d = (id) => new Promise((res, rej) => {
    if (!vivo()) return rej('x');
    tutoAudio.pause();
    $('#tuto-texto').textContent = VOZ[id];
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; vivo() ? res() : rej('x'); };
    const a = tutoAudio;
    a.onended = fin;
    a.onerror = () => setTimeout(fin, VOZ[id].length * 65);
    a.src = `assets/tutorial/${id}.mp3`;
    a.play().catch(() => setTimeout(fin, VOZ[id].length * 65));
  });
  falsoOcultar(); foco(null); caja('abajo'); cerrarAlarma(); $('#modal-rec').hidden = true;
  tutoAudio.pause();
  $('#tuto-sig').textContent = tutoI === PASOS.length - 1 ? 'Listo' : 'Siguiente';
  $('#tuto-sig').classList.remove('listo');
  // el botón solo palpita cuando el narrador y la demostración de este paso ya terminaron
  Promise.resolve().then(() => PASOS[tutoI].run(vivo, w, d)).then(() => { if (vivo()) $('#tuto-sig').classList.add('listo'); }).catch((e) => { if (e !== 'x') console.error(e); });
}
function iniciarTuto() {
  if (enTuto) return;
  respaldoE = JSON.parse(JSON.stringify(E)); enTuto = true;
  E = { nick: 'Tu apodo', card: null, revealed: false, enviada: false, lugar: '', fecha: '', hora: '', tutoVisto: true, hist: [], recib: [], usos: [], semCred: [], comodines: 0, desde: '', alarma: { on: false, dias: 8, hora: '18:00' }, alarma2: { on: true, antes: 60 }, alarmaVista: '', posponer: 0, notifDia: '' };
  videoBlob = null; videoDe = null;
  Object.entries(SND).forEach(([k, a]) => { a.volume = VOL0[k] * 0.45; });
  document.body.classList.add('en-tuto'); $('#tuto').hidden = false; tutoI = 0;
  tutoAudio.muted = true; tutoAudio.src = 'assets/audio/whoosh.mp3'; const u = tutoAudio.play(); const des = () => { tutoAudio.pause(); tutoAudio.muted = false; pasoTuto(); };
  if (u && u.then) u.then(des).catch(des); else des();
}
function cerrarTuto() {
  tokTuto++; cerrarAlarma(); $('#modal-rec').hidden = true; falsoOcultar(); foco(null); cancelarBaraje(); clearTimeout(tCaratula); limpiarChispas(); $('#visor').hidden = true;
  document.body.classList.remove('en-tuto'); $('#tuto').hidden = true;
  tutoAudio.pause(); $('#tuto-sig').classList.remove('listo');
  if (enTuto) { E = respaldoE; enTuto = false; }
  Object.entries(SND).forEach(([k, a]) => { a.volume = VOL0[k]; });
  videoBlob = null; videoDe = null;
  E.tutoVisto = true; guardar();
  ir(E.nick ? 'inicio' : 'apodo');   // el apodo se pide cuando termina el tutorial
}
$('#tuto-sig').addEventListener('click', () => { if (tutoI >= PASOS.length - 1) return cerrarTuto(); tutoI++; pasoTuto(); });
$('#tuto-saltar').addEventListener('click', cerrarTuto);
$('#b-tuto').addEventListener('click', iniciarTuto);
// precarga suave de imágenes para que la baraja no parpadee
[ 'portada', 'patronaje' ].forEach((n) => { const i = new Image(); i.src = IMG(n); });

/* ================= Calendario, alarma y beneficios ================= */
const pad2 = (n) => String(n).padStart(2, '0');
const isoDe = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
function hoyISO() { return isoDe(new Date()); }
const fechaDe = (s) => new Date(s + 'T12:00:00');
const diasEntre = (a, b) => Math.round((fechaDe(b) - fechaDe(a)) / 864e5);
const lunesDe = (s) => { const d = fechaDe(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoDe(d); };
const fechaLarga = (s) => fechaDe(s).toLocaleDateString('es', { day: 'numeric', month: 'long' });
const plural = (n, u, us) => n + ' ' + (n === 1 ? u : us);
function horaCorta(h) { if (!h) return ''; const [a, b] = h.split(':').map(Number); return new Date(2000, 0, 1, a, b).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true }); }
function ultimaEnviada() {
  const f = E.hist.map((x) => x.f).sort();
  return f.length ? f[f.length - 1] : E.desde;
}
function diasSinInvitar() { const u = ultimaEnviada(); return u ? Math.max(0, diasEntre(u, hoyISO())) : 0; }

/* uso de la aplicación → comodines: cuentan las invitaciones enviadas y las recibidas de la semana (2 tuyas, 2 de tu pareja, o una y una = 1 comodín) */
const usosDeSemana = () => [...E.hist.map((x) => x.f), ...E.recib.map((x) => x.f)].filter(Boolean);
function registrarUso() {
  if (enTuto) return 0;
  if (!E.desde) E.desde = hoyISO();
  const n = evaluarComodines();
  guardar();
  return n;
}
function evaluarComodines() {
  const por = {};
  usosDeSemana().forEach((u) => { por[lunesDe(u)] = (por[lunesDe(u)] || 0) + 1; });
  let n = 0;
  Object.entries(por).forEach(([w, k]) => { if (k >= 2 && !E.semCred.includes(w)) { E.semCred.push(w); E.semCred = E.semCred.slice(-90); E.comodines++; n++; } });
  return n;
}
const usosSemana = () => usosDeSemana().filter((u) => lunesDe(u) === lunesDe(hoyISO())).length;

/* ---- aviso en el inicio ---- */
function pintarAvisoInicio() {
  const t = $('#t-alarma'); if (!t) return;
  if (!E.card && !E.hist.length && !E.alarma.on) { t.hidden = true; return; }
  const n = diasSinInvitar();
  t.hidden = false;
  t.textContent = E.hist.length || E.desde ? (n === 0 ? 'Hoy es el día de tu última invitación.' : 'Llevas ' + plural(n, 'día', 'días') + ' sin enviar una invitación.') : '';
  t.style.color = E.alarma.on && n >= E.alarma.dias ? 'var(--borgona)' : '';
  t.style.fontWeight = E.alarma.on && n >= E.alarma.dias ? '700' : '';
}
$('#b-calendario').addEventListener('click', () => ir('calendario'));

/* ---- calendario ---- */
let calMes = new Date(); calMes.setDate(1);
let calSel = '';
function marcasDelDia(d) {
  const m = [];
  E.hist.forEach((x) => { if (x.f === d) m.push({ t: 'env', x }); if (x.fecha === d) m.push({ t: 'cita', x }); });
  E.recib.forEach((x) => { if (x.fecha === d) m.push({ t: x.estado === 'liberada' ? 'lib' : 'rec', x }); });
  return m;
}
function pintarCalendario() {
  registrarUso();
  const n = diasSinInvitar(), u = ultimaEnviada() || hoyISO(), vencida = E.alarma.on && n >= E.alarma.dias;
  const f = E.hist.map((x) => x.f).sort();
  let prom = '';
  if (f.length >= 2) { const gaps = f.slice(1).map((x, i) => diasEntre(f[i], x)); prom = ' · sueles invitar cada ' + plural(Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length), 'día', 'días'); }
  const est = $('#cal-estado');
  est.classList.toggle('alerta', vencida);
  est.innerHTML = E.hist.length
    ? `<b class="grande">${n === 0 ? 'Invitaste hoy' : 'Hace ' + plural(n, 'día', 'días') + ' que no invitas'}</b>Tu última invitación fue el ${fechaLarga(f[f.length - 1])}${prom}.`
    : `<b class="grande">${plural(n, 'día', 'días')} contando</b>Aún no hay invitaciones enviadas. Se cuenta desde el ${fechaLarga(u)} y cada invitación que envíes quedará marcada aquí.`;
  // cuadrícula
  const y = calMes.getFullYear(), mes = calMes.getMonth();
  { const t = calMes.toLocaleDateString('es', { month: 'long', year: 'numeric' }); $('#cal-titulo').textContent = t.charAt(0).toUpperCase() + t.slice(1); }
  const off = (new Date(y, mes, 1).getDay() + 6) % 7, nd = new Date(y, mes + 1, 0).getDate(), h = hoyISO();
  let g = '';
  for (let i = 0; i < off; i++) g += '<span class="cal-dia-c fuera"></span>';
  for (let d = 1; d <= nd; d++) {
    const s = y + '-' + pad2(mes + 1) + '-' + pad2(d);
    const pts = marcasDelDia(s).map((m) => `<i class="pt ${m.t}"></i>`).join('');
    g += `<button class="cal-dia-c${s === h ? ' hoy' : ''}${s === calSel ? ' sel' : ''}" data-d="${s}" aria-label="${fechaLarga(s)}">${d}<span class="pts">${pts}</span></button>`;
  }
  $('#cal-grid').innerHTML = g;
  $$('#cal-grid [data-d]').forEach((b) => b.addEventListener('click', () => { calSel = b.dataset.d; pintarCalendario(); }));
  pintarDiaSel();
  pintarRecibidas();
  pintarBeneficios();
  pintarAjusteAlarma();
}
function pintarDiaSel() {
  const c = $('#cal-dia');
  if (!calSel) { c.innerHTML = ''; return; }
  const ms = marcasDelDia(calSel);
  const tx = ms.map((m) => {
    if (m.t === 'env') return `<p><i class="pt env"></i>Ese día enviaste una invitación${m.x.lugar ? ' (' + m.x.lugar + ')' : ''}.</p>`;
    if (m.t === 'cita') return `<p><i class="pt cita"></i>Cita de tu invitación: ${m.x.lugar || 'sin lugar'}${m.x.hora ? ', ' + horaCorta(m.x.hora) : ''}.</p>`;
    if (m.t === 'rec') return `<p><i class="pt rec"></i>Invitación que aceptaste${m.x.hora ? ', ' + horaCorta(m.x.hora) : ''}${m.x.lugar ? ' · ' + m.x.lugar : ''}.</p>`;
    return `<p><i class="pt lib"></i>Invitación liberada sin reproches.</p>`;
  }).join('');
  c.innerHTML = `<p><b>${fechaDe(calSel).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</b></p>` + (tx || '<p>Sin nada anotado.</p>');
}
$('#cal-ant').addEventListener('click', () => { calMes.setMonth(calMes.getMonth() - 1); pintarCalendario(); });
$('#cal-sig').addEventListener('click', () => { calMes.setMonth(calMes.getMonth() + 1); pintarCalendario(); });

/* ---- invitaciones que me hizo mi pareja ---- */
function pintarRecibidas() {
  const l = $('#cal-recib');
  if (!E.recib.length) { l.innerHTML = '<p class="suave chico">Cuando recibas una invitación, anótala aquí: queda en el calendario y la alarma de citas te la recuerda.</p>'; return; }
  l.innerHTML = [...E.recib].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).map((r) => `
    <div class="cal-item${r.estado === 'liberada' ? ' lib' : ''}" data-id="${r.id}">
      <div><b>${fechaLarga(r.fecha)}${r.hora ? ', ' + horaCorta(r.hora) : ''}</b>${r.lugar ? ' · ' + r.lugar : ''}</div>
      <div>${r.estado === 'liberada' ? 'Liberada sin reproches' : 'Aceptada'}</div>
      <div class="acc">${r.estado === 'liberada' || !r.hora ? '' : '<button class="b-cel">Ponerla en el celular</button>'}${r.estado === 'liberada' ? '' : '<button class="b-lib"' + (E.comodines < 1 ? ' disabled' : '') + '>Liberarme sin reproches</button>'}<button class="b-del">Quitar</button></div>${r.estado !== 'liberada' && E.comodines < 1 ? '<small class="suave">Sin comodín no puedes liberarte: se gana con 2 invitaciones en la semana.</small>' : ''}
    </div>`).join('');
  $$('#cal-recib .cal-item').forEach((el) => {
    const r = E.recib.find((x) => x.id === el.dataset.id);
    const bc = el.querySelector('.b-cel'); if (bc) bc.addEventListener('click', () => abrirCel(r));
    const bl = el.querySelector('.b-lib');
    if (bl) bl.addEventListener('click', () => liberar(r));
    el.querySelector('.b-del').addEventListener('click', async () => {
      if (!(await modal({ titulo: 'Quitar', texto: 'Se quita esta invitación del calendario' + (r.estado === 'liberada' ? '. El comodín que usaste no se devuelve.' : '.'), si: 'Quitar' }))) return;
      E.recib = E.recib.filter((x) => x.id !== r.id); guardar(); pintarCalendario();
    });
  });
}
async function liberar(r) {
  if (E.comodines < 1) return;
  const ok = await modal({ titulo: 'Liberarme', texto: 'Usas 1 comodín y te liberas de esta invitación sin reproches. Te quedarán ' + (E.comodines - 1) + '.', si: 'Liberarme' });
  if (!ok) return;
  E.comodines--; r.estado = 'liberada'; r.libre = hoyISO(); guardar();
  $('#cal-msg').textContent = 'Listo: quedaste libre de esa invitación, sin reproches.';
  pintarCalendario();
}
const recFecha = $('#rec-fecha'), recLugar = $('#rec-lugar');
const recHora = $('#rec-hora');
const abrirRecibi = () => { recFecha.value = ''; recHora.value = ''; recLugar.value = ''; $('#rec-si').disabled = true; $('#modal-rec').hidden = false; };
$('#b-recibi').addEventListener('click', abrirRecibi);
$('#b-recibi-inicio').addEventListener('click', abrirRecibi);
const okRecibi = () => { $('#rec-si').disabled = !(recFecha.value && recHora.value); };
recFecha.addEventListener('input', okRecibi); recHora.addEventListener('input', okRecibi);
$('#rec-no').addEventListener('click', () => { $('#modal-rec').hidden = true; });
$('#rec-si').addEventListener('click', () => {
  if (!recFecha.value || !recHora.value) return;
  E.recib.push({ id: Date.now().toString(36) + Math.floor(Math.random() * 99), f: hoyISO(), fecha: recFecha.value, hora: recHora.value, lugar: recLugar.value.trim(), estado: 'aceptada' });
  const nuevo = evaluarComodines(); guardar(); $('#modal-rec').hidden = true; if (!enTuto) { pedirPermiso(); setTimeout(() => abrirCel(E.recib[E.recib.length - 1]), 400); }
  if (actual !== 'calendario') ir('calendario');
  calSel = recFecha.value; calMes = fechaDe(recFecha.value); calMes.setDate(1); pintarCalendario();
  $('#cal-msg').textContent = 'Anotada. ' + (E.alarma2.on ? 'Te la recordaré el ' + fechaLarga(recFecha.value) + '.' : 'La alarma de citas está apagada.') + (nuevo ? ' ¡Ganaste un comodín!' : '');
});

/* ---- beneficios ---- */
function pintarBeneficios() {
  const u = usosSemana();
  const pts = `<span class="dots2" aria-hidden="true"><i class="${u >= 1 ? 'ok' : ''}"></i><i class="${u >= 2 ? 'ok' : ''}"></i></span>`;
  $('#cal-benef').innerHTML = `<b class="grande">${plural(E.comodines, 'comodín', 'comodines')}</b>
    Cada semana en la que envías o recibes 2 invitaciones ganas 1 comodín (pueden ser 2 tuyas, 2 de tu pareja, o una y una). Con un comodín te liberas de una invitación, sin reproches.<br>
    Esta semana: ${u >= 2 ? '¡ya ganaste el comodín de esta semana!' : 'llevas ' + plural(u, 'invitación', 'invitaciones') + ' de 2'} ${pts}`;
}

/* ---- alarmas: ajustes ---- */
function pintarAjusteAlarma() {
  if (typeof pintarPushNota === 'function') pintarPushNota();
  $('#al-on').checked = E.alarma.on;
  $('#al-dias').textContent = E.alarma.dias;
  $('#al-hora').value = E.alarma.hora;
  const n = diasSinInvitar();
  $('#al-nota').textContent = 'Sonará a las ' + horaCorta(E.alarma.hora) + ' cuando lleves ' + plural(E.alarma.dias, 'día', 'días') + ' sin invitar (hoy llevas ' + n + '), y se repite cada día hasta que envíes una. Suena cuando abres la aplicación y, con ella en segundo plano, avisa si el celular lo permite.';
  $('#al2-on').checked = E.alarma2.on;
  $('#al2-antes').value = String(E.alarma2.antes);
  const prox = proximaCita();
  $('#al2-nota').textContent = prox ? 'Próxima: ' + fechaLarga(prox.fecha) + ', ' + horaCorta(prox.hora) + (prox.lugar ? ' · ' + prox.lugar : '') + '.' : 'Cuando anotes una invitación que recibiste, aquí verás la próxima.';
}
async function pedirPermiso() { if ('Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (_) {} } sincronizarPush(true); pintarPushNota(); }
$('#al-on').addEventListener('change', (e) => { E.alarma.on = e.target.checked; guardar(); pintarAjusteAlarma(); pintarAvisoInicio(); if (E.alarma.on) pedirPermiso(); });
$('#al-menos').addEventListener('click', () => { E.alarma.dias = Math.max(2, E.alarma.dias - 1); guardar(); pintarAjusteAlarma(); pintarAvisoInicio(); });
$('#al-mas').addEventListener('click', () => { E.alarma.dias = Math.min(30, E.alarma.dias + 1); guardar(); pintarAjusteAlarma(); pintarAvisoInicio(); });
$('#al-hora').addEventListener('change', (e) => { if (e.target.value) { E.alarma.hora = e.target.value; E.alarmaVista = ''; guardar(); pintarAjusteAlarma(); } });
$('#al2-on').addEventListener('change', (e) => { E.alarma2.on = e.target.checked; guardar(); pintarAjusteAlarma(); if (E.alarma2.on) pedirPermiso(); });
$('#al2-antes').addEventListener('change', (e) => { E.alarma2.antes = Number(e.target.value); (E.recib || []).forEach((r) => { r.avisada = false; r.pos = 0; }); guardar(); pintarAjusteAlarma(); });

/* ---- las dos alarmas suenan igual; cambia el concepto ---- */
let tAlarma = 0, alarmaAhora = null;
const msCita = (r) => new Date(r.fecha + 'T' + r.hora + ':00').getTime();
function proximaCita() {
  const ahora = Date.now() - 36e5;
  return E.recib.filter((r) => r.estado !== 'liberada' && r.hora && msCita(r) >= ahora).sort((a, b) => msCita(a) - msCita(b))[0] || null;
}
function citaDebida() {
  if (enTuto || !E.alarma2.on || !E.nick || !E.tutoVisto || ['bienvenida', 'apodo'].includes(actual)) return null;
  const ya = Date.now();
  return E.recib.filter((r) => r.estado !== 'liberada' && r.hora && !r.avisada && (!r.pos || ya >= r.pos)
    && ya >= msCita(r) - E.alarma2.antes * 60000 && ya <= msCita(r) + 6 * 36e5).sort((a, b) => msCita(a) - msCita(b))[0] || null;
}
function alarmaDebida() {
  if (enTuto || !E.alarma.on || !E.nick || !E.tutoVisto) return false;
  if (['bienvenida', 'apodo'].includes(actual)) return false;
  if (diasSinInvitar() < E.alarma.dias) return false;
  const a = new Date(), [hh, mm] = E.alarma.hora.split(':').map(Number);
  if (a.getHours() * 60 + a.getMinutes() < hh * 60 + mm) return false;
  if (E.alarmaVista === hoyISO()) return false;
  if (E.posponer && Date.now() < E.posponer) return false;
  return true;
}
function cuandoCita(r) {
  const h = hoyISO(), m = isoDe(new Date(Date.now() + 864e5));
  const dia = r.fecha === h ? 'Hoy' : r.fecha === m ? 'Mañana' : fechaLarga(r.fecha);
  return dia + ' a las ' + horaCorta(r.hora) + (r.lugar ? ' en ' + r.lugar : '');
}
function sonarAlarma() { sonar('campanas'); try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([300, 150, 300]); } catch (_) {} }
function avisoFondo(titulo, cuerpo, tag) {
  if ('Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
    navigator.serviceWorker.ready.then((r) => r.showNotification(titulo, { body: cuerpo, tag, requireInteraction: true, vibrate: [300, 150, 300], icon: 'icons/icon-192.png' })).catch(() => {});
  }
}
function mostrarAlarma(a) {
  alarmaAhora = a;
  $('#alarma-t').textContent = a.titulo; $('#alarma-txt').textContent = a.texto;
  $('#alarma-ir').hidden = !a.ir; $('#alarma-mas').textContent = a.masTxt;
  $('#alarma').hidden = false;
  sonarAlarma(); clearInterval(tAlarma); tAlarma = setInterval(sonarAlarma, 4500);
}
function revisarAlarma() {
  registrarUso();
  if (!$('#alarma').hidden) return;
  const r = citaDebida();
  if (r) {
    if (document.hidden) { if (E.notifCita !== r.id) { E.notifCita = r.id; guardar(); avisoFondo('Tu invitación', cuandoCita(r), 'cita-' + r.id); } return; }
    mostrarAlarma({ titulo: 'Tu invitación', texto: (cuandoCita(r) + '. La aceptaste: no se te olvide.').replace('..', '.'), ir: false, masTxt: 'Recordarme en 15 minutos',
      ok: () => { r.avisada = true; }, mas: () => { r.pos = Date.now() + 9e5; } });
    return;
  }
  if (!alarmaDebida()) return;
  const txt = 'Llevas ' + plural(diasSinInvitar(), 'día', 'días') + ' sin enviar una invitación. Tu pareja se alegrará de recibir una.';
  if (document.hidden) { if (E.notifDia !== hoyISO()) { E.notifDia = hoyISO(); guardar(); avisoFondo('Juego solo para dos', txt, 'alarma-invitacion'); } return; }
  mostrarAlarma({ titulo: 'Es hora de invitarle', texto: txt, ir: true, masTxt: 'Recordarme en 1 hora',
    ok: () => { E.alarmaVista = hoyISO(); E.posponer = 0; }, mas: () => { E.posponer = Date.now() + 36e5; }, ira: () => { E.alarmaVista = hoyISO(); } });
}
function cerrarAlarma() { clearInterval(tAlarma); $('#alarma').hidden = true; }
$('#alarma-ok').addEventListener('click', () => { if (alarmaAhora && alarmaAhora.ok) alarmaAhora.ok(); guardar(); cerrarAlarma(); });
$('#alarma-mas').addEventListener('click', () => { if (alarmaAhora && alarmaAhora.mas) alarmaAhora.mas(); guardar(); cerrarAlarma(); });
$('#alarma-ir').addEventListener('click', () => { if (alarmaAhora && alarmaAhora.ira) alarmaAhora.ira(); guardar(); cerrarAlarma(); ir(E.card && !E.enviada ? 'invitacion' : 'inicio'); });
/* ---- Avisos con la app cerrada (Web Push): el servicio solo recibe la dirección de aviso del aparato y los INSTANTES; los textos se quedan aquí ---- */
const VAPID_PUB = 'BLIegeUNp-ex9VKn_c-rppwkfvV7-SjDJtUbCRQWVYz9hklWRbvNchF3MPsaY9Dp_O2jm8W_M7K7ijEZg7wtQ5I';
function horariosAlarmas() {
  const ya = Date.now(), L = [];
  if (E.alarma && E.alarma.on) {
    const base = fechaDe(ultimaEnviada() || E.desde || hoyISO()), [hh, mm] = E.alarma.hora.split(':').map(Number);
    for (let k = 0; k < 14; k++) {
      const d = new Date(base); d.setDate(d.getDate() + E.alarma.dias + k); d.setHours(hh, mm, 0, 0);
      const t = d.getTime(); if (t <= ya || isoDe(d) === E.alarmaVista) continue;
      L.push({ t, titulo: 'Es hora de invitarle', texto: 'Llevas ' + plural(Math.round((t - base.getTime()) / 864e5), 'día', 'días') + ' sin enviar una invitación.' });
    }
  }
  if (E.alarma2 && E.alarma2.on) (E.recib || []).forEach((r) => {
    if (r.estado === 'liberada' || !r.hora || r.avisada) return;
    const t = msCita(r) - E.alarma2.antes * 60000; if (t <= ya) return;
    L.push({ t, titulo: 'Tu invitación', texto: cuandoCita(r) });
  });
  (E.recib || []).forEach((r) => {   // y otra vez a la hora exacta de la cita
    if (r.estado === 'liberada' || !r.hora || E.alarma2.antes === 0 || !E.alarma2.on) return;
    const t = msCita(r); if (t > ya) L.push({ t, titulo: 'Tu invitación es ahora', texto: cuandoCita(r) });
  });
  if (window.__prueba && window.__prueba > ya - 6e4) L.push({ t: window.__prueba, titulo: 'Prueba de aviso', texto: 'Si ves esto con la app cerrada, los avisos funcionan.' });
  return L.sort((a, b) => a.t - b.t).slice(0, 60);
}
async function pushLista() {
  if (enTuto || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return null;
  try { return await navigator.serviceWorker.ready; } catch (_) { return null; }
}
async function sincronizarPush(ya) {
  if (enTuto) return;
  clearTimeout(window.__tPush);
  const hacer = async () => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await pushLista(); if (!reg) return;
    try {
      const L = horariosAlarmas();
      const c = await caches.open('jpd-alarmas'); await c.put('alarmas.json', new Response(JSON.stringify(L), { headers: { 'Content-Type': 'application/json' } }));
      let s = await reg.pushManager.getSubscription();
      if (!s && L.length) {
        const k = Uint8Array.from(atob(VAPID_PUB.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
        s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
      }
      if (!s) return;
      const r = await fetch(SERVICIO + '/push/registrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: s.endpoint, ts: L.map((x) => x.t) }) });
      window.__pushOk = r.ok; pintarPushNota();
    } catch (_) { window.__pushOk = false; }
  };
  if (ya) return hacer();
  window.__tPush = setTimeout(hacer, 1500);
}
async function diagPush() {
  const reg = await pushLista(); let s = null; try { s = reg && await reg.pushManager.getSubscription(); } catch (_) {}
  const L = horariosAlarmas(), p = L.filter((x) => x.titulo !== 'Prueba de aviso')[0];
  $('#push-diag').textContent = 'Permiso: ' + (('Notification' in window) ? Notification.permission : 'no disponible') + ' · Aparato registrado: ' + (s ? 'sí' : 'no') + ' · Servicio: ' + (window.__pushOk === true ? 'avisado' : window.__pushOk === false ? 'sin respuesta' : '—') + ' · Próximo aviso: ' + (p ? new Date(p.t).toLocaleString('es', { weekday: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'ninguno');
}
function pintarPushNota() {
  const n = $('#push-nota'), b = $('#push-activar'); if (!n) return;
  diagPush();
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), inst = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  b.hidden = true;
  if (!('Notification' in window) || !('PushManager' in window)) n.textContent = ios && !inst ? 'En iPhone, para que suene con la app cerrada, primero instálala en la pantalla de inicio (Compartir → Agregar a pantalla de inicio) y ábrela desde ahí.' : 'Este aparato no permite avisos con la app cerrada; sonará cuando la abras.';
  else if (Notification.permission === 'granted') n.textContent = 'Avisos con la app cerrada: activados en este aparato. Cuando llegue la hora, te aparece el aviso con sonido; lo apagas deslizándolo.';
  else if (Notification.permission === 'denied') n.textContent = 'Tienes los avisos bloqueados en este aparato. Para que suene con la app cerrada, actívalos en los ajustes del celular para esta aplicación.';
  else { n.textContent = 'Para que la alarma suene aunque la app esté cerrada, activa los avisos.'; b.hidden = false; }
}
$('#push-activar').addEventListener('click', () => pedirPermiso());
$('#push-probar').addEventListener('click', async () => {
  if (Notification.permission === 'default') await pedirPermiso();
  if (Notification.permission !== 'granted') { $('#push-diag').textContent = 'Primero activa los avisos de esta aplicación en los ajustes del celular.'; return; }
  window.__prueba = Date.now() + 25000; await sincronizarPush(true);
  $('#push-diag').textContent = window.__pushOk ? 'Listo: en 25 segundos te llegará un aviso de prueba. Cierra la app y apaga la pantalla.' : 'No se pudo registrar el aviso. Revisa que tengas internet.';
});
setTimeout(() => { pintarPushNota(); sincronizarPush(); }, 2500);
/* ---- Llevar la alarma al celular: alarma del reloj (Android) y calendario con recordatorios (Android y iPhone). Todo se arma aquí, en el aparato; no se envía nada ---- */
const esAndroid = /Android/i.test(navigator.userAgent);
const p2 = (n) => String(n).padStart(2, '0');
const icsFecha = (d) => d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + 'T' + p2(d.getHours()) + p2(d.getMinutes()) + '00';
const icsTxt = (t) => String(t || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, ' ');
function crearIcs(evs) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Juego solo para dos//ES', 'CALSCALE:GREGORIAN'];
  evs.forEach((e, i) => {
    L.push('BEGIN:VEVENT', 'UID:jpd-' + Date.now().toString(36) + i + '@juego-solo-para-dos', 'DTSTAMP:' + icsFecha(new Date()) , 'DTSTART:' + icsFecha(e.ini), 'DTEND:' + icsFecha(new Date(e.ini.getTime() + (e.dur || 60) * 60000)), 'SUMMARY:' + icsTxt(e.titulo));
    if (e.lugar) L.push('LOCATION:' + icsTxt(e.lugar));
    if (e.repite) L.push('RRULE:FREQ=DAILY;COUNT=' + e.repite);
    (e.avisos || [0]).forEach((m) => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsTxt(e.titulo), 'TRIGGER:' + (m ? '-PT' + m + 'M' : 'PT0M'), 'END:VALARM'));
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
function entregarIcs(texto, nombre) {
  const blob = new Blob([texto], { type: 'text/calendar;charset=utf-8' }), url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
let celR = null;
function abrirCel(r) {
  if (!r) return; celR = r;
  const ini = new Date(msCita(r)), antes = E.alarma2.antes, al = new Date(ini.getTime() - antes * 60000);
  const dentro = al.getTime() - Date.now() < 24 * 36e5 && al.getTime() > Date.now();
  $('#cel-txt').textContent = cuandoCita(r) + '.';
  $('#cel-reloj').hidden = !esAndroid;
  $('#cel-reloj').disabled = !dentro;
  $('#cel-nota').textContent = esAndroid ? (dentro ? 'La alarma del reloj suena como cualquier alarma de tu celular, a las ' + horaCorta(p2(al.getHours()) + ':' + p2(al.getMinutes())).replace(/\.$/, '') + '.' : 'La alarma del reloj solo se puede poner para las próximas 24 horas. Usa el calendario, o vuelve a tocar este botón ese día.') : 'En iPhone, se agrega al Calendario con su recordatorio. Si toca confirmar, acepta «Agregar».';
  $('#modal-cel').hidden = false;
}
$('#cel-no').addEventListener('click', () => { $('#modal-cel').hidden = true; });
$('#cel-reloj').addEventListener('click', () => {
  const r = celR, al = new Date(msCita(r) - E.alarma2.antes * 60000);
  location.href = 'intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=' + al.getHours() + ';i.android.intent.extra.alarm.MINUTES=' + al.getMinutes() + ';S.android.intent.extra.alarm.MESSAGE=Cita;end';
  $('#modal-cel').hidden = true;
});
$('#cel-cal').addEventListener('click', () => {
  const r = celR, antes = E.alarma2.antes;
  entregarIcs(crearIcs([{ ini: new Date(msCita(r)), titulo: 'Cita', lugar: r.lugar, avisos: antes ? [antes, 0] : [0] }]), 'cita.ics');
  $('#modal-cel').hidden = true;
});
$('#al-cal').addEventListener('click', () => {
  const [hh, mm] = E.alarma.hora.split(':').map(Number), base = fechaDe(ultimaEnviada() || E.desde || hoyISO());
  const ini = new Date(base); ini.setDate(ini.getDate() + E.alarma.dias); ini.setHours(hh, mm, 0, 0);
  if (ini.getTime() < Date.now()) { const h = new Date(); h.setHours(hh, mm, 0, 0); if (h.getTime() < Date.now()) h.setDate(h.getDate() + 1); ini.setTime(h.getTime()); }
  entregarIcs(crearIcs([{ ini, titulo: 'Es hora de invitarle', dur: 15, repite: 14, avisos: [0] }]), 'recordatorio.ics');
});
setInterval(revisarAlarma, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarAlarma(); });
registrarUso();

})();
