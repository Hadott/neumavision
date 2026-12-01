# Dockerización de Nina y Jade

Docker Compose ejecuta un proceso de FastAPI y sirve la compilación de React con Nginx. Nginx publica el puerto 8080 en la interfaz local, conserva las rutas de la SPA y reenvía `/api` por la red interna de Compose. Jade ejecuta la inferencia en su EC2 con un Compose independiente y acceso a la GPU. PostgreSQL y los objetos permanecen en RDS y S3.

## Preparar el entorno

- Instala Docker Engine con Docker Compose v2 en el host de Nina.
- Usa el `backend/.env` local existente con los valores descritos en la guía de infraestructura. Configura `DATABASE_URL` con el destino de RDS y `DETECTOR_MODE=remote` con la URL y el token de Jade. Desde un contenedor, `localhost` apunta al propio contenedor.
- Si usas el rol IAM de Nina, verifica que el contenedor pueda obtener sus credenciales mediante IMDSv2. En una red bridge de Docker, esto suele requerir un límite de saltos de respuesta de 2. [Configuración de IMDSv2 en AWS](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instancedata-data-retrieval.html)
- Compose monta `backend/data` en `/app/data`. Conserva ese directorio al actualizar y, si usas `UPLOAD_DIR`, configúralo bajo `/app/data`. La imagen de la API admite los modos `remote` y `mock`. Los modelos locales se ejecutan con la instalación mediante entorno virtual.

