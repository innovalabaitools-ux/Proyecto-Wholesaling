/* Trato — Contrato de compraventa (plantilla) y guiones de llamada */
T.views.contrato = {
  title: 'Contrato',
  render: function (root, id) {
    var l = T.lead(id);
    if (!l) return T.picker(root, 'Contrato', 'Arma el contrato de compraventa con los datos del trato. Elige la propiedad.', 'contrato');
    var s = T.state.settings;
    if (!l.contract) l.contract = { seller: l.owner || '', buyer: (s.company || s.myName || ''), price: l.analysis && l.analysis.offer > 0 ? l.analysis.offer : '', emd: s.emd, days: s.inspectionDays, closing: '', title: '' };
    var c = l.contract;
    if (!l.assign) l.assign = { assignee: '', fee: l.analysis ? l.analysis.fee : s.fee, deposit: 5000, closing: c.closing || '' };
    var doc = T.ui.doc === 'cesion' ? 'cesion' : 'compra', g = l.assign;
    var afld = function (label, f, type) {
      return '<label class="f"><span>' + label + '</span><input type="' + (type || 'text') + '" value="' + T.esc(g[f]) + '" oninput="T.D.setA(\'' + id + '\',\'' + f + '\',this.value)"></label>';
    };
    var fld = function (label, f, type) {
      return '<label class="f"><span>' + label + '</span><input type="' + (type || 'text') + '" value="' + T.esc(c[f]) + '" oninput="T.D.set(\'' + id + '\',\'' + f + '\',this.value)"></label>';
    };
    root.innerHTML = '<header class="top"><div><a class="back" href="#/analizar/' + id + '">← Calculadora</a><h1>Contrato de compraventa</h1><p class="sub">' + T.esc(T.fullAddr(l)) + '</p></div>' +
      '<div class="actions"><button class="btn primary" onclick="document.getElementById(\'cdoc\').contentWindow.print()">Imprimir o guardar PDF</button></div></header>' +
      '<div class="card warnbox"><b>Es una plantilla base, no asesoría legal.</b> Cada estado tiene reglas propias (en Ohio, por ejemplo, hay que entregar por escrito un aviso de que vas a ceder el contrato; en otros toca hacer doble cierre). Antes de usarla con un dueño real, que la revise un abogado o la title company de ese estado.</div>' +
      '<div class="doctabs"><button class="btn' + (doc === 'compra' ? ' primary' : '') + '" onclick="T.ui.doc=\'compra\';T.go()">1. Compraventa (con el dueño)</button>' +
      '<button class="btn' + (doc === 'cesion' ? ' primary' : '') + '" onclick="T.ui.doc=\'cesion\';T.go()">2. Cesión (con el comprador)</button></div>' +
      (doc === 'cesion' ? '<div class="an"><div class="an-left"><section class="card"><h3>Datos de la cesión</h3><div class="fgrid">' +
        afld('Comprador final (persona o LLC)', 'assignee') + afld('Tu comisión por ceder ($)', 'fee', 'number') + afld('Depósito no reembolsable ($)', 'deposit', 'number') + afld('Fecha de cierre', 'closing', 'date') + '</div>' +
        '<p class="hint">Se firma cuando el comprador dice que sí. Él toma tu lugar en el contrato con el dueño, deja el depósito en la title company y te paga la comisión en el cierre.</p>' +
        '<p class="hint">El comprador final paga al dueño ' + (T.num(c.price) ? T.money(c.price) : 'el precio del contrato') + ' y a ti ' + T.money(g.fee) + ': en total ' + T.money(T.num(c.price) + T.num(g.fee)) + '.</p></section></div>' +
        '<aside class="an-right wide"><iframe id="cdoc" title="Cesión"></iframe></aside></div>' : '') +
      (doc === 'cesion' ? '<div hidden>' : '') +
      '<div class="an"><div class="an-left"><section class="card"><h3>Datos</h3><div class="fgrid">' +
      fld('Vendedor(es), como aparecen en la escritura', 'seller') + fld('Comprador (tú o tu empresa)', 'buyer') + fld('Precio de compra ($)', 'price', 'number') +
      fld('Depósito de buena fe ($)', 'emd', 'number') + fld('Días de inspección', 'days', 'number') + fld('Fecha de cierre', 'closing', 'date') + fld('Title company', 'title') + '</div>' +
      '<p class="hint"><b>Días de inspección</b> es tu ventana para encontrar comprador y poder cancelar sin costo. Pon 5 como mínimo; 7 a 14 si el dueño acepta.</p>' +
      '<p class="hint">El comprador queda como “' + T.esc(c.buyer || 'tu nombre') + ' and/or assigns”: esa frase y la cláusula 7 son las que te permiten ceder el contrato y cobrar tu comisión.</p></section></div>' +
      '<aside class="an-right wide"><iframe ' + (doc === 'cesion' ? '' : 'id="cdoc" ') + 'title="Contrato"></iframe></aside></div>' + (doc === 'cesion' ? '</div>' : '');
    T.D.preview(id);
  }
};
T.D = {
  set: function (id, f, v) { T.lead(id).contract[f] = v; T.save(); clearTimeout(T._dd); T._dd = setTimeout(function () { T.D.preview(id); }, 300); },
  setA: function (id, f, v) { T.lead(id).assign[f] = v; T.save(); clearTimeout(T._dd); T._dd = setTimeout(function () { T.D.preview(id); }, 300); },
  preview: function (id) { var f = document.getElementById('cdoc'); if (f) f.srcdoc = T.ui.doc === 'cesion' ? T.D.assignHtml(T.lead(id)) : T.D.html(T.lead(id)); },
  assignHtml: function (l) {
    var c = l.contract, g = l.assign, e = T.esc, blank = function (v, n) { return v ? '<u>' + e(v) + '</u>' : '<u>' + new Array((n || 20) + 1).join('&nbsp;') + '</u>'; };
    var sec = function (n, t, body) { return '<h3>' + n + '. ' + t + '</h3><p>' + body + '</p>'; };
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Assignment of Contract</title><style>' +
      'body{font:12.5pt/1.5 Georgia,"Times New Roman",serif;color:#111;max-width:7.3in;margin:.5in auto;padding:0 .3in}h1{font-size:15pt;text-align:center;letter-spacing:.04em;margin:0 0 14pt}' +
      'h3{font-size:12.5pt;margin:13pt 0 2pt}p{margin:0 0 6pt}.sig{display:grid;grid-template-columns:1fr 1fr;gap:28pt;margin-top:28pt}.sig div{border-top:1px solid #111;padding-top:4pt;font-size:10.5pt;margin-top:26pt}' +
      '.small{font-size:9.5pt;color:#444;margin-top:18pt}</style></head><body><h1>ASSIGNMENT OF REAL ESTATE PURCHASE AND SALE AGREEMENT</h1>' +
      '<p>This Assignment is made on ' + blank('', 14) + ' between ' + blank(c.buyer, 28) + ' (“Assignor”) and ' + blank(g.assignee, 28) + ' (“Assignee”).</p>' +
      sec(1, 'The Contract', 'Assignor is the buyer under a Real Estate Purchase and Sale Agreement with ' + blank(c.seller, 28) + ' (“Seller”) for the property located at ' + blank(T.fullAddr(l), 40) +
        ' (the “Contract”), with a purchase price of ' + blank(T.num(c.price) ? T.money(c.price) : '', 12) + '. A copy of the Contract is attached.') +
      sec(2, 'Assignment', 'Assignor assigns to Assignee all of Assignor’s rights and obligations under the Contract. Assignee accepts the assignment and agrees to perform every obligation of the buyer under the Contract, including closing on the terms stated in it.') +
      sec(3, 'Assignment Fee', 'Assignee will pay Assignor an assignment fee of ' + blank(T.num(g.fee) ? T.money(g.fee) : '', 12) + ', in addition to the purchase price owed to Seller. The fee is paid to Assignor through the title company at closing.') +
      sec(4, 'Deposit', 'Within one (1) business day of signing, Assignee will deposit ' + blank(T.num(g.deposit) ? T.money(g.deposit) : '', 10) + ' with ' + blank(c.title, 24) +
        '. The deposit is non-refundable except if Seller is unable to deliver marketable title, and is credited toward the assignment fee at closing.') +
      sec(5, 'Closing', 'Closing will take place on or before ' + blank(g.closing ? T.usDate(g.closing) : (c.closing ? T.usDate(c.closing) : ''), 14) + '. Assignee pays all closing costs of the buyer.') +
      sec(6, 'As-Is', 'Assignee has inspected the property or waived inspection and accepts it as-is. Assignor makes no warranties about the property, its value or its condition, and any figures provided by Assignor are estimates only.') +
      sec(7, 'Default', 'If Assignee fails to close, Assignor keeps the deposit and may re-assign the Contract or close on it.') +
      '<div class="sig"><div>Assignor signature / date</div><div>Assignee signature / date</div></div>' +
      '<p class="small">Template for reference only. Some states restrict or regulate contract assignments by wholesalers. Have a local attorney or title company review before signing.</p></body></html>';
  },
  html: function (l) {
    var c = l.contract, e = T.esc, blank = function (v, n) { return v ? '<u>' + e(v) + '</u>' : '<u>' + new Array((n || 20) + 1).join('&nbsp;') + '</u>'; };
    var sec = function (n, t, body) { return '<h3>' + n + '. ' + t + '</h3><p>' + body + '</p>'; };
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Purchase and Sale Agreement</title><style>' +
      'body{font:12.5pt/1.5 Georgia,"Times New Roman",serif;color:#111;max-width:7.3in;margin:.5in auto;padding:0 .3in}h1{font-size:15pt;text-align:center;letter-spacing:.04em;margin:0 0 14pt}' +
      'h3{font-size:12.5pt;margin:13pt 0 2pt}p{margin:0 0 6pt}.sig{display:grid;grid-template-columns:1fr 1fr;gap:28pt;margin-top:28pt}.sig div{border-top:1px solid #111;padding-top:4pt;font-size:10.5pt;margin-top:26pt}' +
      '.small{font-size:9.5pt;color:#444;margin-top:18pt}@media print{body{margin:0 auto}}</style></head><body>' +
      '<h1>REAL ESTATE PURCHASE AND SALE AGREEMENT</h1>' +
      '<p>This Agreement is made on ' + blank('', 14) + ' (the “Effective Date”) between ' + blank(c.seller, 30) + ' (“Seller”) and ' + blank(c.buyer ? c.buyer + ' and/or assigns' : '', 30) + ' (“Buyer”).</p>' +
      sec(1, 'Property', 'Seller agrees to sell and Buyer agrees to buy the real property located at ' + blank(T.fullAddr(l), 40) + (l.county ? ', ' + e(l.county) + ' County' : '') +
        (l.legal ? ', legally described as: ' + e(l.legal) : '') + ', together with all improvements and fixtures (the “Property”).') +
      sec(2, 'Purchase Price', 'The total purchase price is ' + blank(T.num(c.price) ? T.money(c.price) : '', 14) + ', payable in cash at Closing.') +
      sec(3, 'Earnest Money', 'Within three (3) business days after the Inspection Period ends, Buyer will deposit ' + blank(T.num(c.emd) ? T.money(c.emd) : '', 10) + ' with ' + blank(c.title, 24) +
        ' (the “Title Company”). The deposit is applied to the Purchase Price at Closing.') +
      sec(4, 'Inspection Period', 'Buyer has ' + blank(c.days, 4) + ' days from the Effective Date to inspect the Property. Buyer may terminate this Agreement for any reason during the Inspection Period by written notice to Seller, and neither party will have any further obligation.') +
      sec(5, 'Closing', 'Closing will take place on or before ' + blank(c.closing ? T.usDate(c.closing) : '', 14) + ' at the Title Company. Seller will deliver marketable title free of liens and encumbrances, to be paid from Seller’s proceeds. Buyer pays the closing costs.') +
      sec(6, 'As-Is Condition', 'The Property is sold in its present “as-is” condition. Seller is not required to make repairs.') +
      sec(7, 'Assignment', 'Buyer may assign this Agreement to another party without Seller’s further consent. Seller understands that Buyer may receive a fee for the assignment and that the assignee will complete the purchase on the same terms.') +
      sec(8, 'Access', 'Seller will allow Buyer and Buyer’s partners, lenders and contractors reasonable access to the Property before Closing, with notice.') +
      sec(9, 'Default', 'If Buyer defaults after the Inspection Period, Seller keeps the earnest money as the sole remedy. If Seller defaults, Buyer may seek specific performance or a refund of the earnest money.') +
      sec(10, 'Entire Agreement', 'This document is the entire agreement between the parties and may be changed only in writing signed by both. Time is of the essence.') +
      '<div class="sig"><div>Seller signature / date</div><div>Buyer signature / date</div><div>Seller signature / date</div><div>Buyer printed name</div></div>' +
      '<p class="small">Template for reference only. State law may require additional wholesaler disclosures or a different form. Have a local attorney or title company review before signing.</p>' +
      '</body></html>';
  }
};

