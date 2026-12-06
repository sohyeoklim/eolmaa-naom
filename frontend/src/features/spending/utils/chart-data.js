// Keep money as integers; conversion to floating point is only for display geometry.
const chartColors = ['#2FA37F','#3D83C4','#D99A2B','#9A68BF','#DF7958','#5E8D84','#A76885','#728243'];
function colorForCategory(id) {
  let hash=0;for(const character of String(id))hash=(hash*31+character.charCodeAt(0))>>>0;
  return chartColors[hash%chartColors.length];
}
function categoryChartData(rows,maximum=7) {
  maximum=Math.min(chartColors.length,Math.max(2,Math.trunc(maximum)||7));
  const positive=rows.map(row=>({...row,amount:BigInt(row.amount)})).filter(row=>row.amount>0n)
    .sort((a,b)=>a.amount>b.amount?-1:a.amount<b.amount?1:String(a.id).localeCompare(String(b.id)));
  const total=positive.reduce((sum,row)=>sum+row.amount,0n);
  const shown=positive.length>maximum?positive.slice(0,maximum-1):positive;
  if(positive.length>maximum)shown.push({id:'chart-remainder',label:'나머지 카테고리',amount:positive.slice(maximum-1).reduce((sum,row)=>sum+row.amount,0n)});
  let offset=0;
  const usedColors=new Set();
  const slices=shown.map(row=>{
    const fraction=Number(row.amount*1_000_000n/total)/1_000_000;
    let colorIndex=chartColors.indexOf(colorForCategory(row.id));
    while(usedColors.has(chartColors[colorIndex]))colorIndex=(colorIndex+1)%chartColors.length;
    const color=chartColors[colorIndex];usedColors.add(color);
    const item={...row,color,fraction,offset,percentage:Number(row.amount*1000n/total)/10};
    offset+=fraction;return item;
  });
  // Absorb geometry rounding into the last slice so the ring always closes.
  if(slices.length)slices[slices.length-1].fraction=1-slices[slices.length-1].offset;
  return {total,slices};
}
function monthlyChartData(rows) {
  const maximum=rows.reduce((value,row)=>BigInt(row.amount)>value?BigInt(row.amount):value,0n);
  return rows.map(row=>({...row,amount:BigInt(row.amount),ratio:maximum?Number(BigInt(row.amount)*10_000n/maximum)/10_000:0}));
}
module.exports={colorForCategory,categoryChartData,monthlyChartData};
