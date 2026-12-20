# ADR-0017: A kibocsátói azonosítók (LEI, SEC CIK) feloldása ISIN-ből és hivatalos névből, csak egyértelmű egyezéssel

- **Státusz:** Elfogadva
- **Dátum:** 2026-12-20
- **Döntéshozó:** felhasználó („Mivel nem egyértelműek a nevek, lehessen ISIN-nel is keresni”; az OTP-szabály jóváhagyva) és fejlesztő (Phase 06, T-06-17, T-06-18)
- **Kapcsolódó:** [ADR-0006](ADR-0006-mvp-data-source-selection.md) · [ADR-0010](ADR-0010-instrument-listing-identity-model.md) · [07_DATA_SOURCES.md](../07_DATA_SOURCES.md) 6.3 és 6.4

## Kontextus

A kimutatásokat azonosító alapján kérjük le: a SEC EDGAR a **CIK** (Central Index Key, a SEC cégazonosítója), a
filings.xbrl.org (ESEF) a **LEI** (Legal Entity Identifier, 20 karakteres nemzetközi jogalany-azonosító) alapján.
Az élő próba (T-06-16) szerint:

- A tőzsdei **ticker** tőzsdék között nem egyértelmű (Xetra `ALV` = Allianz, SEC `ALV` = Autoliv), ezért a nem USA-jegyzéshez
  ticker alapján nem kérhetünk CIK-et. Emiatt a Xetrán felvett SAP-nak nem volt kimutatása, pedig 20-F-et ad le a SEC-nek.
- A keresők **neve** nem egyezik a hivatalos névvel (a Twelve Data és az OpenFIGI „OTP Bank Plc”, a GLEIF és az ESEF
  „OTP Bank Nyrt.”). Emiatt az OTP LEI-je nem oldódott fel.
- Az **ISIN** (az értékpapír nemzetközi azonosítója) egyértelmű. A GLEIF a SAP ISIN-jéhez egyetlen LEI-t ad, „SAP SE”
  hivatalos névvel, az OTP ISIN-jéhez viszont nem ad LEI-t.

## Döntés

1. **Az ISIN az elsődleges kiindulópont.** Az ISIN-es keresés találatai hordozzák az ISIN-t, és ez hozzáadáskor
   az instrumentumhoz kerül.
2. **LEI** (`providers/gleif/lei-resolver.ts`). Sorrend, és mindegyik lépés csak egyetlen találatot fogad el:
   1. GLEIF ISIN → LEI;
   2. filings.xbrl.org pontos névegyezés;
   3. **csak ISIN mellett:** GLEIF-névkeresés az ISIN országkódjára szűrve. Ezután pontos **alapnév**-egyezés kell (a név
      végén álló jogi forma nélkül, pl. Plc = Nyrt. = SE), és csak aktív szervezet fogadható el. Ha 50-nél több a találat, nincs LEI.
3. **CIK nem USA-részvényhez** (`sec-edgar/adapter.ts` → `findByLegalName`): a LEI-hez kapott **hivatalos név** pontos
   egyezése a SEC cégnévlistájában. Itt csak a formai eltérés számít egyformának (kis/nagybetű, írásjel, a SEC név végi
   `/` és államkód); a jogi forma nem hagyható el. Ha ugyanaz a név több CIK-hez tartozik, nincs CIK. USA-jegyzésnél
   marad a ticker → CIK.
4. **Pótlás:** tickerrel felvett jegyzés ISIN-es keresés utáni újbóli kiválasztásakor az új ISIN és a hiányzó LEI/CIK
   pótlódik. Kivétel: ha az ISIN már egy másik instrumentumé, vagy a talált LEI ütközik a tárolttal, nem pótlódik semmi.
5. **Inkább nincs adat, mint rossz adat:** kétes esetben nincs azonosító, így kimutatás sem.

## Megfontolt alternatívák

| Alternatíva | Előny | Hátrány | Miért nem? |
|---|---|---|---|
| CIK a tőzsdei tickerből nem USA-jegyzésnél is | Egyszerű | Rossz cég kimutatása (ALV) | Adatminőség |
| ISIN → OpenFIGI → amerikai ticker → CIK | Csak azonosító | Az eredeti ISIN amerikai tickere az OTC-s `SAPGF`, nem a SEC-nél bejelentő ADR (`SAP`, más ISIN) | Nem működik |
| GLEIF-névkeresés ország nélkül | Több találat | „OTP Bank”: romániai bank, szakszervezet … | Nem egyértelmű |
| Hasonlósági (fuzzy) névegyezés | Nagyobb lefedettség | Hamis egyezés kockázata | Adatminőség |

## Következmények

- Pozitív: a SAP (Xetra) SEC-kimutatást (EUR, IFRS), az OTP ESEF-kimutatást (HUF) kap. A tickerrel felvett jegyzés ISIN-es
  kereséssel utólag javítható.
- Negatív: ISIN nélkül (tickeres keresés) nem USA-részvénynél csak a pontos ESEF-név adhat LEI-t. A felület ezért tippben
  ajánlja az ISIN-es keresést. Hozzáadáskor 1–3 további kérés indul (GLEIF, SEC-lista – ez 24 óráig a memóriában marad).
- Teendő: a jogiforma-lista bővítése, ha új piacon kell (`providers/shared/legal-name.ts`).
