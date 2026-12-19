# ADR-0013: shadcn/ui „radix-nova” stílus, a `cn` csomag és a `shadcn` mint fejlesztői függőség

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-19
- **Döntéshozó:** Claude Code (Phase 03 végrehajtása közben), a felhasználó fáziszáró jóváhagyásával
- **Kapcsolódó:** [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md), [09_UI_UX_DESIGN.md](../09_UI_UX_DESIGN.md), [PHASE_03_UI_UX_FOUNDATION.md](../phases/PHASE_03_UI_UX_FOUNDATION.md)

## Kontextus

- Tény (`npx shadcn@4.24.1 init --help`, 2026-12-19): a CLI új kapcsolókat kapott: `--base` (`base`, `radix`, `aria`, `ui-sdk`) és `--preset`.
  Az alapértelmezés (`--defaults`) a **Base UI** alapú `base-nova` preset. A Phase 03 kódja (`asChild`) viszont **Radix UI**-t feltételez.
- Tény: a nem interaktív terminálban az init egy preset-kérdésnél megállt (Nova, Vega, Maia, Lyra, Mira, Luma, Sera, Rhea, Custom); a dokumentum ezt nem ismerte.
- Tény: az init a `clsx` + `tailwind-merge` páros helyett a `cn@0.5.2` csomagot telepítette (`src/lib/utils.ts`: `export { cn } from 'cn'`).
  Az npm-adatok szerint a csomag forrása `github.com/shadcn-ui/cn`, karbantartója a shadcn szerzője; leírása: „Drop-in replacement for clsx + tailwind-merge”.
- Tény: az init a `globals.css`-be beírta az `@import "shadcn/tailwind.css"` sort, és a `shadcn` csomagot **futásidejű** függőségként vette fel.
  A csomagra csak a CSS-fordításhoz (build-időben) van szükség.
- Tény: az init a Google Fonts-ból töltött Geist betűtípust is bekötötte a `layout.tsx`-be; a `09_UI_UX_DESIGN.md` rendszerbetűtípust ír elő (nincs webfont).

## Döntés

1. Inicializálás: `npx shadcn@4.24.1 init -b radix -p nova --no-monorepo --no-rtl -y` → `components.json`: `"style": "radix-nova"`, `baseColor: neutral`, CSS-változók, Lucide ikonok.
2. A `cn` csomag marad (a shadcn által generált minden komponens ezt importálja; a cseréje a generált kód kézi átírását igényelné).
3. A `shadcn@4.24.1` **devDependency** (fejlesztői függőség) lett: csak a CLI-hez és a build közbeni CSS-importhoz kell.
4. A Geist betűtípust eltávolítottuk; a `--font-sans` a `globals.css` `@theme inline` blokkjában a rendszerbetűtípusra mutat.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| Base UI (`base-nova`, a CLI alapértelmezése) | A shadcn új alapértelmezése | A fázisdokumentum minden `asChild`-os kódja átírandó (`render` prop) | Felesleges eltérés a jóváhagyott tervtől |
| `clsx` + `tailwind-merge` kézzel | Ismertebb, sok példa | Minden generált komponens importját át kellene írni, és a jövőbeli `shadcn add` újra `cn`-t hozna | Folyamatos kézi utómunka |
| `shadcn` futásidejű függőségként hagyva | A CLI alapértelmezése | A CLI és függőségei a futásidejű fába kerülnek | Nincs futásidejű szerepe |
| Geist webfont | Egységes megjelenés minden gépen | Hálózati letöltés a buildnél, eltér a jóváhagyott UI-tervtől | `09_UI_UX_DESIGN.md` |

## Következmények

- Pozitív: a fázisdokumentum Radix-alapú kódja változtatás nélkül működik; nincs webfont; tisztább futásidejű függőségi fa.
- Negatív / kockázat: a `cn` fiatal csomag (0.x) – frissítéskor a shadcn kiadási jegyzeteit ellenőrizni kell. A Vercel-buildnek telepítenie kell a
  fejlesztői függőségeket (ez az alapértelmezett viselkedés; a Phase 13-ban ellenőrizendő).
- Új shadcn-komponens hozzáadása: `npx shadcn@4.24.1 add <név>`, utána `npm run format` (a generált kód idézőjel-stílusa eltér a Prettier-beállítástól).

## Felülvizsgálat

shadcn-főverzióváltáskor, illetve ha a `cn` csomag karbantartása megszűnik.
