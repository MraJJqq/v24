# V24 architecture — Bitget

## Replication boundary

V24 is an independent Bitget USDT-FUTURES application. The original presentation, K-line view, EMA engine, drawing tools, logo, rolling cards, timeframe wheel, lifecycle, rotation, pause behavior, and cache-first rendering are retained. Only exchange adapters, native period mapping, and V24 storage/deployment identities differ.

## Bitget adapters

- REST base: `https://api.bitget.com`
- Contract directory: `/api/v2/mix/market/contracts?productType=USDT-FUTURES`
- Latest candles: `/api/v2/mix/market/candles`
- Historical candles: `/api/v2/mix/market/history-candles` (maximum 200 rows per request)
- Tickers: `/api/v2/mix/market/tickers?productType=USDT-FUTURES`
- Public WebSocket: `wss://ws.bitget.com/v2/ws/public`
- Candle channels: `candle15m`, `candle30m`, `candle1H`, `candle4H`, `candle6H`
- Product type: `USDT-FUTURES`

## Instruments and periods

The original 11-instrument catalog is preserved: BTC, HYPE, XAU, CL, SKHYNIX, MU, OPENAI, MSFT, GOOGL, SPCX, NVDA. Bitget contract-directory validation determines which instruments can be subscribed; a directory outage is diagnostic and does not block configured WebSocket startup.

Native periods are 15m, 30m, 1H, 4H, 6H. The previous 8H slot is replaced by Bitget-native 6H; no synthetic 8H candles are generated. Bitget's default 6H candles use the exchange-local UTC+8 boundary; the controller applies the corresponding 8-hour alignment offset.

## K-line and EMA lifecycle

1. Read the selected V24 Bitget series from its independent IndexedDB cache.
2. Render usable cached K-lines immediately; do not wait for REST, integrity scans, or EMA rebuilds.
3. Reconcile latest REST candles and page historical repair independently in the background.
4. Subscribe to all supported instrument/timeframe feeds over two balanced WebSocket connections.
5. Paint WebSocket updates immediately, then persist asynchronously; detect gaps and schedule targeted REST repair.
6. REST writes are timestamp/source ordered and cannot overwrite newer WebSocket writes.
7. Build EMA from closed candles only; prepare and persist EMA in the background.
8. Keep bounded hot caches and invalidate through V24-only cross-tab coordination.
9. Suspend/resume REST repair and WebSocket subscriptions with page lifecycle events.

## Storage and deployment isolation

V24 uses separate IndexedDB, localStorage, BroadcastChannel, Web Locks, service-worker cache, and backfill task namespaces. The V24 GitHub Pages workflow deploys from this repository's main branch; no runtime data or cache is shared with any other version.
