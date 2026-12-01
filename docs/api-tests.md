## GET /api/health
- Fecha: 2026-11-25
- Token válido → 200 `{"status": "healthy", "buffer_size": 0}`  coincide con `HealthResponse`
- Token inválido → 401 `{"detail": "Unauthorized"}` la autenticación funciona
- Observación: Swagger muestra "string" como ejemplo de respuesta porque el endpoint
  no declara `response=` en config/api.py. Propuesta: añadir un HealthSchema.
  El 401 aparece como "Undocumented" en Swagger (no está declarado).
- Nota: el botón Authorize de Swagger no valida el token, solo se comprueba al ejecutar.

## GET /api/bridge/destinations
- Token válido → 200 `["satellite","radio_station","optical_station","fomalhaut"]` coincide con `Destination`
- Observación 1: la lista VALID_DESTINATIONS está definida dos veces en el servidor
  (apps/bridge/config.py y apps/bridge/schemas.py). Si alguien añade un destino
  solo en una, se desincronizan. Propuesta: definirla en un único sitio.
- Observación 2: los destinos van en minúscula ("satellite"), pero el modelo
  Endpoint de apps/control/models.py usa mayúscula ("SATELLITE"). En la base de
  datos pueden convivir ambas formas.
- Observación 3: incluye "fomalhaut". En el formulario de comandos de Fomalhaut
  hay que quitarlo, porque Fomalhaut no se envía comandos a sí mismo.

## GET /api/audit/
- Sin filtros → 200, lista de LogSchema (16 campos, coincide con Log.model.ts)
- Orden: más reciente primero
- Filtro level=INFO → devuelve logs (URL: /api/audit/?level=INFO) 
- Filtro level=ERROR → [] (no hay errores todavía) el filtro por nivel funciona
- Filtro timestamp_gte=2026-11-25T17:24:00Z → solo logs desde id 8 
- Filtro timestamp_gte=2026-11-25T23:00:00Z → [] el filtro por fecha funciona
- Nota: las fechas van en UTC (sufijo Z). Fomalhaut debe convertir la fecha local a UTC al filtrar.
- Observaciones:
  - request_status_code siempre null (create_log nunca lo recibe).
  - request_user llega como "" (usuario anónimo), no null.
  - request_client_ip = 172.18.0.1 (gateway de Docker), no la IP real del cliente.
  - Cada consulta a /audit/ genera un log nuevo → con refresco automático la tabla crece sin parar.

## Integración Fomalhaut → GSCS (GscsService)
- getHealth() desde el navegador → OK, CORS permitido para http://localhost:20001 
- getLogs({level:"INFO"}) → 12 logs, orden más reciente primero 
- Servidor parado → mensaje "No se pudo conectar con el servidor central" 

## GET /api/bridge/historical/commands
- Sin filtros → 200, 2 comandos (message_type "CM", parameters objeto, execution_time null)
- NO incluye `id`: CommandSerializer lo genera, pero el endpoint declara
  response=List[CommandMessageSchema] (sin id) y Django Ninja lo filtra.
  Impacto: no se puede identificar un comando concreto desde el cliente.
- Orden: más antiguo primero (incidencia 6 confirmada). Las Meta de los modelos
  hijos no heredan ordering=["-timestamp"]. Fomalhaut ordena en cliente.
- Filtro status=FAILED → solo TAKE_PICTURE / status=SENT → [], RESPUESTA CORRECTA

## GET /api/bridge/historical/events
- Sin filtros → 200, 3 eventos. Tampoco incluye `id` (EventMessageSchema no lo tiene).
- severity=CRITICAL → solo OVERTEMP / severity=INFO → solo LINK_ACQUIRED
- INCIDENCIA 4 CONFIRMADA: el filtro `source` distingue mayúsculas.
  source=satellite → solo WATCHDOG_RESET; source=SATELLITE → solo OVERTEMP.
  Una alarma CRITICAL guardada con "SATELLITE" es invisible al filtrar por "satellite".
  Propuesta: normalizar source/destination a minúsculas al guardar, o filtrar con __iexact.

  ## GET /api/bridge/historical/status
- Sin filtros → 200, 2 estados (state como objeto, mode correcto)
- message_type real = "ST" pero la documentación (StatusMessageSchema) dice "SM".
  Dos definiciones distintas: models.py MessageType.STATUS='ST' vs schemas.py MessageType.STATUS="SM".
- Sin `id` y orden más antiguo primero (igual que commands y events).
- Filtro mode=NOMINAL → solo el estado de las 18:40 / mode=SAFE → [] 

## GET /api/bridge/historical/telemetry
- Sin filtros → 200, 20 lecturas
- subsystem=THERMAL → 16 / subsystem=EPS → 4 (battery_voltage) 
- timestamp_gte=18:40Z → 5 lecturas más recientes / timestamp_gte=19:00Z → [] 

## POST /api/bridge/stream/commands
- Comando válido, estación no disponible → 502 {"error": "Failed to send command", "detail": ...} 
- Destino inexistente ("marte") → 400 {"error": "Invalid destination: marte"} 
- Falta command_type → 422 con el campo que falta 
- El comando fallido NO se guarda en el histórico (siguen 2 comandos).
  En apps/bridge/api.py, store_command_data() solo se llama si el envío tiene éxito.
  Propuesta: guardarlo siempre, con status FAILED si el envío falla.

---

## Correcciones aplicadas en el servidor (GSCS)

Rama: `feature/timescaledb-benchmark` del repositorio ground-stations-central-server.
Todas las correcciones incluyen test automático salvo la 1. Tras ellas pasan los 78 tests.

| # | Incidencia | Corrección |
|---|---|
| 1 | Cada consulta a `/audit/` generaba un log nuevo (bucle) | `get_all_logs` ya no registra las lecturas correctas, solo los errores 
| 2 | 31 de 74 tests fallaban desde la incorporación de TimescaleDB | Los tests declaran `databases=["default", "timescale"]` 
| 3 | `message_type` de estado: `"ST"` en datos y `"SM"` en documentación | Schema, ejemplo y tests alineados con el modelo (`"ST"`) 
| 4 | Los históricos no devolvían el `id` | Schemas de salida (`...MessageOut`) que añaden `id` sin cambiar la entrada 
| 5 | Los comandos que fallaban no se guardaban ni se registraban | Se guardan con `status="FAILED"` y se escribe un log de error 
| 6 | El histórico salía en orden de inserción | Los endpoints históricos ordenan por `-timestamp` (más reciente primero) 
| 7 | `/health`, `/processor/status` y `/` sin respuesta documentada, 401 "Undocumented" | `HealthSchema`, `ApiRootSchema` y `ErrorDetailSchema` declarados en `response=` 
| 8 | Los filtros `source`/`destination` distinguían mayúsculas (alarma CRITICAL invisible) | Filtros con `__iexact` 