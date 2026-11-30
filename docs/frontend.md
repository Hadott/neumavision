# 4. Documentación del frontend

La interfaz de NeumaVision es una aplicación de una sola página hecha con React y TypeScript. Vite inicia el entorno de desarrollo y prepara la compilación. El mapa usa React Leaflet con teselas de OpenStreetMap.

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
| Subida de fotos | La barra de progreso muestra el avance y, cuando se puede calcular, el tiempo restante. Al terminar se abre el detalle de la misión creada. |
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
