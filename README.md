# FarmaBajío

Examen del tercer parcial de Ingeniería de Datos I. El proyecto compara planes de consulta, verifica la replicación y el failover de un replica set y analiza el enrutamiento de consultas en un clúster sharded.

## Requisitos y estructura

- Docker Desktop iniciado con contenedores Linux o Docker Engine con Compose v2. Los tres Compose usan `mongo:8.0`.
- PowerShell para los comandos del README. Se usan `mongosh` y `mongoimport` dentro de los contenedores.
- Python 3, opcional, para regenerar el conjunto sintético. El archivo `ventas.json` ya está incluido en el proyecto.

| Ruta | Contenido |
| --- | --- |
| [01-mongodb/](01-mongodb/) | Compose de la instancia individual, validador JSON Schema y generador de 10 000 recetas. |
| [02-replicacion/](02-replicacion/) | Compose de tres nodos y script de inicialización de `rs0`. |
| [03-sharding/](03-sharding/) | Compose del clúster, scripts de inicialización, generador Python y 50 000 ventas en Extended JSON delimitado por líneas. |
| [evidencias/](evidencias/) | Capturas originales e [inventario E01–E23](evidencias/README.md). |

Ejecuta los bloques de PowerShell desde la raíz. Los bloques JavaScript se ejecutan en la sesión de `mongosh` indicada. Cada etapa usa sus propios volúmenes. Los puertos quedan dentro de Docker y se accede con `docker compose exec`. Los nombres de contenedor son fijos, así que para reproducir el laboratorio desde cero mientras existe otra instalación de FarmaBajío, usa otro equipo o motor Docker. En una instalación que ya contiene los datos del examen, usa únicamente las verificaciones de lectura.

## 1. MongoDB, validación e índices

### Instalación y carga inicial

```powershell
docker compose -f 01-mongodb/docker-compose.yml up -d
docker compose -f 01-mongodb/docker-compose.yml ps
docker compose -f 01-mongodb/docker-compose.yml exec -T mongodb mongosh --eval 'db.runCommand({ping: 1})'
docker compose -f 01-mongodb/docker-compose.yml exec -T mongodb mongosh --file /scripts/validacion.js
docker compose -f 01-mongodb/docker-compose.yml exec mongodb mongosh farmabajio
```

En el último comando, espera a que MongoDB responda si todavía está arrancando. Ejecuta el validador una sola vez sobre una base nueva. En `mongosh`, inserta la receta inicial y comprueba que se rechaza una receta sin los campos requeridos:

```javascript
db.recetas.insertOne({
    paciente_id: NumberInt(101),
    medico_id: 20,
    fecha: new Date(),
    sucursal: "Aguascalientes",
    medicamentos: [{ medicamento_id: 1, nombre: "Paracetamol", dosis: "500 mg" }]
})
db.recetas.insertOne({ medico_id: 20, fecha: new Date(), sucursal: "Jalisco" })
db.recetas.countDocuments()
```

La segunda inserción debe devolver `Document failed validation` y el conteo debe ser 1. Sal con `exit` y ejecuta el generador una sola vez:

```powershell
docker compose -f 01-mongodb/docker-compose.yml exec -T mongodb mongosh --file /scripts/generar_recetas.js
docker compose -f 01-mongodb/docker-compose.yml exec mongodb mongosh farmabajio
```

### Verificación

En una instalación nueva, ejecuta el primer `explain` antes de crear el índice. En la instalación del examen, el índice ya existe y puedes usar `hint({ $natural: 1 })` para observar un escaneo de la colección sin modificar el índice.

```javascript
db.recetas.countDocuments()
db.recetas.find({ paciente_id: NumberInt(101) }).explain("executionStats")
db.recetas.createIndex({ paciente_id: 1 }) // Solo en la instalación nueva.
db.recetas.getIndexes()
db.recetas.find({ paciente_id: NumberInt(101) }).explain("executionStats")
```

Compara `winningPlan`, `totalDocsExamined`, `nReturned` y `executionTimeMillis`.

## 2. Replicación y failover

### Instalación y carga inicial

```powershell
docker compose -f 02-replicacion/docker-compose.yml up -d
docker compose -f 02-replicacion/docker-compose.yml ps
Get-Content -Raw 02-replicacion/inicializar.js | docker compose -f 02-replicacion/docker-compose.yml exec -T mongo1 mongosh --file /dev/stdin
docker compose -f 02-replicacion/docker-compose.yml exec -T mongo1 mongosh --quiet --eval 'rs.status().members.map(m => ({nombre: m.name, estado: m.stateStr, salud: m.health}))'
```