Consulta la [configuración de Nina y Jade](infraestructura.md#instalación).

## Construir y arrancar

Desde la raíz del repositorio:

```bash
docker compose config --quiet
docker compose build
```

Si necesitas aplicar migraciones al RDS de desarrollo, verifica primero que la consulta siguiente devuelva `neumavisiondb`:

```bash
docker compose run --rm backend python -c "from app.database import engine; from sqlalchemy import text; connection = engine.connect(); print(connection.execute(text('SELECT current_database()')).scalar_one()); connection.close()"
docker compose run --rm backend alembic upgrade head
```

Para una base nueva, crea el primer administrador con `docker compose run --rm backend python -m app.cuentas crear --nombre "Administrador" --correo admin@empresa.cl --admin`.

```bash
docker compose up -d --wait
curl --fail http://127.0.0.1:8080/api/v1/health
```

Abre `http://127.0.0.1:8080` desde Nina o mediante un túnel SSH. Para dar acceso a usuarios remotos, coloca un proxy HTTPS delante del puerto local. Nginx admite hasta 1 GiB por solicitud a la API y espera hasta una hora entre lecturas de la respuesta. Si hay otro proxy por delante, configura sus límites para las cargas y la duración del análisis.

## Operación

- Consulta los registros con `docker compose logs -f backend frontend`.
- Para actualizar, construye la revisión elegida, aplica las migraciones que correspondan y ejecuta `docker compose up -d --wait`. Para recuperar una revisión anterior, comprueba primero que sea compatible con el esquema de la base.
- Para detener los contenedores, ejecuta `docker compose down`.
- Tras arrancar, verifica el inicio de sesión y procesa una misión pequeña para comprobar RDS, S3, Jade y la descarga del PDF. La ruta de salud solo comprueba que la API responde.

## Dockerizar Jade

En Jade, usa la misma revisión que en Nina. Instala Docker Engine, Compose v2.30 o posterior y NVIDIA Container Toolkit configurado para Docker. Comprueba con `nvidia-smi` que el driver detecta la GPU. La imagen usa Python 3.12, PyTorch 2.8.0 y CUDA 12.6. [GPU en Compose](https://docs.docker.com/compose/how-tos/gpu-support/) · [Versiones de PyTorch](https://pytorch.org/get-started/previous-versions/)

- Conserva `inference/.env` con el mismo `INFERENCE_TOKEN` que usa Nina. Los dos checkpoints se montan desde `inference/models/` en modo de solo lectura y persisten al reconstruir el contenedor.
- Permite TCP 8001 en el security group de Jade únicamente desde Nina y configura `INFERENCE_URL` en Nina con la dirección privada de Jade. El contenedor publica 8001 en Jade.
- Si Jade ya sirve inferencia mediante systemd, construye y verifica el acceso a la GPU antes del cambio. Durante el cambio, libera el puerto parando y deshabilitando la unidad anterior con `sudo systemctl disable --now neumavision-inference`.

Desde la raíz del repositorio en Jade:

```bash
docker compose -f inference/compose.yaml config --quiet
docker compose -f inference/compose.yaml build
docker compose -f inference/compose.yaml run --rm --no-deps inference nvidia-smi
docker compose -f inference/compose.yaml up -d --wait --wait-timeout 180
docker compose -f inference/compose.yaml logs --tail 50 inference
curl --fail http://127.0.0.1:8001/health
```

El arranque comprueba que PyTorch puede reservar un tensor en CUDA y carga ambos modelos antes de responder a `/health`. Los registros muestran la GPU y las versiones de PyTorch y CUDA. Habilita el arranque de Docker con `sudo systemctl enable --now docker` para que su política `unless-stopped` vuelva a iniciar el contenedor después de un ciclo de EC2. Para revertir el cambio en Jade, ejecuta `docker compose -f inference/compose.yaml down` y vuelve a habilitar la unidad systemd anterior.

## Procedimiento de validación y medición reproducible (para futuras instalaciones)

1. Desde Nina, consulta `/health` en la dirección privada de Jade. Abre la aplicación, inicia sesión con una cuenta de prueba y crea una misión con un lote conocido de fotografías reales.
2. Ejecuta el análisis, verifica las detecciones y descarga el PDF. Comprueba que S3 recibió los originales, los JPEG procesados y el informe de la misión.
3. En Jade, descarga los tiempos de esa ejecución con `docker compose -f inference/compose.yaml logs --since 15m --no-color inference`. Compara la mediana de los mensajes `inferencia … s` con la referencia de **2 s por imagen**, usando las mismas fotos y ambos servicios ya calientes. Registra el tamaño del lote, la primera foto por separado, la mediana y el tiempo total de misión. El cálculo de ancho, la espera por los modelos, el arranque en frío y la transferencia tienen tiempos distintos. Usa una misión nueva para cada repetición.

## Verificación realizada

- **Nina.** Se construyeron y arrancaron ambas imágenes con Docker Compose. Se verificó que Nginx sirve la SPA y reenvía `/api/v1/health`. Desde el contenedor del backend se comprobó la conexión a RDS, la lectura de metadatos de un objeto en S3 y el acceso a `/health` de Jade.
- **Jade.** El contenedor arrancó con una NVIDIA L4, PyTorch `2.8.0+cu126` y CUDA `12.6`. La API respondió después de precargar los dos checkpoints montados en solo lectura. La unidad systemd anterior quedó deshabilitada.
- **Misión de prueba, 1 de diciembre de 2026.** La solicitud de análisis devolvió HTTP 200 y la misión pasó a Revisión con las cuatro imágenes procesadas. En Nina transcurrieron 9,96 s entre la primera consulta de progreso y la respuesta final. El equipo confirma un rendimiento promedio aproximado de 2 s por imagen en el despliegue dockerizado con NVIDIA L4. El intervalo de 9,96 s incluye el seguimiento del análisis y no es una mediana de inferencia. No se ha aportado la mediana de los logs y no es un requisito para registrar la validación funcional ya realizada.

## Consideraciones para mantenimiento

La referencia de despliegue es compose.yaml en Nina e inference/compose.yaml en Jade. Los servicios tienen restart: unless-stopped, pero un contenedor eliminado mediante down debe recrearse con up. Los healthchecks no reinician automáticamente un contenedor marcado unhealthy. No ejecutar down en una misión activa. Conservar backend/data e inference/models y los archivos de entorno fuera de Git; comprobar que las rutas históricas de RDS siguen resolviendo en el nuevo montaje. Registrar versiones de imágenes y dependencias si se requiere reproducir exactamente el entorno. El acceso remoto HTTPS y la capacidad final de cargas se deciden en la infraestructura receptora.