/* ---------- guiones ---------- */
T.views.guiones = {
  title: 'Guiones',
  render: function (root, id) {
    var l = T.lead(id), s = T.state.settings;
    var me = s.myName || '[your name]', first = l && l.owner ? l.owner.split(' ')[0] : '[owner name]';
    var cash = l && l.analysis && T.has(l.mortgage) ? l.analysis.offer - T.num(l.mortgage) : null;
    var cashTxt = cash && cash > 0 ? T.money(Math.floor(cash / 1000) * 1000) : '[$ amount]';
    var street = l && l.address ? l.address : '[street]';
    var lt = l ? T.localTime(l.state) : null;
    var blocks = [
      ['Llamada: apertura', 'Empieza ofreciendo ayuda, nunca preguntando si quiere vender.',
        'Hi, is this ' + first + '? My name is ' + me + '. I heard the bank has been giving you a hard time with the house on ' + street + ', and I wanted to see if there is anything I can do to help.'],
      ['Llamada: quién eres y qué haces', 'Dilo con honestidad: tú no compras la casa.',
        'I work with homeowners who are close to a foreclosure sale. I want to be upfront: I am not the one buying your house. I am connected with serious investors who pay cash, and my job is to find the one who gives you the best outcome. You would walk away with money in your pocket, the sale never goes to auction, your credit is protected, and we can give you a week or two to move.'],
      ['Si dice “no estoy vendiendo”', 'No discutas. Recorre con la persona sus opciones reales; así llega sola a la conclusión.',
        'I understand, and honestly the best outcome is that you keep your home. Can I ask what the plan is before the sale date? Have you been able to catch up on the payments, or has the bank offered you a modification? … If none of that comes through, would it be worth having a backup so you still leave with cash instead of nothing?'],
      ['La oferta', 'Nunca digas el precio total: di cuánto le queda a la persona en el bolsillo.',
        'Here is what I can do. I can find an investor so that the bank gets fully paid off and you walk away with about ' + cashTxt + ' in your pocket in the next two to three weeks. You do not pay me anything; the investor pays my fee. Does that sound like something that would help you?'],
      ['Mensaje de texto (si no contesta)', 'Uno solo, corto. Respeta a quien pida no ser contactado.',
        'Hi ' + first + ', this is ' + me + '. I help homeowners avoid a foreclosure sale and leave with cash in hand. Can I call you for 5 minutes about ' + street + '? Reply STOP and I will not text again.'],
      ['Buzón de voz', '',
        'Hi ' + first + ', this is ' + me + '. I am calling about your house on ' + street + '. I help owners who are facing a foreclosure sale keep some money instead of losing it at auction. My number is ' + (s.phone || '[your phone]') + '. No pressure at all, I just want to see if I can help.'],
      ['Nota en la puerta (si vives cerca)', '',
        'Hi ' + first + ', I may be able to help you avoid the foreclosure sale and leave with cash. No cost to you. Call or text ' + me + ': ' + (s.phone || '[your phone]')],
      ['Llamada a un comprador', 'El PropPacket hace la venta; tú solo consigues permiso para mandarlo.',
        'Hi, my name is ' + me + '. I am a real estate wholesaler and I have an off-market property under contract near one you bought recently. Can I send you the details? Text or email?']
    ];
    T.ui.scripts = blocks.map(function (b) { return b[2]; });
    root.innerHTML = '<header class="top"><div><h1>Guiones</h1><p class="sub">' + (l ? 'Con los datos de ' + T.esc(l.address || 'la propiedad') + '.' : 'Elige una propiedad para que salgan con su nombre y sus números.') + '</p></div>' +
      '<div class="actions"><select onchange="location.hash=\'#/guiones/\'+this.value"><option value="">Sin propiedad</option>' +
      T.state.leads.map(function (x) { return '<option value="' + x.id + '"' + (l && l.id === x.id ? ' selected' : '') + '>' + T.esc(x.address || 'Sin dirección') + '</option>'; }).join('') + '</select></div></header>' +
      (lt ? '<div class="card ' + (lt.ok ? '' : 'warnbox') + '">En ' + T.esc(l.state) + ' son las <b>' + lt.text + '</b>. ' + (lt.ok ? 'Puedes llamar.' : 'Espera: solo se contacta entre 8 a. m. y 9 p. m. hora del dueño.') + '</div>' : '') +
      '<div class="card howto"><b>Antes de llamar o escribir</b><ol><li>Llama primero; si no contesta, un solo mensaje de texto.</li><li>Prueba todos los teléfonos y marca en la ficha cuál sirvió.</li>' +
      '<li>No contactes números marcados “No llamar (DNC)” y deja de escribir si responden STOP. Los mensajes masivos en EE. UU. tienen reglas (TCPA y registro A2P).</li><li>Insiste con respeto: seguimiento todos los días hasta la fecha de subasta.</li></ol></div>' +
      '<div class="scripts">' + blocks.map(function (b, i) {
        return '<section class="card"><div class="row between"><h3>' + b[0] + '</h3><button class="btn small" onclick="T.copy(T.ui.scripts[' + i + '])">Copiar</button></div>' +
          (b[1] ? '<p class="hint">' + b[1] + '</p>' : '') + '<p class="script">' + T.esc(b[2]) + '</p></section>';
      }).join('') + '</div>';
  }
};
