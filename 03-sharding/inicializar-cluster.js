const admin = db.getSiblingDB("admin");
const base = db.getSiblingDB("farmabajio");
const coleccion = "farmabajio.ventas";
const shards = {
    shard1RS: "shard1RS/shard1:27018",
    shard2RS: "shard2RS/shard2:27018"
};

if (admin.runCommand({ hello: 1 }).msg !== "isdbgrid") {
    throw new Error("Ejecuta este script mediante mongos.");
}

const registrados = admin.runCommand({ listShards: 1 }).shards;
for (const shard of registrados) {
    if (shards[shard._id] !== shard.host) {
        throw new Error("Shard inesperado: " + shard.host);
    }
}

const metadatos = db.getSiblingDB("config").collections.findOne({ _id: coleccion });
if (metadatos && (metadatos.key.folio !== "hashed" ||
    Object.keys(metadatos.key).length !== 1 || metadatos.unsplittable)) {
    throw new Error("La colección existente tiene una configuración de sharding distinta.");
}
if (!metadatos && base.ventas.findOne()) {
    throw new Error("La colección ya contiene datos. Revisa su estado antes de configurar sharding.");
}

for (const [nombre, host] of Object.entries(shards)) {
    if (!registrados.some(shard => shard._id === nombre)) {
        printjson(admin.runCommand({ addShard: host }));
    }
}

if (!metadatos) {
    printjson(admin.runCommand({
        shardCollection: coleccion,
        key: { folio: "hashed" },
        numInitialChunks: 2
    }));
}

printjson(db.getSiblingDB("config").collections.findOne({ _id: coleccion }, { key: 1 }));
