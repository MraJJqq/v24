import test from "node:test";
import assert from "node:assert/strict";
import { requestBitgetJSON, bitgetRequestSchedulerState } from "../kline/bitget-request-scheduler.js";
import { createBitgetWebSocketSubscriptions } from "../kline/bitget-websocket-subscriptions.js";

test("Bitget REST scheduler unwraps the v2 data envelope",async()=>{
 const result=await requestBitgetJSON("https://api.bitget.com/api/v2/mix/market/candles?symbol=BTCUSDT",{_crossTabManaged:true,fetchImpl:async()=>({ok:true,status:200,headers:{get:()=>null},json:async()=>({code:"00000",data:[["1797638400000","1","2","1","2","3","6"]]})})});
 assert.equal(result.rows.length,1);
 assert.equal(result.rows[0][0],"1797638400000");
 assert.equal(bitgetRequestSchedulerState().active,0);
});
class FakeWebSocket{
 static OPEN=1;
 static instances=[];
 constructor(url){this.url=url;this.readyState=0;this.sent=[];FakeWebSocket.instances.push(this)}
 send(value){this.sent.push(value)}
 open(){this.readyState=FakeWebSocket.OPEN;this.onopen?.()}
 message(value){this.onmessage?.({data:JSON.stringify(value)})}
 close(){this.readyState=3;this.onclose?.()}
}
function fakeTimers(){let next=1;return{setTimeout(){return next++},clearTimeout(){},setInterval(){return next++},clearInterval(){}}}
test("Bitget WebSocket distributes 66 channels over two acknowledged connections",()=>{
 FakeWebSocket.instances.length=0;
 const timers=fakeTimers(),candles=[];
 const instruments=Array.from({length:11},(_,i)=>({symbol:"S"+i,bitgetContract:"S"+i+"USDT"}));
 const manager=createBitgetWebSocketSubscriptions({instruments,onCandle:(...args)=>candles.push(args),WebSocketImpl:FakeWebSocket,...timers});
 manager.start();
 assert.equal(FakeWebSocket.instances.length,2);
 const sockets=FakeWebSocket.instances;
 for(const ws of sockets){
  assert.equal(ws.url,"wss://ws.bitget.com/v2/ws/public");
  ws.open();
  const request=JSON.parse(ws.sent[0]);
  assert.equal(request.op,"subscribe");
  assert.equal(request.args.length,33);
  for(const arg of request.args)ws.message({event:"subscribe",arg});
 }
 assert.equal(manager.state.ready,true);
 const first=sockets[0],args=JSON.parse(first.sent[0]).args;
 const candle=args.find(x=>x.channel==="candle15m");
 first.message({arg:candle,action:"update",ts:1797638400123,data:[["1797638400000","100","110","90","105","12","1260"]]});
 assert.equal(candles.length,1);
 assert.equal(candles[0][0],candle.instId);
 assert.equal(candles[0][1],"15m");
 manager.destroy();
});
