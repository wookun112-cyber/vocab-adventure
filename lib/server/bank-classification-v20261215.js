const moves={'귀결':9,'규범성':9,'연방제':9,'상대화하다':9,'정립하다':9};
const domains={'임계점':'과학','편차':'수학·논리'};
export function normalizeBankRows(rows){
 return rows.map(row=>{
  const band=moves[row.word]??row.band,domain=domains[row.word]??row.domain;
  return band===row.band&&domain===row.domain?row:{...row,band,domain};
 });
}
