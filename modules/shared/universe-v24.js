import { V24_CONFIG } from "./config.js";
const DEFINITIONS=globalThis.V24_INSTRUMENT_CATALOG;
if(!Array.isArray(DEFINITIONS)||DEFINITIONS.length!==V24_CONFIG.app.instrumentCount)throw new Error("V24 instrument catalog unavailable");
export const INSTRUMENTS=Object.freeze(DEFINITIONS.map((item,index)=>Object.freeze({...item,index})));
export const BITGET_CONTRACTS=Object.freeze(Object.fromEntries(INSTRUMENTS.map(item=>[item.symbol,item.contract])));
export const INSTRUMENT_BY_CONTRACT=new Map(INSTRUMENTS.map(item=>[item.contract,item]));
export const INSTRUMENT_BY_SYMBOL=new Map(INSTRUMENTS.map(item=>[item.symbol,item]));
export function createSessionQueue(){const order=["OPENAI","BTC","HYPE","XAU","CL","SKHYNIX","MU","MSFT","GOOGL","SPCX","NVDA"];return Object.freeze(order.map(symbol=>INSTRUMENT_BY_SYMBOL.get(symbol)));}