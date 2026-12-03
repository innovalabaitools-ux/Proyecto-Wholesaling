/* Trato — utilidades generales */
window.T = window.T || { views: {}, ui: {} };

T.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};
T.id = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
T.num = function (v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
  return isFinite(n) ? n : 0;
};
T.has = function (v) { return v !== '' && v != null && !isNaN(parseFloat(String(v).replace(/[^0-9.\-]/g, ''))); };
T.money = function (v) {
  var n = Math.round(T.num(v));
  return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US');
};
T.pct = function (v) { return (Math.round(v * 10) / 10) + '%'; };

/* ---------- fechas ---------- */
T.today = function () {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
T.parseDate = function (s) {
  if (!s) return '';
  s = String(s).trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (m) {
    var y = m[3].length === 2 ? '20' + m[3] : m[3];
    return y + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
  }
  var d = new Date(s);
  if (!isNaN(d)) return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  return '';
};
T.daysTo = function (iso) {
  if (!iso) return null;
  var a = new Date(T.today() + 'T00:00:00'), b = new Date(iso + 'T00:00:00');
  if (isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
};
T.fdate = function (iso) {
  if (!iso) return '';
  var p = iso.split('-');
  var meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return parseInt(p[2], 10) + ' ' + meses[parseInt(p[1], 10) - 1] + ' ' + p[0];
};
T.usDate = function (iso) {
  if (!iso) return '____________';
  var p = iso.split('-');
  return p[1] + '/' + p[2] + '/' + p[0];
};

/* ---------- CSV ---------- */
T.parseCSV = function (text) {
  text = text.replace(/^﻿/, '');
  var first = text.split(/\r?\n/)[0] || '';
  var delim = ',';
  if (first.split('\t').length > first.split(',').length) delim = '\t';
  else if (first.split(';').length > first.split(',').length) delim = ';';
  var rows = [], row = [], cur = '', q = false;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
};
T.toCSV = function (rows) {
  return rows.map(function (r) {
    return r.map(function (v) {
      v = String(v == null ? '' : v);
      return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    }).join(',');
  }).join('\r\n');
};

/* ---------- direcciones y teléfonos (PropScrub) ---------- */
T.SUFIJOS = {
  STREET: 'ST', AVENUE: 'AVE', DRIVE: 'DR', ROAD: 'RD', LANE: 'LN', COURT: 'CT', BOULEVARD: 'BLVD',
  PLACE: 'PL', CIRCLE: 'CIR', TERRACE: 'TER', TRAIL: 'TRL', PARKWAY: 'PKWY', HIGHWAY: 'HWY',
  NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W', NORTHEAST: 'NE', NORTHWEST: 'NW', SOUTHEAST: 'SE',
  SOUTHWEST: 'SW', APARTMENT: 'APT', SUITE: 'STE', MOUNT: 'MT', SAINT: 'ST'
};
T.normAddr = function (s) {
  return String(s || '').toUpperCase().replace(/[.,#]/g, ' ').replace(/\s+/g, ' ').trim().split(' ')
    .map(function (w) { return T.SUFIJOS[w] || w; }).join(' ');
};
T.titleCase = function (s) {
  return String(s || '').toLowerCase().replace(/(^|[^a-z0-9à-ÿ'])([a-zà-ÿ])/g, function (m, a, b) { return a + b.toUpperCase(); })
    .replace(/\b(Ne|Nw|Se|Sw)\b/g, function (m) { return m.toUpperCase(); });
};
T.cleanPhone = function (s) {
  var d = String(s || '').replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  if (d.length !== 10) return '';
  if (/^[01]/.test(d) || /^(\d)\1{9}$/.test(d) || d.slice(3, 6) === '555') return '';
  return d;
};
T.fphone = function (d) {
  d = String(d || '');
  return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : d;
};
T.splitAddress = function (full) {
  var m = String(full || '').match(/^(.*?),\s*([^,]+?),?\s+([A-Za-z]{2})\.?\s*(\d{5})?(?:-\d{4})?\s*$/);
  if (!m) return null;
  return { address: m[1].trim(), city: m[2].trim(), state: m[3].toUpperCase(), zip: m[4] || '' };
};
T.fullAddr = function (l) {
  return [l.address, l.city, [l.state, l.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
};

/* ---------- hora local del vendedor ---------- */
T.TZ = {
  ET: 'America/New_York', CT: 'America/Chicago', MT: 'America/Denver', PT: 'America/Los_Angeles',
  AZ: 'America/Phoenix', AK: 'America/Anchorage', HI: 'Pacific/Honolulu'
};
T.STATE_TZ = {
  CT: 'ET', DE: 'ET', DC: 'ET', FL: 'ET', GA: 'ET', IN: 'ET', KY: 'ET', ME: 'ET', MD: 'ET', MA: 'ET', MI: 'ET',
  NH: 'ET', NJ: 'ET', NY: 'ET', NC: 'ET', OH: 'ET', PA: 'ET', RI: 'ET', SC: 'ET', VT: 'ET', VA: 'ET', WV: 'ET',
  AL: 'CT', AR: 'CT', IL: 'CT', IA: 'CT', KS: 'CT', LA: 'CT', MN: 'CT', MS: 'CT', MO: 'CT', NE: 'CT', ND: 'CT',
  OK: 'CT', SD: 'CT', TN: 'CT', TX: 'CT', WI: 'CT',
  CO: 'MT', ID: 'MT', MT: 'MT', NM: 'MT', UT: 'MT', WY: 'MT', AZ: 'AZ',
  CA: 'PT', NV: 'PT', OR: 'PT', WA: 'PT', AK: 'AK', HI: 'HI'
};
T.localTime = function (state) {
  var z = T.TZ[T.STATE_TZ[String(state || '').toUpperCase()]];
  if (!z) return null;
  try {
    var parts = new Intl.DateTimeFormat('en-US', { timeZone: z, hour: 'numeric', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var h = 0, m = '00';
    parts.forEach(function (p) { if (p.type === 'hour') h = parseInt(p.value, 10) % 24; if (p.type === 'minute') m = p.value; });
    return { hour: h, text: (h % 12 || 12) + ':' + m + (h < 12 ? ' a. m.' : ' p. m.'), ok: h >= 8 && h < 21 };
  } catch (e) { return null; }
};

/* ---------- interfaz ---------- */
T.toast = function (msg) {
  var el = document.getElementById('toast');
  el.textContent = msg; el.className = 'on';
  clearTimeout(T._tt); T._tt = setTimeout(function () { el.className = ''; }, 2600);
};
T.copy = function (text) {
  var done = function () { T.toast('Copiado'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { T._copyOld(text); done(); });
  else { T._copyOld(text); done(); }
};
T._copyOld = function (text) {
  var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } catch (e) { /* nada */ }
  ta.remove();
};
T.download = function (name, content, mime) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: mime || 'text/plain;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
};
T.modal = function (html, wide) {
  var m = document.getElementById('modal');
  m.innerHTML = '<div class="modal-bg" onclick="if(event.target===this)T.closeModal()"><div class="modal-box' + (wide ? ' wide' : '') + '">' +
    '<button class="x" onclick="T.closeModal()" aria-label="Cerrar">&times;</button>' + html + '</div></div>';
};
T.closeModal = function () {
  document.getElementById('modal').innerHTML = '';
  if (T._afterModal) { var f = T._afterModal; T._afterModal = null; f(); }
};
T.slug = function (s) { return String(s || 'propiedad').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'propiedad'; };
