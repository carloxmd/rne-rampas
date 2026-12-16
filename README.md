# rampa. — Calculadora de rampas según el RNE

Aplicativo web estático (HTML + CSS + JS, sin dependencias) para **diseñar** (¿qué longitud necesito?) o **verificar** (¿mi rampa cumple?) rampas peatonales y vehiculares, y para calcular la **pendiente simple** entre dos puntos.

## Pestañas
1. **Rampa peatonal** — A.010 art. 21 (por defecto) o A.120. Modos diseñar y verificar.
2. **Rampa vehicular** — accesos a sótanos y estacionamientos, A.010 art. 53.1. Modos diseñar y verificar.
3. **Pendiente simple** — cálculo geométrico sin verificación normativa: pendiente (con cotas y distancia), distancia necesaria (con cotas y pendiente) o cota final (con cota inicial, distancia y pendiente). Resultado en %, grados y relación 1:n; acepta distancia horizontal o inclinada y genera cotas intermedias para replanteo.

## Normas incluidas
- **NT A.120** Accesibilidad Universal en Edificaciones, art. 6 (modificada por RM N° 075-2023-VIVIENDA): pendiente según desnivel del tramo (10 % hasta 0.30 m; 8 % hasta 0.72 m), tramo máximo 9.00 m, descanso 1.50 m, ancho mínimo 1.00 m, pendiente transversal < 2 %.
- **NT A.010** Condiciones Generales de Diseño (RM N° 191-2021-VIVIENDA): art. 21 (rampas de personas, 12 %) y art. 53.1 (accesos vehiculares: 15 %, tramo de acceso de 3.00 m a ≤ 6 %, radio de giro 5.00 m, ancho de ingreso según uso y cantidad de vehículos).
- NT A.130 no está considerada por ahora.

## Estructura
- `normas.js` — parámetros normativos con fuente y artículo. **Si una norma cambia, se edita solo este archivo.**
- `calc.js` — lógica de cálculo, sin DOM.
- `app.js` — interfaz. `index.html` y `style.css` — maquetación.
- `test.js` — pruebas del motor de cálculo: `node test.js`.

## Criterios adoptados (revisar)
- A.120: el cuadro fija pendiente solo hasta 0.72 m. Para alturas mayores se subdivide en tramos de hasta 0.72 m con descansos de 1.50 m (art. 6-c, Gráfico 3d). El límite de 9.00 m se mide en proyección horizontal.
- A.010 art. 53.1-c: se interpreta que la rampa se inicia a 3.00 m del límite de propiedad, en un tramo de hasta 6 % que también aporta desnivel.
- Pendiente transversal "menor al 2 %": 2.00 % se considera incumplimiento.

## Publicar en GitHub Pages
1. Crear el repositorio `rne-rampas` y subir estos archivos a la raíz.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.
3. Queda en `https://carloxmd.github.io/rne-rampas/`.

## Alcance futuro
Rampas en vías y espacio público, rampas existentes, memoria de cálculo en PDF.

Herramienta de apoyo al predimensionamiento; no reemplaza la verificación con el texto oficial del RNE. Licencia MIT.
