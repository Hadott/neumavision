# 11. Mantenimiento y recuperación

Esta guía cubre las actualizaciones de Nina y Jade, el diagnóstico de fallos y la recuperación de misiones. Para recuperar una misión hacen falta sus registros en PostgreSQL y los archivos que esos registros referencian.

## Actualizar la plataforma

1. Registra la revisión de Git que corre en cada instancia y la revisión de base de datos que devuelve `alembic current`. Guarda un respaldo antes de aplicar cambios de esquema.
2. Prepara la misma revisión del repositorio en Nina y Jade. Espera a que terminen las misiones activas antes de reiniciar los servicios.
3. Actualiza Jade primero. Si cambian los pesos, registra qué archivos se desplegaron. Reinicia `neumavision-inference` y comprueba que `/health` responde desde Nina.
4. Si hay migraciones, valida el destino con `SELECT current_database()`. En el RDS de desarrollo debe devolver `neumavisiondb`. Ejecuta `alembic upgrade head` desde `backend/` con el entorno virtual activo.
5. Reinicia la API de Nina y publica la compilación del frontend de esa revisión. Prueba el acceso y una misión pequeña con carga, análisis, vista de evidencia y descarga del PDF.

Para volver a una versión anterior, comprueba primero que el código anterior sea compatible con el esquema instalado. Si el cambio de esquema exige recuperar un respaldo, valida la restauración en una instancia aparte. La migración `20261125_0012` carece de reversión en Alembic. [Despliegue](infraestructura.md) · [Migraciones](base-de-datos.md#migraciones)

## Diagnosticar fallos

| Síntoma | Dónde revisar |
| --- | --- |
| La aplicación abre, pero el inicio de sesión falla | Comprueba que el proxy reenvía `/api` y revisa los logs de Nina. Si falla el acceso a PostgreSQL, verifica el destino, la conectividad y la revisión de Alembic. `/api/v1/health` por sí sola solo confirma que la API responde. |
| Jade queda arrancando o no responde | Revisa su estado en EC2. Desde Nina, prueba `/health` por la IP privada y el puerto 8001. En Jade, consulta `sudo journalctl -u neumavision-inference -n 50` para ver errores al cargar los modelos o iniciar el servicio. |
| Una misión falla durante el análisis | Revisa los logs de Nina y Jade. Comprueba si el original se pudo leer, si Jade devolvió una máscara y si Nina pudo guardar los resultados. Ante un timeout del proxy, revisa si el análisis sigue activo antes de volver a iniciarlo. |
| Falta una imagen o el PDF | Verifica que exista la clave esperada en S3 y que el rol de Nina tenga acceso. Revisa también `UPLOAD_DIR` en despliegues con archivos locales o para los derivados de ancho de pista. |

## Qué respaldar

| Datos | Respaldo |
| --- | --- |
| PostgreSQL | Verifica que RDS tenga respaldos automáticos y toma una instantánea manual antes de migraciones que cambien datos o estructura. Registra el momento del respaldo. |
| Archivos en S3 | Conserva copias de los prefijos `originals/`, `analysis/` y `reports/` con sus claves. Si el bucket tiene versionado, verifica qué versiones están disponibles y cuánto tiempo se conservan. |
| Archivos locales y configuración | Guarda una copia de `UPLOAD_DIR` si contiene originales o derivados que quieras conservar. Resguarda por separado los `.env`, la configuración del proxy y las unidades de servicio. Conserva los dos pesos de Jade junto con la revisión que los usa. |

La retención de RDS, el versionado de S3 y la frecuencia de copias deben comprobarse en el entorno correspondiente.

## Restaurar una copia

1. Elige un punto de recuperación y anota su fecha y hora. Desde RDS, restaura una instantánea o usa la restauración a un punto en el tiempo si está disponible. Ambas opciones crean una instancia nueva. Conserva la instancia original mientras validas la copia. [Restaurar una instantánea en RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_RestoreFromSnapshot.html) · [Restaurar RDS a un punto en el tiempo](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html)
2. Configura el acceso a la instancia restaurada y verifica el nombre de la base y la revisión de Alembic. Usa una versión de la aplicación compatible con esa revisión.
3. Recupera los archivos correspondientes al punto elegido. Conserva las claves que figuran en la base y comprueba que Nina puede acceder a ellas. Si S3 conserva una versión anterior, puedes copiarla como versión actual de la misma clave. Para validar sin tocar los archivos activos, usa un bucket aparte. [Recuperar versiones de S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/RestoringPreviousVersions.html)
4. Antes de cambiar la conexión de Nina, prueba la copia restaurada. Inicia sesión, revisa una misión existente, abre un original y su imagen de análisis, comprueba las restricciones por faena y descarga un informe. Usa una misión de prueba para verificar que también funcionan las escrituras.
5. Una vez validada la copia, dirige Nina a la base y al bucket recuperados, reinicia la API y repite las comprobaciones. Registra desde qué punto se restauró y qué datos quedaron fuera de ese punto.

El reprocesamiento se bloquea con HTTP 409 si existen revisiones o reparaciones registradas. Las detecciones pendientes pueden sustituirse; no existe un historial de versiones de detecciones. Para recuperar estados históricos, utiliza un respaldo compatible de PostgreSQL. [Flujo de misiones](backend.md#flujo-de-una-misión)

## Controles operacionales adicionales

- Antes de migrar, detener nuevas cargas y análisis; esperar trabajos activos y tomar un punto coherente de RDS, S3 y UPLOAD_DIR. Las transacciones SQL no abarcan S3 ni archivos locales.
- Los JPEG y JSON de ancho de pista permanecen locales incluso con S3. Conservar su ubicación relativa y los nombres físicos de originales; respaldar el directorio completo si se requiere recuperar la evidencia.
- Los objetos S3 de misiones eliminadas, cargas fallidas o análisis sustituidos pueden quedar huérfanos. Inventariar y cotejar contra RDS antes de cualquier limpieza; no aplicar una regla de borrado masivo a originales activos.
- Si el proxy corta una solicitud, consultar progreso y registros antes de reintentar. Si Nina reinicia, el progreso se pierde; verificar estado persistido y archivos derivados.
- Consultar espacio libre con df -h; comprobar logs mediante Docker Compose (ver sección de operación); journalctl se reserva para el servicio anterior en una reversión.
- Definir RPO/RTO, retención, responsable y periodicidad de restauración con NeumaDiesel. No se ha acreditado un ensayo de recuperación en esta revisión.

Para cambios de infraestructura, ver [entrega y migración](entrega-y-migracion.md).

## Operación vigente con Docker Compose

Desde la raíz del repositorio, consultar en Nina:

```bash
docker compose ps
docker compose logs --tail 100 backend frontend
curl --fail http://127.0.0.1:8080/api/v1/health
```

En Jade:

```bash
docker compose -f inference/compose.yaml ps
docker compose -f inference/compose.yaml logs --tail 100 inference
docker compose -f inference/compose.yaml exec inference nvidia-smi
curl --fail http://127.0.0.1:8001/health
```

Estos sustituyen las consultas de la unidad systemd anterior para el despliegue vigente. La unidad anterior permanece deshabilitada y solo se usa para reversión. Actualizar ambos hosts con la misma revisión, respaldar datos antes de migrar, construir imágenes, validar esquema y ejecutar up -d --wait según [Docker](docker.md). Evitar detener servicios con análisis activos. Para recuperación, conservar backend/data (montado /app/data), inference/models de solo lectura, archivos de entorno seguros, RDS y S3. No asumir que eliminar contenedores elimina o respalda datos persistentes.

Si falla el acceso AWS desde Nina, comprobar el rol de instancia e IMDSv2 desde el contenedor. Si falla CUDA, comprobar driver, NVIDIA Container Toolkit y logs de precarga. Si hay HTTP 413, revisar límite Nginx de 1 GiB por solicitud y proxy externo, si existe. Si hay 502/504, revisar salud backend/Jade, conectividad y tiempos de espera. La política restart: unless-stopped no sustituye la supervisión de salud.
