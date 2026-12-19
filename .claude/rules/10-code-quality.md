# Kódminőségi szabályok

- TypeScript `strict` mód; indokolatlan `any` tilos. Ismeretlen külső adat típusa `unknown`, amelyet Zod-dal kell szűkíteni.
- Egy fájl / függvény / komponens egyetlen, világos felelősséggel rendelkezzen; beszédes, angol nyelvű azonosítók.
- A rétegszabályokat (`domain` ← `application` ← `infrastructure`; a megjelenítés csak a `src/server/container.ts`-en át ér el adatot) nem szabad megkerülni.
- Pénzügyi számítás nem kerülhet React-komponensbe, Route Handlerbe vagy provider-adapterbe – csak a `src/domain`-be.
- API-hívás nem kerülhet közvetlenül megjelenítési komponensbe.
- Minden aszinkron művelethez legyen hiba- és loading állapot.
- A hiányzó adatot ne helyettesítsd 0-val.
- Új függőség csak akkor, ha a platform vagy a meglévő stack nem oldja meg; pontos verzióval.
- Viselkedésváltozás vagy hibajavítás mellé teszt is jár.
- Feladathoz nem kapcsolódó refaktorálás tilos ugyanabban a változtatásban.
