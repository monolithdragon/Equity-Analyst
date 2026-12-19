# Dokumentációs szabályok

- A `docs/` mappa élő dokumentáció: a kód változásával együtt frissül.
- A dokumentáció **magyar**, kezdőknek szól: minden új szakkifejezést meg kell magyarázni (vagy a `docs/13_GLOSSARY.md`-re kell hivatkozni).
- Tilos homályos utasítás („Hozd létre a szükséges fájlokat”, „Implementáld a logikát”). Mindig: pontos fájlútvonal, teljes tartalom vagy pontosan jelölt módosítás, parancs, futtatási mappa, elvárt eredmény.
- A fázisdokumentumok 21 kötelező fejezetét (`docs/phases/`) nem szabad elhagyni.
- Jelentős architekturális vagy függőségi döntés → ADR a `docs/adr/` mappában.
- Le nem futtatott tesztet vagy buildet tilos PASS-nak jelölni.
- Fázis végén frissíteni kell: `docs/project/PROJECT_STATUS.md`, `TASK_BACKLOG.md`, `AI_CONTEXT.md`, `DEVELOPMENT_LOG.md`.
