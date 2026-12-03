"""Trato: servidor local.

Sirve la app y hace de puente con el proveedor de datos (RealEstateAPI), para que la
llave nunca salga del computador ni quede en el navegador. Solo escucha en 127.0.0.1.

Uso:  python servidor.py [puerto]
"""
import json
import os
import sys
import urllib.error
import urllib.request
import gratis
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

AQUI = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(AQUI, "config.local.json")
PROVEEDOR = "https://api.realestateapi.com/"
PERMITIDAS = {"v2/PropertySearch", "v2/SkipTrace", "v3/PropertyComps"}
PUBLICO = ("/index.html", "/css/", "/js/")  # lo único que se sirve


def leer_config():
    try:
        with open(CONFIG, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def guardar_config(cfg):
    with open(CONFIG, "w", encoding="utf-8") as f:
        json.dump(cfg, f)


def datos_de_prueba(ruta, body):
    """Respuestas inventadas (llave PRUEBA) para conocer la app sin gastar."""
    if body.get("count"):
        return {"resultCount": 37, "data": [], "statusCode": 200}
    if ruta == "v2/PropertySearch":
        n = min(int(body.get("size", 5) or 5), 8)
        zona = body.get("zip") or "75201"
        ciudad = body.get("city") or body.get("county") or "Dallas"
        estado = body.get("state") or "TX"
        data = []
        for i in range(n):
            valor = 180000 + i * 17000
            deuda = 60000 + i * 21000
            data.append({
                "id": "prueba-%d" % i,
                "address": {"street": "%d Prueba St" % (100 + i * 12), "city": ciudad, "state": estado,
                            "zip": str(zona), "county": body.get("county") or "Dallas"},
                "owner1FirstName": "Dueño", "owner1LastName": "De Prueba %d" % (i + 1),
                "auctionDate": "2027-01-%02d" % (5 + i), "preForeclosure": True,
                "estimatedValue": valor, "openMortgageBalance": deuda,
                "equityPercent": round((valor - deuda) / valor * 100),
                "bedrooms": 3, "bathrooms": 2, "squareFeet": 1400 + i * 90, "yearBuilt": 1965 + i,
                "latitude": 32.75 + i * 0.01, "longitude": -96.80 - i * 0.01,
                "lastSaleDate": "2026-0%d-15" % (i % 8 + 1), "lastSaleAmount": 150000 + i * 9000,
            })
        return {"resultCount": 37, "data": data, "statusCode": 200}
    if ruta == "v2/SkipTrace":
        return {"statusCode": 200, "persons": [{
            "fullName": "Dueño De Prueba", "emails": ["prueba@example.com"],
            "phones": [{"phone": "2143302211", "phoneType": "mobile", "phoneFtcDnc": "false"},
                       {"phone": "4697771234", "phoneType": "landline", "phoneFtcDnc": "true"}]}]}
    if ruta == "v3/PropertyComps":
        comps = []
        for i in range(4):
            comps.append({"address": {"street": "%d Comparable De Prueba Ave" % (200 + i * 8)},
                          "squareFeet": 1700 + i * 40, "lastSaleAmount": 255000 + i * 6000,
                          "lastSaleDate": "2026-0%d-10" % (5 + i), "distance": round(0.15 + i * 0.1, 2),
                          "bedrooms": 3, "bathrooms": 2})
        return {"statusCode": 200, "comps": comps}
    return {"statusCode": 404}


class Trato(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=AQUI, **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, code, obj):
        data = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _publico(self):
        # Se compara el archivo real, no el texto de la dirección (%2E, mayúsculas o ".." no sirven para saltárselo).
        rel = "/" + os.path.relpath(self.translate_path(self.path), AQUI).replace(os.sep, "/").lower()
        return rel == "/." or rel.startswith(PUBLICO)

    def do_HEAD(self):
        return super().do_HEAD() if self._publico() else self.send_error(404)

    def do_GET(self):
        ruta = self.path.split("?")[0]
        if ruta == "/api/estado":
            key = leer_config().get("reapiKey", "")
            return self._json(200, {"servidor": True, "gratis": True, "llave": bool(key), "prueba": key == "PRUEBA"})
        if not self._publico():
            return self.send_error(404)
        return super().do_GET()

    def do_POST(self):
        # Solo la propia app puede llamar: otra página web no puede poner este encabezado.
        if self.headers.get("X-Trato") != "1":
            return self._json(403, {"error": "Solicitud no permitida"})
        try:
            largo = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(largo) or b"{}")
        except ValueError:
            return self._json(400, {"error": "Datos inválidos"})
        ruta = self.path.split("?")[0]

        if ruta == "/api/llave":
            cfg = leer_config()
            cfg["reapiKey"] = str(body.get("key", "")).strip()
            guardar_config(cfg)
            return self._json(200, {"llave": bool(cfg["reapiKey"]), "prueba": cfg["reapiKey"] == "PRUEBA"})

        if ruta.startswith("/api/gratis/"):
            hacer = gratis.RUTAS.get(ruta[len("/api/gratis/"):])
            if not hacer:
                return self._json(404, {"error": "No existe"})
            try:
                return self._json(200, hacer(body))
            except gratis.Falla as e:
                return self._json(502, {"error": str(e)})
            except (ValueError, TypeError, KeyError):
                return self._json(400, {"error": "Datos inválidos"})

        if ruta.startswith("/api/reapi/"):
            destino = ruta[len("/api/reapi/"):]
            if destino not in PERMITIDAS:
                return self._json(404, {"error": "Ruta no permitida"})
            key = leer_config().get("reapiKey", "")
            if not key:
                return self._json(401, {"error": "Falta la llave del proveedor de datos. Ponla en Ajustes."})
            if key == "PRUEBA":
                return self._json(200, datos_de_prueba(destino, body))
            req = urllib.request.Request(
                PROVEEDOR + destino, data=json.dumps(body).encode("utf-8"), method="POST",
                headers={"x-api-key": key, "Content-Type": "application/json", "Accept": "application/json",
                         "User-Agent": "Trato/1.0"})
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    return self._json(r.status, json.loads(r.read() or b"{}"))
            except urllib.error.HTTPError as e:
                try:
                    detalle = json.loads(e.read() or b"{}")
                except ValueError:
                    detalle = {}
                msg = detalle.get("message") or detalle.get("statusMessage") or detalle.get("error") or detalle.get("reason") or ""
                if e.code in (401, 403):
                    msg = "El proveedor rechazó la llave. Revísala en Ajustes."
                elif e.code == 402:
                    msg = "Tu cuenta del proveedor no tiene saldo."
                elif e.code == 429:
                    msg = "Demasiadas consultas seguidas. Espera un momento."
                return self._json(e.code, {"error": str(msg) or "El proveedor respondió con error %d" % e.code})
            except (urllib.error.URLError, TimeoutError, ValueError):
                return self._json(502, {"error": "No se pudo conectar con el proveedor de datos."})

        return self._json(404, {"error": "No existe"})


if __name__ == "__main__":
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT") or 8811)
    # En Windows dos programas pueden quedar oyendo el mismo puerto y gana el viejo: se exige exclusividad.
    ThreadingHTTPServer.allow_reuse_address = False
    try:
        servidor = ThreadingHTTPServer(("127.0.0.1", puerto), Trato)
    except OSError:
        print("El puerto %d ya esta en uso. Cierra la otra ventana de Trato y vuelve a abrir." % puerto)
        sys.exit(1)
    print("Trato abierto en http://127.0.0.1:%d  (deja esta ventana abierta)" % puerto)
    servidor.serve_forever()
