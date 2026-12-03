"""Trato: datos gratis de Florida (registros públicos).

Fuentes:
- Catastro estatal (Florida Department of Revenue): dueño, dirección, valor, tamaño, ventas recientes.
- Censo de EE. UU.: límites de cada zip y ubicación de direcciones.

El catastro tarda; por eso cada zip se baja una vez y se guarda 30 días en _cache/.
"""
import datetime
import json
import math
import os
import re
import threading
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

AQUI = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(AQUI, "_cache")
DIAS = 30
CATASTRO = ("https://services9.arcgis.com/Gh9awoU677aKree0/arcgis/rest/services/"
            "Florida_Statewide_Cadastral/FeatureServer/0/query")
ZIPS = ("https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
        "PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1/query")
GEO = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress"
CAMPOS = ("PARCEL_ID,CO_NO,JV,TOT_LVG_AR,ACT_YR_BLT,SALE_PRC1,SALE_YR1,SALE_MO1,QUAL_CD1,OWN_NAME,"
          "OWN_ADDR1,OWN_CITY,OWN_STATE,OWN_ZIPCD,PHY_ADDR1,PHY_CITY,PHY_ZIPCD,JV_HMSTD")
CONDADOS = {16: "Broward", 23: "Miami-Dade", 26: "Duval", 39: "Hillsborough", 58: "Orange",
            60: "Palm Beach", 62: "Pinellas", 63: "Polk"}
CASA = "DOR_UC='001'"  # vivienda de una familia
PAGINA = 2000

TURNO = threading.Lock()      # una consulta pesada a la vez
TAREAS = {}                   # zip -> estado de la descarga
T_LOCK = threading.Lock()
EMPRESA = re.compile(r"\b(LLC|L L C|INC|CORP|LP|LLP|LTD|TRUST|HOLDINGS|PROPERTIES|INVESTMENTS?|COMPANY|CO|"
                     r"VENTURES|CAPITAL|HOMES|GROUP|REALTY|FUND|BORROWER|PARTNERS)\b")
PUBLICO = re.compile(r"\b(CITY OF|COUNTY|HOUSING AUTH|SCHOOL|STATE OF|UNITED STATES|USA|CHURCH|HABITAT|"
                     r"SECRETARY|HUD|DEPT|DEPARTMENT|ASSOCIATION|HOMEOWNERS|UNIVERSITY|DISTRICT|AUTHORITY)\b")
SUCESION = re.compile(r"(\bESTATE OF\b|\bEST OF\b|\bHEIRS\b|\bESTATE$|/EST\b|\bDECEASED\b)")
SUF = {"STREET": "ST", "AVENUE": "AVE", "DRIVE": "DR", "ROAD": "RD", "LANE": "LN", "COURT": "CT",
       "BOULEVARD": "BLVD", "PLACE": "PL", "CIRCLE": "CIR", "TERRACE": "TER", "TRAIL": "TRL", "AV": "AVE",
       "PARKWAY": "PKWY", "HIGHWAY": "HWY", "NORTH": "N", "SOUTH": "S", "EAST": "E", "WEST": "W",
       "NORTHEAST": "NE", "NORTHWEST": "NW", "SOUTHEAST": "SE", "SOUTHWEST": "SW"}


class Falla(Exception):
    pass


def pedir(url, params, timeout=70):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(params).encode("ascii"),
                                 headers={"User-Agent": "Trato/1.0"}, method="POST")
    if url == GEO:
        req = urllib.request.Request(url + "?" + urllib.parse.urlencode(params), headers={"User-Agent": "Trato/1.0"})
    for intento in range(2):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                j = json.loads(r.read())
            if not j.get("error"):
                return j
        except (OSError, ValueError):
            pass
        time.sleep(2 + 3 * intento)
    raise Falla("El registro público no respondió. Espera un minuto y vuelve a intentar.")


def norm(s):
    s = re.sub(r"[.,#]", " ", str(s or "").upper())
    return " ".join(SUF.get(w, w) for w in s.split())


