# Flujos y estados del backend

## Carga y análisis

```mermaid
sequenceDiagram
    participant U as Frontend
    participant N as Nina
    participant R as RDS
    participant S as S3
    participant E as EC2 API
    participant J as Jade
    U->>N: POST /missions multipart
    N->>R: Crear misión e imágenes
    N->>S: Guardar originales si bucket configurado
    N->>R: Commit
    N->>E: Solicitar arranque automático si administrada
    N-->>U: 201
    U->>N: POST /missions/id/detect
    N->>R: Bloquear misión y verificar revisiones
    N->>J: Esperar health
    loop Por imagen
        N->>S: Recuperar original si necesario
        N->>J: POST /predict
        J-->>N: JSON y JPEG
        N->>S: Guardar análisis si bucket configurado
        U->>N: GET detect/progress (consulta paralela)
    end
    N->>R: Sustituir detecciones pendientes y commit
    N-->>U: 200 estado review
```

Si el análisis falla, rollback SQL y limpiar el registro de avance. Los objetos y archivos escritos no se revierten automáticamente. La solicitud de detección permanece abierta; no es un trabajo persistente.

## Estados

```mermaid
stateDiagram-v2
    [*] --> uploaded: Carga confirmada
    uploaded --> review: Análisis exitoso
    uploaded --> uploaded: Fallo de análisis
    review --> review: Revisión / reparación
    review --> review: Reprocesamiento permitido o rechazado
```

Estado de imagen pending → completed al confirmar el análisis. Progreso independiente: starting → processing → saving → sin ejecución activa. No existe estado de misión persistente processing ni error en este flujo. Revisión pending/confirmed/rejected y reparación pending/repaired son independientes. La fecha de reparación se registra o limpia según el estado.

## Casos críticos

| Caso | Precondición | Resultado / alternativa |
| --- | --- | --- |
| Crear misión | Sesión válida, faena y fotos | 201; 415 tipo no permitido, 422 foto inválida |
| Analizar | Misión accesible con fotos | 200 review; 409 si revisión/reparación o ejecución duplicada, 502/503 fallo |
| Revisar | Detección pertenece a misión | Estado actualizado; 404 fuera de alcance |
| Reparar | Detección pertenece a misión | Estado y fecha actualizados |
| Criticidad | Imagen pertenece a misión | Valor manual o null; no nulo confirma pendientes |
| Generar PDF | Misión accesible | Incluye imágenes con hallazgo en pista no rechazado; contexto fuera de pista |
| Eliminar misión | Misión accesible | Borra datos y directorio local; S3 permanece |
| Administrar Jade | Rol admin y gestión configurada | 202 arranque/apagado; 409 si no disponible para operación |

Ver [casos de uso](casos-de-uso.md) y [API](backend.md).
