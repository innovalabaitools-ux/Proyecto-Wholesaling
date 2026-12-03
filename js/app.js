/* Trato — inicio, ajustes y navegación */
T.ROUTINE = [
  ['lista', 'Traer o revisar la lista nueva del condado', 'buscar'],
  ['scrub', 'Pasar PropScrub y filtrar por equity', 'leads'],
  ['numeros', 'Sacarle números a 3 propiedades', 'analizar'],
  ['llamar', 'Llamar o escribir a los dueños nuevos', 'crm'],
  ['seguir', 'Hacer los seguimientos de hoy', 'crm']
];

T.views.inicio = {
  title: 'Hoy',
  render: function (root) {
    var L = T.state.leads, live = L.filter(function (l) { return l.stage !== 'descartado' && l.stage !== 'cerrado'; });
    var due = live.filter(function (l) { var d = T.daysTo(l.followUp); return d != null && d <= 0; });
    var soon = live.filter(function (l) { var d = T.daysTo(l.auctionDate); return d != null && d >= 0 && d <= 30; })
      .sort(function (a, b) { return T.daysTo(a.auctionDate) - T.daysTo(b.auctionDate); });
    var noPhone = live.filter(function (l) { return !l.phones.length; });
    var noNums = live.filter(function (l) { return !(l.analysis && l.analysis.arv); });
    var contracts = L.filter(function (l) { return l.stage === 'contrato' || l.stage === 'comprador'; });
    var fees = contracts.reduce(function (s, l) { return s + (l.analysis ? T.num(l.analysis.fee) : 0); }, 0);
    var day = T.state.routine[T.today()] || {};
    var item = function (l, extra) {
      return '<a class="li" href="javascript:T.L.open(\'' + l.id + '\')"><span><b>' + T.esc(l.address || 'Sin dirección') + '</b> <span class="muted small">' + T.esc(l.owner) + '</span></span>' + extra + '</a>';
    };
    var stat = function (n, label, href) { return '<a class="stat" href="' + href + '"><b>' + n + '</b><span>' + label + '</span></a>'; };
    root.innerHTML = '<header class="top"><div><h1>Hoy</h1><p class="sub">Un camino, cuatro pasos: encontrar la propiedad, conseguir el teléfono, hacer la oferta y firmar, encontrar comprador.</p></div></header>' +
      (!T.state.settings.myName ? '<div class="card warnbox">Pon tu nombre y teléfono en <a href="#/ajustes">Ajustes</a> para que salgan en guiones, contratos y PropPackets.</div>' : '') +
      '<div class="stats">' + stat(live.length, 'propiedades activas', '#/leads') + stat(due.length, 'seguimientos para hoy', '#/crm') +
      stat(soon.length, 'subastas en 30 días', '#/leads') + stat(contracts.length, 'bajo contrato', '#/crm') + stat(T.money(fees), 'comisiones en juego', '#/crm') + '</div>' +
      '<div class="cols"><section class="card"><h3>Rutina del día</h3>' + T.ROUTINE.map(function (r) {
        return '<label class="check rt"><input type="checkbox"' + (day[r[0]] ? ' checked' : '') + ' onchange="T.S.routine(\'' + r[0] + '\',this.checked)"> <span>' + r[1] + '</span> <a class="small" href="#/' + r[2] + '">ir</a></label>';
      }).join('') + '<p class="hint">Poquito todos los días le gana a mucho un solo día.</p></section>' +
      '<section class="card"><h3>Seguimientos pendientes</h3>' + (due.length ? due.slice(0, 8).map(function (l) {
        var d = T.daysTo(l.followUp); return item(l, '<span class="badge red">' + (d === 0 ? 'hoy' : 'hace ' + (-d) + ' d') + '</span>');
      }).join('') : '<p class="muted">Nada pendiente.</p>') + '</section>' +
      '<section class="card"><h3>Subastas más cercanas</h3>' + (soon.length ? soon.slice(0, 8).map(function (l) { return item(l, T.auctionBadge(l).split(' <span')[0]); }).join('') : '<p class="muted">Ninguna en los próximos 30 días.</p>') + '</section>' +
      '<section class="card"><h3>Les falta algo</h3>' +
      '<a class="li" href="#/leads"><span>Sin teléfono del dueño</span><b>' + noPhone.length + '</b></a>' +
      '<a class="li" href="#/analizar"><span>Sin números (ARV y oferta)</span><b>' + noNums.length + '</b></a></section></div>';
  }
};

