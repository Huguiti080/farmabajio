const admin = db.getSiblingDB("admin");
const miembros = ["mongo1:27017", "mongo2:27017", "mongo3:27017"];
let configuracion;

try {
    configuracion = admin.runCommand({ replSetGetConfig: 1 }).config;
} catch (error) {
    if (error.codeName !== "NotYetInitialized") throw error;
}

if (!configuracion) {
    printjson(rs.initiate({
        _id: "rs0",
        members: miembros.map((host, _id) => ({ _id, host }))
    }));
} else {
    const hosts = configuracion.members.map(miembro => miembro.host).sort();
    if (configuracion._id !== "rs0" || hosts.join(",") !== miembros.join(",")) {
        throw new Error("La configuración existente difiere de la topología esperada.");
    }
    print("rs0 ya está inicializado.");
}
