# 6. Infraestructura y despliegue

La plataforma se probó en AWS con dos instancias EC2. **Nina usó una `t3.medium`** para la API y **Jade una `g6.xlarge` con GPU** para la inferencia. La API accede a PostgreSQL en Amazon RDS y usa un bucket privado de Amazon S3 para las fotos originales, los JPEG de análisis remoto y los PDF.

## Red y permisos

| Conexión | Configuración |
| --- | --- |
| Navegador → aplicación | Servir la interfaz por HTTPS y redirigir `/api` a la API de Nina. |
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

Coloca los pesos de segmentación y detección en `inference/models/weights_seg.pt` y `inference/models/weights_det.pt`. Configura `INFERENCE_TOKEN` en el `.env` local de inferencia. La unidad systemd documentada carga ese archivo, precarga los modelos y arranca Uvicorn en el puerto 8001 con un worker. [Unidad systemd de Jade](../inference/README.md#jade)

### 2. Nina

Instala los requisitos del backend en un entorno virtual, siguiendo el inicio rápido. En Linux, el contenedor del proyecto sirve de referencia para las bibliotecas del sistema que necesita el procesamiento de imágenes. [Inicio rápido](../README.md#inicio-rápido) · [Dockerfile del backend](../backend/Dockerfile)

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

La API admite hasta 300 imágenes de 32 MiB cada una por misión. Si el proxy limita el cuerpo HTTP, su configuración debe contemplar el tamaño de los lotes esperados y el espacio adicional del formulario multipart.

La solicitud de detección espera el procesamiento de toda la misión. Ajusta el tiempo de espera del proxy para cubrir el arranque en frío de Jade y el análisis de todas las fotos. [Compilación del frontend](frontend.md#desarrollo-y-compilación)

## Verificación y operación

1. Desde Nina, consulta `/health` de Jade por su IP privada. Con la precarga habilitada, la ruta responde cuando los modelos están listos. Para revisar el arranque o el tiempo por foto, usa `sudo journalctl -u neumavision-inference -n 50` en Jade.
2. Comprueba que Nina responde en `/api/v1/health` y abre la aplicación. La ruta de salud de Nina informa la configuración. El inicio de sesión y una misión de prueba permiten verificar la conexión a la base y el flujo completo.
3. Crea una misión pequeña, sube una foto, ejecuta el análisis y recarga el detalle. Comprueba que se ven la imagen procesada y los resultados y que puedes descargar el PDF. Si S3 está configurado, verifica los objetos de esa misión en el bucket.
4. Si Nina administra Jade, prueba el arranque bajo demanda con Jade detenida. Desde **Administración** puedes consultar su estado, encenderla, apagarla y ajustar el plazo de inactividad. El ajuste hecho desde la interfaz se conserva mientras el proceso de Nina siga en ejecución.

Para actualizar ambos servicios, prepara la misma revisión en las dos instancias, actualiza Jade primero y verifica su salud. Aplica las migraciones que requiera esa revisión antes de poner en servicio el backend actualizado. Vuelve a comprobar el flujo con una misión pequeña. [Guía de inferencia](../inference/README.md#despliegue-en-ec2-con-nina-y-jade)