T.views.ajustes = {
  title: 'Ajustes',
  render: function (root) {
    var s = T.state.settings;
    var fld = function (label, f, type) {
      return '<label class="f"><span>' + label + '</span><input type="' + (type || 'text') + '" value="' + T.esc(s[f]) + '" oninput="T.S.set(\'' + f + '\',this.value,' + (type === 'number') + ')"></label>';
    };
    root.innerHTML = '<header class="top"><div><h1>Ajustes</h1></div></header>' +
      '<section class="card"><h3>Tus datos</h3><p class="hint">Salen en guiones, contratos y PropPackets. Escríbelos como los verá un vendedor en EE. UU.</p><div class="fgrid">' +
      fld('Tu nombre', 'myName') + fld('Empresa (opcional)', 'company') + fld('Teléfono', 'phone') + fld('Correo', 'email', 'email') + '</div></section>' +
      '<section class="card"><h3>Datos automáticos</h3><p class="hint">Para buscar leads, teléfonos de dueños, comparables y compradores sin salir de la app. El proveedor es RealEstateAPI: se paga solo lo que consultas (cerca de $0,10 por registro), sin mensualidad.</p>' +
      (T.ui.api.servidor ? '<p>Estado: ' + (T.ui.api.prueba ? '<span class="badge amber">modo de prueba (datos inventados)</span>' : T.ui.api.llave ? '<span class="badge green">conectado</span>' : '<span class="badge gray">sin conectar</span>') +
        ' · gastado hasta hoy: <b>' + T.usd(T.state.spend || 0) + '</b></p>' +
        '<ol class="plain"><li>Crea tu cuenta en <a href="https://www.realestateapi.com/pricing/" target="_blank" rel="noopener">realestateapi.com</a> y elige <b>Pay-As-You-Go</b>.</li><li>Copia tu llave (API key) desde tu panel.</li><li>Pégala aquí. Se guarda solo en este computador.</li></ol>' +
        '<div class="row gap wrap"><input id="apikey" type="password" autocomplete="off" placeholder="' + (T.ui.api.llave ? 'Ya hay una llave guardada. Pega otra para cambiarla' : 'Pega tu llave, o escribe PRUEBA') + '" style="min-width:330px"><button class="btn primary" onclick="T.X.saveKey()">Guardar</button></div>' +
        '<p class="hint">Escribe <b>PRUEBA</b> para recorrer todo con datos inventados, sin gastar. Para desconectar, deja el campo vacío y guarda.</p>' +
        '<div class="fgrid mt">' + fld('Precio por registro (USD)', 'priceRecord', 'number') + fld('Precio por búsqueda de teléfono (USD)', 'priceSkip', 'number') + '</div><p class="hint">Solo sirven para calcular el costo antes de cada consulta. Ajústalos a lo que te cobre tu plan.</p>'
        : '<div class="warnbox card">Abre la app con <b>abrir-trato.bat</b> para poder conectar los datos automáticos.</div>') + '</section>' +
      '<section class="card"><h3>Reglas de cálculo</h3><div class="fgrid">' + fld('Comisión que buscas por trato ($)', 'fee', 'number') + fld('Costos de venta del inversionista (%)', 'sellPct', 'number') +
      fld('Equity mínimo del dueño (%)', 'minEquity', 'number') + fld('Arreglo liviano ($/pie²)', 'rateLight', 'number') + fld('Remodelación ($/pie²)', 'rateMajor', 'number') +
      fld('Reconstruir por dentro ($/pie²)', 'rateGut', 'number') + fld('Días de inspección en el contrato', 'inspectionDays', 'number') + fld('Depósito de buena fe ($)', 'emd', 'number') + '</div>' +
      '<p class="hint">Valores del entrenamiento: 10% de costos de venta, $20 / $35 / $50 por pie² y 30% de equity mínimo. Ajústalos a tu mercado.</p></section>' +
      '<section class="card"><h3>Copia de seguridad</h3><p class="hint">Todo se guarda solo en este navegador. Descarga una copia de vez en cuando.</p><div class="row gap wrap">' +
      '<button class="btn" onclick="T.S.backup()">Descargar copia</button><label class="btn">Restaurar copia<input type="file" accept=".json" hidden onchange="T.S.restore(this.files[0])"></label>' +
      '<button class="btn" onclick="T.S.exportCsv()">Exportar leads a CSV</button><button class="btn danger" onclick="T.S.wipe()">Borrar todo</button></div></section>';
  }
};

