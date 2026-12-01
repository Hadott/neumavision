# Configuración de PostgreSQL en AWS RDS

La guía vigente se encuentra en [infraestructura](docs/infraestructura.md), [base de datos](docs/base-de-datos.md) y [entrega y migración](docs/entrega-y-migracion.md).

Entorno de desarrollo informado: PostgreSQL 18.3, db.t4g.micro, us-east-2a, base neumavisiondb. La capacidad de destino se define según las necesidades de NeumaDiesel.

Crear primero la instancia y la base de aplicación con un usuario autorizado; Alembic crea o migra tablas, no crea la base a la que se conecta. Preferir RDS privado accesible desde Nina mediante security groups. Para administración externa usar un canal privado autorizado; una regla de entrada no hace accesible una instancia privada.

Configurar DATABASE_URL y SECRET_KEY en backend/.env, comprobar SELECT current_database(), ejecutar alembic current, alembic heads y alembic upgrade head desde backend/. La migración 0012 no dispone de reversión; respaldar antes de actualizar una base existente. No asumir elegibilidad para niveles gratuitos de AWS.

Si hay problemas, revisar DNS, conectividad, credenciales, nombre de base y versión de Alembic. No versionar secretos.

En el despliegue Docker vigente, ejecutar las comprobaciones y Alembic dentro del servicio backend mediante `docker compose run --rm backend alembic current`, `docker compose run --rm backend alembic heads` y, después de comprobar la base y disponer de respaldo, `docker compose run --rm backend alembic upgrade head`. Los comandos sin Docker siguen siendo válidos en desarrollo local. Ver [guía Docker](docs/docker.md).
