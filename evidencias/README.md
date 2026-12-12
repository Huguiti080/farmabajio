# Inventario de evidencias

Las imágenes se enlazan con sus nombres originales. E13, E14 y E20 se documentan con sus dos capturas.

| ID | Archivo | Actividad y contenido |
| --- | --- | --- |
| E01 | [E01_mongodb.png](E01_mongodb.png) | Arranque de la instancia individual. Compose muestra `farma-mongodb` activo. |
| E02 | [E02_conexion.png](E02_conexion.png) | Conexión con `mongosh` y `ping` exitoso en `farmabajio`. |
| E03 | [E03_receta_valida.png](E03_receta_valida.png) | Inserción aceptada y lectura de la receta inicial del paciente 101. |
| E04 | [E04_validacion_error.png](E04_validacion_error.png) | Rechazo por validación al omitir `paciente_id` y `medicamentos`. |
| E05 | [E05_generacion_recetas.png](E05_generacion_recetas.png) | Generación de 10 000 recetas y conteo total de 10 001. |
| E06 | [E06_consulta_sin_indice.png](E06_consulta_sin_indice.png) | `COLLSCAN` para el paciente 101. Se examinaron 10 001 documentos y se encontraron 11 en 14 ms. |
| E07 | [E07_creacion_indice.png](E07_creacion_indice.png) | Creación y listado del índice ascendente `paciente_id_1`. |
| E08 | [E08_consulta_con_indice.png](E08_consulta_con_indice.png) | Plan ganador con `FETCH` sobre `IXSCAN` en `paciente_id_1`. |
| E09 | [E09_estadisticas_indice.png](E09_estadisticas_indice.png) | Estadísticas del plan indexado. Se examinaron 11 claves y 11 documentos, se encontraron 11 y se registraron 0 ms. |
| E10 | [E10_servidores_replica.png.png](E10_servidores_replica.png.png) | Arranque de los tres servidores de replicación. El archivo tiene doble extensión. |
| E11 | [E11_estado_replica.png](E11_estado_replica.png) | Estado de `rs0` con un primario y dos secundarios sanos. |
| E12 | [E12_receta_primario.png](E12_receta_primario.png) | Escritura reconocida por mayoría y lectura de `REP-001`, `REP-002` y `REP-003` en el primario. |
| E13 A | [E13_A_replica_secundario1.png](E13_A_replica_secundario1.png) | Lectura de los tres documentos y sus identificadores en el primer secundario. |
| E13 B | [E13_B_replica_secundario2.png](E13_B_replica_secundario2.png) | Lectura y conteo de los mismos tres documentos en el segundo secundario. |
| E14 | [E14_failover.png](E14_failover.png) | Estado tras la elección. `mongo1` aparece como primario y `mongo2` está fuera de servicio. |
| E14 B | [E14_B_tiempo_failover.png](E14_B_tiempo_failover.png) | Medición desde la detención de `farma-rs2` hasta observar a `mongo1` como primario. El resultado visible es 17,4031322 s. |
| E15 | [E15_reincorporacion.png](E15_reincorporacion.png) | Arranque de `farma-rs2` y reincorporación de `mongo2` como secundario sano. |
| E16 | [E16_integridad_datos.png](E16_integridad_datos.png) | Verificación de los tres folios y sus identificadores en un secundario después del failover. |
| E17 | [E17_infraestructura_sharding.png](E17_infraestructura_sharding.png) | Infraestructura activa con servidor de configuración, dos shards y router `mongos`. |
| E18 | [E18_shards_registrados.png](E18_shards_registrados.png) | `listShards` presenta `shard1RS` y `shard2RS`. |
| E19 | Pendiente | Falta una captura específica de la configuración de sharding sobre `farmabajio.ventas` con `{ folio: "hashed" }`. La consulta de metadatos del README permite verificarla. |
| E20 A | [E20_A_importacion_ventas.png](E20_A_importacion_ventas.png) | `mongoimport` informa 50 000 documentos importados y cero fallidos. |
| E20 B | [E20_B_conteo_ventas.png](E20_B_conteo_ventas.png) | Conteo de 50 000 ventas mediante `mongos`. |
| E21 | [E21_distribucion_shards.png](E21_distribucion_shards.png) | Distribución de 24 602 documentos en `shard1RS` y 25 398 en `shard2RS`, con un chunk por shard. |
| E22 | [E22_consulta_folio.png](E22_consulta_folio.png) | Folio 25000 dirigido a `shard1RS` con `SINGLE_SHARD`. Se examina y se devuelve un documento. La captura registra 3 ms y el resultado reportado es 6 ms. |
| E23 | [E23_consulta_sucursal.png](E23_consulta_sucursal.png) | Consulta de Aguascalientes con `SHARD_MERGE` en ambos shards. Se examinan 50 000 documentos y se devuelven 16 813. La captura registra 141 ms y el resultado reportado es 56 ms. |
