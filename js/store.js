/* Trato — datos. Todo vive en este computador (IndexedDB del navegador). */
T.STAGES = [
  ['nuevo', 'Nuevo'], ['contactando', 'Contactando'], ['conversando', 'En conversación'],
  ['oferta', 'Oferta hecha'], ['contrato', 'Bajo contrato'], ['comprador', 'Con comprador'],
  ['cerrado', 'Cerrado'], ['descartado', 'Descartado']
];
T.stageName = function (k) { var s = T.STAGES.filter(function (x) { return x[0] === k; })[0]; return s ? s[1] : k; };
T.LEAD_TYPES = ['Pre-foreclosure', 'Subasta programada', 'Impuestos atrasados', 'Herencia', 'Dueño ausente', 'Casa vacía', 'Otro'];

T.defaults = function () {
  return {
    leads: [], buyers: [], routine: {}, spend: 0, spendLog: [], lastSearch: null,
    settings: {
      myName: '', company: '', phone: '', email: '',
      fee: 10000, sellPct: 10, minEquity: 30,
      rateLight: 20, rateMajor: 35, rateGut: 50,
      inspectionDays: 7, emd: 100, priceRecord: 0.10, priceSkip: 0.10
    }
  };
};
T.state = T.defaults();

T._db = function () {
  return new Promise(function (res, rej) {
    var r = indexedDB.open('trato', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
    r.onsuccess = function () { res(r.result); };
    r.onerror = function () { rej(r.error); };
  });
};
T.load = function () {
  return T._db().then(function (db) {
    return new Promise(function (res) {
      var q = db.transaction('kv').objectStore('kv').get('state');
      q.onsuccess = function () {
        if (q.result) {
          var d = T.defaults();
          T.state = Object.assign(d, q.result);
          T.state.settings = Object.assign(T.defaults().settings, q.result.settings || {});
        }
        res();
      };
      q.onerror = function () { res(); };
    });
  }).catch(function () { T.toast('No se pudo abrir el almacenamiento del navegador'); });
};
T.saveNow = function () {
  return T._db().then(function (db) {
    return new Promise(function (res, rej) {
      var tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(JSON.parse(JSON.stringify(T.state)), 'state');
      tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
    });
  }).catch(function () { T.toast('No se pudo guardar'); });
};
T.save = function () { clearTimeout(T._st); T._st = setTimeout(T.saveNow, 250); };

T.newLead = function (o) {
  return Object.assign({
    id: T.id(), rid: '', address: '', city: '', state: '', zip: '', county: '', lat: null, lng: null,
    owner: '', phones: [], email: '', type: 'Pre-foreclosure', noticeDate: '', auctionDate: '', legal: '',
    beds: '', baths: '', sqft: '', year: '', estValue: '', mortgage: '',
    stage: 'nuevo', notes: [], followUp: '', source: '', createdAt: T.today(),
    analysis: null, packet: null, contract: null
  }, o || {});
};
T.lead = function (id) { return T.state.leads.filter(function (l) { return l.id === id; })[0]; };
T.equity = function (l) {
  var value = T.num(l.estValue) || (l.analysis && l.analysis.arv) || 0;
  if (!value || !T.has(l.mortgage)) return null;
  return (value - T.num(l.mortgage)) / value * 100;
};
T.addNote = function (l, text) { l.notes.unshift({ t: new Date().toISOString(), text: text }); };

/* PropScrub: normaliza direcciones, limpia teléfonos y une duplicados. */
T.scrub = function (apply) {
  var seen = {}, dup = 0, phonesFixed = 0, addrFixed = 0, keep = [];
  T.state.leads.forEach(function (l) {
    var before = l.phones.length, set = {}, clean = [];
    l.phones.forEach(function (p) {
      var n = T.cleanPhone(p.n);
      if (n && !set[n]) { set[n] = 1; clean.push({ n: n, status: p.status || '' }); }
    });
    phonesFixed += before - clean.length;
    var nice = T.titleCase(T.normAddr(l.address));
    if (nice !== l.address && l.address) addrFixed++;
    var key = T.normAddr(l.address) + '|' + (l.zip || T.normAddr(l.city));
    if (apply) { l.phones = clean; if (l.address) l.address = nice; if (l.state) l.state = l.state.toUpperCase().trim(); }
    if (l.address && seen[key]) {
      dup++;
      if (apply) {
        var a = seen[key];
        l.phones.forEach(function (p) { if (!a.phones.some(function (x) { return x.n === p.n; })) a.phones.push(p); });
        ['owner', 'email', 'auctionDate', 'noticeDate', 'legal', 'beds', 'baths', 'sqft', 'year', 'estValue', 'mortgage', 'county'].forEach(function (f) {
          if (!a[f] && l[f]) a[f] = l[f];
        });
        a.notes = a.notes.concat(l.notes);
      }
    } else { seen[key] = l; keep.push(l); }
  });
  if (apply) { T.state.leads = keep; T.save(); }
  return { dup: dup, phonesFixed: phonesFixed, addrFixed: addrFixed };
};
