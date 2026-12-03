/* Lunar Rover V1 - formale Eigenschaften (Stufe 03).
   Modell: models/uppaal/lunar_rover.xml. Erklaerung und Ergebnisse: docs/verification.md.
   Ausfuehren: make verify (Protokolle: results/verification.log, results/verification-faulty.log).

   E = Eigenschaft (Nachweis einer Anforderung). P = Plausibilitaet: Erreichbarkeit der Voraussetzung einer
   Eigenschaft; belegt allein kein gefordertes Verhalten.

   Pruefstelle: environment.EXECUTE entspricht dem Protokolleintrag einer Sekunde (docs/interfaces.md). Die uebrigen
   Orte der Umgebung sind Zwischenzustaende ohne Zeitverbrauch und zaehlen nicht.
   Zeiteinheit: 1 = 1 Sekunde.
   environment.heartbeat_clock misst die Zeit seit dem letzten Heartbeat bzw. seit dem Einschalten, unabhaengig vom
   Watchdog der Sicherheitssteuerung. In EXECUTE laeuft environment.step_clock von 0 bis 1 mit;
   environment.heartbeat_clock - environment.step_clock ist der Wert am Anfang der Sekunde.
   environment.heartbeats_timely: Die Heartbeats kommen rechtzeitig (Normalbedingungen, docs/assumptions.md). */

/* E1 Deadlock-Freiheit (alle Anforderungen).
   Das Gesamtsystem mit Umgebung blockiert nie. Missionsende und Notabschaltung sind keine Deadlocks, weil die
   Umgebung jede Sekunde weiterlaeuft. */
A[] not deadlock

/* E2 Sicherheit (Anforderungen 4, 5, 6).
   Beim Einschalten und in jeder Sekunde: Nur im Fahrbetrieb gibt es die Freigabe, und dann geht genau der
   Fahrwunsch an den Antrieb. Sonst (vor dem ersten Heartbeat, nach der Notabschaltung) bekommt der Antrieb STOP,
   egal was die Missionssteuerung will. Vor dem ersten Heartbeat steht der Rover an der Basis. */
A[] ((environment.POWER_ON or environment.EXECUTE) imply (safety_controller.OPERATIONAL imply move_permitted and actuator_command == mission_request) and (not safety_controller.OPERATIONAL imply not move_permitted and actuator_command == STOP) and (safety_controller.INIT imply position == BASE_POSITION))

/* E3 Sicherheit (Anforderung 7).
   Auf Feld 5 bekommt der Antrieb nie den Befehl vorwaerts, auf Feld 0 nie den Befehl rueckwaerts. */
A[] (environment.EXECUTE imply (position < TARGET_POSITION or actuator_command != FORWARD) and (position > BASE_POSITION or actuator_command != BACKWARD))

/* E4 Missionsablauf und Akku (Anforderungen 1, 2, 3).
   Wartet der Rover noch, hat der Akku hoechstens 6 und er steht an der Basis. Auf der Hinfahrt ist er vor dem
   Ziel und der Akku hat mehr als 6. Auf der Rueckfahrt ist er nicht an der Basis und der Akku hat mehr
   Energieeinheiten, als der Rueckweg Felder hat. Nach dem Missionsende steht er an der Basis. */
A[] (environment.EXECUTE imply (mission_controller.IDLE imply battery <= BATTERY_LOW and position == BASE_POSITION) and (mission_controller.EXPLORING imply battery > BATTERY_LOW and position < TARGET_POSITION) and (mission_controller.RETURNING imply position > BASE_POSITION and battery > position) and (mission_controller.COMPLETED imply position == BASE_POSITION))

/* E5 Zeitschranke (Anforderung 8).
   Ausloeser: letzter Heartbeat bzw. Einschalten. Ziel: Notabschaltung und STOP. Frist: WATCHDOG_TIMEOUT = 3 s.
   Sind am Anfang einer Sekunde 3 s ohne Heartbeat vergangen, ist der Rover in der Notabschaltung und der
   Antrieb bekommt STOP. */
A[] ((environment.EXECUTE and environment.heartbeat_clock - environment.step_clock >= WATCHDOG_TIMEOUT) imply (safety_controller.EMERGENCY_STOP and actuator_command == STOP))

/* E6 Kein Fehlalarm (Anforderung 9).
   Annahme: Die Heartbeats kommen rechtzeitig. Dann gibt es nie eine Notabschaltung. Gilt nur fuer Laeufe mit
   durchgehend rechtzeitigen Heartbeats. "Nicht frueher als nach 3 s" (Anforderung 8) folgt fuer alle Laeufe nur
   mit der Begruendung in docs/verification.md, nicht aus dieser Abfrage allein. */
A[] (environment.heartbeats_timely imply not safety_controller.EMERGENCY_STOP)

/* E7 Fortschritt (Anforderung 10).
   Annahmen: Normalbedingungen. Die Mission laeuft (also hatte der Akku beim Start mehr als 6) und die
   Heartbeats kommen rechtzeitig. Dann ist die Mission irgendwann erfuellt: Der Rover kehrt um und erreicht
   die Basis. Zeitfortschritt: Jede Sekunde dauert genau 1 Zeiteinheit (environment.EXECUTE: step_clock <= 1, step_clock == 1). */
(mission_controller.EXPLORING and environment.heartbeats_timely) --> mission_controller.COMPLETED

/* P1 (zu E4) Die Mission startet nicht, obwohl die Freigabe da ist (Startakku zu niedrig, S10). */
E<> (environment.EXECUTE and mission_controller.IDLE and safety_controller.OPERATIONAL)

/* P2 (zu E3, E4) Umkehr am Ziel (S1). */
E<> (environment.EXECUTE and mission_controller.RETURNING and position == TARGET_POSITION)

/* P3 (zu E4) Umkehr wegen niedrigem Akku vor dem Ziel (S2). */
E<> (environment.EXECUTE and mission_controller.RETURNING and position < TARGET_POSITION and battery == BATTERY_LOW)

/* P4 (zu E2) Vor dem ersten Heartbeat will der Rover fahren (S1, Sekunde 0). */
E<> (environment.EXECUTE and safety_controller.INIT and mission_request != STOP)

/* P5 (zu E2) Nach der Notabschaltung kommt wieder ein Heartbeat und der Rover will fahren (S4). */
E<> (environment.EXECUTE and safety_controller.EMERGENCY_STOP and heartbeat and mission_request != STOP)

/* P6 (zu E5) 3 s ohne Heartbeat, waehrend der Rover fahren will (S4, S9). */
E<> (environment.EXECUTE and environment.heartbeat_clock - environment.step_clock >= WATCHDOG_TIMEOUT and mission_request != STOP)

/* P7 (zu E6, E7) Unter Normalbedingungen fehlt auf der Hinfahrt ein Heartbeat: Am Anfang einer Sekunde sind
   2 s seit dem letzten Heartbeat vergangen (S6). */
E<> (environment.COMPUTE and environment.heartbeats_timely and mission_controller.EXPLORING and safety_controller.OPERATIONAL and safety_controller.watchdog_counter == WATCHDOG_TIMEOUT - 1)
