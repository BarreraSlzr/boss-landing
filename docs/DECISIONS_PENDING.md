# Decisiones pendientes — INT-78

Este archivo vive en `main` y se actualiza con cada PR que deje una decisión
abierta. Nada de aquí bloquea INT-78: el PR implementa el comportamiento seguro
por defecto y estas son las decisiones de producto/plataforma que conviene
tomar con datos de uso. Las decisiones legales o de aviso de privacidad se
atienden aparte, con CLO.

Roles que se ven afectados en todas las decisiones: **cliente BOSS** (quien pide
una cotización), **equipo BOSS** (quien recibe y da seguimiento) y **visitantes**
(quien navega el sitio y puede usar el formulario o WhatsApp).

---

## D1. ¿Rate limit distribuido (Vercel KV / Upstash Redis / WAF)?

**Contexto.** Hoy el limitador es en memoria y por instancia
(`createRateLimiter` en `api/_shared/contact-core.js`). Funciona para frenar
ráfagas de un script simple, pero Vercel puede arrancar varias instancias y
reiniciarlas en frío: un atacante puede multiplicar su cuota y un usuario
legítimo puede quedar bloqueado si comparte el bucket `unknown` cuando no hay
IP confiable. El endpoint ya identifica la IP real (`x-real-ip` /
`x-vercel-forwarded-for`), así que la pieza que falta es el almacenamiento
compartido.

**Opciones.**
1. Dejarlo en memoria y apoyarse en Vercel Firewall/WAF para el tráfico
   malicioso.
2. Mover el contador a Vercel KV o Upstash Redis: `INCR` + `EXPIRE` por IP y
   ventana, con el mismo contrato `take(key)` que hoy.
3. Contratar rate limiting administrado (Vercel WAF) y retirar el contador
   propio.

**Recomendación.** Corto plazo: opción 1 (no añadir infraestructura sin
evidencia de abuso). Cuando aparezca spam real o varias instancias empiecen a
repartir cuota: opción 2, detrás de una interfaz `RATE_LIMIT_STORE` para poder
volver a memoria en local. La opción 3 tiene sentido si el volumen crece y se
quiere delegar también la mitigación de bots.

**Cómo simplifica y robustece.** Una sola cuota por IP en todas las instancias
evita que el webhook de Discord —el canal compartido del equipo— se sature con
ráfagas y que las cotizaciones reales se pierdan entre el ruido. El cliente BOSS
recibe siempre el mismo `429` con `Retry-After` en vez de un comportamiento
arbitrario según la instancia, y el equipo puede confiar en que las solicitudes
que llegan son personas. Para la comunidad de visitantes, el formulario sigue
disponible sin castigos globales: el límite es por IP, no por sitio.

> Coste: una dependencia más y datos de IP en un almacén externo. Si se elige,
> revisar retención con CLO (ver D5).

---

## D2. RESUELTA — La demo `boss.internetfriends.xyz` queda en `DEFAULT_ORIGINS`

**Decisión (Emmanuel, 11 dic 2026).** `https://boss.internetfriends.xyz` vuelve
a `DEFAULT_ORIGINS` junto con `https://bossingenieria.com` y
`https://www.bossingenieria.com`, para que la demo del portafolio siga enviando
el formulario. INT-78 la había sacado de la lista por defecto; esta decisión
revierte ese punto: se elige la opción 3.

**Contexto.** La demo del portafolio sirve esta misma landing y su formulario
hace `fetch` al mismo `/api/contact`, así que su `Origin` tiene que estar en la
allowlist o el endpoint responde `403`. Habilitarla con `ALLOWED_ORIGINS` en el
entorno de la demo (opción 1) obligaba a mantener una variable de entorno
aparte; no habilitarla (opción 2) rompía el envío desde la demo.

**Cómo simplifica y robustece.** Queda una sola lista versionada en código
(`DEFAULT_ORIGINS`) con los tres orígenes, idéntica en dev y producción: la demo
no depende de que `ALLOWED_ORIGINS` exista, esté bien escrita o se configure en
el proyecto correcto, así que no puede romperse en silencio por una variable
ausente o mal tipeada. El rechazo de peticiones sin `Origin`, con
`Origin: null` o con un origen ajeno se mantiene en `403` (ver D3): la
superficie del endpoint sigue siendo una allowlist corta y auditable.
`ALLOWED_ORIGINS` sigue disponible, opcional, solo para previews con dominio
propio o despliegues alternos.

> Sin acción pendiente en Vercel: no hace falta definir `ALLOWED_ORIGINS` para
> la demo. Cualquier ajuste de variables o deploy ocurre después del merge.

---

