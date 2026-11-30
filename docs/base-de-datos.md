# 5. Base de datos

NeumaVision usa PostgreSQL para guardar las cuentas, las misiones y los resultados de las inspecciones. Las fotos y los PDF se guardan como archivos. La base conserva los metadatos y las referencias para recuperarlos.

## Modelo entidad-relación

El diagrama muestra las tablas y relaciones que define el repositorio. La tabla `alembic_version` guarda la revisión aplicada a cada base.

```mermaid
erDiagram
    FAENA o|--o{ USUARIO : agrupa
    FAENA ||--o{ MISION : contiene
    MISION ||--o{ IMAGEN : contiene
    IMAGEN ||--o{ DETECCION : tiene
    MISION ||--o| INFORME : genera

    FAENA {
        varchar id_faena PK
        varchar nombre
        timestamp fecha_creacion
    }

    USUARIO {
        varchar id_usuario PK
        varchar rol
        varchar id_faena FK "Opcional"
        varchar microsoft_subject UK "Opcional"
        varchar nombre
        varchar correo
        varchar hash_contrasena "Opcional"
        timestamp fecha_creacion
    }

    MISION {
        varchar id_mision PK
        varchar id_faena FK
        varchar nombre
        varchar tramo
        varchar estado
        timestamp fecha_creacion
    }

    IMAGEN {
        varchar id_imagen PK
        varchar id_mision FK
        varchar nombre_archivo
        varchar ruta_almacenada
        varchar tipo_contenido
        integer ancho
        integer alto
        float latitud "Opcional"
        float longitud "Opcional"
        float altitud "Opcional"
        timestamp fecha_captura "Opcional"
        varchar estado_proceso
        varchar clave_analisis_s3 "Opcional"
        varchar criticidad_manual "Opcional"
    }

    DETECCION {
        varchar id_deteccion PK
        varchar id_imagen FK
        varchar clase
        float confianza
        float bbox_x
        float bbox_y
        float bbox_ancho
        float bbox_alto
        varchar estado_revision
        varchar estado_reparacion
        timestamp fecha_reparacion "Opcional"
    }

    INFORME {
        varchar id_informe PK
        varchar id_mision FK, UK
        timestamp fecha_generacion
        varchar clave_objeto_s3
        integer total_hallazgos
    }
```

**PK** indica clave primaria, **FK** clave foránea y **UK** restricción de unicidad.

- Los IDs son UUID guardados como texto.
- `usuario.id_faena` admite `NULL`. Los administradores lo tienen vacío. Para acceder a una faena, el operador debe estar asignado a ella.
- `usuario.microsoft_subject` es único cuando tiene valor. El correo es único entre las cuentas con `hash_contrasena` registrado.
- Una faena puede existir antes de tener misiones, y una misión puede existir antes de recibir imágenes.
- La detección toma la ubicación de la foto. Las coordenadas de su caja se guardan normalizadas.
- `informe.id_mision` es único. Si la misión tiene informe, `clave_objeto_s3` indica dónde está el PDF. [Modelos](../backend/app/models.py) · [Migraciones](../backend/alembic/versions/)

## Qué guarda cada tabla

| Tabla | Datos que guarda |
| --- | --- |
| `faena` | Nombre y fecha de creación de la faena. |
| `usuario` | Datos de la cuenta, rol, faena asignada y credenciales o identificador de Microsoft, según la cuenta. |
| `mision` | Faena, nombre, tramo, estado y fecha de creación de la inspección. |
| `imagen` | Nombre del archivo, dimensiones, referencia al original, datos EXIF disponibles, estado de procesamiento, referencia al JPEG de análisis y criticidad manual. |
| `deteccion` | Clase, confianza, caja delimitadora y estados de revisión y reparación. |
| `informe` | Fecha de generación, clave de S3 y total de hallazgos del PDF asociado a la misión. |

## Integridad y acceso

La faena de una detección se obtiene siguiendo la relación `deteccion → imagen → mision → faena`. El backend usa esa relación y la cuenta autenticada para controlar el acceso. La relación de usuario a faena tiene `ON DELETE SET NULL`. Desde la API, solo se pueden borrar faenas sin usuarios ni misiones.

Al borrar una misión, el backend elimina primero sus detecciones, imágenes e informe y confirma los cambios en una transacción. También borra el directorio local de la misión. Los objetos de S3 quedan en el bucket. [Rutas de misiones](../backend/app/api/missions.py) · [Rutas de cuentas](../backend/app/api/auth.py)

## Migraciones

| Revisiones | Cambio |
| --- | --- |
| `0001` a `0003` | Crean el esquema inicial y pasan los nombres de tablas y columnas a español. |
| `0004` a `0005` | Agregan el estado y la fecha de reparación. |
| `0006` a `0008` | Agregan el rol histórico de faena, la criticidad manual y la referencia al JPEG de análisis en S3. |
| `0009` a `0011` | Incorporan la identidad de Microsoft, la tabla histórica de operadores y las cuentas locales con contraseña. |
| `20261125_0012` | Renombra `operador` a `usuario`, traslada las cuentas de administrador y retira las credenciales de `faena`. |

La revisión más reciente del repositorio es `20261125_0012`. La revisión aplicada en RDS se puede consultar con `alembic current`. La migración `0012` requiere una copia previa para recuperar los correos y hashes históricos de `faena`. Su función de reversión detiene el proceso. [Migración de usuarios](../backend/alembic/versions/20261125_0012_usuario.py)

### Consultar y aplicar una revisión

Desde `backend/`, con el entorno virtual activo, Alembic usa la conexión configurada en `DATABASE_URL`. Para el RDS de desarrollo, comprueba primero que la URL seleccione `neumavisiondb` y que esta consulta devuelva ese mismo nombre.

```sql
SELECT current_database();
```

Después, compara la revisión aplicada con la disponible en el código. Ejecuta el último comando cuando corresponda actualizar el esquema.

```bash
alembic current
alembic heads
alembic upgrade head
```

## Diccionario de datos y convenciones

Ver [diccionario de datos](diccionario-de-datos.md) para tipos, nulabilidad, restricciones y significado por columna. El campo microsoft_subject es legado del esquema; la autenticación vigente es local con correo y contraseña. La carga actual extrae latitud y longitud, no rellena automáticamente altitud ni fecha_captura. Las cajas se normalizan respecto a las dimensiones originales. No existe un registro independiente de trabajos de inferencia ni una tabla de auditoría de eventos.

PostgreSQL 18.3 en db.t4g.micro es la configuración de desarrollo informada por el equipo; dimensionar la capacidad de destino según requisitos.
