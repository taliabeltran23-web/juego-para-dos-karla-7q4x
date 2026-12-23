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
// Momentos de sonido del audio de barajar (segundos): las cartas SOLO se mueven mientras suena; en los silencios quedan quietas
const TOMAS = [[0.05, 1.68], [2.06, 4.25], [4.73, 6.80]];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function mueve(el, a, b, dur, delay = 0, ease = 'cubic-bezier(.3,.7,.3,1)') {
  return el.animate([{ transform: a }, { transform: b }], { duration: Math.max(1, dur), delay, fill: 'forwards', easing: ease }).finished;
}
function jit(k) { return (azar(1000) / 1000 - 0.5) * k; }
function anchoHoja() { return Math.min(window.innerWidth * 0.5, 210); }
const posH = (i, x = 0, y = 0, r = 0, e = 1) => `translate(${x}px, ${-i * 1.6 + y}px) rotate(${r}deg) scale(${e})`;
const actual_ = (h) => getComputedStyle(h).transform;
function construirPila(esc) {
  esc.innerHTML = '';
  const cw = anchoHoja();
  esc.style.setProperty('--cw', cw + 'px');
  for (let i = 0; i < NHOJAS; i++) {
    const d = document.createElement('div');
    d.className = 'hoja'; d.style.zIndex = i;
    d.style.transform = `translate(0, ${-i * 1.6}px) rotate(${((i * 37) % 7 - 3) * 0.3}deg)`;
    d.innerHTML = `<img src="${IMG(i === NHOJAS - 1 ? 'portada' : 'patronaje')}" alt="">`;
    esc.appendChild(d);
  }
}
// Cada estilo recibe la pila (de abajo hacia arriba), la duración que dura el sonido, y devuelve la pila en su nuevo orden
const ESTILOS = [
  // 1) barajada de puente: se parte en dos montones y se entrelazan carta con carta
  async function riffle(h, T, g) {
    const cw = anchoHoja(), n = h.length, m = n / 2;
    const izq = h.slice(0, m), der = h.slice(m);
    await Promise.all([
      ...izq.map((c, i) => mueve(c, actual_(c), posH(i, -cw * 0.62, jit(6), -7 + jit(2)), T * 0.3)),
      ...der.map((c, i) => mueve(c, actual_(c), posH(i, cw * 0.62, jit(6), 7 + jit(2)), T * 0.3)),
    ]);
    if (g !== genBaraje) return h;
    const orden = []; for (let i = 0; i < m; i++) orden.push(izq[i], der[i]);
    orden.forEach((c, k) => { c.style.zIndex = k; });
    const paso = (T * 0.4) / n;
    await Promise.all(orden.map((c, k) => {
      const lado = izq.includes(c) ? -1 : 1;
      return c.animate([{ transform: actual_(c) }, { transform: posH(k, lado * cw * 0.2 + jit(8), -30, lado * 3 + jit(2)), offset: 0.5 }, { transform: posH(k, jit(3), 0, jit(1.6)) }],
        { duration: T * 0.3, delay: k * paso, fill: 'forwards', easing: 'ease-out' }).finished;
    }));
    return orden;
  },
  // 2) barajada "de mano": se sacan paquetes de arriba y se van pasando abajo
  async function manoAMano(h, T, g) {
    const cw = anchoHoja(), paquetes = [];
    const copia = h.slice();
    while (copia.length) paquetes.push(copia.splice(Math.max(0, copia.length - 3 - azar(2)), 4));
    const por = T / paquetes.length;
    let resto = h.slice(), nuevo = [];
    for (const p of paquetes) {
      if (g !== genBaraje) return h;
      resto = resto.filter((c) => !p.includes(c));
      await Promise.all(p.map((c, i) => mueve(c, actual_(c), posH(i, cw * 0.7, -50 - i * 3, 9 + jit(3)), por * 0.5)));
      nuevo = p.concat(nuevo);
      nuevo.forEach((c, k) => { c.style.zIndex = k; });
      await Promise.all([
        ...p.map((c) => mueve(c, actual_(c), posH(nuevo.indexOf(c), jit(3), 0, jit(1.5)), por * 0.5)),
        ...resto.map((c, k) => mueve(c, actual_(c), posH(nuevo.length + k, jit(2), 0, jit(1)), por * 0.4)),
      ]);
    }
    return nuevo.concat(resto).length === h.length ? nuevo.concat(resto) : h;
  },
  // 3) cortes: la mitad de arriba se levanta, gira a un lado y se coloca debajo (dos veces)
  async function cortes(h, T, g) {
    const cw = anchoHoja();
    let orden = h.slice();
    for (let v = 0; v < 2; v++) {
      if (g !== genBaraje) return orden;
      const m = Math.floor(orden.length / 2) + azar(3) - 1;
      const abajo = orden.slice(0, m), arriba = orden.slice(m);
      await Promise.all(arriba.map((c, i) => mueve(c, actual_(c), posH(i, (v ? -1 : 1) * cw * 0.75, -40, (v ? -1 : 1) * 12), T * 0.22)));
      orden = arriba.concat(abajo);
      orden.forEach((c, k) => { c.style.zIndex = k; });
      await Promise.all(orden.map((c, k) => mueve(c, actual_(c), posH(k, jit(3), 0, jit(1.5)), T * 0.25)));
    }
    return orden;
  },
  // 4) abanico: las cartas se abren en arco y se recogen mezcladas
  async function abanico(h, T, g) {
    const cw = anchoHoja(), n = h.length;
    await Promise.all(h.map((c, i) => {
      const u = i / (n - 1) - 0.5;
      return mueve(c, actual_(c), `translate(${u * cw * 1.5}px, ${Math.abs(u) * 40 - 10 - i * 0.2}px) rotate(${u * 62}deg)`, T * 0.45);
    }));
    if (g !== genBaraje) return h;
    const nuevo = mezclar(h);
    nuevo.forEach((c, k) => { c.style.zIndex = k; });
    await Promise.all(nuevo.map((c, k) => mueve(c, actual_(c), posH(k, jit(3), 0, jit(1.6)), T * 0.4, k * 12)));
    return nuevo;
  },
];
// Todas las barajadas del audio se hacen, cada una con un estilo distinto y en orden aleatorio (sin repetir hasta agotarlos)
async function correrBaraje(esc, g) {
  let hojas = [...esc.children];
  const t0 = performance.now();
  sonar('barajar');
  let turno = [];
  for (const [ini, fin] of TOMAS) {
    const hasta = t0 + fin * 1000;
    const desde = t0 + ini * 1000;
    if (desde > performance.now()) await espera(desde - performance.now());
    if (g !== genBaraje) return null;
    if (!turno.length) turno = mezclar(ESTILOS);
    const estilo = turno.pop();
    hojas = await estilo(hojas, Math.max(300, hasta - performance.now()), g);
    if (g !== genBaraje) return null;
    if (hasta > performance.now()) await espera(hasta - performance.now()); // en el silencio las cartas quedan quietas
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
