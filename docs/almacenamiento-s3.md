# Almacenamiento S3 y archivos locales

ANALYSIS_S3_BUCKET habilita S3 en Nina; vacío usa almacenamiento local. Jade no escribe directamente a S3.

| Objeto | Clave o ubicación | Referencia |
| --- | --- | --- |
| Original | originals/{mission_id}/{nombre físico UUID.ext} | imagen.ruta_almacenada permite reconstruir clave |
| JPEG de análisis | analysis/{mission_id}/{image_id}/{uuid}.jpg | imagen.clave_analisis_s3 |
| PDF | reports/{mission_id}/informe.pdf | informe.clave_objeto_s3 |
| Ancho de pista | JPEG y JSON junto a ruta local de imagen | ruta derivada por detector.width_paths |

Se conservan todos los originales, incluso sin hallazgos. En carga se escriben primero archivos locales, se validan con Pillow, se suben a S3 y se eliminan copias locales; después se confirma la transacción SQL. Durante inferencia e informe, use_original restaura temporalmente el original si falta y elimina la copia temporal al terminar el último consumidor. Los nombres físicos no son los nombres originales del usuario.

El navegador solicita archivos a Nina con Bearer; Nina valida pertenencia a la misión antes de leer S3 o disco. No se entregan URLs públicas permanentes. Las claves de análisis son únicas por ejecución; PDF se reemplaza en la misma clave. Sin bucket no se persiste un registro Informe por la descarga.

## Integridad y conservación

SQL y S3 no comparten transacción. Un fallo de carga o análisis puede dejar objetos huérfanos y los derivados locales pueden quedar modificados aunque falle SQL. Eliminar una misión borra filas y directorio local, no objetos S3. No existe limpieza automática. Definir retención, versionado y eliminación con el propietario de los datos; reconciliar las claves con RDS antes de borrar. No aplicar caducidad indiscriminada a originals/.

Respaldar también UPLOAD_DIR: contiene derivados de ancho y, sin S3, originales y análisis. Conservar nombres y rutas al migrar; si se modifica la raíz, adaptar referencias de forma controlada y validar con una copia. El bucket debe ser privado y Nina debe utilizar rol IAM con GetObject y PutObject limitados a los tres prefijos. Ver [seguridad](seguridad.md) y [recuperación](mantenimiento-y-recuperacion.md).
