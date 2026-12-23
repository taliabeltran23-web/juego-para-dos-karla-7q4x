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
  // Azar parejo: cada carta tiene la misma posibilidad en cada tirada. Solo se le suma un empujoncito (+40 % por cada tirada sin salir, hasta +320 %)
  // a la que lleva más tiempo ausente, para que ninguna se quede sin salir demasiado. Nada obliga a que salgan las 6 antes de repetir.
  const aus = E.ausente || {};
  const pesos = CARTAS.filter((c) => c.id !== E.ultima).map((c) => ({ c, w: 1 + 0.4 * Math.min(aus[c.id] || 0, 8) }));
  let r = (azar(100000) / 100000) * pesos.reduce((s, x) => s + x.w, 0);
  const elegida = (pesos.find((x) => (r -= x.w) < 0) || pesos[pesos.length - 1]).c;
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
  E.ausente = E.ausente || {}; CARTAS.forEach((c) => { E.ausente[c.id] = c.id === id ? 0 : (E.ausente[c.id] || 0) + 1; });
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
