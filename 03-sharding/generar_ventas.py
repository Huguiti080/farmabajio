import json
import random
from datetime import datetime, timedelta

sucursales = ["Aguascalientes", "Zacatecas", "Jalisco"]

fecha_inicial = datetime(2026, 1, 1)

random.seed(42)

with open("ventas.json", "w", encoding="utf-8") as archivo:

    for i in range(1, 50001):

        fecha = fecha_inicial + timedelta(
            days=random.randint(0, 330)
        )

        venta = {
            "folio": i,
            "sucursal": random.choice(sucursales),
            "fecha": {"$date": fecha.strftime("%Y-%m-%dT00:00:00Z")},
            "cliente": f"Cliente-{random.randint(1, 10000)}",
            "total": round(random.uniform(50, 5000), 2)
        }

        archivo.write(json.dumps(venta) + "\n")

print("Se generaron 50000 ventas correctamente")