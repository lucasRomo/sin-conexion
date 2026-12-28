// La red simulada. No toca la página: recibe un estado y calcula qué le pasa a cada paquete.

export const SITIO = 'diario.cerro';
export const IP_SITIO = '200.45.10.80';
const ROUTER = '192.168.1.1';
const PROVEEDOR = '181.23.40.1';

// Equipos de la casa y servidores de afuera, por dirección
const EN_CASA = { [ROUTER]: 'router', '192.168.1.20': 'impresora', '192.168.1.40': 'vecina' };
const AFUERA = { [PROVEEDOR]: 'proveedor', '8.8.8.8': 'dns', '181.23.40.53': 'dns', [IP_SITIO]: 'sitio' };
const DEMORA = { pc: 0, router: 2, impresora: 3, vecina: 2, proveedor: 9, dns: 14, sitio: 23 };

export const redSana = () => ({
  cable: true, proveedor: true, sitio: true, dnsCaidos: [],
  ip: '192.168.1.34', prefijo: 24, puerta: ROUTER, dns: '8.8.8.8',
});

// ---------- Direcciones ----------
export function aNumero(ip) {
  const partes = String(ip).split('.');
  if (partes.length !== 4 || !partes.every((p) => /^\d{1,3}$/.test(p) && +p <= 255)) return null;
  return partes.reduce((n, p) => n * 256 + +p, 0);
}
export const aTexto = (n) => [24, 16, 8, 0].map((b) => Math.floor(n / 2 ** b) % 256).join('.');
export const mascara = (prefijo) => aTexto(2 ** 32 - 2 ** (32 - prefijo));

export function subred(ip, prefijo) {
  const total = 2 ** (32 - prefijo);
  const base = Math.floor(aNumero(ip) / total) * total;
  const chica = prefijo >= 31; // en /31 y /32 no se reservan red ni difusión
  return {
    red: aTexto(base), difusion: aTexto(base + total - 1), mascara: mascara(prefijo),
    primera: aTexto(chica ? base : base + 1), ultima: aTexto(chica ? base + total - 1 : base + total - 2),
    equipos: chica ? total : total - 2,
  };
}
export const mismaRed = (a, b, prefijo) => subred(a, prefijo).red === subred(b, prefijo).red;

// ---------- Camino de un paquete ----------
// Devuelve los nodos por los que pasa y, si no llega, en cuál se frena y por qué.
export function enrutar(e, destino) {
  const camino = ['pc'];
  const falla = (motivo) => ({ llega: false, camino, motivo });
  if (!e.cable) return falla('sin-cable');
  if (destino === e.ip) return { llega: true, camino, demora: 0 };

  if (mismaRed(e.ip, destino, e.prefijo)) {
    if (!(destino in EN_CASA)) return falla('nadie-contesta');
    camino.push('router');
    if (EN_CASA[destino] !== 'router') camino.push(EN_CASA[destino]);
    return { llega: true, camino, demora: DEMORA[EN_CASA[destino]] };
  }
  // Está en otra red: hay que dárselo a la puerta de enlace, que tiene que estar en la nuestra
  if (!e.puerta) return falla('sin-puerta');
  if (!mismaRed(e.ip, e.puerta, e.prefijo)) return falla('puerta-lejos');
  if (e.puerta !== ROUTER) return falla('puerta-inexistente');
  camino.push('router');
  camino.push('proveedor');
  if (!e.proveedor) return falla('proveedor-caido');
  const nodo = AFUERA[destino];
  if (!nodo) return falla('no-existe');
  if (nodo !== 'proveedor') camino.push(nodo);
  if ((nodo === 'sitio' && !e.sitio) || e.dnsCaidos.includes(destino)) return falla('servidor-caido');
  return { llega: true, camino, demora: DEMORA[nodo] };
}

// ---------- Nombres ----------
export function resolver(e, nombre) {
  if (aNumero(nombre) !== null) return { ip: nombre };
  if (!e.dns) return { error: 'sin-dns', viaje: { llega: false, camino: ['pc'] } };
  const viaje = enrutar(e, e.dns);
  if (!viaje.llega) return { error: 'dns-no-contesta', viaje };
  return nombre.replace(/^(https?:\/\/)?(www\.)?/, '').replace(/\/$/, '') === SITIO
    ? { ip: IP_SITIO, viaje } : { error: 'no-existe', viaje };
}

export const abreElSitio = (e) => {
  const r = resolver(e, SITIO);
  return Boolean(r.ip) && enrutar(e, r.ip).llega;
};

// ---------- Comandos ----------
const LOCALES = ['nadie-contesta', 'sin-puerta', 'puerta-lejos', 'puerta-inexistente'];