## D3. Peticiones sin `Origin` o con `Origin` desconocido: ¿rechazo duro o puntuación de sospecha?

**Contexto.** El formulario del sitio es `fetch` same-origin: el navegador
siempre manda `Origin` en el POST. Un `Origin` ausente, `null` o ajeno viene
de un cliente que no es la página (script, `curl`, iframe sandboxeado, proxy
antiguo). INT-78 los rechaza con `403` sin excepciones.

**Opciones.**
1. Rechazo duro `403` (comportamiento actual).
2. Aceptar y puntuar la sospecha (honeypot, tiempo de llenado, captcha,
   verificación por token) y decidir después.
3. Aceptar solo con un token firmado que emita la propia página.

**Recomendación.** Mantener la opción 1. Si algún día se necesita embeber el
formulario en otro dominio (partner, campaña, landing de terceros), usar la
opción 3 con token emitido por el sitio, no relajar el Origin: aceptar
peticiones sin Origin convierte el endpoint en relay abierto y el token da
trazabilidad de qué página lo emitió.

**Cómo simplifica y robustece.** Una sola regla, fácil de auditar y de explicar
al cliente: «solo el sitio oficial puede enviar cotizaciones». Reduce el abuso
del webhook compartido, evita que el equipo reciba spam y mantiene la
experiencia del visitante igual (el formulario oficial siempre pasa). Si se
relajara con puntuación, habría que mantener reglas heurísticas y monitoreo; el
rechazo duro elimina esa deuda.

> Observación: si en el futuro se mide tráfico bloqueado (D5) y aparecen
> clientes legítimos con navegadores/extensions raras, revisar esta decisión con
> datos, no por intuición.

---

## D4. Correo saliente: ¿hay que notificar por email?

**Contexto.** En este repo **no existe ninguna llamada saliente a un servicio de
correo**. El único uso de email es el campo opcional del formulario y el enlace
`mailto:` del cliente (el visitante escribe desde su propio gestor). El aviso
de qué ocurre con esos datos es responsabilidad legal (CLO) y queda **fuera del
alcance de este PR**.

**Opciones.**
1. Dejarlo así: la cotización llega a Discord y el seguimiento humano ocurre por
   WhatsApp/teléfono.
2. Añadir correo transaccional (Resend, Postmark, Amazon SES) para acuse al
   cliente y/o aviso al equipo.
3. Integrar un CRM y que el CRM mande las notificaciones.

**Recomendación.** Opción 1 por ahora: el canal real de BOSS es WhatsApp y una
persona responde; meter un proveedor de correo añade secreto, dominio de envío,
entregabilidad y obligaciones de privacidad. Si se aprueba la opción 2, abrir
issue aparte con CLO para actualizar el aviso de privacidad (finalidad,
retención, base legal) y con el operador para el dominio de envío. No
implementarlo dentro de INT-78.

**Cómo simplifica y robustece.** Menos piezas y menos secretos que rotar; una
sola fuente de solicitudes (Discord) evita duplicados y estados inconsistentes.
El cliente BOSS recibe respuesta humana por WhatsApp, que es el tono del
negocio; el equipo no tiene que conciliar dos bandejas; los visitantes no
quedan suscritos a correos que no pidieron. Si más adelante se añade email, que
sea con consentimiento explícito y aviso actualizado, no como efecto colateral.

---

## D5. Observabilidad de bloqueos: ¿medimos 403/429?

**Contexto.** Ni los `403` por Origin ni los `429` del limitador se registran
hoy. Sin métricas no se sabe si un pico es un ataque, una mala configuración de
`ALLOWED_ORIGINS` o un cliente legítimo bloqueado. Vercel ya guarda logs de la
función, pero no hay una señal agregada.

**Opciones.**
1. No medir (estado actual).
2. Contadores agregados en logs de Vercel (sin PII: solo motivo, ruta y
   resultado) y una alerta simple cuando suban.
3. Guardar eventos con IP en un almacén propio.

**Recomendación.** Opción 2 cuando haya tráfico suficiente: log estructurado con
`{ event: 'contact_blocked', reason: 'origin'|'rate_limit', at }`, sin IP ni
datos del formulario, y una alerta de umbral. La opción 3 solo si hay una
necesidad de investigación concreta y revisión de CLO por retención de IP.

**Cómo simplifica y robustece.** Permite distinguir ataque de error de
configuración sin abrir un panel nuevo, y avisa al equipo antes de que el
webhook o el formulario queden inutilizados. Protege la conversión (el cliente
BOSS no se pierde en silencio) y da a los visitantes la certeza de que el
formulario sigue funcionando; al equipo le evita apagar incendios a ciegas.

---

_Última actualización: 2026-12-11 (INT-78)._
