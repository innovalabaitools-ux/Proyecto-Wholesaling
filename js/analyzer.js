/* Trato — Calculadora de oferta: comparables → ARV → reparaciones → oferta */
T.picker = function (root, title, sub, route, onlyWith) {
  var list = T.state.leads.filter(function (l) { return l.stage !== 'descartado' && (!onlyWith || onlyWith(l)); });
  root.innerHTML = '<header class="top"><div><h1>' + title + '</h1><p class="sub">' + sub + '</p></div></header>' +
    (list.length ? '<div class="pick">' + list.map(function (l) {
      return '<a href="#/' + route + '/' + l.id + '"><b>' + T.esc(l.address || 'Sin dirección') + '</b><span class="muted small">' +
        T.esc([l.city, l.state].filter(Boolean).join(', ')) + (l.analysis && l.analysis.offer ? ' · oferta ' + T.money(l.analysis.offer) : '') + '</span></a>';
    }).join('') + '</div>' : '<div class="empty"><h3>Primero necesitas una propiedad</h3><p><a class="btn primary" href="#/leads">Ir a Leads</a></p></div>');
};

T.CONDS = [['light', 'Arreglo liviano', 'pintura, pisos'], ['major', 'Remodelación', 'cocina y baños'], ['gut', 'Reconstruir por dentro', 'las peores casas']];

