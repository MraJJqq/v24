export function normalizeBitgetCardTicker(row){
 const symbol=String(row?.symbol||row?.instId||row?.contract||"");
 const last=Number(row?.lastPr??row?.last);
 const open=Number(row?.open24h??row?.openUtc??row?.open);
 if(!symbol||!Number.isFinite(last)||last<=0||!Number.isFinite(open)||open<=0)return null;
 return Object.freeze({contract:symbol,last,open});
}
