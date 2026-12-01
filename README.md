# NeumaDiesel Vision

NeumaDiesel Vision sirve para inspeccionar caminos mineros con fotos de dron. Las imágenes se cargan por misión y el detector busca rocas sobre la pista. El operador puede revisar los hallazgos, verlos en el mapa si la foto tiene coordenadas GPS y descargar un informe PDF. Cada operador trabaja con las misiones de su faena.

## Tecnologías

| Parte | Herramientas |
| --- | --- |
| Interfaz | React, TypeScript, Vite y React Leaflet |
| API | Python, FastAPI y SQLModel |
| Base de datos | PostgreSQL y Alembic para las migraciones. En AWS se usa Amazon RDS. |
| Archivos | Almacenamiento local en desarrollo y Amazon S3 cuando se configura el bucket |
| Inferencia | Servicio independiente en Amazon EC2 para el despliegue remoto. El backend también admite un detector simulado para desarrollo. |

## Requisitos

- Python 3.12, la versión que usa el contenedor del backend.
- Node.js y npm para el frontend.
- Una base PostgreSQL accesible y un usuario con permisos para aplicar las migraciones.

Con el detector simulado puedes probar el flujo en local con PostgreSQL y el directorio de carga del backend.

## Inicio rápido

### 1. Instala el backend

Desde la raíz del repositorio, en Linux o macOS:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

En Windows, desde PowerShell:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

### 2. Configura PostgreSQL y la primera cuenta

Crea o ajusta `backend/.env` con los datos de tu base. Si el archivo ya existe, conserva sus valores y cambia solo los que necesites. Los valores de abajo son de referencia. Usa una clave de firma privada de al menos 32 caracteres.

```dotenv
DATABASE_URL=postgresql+psycopg://usuario:clave@localhost:5432/neumavisiondb
SECRET_KEY=una-clave-privada-de-al-menos-32-caracteres
DETECTOR_MODE=mock
```

Si usas el RDS de desarrollo, revisa que la URL seleccione `neumavisiondb` y confirma con `SELECT current_database()` que estás en esa base antes de migrar.

Desde `backend/`, con el entorno virtual activo, aplica las migraciones:

```bash
alembic upgrade head
```

Si la base es nueva, crea el primer administrador. El comando pide la contraseña en la terminal.

```bash
python -m app.cuentas crear --nombre "Administrador" --correo admin@empresa.cl --admin
```

### 3. Abre la aplicación

Desde la raíz del repositorio:

```bash
cd frontend
npm ci
npm run dev
```

Abre [localhost:5173](http://localhost:5173). Vite inicia el backend en el puerto 8000 si aún no está corriendo y redirige las solicitudes a `/api`. Entra con una cuenta existente o con el administrador que acabas de crear. Desde **Cuentas y accesos** puedes crear una faena y asignarle operadores.

## Documentación y pruebas

- [Arquitectura del sistema](docs/arquitectura.md) para conocer los componentes y cómo se comunican.
- [Backend](docs/backend.md) para consultar el DER, las rutas y la configuración.
- [Frontend](docs/frontend.md) para conocer las pantallas, la navegación y los estados de la interfaz.
- [Base de datos](docs/base-de-datos.md) para consultar el DER y las migraciones.
- [Infraestructura y despliegue](docs/infraestructura.md) para instalar y operar la plataforma en AWS.
- [Pipeline de IA](docs/pipeline-ia.md) para conocer los modelos, el procesamiento de las fotos y los resultados.
- [Casos de uso y requisitos](docs/casos-de-uso.md) para consultar los roles y las reglas de cada operación.
- [Pruebas y validación](docs/pruebas-y-validacion.md) para consultar los resultados y las métricas pendientes.
- [Mantenimiento y recuperación](docs/mantenimiento-y-recuperacion.md) para actualizar los servicios y restaurar datos.
- [Decisiones técnicas y mejoras](docs/decisiones-tecnicas.md) para revisar los límites y el trabajo pendiente.
- [Servicio de inferencia](inference/README.md) para configurar el procesamiento con los modelos.
- [API interactiva](http://localhost:8000/docs) con el backend local sin Docker. En el despliegue Docker, el puerto 8000 no se publica y Nginx solo reenvía `/api/`.

Para correr las pruebas del backend, ejecuta `python -m pytest -q` desde `backend/` con el entorno virtual activo.

## Guías de transferencia técnica

- [Índice documental](docs/README.md)
- [Integración con Jade](docs/integracion-inferencia.md)
- [Almacenamiento S3 y archivos locales](docs/almacenamiento-s3.md)
- [Diccionario de datos](docs/diccionario-de-datos.md)
- [Seguridad](docs/seguridad.md)
- [Flujos del backend](docs/flujos-backend.md)
- [Entrega y migración](docs/entrega-y-migracion.md)
- [Dockerización de Nina y Jade](docs/docker.md)

El despliegue actual de desarrollo en AWS está dockerizado y validado funcionalmente: Nina ejecuta FastAPI y Nginx, que sirve React compilado con Vite; Jade ejecuta la inferencia GPU con un Compose independiente. Vite sigue siendo la herramienta de desarrollo local y compilación. El acceso remoto empresarial y su configuración HTTPS quedan por definir. La documentación de entrenamiento de modelos se mantiene separada. No copiar credenciales o pesos privados a Git.

### Despliegue Docker en AWS

En Jade, desde la raíz del repositorio, ejecutar `docker compose -f inference/compose.yaml up -d --build --wait --wait-timeout 180`. En Nina, ejecutar `docker compose up -d --build --wait`. Antes de estos comandos, preparar los archivos de entorno, pesos, driver, GPU, base de datos y migraciones según [la guía de Docker](docs/docker.md). El frontend de Nina escucha en 127.0.0.1:8080 del anfitrión; usar acceso local, túnel SSH autorizado o un proxy externo configurado. RDS y S3 permanecen externos. No ejecutar simultáneamente los servicios anteriores y los nuevos en el mismo puerto.
