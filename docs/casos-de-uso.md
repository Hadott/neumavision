# 8. Casos de uso y requisitos

NeumaVision permite revisar caminos mineros a partir de fotos de dron. El flujo implementado cubre la carga de una misión, la detección de rocas sobre la pista, la revisión de la evidencia y la descarga de un informe PDF.

## Actores

| Actor | Qué puede hacer |
| --- | --- |
| Operador | Trabaja con las misiones de la faena que tiene asignada. Puede cargar fotos, ejecutar el análisis, revisar hallazgos, registrar reparaciones y descargar informes. |
| Administrador | Puede trabajar con misiones de todas las faenas, filtrar por faena y elegir una al crear una misión. También gestiona faenas y cuentas, restablece contraseñas y administra Jade cuando está configurada. |

## Casos de uso

| Caso | Quién lo realiza | Resultado |
| --- | --- | --- |
| Iniciar sesión | Operador o administrador con una cuenta habilitada. | La persona entra con su correo y contraseña y ve las opciones de su rol. |
| Crear una misión | Operador o administrador. | Ingresa el nombre, indica un tramo si corresponde y sube una o más fotos. La misión aparece en el historial de su faena. |
| Analizar las fotos | Operador o administrador con acceso a la misión. | El sistema procesa las imágenes, guarda las detecciones y deja la misión disponible para revisión. |
| Revisar un hallazgo | Operador o administrador con acceso a la misión. | La persona abre la foto con sus detecciones y puede confirmar o rechazar cada hallazgo. También puede asignar una criticidad manual a la imagen. |
| Consultar el Dashboard | Operador o administrador. | La persona consulta las estadísticas y abre en el mapa los hallazgos que tienen coordenadas. Desde un hallazgo puede ir a su evidencia. |
| Registrar una reparación | Operador o administrador con acceso a la misión. | El hallazgo queda marcado como reparado y el sistema guarda la fecha. Si vuelve a pendiente, la fecha se limpia. |
| Descargar el informe | Operador o administrador con acceso a la misión. | El sistema genera y descarga el PDF con la vista elegida. |
| Administrar faenas, cuentas y Jade | Administrador. | Puede crear faenas y cuentas, asignar operadores y restablecer contraseñas. Si Jade está configurada, puede consultar su estado y controlar su encendido y apagado. |

## Reglas del negocio

- **Acceso por faena.** El backend obtiene la faena del operador desde su cuenta. Antes de entregar o modificar una misión, imagen, detección o informe, verifica que el recurso esté dentro de su alcance.
- **Carga de evidencia.** La misión requiere al menos una imagen válida en formato JPEG, PNG o WebP. La foto puede analizarse sin coordenadas GPS. Para aparecer en el mapa, el hallazgo necesita la latitud y longitud de su imagen.
- **Resultado de inferencia.** En modo remoto, una roca entra en el conteo de pista si su caja intersecta la máscara del camino. Las rocas de fuera quedan como referencia. Una foto con máscara puede tener cero hallazgos. Si falta la máscara, el análisis remoto informa un error.
- **Revisión y reparación.** Una detección empieza pendiente y puede quedar confirmada o rechazada. Asignar criticidad manual a una foto confirma sus detecciones pendientes. El estado de reparación se guarda por separado. El reprocesamiento reemplaza detecciones pendientes; si alguna detección tiene revisión distinta de `pending`, reparación distinta de `pending` o fecha de reparación, se rechaza con HTTP 409 sin ejecutar el detector.
- **Dashboard e informe.** El Dashboard excluye detecciones rechazadas y rocas fuera de pista. El PDF incluye fotos con al menos un hallazgo de pista sin rechazo. Las rocas fuera de pista pueden aparecer como referencia visual. Cuando se configura S3, se guarda el PDF más reciente por misión.
- **Gestión de faenas.** Cada misión pertenece a una faena. El administrador debe asignar una faena al crear una cuenta de operador. La plataforma permite borrar una faena cuando no tiene usuarios ni misiones asociados.

## Alcance actual

El detector remoto está configurado para rocas y segmentación del camino. La captura de las fotos ocurre fuera de la plataforma. La automatización del dron y del hangar, la fotogrametría y la reconstrucción 3D quedan fuera del MVP. [Contexto del proyecto](../PROJECT_CONTEXT.md#2-alcance-del-mvp)

## Documentación relacionada

- [Pantallas y navegación](frontend.md)
- [Flujo y endpoints del backend](backend.md)
- [Modelos y reglas de inferencia](pipeline-ia.md)