T.S = {
  set: function (f, v, isNum) { T.state.settings[f] = isNum ? T.num(v) : v; T.save(); },
  routine: function (k, on) {
    var d = T.today(); T.state.routine = (function (r) { var o = {}; o[d] = r[d] || {}; return o; })(T.state.routine);
    T.state.routine[d][k] = on; T.save();
  },
  backup: function () { T.download('trato-copia-' + T.today() + '.json', JSON.stringify(T.state), 'application/json'); },
  restore: function (file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(String(r.result));
        if (!d || !Array.isArray(d.leads)) throw new Error('formato');
        if (!confirm('Esto reemplaza todo lo que hay ahora por la copia (' + d.leads.length + ' propiedades). ¿Seguir?')) return;
        T.state = Object.assign(T.defaults(), d); T.state.settings = Object.assign(T.defaults().settings, d.settings || {});
        T.saveNow().then(function () { T.go(); T.toast('Copia restaurada'); });
      } catch (e) { T.toast('Ese archivo no es una copia de Trato'); }
    };
    r.readAsText(file);
  },
  exportCsv: function () {
    var rows = [['Address', 'City', 'State', 'Zip', 'County', 'Owner', 'Phones', 'Email', 'Auction date', 'Est value', 'Mortgage', 'ARV', 'Repairs', 'Offer', 'Stage']];
    T.state.leads.forEach(function (l) {
      var a = l.analysis || {};
      rows.push([l.address, l.city, l.state, l.zip, l.county, l.owner, l.phones.map(function (p) { return p.n; }).join('; '), l.email, l.auctionDate, l.estValue, l.mortgage, a.arv || '', a.repairs || '', a.offer || '', T.stageName(l.stage)]);
    });
    T.download('leads-' + T.today() + '.csv', '﻿' + T.toCSV(rows), 'text/csv;charset=utf-8');
  },
  wipe: function () {
    if (!confirm('¿Borrar todas las propiedades, compradores y ajustes de este navegador?')) return;
    T.state = T.defaults(); T.saveNow().then(function () { T.go(); });
  },
  /* Los números de la casa que se analiza en el entrenamiento, sin datos de ninguna persona. */
  sample: function () {
    var d = new Date(); d.setDate(d.getDate() + 34);
    var iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    var l = T.newLead({
      address: 'Ejemplo Del Video', city: 'Lancaster', state: 'TX', zip: '75146', county: 'Dallas', beds: 3, baths: 2, sqft: 1766, year: 1962,
      mortgage: 54628, auctionDate: iso, source: 'Ejemplo', owner: ''
    });
    l.analysis = { comps: [], method: 'sqft', cond: 'major', costSqft: 35, extras: 0, fee: 15000, sellPct: 10, arvManual: 266000 };
    T.state.leads.unshift(l); T.save(); location.hash = '#/analizar/' + l.id;
  }
};

T.NAV = [['inicio', 'Hoy'], ['buscar', 'Buscar leads'], ['leads', 'Leads'], ['analizar', 'Calculadora'], ['crm', 'CRM'], ['guiones', 'Guiones'], ['contrato', 'Contrato'], ['packet', 'PropPacket'], ['compradores', 'Compradores'], ['ajustes', 'Ajustes']];
T.go = function () {
  var parts = location.hash.replace(/^#\/?/, '').split('/'), name = T.views[parts[0]] ? parts[0] : 'inicio';
  document.getElementById('navlinks').innerHTML = T.NAV.map(function (n, i) {
    return (i === 1 || i === 5 || i === 9 ? '<div class="navsep"></div>' : '') + '<a href="#/' + n[0] + '"' + (n[0] === name ? ' class="on"' : '') + '>' + n[1] + '</a>';
  }).join('');
  var main = document.getElementById('main');
  if (T.ui.leadMap) { try { T.ui.leadMap.remove(); } catch (e) { /* ya no existe */ } T.ui.leadMap = null; }
  T.views[name].render(main, parts[1]);
  document.title = T.views[name].title + ' · Trato';
  if (T._lastView !== name + '/' + (parts[1] || '')) { main.scrollTop = 0; T._lastView = name + '/' + (parts[1] || ''); }
};
window.addEventListener('hashchange', function () { document.getElementById('modal').innerHTML = ''; T._afterModal = null; T.go(); });
window.addEventListener('keydown', function (e) { if (e.key === 'Escape') T.closeModal(); });
Promise.all([T.load(), T.estado()]).then(T.go);
