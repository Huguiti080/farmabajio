// Ejecutar contra cada mongod, usando el puerto indicado en el Compose.
const admin = db.getSiblingDB("admin");
const nodos = {
    configRS: { host: "configsvr:27019", configsvr: true },
    shard1RS: { host: "shard1:27018" },
    shard2RS: { host: "shard2:27018" }
};

const opciones = admin.runCommand({ getCmdLineOpts: 1 }).parsed;
const nombre = opciones.replication?.replSet;
const nodo = nodos[nombre];
if (!nodo) throw new Error("Replica set inesperado: " + nombre);

let configuracion;
try {
    configuracion = admin.runCommand({ replSetGetConfig: 1 }).config;
} catch (error) {
    if (error.codeName !== "NotYetInitialized") throw error;
}

if (!configuracion) {
    const nueva = { _id: nombre, members: [{ _id: 0, host: nodo.host }] };
    if (nodo.configsvr) nueva.configsvr = true;
    printjson(rs.initiate(nueva));
} else {
    if (configuracion._id !== nombre || configuracion.members.length !== 1 ||
        configuracion.members[0].host !== nodo.host ||
        Boolean(configuracion.configsvr) !== Boolean(nodo.configsvr)) {
        throw new Error("La configuración existente difiere de la topología esperada.");
    }
    print(nombre + " ya está inicializado.");
}
