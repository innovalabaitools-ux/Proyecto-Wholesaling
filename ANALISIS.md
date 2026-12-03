# Análisis: el entrenamiento y Assigns.com

Fuente: "The Most Valuable Wholesaling Training You'll Ever Watch" (Maximilian Dier, 36:45) y la página de Assigns.com,
que es el programa de la captura y es del mismo autor.

## El negocio en una frase

Encuentras una casa a punto de irse a subasta, firmas con el dueño un contrato de compra que se puede ceder, y le
vendes ese contrato a un inversionista. Tu ganancia es la diferencia. Nunca compras la casa.

## El flujo del video (un camino, cuatro pasos)

| Paso | Qué hace él | Con qué |
|---|---|---|
| 0. Mercado | Elige una ciudad grande (pocas ciudades pequeñas tienen compradores de contado). Sugiere FL, TX, NC, OH, GA | — |
| 1. Encontrar | Baja del sitio web del condado la lista de propiedades con subasta programada. Si solo trae descripción legal, le pide a una IA la dirección | Sitio del condado + agente de IA |
| 2. Teléfono | "Skip tracing": de la dirección saca dueño y teléfonos. Importa la lista, filtra las de menos de 30 % de equity y las manda al CRM | Assigns (pago) o TruePeopleSearch / CyberBackgroundChecks (gratis, menos exactos) |
| 3a. Números | ARV con 3+ comparables remodeladas. Reparaciones = pies² × $20 / $35 / $50. Fórmula: ARV − 10 % − reparaciones × 2 = lo que paga el inversionista; menos tu comisión = tu oferta | Mapa de comparables + calculadora |
| 3b. Oferta | Llama entre 8 a. m. y 9 p. m. hora del dueño, ofreciendo ayuda. Nunca dice el precio: dice cuánto le queda al dueño en el bolsillo (oferta − hipoteca) | Guion |
| 3c. Contrato | Plantilla con cláusula de cesión y periodo de inspección (5 a 14 días) que es la ventana para conseguir comprador | Contrato |
| 4. Comprador | Arma una página del trato (PropPacket) y se la manda a quienes compraron de contado y revendieron en ese zip. El comprador firma la cesión, deja depósito y la title company cierra en 2 a 4 semanas | PropPacket + búsqueda de compradores |
| Extra | Un agente de IA (con un archivo de instrucciones) maneja el programa solo: busca, saca teléfono, calcula, guarda en el CRM y busca comprador | "AI Agent File" |

Ejemplo que resuelve en pantalla: ARV $266.000, 1.766 pies² × $35 = $61.810 de reparaciones, el inversionista paga
~$115.000, hipoteca ~$54.628, oferta $100.000, al dueño le quedan ~$45.000, comisión $15.000.

## Qué hace Assigns.com, módulo por módulo

| Módulo | Qué hace | Qué necesita por debajo |
|---|---|---|
| Búsqueda de propiedades | 150 M de propiedades, 50+ filtros, mapa | Base de datos nacional licenciada |
| Listas de vendedores motivados (11 a 19 tipos) | Pre-foreclosure, impuestos atrasados, herencias, ausentes, alto equity, etc. | La misma base de datos |
| Skip tracing | Teléfonos y correos del dueño, con marca de "no llamar" | Proveedor de datos de personas |
| PropScrub | Quita duplicados y teléfonos inválidos, estandariza direcciones | Lógica propia |
| Gov List Finder | Lleva al sitio del condado con la lista oficial | Directorio de enlaces |
| Mapa de comparables + AI Comps | Ventas cercanas en el mapa; la IA escoge las mejores y da ARV, valor actual y renta | Datos de ventas (MLS) + IA |
| Calculadoras | Propiedad, tierra, creativa, novación; "Repair Genius" por nivel de remodelación | Lógica propia |
| Mini CRM | Tablero por etapas, contactos, agenda | Lógica propia |
| PropPacket | Página del trato para compradores; "Spyglass" muestra quién la abrió | Lógica propia + hosting |
| Compradores de contado | Quién compró de contado / revendió cerca | La misma base de datos |
| Mensajes masivos, marcador de 3 líneas | Contactar dueños desde el programa | Operador telefónico + registro A2P |
| CRM GoHighLevel, firma electrónica | Automatizaciones y contratos | Servicios de terceros |
| Tierra | Puntaje de construibilidad, inundación, zonificación | Capas de datos geográficos |

Planes (anual / mensual): Basic $75 / $95, Pro $139 / $195, Captains $199 / $295 al mes.

## Qué quedó construido en "Trato" (esta carpeta)

Todo lo que es lógica propia y no depende de datos pagos:

- **Leads**: importar el CSV del condado con emparejado automático de columnas, mapa, urgencia por días a la subasta,
  filtro de equity mínimo, ficha con varios teléfonos y su estado (incluye "no llamar").
- **PropScrub**: une duplicados, limpia teléfonos, estandariza direcciones.
- **Calculadora**: comparables → ARV → reparaciones → fórmula del video → oferta → plata para el dueño, con veredicto
  y avisos (pocas comparables, comparable lejana o vieja, poco equity).
- **CRM** por etapas, con seguimientos y notas.
- **Guiones** en inglés con el nombre y los números de cada propiedad, y la hora local del dueño.
- **Contrato** de compraventa con cláusula de cesión, listo para imprimir.
- **PropPacket**: página del trato descargable, con opción de ocultar la dirección.
- **Compradores**: base propia, con coincidencia por zip.
- **Hoy**: rutina diaria, seguimientos vencidos, subastas cercanas.

## Datos: qué es gratis y qué se paga

| Dato | Florida (gratis) | Resto de EE. UU. (pago, RealEstateAPI) |
|---|---|---|
| Dueño, tamaño, año y valor oficial | Catastro del estado | Sí |
| Herencias y dueños ausentes | Catastro del estado | Sí |
| Subastas | Copiar y pegar del sitio oficial (no acepta programas) | Sí |
| Comparables | Ventas del catastro, desde enero del año pasado | Sí |
| Compradores | Compras recientes; no dice si fueron de contado | Sí |
| Teléfonos | A mano, pegando el texto de la página | Automático |
| Deuda | Solo en subastas (monto de la sentencia) | Sí |

La conexión paga se armó con la documentación y no se ha probado con una llave real.

## Qué falta para igualarlo

| Falta | Motivo |
|---|---|
| Mensajes masivos y marcador | Operador telefónico y registro 10DLC; es regulado (TCPA) |
| Firma electrónica y "quién abrió el paquete" | Requiere publicar la app en internet |
| IA que escoge comparables y lee descripciones legales | Necesita una llave de IA |
| Herramientas para terrenos | Sin construir |
