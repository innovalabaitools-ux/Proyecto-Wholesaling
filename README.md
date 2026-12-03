# Trato

Herramienta para hacer wholesaling en EE. UU. paso a paso: encontrar casas, conseguir el teléfono del dueño, calcular
la oferta, firmar y buscar comprador. Corre en tu computador y no necesita instalar librerías.

## Cómo abrirla

1. Instala [Python 3](https://www.python.org/downloads/) (se usa la 3.12). En Windows marca "Add Python to PATH".
2. Windows: doble clic en `abrir-trato.bat`.
   Mac o Linux: `python3 servidor.py 8811` y abre http://127.0.0.1:8811/
3. Deja abierta la ventana negra mientras la usas.

Cuida dos cosas:

- Los leads se guardan en **tu navegador**, no en GitHub. Cada persona tiene los suyos. Para pasarlos:
  Ajustes → Descargar copia / Restaurar copia.
- La llave del proveedor pago queda en `config.local.json`, que no se sube. Cada quien usa la suya.

## Para probar sin gastar

- **Gratis, datos reales de Florida:** Buscar leads → Gratis (Florida) → zip `33610`. La primera carga tarda unos minutos.
- **Datos inventados:** Ajustes → Datos automáticos → escribe `PRUEBA`.

## Cómo está hecho

JavaScript sin frameworks ni compilación, y un servidor en Python sin dependencias.

| Archivo | Qué hace |
|---|---|
| `servidor.py` | Sirve la app y conecta con el proveedor pago. Solo entrega `index.html`, `css/` y `js/` |
| `gratis.py` | Registros públicos de Florida (catastro estatal y censo) |
| `js/util.js`, `js/store.js` | Funciones comunes y guardado en el navegador |
| `js/calc.js` | Fórmulas: ARV, reparaciones, oferta |
| `js/datos.js` | Búsqueda paga (RealEstateAPI) |
| `js/gratis.js` | Búsqueda gratis, subastas pegadas, teléfonos pegados |
| `js/leads.js`, `js/analyzer.js`, `js/crm.js` | Leads, calculadora, CRM y compradores |
| `js/docs.js`, `js/packet.js` | Contratos, guiones y PropPacket |
| `js/app.js` | Menú, inicio y ajustes |

Qué copia del programa original y qué le falta: [ANALISIS.md](ANALISIS.md).

## Sin comprobar todavía

- La conexión con RealEstateAPI se hizo con su documentación; no se ha probado con una llave real.
- La lectura de subastas se probó con un texto de ejemplo, no con una página real.
- Los contratos son plantillas: debe revisarlos un abogado o la title company del estado.

## Cómo trabajar entre dos

1. `git pull` antes de empezar.
2. Crea una rama: `git checkout -b mi-cambio`.
3. Sube la rama y abre un pull request.

No subas llaves, teléfonos ni listas de dueños.
