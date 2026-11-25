# Clocks and timer deadlines

Each environment owns one virtual timer cursor. Firing a timer moves the cursor forward to its due instant. A clock read advances it by the existing seeded read step. Date adds the calendar epoch and exposes whole milliseconds. The monotonic clocks expose the same elapsed milliseconds at finer precision. Timer arms and intervals use the cursor directly. A second render replays the first render's clock and restores its cursor afterwards.

The clock uses only the draw seed and virtual time. A sleeping deadline can finish or reveal a difference. A busy computation remains subject to the CPU and call bounds. The existing fifty-instant bound still opens a longer wait. LEAN_BREAK=clock-timeline restores independent clock reads. The stand-ins and replay checks are in tests/clock-timeline.mjs.
