/* Trato — modo gratis (Florida): registros públicos, sin llave ni costo.
   El servidor local (gratis.py) consulta el catastro del estado y guarda cada zip 30 días. */
T.ui.fuente = 'gratis';
T.ui.gratis = { zip: '', tipo: 'herencia', max: '', busy: '', listo: '', pega: '', fecha: '', condado: 'hillsborough' };
T.gratis = function (ruta, body) {
  return fetch('/api/gratis/' + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Trato': '1' }, body: JSON.stringify(body) })
    .then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || 'Abre la app con abrir-trato.bat');
        return j;
      });
    });
};
T.G = {
  TIPOS: [
    ['herencia', 'Herencia', 'En el registro el dueño aparece como sucesión.', 'Herencia'],
    ['lejos', 'Dueño en otro estado', 'Recibe su correo fuera de Florida.', 'Dueño ausente'],
    ['ausente', 'Dueño ausente', 'Su correo llega a otra dirección.', 'Dueño ausente']
  ],
  CONDADOS: [
    ['hillsborough', 'Hillsborough (Tampa)'], ['duval', 'Duval (Jacksonville)'], ['miamidade', 'Miami-Dade'], ['myorangeclerk', 'Orange (Orlando)'],
    ['broward', 'Broward'], ['palmbeach', 'Palm Beach'], ['pinellas', 'Pinellas'], ['polk', 'Polk'], ['lee', 'Lee']
  ],
  f: function (k, v) { T.ui.gratis[k] = v; },
  hay: function () { return T.ui.api.gratis; },
  esFL: function (l) { return T.G.hay() && String(l.state).toUpperCase() === 'FL'; },
  tabs: function () {
    var t = function (k, n) { return '<button class="btn small' + (T.ui.fuente === k ? ' primary' : '') + '" onclick="T.ui.fuente=\'' + k + '\';T.go()">' + n + '</button>'; };
    return '<div class="row gap doctabs">' + t('gratis', 'Gratis (Florida)') + t('subastas', 'Subastas (Florida)') + t('pago', 'Todo EE. UU. (pago)') + '</div>';
  },
  cargar: function (zip, aviso) {
    return T.gratis('preparar', { zip: zip }).then(function (j) {
      if (j.listo) return true;
      aviso(j);
      return new Promise(function (res) { setTimeout(res, 3000); }).then(function () { return T.G.cargar(zip, aviso); });
    });
  },
  texto: function (j) {
    return j.total ? 'Cargando el zip: ' + j.van.toLocaleString('es-CO') + ' casas, zona ' + j.hechos + ' de ' + j.total + '. La primera vez tarda unos minutos; después sale al instante.' : 'Conectando con el registro de Florida…';
  },
  buscar: function () {
    var g = T.ui.gratis; if (g.busy) return;
    if (!/^\d{5}$/.test(g.zip.trim())) return T.toast('Escribe un zip de 5 dígitos, por ejemplo 33610');
    var zip = g.zip.trim(), tipo = g.tipo, tn = T.G.TIPOS.filter(function (t) { return t[0] === tipo; })[0];
    var pinta = function (s) { g.busy = s; var el = document.getElementById('gmsg'); if (el) el.innerHTML = '<p class="muted">' + s + '</p>'; };
    pinta('Conectando con el registro de Florida…');
    T.G.cargar(zip, function (j) { pinta(T.G.texto(j)); })
      .then(function () { return T.gratis('lista', { zip: zip, tipo: tipo, max: T.num(g.max) || 0 }); })
      .then(function (j) {
        g.listo = 'Revisé ' + j.casas.toLocaleString('es-CO') + ' casas y ' + j.total.toLocaleString('es-CO') + ' cumplen' + (j.total > j.filas.length ? '. Muestro las ' + j.filas.length + ' más viejas.' : '.');
        T.state.lastSearch = { key: 'fl', label: zip + ', FL · ' + tn[1], tipo: tipo, prueba: false, rows: j.filas.map(function (r) { return T.G.lead(r, tn[3]); }) };
        T.saveNow();
      }).catch(function (e) { T.toast(e.message); })
      .then(function () { g.busy = ''; if (location.hash.indexOf('#/buscar') === 0) T.go(); });
  },
  lead: function (r, tipo) {
    return {
      rid: r.rid, address: T.titleCase(r.address), city: T.titleCase(r.city), state: 'FL', zip: r.zip, county: r.county, owner: T.titleCase(r.owner),
      estValue: r.valor || '', mortgage: '', beds: '', baths: '', sqft: r.sqft || '', year: r.year || '', lat: r.lat, lng: r.lng, type: tipo,
      ownerMail: r.vive ? '' : T.titleCase([r.mail, r.mailCity].filter(Boolean).join(', ')) + ' ' + [r.mailState, r.mailZip].filter(Boolean).join(' ')
    };
  },
  vista: function (root) {
    var g = T.ui.gratis;
    root.innerHTML = '<header class="top"><div><h1>Buscar leads</h1><p class="sub">Registros públicos de Florida. No cuesta nada y no necesita llave.</p></div></header>' + T.G.tabs() +
      (T.G.hay() ? '' : '<div class="card warnbox"><b>Esta parte necesita el servidor nuevo de Trato.</b> Cierra la ventana negra y abre de nuevo <b>abrir-trato.bat</b>.</div>') +
      '<div class="an"><div class="an-left"><section class="card"><h3><span class="step">1</span> Dónde</h3><div class="fgrid">' +
      '<label class="f"><span>Zip de Florida</span><input maxlength="5" placeholder="33610" value="' + T.esc(g.zip) + '" oninput="T.G.f(\'zip\',this.value)"></label>' +
      '<label class="f"><span>Valor máximo (opcional)</span><input type="number" placeholder="300000" value="' + T.esc(g.max) + '" oninput="T.G.f(\'max\',this.value)"></label></div></section>' +
      '<section class="card"><h3><span class="step">2</span> Qué tipo de lista</h3><div class="tipos">' + T.G.TIPOS.map(function (t) {
        return '<label class="tipo' + (g.tipo === t[0] ? ' on' : '') + '"><input type="radio" name="gt"' + (g.tipo === t[0] ? ' checked' : '') + ' onchange="T.G.f(\'tipo\',\'' + t[0] + '\');T.go()"><span><b>' + t[1] + '</b><small>' + t[2] + '</small></span></label>';
      }).join('') + '</div><p class="hint">Solo casas de una familia. Deja por fuera empresas, entidades públicas y casas vendidas hace poco.</p></section>' +
      '<section class="card"><h3><span class="step">3</span> Traer</h3><div id="gmsg">' + (g.busy ? '<p class="muted">' + g.busy + '</p>' : '<button class="btn primary"' + (T.G.hay() ? '' : ' disabled') + ' onclick="T.G.buscar()">Buscar gratis</button>' + (g.listo ? '<p class="hint">' + g.listo + '</p>' : '')) + '</div>' +
      '<p class="hint">El valor es el oficial del condado, no el precio real. La deuda no viene: pregúntala en la llamada.</p></section></div>' +
      '<aside class="an-right"><div id="bres"></div></aside></div>';
    T.X.results();
  },

  /* ---------- subastas pegadas ---------- */
  vistaSub: function (root) {
    var g = T.ui.gratis;
    root.innerHTML = '<header class="top"><div><h1>Buscar leads</h1><p class="sub">Subastas oficiales de Florida. El sitio no acepta programas, así que tú copias la lista y Trato la organiza.</p></div></header>' + T.G.tabs() +
      '<div class="an"><div class="an-left"><section class="card"><h3><span class="step">1</span> Abre la lista oficial</h3><div class="row gap wrap"><select onchange="T.G.f(\'condado\',this.value)">' + T.G.CONDADOS.map(function (c) {
        return '<option value="' + c[0] + '"' + (c[0] === g.condado ? ' selected' : '') + '>' + c[1] + '</option>';
      }).join('') + '</select><button class="btn" onclick="T.G.abrirSub()">Abrir el sitio del condado</button></div>' +
      '<p class="hint">En el calendario entra a un día con subastas. Haz clic en la página, presiona Ctrl+A y luego Ctrl+C.</p></section>' +
      '<section class="card"><h3><span class="step">2</span> Pega aquí</h3><label class="f"><span>Fecha de la subasta</span><input type="date" value="' + T.esc(g.fecha) + '" oninput="T.G.f(\'fecha\',this.value)"></label>' +
      '<textarea class="mt" rows="9" style="width:100%" placeholder="Ctrl+V" oninput="T.G.f(\'pega\',this.value)">' + T.esc(g.pega) + '</textarea>' +
      '<div class="row gap wrap mt" id="gsub"><button class="btn primary" onclick="T.G.leerSub()">Leer subastas</button></div>' +
      '<p class="hint">La deuda que trae es la de la sentencia del juez. Puede haber otras deudas sobre la casa.</p></section></div>' +
      '<aside class="an-right"><div id="bres"></div></aside></div>';
    T.X.results();
  },
  abrirSub: function () { window.open('https://' + T.ui.gratis.condado + '.realforeclose.com/index.cfm?zaction=USER&zmethod=CALENDAR', '_blank', 'noopener'); },
  parseSub: function (txt, fecha) {
    var out = [], lim = /^(auction (type|status|sold|date|starts)|case ?#?|final judgment|parcel id|property address|assessed value|plaintiff|certificate|opening bid)/i;
    txt = String(txt).replace(/\r/g, '');
    var partes = txt.split(/(?=Case\s*#)/i).filter(function (p) { return /^Case/i.test(p); });
    partes.forEach(function (p) {
      var campo = function (re) { var m = p.match(re); return m ? m[1].trim() : ''; };
      var lin = p.split('\n').map(function (x) { return x.replace(/\t/g, ' ').trim(); }).filter(Boolean), i, a = [];
      for (i = 0; i < lin.length; i++) {
        var m = lin[i].match(/^Property Address:?\s*(.*)$/i);
        if (m) { if (m[1]) a.push(m[1]); while (++i < lin.length && !lim.test(lin[i]) && a.length < 2) a.push(lin[i].replace(/^:\s*/, '')); break; }
      }
      if (!a.length) return;
      var z = a.join(', ').match(/^(.*?),\s*([A-Za-z .'\-]+?),?\s*(?:FL)?[\s,\-]*(\d{5})/i);
      if (!z || !/^\d/.test(z[1])) return;
      var monto = campo(/Final Judgment Amount:?\s*\$?([\d,.]+)/i), val = campo(/Assessed Value:?\s*\$?([\d,.]+)/i);
      var caso = campo(/Case\s*#?:?\s*([A-Z0-9\-]+)/i);
      out.push({
        rid: 'sub-' + caso + '-' + T.normAddr(z[1]), address: T.titleCase(z[1]), city: T.titleCase(z[2].trim()), state: 'FL', zip: z[3], county: '', owner: '',
        auctionDate: fecha, estValue: val ? T.num(val) : '', mortgage: monto ? T.num(monto) : '', beds: '', baths: '', sqft: '', year: '', lat: null, lng: null,
        type: 'Subasta programada', legal: 'Caso ' + caso
      });
    });
    return out;
  },
  leerSub: function () {
    var g = T.ui.gratis;
    if (!g.fecha) return T.toast('Pon la fecha de la subasta');
    var rows = T.G.parseSub(g.pega, g.fecha);
    if (!rows.length) return T.toast('No encontré direcciones. Copia la página completa del día de la subasta.');
    var c = T.G.CONDADOS.filter(function (x) { return x[0] === g.condado; })[0][1], i = 0, hall = 0;
    var el = document.getElementById('gsub');
    var fin = function () {
      T.state.lastSearch = { key: 'sub', label: 'Subastas ' + c + ' · ' + T.fdate(g.fecha), tipo: 'auction', prueba: false, rows: rows };
      g.pega = ''; T.saveNow(); if (location.hash.indexOf('#/buscar') === 0) T.go();
      T.toast(rows.length + ' subastas leídas, ' + hall + ' con dueño');
    };
    var next = function () {
      if (i >= rows.length || !T.G.hay()) return fin();
      var r = rows[i++]; if (el) el.innerHTML = '<p class="muted">Buscando dueño ' + i + ' de ' + rows.length + '…</p>';
      T.gratis('dueno', r).then(function (j) { if (j.fila) { hall++; T.G.completar(r, j.fila); } }).catch(function () {}).then(next);
    };
    next();
  },
  completar: function (l, r) {
    var d = T.G.lead(r, l.type);
    ['owner', 'county', 'sqft', 'year', 'lat', 'lng', 'ownerMail', 'zip', 'city', 'estValue'].forEach(function (k) { if ((l[k] == null || l[k] === '') && d[k] != null && d[k] !== '') l[k] = d[k]; });
  },

  /* ---------- ficha, comparables y compradores ---------- */
  duenoFicha: function (id) {
    var l = T.lead(id); if (!l.address) return T.toast('Falta la dirección');
    T.toast('Buscando en el registro de Florida…');
    T.gratis('dueno', l).then(function (j) {
      if (!j.fila) return T.toast('No encontré esa dirección exacta en el registro');
      T.G.completar(l, j.fila); T.save(); T.L.open(id); T.toast('Datos del dueño completados');
    }).catch(function (e) { T.toast(e.message); });
  },
  ficha: function (l) {
    return (T.G.esFL(l) ? '<button class="btn small" onclick="T.G.duenoFicha(\'' + l.id + '\')">Completar dueño y casa (gratis)</button> ' : '') +
      (l.ownerMail ? '<p class="hint">Correo físico del dueño: <b>' + T.esc(l.ownerMail) + '</b></p>' : '');
  },
  fonos: function (id) {
    var l = T.lead(id), z = [l.city, l.state].filter(Boolean).join(', ') + (l.zip ? ' ' + l.zip : '');
    window.open('https://www.truepeoplesearch.com/resultaddress?streetaddress=' + encodeURIComponent(l.address) + '&citystatezip=' + encodeURIComponent(z), '_blank', 'noopener');
  },
  pegarFonos: function (id, txt) {
    var l = T.lead(id), n = 0;
    (String(txt).match(/(?:\+?1[\s.\-]?)?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4}(?!\d)/g) || []).forEach(function (x) {
      var p = T.cleanPhone(x); if (!p || l.phones.some(function (q) { return q.n === p; })) return;
      l.phones.push({ n: p, status: '' }); n++;
    });
    T.save(); T.L.phones(id); T.toast(n ? n + ' teléfonos agregados' : 'No vi teléfonos nuevos en el texto');
  },
  comps: function (id) {
    var l = T.lead(id); if (!l.address) return T.toast('La propiedad necesita dirección');
    T.toast('Buscando ventas cercanas…');
    T.gratis('comparables', l).then(function (j) {
      var n = 0;
      j.filas.forEach(function (r) {
        var a = T.titleCase(r.address); if (l.analysis.comps.some(function (x) { return x.address === a; })) return;
        l.analysis.comps.push({ address: a, price: r.precio, sqft: r.sqft, sold: r.venta + '-01', dist: r.dist, use: true }); n++;
      });
      if (l.lat == null) { l.lat = j.lat; l.lng = j.lng; }
      T.save(); T.go();
      T.toast(n ? n + ' ventas a menos de ' + (j.radio === 0.5 ? 'media milla' : 'una milla') + '. Deja solo las remodeladas' : 'No hay ventas parecidas cerca en el último año');
    }).catch(function (e) { T.toast(e.message); });
  },
  compradores: function () {
    var d = T.state.leads.filter(function (l) { return l.state === 'FL' && l.zip; })[0];
    T.modal('<h2>Compradores gratis (Florida)</h2><p>Empresas y personas que compraron casas en ese zip hace poco y no viven en ellas. El registro no dice si pagaron de contado: pregúntales.</p>' +
      '<label class="f"><span>Zip</span><input id="gbz" maxlength="5" value="' + T.esc(d ? d.zip : T.ui.gratis.zip) + '" placeholder="33610"></label>' +
      '<div class="row gap mt" id="gbm"><button class="btn primary" onclick="T.G.compRun()">Buscar gratis</button><button class="btn" onclick="T.closeModal()">Cancelar</button></div>');
  },
  compRun: function () {
    var zip = document.getElementById('gbz').value.trim(), el = document.getElementById('gbm');
    if (!/^\d{5}$/.test(zip)) return T.toast('Escribe un zip de 5 dígitos');
    var pinta = function (s) { el.innerHTML = '<p class="muted">' + s + '</p>'; };
    pinta('Buscando…');
    T.G.cargar(zip, function (j) { pinta(T.G.texto(j)); }).then(function () { return T.gratis('compradores', { zip: zip }); }).then(function (j) {
      var n = 0;
      j.filas.forEach(function (b) {
        var name = T.titleCase(b.owner).replace(/\bLlc\b/g, 'LLC'), ex = T.state.buyers.filter(function (x) { return x.company === name; })[0];
        if (ex) { if (String(ex.zips).indexOf(zip) < 0) ex.zips = [ex.zips, zip].filter(Boolean).join(', '); return; }
        T.state.buyers.push({
          id: T.id(), name: '', company: name, phone: '', email: '', city: T.titleCase(b.city), zips: zip, purchases: b.n, wants: 'Compra casas en el zip',
          notes: 'Dirección: ' + b.mail + (b.otros.length ? '\nTambién aparece como: ' + b.otros.join('; ') : '') + '\nCompró: ' +
            b.compras.map(function (c) { return T.titleCase(c.address) + ' (' + c.venta + ', ' + T.money(c.precio) + ')'; }).join('; ')
        }); n++;
      });
      T.save(); T.closeModal(); T.go(); T.toast(n + ' compradores nuevos');
    }).catch(function (e) { T.toast(e.message); pinta(T.esc(e.message)); });
  }
};
(function () {
  var pago = T.views.buscar.render;
  T.views.buscar.render = function (root) {
    if (T.ui.fuente === 'gratis') return T.G.vista(root);
    if (T.ui.fuente === 'subastas') return T.G.vistaSub(root);
    pago(root);
    root.querySelector('header').insertAdjacentHTML('afterend', T.G.tabs());
  };
})();
