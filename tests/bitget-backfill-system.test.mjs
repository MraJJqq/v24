import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { createV24BackfillSystem } from "../kline/bitget-backfill-system.js";
import { BITGET_TIMEFRAMES } from "../kline/bitget-kline-controller.js";

test("V24 backfill persists completion and repairs only incomplete series after a hidden lifecycle window",async()=>{
 const previousStorage=globalThis.localStorage,values=new Map();
 globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 const complete=new Set(),calls=[],instrument={symbol:"BTC",contract:"BTCUSDT",bitgetContract:"BTCUSDT"};
 const controller={async isSeriesComplete(item,tf){return complete.has(tf)},async repairSeries(item,tf,options){assert.equal(options.managed,true);calls.push(tf);complete.add(tf)}};
 const backfill=createV24BackfillSystem({controller,instruments:[instrument],isHidden:()=>false});
 try{await backfill.start();let report=await backfill.exportDiagnostics();assert.equal(report.counts.completed,BITGET_TIMEFRAMES.length);assert.equal(calls.length,BITGET_TIMEFRAMES.length);backfill.suspend();const interruptedTimeframe=BITGET_TIMEFRAMES[0];complete.delete(interruptedTimeframe);await backfill.resume();report=await backfill.exportDiagnostics();assert.equal(report.counts.completed,BITGET_TIMEFRAMES.length);assert.equal(calls.length,BITGET_TIMEFRAMES.length+1);assert.equal(calls.at(-1),interruptedTimeframe);}
 finally{backfill.destroy();if(previousStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=previousStorage;}
});
