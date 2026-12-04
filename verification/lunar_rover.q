/* Lunar Rover V2 - formale Eigenschaften (Stufe 03).
   Modell: models/uppaal/lunar_rover.xml. Erklaerung und Ergebnisse: docs/verification.md.
   Ausfuehren: make verify (Protokolle: results/verification.log, results/verification-faulty.log,
   results/verification-faulty-return.log).

   E = Eigenschaft (Nachweis einer Anforderung, muss erfuellt sein).
   P = Plausibilitaet: Erreichbarkeit der Voraussetzung einer Eigenschaft oder einer Grenze; belegt allein kein
       gefordertes Verhalten.
   N = Notwendigkeit einer Annahme: muss im richtigen Modell NICHT erfuellt sein. Zeigt, dass eine Eigenschaft
       wirklich auf dieser Annahme beruht und nicht schon aus dem Aufbau des Modells folgt.

   Pruefstelle: clock_and_heartbeat.EXECUTE entspricht dem Protokolleintrag einer Sekunde (docs/interfaces.md):
   Messwerte zu Beginn der Sekunde, Zustaende nach dem Schritt, Befehl nach der Arbitrierung. Die uebrigen Orte der
   Umgebung sind Zwischenzustaende ohne Zeitverbrauch. Akku und Abstand aendern sich nur am Ende einer Sekunde (tick);
   jeder Wert erscheint also an einer Pruefstelle.
   Zeiteinheit: 1 = 1 Sekunde. In EXECUTE laeuft clock_and_heartbeat.step_clock von 0 bis 1 mit.
   clock_and_heartbeat.heartbeat_clock - clock_and_heartbeat.step_clock ist in EXECUTE die Zeit vom letzten
   rechtzeitigen Heartbeat (bzw. vom Einschalten) bis zum Beginn der Sekunde. Die Uhr gehoert zur Umgebung und liest
   keinen Zustand der Steuerungen.
   Laufparameter (beim Einschalten gewaehlt, danach fest): clock_and_heartbeat.heartbeats_timely = rechtzeitige
   Heartbeats, progress_assumed = A8. Abfragen ohne diese Parameter gelten fuer alle Laeufe, also fuer beliebige
   Heartbeat-Ausfaelle, jede Fahrereingabe und beliebig lange Wartezeiten. */

/* E1 Deadlock-Freiheit (alle Anforderungen).
   Das Gesamtsystem mit Umgebung und Fahrer blockiert nie. Missionsende und Notabschaltung sind keine Deadlocks,
   weil die Umgebung jede Sekunde weiterlaeuft. */
A[] not deadlock

/* E2 Sicherheitseigenschaft 1: Arbitrierung und Freigabe (R4, R5, R11; R6 mit dem Aufbau der SC).
   Beim Einschalten und in jeder Sekunde: Die Freigabe besteht genau im Fahrbetrieb. Mit Freigabe geht genau der
   Fahrwunsch an den Antrieb, ohne Freigabe STOP. MANUAL geht genau dann an den Antrieb, wenn die MC in der Erkundung
   ist und die Freigabe besteht. Vor dem ersten angenommenen Heartbeat kommt kein Heartbeat an (sonst waere er
   angenommen oder die Frist abgelaufen), der Rover steht und ist an der Basis. */
A[] ((clock_and_heartbeat.POWER_ON or clock_and_heartbeat.EXECUTE) imply (safety_controller.OPERATIONAL imply move_permitted) and (not safety_controller.OPERATIONAL imply not move_permitted) and (move_permitted imply actuator_command == mission_request) and (not move_permitted imply actuator_command == STOP) and (actuator_command == MANUAL imply mission_controller.EXPLORING and move_permitted) and (mission_controller.EXPLORING and move_permitted imply actuator_command == MANUAL) and (safety_controller.INIT imply not heartbeat and rover_physics.STANDING and distance == 0))

/* E3 Missionsablauf (R1, R2, R3).
   Wartet die MC, hat der Akku hoechstens 2, der Rover ist an der Basis und will nicht fahren. In der Erkundung hat
   der Akku mindestens Abstand + 3 und der Abstand ist hoechstens 3 (Rueckfahrt nicht zu spaet). Auf der Rueckfahrt
   ist der Fahrwunsch RETURN. Im Missionsende ist der Abstand 0 und der Fahrwunsch STOP. */
