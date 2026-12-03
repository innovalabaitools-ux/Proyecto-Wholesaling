/* Trato — PropPacket: la página de venta del trato para mandarle al comprador */
T.views.packet = {
  title: 'PropPacket',
  render: function (root, id) {
    var l = T.lead(id);
    if (!l) return T.picker(root, 'PropPacket', 'La página que le mandas a los compradores con fotos y números. Elige el trato.', 'packet');
    var a = l.analysis || {};
    if (!l.packet) l.packet = { title: 'Fix & flip opportunity', price: a.investorPays > 0 ? a.investorPays : '', closing: '', access: 'By appointment', emd: 5000, desc: '', photos: [], hideAddress: true };
    var p = l.packet;
    var fld = function (label, f, type) {
      return '<label class="f"><span>' + label + '</span><input type="' + (type || 'text') + '" value="' + T.esc(p[f]) + '" oninput="T.P.set(\'' + id + '\',\'' + f + '\',this.value)"></label>';
    };
    root.innerHTML = '<header class="top"><div><a class="back" href="#/analizar/' + id + '">← Calculadora</a><h1>PropPacket</h1><p class="sub">' + T.esc(T.fullAddr(l)) + '</p></div>' +
      '<div class="actions"><button class="btn" onclick="T.P.sms(\'' + id + '\')">Copiar texto para SMS</button><button class="btn primary" onclick="T.P.download(\'' + id + '\')">Descargar página</button></div></header>' +
      (!a.arv ? '<div class="card warnbox">Esta propiedad aún no tiene números. <a href="#/analizar/' + id + '">Calcula el ARV y las reparaciones</a> para que el paquete salga completo.</div>' : '') +
      '<div class="an"><div class="an-left"><section class="card"><h3>Datos del trato</h3><div class="fgrid">' +
      fld('Título', 'title') + fld('Precio para el inversionista ($)', 'price', 'number') + fld('Fecha de cierre', 'closing', 'date') +
      fld('Acceso', 'access') + fld('Depósito del comprador ($)', 'emd', 'number') + '</div>' +
      '<label class="f mt"><span>Descripción (en inglés)</span><textarea rows="4" placeholder="3 bed / 2 bath brick ranch. Needs kitchen, baths and flooring. Solid roof…" oninput="T.P.set(\'' + id + '\',\'desc\',this.value)">' + T.esc(p.desc) + '</textarea></label>' +
      '<label class="check mt"><input type="checkbox"' + (p.hideAddress ? ' checked' : '') + ' onchange="T.P.set(\'' + id + '\',\'hideAddress\',this.checked)"> Ocultar la dirección exacta (solo ciudad y zip)</label>' +
      '<p class="hint">Mientras no tengas contrato firmado con el comprador, conviene ocultarla para que no te salten.</p></section>' +
      '<section class="card"><h3>Fotos</h3><input type="file" accept="image/*" multiple onchange="T.P.addPhotos(\'' + id + '\',this.files)">' +
      '<div id="pphotos" class="thumbs"></div></section></div>' +
      '<aside class="an-right wide"><iframe id="ppreview" title="Vista previa"></iframe></aside></div>';
    T.P.photos(id); T.P.preview(id);
  }
};

