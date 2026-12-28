import { abreElSitio, aNumero, ejecutar, enrutar, IP_SITIO, mismaRed, redSana, SITIO, subred } from './red.js';
import { ARREGLOS, CASOS } from './casos.js';

const $ = (s) => document.querySelector(s);
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const angosto = matchMedia('(max-width: 900px)');
let caso, red, viajeActual = 0;
const resueltos = new Set(), historial = [];
let enHistorial = 0;

const crear = (etiqueta, datos = {}, ...hijos) => {
  const el = Object.assign(document.createElement(etiqueta), datos);
  el.append(...hijos);
  return el;
};
const svg = (etiqueta, datos = {}, ...hijos) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
  Object.entries(datos).forEach(([k, v]) => el.setAttribute(k, v));
  el.append(...hijos);
  return el;
};

// ---------- Mapa ----------
const COMPU = 'M-15-13h30v19h-30zM-7 13h14M0 6v7';
const NODOS = {
  pc: { nombre: 'Tu compu', dibujo: COMPU, ancho: [70, 270], alto: [180, 60] },
  vecina: { nombre: 'La de al lado', dibujo: COMPU, ancho: [70, 60], alto: [62, 60] },
  impresora: { nombre: 'Impresora', dibujo: 'M-9-5v-9H9v9M-15-5h30V8h-6M-9 8h-6V-5M-9 3H9v11H-9z', ancho: [70, 480], alto: [298, 60] },
  router: { nombre: 'Router', dibujo: 'M-16 1h32v11h-32zM-9 1v-14M9 1v-14M-9 7h.1M-2 7h.1', ancho: [250, 270], alto: [180, 220] },
  proveedor: { nombre: 'Proveedor', dibujo: 'M0-4 9 14M0-4-9 14M-6 8H6M-7-14a10 10 0 0 0 0 14M7-14a10 10 0 0 1 0 14', ancho: [415, 270], alto: [180, 370] },
  dns: { nombre: 'DNS', dibujo: 'M-14-13h28v11h-28zM-14 2h28v11h-28zM-8-7.500h.1M-8 7.500h.1', ancho: [575, 120], alto: [88, 520] },
  sitio: { nombre: SITIO, dibujo: 'M-15-13h30v26h-30zM-15-5h30M-9 2h9M-9 7h16', ancho: [575, 420], alto: [272, 520] },
};
const CABLES = [['pc', 'router', '--naranja'], ['vecina', 'router', '--verde'], ['impresora', 'router', '--azul'],
  ['router', 'proveedor', '--marron'], ['proveedor', 'dns', '--azul'], ['proveedor', 'sitio', '--verde']];

