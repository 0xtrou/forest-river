// Each element is the room that owns a 15-minute interval, in chronological order.
export const initial=[0,0,0,1,1,1,2,2]
export function transfer(slots,index,room){
 if(!Number.isInteger(index)||index<0||index>=slots.length||![0,1,2].includes(room))return slots
 return slots.map((owner,i)=>i===index?room:owner)
}
export function minutes(slots,room){
 return slots.filter(owner=>owner===room).length*15
}
