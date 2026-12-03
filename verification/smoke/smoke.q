/* INFRASTRUCTURE SMOKE QUERIES - NOT PART OF THE LUNAR ROVER.
   Expected results are listed in verification/verify_smoke.py (EXPECTED). */

/* Q1 (expect satisfied): location Busy is reachable. */
E<> T.Busy

/* Q2 (expect satisfied): the system never deadlocks. */
A[] not deadlock

/* Q3 (expect satisfied): the invariant of Busy bounds the clock. */
A[] (T.Busy imply x <= 3)

/* Q4 (expect NOT satisfied): negative control, proves the checker
   can actually refute a false property. */
A[] T.Idle
