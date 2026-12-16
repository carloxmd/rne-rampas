/*
 * calc.js — Lógica de cálculo (sin DOM). Funciona en el navegador y en Node (tests).
 * Unidades: metros y porcentajes (10 = 10 %).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./normas.js'));
  else root.Rampas = factory(root.NORMAS);
})(typeof self !== 'undefined' ? self : this, function (NORMAS) {
  const EPS = 1e-9;
  const TOL_PEND = 0.005; // tolerancia de redondeo en pendientes (puntos porcentuales)
  const TOL_LONG = 0.005; // tolerancia de redondeo en longitudes (m)

  const r2 = (x) => Math.round(x * 100) / 100;
  const hyp = (a, b) => Math.sqrt(a * a + b * b);
  const chk = (estado, titulo, detalle, ref) => ({ estado, titulo, detalle, ref });

  /* ---------- PEATONAL ---------- */

  function pendienteMax(norma, h) {
    for (const f of norma.tabla) if (h <= f.hasta + EPS) return f.pendiente;
    return null; // la norma no fija pendiente para esa diferencia de nivel
  }

  function hMaxTramo(norma) {
    return norma.tabla[norma.tabla.length - 1].hasta;
  }

  function nMinimoTramos(norma, H) {
    const hm = hMaxTramo(norma);
    if (!isFinite(hm)) return 1;
    return Math.max(1, Math.ceil(H / hm - EPS));
  }

  function armarDiseno(norma, H, n) {
    const h = H / n;
    const p = pendienteMax(norma, h);
    const lh = h / (p / 100);
    const tramos = [];
    for (let i = 0; i < n; i++) tramos.push({ h, pend: p, lh, li: hyp(h, lh) });
    const desc = norma.descanso * (n - 1);
    return {
      n, tramos, descansos: n - 1,
      desarrolloH: n * lh + desc,
      desarrolloI: n * hyp(h, lh) + desc
    };
  }

  function disenarPeatonal(norma, H, nElegido) {
    if (!(H > 0)) return { ok: false, error: 'Ingresa una altura total mayor a 0.' };
    const nMin = nMinimoTramos(norma, H);
    const n = nElegido && nElegido >= nMin ? Math.round(nElegido) : nMin;
    if (nElegido && nElegido < nMin) {
      return { ok: false, nMin, error: `Con ${H.toFixed(2)} m se necesitan al menos ${nMin} tramos: cada tramo puede salvar como máximo ${hMaxTramo(norma).toFixed(2)} m.` };
    }
    const d = armarDiseno(norma, H, n);
    // Alternativas: más tramos pueden bajar la pendiente por tramo... o permitir 10 % y acortar el desarrollo
    const alt = [];
    if (isFinite(hMaxTramo(norma))) {
      for (let k = nMin; k <= nMin + 5; k++) {
        const a = armarDiseno(norma, H, k);
        alt.push({ n: k, pend: a.tramos[0].pend, hTramo: a.tramos[0].h, desarrolloH: a.desarrolloH });
      }
      const min = Math.min(...alt.map((a) => a.desarrolloH));
      alt.forEach((a) => (a.esMinimo = Math.abs(a.desarrolloH - min) < 1e-9));
    }
    const notas = [];
    if (norma.desnivelSinRampa && H <= norma.desnivelSinRampa + EPS) {
      notas.push('Un desnivel de hasta 0.013 m no requiere rampa (hasta 0.006 m puede ser vertical; entre 0.006 y 0.013 m se bisela).');
    }
    return { ok: true, norma, H, nMin, ...d, alternativas: alt, notas };
  }

  /**
   * datos: { H, tramos:[{h,l}], descanso, ancho, transversal }
   * l = longitud en proyección horizontal. Campos vacíos (null) no se evalúan.
   */
  function verificarPeatonal(norma, datos) {
    const checks = [];
    const tramos = datos.tramos.map((t, i) => {
      const pendReal = t.l > 0 ? (t.h / t.l) * 100 : null;
      const pmax = pendienteMax(norma, t.h);
      return { i: i + 1, h: t.h, l: t.l, pendReal, pmax };
    });

    tramos.forEach((t) => {
      const nom = `Tramo ${t.i}`;
      if (!(t.h > 0) || !(t.l > 0)) {
        checks.push(chk('warn', `${nom}: pendiente`, 'Completa la diferencia de nivel y la longitud del tramo.', norma.fuente));
        t.estado = 'warn';
        return;
      }
      if (t.pmax === null) {
        checks.push(chk('fail', `${nom}: pendiente`, `Salva ${t.h.toFixed(2)} m. La norma solo fija pendiente máxima hasta ${hMaxTramo(norma).toFixed(2)} m por tramo: hay que subdividir en más tramos con descanso.`, norma.fuente + ', cuadro de pendientes'));
        t.estado = 'fail';
      } else if (t.pendReal <= t.pmax + TOL_PEND) {
        checks.push(chk('ok', `${nom}: pendiente`, `${t.pendReal.toFixed(2)} % ≤ ${t.pmax} % (máximo para ${t.h.toFixed(2)} m).`, norma.fuente + ', cuadro de pendientes'));
        t.estado = 'ok';
      } else {
        const lReq = t.h / (t.pmax / 100);
        checks.push(chk('fail', `${nom}: pendiente`, `${t.pendReal.toFixed(2)} % > ${t.pmax} % permitido. Necesita al menos ${lReq.toFixed(2)} m de longitud horizontal.`, norma.fuente + ', cuadro de pendientes'));
        t.estado = 'fail';
      }
      if (isFinite(norma.tramoMaxHoriz)) {
        if (t.l <= norma.tramoMaxHoriz + TOL_LONG) {
          checks.push(chk('ok', `${nom}: longitud`, `${t.l.toFixed(2)} m ≤ ${norma.tramoMaxHoriz.toFixed(2)} m.`, norma.fuente + ' (c)'));
        } else {
          checks.push(chk('fail', `${nom}: longitud`, `${t.l.toFixed(2)} m excede el máximo de ${norma.tramoMaxHoriz.toFixed(2)} m; debe cortarse con un descanso.`, norma.fuente + ' (c)'));
          t.estado = 'fail';
        }
      }
    });

    if (datos.H > 0) {
      const suma = tramos.reduce((s, t) => s + (t.h || 0), 0);
      if (Math.abs(suma - datos.H) > 0.005) {
        checks.push(chk('warn', 'Suma de desniveles', `Los tramos suman ${suma.toFixed(2)} m y la altura total es ${datos.H.toFixed(2)} m. Revisa que coincidan.`, ''));
      }
    }

    if (norma.descanso > 0 && tramos.length > 1) {
      if (datos.descanso == null) checks.push(chk('warn', 'Descansos', 'Indica la longitud de los descansos entre tramos.', norma.fuente + ' (c)'));
      else if (datos.descanso + TOL_LONG >= norma.descanso) checks.push(chk('ok', 'Descansos', `${datos.descanso.toFixed(2)} m ≥ ${norma.descanso.toFixed(2)} m.`, norma.fuente + ' (c)'));
      else checks.push(chk('fail', 'Descansos', `${datos.descanso.toFixed(2)} m < ${norma.descanso.toFixed(2)} m mínimos.`, norma.fuente + ' (c)'));
    }

    if (datos.ancho != null) {
      if (datos.ancho + TOL_LONG >= norma.anchoMin) checks.push(chk('ok', 'Ancho', `${datos.ancho.toFixed(2)} m ≥ ${norma.anchoMin.toFixed(2)} m (incluyendo pasamanos).`, norma.fuente + ' (a)'));
      else checks.push(chk('fail', 'Ancho', `${datos.ancho.toFixed(2)} m < ${norma.anchoMin.toFixed(2)} m mínimos, incluyendo pasamanos.`, norma.fuente + ' (a)'));
    }

    if (norma.transversalMax != null && datos.transversal != null) {
      if (datos.transversal < norma.transversalMax) checks.push(chk('ok', 'Pendiente transversal', `${datos.transversal.toFixed(2)} % < ${norma.transversalMax} %.`, norma.fuente + ' (e)'));
      else checks.push(chk('fail', 'Pendiente transversal', `${datos.transversal.toFixed(2)} % no es menor a ${norma.transversalMax} %.`, norma.fuente + ' (e)'));
    }

    const desarrolloH = tramos.reduce((s, t) => s + (t.l || 0), 0) + (datos.descanso || 0) * Math.max(0, tramos.length - 1);
    return finalizar(checks, { tramos, desarrolloH, norma });
  }

  /* ---------- VEHICULAR (accesos a sótanos y estacionamientos) ---------- */

  function anchoIngresoMin(norma, uso, nVeh) {
    const g = norma.anchos[uso];
    if (!g || !(nVeh > 0)) return null;
    for (const [hasta, ancho] of g.tramos) if (nVeh <= hasta) return ancho;
    return null;
  }

  function disenarVehicular(norma, { H, pend, accPend, uso, nVeh }) {
    if (!(H > 0)) return { ok: false, error: 'Ingresa una altura total mayor a 0.' };
    const p = pend == null ? norma.pendienteMax : pend;
    const pa = accPend == null ? norma.accesoPendMax : accPend;
    if (!(p > 0)) return { ok: false, error: 'La pendiente de la rampa debe ser mayor a 0.' };
    if (p > norma.pendienteMax) return { ok: false, error: `La pendiente máxima de la norma es ${norma.pendienteMax} %. Reduce la pendiente adoptada.` };
    if (pa < 0 || pa > norma.accesoPendMax) return { ok: false, error: `El tramo de acceso admite como máximo ${norma.accesoPendMax} %.` };

    const hAcc = norma.accesoLong * (pa / 100);
    const notas = [];
    let hRampa = H - hAcc;
    if (hRampa < 0) {
      hRampa = 0;
      notas.push(`El tramo de acceso de ${norma.accesoLong.toFixed(2)} m a ${pa} % ya absorbe un desnivel mayor a la altura total: el desarrollo real depende de dónde se ubique el nivel de piso del sótano.`);
    }
    const lRampa = hRampa / (p / 100);
    const anchoMin = anchoIngresoMin(norma, uso, nVeh);
    return {
      ok: true, norma, H, p, pa, hAcc, hRampa, lRampa,
      accesoLong: norma.accesoLong,
      desarrolloH: norma.accesoLong + lRampa,
      desarrolloI: hyp(hAcc, norma.accesoLong) + hyp(hRampa, lRampa),
      anchoMin, uso, nVeh, radio: norma.radioGiro, notas
    };
  }

  /**
   * datos: { H, pend, L, accL, accPend, uso, nVeh, anchoIng, curva, radio }
   * L y accL en proyección horizontal.
   */
  function verificarVehicular(norma, datos) {
    const checks = [];
    const ref = norma.fuente;

    if (datos.pend == null) checks.push(chk('warn', 'Pendiente de la rampa', 'Ingresa la pendiente de la rampa.', ref + ' (c)'));
    else if (datos.pend <= norma.pendienteMax + TOL_PEND) checks.push(chk('ok', 'Pendiente de la rampa', `${datos.pend.toFixed(2)} % ≤ ${norma.pendienteMax} %.`, ref + ' (c)'));
    else checks.push(chk('fail', 'Pendiente de la rampa', `${datos.pend.toFixed(2)} % > ${norma.pendienteMax} % máximo.`, ref + ' (c)'));

    if (datos.accL == null || datos.accPend == null) {
      checks.push(chk('warn', 'Tramo de acceso (3.00 m desde el límite de propiedad)', 'Ingresa longitud y pendiente del tramo de acceso.', ref + ' (c)'));
    } else {
      if (datos.accL + TOL_LONG >= norma.accesoLong) checks.push(chk('ok', 'Tramo de acceso: longitud', `${datos.accL.toFixed(2)} m ≥ ${norma.accesoLong.toFixed(2)} m desde el límite de propiedad.`, ref + ' (c)'));
      else checks.push(chk('fail', 'Tramo de acceso: longitud', `${datos.accL.toFixed(2)} m < ${norma.accesoLong.toFixed(2)} m mínimos.`, ref + ' (c)'));
      if (datos.accPend <= norma.accesoPendMax + TOL_PEND) checks.push(chk('ok', 'Tramo de acceso: pendiente', `${datos.accPend.toFixed(2)} % ≤ ${norma.accesoPendMax} %.`, ref + ' (c)'));
      else checks.push(chk('fail', 'Tramo de acceso: pendiente', `${datos.accPend.toFixed(2)} % > ${norma.accesoPendMax} % máximo en ese tramo.`, ref + ' (c)'));
    }

    const min = anchoIngresoMin(norma, datos.uso, datos.nVeh);
    if (min != null && datos.anchoIng != null) {
      if (datos.anchoIng + TOL_LONG >= min) checks.push(chk('ok', 'Ancho del ingreso', `${datos.anchoIng.toFixed(2)} m ≥ ${min.toFixed(2)} m (entre paramentos).`, ref + ' (a)'));
      else checks.push(chk('fail', 'Ancho del ingreso', `${datos.anchoIng.toFixed(2)} m < ${min.toFixed(2)} m exigidos entre paramentos.`, ref + ' (a)'));
    } else if (min != null) {
      checks.push(chk('warn', 'Ancho del ingreso', `Indica el ancho entre paramentos (mínimo ${min.toFixed(2)} m).`, ref + ' (a)'));
    }

    if (datos.curva) {
      if (datos.radio == null) checks.push(chk('warn', 'Radio de giro', `Indica el radio al eje del carril (mínimo ${norma.radioGiro.toFixed(2)} m).`, ref + ' (e)'));
      else if (datos.radio + TOL_LONG >= norma.radioGiro) checks.push(chk('ok', 'Radio de giro', `${datos.radio.toFixed(2)} m ≥ ${norma.radioGiro.toFixed(2)} m al eje del carril.`, ref + ' (e)'));
      else checks.push(chk('fail', 'Radio de giro', `${datos.radio.toFixed(2)} m < ${norma.radioGiro.toFixed(2)} m al eje del carril.`, ref + ' (e)'));
    }

    // Coherencia geométrica: ¿la geometría ingresada llega a la altura total?
    let cubierta = null;
    if (datos.H > 0 && datos.pend != null && datos.L != null) {
      cubierta = (datos.accL || 0) * ((datos.accPend || 0) / 100) + datos.L * (datos.pend / 100);
      if (Math.abs(cubierta - datos.H) > 0.02) {
        checks.push(chk('warn', 'Coherencia con la altura total', `La geometría ingresada salva ${cubierta.toFixed(2)} m y la altura total es ${datos.H.toFixed(2)} m. Revisa longitudes y pendientes.`, ''));
      }
    }

    const desarrolloH = (datos.accL || 0) + (datos.L || 0);
    return finalizar(checks, { desarrolloH, cubierta, anchoMin: min, norma });
  }


  /* ---------- PENDIENTE SIMPLE (dos puntos y una distancia) ---------- */

  const DEG = 180 / Math.PI;

  /** Arma el resultado común a partir de cota inicial, desnivel con signo y distancia horizontal. */
  function geometria(z1, dh, dH) {
    const p = dH > 0 ? (dh / dH) * 100 : null;
    return {
      ok: true, z1, z2: z1 + dh, dh, dH,
      dI: hyp(dh, dH),
      pend: p,                                    // con signo: + asciende, − desciende
      pendAbs: p == null ? null : Math.abs(p),
      angulo: dH > 0 ? Math.atan(Math.abs(dh) / dH) * DEG : null,
      relacion: Math.abs(dh) > EPS ? dH / Math.abs(dh) : null, // 1 : n
      sentido: Math.abs(dh) <= EPS ? 'plano' : (dh > 0 ? 'asc' : 'desc')
    };
  }

  /** Distancia ingresada → horizontal. medida: 'horiz' | 'incl' */
  function aHorizontal(d, dh, medida) {
    if (medida !== 'incl') return d;
    if (d + EPS < Math.abs(dh)) return null;
    return Math.sqrt(Math.max(0, d * d - dh * dh));
  }

  /** Modo pendiente: cotas inicial y final + distancia → pendiente. */
  function pendienteDe({ z1, z2, d, medida }) {
    if (z1 == null || z2 == null) return { ok: false, error: 'Ingresa la cota inicial y la cota final.' };
    if (!(d > 0)) return { ok: false, error: 'Ingresa una distancia mayor a 0.' };
    const dh = z2 - z1;
    const dH = aHorizontal(d, dh, medida);
    if (dH == null) return { ok: false, error: `La distancia inclinada (${d.toFixed(2)} m) no puede ser menor al desnivel (${Math.abs(dh).toFixed(2)} m).` };
    if (!(dH > 0)) return { ok: false, error: 'La distancia horizontal resulta 0: el tramo sería vertical.' };
    return geometria(z1, dh, dH);
  }

  /** Modo distancia: cotas inicial y final + pendiente → distancia horizontal necesaria. */
  function distanciaPara({ z1, z2, pend }) {
    if (z1 == null || z2 == null) return { ok: false, error: 'Ingresa la cota inicial y la cota final.' };
    if (!(pend > 0)) return { ok: false, error: 'Ingresa una pendiente mayor a 0.' };
    const dh = z2 - z1;
    if (Math.abs(dh) <= EPS) return { ok: false, error: 'Las dos cotas son iguales: no hay desnivel que salvar.' };
    return geometria(z1, dh, Math.abs(dh) / (pend / 100));
  }

  /** Modo cota: cota inicial + distancia + pendiente + sentido → cota final. */
  function cotaFinal({ z1, d, pend, sentido, medida }) {
    if (z1 == null) return { ok: false, error: 'Ingresa la cota inicial.' };
    if (!(d > 0)) return { ok: false, error: 'Ingresa una distancia mayor a 0.' };
    if (pend == null || pend < 0) return { ok: false, error: 'Ingresa la pendiente.' };
    const t = pend / 100;
    const dH = medida === 'incl' ? d / Math.sqrt(1 + t * t) : d;
    const dh = dH * t * (sentido === 'desc' ? -1 : 1);
    return geometria(z1, dh, dH);
  }

  /** Cotas en puntos intermedios cada `paso` metros (en proyección horizontal). */
  function cotasIntermedias(g, paso, max = 60) {
    if (!g || !g.ok || !(paso > 0) || !(g.dH > 0)) return [];
    const n = Math.ceil(g.dH / paso - EPS);
    if (n > max) return null; // demasiados puntos
    const out = [];
    for (let i = 0; i <= n; i++) {
      const x = Math.min(i * paso, g.dH);
      out.push({ x, z: g.z1 + g.dh * (x / g.dH) });
    }
    return out;
  }

  /**
   * Contrasta una pendiente con los límites que ya usa la calculadora (normas.js).
   * Supone un solo tramo continuo, sin descansos.
   */
  function compararUsos(g) {
    const P = NORMAS.peatonal, V = NORMAS.vehicular.a010;
    const p = g.pendAbs, h = Math.abs(g.dh), out = [];
    const fila = (uso, max, cumple, detalle, ref) => out.push({ uso, max, cumple, detalle, ref });

    fila('Rampa peatonal general', `${P.a010.tabla[0].pendiente} %`, p <= P.a010.tabla[0].pendiente + TOL_PEND,
      '', P.a010.fuente);

    const pm = pendienteMax(P.a120, h);
    if (pm == null) {
      fila('Rampa en ruta accesible', `hasta ${hMaxTramo(P.a120).toFixed(2)} m por tramo`, false,
        `Un solo tramo no puede salvar ${h.toFixed(2)} m: hay que dividir con descansos (usa la pestaña 01).`, P.a120.fuente);
    } else {
      const okP = p <= pm + TOL_PEND, okL = g.dH <= P.a120.tramoMaxHoriz + TOL_LONG;
      fila('Rampa en ruta accesible', `${pm} % para ${h.toFixed(2)} m`, okP && okL,
        !okL ? `El tramo mide ${g.dH.toFixed(2)} m y el máximo sin descanso es ${P.a120.tramoMaxHoriz.toFixed(2)} m.` : '',
        P.a120.fuente);
    }

    fila('Rampa vehicular (sótanos y estacionamientos)', `${V.pendienteMax} %`, p <= V.pendienteMax + TOL_PEND, '', V.fuente + ' (c)');
    fila('Tramo de acceso vehicular (primeros 3.00 m)', `${V.accesoPendMax} %`, p <= V.accesoPendMax + TOL_PEND, '', V.fuente + ' (c)');
    fila('Pendiente transversal de rampa accesible', `menor a ${P.a120.transversalMax} %`, p < P.a120.transversalMax,
      '', P.a120.fuente + ' (e)');
    return out;
  }

  /* ---------- común ---------- */

  function finalizar(checks, extra) {
    const hayFail = checks.some((c) => c.estado === 'fail');
    const hayWarn = checks.some((c) => c.estado === 'warn');
    return { checks, cumple: !hayFail && !hayWarn, incumple: hayFail, incompleto: !hayFail && hayWarn, ...extra };
  }

  return {
    NORMAS, r2,
    pendienteMax, nMinimoTramos, disenarPeatonal, verificarPeatonal,
    anchoIngresoMin, disenarVehicular, verificarVehicular,
    pendienteDe, distanciaPara, cotaFinal, cotasIntermedias, compararUsos
  };
});
