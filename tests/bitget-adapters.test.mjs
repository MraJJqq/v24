import test from "node:test";
import assert from "node:assert/strict";
import "../modules/shared/instrument-catalog.js";
import { INSTRUMENTS, BITGET_CONTRACTS } from "../modules/shared/universe-v24.js";
import { normalizeBitgetCandle, findBitgetCandleGaps, expectedBitgetCandleStart, BITGET_TIMEFRAMES } from "../kline/bitget-kline-controller.js";
import { buildBitgetSubscriptionPlan, bitgetReconnectDelay } from "../kline/bitget-websocket-subscriptions.js";
import { normalizeBitgetCardTicker } from "../cards/bitget-card-ticker.js";

test("V24 retains all eleven instrument identities and Bitget contract symbols",()=>{
 assert.equal(INSTRUMENTS.length,11);
 assert.deepEqual(INSTRUMENTS.map(x=>x.symbol),["BTC","HYPE","XAU","CL","SKHYNIX","MU","OPENAI","MSFT","GOOGL","SPCX","NVDA"]);
 for(const item of INSTRUMENTS)assert.equal(BITGET_CONTRACTS[item.symbol],item.contract);
});
test("Bitget REST and WebSocket candle arrays normalize timestamp and OHLCV fields",()=>{
 const row=normalizeBitgetCandle(["1797638400000","100","110","90","105","12","1260"]);
 assert.deepEqual([row.t,row.o,row.h,row.l,row.c,row.v,row.q],[1797638400,100,110,90,105,12,1260]);
 assert.equal(normalizeBitgetCandle(["1797638400000","100","90","95","105","1","1"]),null);
});
test("Bitget native intervals use 15m, 30m, 1H, 4H and 6H",()=>{
 assert.deepEqual(BITGET_TIMEFRAMES,["15m","30m","1H","4H","6H"]);
 const now=Date.UTC(2026,11,23,16,34,56);
 for(const tf of BITGET_TIMEFRAMES){const offset=tf==="6H"?28800:0;assert.equal((expectedBitgetCandleStart(tf,now)+offset)%({ "15m":900,"30m":1800,"1H":3600,"4H":14400,"6H":21600 }[tf]),0);}
});
test("Bitget gap detector identifies missing native candles",()=>{
 const rows=[{t:100000,o:1,h:1,l:1,c:1,v:0,q:0},{t:100000+3*3600,o:1,h:1,l:1,c:1,v:0,q:0}];
 assert.deepEqual(findBitgetCandleGaps(rows,"1H"),[{from:103600,to:107200,count:2}]);
});
test("Bitget WebSocket plan covers all 66 candle and ticker feeds",()=>{
 const plan=buildBitgetSubscriptionPlan(INSTRUMENTS.map(item=>({...item,bitgetContract:BITGET_CONTRACTS[item.symbol]})));
 assert.equal(plan.length,66);
 assert.equal(plan.filter(x=>x.type==="candle").length,55);
 assert.equal(plan.filter(x=>x.type==="ticker").length,11);
 assert.deepEqual([...new Set(plan.filter(x=>x.type==="candle").map(x=>x.timeframe))],["15m","30m","1H","4H","6H"]);
});
test("Bitget ticker normalization uses lastPr and open24h",()=>{
 assert.deepEqual(normalizeBitgetCardTicker({symbol:"BTCUSDT",lastPr:"110",open24h:"100"}),{contract:"BTCUSDT",last:110,open:100});
 assert.equal(normalizeBitgetCardTicker({symbol:"BTCUSDT",lastPr:"0",open24h:"100"}),null);
});
test("Bitget reconnect delay is bounded",()=>{
 assert.equal(bitgetReconnectDelay(0),1000);
 assert.equal(bitgetReconnectDelay(5),30000);
 assert.equal(bitgetReconnectDelay(50),30000);
});
