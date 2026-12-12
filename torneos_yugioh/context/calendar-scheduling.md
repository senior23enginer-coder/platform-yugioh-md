# Calendario: reflujo, cupos y prioridad

## Recorrido implementado

Las funciones nativas de `includes/schedule_capacity.php` conservan sus firmas y delegan mediante `Infrastructure/Composition/CalendarModule`:

- `ReflowPendingSchedule`: redistribuye los combates pendientes de un evento activo.
- `AssignExplicitSchedule`: aplica las fechas y cupos en el orden suministrado.
- `ReflowActiveQualifiers`: conserva el orden del catálogo y el máximo entre fecha configurada y mínimo solicitado.
- `RebalanceSchedule`: al programar un evento que no es clasificatorio, libera primero fechas pendientes de clasificatorios, programa el evento y finalmente redistribuye los clasificatorios.

Los casos de uso solo conocen puertos: lectura, escritura, capacidad, proyección de eventos y tiempo. No reciben PDO ni leen superglobales. `Domain/Calendar/MatchDatePattern`, `ScheduleTimePolicy` y `PendingSchedulePlanner` calculan fechas y turnos desde datos explícitos. `NativeCalendarTime` mantiene la interpretación de fechas relativas y zona horaria configurada de PHP fuera del dominio.

## Contratos preservados

Se conserva el orden nativo por `display_order`, ronda, mesa e ID; la capacidad global de uno a tres combates; el límite por evento; los días bloqueados; los horarios preferidos; las cadencias existentes y el límite de 730 días candidatos. Las cuotas explícitas no se ordenan automáticamente. Los predicados de estado y actividad permanecen iguales, incluso donde no coinciden con otros normalizadores de la plataforma.

Los helpers nunca fueron propietarios de una transacción y continúan sin iniciar, confirmar ni revertir una. Los bloqueos externos tampoco se trasladan. El planificador entrega asignaciones incrementalmente para conservar el comportamiento de error original: sin transacción del llamador, un error puede dejar fechas liberadas o asignaciones parciales; dentro de una transacción, el llamador puede revertir todo. Modificar esa política sería otro cambio funcional.

La proyección de eventos solo se reconstruye después de asignar todos los combates y actualizar la fecha final. Un evento ausente o sin pendientes termina anticipadamente en el flujo automático. La programación explícita vacía conserva su limpieza y reconstrucción original.

## Adaptadores y alcance

`PdoScheduleReader`, `PdoScheduleWriter` y `PdoQualifierSchedules` contienen el SQL. `NativeScheduleCapacity` adapta la configuración existente y `NativeScheduleEvents` adapta el escritor de proyecciones del calendario. Los constructores no consultan ni crean tablas. El desplazamiento masivo de fechas de clasificatorios conserva la sentencia MySQL con `UPDATE ... JOIN`.

Esta migración no comprende todavía toda la generación de fixtures, las migraciones históricas de octubre, la activación automática, las modificaciones manuales de agenda ni la separación interna del escritor de proyecciones. El estado general permanece en `architecture-migration-status.md`.

## Verificación

`calendar_architecture_test.php` prueba puertos en memoria y SQLite aislado. Sus 49 comprobaciones incluyen 13 escenarios capturados antes de sustituir las funciones: devuelve los mismos resultados, errores, filas modificadas y llamadas de proyección. También comprueba prioridad de clasificatorios, filtros por temporada, orden, fallos de escritura y propiedad de transacciones. No se accede a producción.

La regla original de cadencia se añadió a `domain-extractions.json` únicamente después de comprobar su huella real contra `source-function-map.json`. Las 42 entradas anteriores y sus huellas permanecen intactas. La suite compara ahora 43 algoritmos originales y sus firmas. La ejecución específica de `UPDATE ... JOIN` y la concurrencia entre conexiones siguen requiriendo un MySQL de pruebas; SQLite no certifica esas operaciones.

## Excepciones manuales (30/11/2026)

El inicio/captura manual de un duelo con fecha registrada permite adelantarse o
registrarse después de esa fecha, conservando los requisitos del evento y el
orden de duelos. La fecha planificada no se cambia al iniciar manualmente.

El comando manual de reprogramación permite superar únicamente la capacidad
diaria; conserva fecha válida, horarios, sede, disponibilidad y conflictos del
mismo deck. Un duelo finalizado sigue protegido. El adaptador manual pasa una
excepción explícita al validador; los generadores y validadores automáticos
mantienen el límite configurado. No se desactivan restricciones globales.


## Persistencia de la consola de duelo

La tirada confirmada, la elección primero/segundo, el inicio y cada cierre de turno generan una instantánea inmediata en una cola FIFO. El endpoint nativo `duel_session` confirma cada transacción en `sx_ygo_live_duel_state`; el navegador muestra guardado únicamente tras esa respuesta. Las consultas periódicas no sustituyen cambios locales pendientes y cerrar el modal no cancela la cola.