A[] (clock_and_heartbeat.EXECUTE imply (mission_controller.IDLE imply battery <= BATTERY_RESERVE + 1 and distance == 0 and mission_request == STOP) and (mission_controller.EXPLORING imply battery >= distance + BATTERY_RESERVE + 2 and distance < AREA_LIMIT and mission_request == MANUAL) and (mission_controller.RETURNING imply mission_request == RETURN) and (mission_controller.COMPLETED imply distance == 0 and mission_request == STOP))

/* E4 Sicherheitseigenschaft 2: Gebiet (R7).
   Der Abstand ist in jeder Sekunde hoechstens 4. Der Wertebereich erlaubt 5. */
A[] (clock_and_heartbeat.EXECUTE imply distance <= AREA_LIMIT)

/* E5 Sicherheitseigenschaft 3: Energie (R12).
   Sobald die Mission begonnen hat, ist der Akku in jeder Sekunde mindestens so gross wie der Abstand. Steht der
   Rover auf der Rueckfahrt oder im Missionsende in der Basiszone, hat er mindestens 1 Energieeinheit. */
A[] (clock_and_heartbeat.EXECUTE imply (not mission_controller.IDLE imply battery >= distance) and ((mission_controller.RETURNING or mission_controller.COMPLETED) and distance == 0 imply battery >= BATTERY_RESERVE))

/* E6 Zeitschranke des Watchdogs, genau (R8; R9 an der Frist).
   Ausloeser: letzter rechtzeitiger Heartbeat bzw. Einschalten. Ziel: Notabschaltung und STOP. Frist: 3 s.
   Nicht zu spaet: Sind zu Beginn einer Sekunde 3 s vergangen, ist die Notabschaltung da und der Antrieb bekommt
   STOP. Nicht zu frueh: Ist die Notabschaltung da, sind 3 s vergangen. Ein Heartbeat genau an der Frist setzt die
   Uhr nicht zurueck; eine SC, die ihn annimmt, verletzt deshalb den ersten Teil. */
A[] (clock_and_heartbeat.EXECUTE imply (clock_and_heartbeat.heartbeat_clock - clock_and_heartbeat.step_clock >= WATCHDOG_TIMEOUT imply safety_controller.EMERGENCY_STOP and actuator_command == STOP) and (safety_controller.EMERGENCY_STOP imply clock_and_heartbeat.heartbeat_clock - clock_and_heartbeat.step_clock >= WATCHDOG_TIMEOUT))

/* E7 Kein Fehlalarm, Rueckfahrt bleibt bestehen (R9; Steuerungsteil von R10).
   Annahme: rechtzeitige Heartbeats. Ohne A8, also fuer beliebig lange Wartezeiten von Nachlauf und Rueckweg:
   Es gibt nie eine Notabschaltung, und auf der Rueckfahrt bekommt der Antrieb in jeder Sekunde RETURN. */
A[] (clock_and_heartbeat.heartbeats_timely imply not safety_controller.EMERGENCY_STOP and (clock_and_heartbeat.EXECUTE and mission_controller.RETURNING imply actuator_command == RETURN))

/* E8 Fortschritt (R10).
   Annahmen: Normalbedingungen, also rechtzeitige Heartbeats und A8 in der strengeren Form des Modells (Nachlauf
   hoechstens 1 s, auf dem Rueckweg aendert sich jede Sekunde Akku oder Abstand). Nach Beginn der Rueckfahrt
   meldet die MC nach endlich vielen Sekunden COMPLETED. Zeitfortschritt: jede Sekunde dauert genau 1 Zeiteinheit.
   Fuer laengere endliche Wartezeiten gilt R10 nur mit der Begruendung in docs/verification.md. */
(mission_controller.RETURNING and clock_and_heartbeat.heartbeats_timely and progress_assumed) --> mission_controller.COMPLETED

