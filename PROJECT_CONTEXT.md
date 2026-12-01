# Contexto vigente de NeumaVision

Plataforma web para inspección de caminos mineros mediante imágenes RGB de dron. El MVP recibe lotes de fotografías por misión, ejecuta inferencia remota, conserva originales, muestra hallazgos y genera informes PDF. El operador trabaja en una faena; el administrador tiene alcance global.

## Alcance implementado

- Inicio de sesión local, administración de faenas y cuentas.
- Misiones, carga de imágenes, extracción de latitud/longitud EXIF, persistencia y revisión.
- Inferencia remota con dos checkpoints, rocas sobre pista y fuera de pista como referencia, ancho de pista cuando disponible.
- Dashboard geolocalizado, reparación, criticidad manual y PDF.
- Control de Jade bajo demanda y apagado por inactividad.

No incluye automatización de dron/hangar, fotogrametría, reconstrucción 3D ni entrenamiento dentro del servicio. La documentación de entrenamiento se mantiene fuera del repositorio documental de la plataforma.

## Arquitectura vigente

React/TypeScript/Vite en navegador y Nina; Vite reenvía /api a FastAPI/Uvicorn. Nina utiliza PostgreSQL, S3 y HTTP privado a Jade, y administra su EC2. Jade no accede directamente a RDS ni S3. PostgreSQL contiene faena, usuario, mision, imagen, deteccion e informe; Alembic administra el esquema. El progreso es temporal en memoria. Reprocesar una misión revisada o reparada devuelve 409.

## Referencias canónicas

- [Arquitectura](docs/arquitectura.md)
- [Backend y API](docs/backend.md)
- [Frontend](docs/frontend.md)
- [Modelo de datos](docs/base-de-datos.md)
- [Pipeline de inferencia](docs/pipeline-ia.md)
- [Integración de inferencia](docs/integracion-inferencia.md)
- [Infraestructura](docs/infraestructura.md)
- [Reglas de negocio](docs/casos-de-uso.md)
- [Decisiones y límites](docs/decisiones-tecnicas.md)

Mantener el MVP simple, preservar autorización por faena, no introducir infraestructura o dependencias innecesarias. Docker Compose está disponible para Nina y Jade. Nina sirve el frontend con Nginx y Jade conserva systemd como alternativa. Consultar AGENTS.md antes de cambios.
