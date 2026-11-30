# 7. Pipeline de IA

En el despliegue remoto, Nina envía una foto a Jade y recibe la segmentación del camino, las detecciones de rocas y, cuando está disponible, la medición de ancho. Jade ejecuta modelos ya entrenados. Nina guarda los resultados de la misión y los muestra en el visor.

## Modelos

| Modelo | Pesos | Qué devuelve |
| --- | --- | --- |
| YOLO26 de segmentación | `inference/models/weights_seg.pt` | Una máscara de la pista. El pipeline conserva la de mayor confianza. El visor muestra en verde el camino en buen estado y en naranja el camino con material pedregoso. |
| YOLO26l de detección | `inference/models/weights_det.pt` | Cajas de rocas con su clase y confianza. El umbral de confianza por defecto es `0.30`. |

Son dos archivos de pesos distintos. En el despliegue con precarga, Jade los carga al arrancar. Las llamadas a los modelos se ejecutan de una en una dentro del proceso de inferencia. [Segmentación](../inference/segmentation.py) · [Detección](../inference/detection.py) · [Servicio de inferencia](../inference/api.py)

## De la foto al resultado

1. **Preparación.** `POST /predict` recibe una imagen en el campo multipart `file`, con un máximo de 30 MiB. OpenCV lee la foto. Si el lado mayor supera los 3840 píxeles, el pipeline la reduce conservando su proporción.
2. **Segmentación.** El segmentador recibe la imagen completa. Su máscara indica qué píxeles pertenecen al camino.
3. **Detección.** La imagen se divide en una grilla de 2 filas por 3 columnas sin solapamiento. Cada recorte se adapta a una entrada cuadrada de 1280 píxeles con relleno para conservar la proporción. El detector devuelve hasta 600 cajas por recorte.
4. **Cruce.** Las cajas se trasladan a las coordenadas de la foto y, si se redujo la resolución, se proyectan junto con la máscara al tamaño original. Una roca cuenta como hallazgo de pista cuando su caja toca al menos un píxel de la máscara. La regla puede incluir píxeles de fondo dentro de la caja.
5. **Ancho de pista.** Nina lo solicita con `include_road_width=true`. Jade mide sobre la máscara y proyecta la anotación a la foto original. Para expresar el ancho en unidades físicas usa la escala que puede obtener del EXIF o la escala de respaldo enviada por Nina mediante `default_gsd_cm_px`. [Pipeline](../inference/pipeline.py) · [Cruce con la máscara](../inference/postprocessing.py) · [Medición de ancho](../inference/README.md#ancho-de-pista)

## Qué recibe Nina

| Campo de la respuesta | Contenido |
| --- | --- |
| `width`, `height` | Dimensiones originales en píxeles. |
| `segmentation` | Datos de la máscara seleccionada. |
| `detections`, `off_road_detections` | Rocas sobre la pista y rocas fuera de pista, respectivamente. Cada caja usa `[x1, y1, x2, y2]` en píxeles. |
| `overlay_jpeg` | JPEG en base64 con la máscara superpuesta. |
| `road_width` | Resumen y JPEG anotado cuando se solicita la medición y se puede generar. |
| `road_mask_png` | Máscara en PNG codificada en base64 cuando el cliente omite la solicitud de ancho. |

Nina transforma las cajas a coordenadas normalizadas antes de guardarlas. Las rocas fuera de pista quedan como referencia en el visor. El Dashboard y los conteos de hallazgos de pista las excluyen. Con S3 configurado, Nina guarda allí el JPEG de análisis remoto y registra su clave en PostgreSQL. [Adaptador remoto](../backend/app/services/detector.py) · [Flujo de misiones](backend.md#flujo-de-una-misión)

Una foto con máscara y cero rocas sobre la pista puede completar el análisis. Si el modelo no devuelve una máscara, Jade responde `422` y Nina informa un error de inferencia. Si falla la medición de ancho, Jade puede devolver las detecciones sin ese resultado.

## Prueba local

Con las dependencias y los dos pesos instalados, ejecuta desde la raíz del repositorio:

```bash
python inference/pipeline.py ruta/a/foto.jpg
```

La salida incluye la máscara, una imagen anotada y un JSON con las cajas y los resultados del cruce. Los pasos para instalar los modelos, levantar la API de inferencia y probar la integración con Nina están en la [guía del servicio](../inference/README.md).