def catastro(caja, where, n=PAGINA):
    return pedir(CATASTRO, {
        "geometry": ",".join("%.5f" % v for v in caja), "geometryType": "esriGeometryEnvelope", "inSR": 4326,
        "spatialRel": "esriSpatialRelIntersects", "where": where, "outFields": CAMPOS, "returnGeometry": "false",
        "returnCentroid": "true", "outSR": 4326, "resultRecordCount": n, "f": "json"})


def fila(f):
    a, c = f["attributes"], f.get("centroid") or {}
    z = lambda k: str(a.get(k) or "").strip()
    num = lambda k: int(a.get(k) or 0)
    return {
        "rid": "fl-" + z("PARCEL_ID"), "address": z("PHY_ADDR1"), "city": z("PHY_CITY"), "state": "FL",
        "zip": "%05d" % num("PHY_ZIPCD") if num("PHY_ZIPCD") else "", "county": CONDADOS.get(num("CO_NO"), ""),
        "owner": z("OWN_NAME"), "mail": z("OWN_ADDR1"), "mailCity": z("OWN_CITY"), "mailState": z("OWN_STATE"),
        "mailZip": "%05d" % num("OWN_ZIPCD") if 0 < num("OWN_ZIPCD") < 100000 else "",
        "valor": num("JV"), "sqft": num("TOT_LVG_AR"), "year": num("ACT_YR_BLT"), "precio": num("SALE_PRC1"),
        "venta": "%d-%02d" % (num("SALE_YR1"), int(z("SALE_MO1") or 1)) if num("SALE_YR1") else "",
        "ok": z("QUAL_CD1") in ("01", "02"), "vive": num("JV_HMSTD") > 0,
        "lat": c.get("y"), "lng": c.get("x")}


def archivo(zip5):
    return os.path.join(CACHE, "fl-%s.json" % zip5)


def leer(zip5):
    p = archivo(zip5)
    try:
        if time.time() - os.path.getmtime(p) > DIAS * 86400:
            return None
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def caja_zip(zip5):
    j = pedir(ZIPS, {"where": "ZCTA5='%s'" % zip5, "outFields": "ZCTA5", "returnGeometry": "true", "outSR": 4326,
                     "maxAllowableOffset": 0.001, "f": "json"}, 40)
    pts = [p for f in j.get("features", []) for r in f["geometry"]["rings"] for p in r]
    if not pts:
        raise Falla("Ese zip no existe en el mapa del censo.")
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    if not (-88 < min(xs) < -79 and 24 < min(ys) < 31.2):
        raise Falla("Ese zip no es de Florida.")
    return min(xs) - .002, min(ys) - .002, max(xs) + .002, max(ys) + .002


def cuadro(c):
    try:
        return catastro(c, CASA)
    except Falla:
        return None


def bajar(zip5):
    est = TAREAS[zip5]
    try:
        with TURNO:
            filas = est["filas"]
            if est["cuadros"] is None:
                x0, y0, x1, y1 = caja_zip(zip5)
                nx, ny = max(1, round((x1 - x0) / .012)), max(1, round((y1 - y0) / .012))
                dx, dy = (x1 - x0) / nx, (y1 - y0) / ny
                est["cuadros"] = [(x0 + i * dx, y0 + k * dy, x0 + (i + 1) * dx, y0 + (k + 1) * dy)
                                  for i in range(nx) for k in range(ny)]
                est["total"] = len(est["cuadros"])
            while est["cuadros"]:
                tanda = est["cuadros"][:3]
                with ThreadPoolExecutor(3) as ex:
                    res = list(ex.map(cuadro, tanda))
                quedan, fallo = [], False
                for c, j in zip(tanda, res):
                    if j is None or j.get("exceededTransferLimit"):
                        if c[2] - c[0] < .002:
                            fallo = True
                            quedan.append(c)
                        else:
                            mx, my = (c[0] + c[2]) / 2, (c[1] + c[3]) / 2
                            quedan += [(c[0], c[1], mx, my), (mx, c[1], c[2], my), (c[0], my, mx, c[3]), (mx, my, c[2], c[3])]
                            est["total"] += 3
                        continue
                    est["hechos"] += 1
                    for f in j.get("features", []):
                        r = fila(f)
                        if r["address"] and r["zip"] == zip5:
                            filas[r["rid"]] = r
                est["cuadros"] = quedan + est["cuadros"][3:]
                est["van"] = len(filas)
                if fallo:
                    raise Falla("El registro público está lento. Vuelve a cargar: sigue desde donde quedó.")
        if not filas:
            raise Falla("Ese zip no tiene casas en el registro de Florida.")
        os.makedirs(CACHE, exist_ok=True)
        tmp = archivo(zip5) + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(list(filas.values()), f)
        os.replace(tmp, archivo(zip5))
        est["listo"] = True
    except Falla as e:
        est["error"] = str(e)
    except Exception:
        est["error"] = "Algo falló al leer el registro. Vuelve a intentar."


