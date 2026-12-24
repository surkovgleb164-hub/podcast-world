const fs=require('fs')
function read(name){return fs.readFileSync('materials/'+name+'_analytics.csv','utf8').trim().split(/\r?\n/).slice(1).map(x=>x.split(','))}
const s=read('Sessions').sort((a,b)=>a[2].localeCompare(b[2]))
const o=read('Orders').filter(x=>x[4]==='completed').sort((a,b)=>a[3].localeCompare(b[3]))
const models=read('Models'),lines=read('Order_items')
const unique=a=>[...new Set(a)],sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length
const pct=(a,b)=>a+'/'+b+' ('+(100*a/b).toFixed(2)+' %)'
const users=unique(s.map(x=>x[1])),buyers=unique(o.map(x=>x[1]))
const report=['# Аналитика продаж за январь–март 2026 года','Сурков Глеб Константинович · ИТ.Москва · УП.11',
s.length+' сессий, '+users.length+' посетителей. Из 150 заказов завершено '+o.length+'. Общая конверсия — '+pct(buyers.length,users.length)+'.','## Конверсия уникальных посетителей по устройствам']
for(const d of unique(s.map(x=>x[3]))){
 const sessions=s.filter(x=>x[3]===d)
 report.push(d+' — '+pct(unique(o.filter(x=>sessions.some(t=>t[0]===x[2])).map(x=>x[1])).length,unique(sessions.map(x=>x[1])).length))
}
const time=x=>Date.parse(x.replace(' ','T')+'Z')
const hours=buyers.map(u=>(time(o.find(x=>x[1]===u)[3])-time(s.find(x=>x[1]===u)[2]))/3600000).filter(h=>h>=0&&h<=168)
report.push('## Первая покупка','В течение семи суток после первого визита купили '+hours.length+' чел. Среднее время в этой группе — '+avg(hours).toFixed(2)+' ч.','## Возврат январской когорты в феврале','Канал определён по первой сессии. Возврат означает хотя бы одну февральскую сессию.')
for(const ch of unique(s.map(x=>x[4]))){
 const group=users.filter(u=>{const f=s.find(x=>x[1]===u);return f[2].startsWith('2026-01')&&f[4]===ch})
 report.push(ch+' — '+pct(group.filter(u=>s.some(x=>x[1]===u&&x[2].startsWith('2026-02'))).length,group.length))
}
const cats={},x=[],y=[]
const totals=o.map(([id,,,,,discount])=>({id,value:sum(lines.filter(l=>l[1]===id).map(([,,m,q,p])=>{
 const cat=models.find(a=>a[0]===m)[2]
 cats[cat]=(cats[cat]||0)+Number(q)
 x.push(+discount);y.push(+q)
 return q*p*(100-discount)
}))/100})).sort((a,b)=>a.value-b.value)
const values=totals.map(t=>t.value)
function quartile(p){const i=p*(values.length-1),k=Math.floor(i);return values[k]+(i-k)*(values[k+1]-values[k])}
const a=quartile(.25),b=quartile(.75),r=1.5*(b-a)
report.push('## Стоимость завершённых заказов с учётом скидок','Выручка — '+sum(values).toFixed(2)+' ₽. Средний чек — '+avg(values).toFixed(2)+' ₽.',
'Линейная интерполяция даёт Q1 = '+a+' ₽ и Q3 = '+b+' ₽. Границы по правилу 1,5 IQR от '+(a-r)+' до '+(b+r)+' ₽.',
'За пределами интервала — '+(totals.filter(t=>t.value<a-r||t.value>b+r).map(t=>'№ '+t.id+' ('+t.value+' ₽)').join(', ')||'нет заказов')+'.')
function cov(a,b){const m=avg(a),n=avg(b);return sum(a.map((v,i)=>(v-m)*(b[i]-n)))}
report.push('## Скидка и количество','Коэффициент корреляции Пирсона по '+x.length+' строкам завершённых заказов равен '+(cov(x,y)/Math.sqrt(cov(x,x)*cov(y,y))).toFixed(4)+'. Корреляция сама по себе не доказывает влияние скидки на спрос.','## Категории по числу проданных лицензий',...Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v],i)=>(i+1)+'. '+k+' — '+v))
fs.writeFileSync('Аналитика.md',report.join('\n\n'))