function dibujarMapa() {
  const lado = angosto.matches ? 'alto' : 'ancho';
  const mapa = $('#mapa');
  mapa.setAttribute('viewBox', lado === 'alto' ? '0 20 360 572' : '10 20 625 535');
  const cables = CABLES.map(([a, b, color]) => {
    const [x1, arriba] = NODOS[a][lado], [x2, y2] = NODOS[b][lado];
    const y1 = lado === 'alto' ? arriba + 68 : arriba; // en vertical el cable sale por debajo del nombre
    const d = lado === 'alto' ? `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}` : `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;
    const g = svg('g', { id: `c-${a}-${b}` }, svg('path', { class: 'par', d, style: `stroke:var(${color})` }), svg('path', { class: 'par-blanco', d }));
    if (a === 'pc' && !red.cable) g.setAttribute('class', 'suelto');
    return g;
  });
  const dirs = { pc: '', router: '192.168.1.1', impresora: '192.168.1.20', vecina: '192.168.1.40', proveedor: '181.23.40.1', dns: red.dns, sitio: IP_SITIO };
  const nodos = Object.entries(NODOS).map(([id, n]) => svg('g', { id: `n-${id}`, class: `nodo ${id === 'pc' ? 'yo' : ''}`, transform: `translate(${n[lado]})` },
    svg('rect', { x: -31, y: -27, width: 62, height: 54, rx: 13 }), svg('path', { d: n.dibujo }),
    texto(45, n.nombre), texto(61, dirs[id], 'dir')));
  mapa.replaceChildren(...cables, ...nodos);
}
function texto(y, contenido, clase = '') {
  // El borde blanco evita que el cable tape la letra
  const el = svg('text', { y, class: clase, stroke: '#fff', 'stroke-width': 5, 'paint-order': 'stroke', 'stroke-linejoin': 'round' });
  el.textContent = contenido;
  return el;
}

const mover = (punto, camino, alReves, ms, vigente) => new Promise((fin) => {
  const largo = camino.getTotalLength();
  let inicio;
  const paso = (t) => {
    inicio ??= t;
    if (!vigente()) return fin();
    const k = Math.min((t - inicio) / ms, 1);
    const { x, y } = camino.getPointAtLength(largo * (alReves ? 1 - k : k));
    punto.setAttribute('transform', `translate(${x} ${y})`);
    k < 1 ? requestAnimationFrame(paso) : fin();
  };
  requestAnimationFrame(paso);
});

const MOTIVOS = {
  'sin-cable': 'No salió de tu compu: no hay cable.',
  'nadie-contesta': 'Preguntó en tu red y no contestó nadie con esa dirección.',
  'sin-puerta': 'No salió de tu compu: no sabe por dónde ir a otra red.',
  'puerta-lejos': 'No salió de tu compu: la puerta de enlace quedó fuera de su red.',
  'puerta-inexistente': 'No salió de tu red: en esa puerta de enlace no hay nadie.',
  'proveedor-caido': 'Pasó por el router y se frenó en el proveedor.',
  'servidor-caido': 'Llegó hasta afuera, pero ese servidor no contesta.',
  'no-existe': 'Salió a internet y nadie tiene esa dirección.',
};

async function animar(viaje) {
  const mio = ++viajeActual, vigente = () => mio === viajeActual;
  const mapa = $('#mapa');
  mapa.querySelectorAll('.paquete').forEach((x) => x.remove());
  mapa.querySelectorAll('.nodo').forEach((x) => x.classList.remove('freno', 'llego'));
  if (!viaje) return;
  const tramos = viaje.camino.slice(1).map((b, i) => {
    const a = viaje.camino[i];
    const derecho = $(`#c-${a}-${b} path`);
    return { camino: derecho ?? $(`#c-${b}-${a} path`), alReves: !derecho };
  });
  if (!quieto.matches && tramos.length) {
    const punto = svg('circle', { class: 'paquete', r: 10 });
    mapa.append(punto);
    for (const t of tramos) await mover(punto, t.camino, t.alReves, 380, vigente);
    if (viaje.llega) for (const t of tramos.toReversed()) await mover(punto, t.camino, !t.alReves, 260, vigente);
    punto.remove();
  }
  if (!vigente()) return;
  const ultimo = viaje.camino.at(-1);
  $(`#n-${ultimo}`).classList.add(viaje.llega ? 'llego' : 'freno');
  $('#viaje').textContent = viaje.llega ? `Llegó a ${NODOS[ultimo].nombre.toLowerCase()} y volvió.` : MOTIVOS[viaje.motivo] ?? 'Sin un DNS no sabe a qué dirección ir.';
}

// ---------- Consola ----------
function escribir(linea) {
  linea = linea.trim();
  if (!linea) return;
  historial.push(linea);
  enHistorial = historial.length;
  const { lineas, viaje } = ejecutar(red, linea);
  const salida = $('#salida');
  salida.append(crear('b', { textContent: `C:\\>${linea}\n` }), `${lineas.join('\n')}\n\n`);
  salida.scrollTop = salida.scrollHeight;
  animar(viaje);
}
$('#linea').addEventListener('submit', (e) => {
  e.preventDefault();
  escribir($('#comando').value);
  $('#comando').value = '';
});
$('#comando').addEventListener('keydown', (e) => {
  const salto = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!salto) return;
  e.preventDefault();
  enHistorial = Math.max(0, Math.min(historial.length, enHistorial + salto));
  e.target.value = historial[enHistorial] ?? '';
});
$('#atajos').append(...['ipconfig', 'ping 192.168.1.1', 'ping 192.168.1.20', 'ping 192.168.1.40', 'ping 8.8.8.8', `ping ${SITIO}`, 'tracert 8.8.8.8'].map((c) =>
  crear('button', { type: 'button', textContent: c, onclick: () => escribir(c) })));

