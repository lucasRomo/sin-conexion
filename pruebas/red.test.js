import test from 'node:test';
import assert from 'node:assert/strict';
import { abreElSitio, aNumero, ejecutar, enrutar, IP_SITIO, mascara, mismaRed, redSana, SITIO, subred } from '../red.js';
import { ARREGLOS, CASOS } from '../casos.js';

const romper = (caso) => ({ ...redSana(), ...structuredClone(caso.rompe) });
const salida = (e, linea) => ejecutar(e, linea).lineas.join('\n');

test('una red sana abre el sitio', () => {
  assert.ok(abreElSitio(redSana()));
  assert.deepEqual(enrutar(redSana(), IP_SITIO).camino, ['pc', 'router', 'proveedor', 'sitio']);
});

for (const caso of CASOS) {
  test(`${caso.id}: empieza roto y solo lo arregla su solución`, () => {
    assert.ok(!abreElSitio(romper(caso)));
    for (const [id, arreglo] of Object.entries(ARREGLOS)) {
      const e = romper(caso);
      arreglo.hace(e);
      // Pedir una IP nueva también corrige puerta y máscara, igual que en la vida real
      const tambien = id === 'renovar' && ['puerta', 'mascara'].includes(caso.id);
      assert.equal(abreElSitio(e), id === caso.solucion || tambien, id);
    }
  });
}

test('las direcciones se validan', () => {
  assert.equal(aNumero('192.168.1.1'), 3232235777);
  for (const mala of ['256.1.1.1', '1.2.3', 'hola', '1.2.3.4.5', '']) assert.equal(aNumero(mala), null);
});

test('cuentas de subred', () => {
  assert.equal(mascara(24), '255.255.255.0');
  assert.equal(mascara(0), '0.0.0.0');
  assert.deepEqual(subred('192.168.1.34', 27), {
    red: '192.168.1.32', difusion: '192.168.1.63', mascara: '255.255.255.224', primera: '192.168.1.33', ultima: '192.168.1.62', equipos: 30 });
  assert.equal(subred('10.0.0.1', 32).equipos, 1);
  assert.ok(mismaRed('192.168.1.34', '192.168.1.40', 27));
  assert.ok(!mismaRed('192.168.1.34', '192.168.1.1', 27));
});

test('los comandos dan la pista de cada caso', () => {
  const caso = (id) => romper(CASOS.find((c) => c.id === id));
  assert.match(salida(caso('cable'), 'ipconfig'), /desconectados/);
  assert.match(salida(caso('renovar'), 'ipconfig'), /169\.254/);
  assert.match(salida(caso('dns'), 'ping 8.8.8.8'), /recibidos = 4/);
  assert.match(salida(caso('dns'), `ping ${SITIO}`), /no pudo encontrar el host/);
  assert.match(salida(caso('puerta'), 'ping 192.168.1.20'), /recibidos = 4/);
  assert.match(salida(caso('puerta'), 'ping 8.8.8.8'), /inaccesible/);
  assert.match(salida(caso('proveedor'), 'tracert 8.8.8.8'), /192\.168\.1\.1\n.*Tiempo de espera/);
  assert.match(salida(caso('sitio'), 'ping 8.8.8.8'), /recibidos = 4/);
  assert.match(salida(caso('sitio'), `ping ${SITIO}`), /agotado/);
  assert.match(salida(caso('mascara'), 'ping 192.168.1.40'), /recibidos = 4/);
  assert.match(salida(caso('mascara'), 'ping 192.168.1.20'), /inaccesible/);
});

test('un comando mal escrito explica qué hacer', () => {
  assert.match(salida(redSana(), 'pong 8.8.8.8'), /ayuda/);
  assert.match(salida(redSana(), 'ping'), /Falta el destino/);
  assert.match(salida(redSana(), 'ping 999.1.1.1'), /no es una dirección/);
  assert.match(salida(redSana(), 'nslookup otra.cosa'), /no encuentra/);
});
