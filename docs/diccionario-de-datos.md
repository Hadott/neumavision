# Diccionario de datos

Fuente: backend/app/models.py y migraciones Alembic hasta 0012. Tipos declarados en ORM; verificar el esquema real con Alembic antes de migrar. UUID se almacena como texto; fechas se generan en UTC desde la aplicación cuando corresponde, columnas DateTime sin timezone explícito. NN = no nulo, N = admite nulo, PK = primaria, FK = foránea, U = único, I = índice.

| Tabla.campo | Tipo | Restricción | Significado / default ORM |
| --- | --- | --- | --- |
| faena.id_faena | VARCHAR | PK | UUID |
| faena.nombre | VARCHAR(120) | NN,I | Nombre |
| faena.fecha_creacion | TIMESTAMP | NN | Fecha UTC |
| usuario.id_usuario | VARCHAR | PK | UUID |
| usuario.rol | VARCHAR(20) | NN,CHECK | operador por defecto; admin u operador |
| usuario.id_faena | VARCHAR | N,FK,I | faena; ON DELETE SET NULL; admin sin faena |
| usuario.microsoft_subject | VARCHAR(255) | N,U | Identificador legado |
| usuario.nombre | VARCHAR(120) | NN | Nombre |
| usuario.correo | VARCHAR(255) | NN,U parcial | Correo normalizado; único si hash no nulo |
| usuario.hash_contrasena | VARCHAR(255) | N | Hash Argon2 |
| usuario.fecha_creacion | TIMESTAMP | NN | Fecha UTC |
| mision.id_mision | VARCHAR | PK | UUID |
| mision.id_faena | VARCHAR | NN,FK,I | Faena propietaria |
| mision.nombre | VARCHAR(120) | NN,I | Nombre |
| mision.tramo | VARCHAR(120) | NN | Sin tramo |
| mision.estado | VARCHAR(30) | NN,I | uploaded, review |
| mision.fecha_creacion | TIMESTAMP | NN | Fecha UTC |
| imagen.id_imagen | VARCHAR | PK | UUID |
| imagen.id_mision | VARCHAR | NN,FK,I | Misión |
| imagen.nombre_archivo | VARCHAR(255) | NN | Nombre de usuario |
| imagen.ruta_almacenada | VARCHAR | NN | Ruta física registrada |
| imagen.tipo_contenido | VARCHAR(80) | NN | MIME; image/jpeg por defecto |
| imagen.ancho | INTEGER | NN | Píxeles originales |
| imagen.alto | INTEGER | NN | Píxeles originales |
| imagen.latitud | FLOAT | N | Grados decimales EXIF |
| imagen.longitud | FLOAT | N | Grados decimales EXIF |
| imagen.altitud | FLOAT | N | Reservado; carga no lo rellena |
| imagen.fecha_captura | TIMESTAMP | N | Reservado; carga no lo rellena |
| imagen.estado_proceso | VARCHAR(30) | NN,I | pending, completed |
| imagen.clave_analisis_s3 | VARCHAR(1024) | N | Clave JPEG derivado |
| imagen.criticidad_manual | VARCHAR(20) | N | critico, moderado, optimo |
| deteccion.id_deteccion | VARCHAR | PK | UUID |
| deteccion.id_imagen | VARCHAR | NN,FK,I | Imagen |
| deteccion.clase | VARCHAR(80) | NN,I | Etiqueta |
| deteccion.confianza | FLOAT | NN | 0..1 |
| deteccion.bbox_x | FLOAT | NN | Origen horizontal normalizado |
| deteccion.bbox_y | FLOAT | NN | Origen vertical normalizado |
| deteccion.bbox_ancho | FLOAT | NN | Ancho normalizado |
| deteccion.bbox_alto | FLOAT | NN | Alto normalizado |
| deteccion.estado_revision | VARCHAR(30) | NN,I | pending, confirmed, rejected |
| deteccion.estado_reparacion | VARCHAR(30) | NN,I | pending, repaired |
| deteccion.fecha_reparacion | TIMESTAMP | N | Fecha de reparación o null |
| informe.id_informe | VARCHAR | PK | UUID |
| informe.id_mision | VARCHAR | NN,FK,U,I | Una referencia por misión |
| informe.fecha_generacion | TIMESTAMP | NN | Última generación UTC |
| informe.clave_objeto_s3 | VARCHAR(1024) | NN | Clave PDF |
| informe.total_hallazgos | INTEGER | NN | Conteo, 0 por defecto |

Los estados y rangos descritos son reglas de aplicación, no necesariamente CHECK SQL. El CHECK de usuario limita roles y exige faena nula para admin; el requisito de faena de operador se valida en la API. La tabla alembic_version registra la revisión aplicada. No hay columna de creación de detección independiente: no interpretar created_at de la API como fecha almacenada de esa entidad sin consultar el serializador.

Ver [DER y migraciones](base-de-datos.md).
