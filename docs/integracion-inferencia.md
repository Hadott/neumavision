# Integración Nina–Jade

La plataforma depende del contrato HTTP, no del entrenamiento del modelo. Nina usa RemoteDetector en backend/app/services/detector.py; Jade expone inference/api.py. Ambas revisiones deben ser compatibles.

## Contrato

| Operación | Entrada | Salida |
| --- | --- | --- |
| GET /health | Sin cuerpo | 200, {"status":"ok","pipeline":"road_rocks"} |
| POST /predict | multipart file (máximo 30 MiB), include_road_width, default_gsd_cm_px opcional positivo | JSON con dimensiones, segmentación, cajas y JPEG base64 |

Nina envía include_road_width=true y escala de respaldo si está configurada. En producción configurar el mismo INFERENCE_TOKEN en ambos servicios, enviado como Authorization: Bearer. La precarga exige token; sin token configurado la predicción no exige autenticación. No publicar Jade en Internet. GET /health es público dentro de la red privada; con precarga el servicio responde después de cargar ambos pesos.

Ejemplo esquemático de respuesta (valores ilustrativos, base64 omitido):

```json
{"width":3840,"height":2160,"segmentation":{"confidence":0.9,"class_id":1},"detections":[{"bbox":[100,200,180,260],"confidence":0.85,"alarm":true}],"off_road_detections":[],"overlay_jpeg":"<base64 JPEG>"}
```

road_width, cuando disponible, contiene summary y overlay_jpeg. Si no se solicita ancho, Jade devuelve road_mask_png para clientes compatibles. Nina valida dimensiones originales, cajas acotadas, confianza 0..1 y formato JPEG; normaliza x=x1/W, y=y1/H, ancho=(x2-x1)/W y alto=(y2-y1)/H. Las rocas fuera de pista se persisten como referencia y no cuentan en Dashboard/PDF. El resumen y JPEG de ancho se guardan localmente; su ausencia no invalida las detecciones.

## Fallos

| Jade | Nina |
| --- | --- |
| 401 token inválido | 502 durante análisis |
| 413 imagen mayor a 30 MiB | 502 |
| 422 imagen inválida o sin máscara | 502 |
| 503 error de inferencia | 502 |
| Timeout o respuesta inválida | 502 |
| Jade no disponible durante preparación administrada | 503 |
| Error de persistencia o S3 | 503 |

Cero rocas con máscara válida es éxito, no error. El POST de misión es síncrono; no se confirma la sustitución de detecciones hasta finalizar todas las imágenes. S3 y archivos locales no participan en la transacción SQL.

## Ciclo de vida

Nina solicita encendido al crear una misión válida y al analizar cuando corresponde. La preparación automática espera hasta JADE_START_TIMEOUT (300 s por defecto), con reintentos de capacidad hasta ese plazo. El encendido manual permite hasta 720 fallos de capacidad con espera de 10 s. Los trabajos se coordinan en memoria; la inferencia serializa acceso a modelos. Un worker por servicio. El monitor de Nina revisa inactividad cada 15 s; 1200 s por defecto, 0 desactiva apagado. El ajuste de interfaz no persiste tras reinicio. El apagado manual rechaza trabajos o arranque activo.

Para reemplazar pesos, conservar los checkpoints anteriores, verificar procedencia y SHA-256, compatibilidad de clases, precarga, una predicción real y el flujo completo. No ejecutar archivos de pesos no confiables. El procedimiento de entrenamiento está fuera de alcance.

Ver [infraestructura](infraestructura.md), [backend](backend.md) e [inference/README](../inference/README.md).

## Runtime vigente en Jade

El servicio se ejecuta mediante inference/compose.yaml con gpus: all, un worker, restart: unless-stopped y los pesos montados en solo lectura. INFERENCE_REQUIRE_CUDA=1 comprueba torch.cuda.is_available() y una reserva en GPU; INFERENCE_PRELOAD=1 exige token y carga los dos modelos antes de responder a /health. El entorno probado por el equipo usa Python 3.12, PyTorch 2.8.0+cu126, torchvision 0.23.0 y CUDA 12.6 con NVIDIA L4. El contrato HTTP no cambia. El rendimiento promedio informado para esta configuración es aproximadamente 2 s por imagen. Ver [Docker](docker.md).
