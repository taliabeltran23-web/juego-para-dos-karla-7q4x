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
let E = { nick: '', card: null, revealed: false, enviada: false, lugar: '', fecha: '', hora: '' };
try { E = { ...E, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch (_) {}
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(E)); } catch (_) {} };
const carta = () => CARTAS.find((c) => c.id === E.card) || null;

/* ================= Sonidos ================= */
const SND = {
  whoosh: Object.assign(new Audio('assets/audio/whoosh.mp3'), { volume: 0.22, preload: 'auto' }),
  campanas: Object.assign(new Audio('assets/audio/campanitas.wav'), { volume: 0.7, preload: 'auto' }),
  elegir: Object.assign(new Audio('assets/audio/elegir.mp3'), { volume: 0.75, preload: 'auto' }),
  jackpot: Object.assign(new Audio('assets/audio/jackpot.mp3'), { volume: 0.7, preload: 'auto' }),
  barajar: Object.assign(new Audio('assets/audio/barajar.mp3'), { volume: 0.8, preload: 'auto' }),
  caida: Object.assign(new Audio('assets/audio/caida.mp3'), { volume: 0.85, preload: 'auto' }),
  ruleta: Object.assign(new Audio('assets/audio/ruleta.mp3'), { volume: 0.8, preload: 'auto' }),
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
  setTimeout(() => ir(E.nick ? 'inicio' : 'apodo'), 650);
}
$('#s-bienvenida').addEventListener('click', entrarDesdeBienvenida);
setTimeout(entrarDesdeBienvenida, 2800);