T.P = {
  set: function (id, f, v) { T.lead(id).packet[f] = v; T.save(); clearTimeout(T._pp); T._pp = setTimeout(function () { T.P.preview(id); }, 300); },
  photos: function (id) {
    var el = document.getElementById('pphotos'); if (!el) return;
    el.innerHTML = T.lead(id).packet.photos.map(function (src, i) {
      return '<div><img src="' + src + '" alt=""><button class="linkbtn" onclick="T.P.delPhoto(\'' + id + '\',' + i + ')">Quitar</button></div>';
    }).join('');
  },
  delPhoto: function (id, i) { T.lead(id).packet.photos.splice(i, 1); T.save(); T.P.photos(id); T.P.preview(id); },
  addPhotos: function (id, files) {
    var p = T.lead(id).packet, left = Array.prototype.slice.call(files, 0, 12 - p.photos.length), pending = left.length;
    if (!pending) return T.toast('Máximo 12 fotos');
    left.forEach(function (file) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        p.photos.push(c.toDataURL('image/jpeg', 0.78)); URL.revokeObjectURL(url);
        if (--pending === 0) { T.save(); T.P.photos(id); T.P.preview(id); }
      };
      img.onerror = function () { if (--pending === 0) { T.save(); T.P.photos(id); T.P.preview(id); } };
      img.src = url;
    });
  },
  preview: function (id) { var f = document.getElementById('ppreview'); if (f) f.srcdoc = T.P.html(T.lead(id)); },
  download: function (id) {
    var l = T.lead(id);
    T.download('proppacket-' + T.slug(l.packet.hideAddress ? (l.city + '-' + l.zip) : l.address) + '.html', T.P.html(l), 'text/html;charset=utf-8');
    T.toast('Página descargada: súbela a tu hosting o envíala como archivo');
  },
  sms: function (id) {
    var l = T.lead(id), p = l.packet, a = l.analysis || {}, s = T.state.settings;
    T.copy('Off-market deal in ' + [l.city, l.state, l.zip].filter(Boolean).join(', ') + '\n' +
      [l.beds && l.beds + ' bd', l.baths && l.baths + ' ba', l.sqft && Number(l.sqft).toLocaleString('en-US') + ' sqft', l.year && 'built ' + l.year].filter(Boolean).join(' · ') + '\n' +
      (p.price ? 'Price: ' + T.money(p.price) + '\n' : '') + (a.arv ? 'ARV: ' + T.money(a.arv) + '\n' : '') + (a.repairs ? 'Repairs est.: ' + T.money(a.repairs) + '\n' : '') +
      (p.closing ? 'Closing: ' + T.usDate(p.closing) + '\n' : '') + 'Cash or hard money only. ' + (s.myName ? s.myName + ' ' : '') + (s.phone || ''));
  },
  html: function (l) {
    var p = l.packet, a = l.analysis || {}, s = T.state.settings, e = T.esc;
    var price = T.num(p.price), inv = a.arv ? Calc.investor(price, a.arv, a.repairs || 0, T.num(a.sellPct == null ? 10 : a.sellPct)) : null;
    var where = p.hideAddress ? [l.city, l.state, l.zip].filter(Boolean).join(', ') : T.fullAddr(l);
    var stat = function (k, v) { return v ? '<div class="st"><span>' + k + '</span><b>' + v + '</b></div>' : ''; };
    var comps = (a.comps || []).filter(function (c) { return c.use !== false && T.num(c.price); });
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + e(p.title) + ' — ' + e(where) + '</title><style>' +
      '*{box-sizing:border-box}body{margin:0;font:16px/1.5 -apple-system,"Segoe UI",Roboto,sans-serif;color:#14211b;background:#f4f1ea}' +
      '.w{max-width:880px;margin:0 auto;padding:20px}.tag{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#1f6f4a;font-weight:700}' +
      'h1{font:700 30px/1.15 Georgia,serif;margin:6px 0 4px}.where{color:#56645d}.hero{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:16px}' +
      '.price{text-align:right}.price span{display:block;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#56645d}.price b{font:700 34px Georgia,serif;color:#0f3d2e}' +
      '.ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}.ph img{width:100%;height:210px;object-fit:cover;border-radius:6px;display:block}.ph img:first-child{grid-column:1/-1;height:400px}' +
      '.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:1px;background:#d9d3c5;border:1px solid #d9d3c5;border-radius:8px;overflow:hidden;margin:18px 0}' +
      '.st{background:#fff;padding:12px 14px}.st span{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#56645d}.st b{font-size:20px;font-variant-numeric:tabular-nums}' +
      'h2{font:700 19px Georgia,serif;margin:26px 0 8px}table{width:100%;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden}td,th{padding:9px 12px;text-align:left;border-bottom:1px solid #ece7db;font-variant-numeric:tabular-nums}' +
      'th{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#56645d}.cta{background:#0f3d2e;color:#fff;border-radius:10px;padding:20px;margin-top:26px}.cta a{color:#fff}.cta b{font-size:20px}' +
      '.fine{font-size:12px;color:#7a8580;margin-top:16px}@media(max-width:560px){.ph img:first-child{height:240px}h1{font-size:24px}}' +
      '</style></head><body><div class="w"><div class="hero"><div><div class="tag">' + e(p.title || 'Investment opportunity') + '</div><h1>' + e(where || 'Property') + '</h1>' +
      '<div class="where">' + e([l.beds && l.beds + ' bed', l.baths && l.baths + ' bath', l.sqft && Number(l.sqft).toLocaleString('en-US') + ' sqft', l.year && 'built ' + l.year].filter(Boolean).join(' · ')) + '</div></div>' +
      (price ? '<div class="price"><span>Investor price</span><b>' + T.money(price) + '</b></div>' : '') + '</div>' +
      (p.photos.length ? '<div class="ph">' + p.photos.map(function (src) { return '<img src="' + src + '" alt="Property photo">'; }).join('') + '</div>' : '') +
      '<div class="stats">' + stat('ARV', a.arv ? T.money(a.arv) : '') + stat('Repairs est.', a.repairs ? T.money(a.repairs) : '') +
      stat('% of ARV', inv && price ? Math.round(inv.pctArv) + '%' : '') + stat('Est. profit', inv && price ? T.money(inv.profit) : '') + stat('ROI', inv && price ? Math.round(inv.roi) + '%' : '') + '</div>' +
      (p.desc ? '<h2>About the property</h2><p>' + e(p.desc).replace(/\n/g, '<br>') + '</p>' : '') +
      '<h2>Deal terms</h2><table>' +
      (p.closing ? '<tr><td>Closing on or before</td><td>' + T.usDate(p.closing) + '</td></tr>' : '') +
      '<tr><td>Access</td><td>' + e(p.access || 'By appointment') + '</td></tr>' +
      (T.num(p.emd) ? '<tr><td>Non-refundable deposit</td><td>' + T.money(p.emd) + '</td></tr>' : '') +
      '<tr><td>Terms</td><td>Cash or hard money. Sold as-is. Buyer pays closing costs.</td></tr></table>' +
      (comps.length ? '<h2>Sold comparables</h2><table><tr><th>Address</th><th>Sold price</th><th>Sqft</th><th>$/sqft</th><th>Sold</th></tr>' + comps.map(function (c) {
        return '<tr><td>' + e(c.address) + '</td><td>' + T.money(c.price) + '</td><td>' + e(c.sqft) + '</td><td>' + (T.num(c.sqft) ? '$' + Math.round(T.num(c.price) / T.num(c.sqft)) : '') + '</td><td>' + (c.sold ? T.usDate(c.sold) : '') + '</td></tr>';
      }).join('') + '</table>' : '') +
      '<div class="cta"><b>Interested? Call or text ' + e(s.myName || '') + '</b><br>' + (s.phone ? '<a href="tel:' + e(s.phone) + '">' + e(s.phone) + '</a>' : '') + (s.email ? ' · <a href="mailto:' + e(s.email) + '">' + e(s.email) + '</a>' : '') + (s.company ? '<br>' + e(s.company) : '') + '</div>' +
      '<p class="fine">We hold an equitable interest in this property through a purchase contract and are marketing that contract, not acting as a broker or agent. ARV, repair and profit figures are estimates; buyers must do their own due diligence.</p>' +
      '</div></body></html>';
  }
};
