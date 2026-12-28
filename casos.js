// Cada caso rompe algo de la red y dice qué arreglo lo soluciona.

export const ARREGLOS = {
  cable: { titulo: 'Enchufar el cable de red', hace: (e) => { e.cable = true; } },
  renovar: { titulo: 'Pedir una IP nueva al router', hace: (e) => { if (e.cable) Object.assign(e, { ip: '192.168.1.34', prefijo: 24, puerta: '192.168.1.1' }); } },
  dns: { titulo: 'Cambiar el servidor DNS', hace: (e) => { e.dns = '8.8.8.8'; } },
  puerta: { titulo: 'Corregir la puerta de enlace', hace: (e) => { e.puerta = '192.168.1.1'; } },
  mascara: { titulo: 'Corregir la máscara de subred', hace: (e) => { e.prefijo = 24; } },
  proveedor: { titulo: 'Llamar al proveedor de internet', hace: (e) => { e.proveedor = true; } },
  esperar: { titulo: 'Avisar que el sitio está caído', hace: (e) => { e.sitio = true; } },
};

export const CASOS = [
  {
    id: 'cable', quien: 'Kiosco de Nora', dice: 'La compu de la caja no tiene nada. El celular con el wifi sí anda.',
    rompe: { cable: false }, solucion: 'cable',
    porque: 'ipconfig muestra «medios desconectados»: la compu ni siquiera estaba enchufada a la red. Lo físico se mira siempre primero, antes de tocar cualquier configuración.',
  },
  {
    id: 'renovar', quien: 'Estudio contable', dice: 'Prendí la compu y dice «sin acceso a internet». Ayer andaba.',
    rompe: { ip: '169.254.18.77', prefijo: 16, puerta: '' }, solucion: 'renovar',
    porque: 'Una IP que empieza con 169.254 la inventa Windows cuando el router no le contestó el pedido de dirección (DHCP). Con ipconfig /renew se la pide de nuevo.',
  },
  {
    id: 'dns', quien: 'Peluquería Lola', dice: 'WhatsApp me anda, pero no me abre ninguna página.',
    rompe: { dns: '181.23.40.53', dnsCaidos: ['181.23.40.53'] }, solucion: 'dns',
    porque: 'El ping a 8.8.8.8 contesta y el ping al nombre no. Si por número anda y por nombre no, el que falla es el DNS, que es la guía que traduce nombres a direcciones.',
  },
  {
    id: 'puerta', quien: 'Imprenta del centro', dice: 'Puedo imprimir por red, pero no navego en ningún lado.',
    rompe: { puerta: '192.168.1.254' }, solucion: 'puerta',
    porque: 'La impresora contesta, así que el cable y la IP están bien. Para salir a otra red hace falta la puerta de enlace, y apuntaba a 192.168.1.254, donde no hay nadie. El router es el 192.168.1.1.',
  },
  {
    id: 'proveedor', quien: 'Cabañas Los Molles', dice: 'Ninguna cabaña tiene internet, ni por cable ni por wifi.',
    rompe: { proveedor: false }, solucion: 'proveedor',
    porque: 'El tracert pasa por el router y muere en el salto siguiente. De tu router para adentro está todo bien: el corte es del proveedor, y con la traza en la mano el reclamo sale más rápido.',
  },
  {
    id: 'sitio', quien: 'Vecina del 2.º B', dice: 'No me abre el diario. ¿Se me cortó internet?',
    rompe: { sitio: false }, solucion: 'esperar',
    porque: 'El DNS contesta, 8.8.8.8 también, y solo falla ese sitio. No es la red de la clienta. Saber decir «no es tuyo» también es resolver un ticket.',
  },
  {
    id: 'mascara', quien: 'Consultorio Arce', dice: 'Veo la compu de al lado, pero no la impresora ni internet.',
    rompe: { prefijo: 27 }, solucion: 'mascara',
    porque: 'Con la máscara 255.255.255.224 esta compu cree que su red va de la .32 a la .63. La de al lado (.40) entra, pero la impresora (.20) y el router (.1) quedan afuera. Con 255.255.255.0 entran todos.',
  },
];
