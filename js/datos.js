/* Trato — datos automáticos: buscar leads, teléfonos, comparables y compradores.
   Todo pasa por el servidor local (servidor.py), que guarda la llave del proveedor. */
T.ui.api = { servidor: false, llave: false, prueba: false };
T.ui.buscar = { state: '', por: 'county', lugar: '', tipo: 'auction', dias: '60', rango: '3_MONTH', equity: true, count: null, n: 25, busy: false };

T.estado = function () {
  return fetch('/api/estado').then(function (r) { return r.json(); })
    .then(function (j) { T.ui.api = { servidor: !!j.servidor, gratis: !!j.gratis, llave: !!j.llave, prueba: !!j.prueba }; })
    .catch(function () { T.ui.api = { servidor: false, llave: false, prueba: false }; });
};
T.api = function (ruta, body) {
  return fetch('/api/reapi/' + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Trato': '1' }, body: JSON.stringify(body) })
    .then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || 'El proveedor respondió con error ' + r.status);
        return j;
      });
    });
};
T.gasto = function (n, precio, que) {
  if (T.ui.api.prueba || !n) return;
  var s = T.state; s.spend = (s.spend || 0) + n * precio;
  s.spendLog = (s.spendLog || []).slice(-60); s.spendLog.push({ t: T.today(), n: n, usd: n * precio, que: que });
  T.save();
};
T.usd = function (v) { return '$' + (Math.round(v * 100) / 100).toFixed(2); };
T.apiAviso = function () {
  var a = T.ui.api;
  if (!a.servidor) return '<div class="card warnbox"><b>Los datos automáticos necesitan el servidor de Trato.</b> Cierra esta pestaña y abre la app con doble clic en <b>abrir-trato.bat</b>.</div>';
  if (!a.llave) return '<div class="card warnbox"><b>Falta conectar el proveedor de datos.</b> Ve a <a href="#/ajustes">Ajustes → Datos automáticos</a>: ahí pegas tu llave, o escribes PRUEBA para ver cómo funciona con datos inventados y sin gastar.</div>';
  if (a.prueba) return '<div class="card warnbox"><b>Modo de prueba:</b> lo que salga aquí son datos inventados. No sirven para llamar a nadie y no cuestan nada.</div>';
  return '';
};

