# 12. Decisiones técnicas y mejoras

NeumaVision se organizó alrededor del flujo de inspección. Primero se priorizó el recorrido de una foto, desde la carga hasta la consulta del resultado. Sobre ese flujo se incorporaron los lotes, el mapa, la revisión de hallazgos y el informe PDF.

## Decisiones y sus motivos

| Decisión | Qué resuelve |
| --- | --- |
| Separar la API de la inferencia | Nina atiende la plataforma y Jade carga los modelos en GPU. Esto permite encender Jade cuando hay trabajo y apagarla por inactividad. Las pruebas en AWS usaron una `t3.medium` para Nina y una `g6.xlarge` para Jade. |
| Usar PostgreSQL y S3 | PostgreSQL mantiene las relaciones entre cuentas, faenas, misiones y hallazgos. S3 guarda archivos grandes como fotos y PDF. Las claves de los objetos permiten recuperarlos a través de la API. |
| Autorizar el acceso desde el backend | La asignación de la cuenta determina qué faena puede consultar un operador. La misma regla se aplica al historial, las imágenes, las detecciones y los informes. |
| Procesar la misión dentro de una solicitud HTTP | El backend puede procesar las fotos una por una y confirmar las detecciones juntas al final. El frontend consulta el progreso en paralelo. El flujo funciona con un solo proceso que coordina los trabajos y el estado de Jade. |
| Combinar detección de rocas y segmentación de pista | El cruce de cajas con la máscara permite concentrar los conteos y el informe en las rocas sobre el camino. Las rocas fuera de pista quedan como referencia en el visor. |

[Arquitectura](arquitectura.md) · [Base de datos](base-de-datos.md) · [Pipeline de IA](pipeline-ia.md)

## Límites actuales

- El progreso y la coordinación de Jade se guardan en memoria. Un reinicio de Nina pierde ese estado. Como la solicitud de análisis permanece abierta, el arranque en frío y los lotes grandes dependen del timeout del proxy.
- La regla de cruce usa la caja de cada roca. Una caja puede tocar la máscara por un píxel de fondo. Si una roca aparece en dos fotos, cada aparición se guarda como una detección de su imagen.
- El mapa usa las coordenadas de la foto. La ubicación del marcador es aproximada. Para medir el ancho en unidades físicas también hace falta una escala válida.
- Reprocesar una misión reemplaza únicamente detecciones sin revisiones ni reparaciones registradas; en otro caso devuelve HTTP 409. Con S3 configurado, el informe más reciente ocupa la misma clave por misión.
- El detector remoto cubre rocas y segmentación de pista. La automatización del dron y del hangar, la fotogrametría y la reconstrucción 3D quedan fuera del MVP.

## Mejoras pendientes

| Orden sugerido | Trabajo | Qué permitiría decidir |
| --- | --- | --- |
| 1 | Validar la detección y la segmentación con fotos etiquetadas de terreno. Medir también el ancho frente a referencias conocidas. | Acordar los criterios de aceptación y ajustar los umbrales con evidencia. |
| 2 | Medir el tiempo por foto y por misión en AWS, con Jade apagada y con los modelos ya cargados. Registrar fallos y tamaños de lote. | Ajustar el timeout y decidir si el procesamiento actual alcanza para los volúmenes previstos. |
| 3 | Ensayar una restauración en un entorno aparte, con PostgreSQL y los archivos correspondientes en S3. | Saber qué datos se pueden recuperar y cuánto demora volver a operar. |
| 4 | Revisar qué información se necesita conservar al repetir un análisis o regenerar un informe. | Definir si hace falta guardar versiones o preservar revisiones entre ejecuciones. |

Si las mediciones muestran que los lotes superan el tiempo que admite una solicitud HTTP, el siguiente paso sería evaluar un registro persistente de trabajos y ejecución en segundo plano. La decisión depende del tamaño real de las misiones y los tiempos observados. [Pruebas y validación](pruebas-y-validacion.md) · [Mantenimiento y recuperación](mantenimiento-y-recuperacion.md)

## Dockerización implementada

Desde el 1 de diciembre de 2026, el despliegue de referencia usa tres servicios Docker en dos hosts. Nginx sirve React compilado, FastAPI conserva un único worker y Jade ejecuta PyTorch 2.8.0+cu126 con acceso a la L4. Se eligieron Compose separados para conservar la administración EC2 bajo demanda y evitar introducir un orquestador adicional. RDS y S3 permanecen externos; datos locales y pesos se montan desde el host. Vite se conserva para desarrollo y build. El despliegue actual publica Nginx solo en loopback y Jade en 8001; la exposición HTTPS empresarial sigue por definir. Ver [Docker](docker.md).
