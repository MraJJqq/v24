import test from "node:test";
import assert from "node:assert/strict";
import { dedupeBitgetCandleBuckets } from "../kline/bitget-kline-controller.js";

test("Bitget duplicate 15m candle timestamps collapse into one bucket",()=>{
 const start=Date.UTC(2026,11,26,8,0,0)/1000;
 const rows=dedupeBitgetCandleBuckets("15m",[
  {t:start,o:100,h:105,l:99,c:102,v:2,q:200},
  {t:start+20,o:102,h:108,l:101,c:107,v:3,q:321}
 ]);
 assert.equal(rows.length,1);
 assert.equal(rows[0].t,start);
 assert.equal(rows[0].c,107);
});

test("Bitget 6H duplicate timestamps use UTC+8 six-hour bucket boundaries",()=>{
 const start=Date.UTC(2026,11,25,16,0,0)/1000;
 const rows=dedupeBitgetCandleBuckets("6H",[
  {t:start,o:100,h:105,l:99,c:102,v:2,q:200},
  {t:start+1200,o:102,h:108,l:101,c:107,v:3,q:321}
 ]);
 assert.equal(rows.length,1);
 assert.equal(rows[0].t,start);
});
