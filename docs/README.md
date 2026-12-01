# Documentación técnica de NeumaVision

Base de revisión: 81885aae (30-11-2026). Esta documentación describe la implementación observada en el código y la configuración de desarrollo informada por el equipo. Las propuestas futuras no son funcionalidades implementadas.

| Tema | Documento |
| --- | --- |
| Inicio local | [README](../README.md) |
| Arquitectura | [Arquitectura](arquitectura.md) |
| Backend y referencia REST | [Backend](backend.md) |
| Interfaz y cliente HTTP | [Frontend](frontend.md) |
| Persistencia | [Base de datos](base-de-datos.md), [diccionario](diccionario-de-datos.md), [S3](almacenamiento-s3.md) |
| Inferencia | [Contrato de integración](integracion-inferencia.md), [pipeline existente](pipeline-ia.md) |
| Casos y estados | [Casos de uso](casos-de-uso.md), [flujos](flujos-backend.md) |
| Seguridad | [Seguridad](seguridad.md) |
| Instalación y operación | [Infraestructura](infraestructura.md), [mantenimiento](mantenimiento-y-recuperacion.md) |
| Validación | [Pruebas](pruebas-y-validacion.md) |
| Transferencia | [Entrega y migración](entrega-y-migracion.md) |
| Decisiones | [Decisiones técnicas](decisiones-tecnicas.md) |
| Despliegue con contenedores | [Dockerización de Nina y Jade](docker.md) |

El entrenamiento y datasets de IA se documentan por separado. Actualizar estos archivos al modificar código o infraestructura. No almacenar credenciales, datos de clientes ni pesos privados en Git.
