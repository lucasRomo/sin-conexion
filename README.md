# Sin conexión

Siete reclamos de internet para resolver como en una mesa de ayuda. Tirás `ping`, `ipconfig`, `tracert` o `nslookup` sobre una red simulada, ves hasta dónde llega el paquete y elegís el arreglo.

**[Jugar](https://lucasromo.github.io/sin-conexion/)**

## Qué fallas hay

Cable desenchufado, DHCP que no responde, DNS caído, puerta de enlace equivocada, corte del proveedor, un sitio caído y una máscara de subred mal puesta. Cuando acertás te explica cuál era la pista.

Abajo hay una calculadora de subredes que muestra los 32 bits y dice si dos equipos se hablan directo o tienen que pasar por el router.

## Cómo está hecho

JavaScript puro con módulos, sin librerías ni paso de compilación.

| Archivo | Qué tiene |
| --- | --- |
| `red.js` | La red: rutas, DNS, subredes y la salida de cada comando. No toca la página |
| `casos.js` | Qué rompe cada caso y qué lo arregla, escrito como datos |
| `app.js` | El mapa en SVG, la consola y los casos |

Las respuestas no están escritas a mano: cada comando calcula el camino con la configuración del momento. Por eso, con la máscara 255.255.255.224, la compu de al lado contesta y la impresora no. Las pruebas controlan que cada caso empiece roto y que lo arregle solo lo que corresponde.

Es una simplificación para aprender: no simula ARP, NAT ni wifi.

## Correrlo

```bash
npm test
python -m http.server
```

Y abrí `http://localhost:8000`.