/* N1 (zu E8) A8 ist noetig: Ohne A8 gilt der Fortschritt nicht, auch bei rechtzeitigen Heartbeats. Der Rover darf
   auf dem Rueckweg dann beliebig lange stehen. Muss NICHT erfuellt sein. */
(mission_controller.RETURNING and clock_and_heartbeat.heartbeats_timely and not progress_assumed) --> mission_controller.COMPLETED

/* P1 (zu E2, E3) Akku beim Start zu niedrig: Die Mission startet nicht, obwohl die Freigabe da ist (S10). */
E<> (clock_and_heartbeat.EXECUTE and mission_controller.IDLE and safety_controller.OPERATIONAL)

/* P2 (zu E3, E5) Rueckfahrt wegen der Energie im Gebiet. rover_physics.DRIVING: In der Sekunde davor fuhr der Fahrer
   (MANUAL, also Erkundung); die MC wechselt also genau jetzt (S2). */
E<> (clock_and_heartbeat.EXECUTE and mission_controller.RETURNING and rover_physics.DRIVING and battery <= distance + BATTERY_RESERVE + 1 and distance < AREA_LIMIT)

/* P3 (zu E3, E4) Rueckfahrt am Gebietsrand bei genug Energie, genau in der Sekunde des Wechsels (S12). */
E<> (clock_and_heartbeat.EXECUTE and mission_controller.RETURNING and rover_physics.DRIVING and distance == AREA_LIMIT and battery > distance + BATTERY_RESERVE + 1)

/* P4 (zu E2) Vor dem ersten Heartbeat will die MC den Fahrer fahren lassen (S1, Sekunde 0). */
E<> (clock_and_heartbeat.EXECUTE and safety_controller.INIT and mission_request == MANUAL)

/* P5 (zu E2, E6) Notabschaltung mitten in der Erkundung; danach Nachlauf mit STOP (S7 bis S9 mit Nachlauf). */
E<> (clock_and_heartbeat.EXECUTE and safety_controller.EMERGENCY_STOP and mission_controller.EXPLORING and rover_physics.OVERRUN)

/* P6 (zu E2, E6) Ein Heartbeat kommt genau 3 s nach dem letzten, also zu spaet, waehrend die MC fahren will (S7). */
E<> (clock_and_heartbeat.EXECUTE and heartbeat and clock_and_heartbeat.heartbeat_clock - clock_and_heartbeat.step_clock == WATCHDOG_TIMEOUT and mission_request != STOP)

/* P7 (zu E7, E8) Unter Normalbedingungen fehlt auf der Rueckfahrt vom Gebietsrand ein Heartbeat: In dieser Sekunde
   kommt keiner, der letzte kam vor 1 s (S6). */
E<> (clock_and_heartbeat.EXECUTE and clock_and_heartbeat.heartbeats_timely and progress_assumed and not heartbeat and clock_and_heartbeat.heartbeat_clock - clock_and_heartbeat.step_clock == 1 and mission_controller.RETURNING and distance == AREA_LIMIT)

/* P8 (zu E4, E5) Nachlauf nach dem Wechsel zur Rueckfahrt mit der groessten Aenderung (seit Beginn der letzten
   Sekunde MANUAL Akku -1 und Abstand +1). Er endet genau am Gebietsrand mit genau 1 Energieeinheit Spielraum. */
E<> (clock_and_heartbeat.EXECUTE and rover_physics.OVERRUN and mission_controller.RETURNING and rover_physics.overrun_battery_used == 1 and distance == rover_physics.manual_start_distance + 1 and distance == AREA_LIMIT and battery == distance + BATTERY_RESERVE)

/* P9 (zu E5) Versatz beim Runden auf dem Rueckweg: Der Akku ist dem Abstand um 1 vorausgeeilt, unterwegs ist der
   Akku genau gleich dem Abstand. */
E<> (clock_and_heartbeat.EXECUTE and rover_physics.HOMING and rover_physics.rounding_offset == 1 and battery == distance and distance > 0)

/* P10 (zu E3, E5) Mission erfuellt mit der kleinsten Reserve von 1 Energieeinheit (S3, S13). */
E<> (clock_and_heartbeat.EXECUTE and mission_controller.COMPLETED and battery == BATTERY_RESERVE)
