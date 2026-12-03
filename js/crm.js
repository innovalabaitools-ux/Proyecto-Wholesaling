/* Trato — CRM (tablero por etapas) y compradores en efectivo */
T.views.crm = {
  title: 'CRM',
  render: function (root) {
    root.innerHTML = '<header class="top"><div><h1>CRM</h1><p class="sub">Arrastra cada propiedad a la etapa en la que va. Haz clic para abrirla.</p></div></header>' +
      '<div class="kanban">' + T.STAGES.map(function (st) {
        var list = T.state.leads.filter(function (l) { return l.stage === st[0]; }).sort(function (a, b) {
          var da = T.daysTo(a.auctionDate), db = T.daysTo(b.auctionDate);
          return ((da == null || da < 0) ? 99999 : da) - ((db == null || db < 0) ? 99999 : db);
        });
        return '<div class="col" ondragover="event.preventDefault();this.classList.add(\'over\')" ondragleave="this.classList.remove(\'over\')" ondrop="T.K.drop(event,\'' + st[0] + '\')">' +
          '<div class="colhead s-' + st[0] + '"><b>' + st[1] + '</b><span>' + list.length + '</span></div>' +
          list.map(function (l) {
            var fu = T.daysTo(l.followUp);
            return '<div class="kcard" draggable="true" ondragstart="event.dataTransfer.setData(\'text/plain\',\'' + l.id + '\')" onclick="T.L.open(\'' + l.id + '\')">' +
              '<b>' + T.esc(l.address || 'Sin dirección') + '</b><div class="muted small">' + T.esc(l.owner || [l.city, l.state].filter(Boolean).join(', ')) + '</div>' +
              '<div class="krow">' + (l.auctionDate ? T.auctionBadge(l).split(' <span')[0] : '') +
              (fu != null ? '<span class="badge ' + (fu <= 0 ? 'red' : 'gray') + '">' + (fu < 0 ? 'seguimiento atrasado' : fu === 0 ? 'seguimiento hoy' : 'seguir en ' + fu + ' d') + '</span>' : '') +
              (l.analysis && l.analysis.offer > 0 ? '<span class="badge gray">' + T.money(l.analysis.offer) + '</span>' : '') + '</div></div>';
          }).join('') + '</div>';
      }).join('') + '</div>';
  }
};
T.K = {
  drop: function (ev, stage) {
    ev.preventDefault();
    var l = T.lead(ev.dataTransfer.getData('text/plain')); if (!l) return;
    l.stage = stage; T.save(); T.go();
  }
};

