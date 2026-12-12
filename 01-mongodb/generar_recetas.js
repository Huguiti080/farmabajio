
const base = db.getSiblingDB("farmabajio");

const sucursales = [
    "Aguascalientes",
    "Zacatecas",
    "Jalisco"
];

const medicamentos = [
    "Paracetamol",
    "Ibuprofeno",
    "Amoxicilina",
    "Loratadina",
    "Omeprazol"
];

let recetas = [];

for (let i = 0; i < 10000; i++) {

    recetas.push({
        paciente_id: NumberInt((i % 1000) + 1),
        medico_id: NumberInt((i % 50) + 1),
        fecha: new Date(),
        sucursal: sucursales[i % 3],
        medicamentos: [
            {
                medicamento_id: (i % 5) + 1,
                nombre: medicamentos[i % 5],
                dosis: "Dosis de prueba"
            }
        ]
    });
}

const resultado = base.recetas.insertMany(recetas);

print("Recetas nuevas: " + Object.keys(resultado.insertedIds).length);
print("Total de recetas: " + base.recetas.countDocuments());
