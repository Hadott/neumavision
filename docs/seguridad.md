# Seguridad y control de acceso

## Controles implementados

| Control | Implementación |
| --- | --- |
| Autenticación | Correo normalizado, contraseña Argon2 mediante pwdlib |
| Sesión | Token propio firmado HMAC-SHA256, sub y exp, 12 h por defecto, SECRET_KEY >=32 caracteres |
| Autorización | Backend consulta Usuario y asignación vigente en cada solicitud |
| Operador | Solo misiones, imágenes, detecciones e informes de su faena |
| Administrador | Acceso global y gestión de faenas, usuarios y Jade |
| Imágenes | Bearer obligatorio; token en query no aceptado; Blob local en frontend |
| Jade | Token de servicio independiente, puerto privado, precarga exige token |

El token no es JWT estándar y no está cifrado. No guardar tokens en logs, URLs, repositorio ni capturas. localStorage implica exposición ante XSS; no existe revocación individual de sesiones ni expiración por cambio de contraseña implementada. El logout elimina la sesión cliente, no invalida el token ya emitido. Rotar SECRET_KEY invalida todas las sesiones. No se ha identificado rate limiting, MFA ni auditoría de acciones completa. Son riesgos o mejoras por evaluar, no controles implementados.

## Red de referencia

| Origen | Destino | Puerto |
| --- | --- | --- |
| Navegador | Vite Nina (desarrollo) | 5173 |
| Vite | Uvicorn loopback | 8000 |
| Nina SG | Jade SG | 8001 |
| Nina SG | RDS SG | 5432 |
| Nina | APIs AWS/S3 | 443 |
| Navegador | Teselas externas | 443 |

Producción: seleccionar servidor web y TLS; restringir acceso administrativo SSH mediante red autorizada. No exponer 8000, 8001 o RDS a Internet. Preferir RDS privado y bucket con bloqueo de acceso público. La aplicación actual usa HTTP entre Nina y Jade en red privada; evaluar cifrado en tránsito según política empresarial. HTTPS para navegador es pendiente de confirmar/implementar en destino.

## IAM de referencia (sustituir valores)

```json
{
  "Version":"2012-10-17",
  "Statement":[
    {"Effect":"Allow","Action":["ec2:DescribeInstances","ec2:DescribeInstanceTypes"],"Resource":"*"},
    {"Effect":"Allow","Action":["ec2:StartInstances","ec2:StopInstances"],"Resource":"arn:aws:ec2:REGION:ACCOUNT:instance/INSTANCE_ID"},
    {"Effect":"Allow","Action":["s3:GetObject","s3:PutObject"],"Resource":["arn:aws:s3:::BUCKET/originals/*","arn:aws:s3:::BUCKET/analysis/*","arn:aws:s3:::BUCKET/reports/*"]}
  ]
}
```

Política ilustrativa para rol de Nina, no política aplicada ni validada. Si se usa KMS administrado por cliente pueden requerirse permisos adicionales. No entregar llaves AWS estáticas; utilizar roles. Jade no requiere acceso a los datos de RDS/S3 por el flujo actual.

## Gestión de secretos y datos

Configurar DATABASE_URL, SECRET_KEY e INFERENCE_TOKEN fuera de Git, restringir lectura a usuario del servicio y rotar al transferir. Definir acceso a backups, retención de imágenes, gestión de incidentes y registro de accesos con NeumaDiesel. Revisar dependencias y licencias de terceros, incluyendo mapas y runtime IA, antes de producción. No asumir una licencia del software sin acuerdo de titularidad.