T.views.analizar = {
  title: 'Calculadora',
  render: function (root, id) {
    var l = T.lead(id);
    if (!l) return T.picker(root, 'Calculadora de oferta', 'Elige la propiedad que vas a analizar.', 'analizar');
    var s = T.state.settings;
    if (!l.analysis) l.analysis = { comps: [], method: 'sqft', cond: 'major', costSqft: s.rateMajor, extras: 0, fee: s.fee, sellPct: s.sellPct, arvManual: '' };
    var a = l.analysis;
    root.innerHTML =
      '<header class="top"><div><a class="back" href="#/leads">← Leads</a><h1>' + T.esc(l.address || 'Propiedad sin dirección') + '</h1>' +
      '<p class="sub">' + T.esc([l.city, l.state, l.zip].filter(Boolean).join(', ')) + '</p></div>' +
      '<div class="actions"><a class="btn" href="#/guiones/' + id + '">Guion con estos números</a><a class="btn" href="#/contrato/' + id + '">Contrato</a><a class="btn primary" href="#/packet/' + id + '">Crear PropPacket</a></div></header>' +
      '<div class="an"><div class="an-left">' +

      '<section class="card"><h3><span class="step">1</span> La casa</h3><div class="fgrid">' +
      this.inp(l, 'sqft', 'Pies²') + this.inp(l, 'beds', 'Habitaciones') + this.inp(l, 'baths', 'Baños') + this.inp(l, 'year', 'Año') +
      this.inp(l, 'mortgage', 'Saldo de hipoteca ($)') + this.inp(l, 'estValue', 'Valor estimado hoy ($)') + '</div></section>' +

      '<section class="card"><h3><span class="step">2</span> Comparables: cuánto valdría arreglada (ARV)</h3>' +
      '<p class="hint">Busca 3 o más casas parecidas, <b>ya remodeladas</b>, vendidas en el último año y a menos de media milla. Mira las fotos para confirmar que sí estén arregladas.</p>' +
      (l.address ? '<div class="links">Buscar vendidas cerca: <a target="_blank" rel="noopener" href="https://www.zillow.com/homes/recently_sold/' + encodeURIComponent(l.zip || l.city) + '_rb/">Zillow (vendidas)</a>' +
        '<a target="_blank" rel="noopener" href="https://www.redfin.com/zipcode/' + encodeURIComponent(l.zip) + '/filter/include=sold-1yr">Redfin (vendidas, 1 año)</a></div>' : '') +
      '<div id="comps"></div><div class="row gap wrap">' + (T.G.esFL(T.lead(id)) ? '<button class="btn small primary" onclick="T.G.comps(\'' + id + '\')">Traer comparables (gratis)</button>' : '') + (T.ui.api.servidor && T.ui.api.llave ? '<button class="btn small primary" onclick="T.X.comps(\'' + id + '\')">Traer comparables automáticas' + (T.ui.api.prueba ? ' (prueba)' : ' (≈ ' + T.usd(6 * T.state.settings.priceRecord) + ')') + '</button>' : '') + '<button class="btn small" onclick="T.A.addComp(\'' + id + '\')">Agregar comparable a mano</button></div>' +
      '<div class="row gap wrap mt"><label class="check"><input type="radio" name="m"' + (a.method === 'sqft' ? ' checked' : '') + ' onchange="T.A.set(\'' + id + '\',\'method\',\'sqft\')"> Por precio del pie² (más preciso)</label>' +
      '<label class="check"><input type="radio" name="m"' + (a.method === 'precio' ? ' checked' : '') + ' onchange="T.A.set(\'' + id + '\',\'method\',\'precio\')"> Promedio de precios</label>' +
      '<label class="f inline"><span>o escribe el ARV a mano</span><input type="number" value="' + T.esc(a.arvManual) + '" oninput="T.A.set(\'' + id + '\',\'arvManual\',this.value)"></label></div></section>' +

      '<section class="card"><h3><span class="step">3</span> Reparaciones</h3><div class="conds">' +
      T.CONDS.map(function (c) {
        return '<button class="cond' + (a.cond === c[0] ? ' on' : '') + '" onclick="T.A.cond(\'' + id + '\',\'' + c[0] + '\')"><b>' + c[1] + '</b><span>' + c[2] + '</span></button>';
      }).join('') + '</div><div class="fgrid mt">' +
      '<label class="f"><span>Costo por pie² ($)</span><input id="costSqft" type="number" value="' + T.esc(a.costSqft) + '" oninput="T.A.set(\'' + id + '\',\'costSqft\',this.value)"></label>' +
      '<label class="f"><span>Extras: techo, aire, cimientos ($)</span><input type="number" value="' + T.esc(a.extras) + '" oninput="T.A.set(\'' + id + '\',\'extras\',this.value)"></label></div></section>' +

      '<section class="card"><h3><span class="step">4</span> Tu comisión</h3><div class="fgrid">' +
      '<label class="f"><span>Cuánto quieres ganar ($)</span><input type="number" value="' + T.esc(a.fee) + '" oninput="T.A.set(\'' + id + '\',\'fee\',this.value)"></label>' +
      '<label class="f"><span>Costos de venta del inversionista (%)</span><input type="number" value="' + T.esc(a.sellPct) + '" oninput="T.A.set(\'' + id + '\',\'sellPct\',this.value)"></label></div></section>' +

      '</div><aside class="an-right"><div id="result"></div></aside></div>';
    T.A.comps(id); T.A.result(id);
  },
  inp: function (l, f, label) {
    return '<label class="f"><span>' + label + '</span><input type="number" value="' + T.esc(l[f]) + '" oninput="T.A.setLead(\'' + l.id + '\',\'' + f + '\',this.value)"></label>';
  }
};

