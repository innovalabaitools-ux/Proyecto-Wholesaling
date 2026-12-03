/* Trato — Leads: lista, mapa, importación de CSV, ficha de cada propiedad */
T.ui.leads = { q: '', stage: '', minEq: false, days: '', sel: {} };

T.auctionBadge = function (l) {
  var d = T.daysTo(l.auctionDate);
  if (d == null) return '<span class="muted">sin fecha</span>';
  if (d < 0) return '<span class="badge gray">pasó hace ' + (-d) + ' d</span>';
  var cls = d <= 14 ? 'red' : d <= 30 ? 'amber' : 'green';
  return '<span class="badge ' + cls + '">' + (d === 0 ? 'hoy' : 'en ' + d + ' d') + '</span> <span class="muted small">' + T.fdate(l.auctionDate) + '</span>';
};
T.equityBadge = function (l) {
  var e = T.equity(l);
  if (e == null) return '<span class="muted">—</span>';
  var min = T.state.settings.minEquity;
  return '<span class="badge ' + (e >= min ? 'green' : 'red') + '">' + Math.round(e) + '%</span>';
};

T.views.leads = {
  title: 'Leads',
  filtered: function () {
    var f = T.ui.leads, q = f.q.toLowerCase(), min = T.state.settings.minEquity;
    return T.state.leads.filter(function (l) {
      if (q && (T.fullAddr(l) + ' ' + l.owner + ' ' + l.county).toLowerCase().indexOf(q) < 0) return false;
      if (f.stage && l.stage !== f.stage) return false;
      if (f.minEq) { var e = T.equity(l); if (e == null || e < min) return false; }
      if (f.days) { var d = T.daysTo(l.auctionDate); if (d == null || d < 0 || d > parseInt(f.days, 10)) return false; }
      return true;
    }).sort(function (a, b) {
      var da = T.daysTo(a.auctionDate), db = T.daysTo(b.auctionDate);
      da = (da == null || da < 0) ? 99999 : da; db = (db == null || db < 0) ? 99999 : db;
      return da - db;
    });
  },
  render: function (root) {
    var f = T.ui.leads, s = T.state.settings;
    root.innerHTML =
      '<header class="top"><div><h1>Leads</h1><p class="sub">Propiedades con fecha de subasta. Las más urgentes van primero.</p></div>' +
      '<div class="actions"><a class="btn" href="#/buscar">Buscar leads</a><button class="btn" onclick="T.L.importOpen()">Importar lista (CSV)</button>' +
      '<button class="btn" onclick="T.L.scrubOpen()">PropScrub</button>' +
      '<button class="btn primary" onclick="T.L.create()">Nueva propiedad</button></div></header>' +
      '<div class="filters">' +
      '<input type="search" placeholder="Buscar dirección, dueño o condado" value="' + T.esc(f.q) + '" oninput="T.ui.leads.q=this.value;T.views.leads.table()">' +
      '<select onchange="T.ui.leads.stage=this.value;T.views.leads.table()"><option value="">Todas las etapas</option>' +
      T.STAGES.map(function (x) { return '<option value="' + x[0] + '"' + (f.stage === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      '<select onchange="T.ui.leads.days=this.value;T.views.leads.table()"><option value="">Cualquier fecha de subasta</option>' +
      [14, 30, 60, 90].map(function (n) { return '<option value="' + n + '"' + (String(f.days) === String(n) ? ' selected' : '') + '>Subasta en ' + n + ' días o menos</option>'; }).join('') + '</select>' +
      '<label class="check"><input type="checkbox"' + (f.minEq ? ' checked' : '') + ' onchange="T.ui.leads.minEq=this.checked;T.views.leads.table()"> Solo con ' + s.minEquity + '% o más de equity</label>' +
      '</div>' +
      '<div class="split"><div id="leadTable"></div><div class="mapwrap"><div id="leadMap"></div>' +
      '<div class="maptools"><button class="btn small" onclick="T.L.geocodeAll()">Ubicar en el mapa las que faltan</button><span id="geoMsg" class="muted small"></span></div></div></div>';
    this.table();
    this.map();
  },
  table: function () {
    var el = document.getElementById('leadTable'); if (!el) return;
    var rows = this.filtered(), sel = T.ui.leads.sel;
    var nsel = Object.keys(sel).filter(function (k) { return sel[k]; }).length;
    if (!T.state.leads.length) {
      el.innerHTML = '<div class="empty"><h3>Todavía no hay propiedades</h3><p>Tráelas con <a href="#/buscar"><b>Buscar leads</b></a>, sube la lista del condado con <b>Importar lista (CSV)</b>, o agrega una dirección a mano.</p>' +
        '<p><button class="btn" onclick="T.S.sample()">Cargar el ejemplo del video</button></p></div>';
      return;
    }
    el.innerHTML = '<div class="tablebar"><span>' + rows.length + ' de ' + T.state.leads.length + ' propiedades</span>' +
      (nsel ? '<span class="bulk">' + nsel + ' seleccionadas · <select onchange="T.L.bulkStage(this.value);this.value=\'\'"><option value="">Mover a…</option>' +
        T.STAGES.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select> ' +
        '<button class="btn small" onclick="T.X.skipBulk()">Buscar teléfonos</button> <button class="btn small danger" onclick="T.L.bulkDelete()">Eliminar</button></span>' : '') + '</div>' +
      '<div class="tscroll"><table class="grid"><thead><tr><th><input type="checkbox" onchange="T.L.selAll(this.checked)"></th><th>Propiedad</th><th>Dueño</th><th>Subasta</th><th>Equity</th><th>Etapa</th><th></th></tr></thead><tbody>' +
      rows.map(function (l) {
        var good = l.phones.filter(function (p) { return p.status !== 'malo' && p.status !== 'dnc'; }).length;
        return '<tr onclick="T.L.open(\'' + l.id + '\')"><td onclick="event.stopPropagation()"><input type="checkbox"' + (sel[l.id] ? ' checked' : '') + ' onchange="T.ui.leads.sel[\'' + l.id + '\']=this.checked;T.views.leads.table()"></td>' +
          '<td><b>' + T.esc(l.address || (l.legal ? 'Sin dirección (solo descripción legal)' : 'Sin dirección')) + '</b><div class="muted small">' + T.esc([l.city, l.state, l.zip].filter(Boolean).join(', ')) + '</div></td>' +
          '<td>' + T.esc(l.owner || '—') + '<div class="muted small">' + (good ? good + ' tel.' : '<span class="warn">sin teléfono</span>') + '</div></td>' +
          '<td>' + T.auctionBadge(l) + '</td><td>' + T.equityBadge(l) + '</td>' +
          '<td><span class="stage s-' + l.stage + '">' + T.stageName(l.stage) + '</span></td>' +
          '<td onclick="event.stopPropagation()"><a class="btn small" href="#/analizar/' + l.id + '">' + (l.analysis ? 'Ver números' : 'Analizar') + '</a></td></tr>';
      }).join('') + '</tbody></table></div>';
  },
  map: function () {
    var el = document.getElementById('leadMap'); if (!el) return;
    if (!window.L) { el.innerHTML = '<div class="empty small">El mapa necesita internet.</div>'; return; }
    var map = L.map(el).setView([39.5, -96], 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
    var pts = [];
    this.filtered().forEach(function (l) {
      if (l.lat == null) return;
      var d = T.daysTo(l.auctionDate), color = d == null || d < 0 ? '#7a8580' : d <= 14 ? '#b3261e' : d <= 30 ? '#b7791f' : '#1f6f4a';
      L.circleMarker([l.lat, l.lng], { radius: 8, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).addTo(map)
        .bindTooltip(l.address).on('click', function () { T.L.open(l.id); });
      pts.push([l.lat, l.lng]);
    });
    if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 14 });
    T.ui.leadMap = map;
  }
};

/* ---------- acciones ---------- */
T.L = {
  create: function () {
    var l = T.newLead({ source: 'A mano' });
    T.state.leads.unshift(l); T.save(); T.L.open(l.id);
  },
  selAll: function (on) {
    T.ui.leads.sel = {};
    if (on) T.views.leads.filtered().forEach(function (l) { T.ui.leads.sel[l.id] = true; });
    T.views.leads.table();
  },
  selected: function () { return T.state.leads.filter(function (l) { return T.ui.leads.sel[l.id]; }); },
  bulkStage: function (st) {
    if (!st) return;
    T.L.selected().forEach(function (l) { l.stage = st; });
    T.ui.leads.sel = {}; T.save(); T.views.leads.table(); T.toast('Movidas a ' + T.stageName(st));
  },
  bulkDelete: function () {
    var n = T.L.selected().length;
    if (!confirm('¿Eliminar ' + n + ' propiedades? No se puede deshacer.')) return;
    T.state.leads = T.state.leads.filter(function (l) { return !T.ui.leads.sel[l.id]; });
    T.ui.leads.sel = {}; T.save(); T.go();
  },
  set: function (id, field, value) {
    var l = T.lead(id); if (!l) return;
    l[field] = value;
    if (field === 'address' || field === 'city' || field === 'zip') { l.lat = null; l.lng = null; }
    T.save();
  },
  open: function (id) {
    var l = T.lead(id); if (!l) return;
    var a = encodeURIComponent(T.fullAddr(l));
    var fld = function (label, field, type, extra) {
      var wide = /span2/.test(extra || ''); extra = (extra || '').replace('class="span2"', '');
      return '<label class="f' + (wide ? ' span2' : '') + '"><span>' + label + '</span><input type="' + (type || 'text') + '" value="' + T.esc(l[field]) + '" ' + extra +
        ' oninput="T.L.set(\'' + id + '\',\'' + field + '\',this.value)"></label>';
    };
    var lt = T.localTime(l.state);
    var e = T.equity(l);
    T.modal(
      '<h2>' + T.esc(l.address || 'Nueva propiedad') + '</h2>' +
      '<div class="row gap wrap mb"><select class="stagesel" onchange="T.L.set(\'' + id + '\',\'stage\',this.value)">' +
      T.STAGES.map(function (x) { return '<option value="' + x[0] + '"' + (l.stage === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      '<a class="btn small primary" href="#/analizar/' + id + '" onclick="T.closeModal()">Calcular oferta</a>' +
      '<a class="btn small" href="#/guiones/' + id + '" onclick="T.closeModal()">Guion</a>' +
      '<a class="btn small" href="#/contrato/' + id + '" onclick="T.closeModal()">Contrato</a>' +
      '<a class="btn small" href="#/packet/' + id + '" onclick="T.closeModal()">PropPacket</a></div>' +

      '<h4>Propiedad</h4><div class="fgrid">' +
      fld('Dirección', 'address', 'text', 'class="span2" placeholder="927 Main St"') + fld('Ciudad', 'city') + fld('Estado', 'state', 'text', 'maxlength="2" placeholder="TX"') +
      fld('Zip', 'zip') + fld('Condado', 'county') + fld('Habitaciones', 'beds', 'number') + fld('Baños', 'baths', 'number') +
      fld('Pies²', 'sqft', 'number') + fld('Año', 'year', 'number') +
      '<label class="f"><span>Tipo de lead</span><select onchange="T.L.set(\'' + id + '\',\'type\',this.value)">' +
      T.LEAD_TYPES.map(function (t) { return '<option' + (l.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label></div>' +
      (l.address ? '<div class="links">Abrir en: <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + a + '">Google Maps y Street View</a>' +
        '<a target="_blank" rel="noopener" href="https://www.zillow.com/homes/' + a + '_rb/">Zillow</a>' +
        '<a target="_blank" rel="noopener" href="https://www.redfin.com/">Redfin</a></div>' : '') +
      '<label class="f mt"><span>Descripción legal (si el condado no da la dirección)</span><textarea rows="2" oninput="T.L.set(\'' + id + '\',\'legal\',this.value)">' + T.esc(l.legal) + '</textarea></label>' +
      (l.legal && !l.address ? '<button class="btn small" onclick="T.L.legalPrompt(\'' + id + '\')">Copiar pregunta para la IA (convertir en dirección)</button>' : '') +

      '<h4>Subasta y deuda</h4><div class="fgrid">' +
      fld('Aviso registrado', 'noticeDate', 'date') + fld('Fecha de subasta', 'auctionDate', 'date') +
      fld('Valor estimado ($)', 'estValue', 'number') + fld('Saldo de hipoteca ($)', 'mortgage', 'number') + '</div>' +
      '<p class="hint">' + (e == null ? 'Con valor estimado y saldo de hipoteca te digo cuánto de la casa es del dueño.' :
        'El dueño tiene cerca de <b>' + Math.round(e) + '%</b> de equity. ' + (e >= T.state.settings.minEquity ? 'Sirve para negociar.' : 'Con menos de ' + T.state.settings.minEquity + '% casi nunca hay trato.')) + '</p>' +

      '<h4>Dueño</h4><div class="fgrid">' + fld('Nombre', 'owner', 'text', 'class="span2"') + fld('Correo', 'email', 'email', 'class="span2"') + '</div>' +
      T.G.ficha(l) + '<div id="phones"></div>' +
      (T.ui.api.servidor && T.ui.api.llave ? '<button class="btn small primary" onclick="T.X.skip(\'' + id + '\')">' + (l.skipped ? 'Volver a buscar teléfonos' : 'Buscar teléfonos del dueño') + (T.ui.api.prueba ? ' (prueba)' : ' (≈ ' + T.usd(T.state.settings.priceSkip) + ')') + '</button>' : '<p class="hint">Para buscar los teléfonos automáticamente, conecta los datos en <a href="#/ajustes" onclick="T.closeModal()">Ajustes</a>.</p>') +
      (lt ? '<p class="hint">Allá son las <b>' + lt.text + '</b>. ' + (lt.ok ? 'Buena hora para llamar (8 a. m. a 9 p. m.).' : '<span class="warn">Fuera del horario de 8 a. m. a 9 p. m.: no llames ni escribas ahora.</span>') + '</p>' : '') +
      (l.address ? '<div class="links">Buscar teléfono gratis: <button class="linkbtn" onclick="T.G.fonos(\'' + id + '\')">TruePeopleSearch</button>' +
        '<a target="_blank" rel="noopener" href="https://www.cyberbackgroundchecks.com/">CyberBackgroundChecks</a>' +
        '<button class="linkbtn" onclick="T.copy(' + T.esc(JSON.stringify(T.fullAddr(l))) + ')">Copiar dirección</button></div><textarea rows="2" style="width:100%" placeholder="Pega aquí lo que copies de esa página: Trato saca los teléfonos" onpaste="var e=this;setTimeout(function(){T.G.pegarFonos(\'' + id + '\',e.value);e.value=\'\'},0)"></textarea>' : '') +

      '<h4>Seguimiento</h4><div class="fgrid">' + fld('Próximo contacto', 'followUp', 'date') + '</div>' +
      '<div class="row gap"><input id="noteTxt" placeholder="Qué pasó en la llamada…" class="grow" onkeydown="if(event.key===\'Enter\')T.L.note(\'' + id + '\')"><button class="btn" onclick="T.L.note(\'' + id + '\')">Guardar nota</button></div>' +
      '<div id="notes"></div>' +
      '<div class="row between mt"><span class="muted small">Origen: ' + T.esc(l.source || '—') + ' · creada ' + T.fdate(l.createdAt) + '</span>' +
      '<button class="btn small danger" onclick="T.L.remove(\'' + id + '\')">Eliminar propiedad</button></div>', true);
    T._afterModal = function () { T.go(); };
    T.L.phones(id); T.L.notes(id);
  },
  phones: function (id) {
    var l = T.lead(id), el = document.getElementById('phones'); if (!el) return;
    var ST = [['', 'Sin probar'], ['bueno', 'Es el dueño'], ['nocontesta', 'No contesta'], ['malo', 'Número equivocado'], ['dnc', 'No llamar (DNC)']];
    el.innerHTML = l.phones.map(function (p, i) {
      return '<div class="phone ' + (p.status || '') + '"><a href="tel:+1' + p.n + '">' + T.fphone(p.n) + '</a>' +
        '<select onchange="T.L.phoneStatus(\'' + id + '\',' + i + ',this.value)">' +
        ST.map(function (s) { return '<option value="' + s[0] + '"' + ((p.status || '') === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select>' +
        '<button class="linkbtn" onclick="T.copy(\'' + p.n + '\')">Copiar</button><button class="linkbtn" onclick="T.L.phoneDel(\'' + id + '\',' + i + ')">Quitar</button></div>';
    }).join('') +
      '<div class="row gap"><input id="newPhone" placeholder="Agregar teléfono (10 dígitos)" onkeydown="if(event.key===\'Enter\')T.L.phoneAdd(\'' + id + '\')"><button class="btn" onclick="T.L.phoneAdd(\'' + id + '\')">Agregar</button></div>';
  },
  phoneAdd: function (id) {
    var l = T.lead(id), n = T.cleanPhone(document.getElementById('newPhone').value);
    if (!n) return T.toast('Ese número no es válido en EE. UU.');
    if (l.phones.some(function (p) { return p.n === n; })) return T.toast('Ya estaba');
    l.phones.push({ n: n, status: '' }); T.save(); T.L.phones(id);
  },
  phoneStatus: function (id, i, st) { T.lead(id).phones[i].status = st; T.save(); T.L.phones(id); },
  phoneDel: function (id, i) { T.lead(id).phones.splice(i, 1); T.save(); T.L.phones(id); },
  note: function (id) {
    var inp = document.getElementById('noteTxt'), l = T.lead(id);
    if (!inp.value.trim()) return;
    T.addNote(l, inp.value.trim()); inp.value = '';
    if (l.stage === 'nuevo') l.stage = 'contactando';
    T.save(); T.L.notes(id);
  },
  notes: function (id) {
    var el = document.getElementById('notes'); if (!el) return;
    el.innerHTML = T.lead(id).notes.map(function (n) {
      return '<div class="note"><span class="muted small">' + T.fdate(n.t.slice(0, 10)) + '</span> ' + T.esc(n.text) + '</div>';
    }).join('');
  },
  remove: function (id) {
    if (!confirm('¿Eliminar esta propiedad?')) return;
    T.state.leads = T.state.leads.filter(function (l) { return l.id !== id; });
    T.save(); T.closeModal();
  },
  legalPrompt: function (id) {
    var l = T.lead(id);
    T.copy('What is the street address for this property? Legal description: "' + l.legal + '"' + (l.county ? ' — ' + l.county + ' County' : '') + (l.state ? ', ' + l.state : '') +
      '. Check the county appraisal district records and answer with the full address only (street, city, state, zip).');
  },

  /* ----- PropScrub ----- */
  scrubOpen: function () {
    var r = T.scrub(false);
    T.modal('<h2>PropScrub</h2><p>Limpia la lista antes de llamar: une propiedades repetidas, quita teléfonos inválidos o duplicados y deja las direcciones con el mismo formato.</p>' +
      '<ul class="plain"><li><b>' + r.dup + '</b> propiedades repetidas</li><li><b>' + r.phonesFixed + '</b> teléfonos inválidos o repetidos</li><li><b>' + r.addrFixed + '</b> direcciones por estandarizar</li></ul>' +
      '<div class="row gap"><button class="btn primary" onclick="var r=T.scrub(true);T.closeModal();T.go();T.toast(\'Lista limpia\')">Limpiar ahora</button><button class="btn" onclick="T.closeModal()">Cancelar</button></div>');
  },

  /* ----- importar CSV ----- */
  FIELDS: [
    ['address', 'Dirección', ['property address', 'site address', 'situs address', 'street address', 'address', 'situs', 'street', 'direccion', 'dirección']],
    ['city', 'Ciudad', ['property city', 'site city', 'city', 'ciudad']],
    ['state', 'Estado', ['property state', 'site state', 'state', 'estado']],
    ['zip', 'Zip', ['property zip', 'zip code', 'zipcode', 'postal', 'zip']],
    ['county', 'Condado', ['county', 'condado']],
    ['owner', 'Dueño', ['owner name', 'owner', 'grantor', 'mortgagor', 'borrower', 'defendant', 'propietario', 'dueño', 'name']],
    ['phone', 'Teléfono(s)', ['phone', 'tel', 'mobile', 'cell', 'wireless', 'landline']],
    ['email', 'Correo', ['email', 'e-mail', 'correo']],
    ['auctionDate', 'Fecha de subasta', ['sale date', 'auction date', 'auction', 'saledate', 'fecha subasta', 'subasta']],
    ['noticeDate', 'Aviso registrado', ['recorded date', 'record date', 'recorded', 'filing date', 'file date', 'notice date']],
    ['legal', 'Descripción legal', ['legal description', 'legal']],
    ['estValue', 'Valor estimado', ['estimated value', 'market value', 'est value', 'avm', 'value', 'valor']],
    ['mortgage', 'Saldo de hipoteca', ['mortgage balance', 'loan balance', 'open lien', 'mortgage', 'balance', 'hipoteca']],
    ['sqft', 'Pies²', ['square feet', 'living area', 'building sqft', 'sq ft', 'sqft']],
    ['beds', 'Habitaciones', ['bedrooms', 'beds', 'bed']],
    ['baths', 'Baños', ['bathrooms', 'baths', 'bath']],
    ['year', 'Año', ['year built', 'yr built']]
  ],
  importOpen: function () {
    T.modal('<h2>Importar lista</h2><p>Sube el archivo CSV que bajaste del condado (o el que te armó tu agente de IA). También sirve pegar las filas copiadas de Excel.</p>' +
      '<input type="file" accept=".csv,.txt,.tsv" onchange="T.L.importFile(this.files[0])">' +
      '<textarea id="pasteCsv" rows="5" class="mt" placeholder="…o pega aquí las filas, con la fila de títulos primero"></textarea>' +
      '<div class="row gap mt"><button class="btn primary" onclick="T.L.importText(document.getElementById(\'pasteCsv\').value,\'Pegado\')">Continuar</button></div>');
  },
  importFile: function (file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () { T.L.importText(String(r.result), file.name); };
    r.readAsText(file);
  },
  importText: function (text, name) {
    var rows = T.parseCSV(text || '');
    if (rows.length < 2) return T.toast('No encontré filas para importar');
    var head = rows[0].map(function (h) { return String(h).trim(); });
    var map = {}, used = {};
    T.L.FIELDS.forEach(function (f) {
      if (f[0] === 'phone') return;
      for (var s = 0; s < f[2].length && map[f[0]] == null; s++) {
        for (var i = 0; i < head.length; i++) {
          var h = head[i].toLowerCase();
          if (!used[i] && (h === f[2][s] || h.indexOf(f[2][s]) >= 0) && !/phone|tel|mail/.test(f[0] === 'email' ? '' : h.replace(f[2][s], '')) ) {
            if ((f[0] === 'address' || f[0] === 'city' || f[0] === 'state' || f[0] === 'zip') && /mail|owner/.test(h)) continue;
            map[f[0]] = i; used[i] = 1; break;
          }
        }
      }
    });
    var phoneCols = [];
    head.forEach(function (h, i) { if (!used[i] && /phone|tel|mobile|cell|wireless|landline/i.test(h)) phoneCols.push(i); });
    T.ui.imp = { rows: rows.slice(1), head: head, map: map, phoneCols: phoneCols, name: name };
    T.L.importMap();
  },
  importMap: function () {
    var im = T.ui.imp;
    var opts = function (cur) {
      return '<option value="">— no está en el archivo —</option>' + im.head.map(function (h, i) {
        return '<option value="' + i + '"' + (cur === i ? ' selected' : '') + '>' + T.esc(h || 'Columna ' + (i + 1)) + '</option>';
      }).join('');
    };
    T.modal('<h2>Revisa las columnas</h2><p>' + im.rows.length + ' filas en <b>' + T.esc(im.name) + '</b>. Emparejé las columnas que reconocí; corrige las que no.</p>' +
      '<div class="fgrid">' + T.L.FIELDS.map(function (f) {
        if (f[0] === 'phone') return '<label class="f"><span>Teléfono(s)</span><input disabled value="' + (im.phoneCols.length ? im.phoneCols.length + ' columna(s) detectadas' : 'ninguna') + '"></label>';
        return '<label class="f"><span>' + f[1] + '</span><select onchange="T.ui.imp.map[\'' + f[0] + '\']=this.value===\'\'?null:+this.value">' + opts(im.map[f[0]]) + '</select></label>';
      }).join('') + '</div>' +
      '<div class="fgrid mt"><label class="f"><span>Condado (si es el mismo para toda la lista)</span><input id="impCounty" placeholder="Dallas"></label>' +
      '<label class="f"><span>Estado (si falta en el archivo)</span><input id="impState" maxlength="2" placeholder="TX"></label>' +
      '<label class="f"><span>Tipo de lead</span><select id="impType">' + T.LEAD_TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="row gap mt"><button class="btn primary" onclick="T.L.importRun()">Importar ' + im.rows.length + ' filas</button><button class="btn" onclick="T.closeModal()">Cancelar</button></div>', true);
  },
  importRun: function () {
    var im = T.ui.imp, m = im.map, county = document.getElementById('impCounty').value.trim(),
      st = document.getElementById('impState').value.trim().toUpperCase(), type = document.getElementById('impType').value;
    var get = function (r, f) { return m[f] == null ? '' : String(r[m[f]] == null ? '' : r[m[f]]).trim(); };
    var existing = {}, added = 0, skipped = 0;
    T.state.leads.forEach(function (l) { if (l.address) existing[T.normAddr(l.address) + '|' + l.zip] = 1; });
    im.rows.forEach(function (r) {
      var o = { address: get(r, 'address'), city: get(r, 'city'), state: get(r, 'state').toUpperCase() || st, zip: get(r, 'zip').slice(0, 5) };
      var sp = T.splitAddress(o.address);
      if (sp && !o.city) { o.address = sp.address; o.city = sp.city; o.state = sp.state || o.state; o.zip = sp.zip || o.zip; }
      var legal = get(r, 'legal');
      if (!o.address && !legal) { skipped++; return; }
      var key = T.normAddr(o.address) + '|' + o.zip;
      if (o.address && existing[key]) { skipped++; return; }
      existing[key] = 1;
      var phones = [], seen = {};
      im.phoneCols.forEach(function (c) {
        String(r[c] || '').split(/[;|\/]|,(?=\s*\(?\d)/).forEach(function (p) {
          var n = T.cleanPhone(p); if (n && !seen[n]) { seen[n] = 1; phones.push({ n: n, status: '' }); }
        });
      });
      T.state.leads.push(T.newLead(Object.assign(o, {
        address: T.titleCase(T.normAddr(o.address)), county: get(r, 'county') || county, owner: T.titleCase(get(r, 'owner')), email: get(r, 'email'),
        auctionDate: T.parseDate(get(r, 'auctionDate')), noticeDate: T.parseDate(get(r, 'noticeDate')), legal: legal,
        estValue: T.has(get(r, 'estValue')) ? T.num(get(r, 'estValue')) : '', mortgage: T.has(get(r, 'mortgage')) ? T.num(get(r, 'mortgage')) : '',
        sqft: T.has(get(r, 'sqft')) ? T.num(get(r, 'sqft')) : '', beds: get(r, 'beds'), baths: get(r, 'baths'), year: get(r, 'year'),
        phones: phones, type: type, source: im.name
      })));
      added++;
    });
    T.save(); T.closeModal(); T.go();
    T.toast(added + ' importadas' + (skipped ? ' · ' + skipped + ' omitidas (repetidas o vacías)' : ''));
  },

  /* ----- ubicar en el mapa (OpenStreetMap, 1 consulta por segundo) ----- */
  geocodeAll: function () {
    var list = T.state.leads.filter(function (l) { return l.lat == null && l.address && (l.city || l.zip); });
    var msg = document.getElementById('geoMsg');
    if (!list.length) { if (msg) msg.textContent = 'No falta ninguna.'; return; }
    if (T._geoBusy) return; T._geoBusy = true;
    var i = 0, ok = 0;
    var next = function () {
      var m2 = document.getElementById('geoMsg');
      if (i >= list.length || !m2) { T._geoBusy = false; T.save(); if (m2) { T.go(); T.toast(ok + ' ubicadas en el mapa'); } return; }
      var l = list[i++];
      m2.textContent = 'Ubicando ' + i + ' de ' + list.length + '…';
      fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=' + encodeURIComponent(T.fullAddr(l)))
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j[0]) { l.lat = parseFloat(j[0].lat); l.lng = parseFloat(j[0].lon); ok++; } })
        .catch(function () { /* sin conexión: se salta */ })
        .then(function () { setTimeout(next, 1100); });
    };
    next();
  }
};