Si un nodo todavía arranca, espera a que responda antes de ejecutar el script. Repite la consulta de estado hasta ver un primario y dos secundarios sanos. Conéctate al primario mediante una URI de replica set desde la red del Compose:

```powershell
docker compose -f 02-replicacion/docker-compose.yml exec mongo1 mongosh 'mongodb://mongo1:27017,mongo2:27017,mongo3:27017/farmabajio?replicaSet=rs0'
```

Inserta las tres recetas una sola vez en la instalación nueva:

```javascript
db.recetas.insertMany([
    { folio: "REP-001", medicamento: "Paracetamol", cantidad: 2 },
    { folio: "REP-002", medicamento: "Ibuprofeno", cantidad: 3 },
    { folio: "REP-003", medicamento: "Amoxicilina", cantidad: 1 }
], { writeConcern: { w: "majority" } })
```

### Verificación y prueba de failover

Consulta los tres nodos desde PowerShell. Comprueba que muestran los mismos folios, `_id` y un conteo de 3. Si un secundario aún está aplicando operaciones, vuelve a consultar.

```powershell
foreach ($nodo in 'mongo1', 'mongo2', 'mongo3') {
    Write-Host $nodo
    docker compose -f 02-replicacion/docker-compose.yml exec -T $nodo mongosh farmabajio --quiet --eval "db.getMongo().setReadPref('secondaryPreferred'); printjson(db.recetas.find().sort({folio: 1}).toArray()); print(db.recetas.countDocuments())"
}
```

Solo para reproducir la elección en una instalación de laboratorio nueva, ejecuta el siguiente bloque con los tres miembros sanos. El cronómetro comienza antes de detener el primario e incluye el tiempo de ejecución de Docker y del sondeo. `finally` arranca el nodo detenido al terminar la medición.

```powershell
$compose = '02-replicacion/docker-compose.yml'
$primario = docker compose -f $compose exec -T mongo1 mongosh --quiet --eval 'print(db.hello().primary)'
if ($LASTEXITCODE -ne 0 -or $primario -notmatch '^(mongo[123]):27017$') {
    throw 'No se pudo identificar el primario.'
}
$servicio = $Matches[1]
$observador = if ($servicio -eq 'mongo1') { 'mongo2' } else { 'mongo1' }
$cronometro = [Diagnostics.Stopwatch]::StartNew()
$eleccionDetectada = $false
try {
    docker compose -f $compose stop $servicio
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo detener el primario.' }
    do {
        $nuevo = docker compose -f $compose exec -T $observador mongosh --quiet --eval 'print(db.hello().primary)'
        if ($LASTEXITCODE -eq 0 -and $nuevo -match '^mongo[123]:27017$' -and $nuevo -ne $primario) {
            Write-Host "Nuevo primario $nuevo después de $($cronometro.Elapsed.TotalSeconds) segundos"
            $eleccionDetectada = $true
            break
        }
        Start-Sleep -Seconds 1
    } while ($cronometro.Elapsed.TotalSeconds -lt 90)
    if (-not $eleccionDetectada) { throw 'Se agotó el tiempo de observación.' }
} finally {
    docker compose -f $compose start $servicio
    if ($LASTEXITCODE -ne 0) { throw "No se pudo reincorporar el servicio $servicio." }
}
```

Consulta de nuevo `rs.status()` hasta que el servidor original aparezca con `health: 1`. Repite la lectura de los tres nodos para verificar la integridad de las recetas.

## 3. Sharding por folio

### Instalación e inicialización

Inicia primero los tres `mongod`. El orden permite esperar a que cada replica set tenga primario antes de iniciar el router.

```powershell
$compose = '03-sharding/docker-compose.yml'
docker compose -f $compose up -d configsvr shard1 shard2
Get-Content -Raw 03-sharding/inicializar-replica.js | docker compose -f $compose exec -T configsvr mongosh --port 27019 --file /dev/stdin
Get-Content -Raw 03-sharding/inicializar-replica.js | docker compose -f $compose exec -T shard1 mongosh --port 27018 --file /dev/stdin
Get-Content -Raw 03-sharding/inicializar-replica.js | docker compose -f $compose exec -T shard2 mongosh --port 27018 --file /dev/stdin
docker compose -f $compose exec -T configsvr mongosh --port 27019 --eval 'db.hello().isWritablePrimary'
docker compose -f $compose exec -T shard1 mongosh --port 27018 --eval 'db.hello().isWritablePrimary'
docker compose -f $compose exec -T shard2 mongosh --port 27018 --eval 'db.hello().isWritablePrimary'
```

