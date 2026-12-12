
const base = db.getSiblingDB("farmabajio");

base.createCollection("recetas", {
    validator: {
        $jsonSchema: {
            bsonType: "object",
            required: ["paciente_id", "medicamentos"],
            properties: {
                paciente_id: {
                    bsonType: "int"
                },
                medicamentos: {
                    bsonType: "array",
                    minItems: 1
                }
            }
        }
    },
    validationLevel: "strict",
    validationAction: "error"
});

print("Coleccion recetas creada correctamente");
