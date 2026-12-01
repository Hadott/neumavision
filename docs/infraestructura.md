# 6. Infraestructura y despliegue

La plataforma se probó en AWS con dos instancias EC2. **Nina usó una `t3.medium`** para la API y **Jade una `g6.xlarge` con GPU** para la inferencia. La API accede a PostgreSQL en Amazon RDS y usa un bucket privado de Amazon S3 para las fotos originales, los JPEG de análisis remoto y los PDF.

## Red y permisos

| Conexión | Configuración |
| --- | --- |
| Navegador → aplicación | Nginx en 127.0.0.1:8080 del host Nina; acceso local o túnel SSH autorizado. Para acceso remoto empresarial, configurar un proxy HTTPS. |
| Nina → Jade | Usar la IP privada de Jade cuando las instancias comparten VPC. Permitir TCP 8001 en Jade desde Nina. |
| Nina → RDS | Permitir TCP 5432 hacia PostgreSQL desde Nina. Para acceso directo desde un PC al RDS de desarrollo, limitar la entrada a su IP pública como `/32`. |
| Nina → S3 | Usar el rol de la instancia con permisos `s3:GetObject` y `s3:PutObject` sobre los prefijos `originals/*`, `analysis/*` y `reports/*` del bucket privado. |

Para administrar Jade desde Nina, el rol de Nina necesita `ec2:DescribeInstances` y los permisos `ec2:StartInstances` y `ec2:StopInstances` limitados a Jade. La consulta de especificaciones usa `ec2:DescribeInstanceTypes`. [Permisos del despliegue](../inference/README.md#nina)

## Instalación

### 1. Jade

Usa el mismo checkout en ambas instancias. En Jade, desde la raíz del repositorio, instala las dependencias de inferencia.

```bash
python3 -m venv inference/.venv
inference/.venv/bin/python -m pip install -r inference/requirements.txt
```

Coloca los pesos de segmentación y detección en `inference/models/weights_seg.pt` y `inference/models/weights_det.pt`. Configura `INFERENCE_TOKEN` en el `.env` local de inferencia. En el despliegue vigente, Compose carga ese archivo, monta los pesos en solo lectura, verifica CUDA y precarga los modelos antes de arrancar Uvicorn en el puerto 8001 con un worker. La unidad systemd anterior permanece deshabilitada y se documenta como alternativa de reversión. [Unidad systemd de Jade](../inference/README.md#jade)

### 2. Nina

Para el despliegue vigente, instala Docker Engine y Compose v2 y sigue la guía de Docker. Los comandos con entorno virtual de esta sección se conservan exclusivamente para desarrollo sin Docker o recuperación de la configuración anterior. [Inicio rápido](../README.md#inicio-rápido) · [Dockerización de Nina](docker.md)

Configura las variables en `backend/.env`. Conserva los valores del archivo existente y ajusta solo los que correspondan al despliegue.

| Variable | Valor o uso |
| --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL. En el RDS de desarrollo, la base de la aplicación es `neumavisiondb`. |
| `SECRET_KEY` | Clave privada de firma de al menos 32 caracteres. |
| `DETECTOR_MODE` | `remote`. |
| `INFERENCE_URL` | URL interna de Jade, con el puerto 8001. |
| `INFERENCE_TOKEN` | El mismo token configurado en Jade. |
| `ANALYSIS_S3_BUCKET` | Nombre del bucket privado. |
| `JADE_INSTANCE_ID`, `JADE_REGION` | Identificador y región de Jade si Nina administra la instancia. |
| `JADE_START_TIMEOUT`, `INFERENCE_TIMEOUT` | Tiempo máximo de arranque y tiempo máximo de inferencia por foto. Ambos tienen un valor inicial de 300 segundos. |
| `JADE_IDLE_TIMEOUT_SECONDS` | Tiempo de inactividad antes del apagado. El valor inicial es 1200 segundos. Con `0` se desactiva el apagado automático. |

Antes de aplicar migraciones en el RDS de desarrollo, revisa la URL y confirma con `SELECT current_database()` que el destino es `neumavisiondb`. Desde `backend/`, con el entorno virtual activo, aplica `alembic upgrade head`. Si la base es nueva, crea el primer administrador con el comando del inicio rápido. [Migraciones](base-de-datos.md#migraciones) · [Inicio rápido](../README.md#inicio-rápido)

Para servir la API detrás de un proxy que corre en Nina, el comando de arranque desde `backend/` es:

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1
```

Cuando Nina administra Jade, usa un solo proceso de backend con un worker. El progreso y la coordinación del encendido y apagado se mantienen en memoria.

### 3. Frontend y proxy

Desde `frontend/`, ejecuta `npm ci` y `npm run build`. Publica el contenido de `dist/` en el servidor web. Configura el fallback a `index.html` para las rutas de la interfaz y envía `/api` al backend conservando el prefijo.

La solicitud de detección espera el procesamiento de toda la misión. Ajusta el tiempo de espera del proxy para cubrir el arranque en frío de Jade y el análisis de todas las fotos. [Compilación del frontend](frontend.md#desarrollo-y-compilación)

## Verificación y operación

1. Desde Nina, consulta `/health` de Jade por su IP privada. Con la precarga habilitada, la ruta responde cuando los modelos están listos. Para revisar el arranque o el tiempo por foto, usa `sudo journalctl -u neumavision-inference -n 50` en Jade.
2. Comprueba que Nina responde en `/api/v1/health` y abre la aplicación. La ruta de salud de Nina informa la configuración. El inicio de sesión y una misión de prueba permiten verificar la conexión a la base y el flujo completo.
3. Crea una misión pequeña, sube una foto, ejecuta el análisis y recarga el detalle. Comprueba que se ven la imagen procesada y los resultados y que puedes descargar el PDF. Si S3 está configurado, verifica los objetos de esa misión en el bucket.
4. Si Nina administra Jade, prueba el arranque bajo demanda con Jade detenida. Desde **Administración** puedes consultar su estado, encenderla, apagarla y ajustar el plazo de inactividad. El ajuste hecho desde la interfaz se conserva mientras el proceso de Nina siga en ejecución.

Para actualizar ambos servicios, prepara la misma revisión en las dos instancias, actualiza Jade primero y verifica su salud. Aplica las migraciones que requiera esa revisión antes de poner en servicio el backend actualizado. Vuelve a comprobar el flujo con una misión pequeña. [Guía de inferencia](../inference/README.md#despliegue-en-ec2-con-nina-y-jade)

## Inventario del entorno de desarrollo (informado por el equipo)

| Recurso | Configuración |
| --- | --- |
| Región | us-east-2 |
| Nina | EC2 t3.medium, Ubuntu, plataforma |
| Jade | EC2 g6.xlarge, Ubuntu, NVIDIA L4 |
| RDS | PostgreSQL 18.3, db.t4g.micro, us-east-2a |
| S3 | Bucket privado, nombre configurable |
| Proxy actual | Nginx, host 127.0.0.1:8080 → contenedor 80 → /api/ → backend:8000 por red Docker |
| Capacidad de disco/RDS | Dimensionar según volumen y retención requeridos por NeumaDiesel |
| CUDA/PyTorch | CUDA 12.6, PyTorch 2.8.0+cu126 y torchvision 0.23.0, Python 3.12; configuración probada por el equipo en Jade. |
| Docker | Compose para Nina con FastAPI y Nginx, y para Jade con CUDA. Ver [guía de Docker](docker.md). |

La configuración de producción de NeumaDiesel no está decidida. Los tipos anteriores son referencia, no capacidad mínima garantizada. Registrar versión Ubuntu, Python, Node, CUDA/PyTorch y driver en el acta de despliegue. Para verificar en Jade:

```bash
cat /etc/os-release
nvidia-smi
docker compose -f inference/compose.yaml exec inference python -c 'import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available())'
```

Ejecutar desde la raíz del checkout de Jade, con el contenedor en ejecución. nvidia-smi informa la compatibilidad CUDA del driver, no necesariamente el runtime que usa PyTorch.

### Puesta en marcha sin Docker (desarrollo local o alternativa anterior)

Desde frontend/, npm ci y npm run dev. Vite escucha en 0.0.0.0:5173; si Uvicorn no está disponible y no se define BACKEND_URL, intenta iniciarlo desde backend/.venv o backend/venv. Alternativamente iniciar Uvicorn manualmente con el comando anterior y luego Vite. No iniciar procesos duplicados. Verificar con ss -tlnp y curl http://127.0.0.1:8000/api/v1/health. La ruta /health no verifica RDS ni S3.

El despliegue vigente de Nina utiliza Docker Compose y Nginx; seguir la [guía de Docker](docker.md), no los comandos de entorno virtual anteriores. Antes de exponer el sistema a usuarios finales, definir HTTPS, autenticación, firewall, límites de cuerpo y timeout. Mantener 8000 sin publicación en el host y 8001 restringido a Nina por security group. Evitar publicar 5432.

### Aprovisionamiento de referencia

1. Definir cuenta, región, presupuesto, VPC y subredes; crear security groups por componente. RDS debe usar un grupo de subredes válido y preferiblemente no ser público.
2. Crear RDS PostgreSQL, base de aplicación y usuario de migración/aplicación; validar conexión desde Nina. El nombre de referencia de desarrollo es neumavisiondb, no un requisito para producción.
3. Crear bucket privado con bloqueo de acceso público, cifrado y política de retención. Asignar rol de instancia Nina con permisos de objetos y control de Jade según [seguridad](seguridad.md).
4. Crear Nina y Jade con almacenamiento persistente suficiente, Ubuntu y runtime requerido. Instalar driver NVIDIA en Jade y validar CUDA desde PyTorch.
5. Configurar secretos fuera de Git, instalar los servicios, aplicar migraciones y crear el primer administrador. Realizar las pruebas de aceptación antes de abrir acceso.
6. Configurar supervisión, backups y recuperación según [mantenimiento](mantenimiento-y-recuperacion.md). Ver [entrega y migración](entrega-y-migracion.md).

No hay infraestructura como código en la revisión auditada. Los recursos AWS y sus políticas deberán configurarse en la cuenta de destino.

## Despliegue vigente con contenedores

| Host | Compose | Servicios | Persistencia |
| --- | --- | --- | --- |
| Nina | compose.yaml | backend y frontend | ./backend/data → /app/data |
| Jade | inference/compose.yaml | inference, gpus: all | inference/models → /app/inference/models (solo lectura) |

Los servicios usan restart: unless-stopped y un worker Uvicorn por proceso. Nina emplea requirements-runtime.txt (sin PyTorch ni Ultralytics) y Jade instala PyTorch 2.8.0 y torchvision 0.23.0 desde el índice cu126. Los Dockerfiles usan Python 3.12 Slim Bookworm; el frontend usa Node 22 para build y Nginx stable-alpine para ejecución. RDS y S3 no se dockerizan.

En Nina, verificar el acceso del contenedor al rol IAM mediante IMDSv2 (en bridge puede requerir hop limit 2). Conservar el directorio backend/data y comprobar que las rutas registradas en RDS resuelven dentro del contenedor, especialmente para misiones anteriores. No se ha acreditado una migración de todos los archivos históricos.

En Jade, instalar driver NVIDIA y NVIDIA Container Toolkit en el host, Compose v2.30 o posterior; habilitar Docker al arrancar. No iniciar simultáneamente la antigua unidad neumavision-inference y el contenedor. El acceso externo a la interfaz no está definido por los Compose existentes. Consultar [Docker](docker.md) para los comandos, comprobaciones y reversión.
