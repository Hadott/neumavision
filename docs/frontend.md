# 4. Documentación del frontend

La interfaz de NeumaVision es una aplicación de una sola página hecha con React y TypeScript. Vite inicia el entorno de desarrollo y prepara la compilación. El mapa usa React Leaflet: el Dashboard utiliza Esri World Imagery y MapPanel admite OpenStreetMap y Esri.

## Pantallas y navegación

| Pantalla | Ruta | Qué se puede hacer |
| --- | --- | --- |
| Inicio de sesión | Se muestra en la ruta actual cuando no hay sesión. | Entrar con correo y contraseña. |
| Misiones | `/historial` | Consultar misiones, filtrar por fecha, tramo o nombre y abrir una misión para revisar sus fotos. |
| Nueva misión | `/misiones/nueva` | Ingresar el nombre y el tramo, seleccionar o arrastrar fotos y subirlas. El administrador elige la faena. |
| Detalle de misión | `/misiones/:id` | Ejecutar el análisis, revisar imágenes y detecciones, ajustar la criticidad de una imagen y descargar el PDF. |
| Dashboard | `/dashboard` | Consultar el mapa y las estadísticas. Filtrar hallazgos por misión, clase, criticidad, revisión o reparación. |
| Administración | `/cuentas` | Gestionar faenas y cuentas, restablecer contraseñas y consultar o controlar Jade cuando está configurada. Esta pantalla requiere el rol administrador. |

La barra lateral conecta Misiones, Dashboard y Nueva misión. Los administradores también ven Administración y el selector de faena. El operador ve los datos de la faena que tiene asignada. La autorización se verifica en la API.

La navegación usa el historial del navegador. Desde un hallazgo del Dashboard se puede abrir el detalle de la misión con los parámetros `imagen` y `deteccion` para ubicar la evidencia directamente. La raíz abre el historial cuando hay una sesión.

## Estados de la interfaz

| Estado | Qué muestra la interfaz |
| --- | --- |
| Carga de datos | El historial y el Dashboard indican que se están consultando los datos. Un error de la API se muestra en la pantalla correspondiente. |
| Subida de fotos | La barra de progreso muestra el avance y, cuando se puede calcular, el tiempo restante. Se permite cancelar durante la transferencia mediante AbortController; no equivale a deshacer una creación ya recibida por el servidor. Al terminar se abre el detalle de la misión creada. |
| Procesamiento | La interfaz distingue el arranque del detector, el análisis y el guardado. Consulta el avance de la misión aproximadamente cada segundo y abre la revisión al terminar. Si el análisis falla, muestra el error devuelto por la API. |
| Revisión | El visor alterna entre segmentación, rocas y ambas vistas. Los filtros de clase y confianza ajustan las cajas visibles. Cada detección puede estar pendiente, confirmada o rechazada. |
| Reparación | El Dashboard permite marcar un hallazgo como reparado o volver a pendiente. La reparación se registra por separado de la revisión. |
| Estado de Jade | La barra lateral indica si el servicio está disponible, arrancando, esperando capacidad de AWS o fuera de servicio. |
| Sesión vencida | Si una solicitud autenticada recibe un `401`, la interfaz cierra la sesión y vuelve a mostrar el acceso. |

React mantiene en memoria los filtros, la selección de imagen y el progreso. La sesión se guarda en `localStorage` para recuperarla al recargar. Las solicitudes a la API llevan el token Bearer.

## Archivos principales

| Archivo | Responsabilidad |
| --- | --- |
| [`App.tsx`](../frontend/src/App.tsx) | Navegación, historial, flujo de misiones, visor y estado de la interfaz. |
| [`Login.tsx`](../frontend/src/Login.tsx) y [`AdminAccounts.tsx`](../frontend/src/AdminAccounts.tsx) | Inicio de sesión y formularios de administración de cuentas y faenas. |
| [`DashboardMap.tsx`](../frontend/src/DashboardMap.tsx) y [`DashboardStats.tsx`](../frontend/src/DashboardStats.tsx) | Vistas de mapa y estadísticas del Dashboard. |
| [`api.ts`](../frontend/src/api.ts) y [`types.ts`](../frontend/src/types.ts) | Cliente HTTP, manejo de sesión y tipos de datos de la API. |

## Desarrollo y compilación

Desde `frontend/`, ejecuta `npm ci` y `npm run dev`. Vite sirve la interfaz en el puerto 5173 y redirige `/api` al backend local. El cliente usa `/api/v1` por defecto y permite cambiar la URL con `VITE_API_URL`. La configuración del backend y la primera cuenta se explican en el [inicio rápido](../README.md#inicio-rápido).

`npm run build` verifica los tipos de TypeScript y genera el sitio en `frontend/dist/`. En el servidor web, las rutas de la interfaz deben devolver `index.html` al abrirlas directamente. Si la API comparte el mismo origen, `/api` debe apuntar al backend. [Configuración de Vite](../frontend/vite.config.ts) · [Documentación del backend](backend.md)

## Integración y mantenimiento

| Archivo | Responsabilidad adicional |
| --- | --- |
| `components/AuthenticatedImage.tsx` | Descarga protegida, Blob URL, IntersectionObserver para carga diferida, cancelación y liberación de URL al desmontar. |
| `components/Animated.tsx` | Componentes visuales animados. |
| `MapPanel.tsx` | Marcadores de imágenes y capas de mapa. |
| `styles.css` | Estilos compartidos. |
| `vite.config.ts` | Proxy /api, arranque local de Uvicorn si corresponde. |

El cliente usa `api.ts` y `types.ts` como frontera con FastAPI. Para agregar una operación, actualizar los tipos, implementar la llamada con el cliente autenticado y manejar carga, éxito y error en el componente. No concatenar tokens en URLs. Las imágenes se obtienen con Bearer, cache no-store y Blob; el visor libera la URL cuando deja de utilizarla. El acceso real lo valida el backend, no la interfaz. El cierre de sesión borra la sesión local; no revoca tokens ya emitidos.

La criticidad del Dashboard se calcula por confianza: >=0,80 crítico, >=0,60 moderado, inferior óptimo, con excepción de Carpeta Buen Estado (óptimo). No es una medida física del peligro; distinguir de la criticidad manual de imagen y de la clasificación por ancho.

## Desarrollo local y despliegue Docker vigente

En desarrollo local sin Docker, `npm run dev` ejecuta Vite/Node en 0.0.0.0:5173 y reenvía /api a Uvicorn en 127.0.0.1:8000. Este era también el despliegue anterior de Nina; ya no es su servidor web vigente. Vite puede iniciar el backend si no existe un proceso escuchando y no se define BACKEND_URL. BACKEND_PORT (8000 por defecto) y BACKEND_URL controlan el proxy; VITE_API_URL define la base que usa el cliente durante la compilación (por defecto /api/v1).

En Nina, Docker Compose construye el frontend mediante un Dockerfile multietapa: Node 22 Bookworm Slim ejecuta npm ci y npm run build, y Nginx stable-alpine sirve dist/. Nginx escucha en 80 dentro del contenedor, publicado exclusivamente en 127.0.0.1:8080 del host. Aplica fallback de SPA y reenvía /api/ a http://backend:8000 sin eliminar el prefijo. El límite de cuerpo es 1 GiB y proxy_read_timeout es 3600 s entre lecturas, no una garantía de duración total. Node y Vite no forman parte del runtime final. Para acceso remoto, configura el proxy HTTPS y sus límites de carga y tiempo de espera. [Infraestructura](infraestructura.md) · [Dockerización de Nina](docker.md).
