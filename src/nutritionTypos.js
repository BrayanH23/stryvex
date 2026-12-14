// Close spelling only: preserve numbers, short words, negations, and word order.
const protectedWords=new Set(['without','with','sans','avec','extra','minus','plus','dry','raw','cooked','cuit','cuite','cru','crue','large','medium','small','petit','moyen','gros','lite','light']);
function wordDistance(a,b){
 if(a===b)return 0;
 if(Math.min(a.length,b.length)<3 || Math.abs(a.length-b.length)>2 || !/^[a-z]+$/.test(a) || !/^[a-z]+$/.test(b) || protectedWords.has(a) || protectedWords.has(b))return Infinity;
 if(Math.min(a.length,b.length)===3){
  const [short,long]=a.length<=b.length?[a,b]:[b,a];
  if(long.length===4&&[...long].some((c,i)=>c===long[i+1]&&long.slice(0,i)+long.slice(i+1)===short))return 1;
  if(long.length===3&&[0,1].some(i=>short.slice(0,i)+short[i+1]+short[i]+short.slice(i+2)===long))return 1;
  return Infinity;
 }
 const d=Array.from({length:a.length+1},(_,i)=>[i]);
 d[0]=Array.from({length:b.length+1},(_,j)=>j);
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
 }
 const cost=d[a.length][b.length];
 return cost<=(Math.min(a.length,b.length)>=7?2:1)?cost:Infinity;
}
export function typoScore(input,alias){
 const from=input.split(' '),to=alias.split(' ');
 if(from.length!==to.length||Math.abs(input.length-alias.length)>2)return Infinity;
 let cost=0;
 for(let i=0;i<from.length;i++){
  cost+=wordDistance(from[i],to[i]);
  if(cost>2)return Infinity;
 }
 return cost||Infinity;
}
