# 9. Pruebas y validación

Las pruebas locales comprueban el flujo de la aplicación y cómo responde ante fallos. Para evaluar los modelos hacen falta fotos etiquetadas y un conjunto de validación representativo. Los resultados de abajo corresponden a la ejecución local del 25 de noviembre de 2026.

## Qué se probó

| Parte | Cobertura | Resultado |
| --- | --- | --- |
| Backend | Inicio de sesión, acceso entre faenas, misión de demostración, generación del PDF, progreso, detección vacía y fallos simulados del detector, S3 y base de datos. También se prueba el control de Jade mediante respuestas simuladas. | 29 pruebas aprobadas. Una advertencia de deprecación en Starlette/AnyIO. |
| Inferencia | Contrato HTTP con predicciones simuladas, imagen inválida, ausencia de máscara y cruce de cajas con máscaras de prueba. | 5 pruebas aprobadas. |
| Frontend | Verificación de tipos de TypeScript y compilación de producción. | Compilación exitosa. Vite avisó que el archivo JavaScript principal supera 500 kB minificado (611,20 kB). |

El backend se ejecutó con SQLite y servicios externos simulados. La suite de inferencia comprueba el contrato y el procesamiento de resultados con datos de prueba. En esa revisión histórica no se validaron los modelos reales, las migraciones sobre RDS ni el flujo completo AWS. La validación posterior del despliegue Docker se registra más abajo. [Pruebas del backend](../backend/tests/) · [Pruebas de inferencia](../inference/test_api.py)

## Criterios de aceptación funcional

| Escenario | Resultado esperado |
| --- | --- |
| Misión con una foto válida | La carga termina, se puede ejecutar la detección y el resultado sigue disponible al recargar. El PDF se puede descargar. |
| Misión inexistente o de otra faena | La API responde `404` y protege sus fotos, detecciones e informe. |
| Foto inválida | La API rechaza la carga con un mensaje de error. |
| Foto con máscara y sin rocas | El análisis termina con cero hallazgos de pista. |
| Foto sin máscara en modo remoto | El sistema informa un fallo de inferencia. |
| Fallo del detector, de S3 o de persistencia durante el análisis | La API informa el fallo. Si ya existían detecciones, se conservan cuando falla el reprocesamiento. |
| Flujo remoto en AWS | Nina puede iniciar Jade, analizar una misión, recuperar la evidencia desde S3 y descargar el PDF. Si el apagado automático está activo, Jade se apaga después del plazo de inactividad. |

## Métricas pendientes

| Qué evaluar | Cómo medirlo |
| --- | --- |
| Detección de rocas | Medir precisión, recall y mAP sobre fotos etiquetadas. Incluir fotos sin rocas y comparar los umbrales de confianza con los mismos datos. |
| Segmentación de pista | Medir IoU entre la máscara predicha y la anotada. Revisar por separado los tipos de camino y los casos sin máscara. |
| Hallazgos sobre la pista | Comparar las alertas con la revisión manual y contar los falsos positivos y los hallazgos omitidos. |
| Ancho de pista | Comparar con medidas de referencia. Reportar el error absoluto y la proporción de fotos en que se obtuvo una medida válida. |
| Tiempo en AWS | Medir el tiempo por foto y por misión en Nina `t3.medium` y Jade `g6.xlarge`. Registrar mediana y percentil 95, con arranque en frío y con Jade ya lista. |

Quedan por definir los umbrales de aceptación de calidad y tiempo con el equipo. Los resultados funcionales permiten comprobar el comportamiento de la aplicación, pero la idoneidad del detector para operar en terreno sigue pendiente de esa evaluación. [Pipeline de IA](pipeline-ia.md) · [Verificación en AWS](infraestructura.md#verificación-y-operación)

## Cómo repetir las pruebas

Desde `backend/`, con el entorno virtual activo:

```bash
DATABASE_URL=sqlite:// SECRET_KEY=local-test-only-key-at-least-32-characters AWS_EC2_METADATA_DISABLED=true python -m pytest -q
```

Desde la raíz del repositorio, con un entorno que tenga las dependencias de inferencia y de pruebas de la API:

```bash
python -m unittest discover -s inference -p 'test_*.py'
```

Desde `frontend/`, con las dependencias instaladas:

```bash
npm run build
```

## Rendimiento informado y control de versiones

| Indicador | Valor | Alcance |
| --- | --- | --- |
| Procesamiento promedio | Aproximadamente 2 s por imagen | Confirmado por el equipo para el despliegue dockerizado en EC2 g6.xlarge / NVIDIA L4. |
| PDF | Aproximadamente 10 s | Informado por el equipo. |
| Lote de 200 imágenes | 400 s (6 min 40 s) | Extrapolación de 2 s por imagen, no medición independiente. |

No se dispone del desglose de transferencia, persistencia y arranque en frío ni de tamaño de lote, distribución estadística o fecha de la medición. No presentar los valores como SLA ni como prueba de cumplimiento integral. Repetir con la infraestructura de destino, registrar commit, modelos, GPU, número y resolución de fotos, tiempos por fase, generación PDF, fallos y estado inicial de Jade.

La suite del 25 de noviembre es histórica. Los cambios del 30 de noviembre incorporan pruebas de Bearer en imágenes, aislamiento, rechazo de reprocesamiento y encendido automático. No se ha ejecutado la suite en esta revisión documental. Registrar resultados actualizados y logs antes de entrega.

| Caso de aceptación adicional | Evidencia requerida |
| --- | --- |
| Bearer en imágenes; token por query rechazado | 200 con cabecera, 401 con query, 404 entre faenas |
| Reprocesamiento protegido | 409 y datos intactos |
| Encendido anticipado y apagado | Estado EC2, logs de Nina/Jade |
| Cancelación de carga | Interfaz permite cancelar transferencia y conserva selección |
| Restauración | RDS + S3 + derivados locales recuperados |
| Instalación limpia | Commit, comandos y salida de pruebas |
| Lote representativo | Duración real, errores y PDF |

La documentación del entrenamiento de IA se mantiene fuera de este alcance.

## Validación del despliegue Docker — 1 de diciembre de 2026

Fuente: pruebas realizadas e informadas por el equipo, registradas en [docker.md](docker.md). Nina ejecutó Nginx y FastAPI en Compose; se comprobó acceso a RDS, S3 y health de Jade desde el backend. Jade arrancó en NVIDIA L4 con PyTorch 2.8.0+cu126 y CUDA 12.6, precargando ambos checkpoints. Una misión real de cuatro imágenes devolvió HTTP 200, estado Revisión y cuatro imágenes procesadas; el intervalo entre primera consulta de progreso y respuesta final fue 9,96 s.

El equipo confirma un promedio aproximado de 2 s por imagen con el despliegue dockerizado. El intervalo de la misión pequeña y el promedio de referencia son métricas distintas; no se presenta el primero como una medición aislada de inferencia. No es necesario repetir esa prueba para dar por documentada la validación funcional. La mediana de logs por imagen no se ha aportado y no se inventa. El tiempo de PDF de 10 s es una referencia informada previamente, no una nueva medición de esta misión.

No se ejecutó la suite automatizada desde esta revisión documental. Las pruebas de restauración y aceptación en la infraestructura de destino siguen siendo actividades de transferencia, no condiciones pendientes para reconocer el despliegue actual como funcional.
