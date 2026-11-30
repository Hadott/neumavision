# Dockerización — pendiente de implementación

Estado: no existe un despliegue integral Docker de NeumaVision a la fecha de revisión. El repositorio contiene backend/Dockerfile, backend/.dockerignore y un inference/Dockerfile vacío. No se han identificado Dockerfile del frontend ni Compose. No presentar estos archivos como un despliegue validado.

Esta sección se completará después de implementar y probar la dockerización.

| Información por completar | Estado |
| --- | --- |
| Dockerfiles finales y versiones base | Pendiente |
| Estrategia de build frontend y servidor web | Pendiente |
| Compose o mecanismo elegido | Pendiente |
| Runtime NVIDIA/CUDA/PyTorch | Pendiente |
| Montaje persistente de pesos y archivos locales | Pendiente |
| Redes, puertos, roles IAM y secretos | Pendiente |
| Migraciones y primer administrador | Pendiente |
| Comandos de build, arranque, actualización y rollback | Pendiente |
| Pruebas de instalación limpia y rendimiento | Pendiente |

Mantener RDS y S3 como servicios externos si esa es la arquitectura elegida. No se ha definido el servidor web de producción. Hasta entonces consultar [infraestructura](infraestructura.md) para el despliegue vigente con Vite y Uvicorn.
