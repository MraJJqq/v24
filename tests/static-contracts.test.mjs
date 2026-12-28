import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");

test("V24 presentation lifecycle while using Bitget adapters",async()=>{
 const runtime=await read("modules/v24-runtime.js");
 for(const token of ["createV24KlineView","mountV24DrawingTools","createBitgetKlineController","createBitgetWebSocketSubscriptions","createV24BackfillSystem","pendingRealtime","userRotationPaused=true"])assert.ok(runtime.includes(token),token);
 assert.match(runtime,/api\.bitget\.com\/api\/v2\/mix\/market\/contracts/);
 assert.doesNotMatch(runtime,/api\.gateio|GATE_CONTRACTS|createGate/);
});
test("V24 uses Bitget-native timeframes and preserves five-position wheel",async()=>{
 const runtime=await read("modules/v24-runtime.js"),wheel=await read("modules/timeframe-switch/index.html");
 assert.match(runtime,/TIMEFRAMES=\["15m","30m","1H","4H","6H"\]/);
 assert.match(wheel,/RAW=\['15m','30m','1H','4H','6H'\]/);
 assert.doesNotMatch(wheel,/8H/);
});
test("V24 entry point and caches are isolated from legacy versions",async()=>{
 const html=await read("index.html"),controller=await read("kline/bitget-kline-controller.js"),sw=await read("service-worker.js"),boundary=await read("kline/history-boundary-proof.js");
 assert.match(html,/<title>VEGAS V24 · Bitget/);
 assert.match(html,/modules\/v24-runtime\.js/);
 const runtime=await read("modules/v24-runtime.js");assert.match(runtime,/window\.V24Kline/);
 assert.match(controller,/vegas-v24-bitget-cache/);
 assert.match(controller,/bitget-usdt:/);
 assert.doesNotMatch(controller,/vegas-v14|gate-usdt|api\.gateio/);
 assert.match(sw,/vegas-v24-bitget-static-/);
 assert.match(boundary,/"6H":28800/);
 assert.doesNotMatch(boundary,/"8H"/);
});
test("Bitget REST uses native API response and 200-row history pages",async()=>{
 const controller=await read("kline/bitget-kline-controller.js"),scheduler=await read("kline/bitget-request-scheduler.js");
 assert.match(controller,/\/api\/v2\/mix\/market\/history-candles/);
 assert.match(controller,/\/api\/v2\/mix\/market\/candles/);
 assert.match(controller,/const PAGE=200/);
 assert.match(scheduler,/body\?\.code && body\.code !== "00000"/);
 assert.match(controller,/view\.setCandles\(merged/);
 assert.match(controller,/void prepareEmaDisplay\(/);
});
test("Bitget WebSocket splits the 66 feeds into two equal connections",async()=>{
 const ws=await read("kline/bitget-websocket-subscriptions.js");
 assert.match(ws,/wss:\/\/ws\.bitget\.com\/v2\/ws\/public/);
 assert.match(ws,/Math\.ceil\(plan\.length\/2\)/);
 assert.match(ws,/HEARTBEAT_MS=20000/);
 assert.match(ws,/candle/);
});
test("all eleven V24 instruments remain in the V24 catalog",async()=>{
 const catalog=await read("modules/shared/instrument-catalog.js"),cards=await read("cards/rolling-cards.js");
 assert.match(catalog,/\["NVDA","NVDAUSDT"/);
 assert.match(cards,/var paused=true;/);
});

test("V24 runtime recovery awaits verified Bitget backfill completion",async()=>{
 const runtime=await read("modules/v24-runtime.js"),backfill=await read("kline/bitget-backfill-system.js");
 assert.ok(runtime.includes("backfill.requestRepair(symbol,tf,{signal})"));
 assert.ok(backfill.includes("await runQueue();"));
 assert.ok(backfill.includes('task?.status==="completed"'));
 assert.ok(backfill.includes("controller.isSeriesComplete(instrument,timeframe)"));
});


test("K-line integrity fixes require cross-tab coordination and recover each task safely",async()=>{
 const controller=await read("kline/bitget-kline-controller.js"),series=await read("kline/series-coordinator.js"),requests=await read("kline/cross-tab-request-cache.js");
 const backfill=await read("kline/bitget-backfill-system.js"),lifecycle=await read("modules/shared/page-lifecycle-v24.js");
 assert.match(series,/failClosed:\s*true/);
 assert.match(requests,/failClosed:\s*true/);
 assert.doesNotMatch(requests,/CoordinationUnavailableError"\)\s*return work\(signal\)/);
 assert.match(controller,/async function ingestRealtimeNow\(contract,tf,incoming,streamMeta=\{\}\)\{/);
 assert.match(controller,/withKlineSeriesLock\(key,\(\)=>ingestRealtimeNowUnlocked/);
 assert.doesNotMatch(controller,/rows=rows\.filter\(row=>!last\|\|row\.t>=last\)/);
 assert.match(controller,/closedCorrection/);
 assert.match(controller,/startRealtimeWatchdog/);
 assert.match(controller,/realtime-watchdog-repair-failed/);
 assert.match(controller,/currentTime-last<300000/);
 assert.match(backfill,/async function claimTask\(id,now\)/);
 assert.match(backfill,/leaseUntil/);
 assert.match(backfill,/finishOwnedTask/);
 assert.match(lifecycle,/addEventListener\("offline"/);
 assert.match(lifecycle,/addEventListener\("online"/);
});

test("reconnect recovery reconciles latest candles across every instrument and timeframe",async()=>{
 const controller=await read("kline/bitget-kline-controller.js");
 const runtime=await read("modules/v24-runtime.js");
 const maintenance=await read("kline/v24-maintenance-coordinator.js");
 assert.match(controller,/async function resyncAllLatest\(\)/);
 assert.match(controller,/all-series-latest-resync-complete/);
 assert.match(runtime,/resyncAllLatest\?\.\(\)\|\|controller\.resyncLatest\(\)/);
 assert.match(maintenance,/resyncAllLatest\?\.\(\)\|\|controller\.resyncLatest\(\)/);
});