Los cambios de LP también generan instantáneas. Al aceptar el cierre por cero LP, el formulario espera que la cola termine y registra el resultado mediante el guardado nativo transaccional. Si falla la conexión se conservan los envíos en memoria para reintentar al reconectar; salir de la página con acciones pendientes muestra un aviso. Un conflicto de revisión exige recargar y revisar el estado remoto, sin sobrescribirlo silenciosamente. No se promete persistencia SQL mientras no haya respuesta del servidor.


Un reporte retrospectivo explícito del editor (`reported_result: true`) admite resultados cerrados sin conocer el jugador inicial o los LP restantes del ganador. Esos LP se envían como `null` y se conserva `result_origin: operator_report`; una derrota por LP sigue exigiendo cero en el perdedor. El modo normal mantiene sus requisitos. El guardado usa la versión optimista, la transacción, el historial de corrección y la actualización de posiciones existentes.


### Recuperación completa de una apertura guardada

El lector de `duel_session` repone los dos valores del dado, su ganador, la decisión primero/segundo y el jugador inicial tanto en pantalla como en los campos ocultos del POST nativo. Recuperar solo los LP y el turno dejaba la apertura vacía después de recargar y bloqueaba el guardado posterior. El estado remoto decide si el duelo empezó; un temporizador antiguo del navegador no puede iniciar un duelo que el servidor mantiene en preparación.

La tirada se encola al pulsar el botón, antes de terminar su animación. Su ganador se conserva aunque todavía no exista elección de turno. La animación no puede alterar otra partida abierta ni reemplazar una elección más reciente. «Guardar cambios» espera la cola, guarda la instantánea actual y finalmente envía el formulario una sola vez. La regresión aislada de navegador cubre 390 y 1440 px, recargas después de tirar/elegir/comenzar y los campos realmente enviados al POST, sin escribir en producción.


### Confirmación de fin de turno

«Terminar turno» abre el diálogo «Pasar al siguiente turno», que identifica el turno y el participante que siguen. Cancelar, pulsar Escape o cerrar la consola no modifica ni guarda el turno. Confirmar con «Terminar turno» vuelve a comprobar partida, duelo y turno actuales antes de añadir una única entrada y persistirla mediante la cola existente. Si otra pantalla avanzó el turno mientras se confirmaba, la confirmación antigua se descarta.


## Activación del evento

La ficha permite Activar/Desactivar con `set_competition_enabled`. `sx_ygo_competitions.execution_enabled` es independiente de `active` (archivo) y `status` (fase competitiva), con valor inicial 1. La actualización se limita al evento de la temporada actual, compara el valor esperado, bloquea su fila y registra antes/después en la auditoría dentro de una transacción.

Los eventos desactivados permanecen consultables y reactivables, con sus resultados, fases, participantes y fechas intactos. No aparecen en calendarios, alertas ni agenda diaria. El servidor rechaza captura normal, edición manual de resultados, estados de duelo en vivo, resultados por equipos y acciones Free-for-All; este bloqueo no depende de la guardia de fechas. Una consola abierta pasa a solo lectura al recibir ese bloqueo. Reactivar restaura su disponibilidad y conserva los demás requisitos de temporada/admisión/dependencias.


## Consulta de programación por división

Una jornada persistida de liga puede agrupar combates de varias divisiones aunque su cabecera conserve la división principal. El filtro del calendario selecciona por la división de cada combate y recalcula la finalización con ese subconjunto; no descarta una segunda división por la cabecera de la jornada. La consulta sin filtro conserva todos los combates. Los filtros de deck/equipo y división se intersectan sin modificar fechas, fixtures ni resultados.

La disponibilidad del evento afecta únicamente la visibilidad del calendario/alertas y la posibilidad de jugar: desactivarlo no elimina su programación ni la consulta en Centro de partidas o en la ficha del evento. Las pruebas sintéticas cubren jornadas mixtas, días con solo segunda división, finalización y ausencia de mutaciones; la auditoría de producción cruza los decks asignados con los cruces de ida/vuelta, fechas y sus representaciones.


## Activación por liga o división

La ficha abre una modal con alcance de evento completo o divisiones seleccionadas, acción Activar/Desactivar y selección de una, varias o todas las divisiones. Cancelar o Escape no escribe. Los eventos sin divisiones mantienen solo el alcance completo.

Cada división conserva `sx_ygo_divisions.execution_enabled`, independiente de su archivo/actividad y de sus fechas. `SetScopedCompetitionAvailability` bloquea primero el evento y después sus divisiones en orden de ID, valida temporada, pertenencia y una instantánea optimista de todas las divisiones y guarda el cambio y su auditoría en una única transacción; respeta transacciones prestadas. Activar/desactivar el evento completo aplica a todas sus divisiones. Activar una selección reabre el evento si hace falta, manteniendo desactivadas las demás divisiones que estaban ocultas por el bloqueo global anterior.

La visibilidad de un combate exige evento y división habilitados. La proyección descarta las jornadas sin combates visibles y preserva los demás combates de una jornada compartida. Centro de partidas y programación conservan todos los registros. Las escrituras de resultados y de duelo en vivo también consultan el bloqueo de división en servidor; el calendario y las notificaciones no son una barrera de autorización.
