/* Trato — fórmulas. Sin dependencias de pantalla: se pueden probar con Node. */
(function (root) {
  var C = {};

  /* ARV a partir de comparables vendidas y arregladas.
     metodo 'sqft': promedio de $/pie² de las comparables × pies² de la casa.
     metodo 'precio': promedio simple del precio de venta. */
  C.arv = function (comps, subjectSqft, metodo) {
    var use = (comps || []).filter(function (c) { return c.use !== false && c.price > 0; });
    if (!use.length) return { arv: 0, n: 0, ppsf: 0 };
    var avgPrice = use.reduce(function (s, c) { return s + c.price; }, 0) / use.length;
    var withSq = use.filter(function (c) { return c.sqft > 0; });
    var ppsf = withSq.length ? withSq.reduce(function (s, c) { return s + c.price / c.sqft; }, 0) / withSq.length : 0;
    var arv = (metodo === 'sqft' && ppsf > 0 && subjectSqft > 0) ? ppsf * subjectSqft : avgPrice;
    return { arv: Math.round(arv), n: use.length, ppsf: ppsf, avgPrice: Math.round(avgPrice) };
  };

  /* Reparaciones: pies² × costo por pie² según el nivel, más extras (techo, aire, etc.). */
  C.repairs = function (sqft, costSqft, extras) {
    return Math.round((sqft || 0) * (costSqft || 0) + (extras || 0));
  };

  /* Fórmula del video: ARV − 10 % (costos de venta del inversionista)
     − reparaciones − reparaciones otra vez (ganancia del inversionista)
     = lo que paga el inversionista. Menos tu comisión = tu oferta al dueño. */
  C.max = function (o) {
    var arv = o.arv || 0, sellPct = o.sellPct == null ? 10 : o.sellPct, repairs = o.repairs || 0, fee = o.fee || 0;
    var sellCosts = arv * sellPct / 100;
    var investorPays = arv - sellCosts - repairs * 2;
    var offer = investorPays - fee;
    return {
      sellCosts: Math.round(sellCosts),
      investorPays: Math.round(investorPays),
      offer: Math.round(offer),
      rule70: Math.round(arv * 0.7 - repairs),
      pctArv: arv > 0 ? investorPays / arv * 100 : 0
    };
  };

  /* Lo que le queda al dueño en el bolsillo y cuánto de la casa es suyo. */
  C.seller = function (offer, mortgage, value) {
    var cash = (offer || 0) - (mortgage || 0);
    var equity = value > 0 ? (value - (mortgage || 0)) / value * 100 : null;
    return { cash: Math.round(cash), equity: equity };
  };

  /* Números para el comprador (PropPacket). */
  C.investor = function (price, arv, repairs, sellPct) {
    var net = arv * (1 - (sellPct == null ? 10 : sellPct) / 100);
    var profit = net - price - repairs;
    var inv = price + repairs;
    return { profit: Math.round(profit), roi: inv > 0 ? profit / inv * 100 : 0, pctArv: arv > 0 ? price / arv * 100 : 0 };
  };

  root.Calc = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
