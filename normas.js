/*
 * normas.js — Parámetros normativos del RNE usados por la calculadora.
 * Si una norma cambia, se edita ESTE archivo; no hace falta tocar calc.js.
 * Cada bloque indica su fuente (norma, artículo y resolución).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NORMAS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return {
    actualizado: '2026-12-02',

    peatonal: {
      /* NT A.120 "Accesibilidad Universal en Edificaciones", art. 6 (modificada por RM N° 075-2023-VIVIENDA) */
      a120: {
        id: 'a120',
        nombre: 'Ruta accesible · NT A.120',
        fuente: 'NT A.120, art. 6 (RM N° 075-2023-VIVIENDA)',
        // Pendiente máxima según la diferencia de nivel que salva CADA tramo
        tabla: [
          { hasta: 0.30, pendiente: 10 },
          { hasta: 0.72, pendiente: 8 }
        ],
        tramoMaxHoriz: 9.00,   // art. 6-c: longitud máxima de una rampa, seguida de descanso
        descanso: 1.50,        // art. 6-c: longitud mínima del descanso
        anchoMin: 1.00,        // art. 6-a: incluyendo pasamanos y barandas
        transversalMax: 2,     // art. 6-e: debe ser MENOR al 2 %
        maniobra: { mayor500: 1.50, menor500: 1.20 }, // art. 6-d (descansos de cambio de dirección, uso público)
        desnivelSinRampa: 0.013 // art. 5-c: hasta 0.013 m no requiere rampa (biselado entre 0.006 y 0.013)
      },
      /* NT A.010 "Condiciones Generales de Diseño", art. 21 (RM N° 191-2021-VIVIENDA) */
      a010: {
        id: 'a010',
        nombre: 'General · NT A.010',
        fuente: 'NT A.010, art. 21 (RM N° 191-2021-VIVIENDA)',
        tabla: [{ hasta: Infinity, pendiente: 12 }],
        tramoMaxHoriz: Infinity,
        descanso: 0,
        anchoMin: 1.00,
        transversalMax: null,
        maniobra: null,
        desnivelSinRampa: null
      }
    },

    vehicular: {
      /* NT A.010, art. 53 — zonas de estacionamiento (RM N° 191-2021-VIVIENDA) */
      a010: {
        id: 'a010',
        nombre: 'Accesos a sótanos y estacionamientos · NT A.010',
        fuente: 'NT A.010, art. 53.1 (RM N° 191-2021-VIVIENDA)',
        pendienteMax: 15,      // art. 53.1-c
        accesoLong: 3.00,      // art. 53.1-c: la rampa se inicia a 3.00 m del límite de propiedad...
        accesoPendMax: 6,      // ...en un tramo cuya pendiente máxima es 6 %
        radioGiro: 5.00,       // art. 53.1-e: medido al eje del carril
        // art. 53.1-a: ancho del ingreso entre paramentos [hasta N vehículos, ancho en m]
        anchos: {
          residencial: { etiqueta: 'Vivienda, oficinas y hospedaje', tramos: [[40, 3.00], [60, 3.25], [500, 6.00], [Infinity, 12.00]] },
          comercio:    { etiqueta: 'Comercio y otros',               tramos: [[40, 3.25], [300, 6.00], [Infinity, 12.00]] }
        }
      }
    }
  };
});
