// Artistic ranges in Sierra's normalized units.
export const climates={
 snow:{label:'Tuyết rơi',wind:.67,rain:0,haze:3.3,gust:.34},
 calm:{label:'Êm',wind:.5,rain:0,haze:1,gust:0},
 fog:{label:'Sương biển',wind:.32,rain:0,haze:5,gust:.17},
 gale:{label:'Gió giật',wind:1.28,rain:.32,haze:1.35,gust:.37},
 squall:{label:'Mưa dông',wind:1.1,rain:.86,haze:1.6,gust:.34},
 cyclone:{label:'Bão biển',wind:1.46,rain:1,haze:2.3,gust:.47}
}
export function weatherAt(params,time){
 const profile=climates[params.climate]
 const pulse=.65*Math.sin(time*1.41)+.35*Math.sin(time*.43+1.4)
 params.wind=Math.max(0,Math.min(1.5,params.meanWind+profile.gust*pulse))
 params.storm=profile.rain*(.9+.1*pulse)
 params.haze=profile.haze
}

// One discharge per storm cell. Sound travels at roughly 343 m/s.
export function discharge(elapsed){
 const cell=Math.floor(elapsed/13)
 const phase=elapsed-cell*13-3-2*Math.sin(cell*8.32)
 const distance=850+410*Math.cos(2.7*cell)
 return {cell,phase,distance,flash:phase<0?0:Math.exp(-phase*4.8)}
}