const inApodo = $('#in-apodo');
inApodo.addEventListener('input', () => { $('#b-apodo').disabled = inApodo.value.trim().length < 1; });
function confirmarApodo() {
  const v = inApodo.value.trim();
  if (!v) return;
  E.nick = v; guardar(); ir('inicio');
  if (!E.tutoVisto) setTimeout(() => iniciarTuto(), 700);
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
$('#m-manual').addEventListener('click', () => cambiarModo('manual'));
$('#m-barajar').addEventListener('click', () => cambiarModo('barajar'));
function cambiarModo(m) {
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
// Cada estilo: plan(n) -> posición final de cada carta; pose(c, i, p, cw, f, n, jt) -> coloca la carta i cuando el avance es p (0–1)
const ESTILOS = [
  { nombre: 'puente', // se parte en dos montones y se entrelazan carta con carta
    plan: (n) => { const m = n / 2; return Array.from({ length: n }, (_, i) => (i < m ? 2 * i : 2 * (i - m) + 1)); },
    pose(c, i, p, cw, f, n, jt) {
      const m = n / 2, lado = i < m ? -1 : 1, pila = i < m ? i : i - m;
      const s = sua(p / 0.3), u = sua(((p - 0.25) / 0.75) * 1.3 - (f[i] / n) * 0.3), sen = Math.sin(Math.PI * u);
      ponerH(c, lerp(pila, f[i], u), lado * cw * 0.62 * s * (1 - u) + lado * cw * 0.12 * sen + jt[i] * s * (1 - u), -26 * sen, lado * 7 * s * (1 - u), sen > 0.1);
    } },
  { nombre: 'mano', // paquetes de arriba que pasan a otro montón (barajada de mano)
    plan: (n) => {
      const J = Math.ceil(n / 3), f = new Array(n), base = [];
      let pos = 0; for (let j = 0; j < J; j++) { for (let k = 0; k < 3; k++) { const i = n - 1 - j * 3 - (2 - k); if (i >= 0) f[i] = pos++; } }
      return f;
    },
    pose(c, i, p, cw, f, n) {
      const J = Math.ceil(n / 3), j = Math.floor((n - 1 - i) / 3), P = 0.85;
      const w0 = (j / J) * P, w1 = ((j + 1) / J) * P, u = cl((p - w0) / (w1 - w0)), e = sua(u), sen = Math.sin(Math.PI * e);
      const fin = sua((p - P) / (1 - P));
      const x = lerp(0, cw * 0.55, e) * (u >= 1 ? 1 - fin : 1);
      ponerH(c, lerp(i, f[i], e), x, -45 * sen, 9 * sen, sen > 0.05);
    } },
  { nombre: 'corte', // la mitad de arriba se levanta, se va a un lado y se coloca debajo
    plan: (n) => { const m = Math.floor(n / 2); return Array.from({ length: n }, (_, i) => (i >= m ? i - m : i + (n - m))); },
    pose(c, i, p, cw, f, n) {
      const m = Math.floor(n / 2), arriba = i >= m;
      const A = sua(p / 0.4), B = sua((p - 0.4) / 0.4), idx = lerp(i, f[i], B);
      if (arriba) ponerH(c, idx, lerp(cw * 0.75 * A, 0, B), lerp(-40 * A, 0, B), lerp(12 * A, 0, B), B < 0.6);
      else ponerH(c, idx, 0, 0, 0, false);
    } },
  { nombre: 'abanico', // se abren en arco y se recogen en otro orden
    plan: (n) => mezclar(Array.from({ length: n }, (_, i) => i)),
    pose(c, i, p, cw, f, n) {
      const u = i / (n - 1) - 0.5, A = sua(p / 0.5), B = sua(((p - 0.5) / 0.5) * 1.25 - (f[i] / n) * 0.25);
      const fx = u * cw * 1.5, fy = Math.abs(u) * 40 - 10, fr = u * 62;
      ponerH(c, lerp(i, f[i], B), lerp(lerp(0, fx, A), 0, B), lerp(lerp(0, fy, A), 0, B), lerp(lerp(0, fr, A), 0, B), p > 0.05 && p < 0.97);
    } },
];
// Las tres barajadas del audio se hacen, cada una con un estilo distinto y en orden aleatorio; en los silencios las cartas no se mueven
// Antes de barajar: sale el mazo, las cartas se muestran una tras otra en abanico (sonido de ruleta que va frenando), se quedan unos segundos y se vuelven a juntar
function animaFija(el, kf, dur, delay, ease) {
  const an = el.animate(kf.map((t) => ({ transform: t })), { duration: dur, delay, easing: ease, fill: 'both' });
  const fin = kf[kf.length - 1];
  return an.finished.then(() => { el.style.transform = fin; an.cancel(); }).catch(() => {});
}
// Instantes (s) de los golpes de la ruleta, medidos con librosa en ruleta.mp3: 0,57 · 1,04 · 1,80 · 2,63 · 3,52 · 4,49 · 5,56 · 6,76 (cada vez más espaciados, como una ruleta que frena).
// Cada carta cae en un golpe, y entre golpe y golpe cae otra, hasta las 14.
const GOLPES_RULETA = [0.57, 0.80, 1.04, 1.42, 1.80, 2.21, 2.63, 3.07, 3.52, 4.00, 4.49, 5.02, 5.56, 6.16];
// Dos formas de sacar el mazo (del video de referencia): abanico circular completo, o pasar todas las cartas de una mano a la otra. Se elige una al azar.
const TF = (x, y, r, sx, sy) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${sx}, ${sy})`;
// ---- Sacar el mazo, guiado por el audio de la ruleta (ruleta.mp3) ----
// El audio es un traqueteo continuo: sube rápido a los 0,2–0,4 s, mantiene golpes fuertes (1,04 · 1,80 · 2,65 · 3,5 · 4,5 · 5,5 s) y se va apagando hasta el silencio a los 7,2 s.
// ENV_RULETA = volumen cada 20 ms (0–99). El movimiento avanza más cuando el sonido es más fuerte y se detiene al apagarse.
const ENV_RULETA = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 5, 8, 8, 28, 31, 30, 30, 40, 40, 48, 51, 52, 69, 67, 52, 54, 60, 71, 69, 61, 53, 52, 53, 49, 43, 42, 42, 42, 46, 57, 69, 69, 77, 68, 63, 62, 63, 68, 66, 79, 84, 95, 84, 62, 58, 55, 51, 52, 53, 59, 60, 59, 62, 62, 58, 63, 62, 52, 48, 55, 56, 46, 40, 46, 45, 39, 40, 47, 47, 53, 64, 68, 65, 61, 54, 46, 55, 75, 93, 99, 82, 62, 55, 52, 50, 52, 60, 60, 54, 61, 63, 50, 49, 58, 59, 55, 51, 44, 43, 51, 52, 45, 42, 38, 34, 41, 45, 39, 48, 52, 51, 60, 59, 55, 52, 49, 41, 56, 67, 86, 97, 89, 72, 62, 53, 47, 46, 51, 54, 48, 45, 53, 57, 56, 54, 46, 50, 51, 43, 44, 45, 47, 54, 51, 51, 43, 34, 36, 37, 33, 37, 34, 38, 46, 46, 50, 50, 49, 41, 33, 41, 42, 58, 73, 85, 88, 67, 66, 65, 45, 59, 55, 46, 44, 44, 50, 45, 55, 52, 54, 52, 40, 53, 52, 54, 50, 40, 39, 39, 46, 43, 43, 37, 30, 31, 29, 31, 28, 30, 29, 35, 38, 37, 39, 34, 37, 37, 40, 38, 37, 45, 65, 77, 87, 87, 66, 73, 64, 55, 49, 52, 51, 48, 46, 38, 40, 37, 45, 47, 54, 48, 47, 33, 41, 43, 43, 40, 37, 29, 30, 31, 40, 38, 34, 30, 26, 24, 24, 26, 25, 26, 28, 31, 35, 36, 38, 40, 36, 38, 36, 37, 37, 39, 35, 43, 59, 63, 61, 58, 65, 61, 51, 51, 40, 41, 38, 42, 43, 36, 35, 31, 36, 37, 39, 39, 39, 40, 40, 32, 30, 37, 37, 35, 35, 32, 25, 23, 20, 21, 27, 26, 23, 21, 21, 19, 18, 20, 21, 17, 17, 17, 16, 14, 13, 14, 13, 13, 14, 15, 13, 13, 13, 12, 10, 10, 15, 20, 20, 17, 14, 12, 12, 10, 9, 9, 7, 6, 5, 5, 4, 4, 4, 3, 3, 2, 2, 1, 1, 1, 0];
const R_INI = 0.2, R_FIN = 6.4;
const CUMR = (() => { const c = [0]; ENV_RULETA.forEach((v) => c.push(c[c.length - 1] + Math.pow(v / 99, 0.7))); return c; })();
function cumR(t) { const x = Math.max(0, Math.min(ENV_RULETA.length, t / PASO_ENV)), i = Math.floor(x); return i >= ENV_RULETA.length ? CUMR[ENV_RULETA.length] : CUMR[i] + (CUMR[i + 1] - CUMR[i]) * (x - i); }
const progR = (t) => cl((cumR(t) - cumR(R_INI)) / (cumR(R_FIN) - cumR(R_INI)));
const envR = (t) => { const i = Math.max(0, Math.min(ENV_RULETA.length - 1, Math.round(t / PASO_ENV))); return ENV_RULETA[i] / 99; };
function tiempoDeProg(q) { let a = R_INI, b = R_FIN; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (progR(m) < q) a = m; else b = m; } return (a + b) / 2; }
const sua2 = (u) => sua(cl(u));

// Versión 1: el mazo pasa a la izquierda de la pantalla y de ahí se abre un medio arco: cada carta gira desde el mazo hasta su lugar, una tras otra, a ritmo del sonido
function verArco(n, cw, H, Hs, disp) {
  const sc = Math.min(0.72, (Hs / 2 - 12) / (0.92 * H));
  const px = -disp * 0.3, ty = -0.42 * H, FLYC = 0.62;
  const ang = (s) => 6 + (s * 166) / (n - 1);
  const dep = Array.from({ length: n }, (_, s) => tiempoDeProg(((s + 0.15) / n) * 0.96));
  const pose = (i, t) => {
    const s = n - 1 - i, q = sua(cl((t - dep[s]) / FLYC));
    return TF(px, ty - i * 1.6 * (1 - q), ang(s) * q, sc, sc);
  };
  return { origen: '50% 92%', pre: true, pose, fin: (s) => TF(px, ty, ang(s), sc, sc), ini: (i) => TF(px, ty - i * 1.6, 0, sc, sc) };
}
// Versión 2: todas las cartas pasan de una mano a la otra en un chorro en arco; salen más seguido cuando el sonido es fuerte y más espaciadas cuando se apaga
function verCascada(n, cw, H, Hs, disp) {
  const sx = Math.min(80, disp * 0.2), ty = 62, FLYC = 0.5;
  const dep = Array.from({ length: n }, (_, s) => tiempoDeProg(((s + 0.2) / n) * 0.97));
  const aterriza = (s) => ({ x: sx, y: ty - s * 1.6, r: ((s * 37) % 5) - 2 });
  const pose = (i, t, P, en) => {
    const s = n - 1 - i, u = cl((t - dep[s]) / FLYC), e = sua(u), A = aterriza(s);
    if (u <= 0) return TF(-sx, -ty - i * 1.6, 0, 1, 1);
    const x = lerp(-sx, A.x, e), y = lerp(-ty - i * 1.6, A.y, e) - 130 * Math.sin(Math.PI * e);
    return TF(x, y, 24 * Math.sin(Math.PI * e) + A.r * e, 1, 1);
  };
  return { origen: '', pre: true, pose, fin: (s) => { const A = aterriza(s); return TF(A.x, A.y, A.r, 1, 1); }, ini: (i) => TF(-sx, -ty - i * 1.6, 0, 1, 1) };
}
async function abrirMazo(esc, g) {
  const hojas = [...esc.children], n = hojas.length;
  const cw = anchoHoja(), H = (cw * 88) / 63;
  const disp = Math.min(window.innerWidth - 24, 400), Hs = esc.clientHeight || 380;
  const dis = azar(2) === 0 ? verArco(n, cw, H, Hs, disp) : verCascada(n, cw, H, Hs, disp);
  const pila = (i) => TF(0, -i * 1.6, 0, 1, 1);
  hojas.forEach((c, i) => { c.style.transformOrigin = dis.origen; c.style.zIndex = 20 + (n - 1 - i); });
  if (dis.pre) {
    await Promise.all(hojas.map((c, i) => animaFija(c, [pila(i), dis.ini(i)], 380, 0, 'ease-out')));
    if (g !== genBaraje) return false;
  }
  sonar('ruleta');
  const t0 = performance.now();
  await new Promise((resolve) => {
    const cuadro = () => {
      if (g !== genBaraje) return resolve();
      const t = (performance.now() - t0) / 1000 - LATENCIA;
      if (t >= 6.95) return resolve();
      const P = progR(t), en = envR(t);
      hojas.forEach((c, i) => { c.style.transform = dis.pose(i, t, P, en); });
      requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
  });
  if (g !== genBaraje) return false;
  hojas.forEach((c, i) => { c.style.transform = dis.fin(n - 1 - i); });
  try { SND.ruleta.pause(); } catch (_) {}
  sonar('whoosh');
  await Promise.all(hojas.map((c, i) => { const s = n - 1 - i; return animaFija(c, [dis.fin(s), pila(i)], 650, s * 25, 'cubic-bezier(.4,0,.2,1)'); }));
  hojas.forEach((c, i) => { c.style.transformOrigin = ''; c.style.zIndex = i * 4; c.style.transform = `translate(0, ${-i * 1.6}px) rotate(0deg)`; });
  if (g !== genBaraje) return false;
  await espera(250);
  return g === genBaraje;
}
async function correrBaraje(esc, g) {
  if (!(await abrirMazo(esc, g))) return null;
  let hojas = [...esc.children];
  const n = hojas.length, cw = anchoHoja();
  const jt = Array.from({ length: n }, () => jit(6));
  const estilos = mezclar(ESTILOS);
  const tomas = TOMAS.map(([ini, fin], k) => ({ ini, fin, est: estilos[k % estilos.length] }));
  let k = 0, plan = tomas[0].est.plan(n);
  hojas.forEach((c, i) => tomas[0].est.pose(c, i, 0, cw, plan, n, jt));
  sonar('barajar');
  const t0 = performance.now();
  return new Promise((resolve) => {
    const cuadro = () => {
      if (g !== genBaraje) return resolve(null);
      const t = (performance.now() - t0) / 1000 - LATENCIA;
      while (k < tomas.length) {
        const T = tomas[k];
        if (t < T.ini) break;
        const p = cl((cumEn(t) - cumEn(T.ini)) / (cumEn(T.fin) - cumEn(T.ini)));
        const fin = t >= T.fin;
        hojas.forEach((c, i) => T.est.pose(c, i, fin ? 1 : p, cw, plan, n, jt));
        if (!fin) break;
        const nuevo = new Array(n); hojas.forEach((c, i) => { nuevo[plan[i]] = c; });
        hojas = nuevo; k++;
        if (k < tomas.length) { plan = tomas[k].est.plan(n); hojas.forEach((c, i) => tomas[k].est.pose(c, i, 0, cw, plan, n, jt)); }
      }
      if (k >= tomas.length) return resolve(hojas);
      requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
  });
}
function cancelarBaraje() {
  genBaraje++; barajando = false;
  try { SND.barajar.pause(); SND.ruleta.pause(); } catch (_) {}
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
  SND.caida.volume = 1; sonar('caida');
  cont.classList.remove('barajando');
  cont.querySelectorAll('.naipe').forEach((n, i) => { // cada carta cae sobre la anterior al ritmo del sonido
    n.animate([{ translate: '0 -80px', scale: '1.12', opacity: 0 }, { translate: '0 0', scale: '1', opacity: 1 }], { duration: 340, delay: i * 110, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'backwards' });
  });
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
  precargarVideo(c.id);
}
function refrescarInvitacion() {
  $('#inv-mensaje').textContent = textoInvitacion();
  const ok = listoInvitacion();
  ['#b-whatsapp', '#b-correo', '#b-guardar'].forEach((s) => { $(s).disabled = !ok; });
}
['#f-lugar', '#f-fecha', '#f-hora'].forEach((s) => $(s).addEventListener('input', () => {
  E.lugar = $('#f-lugar').value; E.fecha = $('#f-fecha').value; E.hora = $('#f-hora').value; guardar(); refrescarInvitacion();
}));
async function precargarVideo(id) {
  if (videoDe === id && videoBlob) return videoBlob;
  videoBlob = null; videoDe = id;
  try {
    const r = await fetch(`assets/video/${id}.mp4`);
    if (!r.ok) throw new Error('sin video');
    videoBlob = await r.blob();
  } catch (_) { videoBlob = null; }
  return videoBlob;
}
const aviso = (t) => { $('#inv-aviso').textContent = t; };
function archivoVideo() {
  const c = carta();
  return videoBlob ? new File([videoBlob], `invitacion-juego-para-dos-${c.id}.mp4`, { type: 'video/mp4' }) : null;
}
function marcarEnviada(tarde) {
  E.enviada = true; guardar();
  ['#b-whatsapp', '#b-correo'].forEach((s) => { $(s).disabled = true; });
  aviso('Listo. Tú elegiste a quién se la enviaste. Solo se puede enviar una vez; para cambiar de carta, Reiniciar.');
  setTimeout(() => ir('inicio'), tarde ? 4500 : 2600);
}
async function compartir(canal) {
  if (!listoInvitacion()) return;
  const texto = textoInvitacion();
  const f = archivoVideo();
  if (!f) { aviso('El video aún está cargando o no está disponible. Intenta de nuevo en unos segundos.'); precargarVideo(E.card); return; }
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try {
      await navigator.share({ files: [f], text: texto, title: 'Juego solo para dos' });
      marcarEnviada();
    } catch (e) {
      aviso(e && e.name === 'AbortError' ? 'Cancelaste el envío. No se mandó nada.' : 'No se pudo abrir el menú de enviar. Prueba "Guardar el video".');
    }
    return;
  }
  // Sin menú de compartir con archivos (computador o navegador antiguo)
  if (canal === 'whatsapp') {
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    aviso('Se abrió WhatsApp con el mensaje. El video no se puede adjuntar desde aquí: guárdalo y adjúntalo tú.');
    marcarEnviada(true);
  } else {
    location.href = 'mailto:?subject=' + encodeURIComponent('Una invitación para ti') + '&body=' + encodeURIComponent(texto);
    aviso('Se abrió tu correo con el mensaje. El video no se puede adjuntar desde aquí: guárdalo y adjúntalo tú.');
    marcarEnviada(true);
  }
}
$('#b-whatsapp').addEventListener('click', () => compartir('whatsapp'));
$('#b-correo').addEventListener('click', () => compartir('correo'));
$('#b-guardar').addEventListener('click', async () => {
  const f = archivoVideo() || (await precargarVideo(E.card), archivoVideo());
  if (!f) { aviso('El video no está disponible todavía.'); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  aviso('Video guardado en tu celular.');
});

/* ================= Arranque ================= */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
/* ---- Tutorial con la voz de Lucas ---- */
const PASOS = [
  { id: '01-bienvenida', t: 'Bienvenidos a Juego solo para dos. Te voy a mostrar, paso a paso, cómo se juega.' },
  { id: '02-nombre', sel: '#b-nombre', t: 'Escribe tu apodo. Aparece aquí, y puedes cambiarlo tocándolo.' },
  { id: '03-baraja', sel: '#b-baraja', t: 'Toca Baraja de cartas. Escoge tú la carta, o deja que las cartas se barajen y el azar decida.' },
  { id: '04-carta', t: 'La carta sale y se voltea, pero no puedes ver qué dice. Cuando estés lista, toca Revelar.' },
  { id: '05-miniatura', sel: '#b-mini', t: 'Tu carta queda guardada en este recuadro. Tócala para volver a verla.' },
  { id: '06-invitacion', sel: '#b-invitar', t: 'Enviar invitación: pon lugar, fecha y hora. Tú eliges por dónde enviarla, WhatsApp o correo, y a quién.' },
  { id: '07-reiniciar', sel: '#b-invitar', t: 'Solo se envía una invitación por carta. Para empezar de nuevo, toca Reiniciar. Tu apodo no se borra.' },
];
let tutoI = 0, tutoAudio = null;
function pasoTuto() {
  const p = PASOS[tutoI], foco = $('#tuto-foco');
  if (tutoAudio) tutoAudio.pause();
  tutoAudio = new Audio(`assets/tutorial/${p.id}.mp3`); tutoAudio.play().catch(() => {});
  $('#tuto-texto').textContent = p.t;
  $('#tuto-sig').textContent = tutoI === PASOS.length - 1 ? 'Listo' : 'Siguiente';
  const el = p.sel && $(p.sel);
  if (el && !el.hidden) {
    const r = el.getBoundingClientRect();
    Object.assign(foco.style, { display: 'block', left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
  } else foco.style.display = 'none';
}
function iniciarTuto() { ir('inicio'); tutoI = 0; document.body.classList.add('en-tuto'); $('#tuto').hidden = false; pasoTuto(); }
function cerrarTuto() { document.body.classList.remove('en-tuto'); $('#tuto').hidden = true; if (tutoAudio) tutoAudio.pause(); E.tutoVisto = true; guardar(); }
$('#tuto-sig').addEventListener('click', () => { if (tutoI >= PASOS.length - 1) return cerrarTuto(); tutoI++; pasoTuto(); });
$('#tuto-saltar').addEventListener('click', cerrarTuto);
$('#b-tuto').addEventListener('click', iniciarTuto);
// precarga suave de imágenes para que la baraja no parpadee
[ 'portada', 'patronaje' ].forEach((n) => { const i = new Image(); i.src = IMG(n); });
})();