T.A = {
  compute: function (l) {
    var a = l.analysis, sqft = T.num(l.sqft);
    var arvC = Calc.arv(a.comps.map(function (c) { return { price: T.num(c.price), sqft: T.num(c.sqft), use: c.use }; }), sqft, a.method);
    var arv = T.has(a.arvManual) ? T.num(a.arvManual) : arvC.arv;
    var repairs = Calc.repairs(sqft, T.num(a.costSqft), T.num(a.extras));
    var mx = Calc.max({ arv: arv, sellPct: T.num(a.sellPct), repairs: repairs, fee: T.num(a.fee) });
    var sel = Calc.seller(mx.offer, T.num(l.mortgage), T.num(l.estValue) || arv);
    a.arv = arv; a.repairs = repairs; a.investorPays = mx.investorPays; a.offer = mx.offer;
    return { arv: arv, arvC: arvC, repairs: repairs, mx: mx, sel: sel, sqft: sqft };
  },
  setLead: function (id, f, v) { T.lead(id)[f] = v; T.save(); T.A.result(id); T.A.compsFlags(id); },
  set: function (id, f, v) { T.lead(id).analysis[f] = v; T.save(); T.A.result(id); },
  cond: function (id, c) {
    var a = T.lead(id).analysis, s = T.state.settings;
    a.cond = c; a.costSqft = c === 'light' ? s.rateLight : c === 'gut' ? s.rateGut : s.rateMajor;
    T.save(); T.go();
  },
  addComp: function (id) {
    T.lead(id).analysis.comps.push({ address: '', price: '', sqft: '', sold: '', dist: '', use: true });
    T.save(); T.A.comps(id); T.A.result(id);
  },
  delComp: function (id, i) { T.lead(id).analysis.comps.splice(i, 1); T.save(); T.A.comps(id); T.A.result(id); },
  setComp: function (id, i, f, v) { T.lead(id).analysis.comps[i][f] = v; T.save(); T.A.result(id); T.A.compsFlags(id); },
  flags: function (l, c) {
    var out = [], sq = T.num(l.sqft), csq = T.num(c.sqft);
    if (sq && csq && Math.abs(csq - sq) / sq > 0.2) out.push('tamaño muy distinto');
    var d = T.daysTo(c.sold); if (d != null && d < -365) out.push('vendida hace más de un año');
    if (T.has(c.dist) && T.num(c.dist) > 0.5) out.push('queda lejos');
    return out;
  },
  comps: function (id) {
    var l = T.lead(id), el = document.getElementById('comps'); if (!el) return;
    var cs = l.analysis.comps;
    if (!cs.length) { el.innerHTML = '<p class="muted">Aún no hay comparables.</p>'; return; }
    el.innerHTML = '<div class="tscroll"><table class="grid comps"><thead><tr><th>Usar</th><th>Dirección</th><th>Precio de venta</th><th>Pies²</th><th>$/pie²</th><th>Vendida</th><th>Millas</th><th></th></tr></thead><tbody>' +
      cs.map(function (c, i) {
        var ci = function (f, type, w) {
          return '<input type="' + type + '" style="width:' + w + '" value="' + T.esc(c[f]) + '" oninput="T.A.setComp(\'' + id + '\',' + i + ',\'' + f + '\',this.value)">';
        };
        return '<tr><td><input type="checkbox"' + (c.use !== false ? ' checked' : '') + ' onchange="T.A.setComp(\'' + id + '\',' + i + ',\'use\',this.checked)"></td>' +
          '<td>' + ci('address', 'text', '13em') + '<div class="warn small" id="cf' + i + '"></div></td><td>' + ci('price', 'number', '7.5em') + '</td><td>' + ci('sqft', 'number', '5.5em') + '</td>' +
          '<td class="num" id="cp' + i + '"></td><td>' + ci('sold', 'date', '9.5em') + '</td><td>' + ci('dist', 'number', '4.5em') + '</td>' +
          '<td><button class="linkbtn" onclick="T.A.delComp(\'' + id + '\',' + i + ')">Quitar</button></td></tr>';
      }).join('') + '</tbody></table></div>';
    T.A.compsFlags(id);
  },
  compsFlags: function (id) {
    var l = T.lead(id);
    l.analysis.comps.forEach(function (c, i) {
      var f = document.getElementById('cf' + i), p = document.getElementById('cp' + i);
      if (f) f.textContent = T.A.flags(l, c).join(' · ');
      if (p) p.textContent = T.num(c.price) && T.num(c.sqft) ? '$' + Math.round(T.num(c.price) / T.num(c.sqft)) : '—';
    });
  },
  result: function (id) {
    var l = T.lead(id), el = document.getElementById('result'); if (!el) return;
    var r = T.A.compute(l), a = l.analysis, s = T.state.settings;
    T.save();
    if (!r.arv) {
      el.innerHTML = '<div class="card result"><h3>Tu oferta</h3><p class="muted">Agrega comparables (o escribe el ARV) y los pies² de la casa para ver los números.</p></div>';
      return;
    }
    var warn = [];
    if (!T.has(a.arvManual) && r.arvC.n < 3) warn.push('Tienes ' + r.arvC.n + ' comparable' + (r.arvC.n === 1 ? '' : 's') + '. Con 3 o más el ARV es confiable.');
    if (!r.sqft) warn.push('Faltan los pies² de la casa: sin eso no hay costo de reparaciones.');
    var hasMort = T.has(l.mortgage);
    var verdict, vcls;
    if (r.mx.offer <= 0) { verdict = 'No hay trato: las reparaciones se comen el margen.'; vcls = 'red'; }
    else if (hasMort && r.sel.cash < 0) { verdict = 'No alcanza: el dueño debe más de lo que puedes ofrecer.'; vcls = 'red'; }
    else if (r.sel.equity != null && r.sel.equity < s.minEquity) { verdict = 'Poco equity (menos de ' + s.minEquity + '%). Difícil que salga.'; vcls = 'amber'; }
    else if (hasMort) { verdict = 'Hay trato: al dueño le queda plata y tú ganas tu comisión.'; vcls = 'green'; }
    else { verdict = 'Falta el saldo de la hipoteca para saber cuánto le queda al dueño.'; vcls = 'amber'; }
    var line = function (label, val, cls) { return '<div class="ln ' + (cls || '') + '"><span>' + label + '</span><b>' + val + '</b></div>'; };
    el.innerHTML = '<div class="card result">' +
      '<div class="verdict ' + vcls + '">' + verdict + '</div>' +
      '<div class="big"><span>Tu oferta máxima al dueño</span><b>' + T.money(r.mx.offer) + '</b></div>' +
      '<div class="ledger">' +
      line('ARV (valor ya arreglada)', T.money(r.arv)) +
      line('− ' + T.num(a.sellPct) + '% costos de venta', '− ' + T.money(r.mx.sellCosts)) +
      line('− Reparaciones', '− ' + T.money(r.repairs)) +
      line('− Ganancia del inversionista', '− ' + T.money(r.repairs)) +
      line('= Lo que paga el inversionista', T.money(r.mx.investorPays), 'total') +
      line('− Tu comisión', '− ' + T.money(a.fee)) +
      line('= Tu oferta', T.money(r.mx.offer), 'total') + '</div>' +
      (hasMort ? '<div class="ledger">' + line('− Hipoteca que debe', '− ' + T.money(l.mortgage)) +
        line('= Plata en el bolsillo del dueño', T.money(r.sel.cash), 'total ' + (r.sel.cash >= 0 ? 'pos' : 'neg')) +
        (r.sel.equity != null ? line('Equity del dueño', Math.round(r.sel.equity) + '%') : '') + '</div>' : '') +
      '<p class="hint">El inversionista compra al ' + Math.round(r.mx.pctArv) + '% del ARV. La regla fija del 70% daría ' + T.money(r.mx.rule70) + '.</p>' +
      (warn.length ? '<ul class="warnlist">' + warn.map(function (w) { return '<li>' + w + '</li>'; }).join('') + '</ul>' : '') +
      (hasMort && r.sel.cash > 0 ? '<div class="say"><span class="muted small">Así se le dice al dueño (nunca el precio total):</span><p>“I can find an investor and you would walk away with about <b>' + T.money(r.sel.cash) +
        '</b> in your pocket, with the bank fully paid off.”</p><button class="btn small" onclick="T.copy(' + T.esc(JSON.stringify('I can find an investor and you would walk away with about ' + T.money(r.sel.cash) + ' in your pocket, with the bank fully paid off.')) + ')">Copiar frase</button></div>' : '') +
      '</div>';
  }
};
