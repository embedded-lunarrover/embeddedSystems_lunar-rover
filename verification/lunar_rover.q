/* Lunar Rover V1 - formale Eigenschaften (Stufe 03).
   Modell: models/lunar_rover.xml. Erklaerung und Ergebnisse: docs/verification.md.
   Ausfuehren: make verify (Protokolle: results/verification.log, results/verification-faulty.log).

   E = Eigenschaft (Nachweis einer Anforderung). P = Plausibilitaet: Erreichbarkeit der Voraussetzung einer
   Eigenschaft; belegt allein kein gefordertes Verhalten.

   Pruefstelle: Env.EXECUTE entspricht dem Protokolleintrag einer Sekunde (docs/interfaces.md). Die uebrigen
   Orte der Umgebung sind Zwischenzustaende ohne Zeitverbrauch und zaehlen nicht.
   Zeiteinheit: 1 = 1 Sekunde.
   Env.h misst die Zeit seit dem letzten Heartbeat bzw. seit dem Einschalten, unabhaengig vom Watchdog der
   Sicherheitssteuerung. In EXECUTE laeuft Env.x von 0 bis 1 mit; Env.h - Env.x ist der Wert am Anfang der Sekunde.
   Env.hb_timely: Die Heartbeats kommen rechtzeitig (Normalbedingungen, docs/assumptions.md). */

/* E1 Deadlock-Freiheit (alle Anforderungen).
   Das Gesamtsystem mit Umgebung blockiert nie. Missionsende und Notabschaltung sind keine Deadlocks, weil die
   Umgebung jede Sekunde weiterlaeuft. */
A[] not deadlock

/* E2 Sicherheit (Anforderungen 4, 5, 6).
   Beim Einschalten und in jeder Sekunde: Nur im Fahrbetrieb gibt es die Freigabe, und dann geht genau der
   Fahrwunsch an den Antrieb. Sonst (vor dem ersten Heartbeat, nach der Notabschaltung) bekommt der Antrieb STOP,
   egal was die Missionssteuerung will. Vor dem ersten Heartbeat steht der Rover an der Basis. */
A[] ((Env.POWER_ON or Env.EXECUTE) imply (SC.OPERATIONAL imply move_permitted and actuator_cmd == mission_request) and (not SC.OPERATIONAL imply not move_permitted and actuator_cmd == STOP) and (SC.INIT imply position == BASE_POS))

/* E3 Sicherheit (Anforderung 7).
   Auf Feld 5 bekommt der Antrieb nie den Befehl vorwaerts, auf Feld 0 nie den Befehl rueckwaerts. */
A[] (Env.EXECUTE imply (position < TARGET_POS or actuator_cmd != FORWARD) and (position > BASE_POS or actuator_cmd != BACKWARD))

/* E4 Missionsablauf und Akku (Anforderungen 1, 2, 3).
   Wartet der Rover noch, hat der Akku hoechstens 6 und er steht an der Basis. Auf der Hinfahrt ist er vor dem
   Ziel und der Akku hat mehr als 6. Auf der Rueckfahrt ist er nicht an der Basis und der Akku hat mehr
   Energieeinheiten, als der Rueckweg Felder hat. Nach dem Missionsende steht er an der Basis. */
A[] (Env.EXECUTE imply (MC.IDLE imply battery <= B_LOW and position == BASE_POS) and (MC.EXPLORING imply battery > B_LOW and position < TARGET_POS) and (MC.RETURNING imply position > BASE_POS and battery > position) and (MC.COMPLETED imply position == BASE_POS))

/* E5 Zeitschranke (Anforderung 8).
   Ausloeser: letzter Heartbeat bzw. Einschalten. Ziel: Notabschaltung und STOP. Frist: WD_TIMEOUT = 3 s.
   Sind am Anfang einer Sekunde 3 s ohne Heartbeat vergangen, ist der Rover in der Notabschaltung und der
   Antrieb bekommt STOP. */
A[] ((Env.EXECUTE and Env.h - Env.x >= WD_TIMEOUT) imply (SC.EMERGENCY_STOP and actuator_cmd == STOP))

/* E6 Kein Fehlalarm (Anforderung 9).
   Annahme: Die Heartbeats kommen rechtzeitig. Dann gibt es nie eine Notabschaltung. Gilt nur fuer Laeufe mit
   durchgehend rechtzeitigen Heartbeats. "Nicht frueher als nach 3 s" (Anforderung 8) folgt fuer alle Laeufe nur
   mit der Begruendung in docs/verification.md, nicht aus dieser Abfrage allein. */
A[] (Env.hb_timely imply not SC.EMERGENCY_STOP)

/* E7 Fortschritt (Anforderung 10).
   Annahmen: Normalbedingungen. Die Mission laeuft (also hatte der Akku beim Start mehr als 6) und die
   Heartbeats kommen rechtzeitig. Dann ist die Mission irgendwann erfuellt: Der Rover kehrt um und erreicht
   die Basis. Zeitfortschritt: Jede Sekunde dauert genau 1 Zeiteinheit (Env.EXECUTE: x <= 1, x == 1). */
(MC.EXPLORING and Env.hb_timely) --> MC.COMPLETED

/* P1 (zu E4) Die Mission startet nicht, obwohl die Freigabe da ist (Startakku zu niedrig, S10). */
E<> (Env.EXECUTE and MC.IDLE and SC.OPERATIONAL)

/* P2 (zu E3, E4) Umkehr am Ziel (S1). */
E<> (Env.EXECUTE and MC.RETURNING and position == TARGET_POS)

/* P3 (zu E4) Umkehr wegen niedrigem Akku vor dem Ziel (S2). */
E<> (Env.EXECUTE and MC.RETURNING and position < TARGET_POS and battery == B_LOW)

/* P4 (zu E2) Vor dem ersten Heartbeat will der Rover fahren (S1, Sekunde 0). */
E<> (Env.EXECUTE and SC.INIT and mission_request != STOP)

/* P5 (zu E2) Nach der Notabschaltung kommt wieder ein Heartbeat und der Rover will fahren (S4). */
E<> (Env.EXECUTE and SC.EMERGENCY_STOP and heartbeat and mission_request != STOP)

/* P6 (zu E5) 3 s ohne Heartbeat, waehrend der Rover fahren will (S4, S9). */
E<> (Env.EXECUTE and Env.h - Env.x >= WD_TIMEOUT and mission_request != STOP)

/* P7 (zu E6, E7) Unter Normalbedingungen fehlt auf der Hinfahrt ein Heartbeat: Am Anfang einer Sekunde sind
   2 s seit dem letzten Heartbeat vergangen (S6). */
E<> (Env.COMPUTE and Env.hb_timely and MC.EXPLORING and SC.OPERATIONAL and SC.wd == WD_TIMEOUT - 1)
