# Multicotizador — acceso a aseguradoras

Estado verificado el 16/12/2026.

## Experta

- Portal: https://autos-developers.apiexperta.com.ar/
- Autos API: https://autos-developers.apiexperta.com.ar/docs/APIS-DOCS/Autos-API/
- Autenticación: https://autos-developers.apiexperta.com.ar/docs/APIS-DOCS/Autos-API/autenticacion/index.html
- Cotización: https://autos-developers.apiexperta.com.ar/docs/APIS-DOCS/Autos-API/cotizacion-AUTOS/index.html
- Contacto publicado de soporte API: soporte-autos-api@experta.com.ar (el portal lo publica en la sección Novedades; solicitar expresamente acceso a **Autos API**, no solo a Novedades).
- Solicitar usuario, contraseña, API key, código de productor y habilitación comercial de cotización Auto/Moto. Informar CUIT, nombre/razón social, número PAS y email del responsable. Confirmar con el ejecutivo el alta para producción.
- Prueba realizada: login del sandbox y POST de cotización respondieron correctamente con planes, premio y suma asegurada. Los catálogos de versiones devolvieron HTTP 500 durante la revisión: puede ingresarse la versión y su código InfoAuto en la sección de identificación del vehículo.
- Implementado: autenticación, consulta de versiones/localidades, cotización, normalización, persistencia, errores y tiempo máximo de espera. El sandbox está limitado a administradores marcados como cuenta de prueba. No se habilitó cotización comercial con credenciales de ejemplo.

## Mercantil Andina

- Portal de desarrolladores: https://apiportal.mercantilandina.com.ar/
- Pasos oficiales: https://apiportal.mercantilandina.com.ar/faqs
- Registrarse, solicitar el usuario API y suscribirse al producto Automotores para obtener la subscription key. Pedir documentación OpenAPI del producto habilitado, acceso QA y autorización de producción; confirmar código de productor y autenticación vigente.
- Contacto publicado: 0810-888-6262.
- El portal anuncia consulta de vehículos, cotización y emisión. El contrato detallado de los endpoints habilitados requiere acceso al producto. No se instaló un conector contra endpoints supuestos.

## Galicia Seguros

- Catálogo: https://api-sandbox.galiciaseguros.com.ar/
- Portal: https://portalapi.galiciaseguros.com.ar/
- Usar “Acceso y credenciales” / “Contactanos”. Solicitar explícitamente el producto de cotización Automotor, documentación, sandbox, credenciales y habilitación de producción.
- El portal de API existe; no se verificó un producto público de cotización Automotor que pueda operarse sin alta. Pendiente de validación con la compañía.

## CNP Seguros

- Portal: https://developers.cnp.com.ar/
- Inicio: https://developers.cnp.com.ar/getting-started
- Solicitar alta y acceso al producto Cotización; confirmar expresamente si cubre Automotor en Argentina. Pedir OpenAPI y credenciales de pruebas y producción.
- El catálogo publica cotización genérica. No se confirmó un producto de Automotor; no se debe presentar como una integración automotor operativa.

## Otras compañías de las capturas

Federación Patronal, Allianz, Zurich, Sancor, San Cristóbal, ATM y Triunfo pueden mostrarse como columnas de la matriz y recibir propuestas manuales. La aparición en la tabla no significa que exista una conexión API. Para integrarlas hace falta el contrato técnico y la autorización correspondiente.

## Configuración del servidor

Credenciales solo en `server/.env`. Consultar las variables `EXPERTA_*` y `EXPERTA_TEST_*` en `.env.example`. `EXPERTA_OWNER_ID` identifica la cartera autorizada para el código de productor de producción. Nunca reutilizar credenciales comerciales de un productor para cotizar en otra cartera.

Las tarifas de sandbox se identifican en pantalla y en el PDF como **sin validez comercial**. El cálculo del mejor precio compara el premio mensual positivo de la misma fila entre las compañías seleccionadas. Las condiciones particulares y la franquicia se mantienen asociadas a cada plan.