def preparar(body):
    """Empieza (o consulta) la descarga de un zip. La app pregunta cada pocos segundos."""
    zip5 = zip_de(body)
    with T_LOCK:
        if leer(zip5) is not None:
            TAREAS.pop(zip5, None)
            return {"listo": True}
        est = TAREAS.get(zip5)
        if est and est.get("error"):
            msg = est.pop("error")
            est["parado"] = True
            raise Falla(msg)
        if not est or est.get("listo"):
            est = TAREAS[zip5] = {"van": 0, "filas": {}, "cuadros": None, "total": 0, "hechos": 0, "parado": True}
        if est["parado"]:
            est["parado"] = False
            threading.Thread(target=bajar, args=(zip5,), daemon=True).start()
    return {"listo": False, "van": est["van"], "hechos": est["hechos"], "total": est["total"]}


def zip_de(body):
    z = str(body.get("zip", ""))
    if not re.fullmatch(r"\d{5}", z):
        raise Falla("Escribe un zip de 5 dígitos.")
    return z


def datos(zip5):
    d = leer(zip5)
    if d is None:
        raise Falla("Primero hay que cargar ese zip en Buscar leads.")
    return d


def ausente(r):
    if r["vive"] or not r["mail"]:
        return False
    return norm(r["mail"]) != norm(r["address"])


def lista(body):
    filas, tipo = datos(zip_de(body)), body.get("tipo")
    base = [r for r in filas if not PUBLICO.search(r["owner"]) and r["valor"]]
    if not body.get("recientes"):
        base = [r for r in base if not r["venta"]]
    persona = [r for r in base if not EMPRESA.search(r["owner"])]
    if tipo == "herencia":
        out = [r for r in persona if SUCESION.search(r["owner"]) and "LIFE" not in r["owner"]]
    elif tipo == "lejos":
        out = [r for r in persona if ausente(r) and r["mailState"] not in ("FL", "")]
    elif tipo == "ausente":
        out = [r for r in persona if ausente(r)]
    else:
        raise Falla("Tipo de lista desconocido.")
    tope = int(body.get("max") or 0)
    if tope:
        out = [r for r in out if r["valor"] <= tope]
    out.sort(key=lambda r: (r["year"] or 9999, r["address"]))  # primero las más viejas: más arreglos
    return {"total": len(out), "casas": len(filas), "filas": out[:500]}


def compradores(body):
    zip5 = zip_de(body)
    grupos = {}
    for r in datos(zip5):
        if r["venta"] and not r["vive"] and r["precio"] >= 10000 and not PUBLICO.search(r["owner"]):
            grupos.setdefault((norm(r["mail"]), r["mailZip"]) if r["mail"] else r["owner"], []).append(r)
    out = []
    for g in grupos.values():
        if not (EMPRESA.search(g[0]["owner"]) or len(g) > 1):
            continue
        g.sort(key=lambda r: r["venta"], reverse=True)
        r = g[0]
        out.append({"owner": r["owner"], "otros": sorted({x["owner"] for x in g} - {r["owner"]}), "n": len(g),
                    "mail": ", ".join(p for p in (r["mail"], r["mailCity"], r["mailState"] + " " + r["mailZip"]) if p.strip()),
                    "city": r["city"], "ultima": r["venta"],
                    "compras": [{"address": x["address"], "venta": x["venta"], "precio": x["precio"]} for x in g[:8]]})
    out.sort(key=lambda b: (b["n"], b["ultima"]), reverse=True)
    return {"total": len(out), "filas": out[:60]}