Si algún proceso aún está arrancando, vuelve a ejecutar su inicializador cuando responda. Continúa cuando las tres consultas devuelvan `true`.

```powershell
docker compose -f $compose up -d mongos
docker compose -f $compose ps
Get-Content -Raw 03-sharding/inicializar-cluster.js | docker compose -f $compose exec -T mongos mongosh --file /dev/stdin
```

El script registra ambos shards y configura `farmabajio.ventas` con `{ folio: "hashed" }` y dos chunks iniciales. Si el router aún no responde, espera y vuelve a ejecutar el script. [Despliegue de un clúster sharded en MongoDB 8.0](https://www.mongodb.com/docs/v8.0/tutorial/deploy-shard-cluster/) · [Comando shardCollection](https://www.mongodb.com/docs/v8.0/reference/command/shardcollection/)

### Carga inicial

Usa el archivo incluido en una instalación nueva. Si falta el archivo, ejecuta `Push-Location 03-sharding`, `python generar_ventas.py` y `Pop-Location`. El generador escribe `ventas.json` en el directorio actual y sobrescribe el archivo si existe.

Comprueba primero que el conteo sea 0 y que la clave hashed aparezca en los metadatos. Si una carga se interrumpe y el conteo queda entre 1 y 49 999, revisa el error y el estado antes de decidir cómo continuar.

```powershell
docker compose -f $compose exec -T mongos mongosh farmabajio --eval 'db.ventas.countDocuments()'
docker compose -f $compose exec -T mongos mongosh --eval "db.getSiblingDB('config').collections.findOne({_id: 'farmabajio.ventas'}, {key: 1})"
```

Ejecuta esta importación una sola vez y comprueba que indique 50 000 importados y cero fallidos. Cada línea es un documento Extended JSON. [Referencia de mongoimport](https://www.mongodb.com/docs/database-tools/mongoimport/)

```powershell
docker compose -f $compose cp 03-sharding/ventas.json mongos:/tmp/ventas.json
docker compose -f $compose exec -T mongos mongoimport --host localhost --port 27017 --db farmabajio --collection ventas --file /tmp/ventas.json --stopOnError
```

### Verificación

Conéctate con `docker compose -f 03-sharding/docker-compose.yml exec mongos mongosh farmabajio` y ejecuta:

```javascript
db.adminCommand({ listShards: 1 })
db.getSiblingDB("config").collections.findOne({ _id: "farmabajio.ventas" }, { key: 1 })
db.ventas.countDocuments()
db.ventas.getShardDistribution()
db.ventas.find({ folio: 25000 }).explain("executionStats")
db.ventas.find({ sucursal: "Aguascalientes" }).explain("executionStats")
```

Compara la etapa superior del plan, los shards consultados, `totalDocsExamined`, `nReturned` y `executionTimeMillis`. La igualdad sobre el folio se dirige a un shard. La consulta por sucursal necesita consultar ambos.

## Resultados del examen

Se obtuvieron 10 001 recetas en la instancia individual. El replica set `rs0` tuvo tres miembros y replicó tres recetas. El failover observado tomó **17,40 s** y el primario original se reincorporó como secundario. Se importaron **50 000 ventas** con cero errores. La distribución observada fue de **24 602** documentos en `shard1RS` y **25 398** en `shard2RS`.

| Consulta | Plan | Examinados | Encontrados | Tiempo reportado | Tiempo en captura |
| --- | --- | ---: | ---: | ---: | ---: |
| Paciente 101 antes de crear el índice | COLLSCAN | 10 001 | 11 | 14 ms | 14 ms (E06) |
| Paciente 101 con índice | IXSCAN + FETCH | 11 | 11 | 0 ms | 0 ms (E08/E09) |
| Folio 25000 | SINGLE_SHARD | 1 | 1 | 6 ms | 3 ms (E22) |
| Sucursal Aguascalientes | SHARD_MERGE | 50 000 | 16 813 | 56 ms | 141 ms (E23) |

Los tiempos corresponden a sus respectivos registros y pueden variar en otra ejecución. Los 0 ms son el valor registrado por `executionTimeMillis`. El inventario señala la evidencia faltante y detalla lo que muestra cada captura.
