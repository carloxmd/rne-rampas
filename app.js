/* app.js — Interfaz. La lógica de cálculo vive en calc.js; los parámetros normativos en normas.js */
(function () {
  const R = window.Rampas;
  const N = R.NORMAS;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => Number(x).toFixed(d);

  const state = { tipo: 'peatonal', modo: 'disenar', smodo: 'pend', tramos: [] };

  /* ---------- lectura de campos ---------- */
  let hayError = false;
  function read(id) {
    const el = $(id);
    const s = el.value.trim().replace(',', '.');
    el.classList.remove('err');
    if (s === '') return null;
    const n = Number(s);
    if (!isFinite(n) || n < 0) { el.classList.add('err'); hayError = true; return null; }
    return n;
  }

  /** Igual que read(), pero admite valores negativos (cotas). */
  function readSigned(id) {
    const el = $(id);
    const s = el.value.trim().replace(',', '.').replace('−', '-');
    el.classList.remove('err');
    if (s === '') return null;
    const n = Number(s);
    if (!isFinite(n)) { el.classList.add('err'); hayError = true; return null; }
    return n;
  }

  /* ---------- UI: pestañas y modos ---------- */
  document.querySelectorAll('.tab').forEach((b) =>
    b.addEventListener('click', () => {
      state.tipo = b.dataset.tipo;
      document.querySelectorAll('.tab').forEach((t) => {
        const on = t === b;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on);
      });
      update();
    })
  );
  document.querySelectorAll('.chip').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.smodo) state.smodo = b.dataset.smodo;
      else state.modo = b.dataset.modo;
      b.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-active', c === b));
      update();
    })
  );
  document.querySelectorAll('input[type=text], select, input[type=checkbox]').forEach((el) => {
    el.addEventListener('input', (e) => {
      if (el.closest('#p-tramos')) return; // los tramos se manejan aparte
      if (el.id === 'p-H') markClean();
      update();
    });
    el.addEventListener('change', update);
  });

  function markClean() { /* al cambiar la altura total se vuelve a repartir en los tramos no editados */ }

  /* ---------- tramos (peatonal · verificar) ---------- */
  function syncTramoRows(n, H) {
    const cont = $('p-tramos');
    while (state.tramos.length < n) state.tramos.push({ h: '', l: '', dirty: false });
    state.tramos.length = n;
    if (cont.children.length !== n) {
      cont.innerHTML = '';
      state.tramos.forEach((t, i) => {
        const div = document.createElement('div');
        div.className = 'tramo';
        div.innerHTML =
          `<div class="tn">Tramo ${i + 1}</div>` +
          `<label><span class="lbl">Desnivel (m)</span><input type="text" inputmode="decimal" data-i="${i}" data-k="h"></label>` +
          `<label><span class="lbl">Longitud (m)</span><input type="text" inputmode="decimal" data-i="${i}" data-k="l" placeholder="horizontal"></label>`;
        cont.appendChild(div);
      });
      cont.querySelectorAll('input').forEach((inp) =>
        inp.addEventListener('input', () => {
          const t = state.tramos[+inp.dataset.i];
          t[inp.dataset.k] = inp.value;
          if (inp.dataset.k === 'h') t.dirty = true;
          update(true);
        })
      );
    }
    // repartir la altura total en los tramos que el usuario no editó
    state.tramos.forEach((t, i) => {
      if (!t.dirty && H > 0) t.h = fmt(H / n);
      const inp = cont.querySelector(`input[data-i="${i}"][data-k="h"]`);
      if (inp && document.activeElement !== inp) inp.value = t.h;
      const inl = cont.querySelector(`input[data-i="${i}"][data-k="l"]`);
      if (inl && document.activeElement !== inl) inl.value = t.l;
    });
  }

  /* ---------- perfil SVG ---------- */
  function perfil(segs, H, desarrollo, opt) {
    opt = opt || {};
    const desc = !!opt.desc;
    const box = $('perfil');
    const valid = segs.filter((s) => s.dx > 0 || s.dy > 0);
    if (!valid.length) {
      box.innerHTML = '<svg viewBox="0 0 360 150"><text x="180" y="78" text-anchor="middle" class="svg-txt m">Ingresa los datos para ver el perfil</text></svg>';
      return;
    }
    const W = 360, Ht = 206, mx = 22, top = 26, bot = 80;
    const totX = valid.reduce((s, g) => s + g.dx, 0) || 1;
    const totY = valid.reduce((s, g) => s + g.dy, 0) || 1;
    const sx = (W - 2 * mx) / totX;
    const sy = Math.min((Ht - top - bot) / totY, sx * 4); // exageración vertical acotada
    let x = mx, y = desc ? Ht - bot - totY * sy : Ht - bot;
    const y0 = y;
    const pts = [[x, y]];
    let labels = '', lines = '';
    const cotas = [];
    valid.forEach((g) => {
      const x2 = x + g.dx * sx, y2 = desc ? y + g.dy * sy : y - g.dy * sy;
      const col = g.estado === 'fail' ? 'style="stroke:var(--bad)"' : '';
      lines += `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" class="svg-line ${g.kind === 'acc' ? 'acc' : ''}" ${col}/>`;
      const mxp = (x + x2) / 2, myp = Math.min(y, y2);
      if (g.label) labels += `<text x="${mxp}" y="${myp - 7}" text-anchor="middle" class="svg-txt">${g.label}</text>`;
      if (g.dx > 0) cotas.push({ xa: x, xb: x2, dx: g.dx });
      pts.push([x2, y2]);
      x = x2; y = y2;
    });
    const poly = pts.map((p) => p.join(',')).join(' ') + ` ${x},${Ht - bot} ${mx},${Ht - bot}`;
    const base = Ht - bot;
    const hx = desc ? mx : x;
    const hy1 = desc ? y0 : y, hy2 = base;
    const hAnchor = desc ? 'start' : (x > W - 60 ? 'end' : 'start');
    const hDx = desc ? 6 : (x > W - 60 ? -6 : 4);
    let extra = '';
    if (opt.ini) extra += desc
      ? `<text x="${mx}" y="${y0 - 19}" class="svg-txt m">${opt.ini}</text>`
      : `<text x="${mx}" y="${base + 13}" class="svg-txt m">${opt.ini}</text>`;
    if (opt.fin) extra += desc
      ? `<text x="${x}" y="${base + 13}" text-anchor="end" class="svg-txt m">${opt.fin}</text>`
      : `<text x="${x}" y="${y - 19}" text-anchor="end" class="svg-txt m">${opt.fin}</text>`;
    // cotas horizontales (proyección horizontal): por tramo y total
    const cy1 = base + 27, cy2 = base + 48;
    const dim = (xa, xb, cy, txt) =>
      `<line x1="${xa}" y1="${cy}" x2="${xb}" y2="${cy}" class="svg-dim"/>` +
      `<line x1="${xa}" y1="${cy - 3}" x2="${xa}" y2="${cy + 3}" class="svg-dim"/>` +
      `<line x1="${xb}" y1="${cy - 3}" x2="${xb}" y2="${cy + 3}" class="svg-dim"/>` +
      (xb - xa >= 22 ? `<text x="${(xa + xb) / 2}" y="${cy + 12}" text-anchor="middle" class="svg-txt s">${txt}</text>` : '');
    let cotaSvg = '';
    const marks = [...new Set(cotas.flatMap((c) => [c.xa, c.xb].map((v) => Math.round(v * 10) / 10)))];
    marks.forEach((mxp) => { cotaSvg += `<line x1="${mxp}" y1="${base}" x2="${mxp}" y2="${cy1 + 3}" class="svg-ext"/>`; });
    cotas.forEach((c) => { cotaSvg += dim(c.xa, c.xb, cy1, fmt(c.dx)); });
    if (cotas.length > 1) cotaSvg += dim(cotas[0].xa, cotas[cotas.length - 1].xb, cy2, 'Total ' + fmt(desarrollo) + ' m');
    box.innerHTML =
      `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Perfil esquemático de la rampa">` +
      `<line x1="${mx}" y1="${base}" x2="${W - mx}" y2="${base}" class="svg-axis"/>` +
      `<polygon points="${poly}" class="svg-fill"/>` +
      lines + labels + extra + cotaSvg +
      `<line x1="${hx}" y1="${hy2}" x2="${hx}" y2="${hy1}" class="svg-axis" stroke-dasharray="3 3"/>` +
      `<text x="${hx + hDx}" y="${(hy1 + hy2) / 2 + 3}" text-anchor="${hAnchor}" class="svg-txt m">${H > 0 ? 'H = ' + fmt(H) + ' m' : ''}</text>` +
      `<text x="${W / 2}" y="${Ht - 4}" text-anchor="middle" class="svg-txt s m">Cotas en metros, en proyección horizontal · esquema sin escala</text>` +
      `</svg>`;
  }

  /* ---------- helpers de render ---------- */
  const ICON = { ok: '✓', fail: '✕', warn: '!' };
  function checksHTML(checks) {
    return '<ul class="checks">' + checks.map((c) =>
      `<li class="${c.estado}"><span class="ic">${ICON[c.estado]}</span><div><span class="ct">${c.titulo}</span> <span class="cd">— ${c.detalle}</span>${c.ref ? `<span class="cr">${c.ref}</span>` : ''}</div></li>`
    ).join('') + '</ul>';
  }
  function veredictoHTML(v) {
    if (v.incumple) return '<div class="veredicto fail"><span class="dot"></span>No cumple con la norma</div>';
    if (v.incompleto) return '<div class="veredicto warn"><span class="dot"></span>Datos incompletos: faltan valores por verificar</div>';
    return '<div class="veredicto ok"><span class="dot"></span>Cumple con la norma</div>';
  }
  const bigHTML = (items) => '<div class="big">' + items.map((i) =>
    `<div><div class="k">${i.k}</div><div class="v ${i.sm ? 'sm' : ''}">${i.v}<small>${i.u || ''}</small></div></div>`).join('') + '</div>';
  const notasHTML = (arr) => arr && arr.length ? '<ul class="notas-res">' + arr.map((n) => `<li>${n}</li>`).join('') + '</ul>' : '';

  /* ---------- PEATONAL ---------- */
  function renderPeatonal() {
    const norma = N.peatonal[$('p-reg').value];
    const H = read('p-H');
    const nIn = read('p-n');
    $('f-peatonal').hidden = false;
    $('p-verificar').hidden = state.modo !== 'verificar';
    const nMin = H > 0 ? R.nMinimoTramos(norma, H) : 1;
    const conTramos = norma.descanso > 0;
    $('p-n').placeholder = 'automático';
    $('p-n-hint').textContent = H > 0 ? (isFinite(nMin) && conTramos ? `Mínimo ${nMin} ${nMin === 1 ? 'tramo' : 'tramos'} para esta altura` : '') : '';
    $('p-n-lbl').textContent = state.modo === 'disenar' ? 'Cantidad de tramos (opcional)' : 'Cantidad de tramos';
    $('p-n').disabled = !conTramos;
    $('p-n').value = conTramos ? $('p-n').value : '';

    $('norma-aplicada').textContent = `${norma.nombre} — ${norma.fuente}.`;
    $('aside-nota').textContent = norma.id === 'a120'
      ? 'En la A.120 la pendiente máxima depende de cuánto desnivel salva cada tramo: 10 % hasta 0.30 m y 8 % hasta 0.72 m, con tramos de 9.00 m como máximo y descansos de 1.50 m.'
      : 'La A.010 fija una pendiente máxima de 12 % para rampas de personas, salvo que una norma específica regule otra. Si la edificación debe ser accesible, aplica la A.120.';

    const res = $('resultado');

    if (state.modo === 'disenar') {
      const d = R.disenarPeatonal(norma, H || 0, nIn ? Math.round(nIn) : undefined);
      if (!d.ok) {
        perfil([], 0, 0);
        res.innerHTML = H === null && !hayError ? '' : `<div class="err-msg">${d.error}</div>`;
        return;
      }
      const segs = [];
      d.tramos.forEach((t, i) => {
        segs.push({ dx: t.lh, dy: t.h, label: `${t.pend} %` });
        if (i < d.n - 1) segs.push({ dx: norma.descanso, dy: 0, label: fmt(norma.descanso) });
      });
      perfil(segs, H, d.desarrolloH);

      let html = bigHTML([
        { k: 'Distancia resultante', v: fmt(d.desarrolloH), u: ' m' },
        { k: 'Tramos', v: d.n, sm: true },
        { k: 'Pendiente', v: d.tramos[0].pend, u: ' %', sm: true }
      ]);
      html += `<p class="eq">Desarrollo horizontal${d.descansos ? ` incluyendo ${d.descansos} ${d.descansos === 1 ? 'descanso' : 'descansos'} de ${fmt(norma.descanso)} m` : ''}. Longitud inclinada total: ${fmt(d.desarrolloI)} m.</p>`;

      html += '<div class="sec-title">Detalle por tramo</div><table class="t"><thead><tr><th>Tramo</th><th class="n">Desnivel</th><th class="n">Pendiente</th><th class="n">Longitud horizontal</th></tr></thead><tbody>' +
        d.tramos.map((t, i) => `<tr><td>${i + 1}</td><td class="n">${fmt(t.h)} m</td><td class="n">${t.pend} %</td><td class="n">${fmt(t.lh)} m</td></tr>`).join('') + '</tbody></table>';

      if (d.alternativas.length > 1) {
        html += '<div class="sec-title">Comparar cantidad de tramos</div><table class="t" id="alt"><thead><tr><th>Tramos</th><th class="n">Desnivel/tramo</th><th class="n">Pendiente</th><th class="n">Desarrollo total</th></tr></thead><tbody>' +
          d.alternativas.map((a) =>
            `<tr data-n="${a.n}" class="${a.esMinimo ? 'best' : ''} ${a.n === d.n ? 'cur' : ''}" style="cursor:pointer"><td>${a.n}${a.esMinimo ? ' · más corto' : ''}</td><td class="n">${fmt(a.hTramo)} m</td><td class="n">${a.pend} %</td><td class="n">${fmt(a.desarrolloH)} m</td></tr>`).join('') +
          '</tbody></table><p class="eq" style="margin-top:-6px">Toca una fila para usar esa cantidad de tramos.</p>';
      }

      const notas = [...d.notas];
      if (norma.id === 'a120') {
        notas.push(`Ancho mínimo de ${fmt(norma.anchoMin)} m incluyendo pasamanos y barandas; pendiente transversal menor a ${norma.transversalMax} %.`);
        if (d.descansos) notas.push(`Descansos de cambio de dirección en uso público: espacio de maniobra de ${fmt(norma.maniobra.mayor500)} × ${fmt(norma.maniobra.mayor500)} m (aforo mayor a 500) o ø ${fmt(norma.maniobra.menor500)} m (aforo menor a 500).`);
        notas.push('Inicio y final de la rampa, y descansos, en superficie plana y horizontal.');
      } else {
        notas.push(`Ancho mínimo de ${fmt(norma.anchoMin)} m incluyendo pasamanos. Barandas según los criterios de escaleras (art. 21-c).`);
      }
      res.innerHTML = html + notasHTML(notas);
      res.querySelectorAll('#alt tr[data-n]').forEach((tr) =>
        tr.addEventListener('click', () => { $('p-n').value = tr.dataset.n; update(); })
      );
      return;
    }

    /* verificar */
    const n = nIn ? Math.max(1, Math.min(12, Math.round(nIn))) : (H > 0 ? nMin : 1);
    syncTramoRows(conTramos ? n : 1, H || 0);
    const tramos = state.tramos.map((t) => {
      const h = Number(String(t.h).replace(',', '.')), l = Number(String(t.l).replace(',', '.'));
      return { h: isFinite(h) && t.h !== '' ? h : 0, l: isFinite(l) && t.l !== '' ? l : 0 };
    });
    const v = R.verificarPeatonal(norma, {
      H, tramos, descanso: read('p-desc'), ancho: read('p-ancho'), transversal: read('p-trans')
    });
    const segs = [];
    v.tramos.forEach((t, i) => {
      segs.push({ dx: t.l, dy: t.h, label: t.pendReal != null ? `${fmt(t.pendReal, 1)} %` : '', estado: t.estado });
      if (i < v.tramos.length - 1) segs.push({ dx: read('p-desc') || norma.descanso, dy: 0, label: '' });
    });
    perfil(segs, H || tramos.reduce((s, t) => s + t.h, 0), v.desarrolloH);

    let html = veredictoHTML(v);
    html += bigHTML([{ k: 'Desarrollo ingresado', v: fmt(v.desarrolloH), u: ' m' }]);
    if (H > 0) {
      const ref = R.disenarPeatonal(norma, H, v.tramos.length >= R.nMinimoTramos(norma, H) ? v.tramos.length : undefined);
      if (ref.ok) html += `<p class="eq">Referencia: con ${ref.n} ${ref.n === 1 ? 'tramo' : 'tramos'} el desarrollo mínimo que permite la norma es ${fmt(ref.desarrolloH)} m.</p>`;
    }
    html += checksHTML(v.checks);
    res.innerHTML = html;
  }

  /* ---------- VEHICULAR ---------- */
  function renderVehicular() {
    const norma = N.vehicular.a010;
    $('f-peatonal').hidden = true;
    const ver = state.modo === 'verificar';
    $('v-verificar').hidden = !ver;
    $('v-acclw').hidden = !ver;
    $('v-radiow').hidden = !($('v-curva').checked && ver);

    $('norma-aplicada').textContent = `${norma.nombre} — ${norma.fuente}.`;
    $('aside-nota').textContent = 'En accesos vehiculares la pendiente máxima es 15 %, pero los primeros 3.00 m desde el límite de propiedad deben tener 6 % como máximo, de modo que la vereda no se vea afectada.';

    const H = read('v-H');
    const pend = read('v-pend');
    const accPend = read('v-accp');
    const uso = $('v-uso').value;
    const nVeh = read('v-nveh');
    const res = $('resultado');
    const desc = $('v-sentido').value === 'desc';
    const pOpt = { desc, ini: 'Vereda', fin: desc ? 'Nivel de sótano' : 'Piso superior' };

    if (!ver) {
      const d = R.disenarVehicular(norma, { H: H || 0, pend: pend == null ? undefined : pend, accPend: accPend == null ? undefined : accPend, uso, nVeh });
      if (!d.ok) {
        perfil([], 0, 0);
        res.innerHTML = H === null && !hayError ? '' : `<div class="err-msg">${d.error}</div>`;
        return;
      }
      perfil([
        { dx: d.accesoLong, dy: d.hAcc, label: `${d.pa} %`, kind: 'acc' },
        { dx: d.lRampa, dy: d.hRampa, label: `${d.p} %` }
      ], H, d.desarrolloH, pOpt);

      let html = bigHTML([
        { k: 'Distancia resultante', v: fmt(d.desarrolloH), u: ' m' },
        { k: 'Rampa', v: fmt(d.lRampa), u: ' m', sm: true },
        { k: 'Tramo de acceso', v: fmt(d.accesoLong), u: ' m', sm: true }
      ]);
      html += `<p class="eq">Desarrollo horizontal desde el límite de propiedad. Longitud inclinada total: ${fmt(d.desarrolloI)} m.</p>`;
      html += '<div class="sec-title">Detalle</div><table class="t"><thead><tr><th>Tramo</th><th class="n">Pendiente</th><th class="n">Longitud horizontal</th><th class="n">Desnivel</th></tr></thead><tbody>' +
        `<tr><td>Acceso (desde el límite de propiedad)</td><td class="n">${d.pa} %</td><td class="n">${fmt(d.accesoLong)} m</td><td class="n">${fmt(d.hAcc)} m</td></tr>` +
        `<tr><td>Rampa</td><td class="n">${d.p} %</td><td class="n">${fmt(d.lRampa)} m</td><td class="n">${fmt(d.hRampa)} m</td></tr></tbody></table>`;
      const notas = [...d.notas];
      if (d.anchoMin != null) notas.push(`Ancho mínimo del ingreso entre paramentos: ${fmt(d.anchoMin)} m (${norma.anchos[uso].etiqueta.toLowerCase()}, ${nVeh} vehículos).`);
      else notas.push('Indica la cantidad de vehículos para conocer el ancho mínimo del ingreso.');
      notas.push(`Si la rampa tiene tramo curvo, el radio de giro mínimo es ${fmt(norma.radioGiro)} m medido al eje del carril.`);
      notas.push('Superficie rugosa o bruñada (art. 53.1-c).');
      res.innerHTML = html + notasHTML(notas);
      return;
    }

    const datos = {
      H, pend, L: read('v-L'), accL: read('v-accl'), accPend, uso, nVeh,
      anchoIng: read('v-anchoing'), curva: $('v-curva').checked, radio: read('v-radio')
    };
    const v = R.verificarVehicular(norma, datos);
    const accH = (datos.accL || 0) * ((datos.accPend || 0) / 100);
    perfil([
      { dx: datos.accL || 0, dy: accH, label: datos.accPend != null ? `${datos.accPend} %` : '', kind: 'acc' },
      { dx: datos.L || 0, dy: (datos.L || 0) * ((datos.pend || 0) / 100), label: datos.pend != null ? `${datos.pend} %` : '' }
    ], H || 0, v.desarrolloH, pOpt);
    let html = veredictoHTML(v);
    html += bigHTML([{ k: 'Desarrollo ingresado', v: fmt(v.desarrolloH), u: ' m' }]);
    if (H > 0 && pend > 0) {
      const ref = R.disenarVehicular(norma, { H, pend: Math.min(pend, norma.pendienteMax), accPend: Math.min(datos.accPend == null ? norma.accesoPendMax : datos.accPend, norma.accesoPendMax), uso, nVeh });
      if (ref.ok) html += `<p class="eq">Referencia: con esas pendientes, el desarrollo necesario es ${fmt(ref.desarrolloH)} m.</p>`;
    }
    html += checksHTML(v.checks);
    res.innerHTML = html;
  }


  /* ---------- PENDIENTE SIMPLE ---------- */
  function renderSimple() {
    const m = state.smodo;
    $('s-z2w').hidden = m === 'cota';
    $('s-sentw').hidden = m !== 'cota';
    $('s-dw').hidden = m === 'dist';
    $('s-pw').hidden = m === 'pend';
    $('s-medw').hidden = m === 'dist';

    $('norma-aplicada').textContent = 'Cálculo geométrico. Los límites de comparación salen de NT A.010 (arts. 21 y 53.1) y NT A.120 (art. 6), los mismos que usan las pestañas 01 y 02.';
    $('aside-nota').textContent = 'La pendiente se expresa de tres formas equivalentes: en porcentaje (desnivel por cada 100 m horizontales), en grados y como relación 1:n (n metros horizontales por cada metro de desnivel).';

    const z1 = readSigned('s-z1');
    const z2 = readSigned('s-z2');
    const d = read('s-d');
    const pend = read('s-p');
    const medida = $('s-med').value;
    const paso = read('s-paso');
    const res = $('resultado');

    let g;
    if (m === 'pend') g = R.pendienteDe({ z1, z2, d, medida });
    else if (m === 'dist') g = R.distanciaPara({ z1, z2, pend });
    else g = R.cotaFinal({ z1, d, pend, sentido: $('s-sent').value, medida });

    if (!g.ok) {
      perfil([], 0, 0);
      res.innerHTML = `<div class="err-msg">${g.error}</div>`;
      return;
    }

    const desc = g.sentido === 'desc';
    const lblP = g.pendAbs != null ? `${fmt(g.pendAbs)} %` : '';
    perfil([{ dx: g.dH, dy: Math.abs(g.dh), label: lblP }], Math.abs(g.dh), g.dH,
      { desc, ini: 'A · ' + fmt(g.z1), fin: 'B · ' + fmt(g.z2) });

    const sentTxt = g.sentido === 'plano' ? 'Tramo horizontal' : (desc ? 'Desciende de A a B' : 'Asciende de A a B');
    let big;
    if (m === 'pend') big = [
      { k: 'Pendiente resultante', v: fmt(g.pendAbs), u: ' %' },
      { k: 'Ángulo', v: fmt(g.angulo), u: '°', sm: true },
      { k: 'Relación', v: g.relacion ? '1:' + fmt(g.relacion, 1) : '—', sm: true }
    ];
    else if (m === 'dist') big = [
      { k: 'Distancia horizontal necesaria', v: fmt(g.dH), u: ' m' },
      { k: 'Sobre la superficie', v: fmt(g.dI), u: ' m', sm: true },
      { k: 'Desnivel', v: fmt(Math.abs(g.dh)), u: ' m', sm: true }
    ];
    else big = [
      { k: 'Cota final', v: fmt(g.z2), u: ' m' },
      { k: 'Desnivel', v: (g.dh >= 0 ? '+' : '−') + fmt(Math.abs(g.dh)), u: ' m', sm: true },
      { k: 'Distancia horizontal', v: fmt(g.dH), u: ' m', sm: true }
    ];
    let html = bigHTML(big);
    html += `<p class="eq">${sentTxt}.${g.sentido !== 'plano' ? ` ${fmt(g.pendAbs)} % · ${fmt(g.angulo)}° · 1:${fmt(g.relacion, 1)}.` : ''}</p>`;

    html += '<div class="sec-title">Resumen del tramo</div><table class="t"><tbody>' +
      `<tr><td>Cota inicial (A)</td><td class="n">${fmt(g.z1)} m</td></tr>` +
      `<tr><td>Cota final (B)</td><td class="n">${fmt(g.z2)} m</td></tr>` +
      `<tr><td>Desnivel</td><td class="n">${g.dh >= 0 ? '+' : '−'}${fmt(Math.abs(g.dh))} m</td></tr>` +
      `<tr><td>Distancia horizontal</td><td class="n">${fmt(g.dH)} m</td></tr>` +
      `<tr><td>Distancia sobre la superficie</td><td class="n">${fmt(g.dI)} m</td></tr>` +
      `<tr><td>Pendiente</td><td class="n">${fmt(g.pendAbs)} % · ${fmt(g.angulo)}°</td></tr>` +
      '</tbody></table>';

    if (g.sentido !== 'plano') {
      const usos = R.compararUsos(g);
      html += '<div class="sec-title">¿Para qué uso sirve esta pendiente?</div>' +
        '<table class="t"><thead><tr><th>Uso</th><th class="n">Máximo</th><th class="n">Estado</th></tr></thead><tbody>' +
        usos.map((u) => `<tr class="${u.cumple ? '' : 'no'}"><td>${u.uso}${u.detalle ? `<br><small class="muted">${u.detalle}</small>` : ''}<br><small class="muted">${u.ref}</small></td><td class="n">${u.max}</td><td class="n"><span class="tag ${u.cumple ? 'ok' : 'fail'}">${u.cumple ? 'Cumple' : 'No cumple'}</span></td></tr>`).join('') +
        '</tbody></table><p class="eq" style="margin-top:-6px">Comparación como un solo tramo continuo, sin descansos. Para diseñar o verificar la rampa completa usa las pestañas 01 y 02.</p>';
    }

    if (paso != null) {
      const pts = R.cotasIntermedias(g, paso);
      if (pts === null) html += '<p class="eq">El intervalo es muy pequeño para esta distancia: usa uno mayor (máximo 60 puntos).</p>';
      else if (pts.length) {
        html += '<div class="sec-title">Cotas intermedias</div><table class="t"><thead><tr><th>Punto</th><th class="n">Progresiva (horizontal)</th><th class="n">Cota</th></tr></thead><tbody>' +
          pts.map((q, i) => `<tr><td>${i === 0 ? 'A' : i === pts.length - 1 ? 'B' : i}</td><td class="n">${fmt(q.x)} m</td><td class="n">${fmt(q.z)} m</td></tr>`).join('') +
          '</tbody></table>';
      }
    }

    const notas = [];
    if (medida === 'incl' && m !== 'dist') notas.push('La distancia ingresada se midió sobre la superficie; la pendiente se calcula con su proyección horizontal.');
    if (g.pendAbs != null && g.pendAbs > 100) notas.push('Pendiente mayor a 100 % (más de 45°): revisa los datos, el tramo es más alto que largo.');
    res.innerHTML = html + notasHTML(notas);
  }

  /* ---------- ciclo principal ---------- */
  function update() {
    hayError = false;
    const t = state.tipo;
    $('modo-rampa').hidden = t === 'simple';
    $('modo-simple').hidden = t !== 'simple';
    $('f-simple').hidden = t !== 'simple';
    $('perfil-tit').textContent = t === 'simple' ? 'Perfil del tramo' : 'Perfil de la rampa';
    $('aside-tit').innerHTML = t === 'simple' ? 'Dos puntos.<br>Una pendiente.' : 'Una misma altura.<br>Distinto desarrollo.';
    $('f-vehicular').hidden = t !== 'vehicular';
    if (t === 'peatonal') renderPeatonal();
    else if (t === 'vehicular') renderVehicular();
    else { $('f-peatonal').hidden = true; renderSimple(); }
  }
  update();
})();