def ubicar(body):
    if body.get("lat") and body.get("lng"):
        return float(body["lat"]), float(body["lng"])
    linea = "%s, %s, FL %s" % (body.get("address", ""), body.get("city", ""), body.get("zip", ""))
    m = pedir(GEO, {"address": linea, "benchmark": "Public_AR_Current", "format": "json"}, 40)
    m = m.get("result", {}).get("addressMatches", [])
    if not m:
        raise Falla("No encontré esa dirección en el mapa.")
    return m[0]["coordinates"]["y"], m[0]["coordinates"]["x"]


def millas(a, b, c, d):
    x = (d - b) * math.cos(math.radians((a + c) / 2))
    return 69.0 * math.hypot(c - a, x)


def caja(lat, lng, mi):
    dy = mi / 69.0
    dx = dy / math.cos(math.radians(lat))
    return lng - dx, lat - dy, lng + dx, lat + dy


def igual(r, direccion):
    a, b = norm(direccion).split(), norm(r["address"]).split()
    if not a or not b or a[0] != b[0]:
        return False
    if a == b:
        return True
    dirs = {"N", "S", "E", "W", "NE", "NW", "SE", "SW"}
    tipos = set(SUF.values()) - dirs
    nuc = lambda w: [x for x in w[1:] if x not in dirs and x not in tipos]
    d = lambda w: [x for x in w[1:] if x in dirs]
    return nuc(a) == nuc(b) and (not d(a) or not d(b) or d(a) == d(b))


def dueno(body):
    direccion = body.get("address", "")
    if not direccion:
        raise Falla("Falta la dirección.")
    z = str(body.get("zip", ""))
    if re.fullmatch(r"\d{5}", z):
        for r in leer(z) or []:
            if norm(r["address"]) == norm(direccion):
                return {"fila": r}
    lat, lng = ubicar(body)
    with TURNO:
        j = catastro(caja(lat, lng, 0.15), "1=1", n=1000)
    hit = [r for r in map(fila, j.get("features", [])) if igual(r, direccion)]
    exacta = [r for r in hit if norm(r["address"]) == norm(direccion)]
    hit = exacta or hit
    # Dos parecidas sería adivinar: mejor no traer nada.
    return {"fila": hit[0] if len(hit) == 1 else None}


def comparables(body):
    lat, lng = ubicar(body)
    sqft, yo = int(float(body.get("sqft") or 0)), norm(body.get("address"))
    hoy = datetime.date.today()
    corte = "%d-%02d" % (hoy.year - 1, hoy.month)
    where = "SALE_YR1>=%d AND SALE_PRC1>10000 AND QUAL_CD1 IN ('01','02') AND %s" % (hoy.year - 1, CASA)
    for radio in (0.5, 1.0):
        with TURNO:
            j = catastro(caja(lat, lng, radio), where)
        out = []
        for r in map(fila, j.get("features", [])):
            if r["lat"] is None or not r["sqft"] or r["venta"] < corte or norm(r["address"]) == yo:
                continue
            d = millas(lat, lng, r["lat"], r["lng"])
            if d > radio or (sqft and abs(r["sqft"] - sqft) > sqft * .25):
                continue
            out.append(dict(r, dist=round(d, 2)))
        if len(out) >= 3:
            break
    out.sort(key=lambda r: (r["dist"] + (abs(r["sqft"] - sqft) / sqft if sqft else 0)))
    return {"radio": radio, "total": len(out), "filas": out[:8], "lat": lat, "lng": lng}


RUTAS = {"preparar": preparar, "lista": lista, "compradores": compradores, "dueno": dueno, "comparables": comparables}
