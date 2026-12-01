# Entrega técnica y migración a NeumaDiesel

Objetivo: transferir una versión reproducible sin depender de la cuenta AWS personal de desarrollo. La empresa decidirá arquitectura, capacidad, políticas de seguridad y titularidad. El despliegue de referencia ya utiliza Docker Compose, Nginx y FastAPI en Nina y un contenedor GPU en Jade. La arquitectura y el acceso HTTPS definitivos de NeumaDiesel quedan por definir.

## Inventario de entrega

| Elemento | Acción |
| --- | --- |
| Código | Transferir repositorio y commit/tag de entrega acordado |
| Documentación | Entregar índice docs/README.md |
| Pesos | Transferir checkpoints autorizados por canal privado, registrar SHA-256 y versión |
| Configuración | Registrar variables y valores no secretos; generar secretos nuevos |
| RDS | Elegir base vacía o migración de datos autorizados, versión y capacidad |
| S3 | Copiar únicamente datos autorizados manteniendo claves |
| UPLOAD_DIR | Transferir derivados locales y originales si aplica |
| Operación | Definir responsables, backups, alertas y costos |
| Licencias | Acordar derechos y revisar dependencias antes de distribuir |

## Procedimiento

1. Seleccionar una revisión y congelar cambios durante la transferencia. Registrar configuración, dependencias y pesos. Verificar autorización para transferir fotografías, registros y cuentas.
2. Aprovisionar recursos de destino según [infraestructura](infraestructura.md), con roles propios y red privada. No reutilizar credenciales personales.
3. Si se requiere historial, detener escrituras, esperar análisis y respaldar conjuntamente PostgreSQL, S3 y archivos locales. Restaurar en un entorno aislado; si se inicia vacío, crear base y ejecutar migraciones.
4. Conservar claves S3 y nombres físicos; validar rutas de UPLOAD_DIR. Configurar variables de Nina y Jade, generar SECRET_KEY e INFERENCE_TOKEN nuevos. Crear primer admin o acordar recuperación de cuentas autorizadas.
5. Instalar Docker y Compose en ambos hosts; en Jade instalar driver y NVIDIA Container Toolkit. Montar pesos en solo lectura y arrancar Jade con inference/compose.yaml; validar CUDA, health y predicción real. Levantar Nina con compose.yaml, verificar acceso IAM desde contenedor y RDS/S3/Jade. Configurar el acceso autorizado a Nginx (loopback 8080) y documentar el proxy HTTPS de destino. Seguir [docker.md](docker.md).
6. Ejecutar aceptación con una cuenta por faena y un admin: carga, acceso cruzado denegado, inferencia, revisión, reparación, PDF, apagado Jade, restauración. Medir rendimiento y comparar con referencias informadas.
7. Aprobar puesta en servicio, registrar fecha, commit, versión de Alembic, recursos, resultados y responsables. Mantener entorno anterior intacto hasta aceptar la transferencia; después retirar accesos y recursos según autorización.

## Registro de aceptación (por completar)

| Campo | Valor |
| --- | --- |
| Commit/tag definitivo | Pendiente |
| Responsable técnico receptor | Pendiente |
| Cuenta y región de destino | Pendiente |
| Versiones efectivas de runtime de destino | Pendiente; referencia validada: Python 3.12, PyTorch 2.8.0+cu126, CUDA 12.6, torchvision 0.23.0 |
| Evidencia de pruebas de destino | Pendiente; existe validación funcional del entorno de desarrollo dockerizado |
| Política de respaldos y retención | Pendiente |
| Aprobación de transferencia | Pendiente |

El rendimiento de referencia informado por el equipo para el sistema dockerizado es aproximadamente 2 s por imagen con g6.xlarge / NVIDIA L4. La generación PDF tarda aproximadamente 10 s según la referencia previa del equipo. No constituye SLA de destino.
