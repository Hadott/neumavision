# 2. Arquitectura del sistema

NeumaVision separa la aplicación web del servicio que analiza las fotos. En AWS, **Nina** ejecuta la API de la plataforma y **Jade** ejecuta la inferencia en una instancia con GPU. Nina consulta PostgreSQL y gestiona los archivos de cada misión. Jade recibe una foto y devuelve su análisis.

```mermaid
flowchart LR
    Web["Navegador · React"] -->|API REST| Nina["Nina · FastAPI en EC2"]
    Web -->|Teselas HTTPS| OSM["Esri / OpenStreetMap"]
    Nina -->|SQL| RDS["Amazon RDS · PostgreSQL"]
    Nina -->|Lectura y escritura de objetos| S3["Amazon S3 · Bucket privado"]
    Nina -->|"HTTP multipart · POST /predict"| Jade["Jade · Inferencia en EC2 con GPU"]
    Jade -->|Resultados del análisis| Nina
    Nina -.->|Encendido y apagado| EC2["API de Amazon EC2"]
```

## Componentes

| Componente | Qué hace |
| --- | --- |
| **Frontend** | La interfaz está hecha con React y TypeScript. Desde el navegador se crean misiones, se suben fotos y se revisan los hallazgos. React Leaflet muestra los hallazgos geolocalizados; el Dashboard usa Esri World Imagery y MapPanel admite calles de OpenStreetMap y satélite de Esri. |
| **Backend (Nina)** | FastAPI autentica a los usuarios, controla el acceso por faena, valida las imágenes y coordina su análisis. También sirve los archivos al navegador y genera los informes PDF. |
| **Inferencia (Jade)** | Usa dos modelos YOLO26, uno para detectar rocas y otro para segmentar la pista. Cruza las detecciones con la máscara del camino y calcula el ancho cuando hay datos suficientes. Devuelve los resultados a Nina. |
| **PostgreSQL (Amazon RDS)** | Guarda las faenas, cuentas, misiones, metadatos de las imágenes, detecciones y referencias a informes. |
| **Amazon S3** | Guarda los originales, los JPEG de análisis remoto y el PDF más reciente de cada misión cuando se configura el bucket. |

## Instancias usadas en las pruebas

Las pruebas se hicieron en AWS con **Nina en una EC2 `t3.medium`**, y **Jade en una EC2 `g6.xlarge` con GPU**.

## Cómo circulan los datos

1. **Carga.** El navegador envía las fotos a la API mediante un formulario multipart. Nina valida la cuenta y su acceso a la faena, registra la misión y extrae las coordenadas GPS si están disponibles en el EXIF. Guarda los originales en S3 cuando hay un bucket configurado o en el directorio local de carga.
2. **Análisis.** Después de crear una misión, Nina solicita el encendido automático de Jade si está configurada. Al pedir el procesamiento, Nina recupera los originales y envía las fotos una por una a `POST /predict` de Jade. Usa HTTP multipart y adjunta un token de servicio si está configurado. Jade devuelve las detecciones y, cuando corresponde, el JPEG de análisis y los datos de ancho de pista.
3. **Guardado.** Nina normaliza las coordenadas de las cajas y guarda las detecciones en PostgreSQL una vez analizadas todas las fotos. Si usa S3, también registra las claves de los JPEG de análisis. El procesamiento ocurre dentro de la solicitud HTTP. Mientras se ejecuta, la interfaz puede consultar el progreso en otra solicitud.
4. **Revisión e informe.** El navegador recupera las detecciones y las imágenes a través de Nina. El operador puede revisar los hallazgos y registrar reparaciones. Cuando se solicita el informe, Nina genera el PDF y, si usa S3, guarda la última versión y su referencia en PostgreSQL.

## Acceso y operación

El navegador se autentica ante Nina. Para un operador, Nina obtiene la faena desde la cuenta guardada en PostgreSQL y verifica que la misión le pertenece antes de mostrar fotos, detecciones o informes. Un administrador puede consultar todas las faenas. Jade se comunica con Nina por la red privada cuando ambas instancias comparten VPC. Jade recibe la imagen por HTTP y Nina se encarga de todas las lecturas y escrituras en PostgreSQL y S3.

Con `JADE_INSTANCE_ID` configurado, Nina puede encender Jade cuando llega un trabajo, esperar a que responda su ruta de salud y apagarla por inactividad. El progreso y la coordinación del encendido y apagado se guardan en memoria, por lo que este despliegue usa un solo proceso de backend con un solo worker.

En desarrollo, Vite redirige `/api` al backend local. El modo `mock` permite recorrer el flujo con PostgreSQL y archivos locales sin levantar Jade.

## Documentación relacionada

- [README e inicio rápido](../README.md)
- [Backend, endpoints y modelo de datos](backend.md)
- [Servicio de inferencia y configuración de Nina y Jade](../inference/README.md)

## Topología actual y límites

```mermaid
flowchart LR
    U[Navegador] -->|Acceso local o túnel / proxy autorizado| F
    subgraph N["EC2 Nina — Docker Compose"]
        F["Nginx + React — host 127.0.0.1:8080"]
        B["FastAPI / Uvicorn — 8000 interno"]
        F <-->|/api en red Docker| B
    end
    subgraph J["EC2 Jade — Docker Compose"]
        I["Inferencia — 8001"]
        G["NVIDIA L4"]
        I --- G
    end
    B <-->|HTTP privado| I
    B <-->|PostgreSQL 5432| R[(RDS)]
    B <-->|HTTPS 443| S[(S3)]
    B -->|API EC2| E[Control de Jade]
    U -->|HTTPS teselas| M[Esri / OSM]
```

Despliegue dockerizado validado funcionalmente por el equipo el 1 de diciembre de 2026. Nginx sirve la SPA compilada y reenvía /api al servicio backend:8000. El backend no publica puerto en el host. Vite sigue siendo herramienta de desarrollo y compilación, no servidor de ejecución en Docker. Jade publica 8001 y debe restringirse mediante el security group de Nina. Jade no accede directamente a RDS ni S3. El acceso remoto HTTPS al puerto local de Nina requiere un mecanismo adicional autorizado; no consta implementado. [Infraestructura](infraestructura.md) · [Docker](docker.md).
