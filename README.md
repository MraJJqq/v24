# VEGAS V24 · Bitget

Independent Bitget USDT-FUTURES build based on the V14 presentation, K-line, EMA, drawing, and lifecycle implementations.

- Market data: Bitget REST + public WebSocket
- Instruments: BTC, HYPE, XAU, CL, SKHYNIX, MU, OPENAI, MSFT, GOOGL, SPCX, NVDA
- Native timeframes: 15m, 30m, 1H, 4H, 6H
- Independent V24 IndexedDB, localStorage, BroadcastChannel, and service-worker cache namespaces
- REST history repair runs independently from live WebSocket candle ingestion

The 6H interval is Bitget-native; no synthetic 8H candles are generated.
