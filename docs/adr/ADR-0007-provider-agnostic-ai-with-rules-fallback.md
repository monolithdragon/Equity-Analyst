# ADR-0007: Szolgáltatófüggetlen AI, validált kimenet, szabályalapú tartalék

- **Státusz:** Elfogadva (a konkrét szolgáltató a Phase 10 elején véglegesül)
- **Dátum:** 2026-12-19
- **Kapcsolódó:** FR-AI-01…08, [08_AI_ANALYSIS.md](../08_AI_ANALYSIS.md)

## Kontextus

A felhasználó ingyenes AI-keretet kér, és azt, hogy az AI ne találjon ki adatot, és ne helyettesítse a determinisztikus számításokat.
Az ingyenes keretek bizonytalanok, és egyes szolgáltatók az ingyenes kéréseket tanításra is felhasználhatják.

## Döntés

1. `AiAnalysisProvider` port; adapterek: Gemini (javasolt elsődleges), Groq (tartalék), opcionálisan Mistral, OpenRouter, Anthropic Claude (fizetős, csak a felhasználó döntésével).
2. Az AI **csak a domain-motor által kiszámolt pillanatképet** kapja; a kimenet Zod-sémával és **tényvalidátorral** ellenőrzött (minden szám szerepeljen a bemenetben).
3. **Szabályalapú motor** a `src/domain/analysis` mappában: ugyanazt a kimeneti szerkezetet adja, ha nincs AI, elfogyott a keret, vagy a válasz érvénytelen.
4. Személyes (pozíció- és portfólió-) adat csak kifejezett engedéllyel és relatív formában kerülhet az AI-hoz.
5. A kötelező figyelmeztetést az alkalmazás teszi hozzá, nem a modell.

## Következmények

- A szolgáltatócsere csak adaptercsere; a séma, a validátor és a UI közös.
- Az AI-elemzés AI-kulcs nélkül is működik (szabályalapú tartalék).
- A validátor szigorúsága miatt egyes AI-válaszok elutasításra kerülnek; ez szándékos.

## Felülvizsgálat

A Phase 10 elején (szolgáltatóválasztás); utána negyedévente, a feltételek változásakor.