/* ---------- Buscar leads ---------- */
T.TIPOS = [
  ['auction', 'Subasta ya programada', 'Las más urgentes: el dueño tiene fecha límite.'],
  ['pre', 'Pre-foreclosure reciente', 'El banco acaba de registrar el aviso. Más tiempo, menos competencia.'],
  ['absentee', 'Dueño ausente', 'No vive en la casa.'],
  ['vacant', 'Casa vacía', ''],
  ['inherited', 'Heredada', '']
];
T.views.buscar = {
  title: 'Buscar leads',
  render: function (root) {
    var f = T.ui.buscar, s = T.state.settings, res = T.state.lastSearch;
    var opt = function (v, cur, label) { return '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + label + '</option>'; };
    root.innerHTML = '<header class="top"><div><h1>Buscar leads</h1><p class="sub">Elige el mercado y el tipo de lista. Primero cuentas gratis cuántas hay; solo pagas las que decidas traer.</p></div>' +
      '<div class="actions"><span class="muted small">Gastado en datos: <b>' + T.usd(T.state.spend || 0) + '</b></span></div></header>' + T.apiAviso() +
      '<div class="an"><div class="an-left"><section class="card"><h3><span class="step">1</span> Dónde</h3><div class="fgrid">' +
      '<label class="f"><span>Estado (2 letras)</span><input maxlength="2" placeholder="TX" value="' + T.esc(f.state) + '" oninput="T.X.f(\'state\',this.value.toUpperCase())"></label>' +
      '<label class="f"><span>Buscar por</span><select onchange="T.X.f(\'por\',this.value)">' + opt('county', f.por, 'Condado') + opt('city', f.por, 'Ciudad') + opt('zip', f.por, 'Zip') + '</select></label>' +
      '<label class="f"><span>Nombre del condado, ciudad o zip</span><input placeholder="Dallas" value="' + T.esc(f.lugar) + '" oninput="T.X.f(\'lugar\',this.value)"></label></div>' +
      '<p class="hint">Ciudades grandes: en pueblos pequeños casi no hay compradores de contado.</p></section>' +
      '<section class="card"><h3><span class="step">2</span> Qué tipo de lista</h3><div class="tipos">' + T.TIPOS.map(function (t) {
        return '<label class="tipo' + (f.tipo === t[0] ? ' on' : '') + '"><input type="radio" name="tipo"' + (f.tipo === t[0] ? ' checked' : '') + ' onchange="T.X.f(\'tipo\',\'' + t[0] + '\');T.go()"><span><b>' + t[1] + '</b>' + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</span></label>';
      }).join('') + '</div><div class="fgrid mt">' +
      (f.tipo === 'auction' ? '<label class="f"><span>Subasta dentro de</span><select onchange="T.X.f(\'dias\',this.value)">' + opt(30, f.dias, '30 días') + opt(60, f.dias, '60 días') + opt(90, f.dias, '90 días') + '</select></label>' : '') +
      (f.tipo === 'pre' ? '<label class="f"><span>Aviso registrado en</span><select onchange="T.X.f(\'rango\',this.value)">' + opt('1_MONTH', f.rango, 'el último mes') + opt('3_MONTH', f.rango, 'los últimos 3 meses') + opt('6_MONTH', f.rango, 'los últimos 6 meses') + '</select></label>' : '') +
      '</div><label class="check mt"><input type="checkbox"' + (f.equity ? ' checked' : '') + ' onchange="T.X.f(\'equity\',this.checked)"> Solo dueños con bastante equity (40% o más)</label>' +
      '<p class="hint">Con poco equity el dueño debe casi todo y no hay espacio para tu oferta.</p></section>' +
      '<section class="card"><h3><span class="step">3</span> Contar y traer</h3><div id="bcount"></div></section>' +
      '<section class="card howto"><b>Sin pagar: la lista oficial del condado</b><p class="hint">Es lo que se hace a mano en el entrenamiento. Sale gratis, pero no trae teléfono ni deuda.</p>' +
      '<div class="row gap wrap mt"><button class="btn small" onclick="T.X.gov()">Buscar el sitio del condado</button><button class="btn small" onclick="T.X.agente()">Copiar encargo para un agente de IA</button>' +
      '<a class="btn small" href="#/leads">Importar el CSV que resulte</a></div></section></div>' +
      '<aside class="an-right"><div id="bres"></div></aside></div>';
    T.X.countBox(); T.X.results();
  }
};

T.X = {
  f: function (k, v) { T.ui.buscar[k] = v; if (k !== 'n') { T.ui.buscar.count = null; T.X.countBox(); } },
  query: function () {
    var f = T.ui.buscar, q = {};
    if (!/^[A-Z]{2}$/.test(f.state) && f.por !== 'zip') throw new Error('Escribe el estado con 2 letras, por ejemplo TX.');
    if (!f.lugar.trim()) throw new Error('Escribe el condado, la ciudad o el zip.');
    if (f.por === 'zip') q.zip = f.lugar.trim(); else { q[f.por] = f.lugar.trim(); q.state = f.state; }
    if (f.tipo === 'auction') {
      var d = new Date(); d.setDate(d.getDate() + parseInt(f.dias, 10));
      q.auction = true; q.auction_date_min = T.today();
      q.auction_date_max = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    } else if (f.tipo === 'pre') { q.pre_foreclosure = true; q.search_range = f.rango; }
    else if (f.tipo === 'absentee') q.absentee_owner = true;
    else if (f.tipo === 'vacant') q.vacant = true;
    else if (f.tipo === 'inherited') q.inherited = true;
    if (f.equity) q.high_equity = true;
    return q;
  },
  countBox: function () {
    var el = document.getElementById('bcount'); if (!el) return;
    var f = T.ui.buscar, s = T.state.settings, ok = T.ui.api.servidor && T.ui.api.llave;
    if (f.busy) { el.innerHTML = '<p class="muted">Consultando…</p>'; return; }
    if (f.count == null) {
      el.innerHTML = '<button class="btn primary"' + (ok ? '' : ' disabled') + ' onclick="T.X.count()">Contar cuántas hay (gratis)</button>';
      return;
    }
    if (!f.count) { el.innerHTML = '<p>No hay propiedades con esos filtros. Prueba otro condado, más días o quita el filtro de equity.</p><button class="btn" onclick="T.X.count()">Volver a contar</button>'; return; }
    var n = Math.max(1, Math.min(parseInt(f.n, 10) || 1, f.count, 250));
    el.innerHTML = '<p>Hay <b>' + f.count.toLocaleString('es-CO') + '</b> propiedades. Traerlas todas costaría cerca de <b>' + T.usd(f.count * s.priceRecord) + '</b>.</p>' +
      '<div class="row gap wrap"><label class="f inline"><span>Cuántas traer ahora</span><input type="number" min="1" max="' + Math.min(f.count, 250) + '" value="' + n + '" oninput="T.ui.buscar.n=this.value;T.X.price()"></label>' +
      '<button class="btn primary" onclick="T.X.fetch()">Traer <span id="bprice"></span></button></div>' +
      '<p class="hint">Cada propiedad trae dirección, dueño, fecha de subasta, valor estimado y deuda. El teléfono se busca después, solo a las que te interesen.</p>';
    T.X.price();
  },
  price: function () {
    var el = document.getElementById('bprice'), f = T.ui.buscar; if (!el) return;
    var n = Math.max(1, Math.min(parseInt(f.n, 10) || 1, f.count || 1, 250));
    el.textContent = n + (T.ui.api.prueba ? ' (prueba, gratis)' : ' (≈ ' + T.usd(n * T.state.settings.priceRecord) + ')');
  },
  count: function () {
    var q; try { q = T.X.query(); } catch (e) { return T.toast(e.message); }
    q.count = true; T.ui.buscar.busy = true; T.X.countBox();
    T.api('v2/PropertySearch', q).then(function (j) {
      T.ui.buscar.count = j.resultCount != null ? j.resultCount : (j.recordCount || 0);
    }).catch(function (e) { T.toast(e.message); }).then(function () { T.ui.buscar.busy = false; T.X.countBox(); });
  },
  fetch: function () {
    var f = T.ui.buscar, s = T.state.settings, q;
    try { q = T.X.query(); } catch (e) { return T.toast(e.message); }
    var n = Math.max(1, Math.min(parseInt(f.n, 10) || 1, f.count, 250));
    if (!T.ui.api.prueba && !confirm('Vas a traer ' + n + ' propiedades. Costo aproximado: ' + T.usd(n * s.priceRecord) + ' de tu saldo con el proveedor. ¿Seguir?')) return;
    var prev = T.state.lastSearch, same = prev && prev.key === JSON.stringify(q);
    q.size = n; q.resultIndex = same ? prev.rows.length : 0;
    f.busy = true; T.X.countBox();
    T.api('v2/PropertySearch', q).then(function (j) {
      var rows = (j.data || []).map(T.X.toLead);
      T.gasto(rows.length, s.priceRecord, 'Lista ' + f.lugar);
      delete q.size; delete q.resultIndex;
      T.state.lastSearch = { key: JSON.stringify(q), label: f.lugar + (f.state ? ', ' + f.state : ''), tipo: f.tipo, rows: (same ? prev.rows : []).concat(rows), prueba: T.ui.api.prueba };
      T.saveNow(); T.toast(rows.length + ' propiedades recibidas');
    }).catch(function (e) { T.toast(e.message); }).then(function () { f.busy = false; T.go(); });
  },
  toLead: function (r) {
    var a = r.address || {}, tipo = T.ui.buscar.tipo;
    var owner = [[r.owner1FirstName, r.owner1LastName].filter(Boolean).join(' '), [r.owner2FirstName, r.owner2LastName].filter(Boolean).join(' ')].filter(Boolean).join(' & ');
    return {
      rid: String(r.id || r.propertyId || ''), address: T.titleCase(a.street || a.address || ''), city: T.titleCase(a.city || ''), state: (a.state || '').toUpperCase(),
      zip: String(a.zip || '').slice(0, 5), county: T.titleCase(a.county || ''), owner: T.titleCase(owner),
      auctionDate: T.parseDate(r.auctionDate), estValue: r.estimatedValue || '', mortgage: r.openMortgageBalance != null ? r.openMortgageBalance : '',
      beds: r.bedrooms || '', baths: r.bathrooms || '', sqft: r.squareFeet || '', year: r.yearBuilt || '',
      lat: typeof r.latitude === 'number' ? r.latitude : null, lng: typeof r.longitude === 'number' ? r.longitude : null,
      type: tipo === 'auction' ? 'Subasta programada' : tipo === 'pre' ? 'Pre-foreclosure' : tipo === 'absentee' ? 'Dueño ausente' : tipo === 'vacant' ? 'Casa vacía' : 'Herencia'
    };
  },
  inLeads: function (r) {
    return T.state.leads.some(function (l) { return (r.rid && l.rid === r.rid) || (l.address && T.normAddr(l.address) === T.normAddr(r.address) && l.zip === r.zip); });
  },
  results: function () {
    var el = document.getElementById('bres'), res = T.state.lastSearch; if (!el) return;
    if (!res || !res.rows.length) { el.innerHTML = '<div class="card"><h3>Resultados</h3><p class="muted">Aquí aparece la lista que traigas. Queda guardada aunque cierres la app.</p></div>'; return; }
    var nuevas = res.rows.filter(function (r) { return !T.X.inLeads(r); });
    el.innerHTML = '<div class="card"><div class="row between"><h3>' + T.esc(res.label) + (res.prueba ? ' <span class="badge amber">prueba</span>' : '') + '</h3><span class="muted small">' + res.rows.length + ' recibidas</span></div>' +
      (nuevas.length ? '<button class="btn primary" onclick="T.X.addAll()">Agregar las ' + nuevas.length + ' nuevas a Leads</button>' : '<p class="muted">Todas ya están en Leads. <a href="#/leads">Verlas</a></p>') +
      '<div class="reslist">' + res.rows.map(function (r, i) {
        var eq = r.estValue && r.mortgage !== '' ? Math.round((r.estValue - r.mortgage) / r.estValue * 100) : null, ya = T.X.inLeads(r);
        return '<div class="res' + (ya ? ' ya' : '') + '"><div><b>' + T.esc(r.address) + '</b><div class="muted small">' + T.esc([r.city, r.zip].filter(Boolean).join(' ')) + ' · ' + T.esc(r.owner || 'dueño sin nombre') + '</div>' +
          '<div class="krow">' + (r.auctionDate ? T.auctionBadge(r).split(' <span')[0] : '') + (eq != null ? '<span class="badge ' + (eq >= T.state.settings.minEquity ? 'green' : 'red') + '">' + eq + '% equity</span>' : '') +
          (r.estValue ? '<span class="badge gray">vale ' + T.money(r.estValue) + '</span>' : '') + '</div></div>' +
          (ya ? '<span class="muted small">en Leads</span>' : '<button class="btn small" onclick="T.X.addOne(' + i + ')">Agregar</button>') + '</div>';
      }).join('') + '</div></div>';
  },
  add: function (r) {
    if (T.X.inLeads(r)) return false;
    T.state.leads.push(T.newLead(Object.assign({}, r, { source: 'Búsqueda' + (T.state.lastSearch.prueba ? ' (prueba)' : '') + ' · ' + T.state.lastSearch.label })));
    return true;
  },
  addOne: function (i) { T.X.add(T.state.lastSearch.rows[i]); T.save(); T.X.results(); },
  addAll: function () {
    var n = 0; T.state.lastSearch.rows.forEach(function (r) { if (T.X.add(r)) n++; });
    T.save(); T.toast(n + ' agregadas a Leads'); location.hash = '#/leads';
  },
  gov: function () {
    var f = T.ui.buscar;
    if (!f.lugar) return T.toast('Escribe primero el condado');
    window.open('https://www.google.com/search?q=' + encodeURIComponent(f.lugar + ' County ' + f.state + ' foreclosure sale list notice of trustee sale'), '_blank', 'noopener');
  },
  agente: function () {
    var f = T.ui.buscar;
    T.copy('Find the official ' + (f.lugar || '[county]') + ' County, ' + (f.state || '[state]') + ' government website that lists properties scheduled for foreclosure auction (notices of trustee sale / lis pendens / sheriff sales). ' +
      'Open every notice for sales in the next 60 days. For each one get the property street address; if the notice only gives a legal description, look it up in the county appraisal district records to get the street address. ' +
      'Return a CSV with these columns: Property Address, City, State, Zip, County, Owner Name, Sale Date, Recorded Date, Legal Description. One row per property, no duplicates.');
  },

  /* ---------- teléfonos del dueño ---------- */
  skipOne: function (l) {
    return T.api('v2/SkipTrace', { address: l.address, city: l.city, state: l.state, zip: l.zip }).then(function (j) {
      var persons = j.persons || (j.output && j.output.identity ? [j.output.identity] : []), added = 0;
      persons.forEach(function (p) {
        (p.phones || []).forEach(function (ph) {
          var n = T.cleanPhone(ph.phone || ph.number || ph.phoneDisplay);
          if (!n || l.phones.some(function (x) { return x.n === n; })) return;
          var dnc = ph.doNotCall === true || ph.dnc === true || /^(true|y|yes|1)$/i.test(String(ph.phoneFtcDnc == null ? '' : ph.phoneFtcDnc));
          l.phones.push({ n: n, status: dnc ? 'dnc' : '', kind: ph.phoneType || ph.type || '' }); added++;
        });
        var em = (p.emails || [])[0]; em = em && (em.email || em);
        if (em && !l.email) l.email = String(em);
        if (!l.owner && (p.fullName || p.firstName)) l.owner = T.titleCase(p.fullName || (p.firstName + ' ' + (p.lastName || '')));
      });
      l.skipped = T.today();
      if (persons.length) T.gasto(1, T.state.settings.priceSkip, 'Teléfonos');
      return added;
    });
  },
  skip: function (id) {
    var l = T.lead(id);
    if (!l.address || !l.state) return T.toast('Falta la dirección o el estado');
    if (!T.ui.api.prueba && !confirm('Buscar los teléfonos del dueño cuesta cerca de ' + T.usd(T.state.settings.priceSkip) + ' si hay resultado. ¿Seguir?')) return;
    T.toast('Buscando teléfonos…');
    T.X.skipOne(l).then(function (n) { T.save(); T.L.open(id); T.toast(n ? n + ' teléfonos encontrados' : 'No apareció ningún teléfono nuevo'); })
      .catch(function (e) { T.toast(e.message); });
  },
  skipBulk: function () {
    var list = T.L.selected().filter(function (l) { return l.address && l.state && !l.phones.length; }), s = T.state.settings;
    if (!list.length) return T.toast('Las seleccionadas ya tienen teléfono o les falta dirección');
    if (!T.ui.api.prueba && !confirm('Buscar teléfonos de ' + list.length + ' propiedades. Costo máximo aproximado: ' + T.usd(list.length * s.priceSkip) + '. ¿Seguir?')) return;
    var i = 0, found = 0;
    var next = function () {
      if (i >= list.length) { T.ui.leads.sel = {}; T.save(); T.go(); return T.toast(found + ' de ' + list.length + ' con teléfono'); }
      T.toast('Buscando teléfonos ' + (i + 1) + ' de ' + list.length + '…');
      T.X.skipOne(list[i++]).then(function (n) { if (n) found++; setTimeout(next, 150); })
        .catch(function (e) { T.save(); T.go(); T.toast(e.message); });
    };
    next();
  },

  /* ---------- comparables ---------- */
  comps: function (id) {
    var l = T.lead(id), s = T.state.settings;
    if (!l.address || !l.state) return T.toast('La propiedad necesita dirección completa');
    if (!T.ui.api.prueba && !confirm('Traer hasta 6 comparables vendidas cuesta cerca de ' + T.usd(6 * s.priceRecord) + '. ¿Seguir?')) return;
    T.toast('Buscando comparables…');
    T.api('v3/PropertyComps', { address: T.fullAddr(l), max_radius_miles: 0.5, max_days_back: 365, max_results: 6 }).then(function (j) {
      var comps = j.comps || [], n = 0;
      comps.forEach(function (c) {
        var price = c.mlsSoldPrice || c.lastSaleAmount || c.lastSalePrice, a = c.address || {};
        if (!price) return;
        var addr = T.titleCase(a.street || a.address || '');
        if (l.analysis.comps.some(function (x) { return x.address === addr; })) return;
        l.analysis.comps.push({ address: addr, price: Math.round(T.num(price)), sqft: c.squareFeet || c.livingSquareFeet || '', sold: T.parseDate(c.mlsLastSaleDate || c.lastSaleDate), dist: c.distance != null ? Math.round(c.distance * 100) / 100 : '', use: true });
        n++;
      });
      T.gasto(comps.length, s.priceRecord, 'Comparables');
      if (j.subject && !l.sqft && (j.subject.squareFeet || j.subject.livingSquareFeet)) l.sqft = j.subject.squareFeet || j.subject.livingSquareFeet;
      T.save(); T.go();
      T.toast(n ? n + ' comparables agregadas: revisa en fotos que estén remodeladas' : 'No aparecieron ventas cercanas en el último año');
    }).catch(function (e) { T.toast(e.message); });
  },

  /* ---------- compradores de contado ---------- */
  buyersOpen: function () {
    var d = T.state.leads.filter(function (l) { return l.stage === 'contrato' || l.stage === 'comprador'; })[0];
    T.modal('<h2>Buscar compradores</h2><p>Trae las casas que inversionistas compraron de contado en un zip. El dueño de cada una es un comprador potencial para tu trato.</p>' +
      '<div class="fgrid"><label class="f"><span>Zip</span><input id="bz" value="' + T.esc(d ? d.zip : '') + '" placeholder="75146"></label>' +
      '<label class="f"><span>Cuántas traer (≈ ' + T.usd(T.state.settings.priceRecord) + ' c/u)</span><input id="bn" type="number" value="15" min="1" max="100"></label></div>' +
      '<div class="row gap mt"><button class="btn primary" onclick="T.X.buyersRun()">Traer</button><button class="btn" onclick="T.closeModal()">Cancelar</button></div>');
  },
  buyersRun: function () {
    var zip = document.getElementById('bz').value.trim(), n = Math.max(1, Math.min(parseInt(document.getElementById('bn').value, 10) || 15, 100)), s = T.state.settings;
    if (!/^\d{5}$/.test(zip)) return T.toast('Escribe un zip de 5 dígitos');
    if (!T.ui.api.prueba && !confirm('Traer ' + n + ' compras cuesta cerca de ' + T.usd(n * s.priceRecord) + '. ¿Seguir?')) return;
    T.toast('Buscando compradores…');
    T.api('v2/PropertySearch', { zip: zip, investor_buyer: true, size: n }).then(function (j) {
      var by = {}, rows = j.data || [];
      rows.forEach(function (r) {
        var name = T.titleCase([r.owner1FirstName, r.owner1LastName].filter(Boolean).join(' ')); if (!name) return;
        var a = r.address || {};
        (by[name] = by[name] || { city: T.titleCase(a.city || ''), props: [] }).props.push(T.titleCase(a.street || a.address || '') + (r.lastSaleDate ? ' (' + String(r.lastSaleDate).slice(0, 10) + ')' : ''));
      });
      var added = 0;
      Object.keys(by).forEach(function (name) {
        var ex = T.state.buyers.filter(function (b) { return (b.company || b.name) === name; })[0];
        if (ex) { if (String(ex.zips).indexOf(zip) < 0) ex.zips = [ex.zips, zip].filter(Boolean).join(', '); return; }
        T.state.buyers.push({ id: T.id(), name: '', company: name, phone: '', email: '', city: by[name].city, zips: zip, purchases: by[name].props.length, wants: 'Compra de contado', notes: 'Compró: ' + by[name].props.join('; ') + (T.ui.api.prueba ? ' (dato de prueba)' : '') });
        added++;
      });
      T.gasto(rows.length, s.priceRecord, 'Compradores ' + zip);
      T.save(); T.closeModal(); T.go(); T.toast(added + ' compradores nuevos');
    }).catch(function (e) { T.toast(e.message); });
  },

  /* ---------- llave ---------- */
  saveKey: function () {
    var v = document.getElementById('apikey').value.trim();
    fetch('/api/llave', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Trato': '1' }, body: JSON.stringify({ key: v }) })
      .then(function (r) { if (!r.ok) throw new Error(); return T.estado(); })
      .then(function () { T.go(); T.toast(T.ui.api.llave ? (T.ui.api.prueba ? 'Modo de prueba activado' : 'Llave guardada') : 'Llave borrada'); })
      .catch(function () { T.toast('No se pudo guardar: abre la app con abrir-trato.bat'); });
  }
};