// ---------- Casos ----------
function abrir(nuevo) {
  caso = nuevo;
  red = { ...redSana(), ...structuredClone(caso.rompe) };
  viajeActual++;
  $('#quien').textContent = caso.quien;
  $('#dice').textContent = `«${caso.dice}»`;
  $('#viaje').textContent = 'Todavía no mandaste ningún paquete.';
  $('#salida').textContent = '';
  $('#veredicto').className = 'veredicto';
  $('#veredicto').replaceChildren();
  $('#arreglos').replaceChildren(...Object.entries(ARREGLOS).map(([id, a]) =>
    crear('button', { type: 'button', textContent: a.titulo, onclick: (e) => probar(id, e.currentTarget) })));
  dibujarMapa();
  dibujarCasos();
}

function dibujarCasos() {
  $('#casos').replaceChildren(...CASOS.map((c) => {
    const b = crear('button', { type: 'button', textContent: c.quien, className: resueltos.has(c.id) ? 'listo' : '', onclick: () => abrir(c) });
    b.setAttribute('aria-current', c === caso);
    if (resueltos.has(c.id)) b.setAttribute('aria-label', `${c.quien}, resuelto`);
    return b;
  }));
}

function probar(id, boton) {
  const intento = structuredClone(red);
  ARREGLOS[id].hace(intento);
  const v = $('#veredicto');
  if (!abreElSitio(intento)) {
    boton.disabled = true;
    v.className = 'veredicto';
    v.replaceChildren(crear('strong', { textContent: 'Sigue igual.' }), 'No era eso. Tirá otro comando y fijate en qué punto se frena el paquete.');
    return;
  }
  red = intento;
  resueltos.add(caso.id);
  dibujarMapa();
  dibujarCasos();
  animar(enrutar(red, IP_SITIO));
  document.querySelectorAll('#arreglos button').forEach((b) => { b.disabled = true; });
  const falta = CASOS.find((c) => !resueltos.has(c.id));
  v.className = 'veredicto bien';
  v.replaceChildren(crear('strong', { textContent: '¡Volvió internet!' }), (id === caso.solucion ? '' : 'También sirve: el router entrega todos los datos corregidos de una vez. ') + caso.porque,
    crear('br'), falta ? crear('button', { type: 'button', textContent: 'Siguiente reclamo', onclick: () => { abrir(falta); $('#casos').scrollIntoView({ block: 'start', behavior: quieto.matches ? 'auto' : 'smooth' }); } })
      : crear('strong', { textContent: 'Resolviste los siete. Ya podés atender una mesa de ayuda.' }));
}

// ---------- La máscara ----------
function cuentas() {
  const ip = $('#ip').value.trim(), otra = $('#otra').value.trim(), prefijo = +$('#prefijo').value;
  $('#n-prefijo').textContent = prefijo;
  const malas = [['#ip', ip], ['#otra', otra]].filter(([s, v]) => { const mal = aNumero(v) === null; $(s).setAttribute('aria-invalid', mal); return mal; });
  if (malas.length) { $('#juntos').textContent = 'Una IP son cuatro números de 0 a 255 separados por puntos.'; return; }
  $('#bits').replaceChildren(...ip.split('.').map((o, i) => crear('div', { className: 'octeto' },
    ...(+o).toString(2).padStart(8, '0').split('').map((b, j) => crear('i', { textContent: b, className: i * 8 + j < prefijo ? 'calle' : '' })), crear('span', { textContent: +o }))));
  const s = subred(ip, prefijo);
  $('#juntos').textContent = mismaRed(ip, otra, prefijo) ? `${otra} está en tu misma red: se hablan directo.` : `${otra} está en otra red: hay que pasar por el router.`;
  $('#datos').replaceChildren(...[['Máscara', s.mascara], ['Red', `${s.red}/${prefijo}`], ['Equipos', `${s.primera} a ${s.ultima}`], ['Entran', s.equipos.toLocaleString('es-AR')], ['Difusión', s.difusion]]
    .flatMap(([a, b]) => [crear('dt', { textContent: a }), crear('dd', { textContent: b })]));
}
document.querySelectorAll('.cuentas input').forEach((i) => i.addEventListener('input', cuentas));

angosto.addEventListener('change', dibujarMapa);
abrir(CASOS[0]);
cuentas();
