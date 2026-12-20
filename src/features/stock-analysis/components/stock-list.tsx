import Link from 'next/link';
import type { StockListItemView, StockListView } from '@/application/dto/stock-analysis-view-model';
import { DeltaValue } from '@/components/data-display/delta-value';
import { MissingValue } from '@/components/data-display/missing-value';
import { EmptyState } from '@/components/feedback/empty-state';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate, formatDateTime } from '@/lib/format';
import { formatMetricValue } from '../format-metric';

function Change({ item }: { item: StockListItemView }) {
  const value = item.dailyChange.value;
  const text = formatMetricValue(item.dailyChange, { signed: true });
  if (value === null || text === null) {
    return <MissingValue reason={item.dailyChange.reasonHu ?? 'Nincs adat'} />;
  }
  const direction = /^-/.test(value) ? 'down' : /^0(\.0*)?$/.test(value) ? 'flat' : 'up';
  return <DeltaValue text={text} direction={direction} />;
}

function Price({ item }: { item: StockListItemView }) {
  const text = formatMetricValue(item.price);
  return text === null ? (
    <MissingValue reason={item.price.reasonHu ?? 'Nincs árfolyam'} />
  ) : (
    <>{text}</>
  );
}

/**
 * Részvénylista (T-07-12): a felhasználó legutóbb megnyitott részvényei és az összes elemzett (tárolt) részvény az
 * elsődleges jegyzés árával és napi változásával. Új részvényt a felső kereső (Ctrl+K) ad hozzá.
 */
export function StockList({ list }: { list: StockListView }) {
  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-[28px] leading-tight font-semibold text-ink">Részvények</h1>
        <p className="text-sm text-ink-muted">
          Az elemzett részvények. Új részvényt a felső keresővel (Ctrl+K) adhatsz hozzá.
        </p>
      </header>

      {list.recent.length > 0 ? (
        <section aria-labelledby="recent-title" className="space-y-3">
          <h2 id="recent-title" className="text-xl font-semibold text-ink">
            Legutóbb elemzett
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="recent-stocks">
            {list.recent.map((item) => (
              <li key={item.instrumentId}>
                <Link
                  href={`/stocks/${item.instrumentId}`}
                  className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Card size="sm" className="h-full hover:bg-muted/40">
                    <CardContent className="space-y-1">
                      <p className="font-medium text-ink">{item.name}</p>
                      <p className="text-xs text-ink-muted">
                        {item.symbol} · {item.exchangeMic}
                      </p>
                      <p className="flex flex-wrap items-baseline gap-2 text-sm tabular-nums">
                        <Price item={item} />
                        <Change item={item} />
                      </p>
                      <p className="text-xs text-ink-muted">
                        Megnyitva: {formatDateTime(item.lastViewedAt)}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="all-stocks-title" className="space-y-3">
        <h2 id="all-stocks-title" className="text-xl font-semibold text-ink">
          Elemzett részvények
        </h2>
        {list.stocks.length === 0 ? (
          <EmptyState
            title="Még nincs elemzett részvény"
            description="Keress rá egy részvényre a felső keresőben (Ctrl+K) név, ticker vagy ISIN szerint, és válaszd ki a tőzsdei jegyzést."
          />
        ) : (
          <Table data-testid="stock-list">
            <TableCaption className="text-left text-xs">
              Az elsődleges jegyzés legutóbb tárolt ára; a napi változás az előző záróárhoz képest
              (X-11).
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Név</TableHead>
                <TableHead scope="col">Ticker</TableHead>
                <TableHead scope="col">Tőzsde</TableHead>
                <TableHead scope="col" className="text-right">
                  Ár
                </TableHead>
                <TableHead scope="col" className="text-right">
                  Napi változás
                </TableHead>
                <TableHead scope="col">Ár napja</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.stocks.map((item) => (
                <TableRow key={item.instrumentId} data-instrument={item.instrumentId}>
                  <TableHead scope="row" className="font-normal">
                    <Link
                      href={`/stocks/${item.instrumentId}`}
                      className="font-medium text-ink underline-offset-4 hover:underline"
                    >
                      {item.name}
                    </Link>
                  </TableHead>
                  <TableCell className="font-mono">{item.symbol}</TableCell>
                  <TableCell>
                    {item.exchangeName}{' '}
                    <span className="text-xs text-ink-muted">({item.exchangeMic})</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Price item={item} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Change item={item} />
                  </TableCell>
                  <TableCell className="text-xs text-ink-muted">
                    {item.quoteTime ? formatDate(item.quoteTime.slice(0, 10)) : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