/* ---------- compradores ---------- */
T.views.compradores = {
  title: 'Compradores',
  render: function (root) {
    var deals = T.state.leads.filter(function (l) { return l.stage === 'contrato' || l.stage === 'comprador'; });
    var f = T.ui.buyerDeal ? T.lead(T.ui.buyerDeal) : null;
    var list = T.state.buyers.slice();
    if (f) list.forEach(function (b) { b._m = T.B.match(b, f); });
    if (f) list.sort(function (a, b) { return b._m - a._m; });
    root.innerHTML = '<header class="top"><div><h1>Compradores en efectivo</h1><p class="sub">Inversionistas que compran y remodelan cerca de tus propiedades. Uno bueno sirve para muchos tratos.</p></div>' +
      '<div class="actions">' + (T.G.hay() ? '<button class="btn" onclick="T.G.compradores()">Compradores gratis (Florida)</button>' : '') + (T.ui.api.servidor && T.ui.api.llave ? '<button class="btn" onclick="T.X.buyersOpen()">Buscar compradores en un zip</button>' : '') + '<button class="btn" onclick="T.B.importOpen()">Importar (CSV)</button><button class="btn primary" onclick="T.B.edit()">Nuevo comprador</button></div></header>' +
      '<div class="card howto"><b>Dónde encontrarlos</b><ol><li>En el zip de tu propiedad, busca casas <b>vendidas de contado</b> y <b>revendidas ya remodeladas</b> en los últimos meses (Zillow o Redfin, filtro de vendidas).</li>' +
      '<li>El comprador aparece en el registro del condado (escritura). Suele ser una LLC: búscala en el registro de empresas del estado para ver quién la maneja.</li>' +
      '<li>Guárdalo aquí con los zip donde compra. La próxima vez ya lo tienes.</li></ol></div>' +
      (deals.length ? '<div class="filters"><select onchange="T.ui.buyerDeal=this.value;T.go()"><option value="">Ordenar por cercanía a un trato…</option>' +
        deals.map(function (l) { return '<option value="' + l.id + '"' + (T.ui.buyerDeal === l.id ? ' selected' : '') + '>' + T.esc(l.address) + ' (' + T.esc(l.zip) + ')</option>'; }).join('') + '</select></div>' : '') +
      (list.length ? '<div class="tscroll"><table class="grid"><thead><tr><th>Comprador</th><th>Contacto</th><th>Zips donde compra</th><th>Compras</th><th>Qué busca</th>' + (f ? '<th>Coincide</th>' : '') + '<th></th></tr></thead><tbody>' +
        list.map(function (b) {
          return '<tr onclick="T.B.edit(\'' + b.id + '\')"><td><b>' + T.esc(b.name || '—') + '</b><div class="muted small">' + T.esc(b.company) + '</div></td>' +
            '<td>' + (b.phone ? '<a href="tel:+1' + T.cleanPhone(b.phone) + '" onclick="event.stopPropagation()">' + T.fphone(T.cleanPhone(b.phone) || b.phone) + '</a>' : '') + '<div class="muted small">' + T.esc(b.email) + '</div></td>' +
            '<td>' + T.esc(b.zips) + '</td><td class="num">' + T.esc(b.purchases) + '</td><td>' + T.esc(b.wants) + '</td>' +
            (f ? '<td>' + (b._m === 2 ? '<span class="badge green">mismo zip</span>' : b._m === 1 ? '<span class="badge amber">misma ciudad</span>' : '') + '</td>' : '') +
            '<td onclick="event.stopPropagation()">' + (f && f.packet ? '<button class="btn small" onclick="T.B.pitch(\'' + b.id + '\',\'' + f.id + '\')">Mensaje</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty"><h3>Sin compradores todavía</h3><p>Agrégalos a medida que los vas encontrando.</p></div>');
  }
};
T.B = {
  match: function (b, l) {
    var zips = String(b.zips || '').split(/[\s,;]+/);
    if (l.zip && zips.indexOf(String(l.zip)) >= 0) return 2;
    if (l.city && String(b.city || '').toLowerCase() === String(l.city).toLowerCase()) return 1;
    return 0;
  },
  edit: function (id) {
    var b = id ? T.state.buyers.filter(function (x) { return x.id === id; })[0] : null;
    if (!b) { b = { id: T.id(), name: '', company: '', phone: '', email: '', city: '', zips: '', purchases: '', wants: 'Remodelar y revender', notes: '' }; T.state.buyers.unshift(b); T.save(); }
    var fld = function (label, f, cls) {
      return '<label class="f ' + (cls || '') + '"><span>' + label + '</span><input value="' + T.esc(b[f]) + '" oninput="T.B.set(\'' + b.id + '\',\'' + f + '\',this.value)"></label>';
    };
    T.modal('<h2>Comprador</h2><div class="fgrid">' + fld('Nombre', 'name') + fld('Empresa (LLC)', 'company') + fld('Teléfono', 'phone') + fld('Correo', 'email') +
      fld('Ciudad', 'city') + fld('Zips donde compra (separados por coma)', 'zips') + fld('Compras recientes', 'purchases') + fld('Qué busca', 'wants') + '</div>' +
      '<label class="f mt"><span>Notas</span><textarea rows="3" oninput="T.B.set(\'' + b.id + '\',\'notes\',this.value)">' + T.esc(b.notes) + '</textarea></label>' +
      '<div class="row between mt"><button class="btn primary" onclick="T.closeModal()">Listo</button><button class="btn small danger" onclick="T.B.remove(\'' + b.id + '\')">Eliminar</button></div>');
    T._afterModal = function () { T.go(); };
  },
  set: function (id, f, v) { T.state.buyers.filter(function (x) { return x.id === id; })[0][f] = v; T.save(); },
  remove: function (id) {
    if (!confirm('¿Eliminar este comprador?')) return;
    T.state.buyers = T.state.buyers.filter(function (x) { return x.id !== id; }); T.save(); T.closeModal();
  },
  pitch: function (bid, lid) {
    var l = T.lead(lid), s = T.state.settings, p = l.packet || {};
    T.copy('Hi' + (function (b) { return b && b.name ? ' ' + b.name.split(' ')[0] : ''; })(T.state.buyers.filter(function (x) { return x.id === bid; })[0]) +
      ', this is ' + (s.myName || '[your name]') + '. I have an off-market property under contract in ' + (l.city || 'your area') + ' ' + (l.zip || '') +
      ' — ' + [l.beds && l.beds + ' bd', l.baths && l.baths + ' ba', l.sqft && l.sqft + ' sqft'].filter(Boolean).join(', ') +
      (p.price ? ', asking ' + T.money(p.price) : '') + (l.analysis && l.analysis.arv ? ', ARV ' + T.money(l.analysis.arv) : '') + '. Can I send you the details?');
  },
  importOpen: function () {
    T.modal('<h2>Importar compradores</h2><p>Columnas que reconozco: name, company, phone, email, city, zips, purchases.</p>' +
      '<input type="file" accept=".csv,.txt" onchange="T.B.importFile(this.files[0])">');
  },
  importFile: function (file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      var rows = T.parseCSV(String(r.result)); if (rows.length < 2) return T.toast('Archivo vacío');
      var head = rows[0].map(function (h) { return h.toLowerCase().trim(); }), n = 0;
      var col = function (names) { for (var i = 0; i < head.length; i++) for (var j = 0; j < names.length; j++) if (head[i].indexOf(names[j]) >= 0) return i; return -1; };
      var ix = { name: col(['name', 'nombre']), company: col(['company', 'llc', 'empresa']), phone: col(['phone', 'tel']), email: col(['mail']), city: col(['city', 'ciudad']), zips: col(['zip']), purchases: col(['purchase', 'compras']) };
      rows.slice(1).forEach(function (row) {
        var b = { id: T.id(), wants: '', notes: '' };
        Object.keys(ix).forEach(function (k) { b[k] = ix[k] >= 0 ? String(row[ix[k]] || '').trim() : ''; });
        if (b.name || b.company || b.phone) { T.state.buyers.push(b); n++; }
      });
      T.save(); T.closeModal(); T.go(); T.toast(n + ' compradores importados');
    };
    r.readAsText(file);
  }
};