function ping(e, destino) {
  const r = resolver(e, destino);
  if (!r.ip) return { lineas: [`La solicitud de ping no pudo encontrar el host ${destino}. Compruebe el nombre y`, 'vuelva a intentarlo.'], viaje: r.viaje };
  const viaje = enrutar(e, r.ip);
  const cabeza = `Haciendo ping a ${destino === r.ip ? r.ip : `${destino} [${r.ip}]`} con 32 bytes de datos:`;
  let una;
  if (viaje.llega) una = (i) => `Respuesta desde ${r.ip}: bytes=32 tiempo${viaje.demora ? `=${viaje.demora + (i % 3)}` : '<1'}ms TTL=${viaje.camino.length > 3 ? 117 : 64}`;
  else if (viaje.motivo === 'sin-cable') una = () => 'PING: error en la transmisión. Error general.';
  else if (LOCALES.includes(viaje.motivo)) una = () => `Respuesta desde ${e.ip}: Host de destino inaccesible.`;
  else una = () => 'Tiempo de espera agotado para esta solicitud.';
  return { lineas: [cabeza, ...[0, 1, 2, 3].map(una), `Paquetes: enviados = 4, recibidos = ${viaje.llega ? 4 : 0}, perdidos = ${viaje.llega ? 0 : 4}`], viaje };
}

function tracert(e, destino) {
  const r = resolver(e, destino);
  if (!r.ip) return { lineas: [`No se puede resolver el nombre del sistema de destino ${destino}.`], viaje: r.viaje };
  const viaje = enrutar(e, r.ip);
  if (viaje.motivo === 'sin-cable') return { lineas: ['Error general.'], viaje };
  const lineas = [`Traza a ${r.ip} sobre un máximo de 30 saltos:`];
  // El router de casa reparte adentro como un switch: solo cuenta como salto si se sale a otra red
  const pasos = viaje.camino.slice(1).filter((n) => !(n === 'router' && r.ip !== ROUTER && mismaRed(e.ip, r.ip, e.prefijo)));
  const cual = { router: ROUTER, proveedor: PROVEEDOR };
  if (!pasos.length) lineas.push(`  1  ${e.ip}  informes: Host de destino inaccesible.`);
  pasos.forEach((n, i) => {
    const cortado = !viaje.llega && i === pasos.length - 1;
    lineas.push(cortado ? `  ${i + 1}     *        *        *     Tiempo de espera agotado.` : `  ${i + 1}  ${String(DEMORA[n]).padStart(3)} ms  ${String(DEMORA[n] + 1).padStart(3)} ms  ${String(DEMORA[n]).padStart(3)} ms  ${cual[n] ?? r.ip}`);
  });
  lineas.push(viaje.llega ? 'Traza completa.' : 'La traza no llegó a destino.');
  return { lineas, viaje };
}

function ipconfig(e) {
  if (!e.cable) return { lineas: ['Adaptador de Ethernet:', '   Estado de los medios. . . . . : medios desconectados'] };
  return { lineas: ['Adaptador de Ethernet:', `   Dirección IPv4. . . . . . . . : ${e.ip}`, `   Máscara de subred . . . . . . : ${mascara(e.prefijo)}`,
    `   Puerta de enlace. . . . . . . : ${e.puerta}`, `   Servidor DNS. . . . . . . . . : ${e.dns}`] };
}

function nslookup(e, nombre) {
  const r = resolver(e, nombre);
  if (r.error === 'no-existe') return { lineas: [`Servidor:  ${e.dns}`, `*** ${e.dns} no encuentra ${nombre}: Non-existent domain`], viaje: r.viaje };
  if (r.error) return { lineas: [`Servidor:  ${e.dns || 'ninguno'}`, 'DNS request timed out.', '*** Se agotó el tiempo de espera de la solicitud.'], viaje: r.viaje };
  return { lineas: [`Servidor:  ${e.dns}`, `Nombre:    ${nombre}`, `Address:   ${r.ip}`], viaje: r.viaje };
}

export function ejecutar(e, linea) {
  const [comando, destino] = linea.trim().toLowerCase().split(/\s+/);
  if (comando === 'ipconfig') return ipconfig(e);
  if (comando === 'help' || comando === 'ayuda') return { lineas: ['ipconfig            tu dirección, máscara, puerta de enlace y DNS', 'ping destino        ¿contesta?', 'tracert destino     ¿hasta dónde llega?', 'nslookup nombre     ¿qué IP tiene ese nombre?'] };
  const hace = { ping, tracert, nslookup }[comando];
  if (!hace) return { lineas: [`"${comando}" no se reconoce como un comando. Escribí ayuda para ver los que hay.`] };
  if (!destino) return { lineas: [`Falta el destino. Por ejemplo: ${comando} ${comando === 'nslookup' ? SITIO : '8.8.8.8'}`] };
  if (/^[\d.]+$/.test(destino) && aNumero(destino) === null) return { lineas: [`${destino} no es una dirección IP válida.`] };
  return hace(e, destino);
}
