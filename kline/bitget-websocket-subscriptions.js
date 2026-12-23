const WS_URL="wss://ws.bitget.com/v2/ws/public";
const INST_TYPE="USDT-FUTURES";
const TIMEFRAMES=Object.freeze([["15m","15m"],["30m","30m"],["1H","1H"],["4H","4H"],["6H","6H"]]);
const BASE_DELAY=1000,MAX_DELAY=30000,HEARTBEAT_MS=20000,STALE_MS=65000;
export function bitgetReconnectDelay(attempt){return Math.min(MAX_DELAY,BASE_DELAY*2**Math.min(5,Math.max(0,Number(attempt)||0)));}
export function buildBitgetSubscriptionPlan(instruments=[]){
 const plan=[],seen=new Set();
 for(const item of instruments){
  const instId=String(item?.bitgetContract||item?.contract||"").replace(/_USDT$/,"");
  if(!instId)continue;
  for(const [timeframe,granularity] of TIMEFRAMES){
   const channel="candle"+granularity,key=channel+"|"+instId;
   if(!seen.has(key)){seen.add(key);plan.push(Object.freeze({instType:INST_TYPE,channel,instId,timeframe,key,type:"candle"}));}
  }
  const key="ticker|"+instId;
  if(!seen.has(key)){seen.add(key);plan.push(Object.freeze({instType:INST_TYPE,channel:"ticker",instId,key,type:"ticker"}));}
 }
 return plan;
}
export function createBitgetWebSocketSubscriptions({instruments=[],onCandle=()=>{},onTicker=()=>{},onTickerStale=()=>{},onResync=()=>{},onState=()=>{},WebSocketImpl=globalThis.WebSocket,setTimeoutImpl=setTimeout,clearTimeoutImpl=clearTimeout,setIntervalImpl=setInterval,clearIntervalImpl=clearInterval}={}){
 const plan=buildBitgetSubscriptionPlan(instruments),groups=[plan.slice(0,Math.ceil(plan.length/2)),plan.slice(Math.ceil(plan.length/2))];
 let started=false,destroyed=false,suspended=false,attempt=0,readyEver=false;
 const sockets=groups.map((items,index)=>({items,index,ws:null,retry:0,reconnectTimer:0,pingTimer:0,watchdogTimer:0,ackTimer:0,lastPong:0,acks:new Set(),generation:0}));
 const send=(slot,payload)=>{const ws=slot.ws;if(ws?.readyState!==WebSocketImpl.OPEN)return false;try{ws.send(JSON.stringify(payload));return true}catch(error){onState({status:"websocket-send-failed",connection:slot.index,error:String(error?.message||error)});return false;}};
 const keyOf=arg=>String(arg?.channel||"")+"|"+String(arg?.instId||"");
 function clearSlot(slot){if(slot.reconnectTimer)clearTimeoutImpl(slot.reconnectTimer);if(slot.pingTimer)clearIntervalImpl(slot.pingTimer);if(slot.watchdogTimer)clearIntervalImpl(slot.watchdogTimer);if(slot.ackTimer)clearTimeoutImpl(slot.ackTimer);slot.reconnectTimer=slot.pingTimer=slot.watchdogTimer=slot.ackTimer=0;const old=slot.ws;slot.ws=null;if(old){old.onopen=old.onmessage=old.onerror=old.onclose=null;try{old.close()}catch(_){}}slot.acks.clear();}
 function schedule(slot,reason){if(!started||destroyed||suspended||slot.reconnectTimer)return;const wait=bitgetReconnectDelay(slot.retry++);onState({status:"websocket-reconnect-scheduled",connection:slot.index,reason,retryInMs:wait,attempt:slot.retry});slot.reconnectTimer=setTimeoutImpl(()=>{slot.reconnectTimer=0;connect(slot)},wait);}
 function allReady(){return sockets.every(slot=>slot.acks.size===slot.items.length);}
 function connect(slot){
  if(!started||destroyed||suspended||slot.ws)return;
  if(typeof WebSocketImpl!=="function"){onState({status:"websocket-unavailable"});return;}
  let ws;try{ws=new WebSocketImpl(WS_URL)}catch(error){schedule(slot,"construct-failed");return;}
  slot.ws=ws;slot.acks.clear();slot.lastPong=Date.now();const generation=++slot.generation;
  onState({status:"websocket-connecting",connection:slot.index,subscriptions:slot.items.length});
  ws.onopen=()=>{
   if(slot.ws!==ws||generation!==slot.generation)return;
   slot.lastPong=Date.now();
   const args=slot.items.map(({instType,channel,instId})=>({instType,channel,instId}));
   try{ws.send(JSON.stringify({op:"subscribe",args}));}catch(error){try{ws.close()}catch(_){}return;}
   slot.ackTimer=setTimeoutImpl(()=>{slot.ackTimer=0;if(slot.ws===ws&&slot.acks.size<slot.items.length){onState({status:"websocket-subscribe-ack-timeout",connection:slot.index,acknowledged:slot.acks.size,total:slot.items.length});try{ws.close()}catch(_){}}},15000);
   slot.pingTimer=setIntervalImpl(()=>{if(slot.ws===ws&&ws.readyState===WebSocketImpl.OPEN){try{ws.send("ping")}catch(_){try{ws.close()}catch(_){}}}},HEARTBEAT_MS);
   slot.watchdogTimer=setIntervalImpl(()=>{if(slot.ws===ws&&ws.readyState===WebSocketImpl.OPEN&&Date.now()-slot.lastPong>STALE_MS){onState({status:"websocket-heartbeat-timeout",connection:slot.index});try{ws.close()}catch(_){}}},10000);
  };
  ws.onmessage=event=>{
   if(slot.ws!==ws||generation!==slot.generation)return;
   if(event.data==="pong"){slot.lastPong=Date.now();return;}
   let message;try{message=JSON.parse(event.data)}catch(_){return;}
   if(message.event==="error"||message.code){onState({status:"websocket-subscribe-failed",connection:slot.index,code:message.code||"",error:message.msg||message});try{ws.close()}catch(_){}return;}
   if(message.event==="subscribe"&&message.arg){
    const key=keyOf(message.arg);if(slot.items.some(x=>x.key===key))slot.acks.add(key);
    if(slot.acks.size===slot.items.length){if(slot.ackTimer){clearTimeoutImpl(slot.ackTimer);slot.ackTimer=0;}slot.retry=0;onState({status:"websocket-subscriptions-ready",connection:slot.index,subscriptions:slot.items.length});if(allReady()){const reconnect=readyEver;readyEver=true;if(reconnect)try{onResync({reconnected:true,subscriptions:plan.length})}catch(error){onState({status:"websocket-resync-callback-failed",error:String(error)})}}}
    return;
   }
   const arg=message.arg||{},channel=String(arg.channel||""),instId=String(arg.instId||"");
   if(!Array.isArray(message.data)||!instId)return;
   const item=slot.items.find(x=>x.instId===instId&&x.channel===channel);if(!item)return;
   const pushTime=Number(message.ts)||Date.now();
   if(item.type==="ticker"){
    const row=message.data[0];if(row){try{onTicker(instId,row,{pushTime});}catch(error){onState({status:"websocket-ticker-callback-failed",instId,error:String(error)})}}
    return;
   }
   try{onCandle(instId,item.timeframe,message.data,{pushTime,action:message.action||"update"});}catch(error){onState({status:"websocket-candle-callback-failed",instId,timeframe:item.timeframe,error:String(error)})}
  };
  ws.onerror=()=>onState({status:"websocket-error",connection:slot.index});
  ws.onclose=()=>{if(slot.ws!==ws)return;clearSlot(slot);onState({status:"websocket-disconnected",connection:slot.index});schedule(slot,"socket-closed");};
 }
 function start(){if(destroyed)return;started=true;suspended=false;for(const slot of sockets)connect(slot);}
 function suspend(){suspended=true;for(const slot of sockets)clearSlot(slot);}
 function resume(){if(destroyed)return;suspended=false;if(started)for(const slot of sockets)connect(slot);}
 function destroy(){destroyed=true;started=false;for(const slot of sockets)clearSlot(slot);}
 return Object.freeze({start,resume,suspend,destroy,get state(){return Object.freeze({started,suspended,destroyed,connections:sockets.length,subscriptions:plan.length,ready:allReady()});}});
}
