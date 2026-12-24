const fs=require('node:fs'),http=require('node:http'),{DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(process.env.TEST_DB||'podcasts.sqlite')
const all=(sql,...args)=>db.prepare(sql).all(...args)
const one=(sql,...args)=>db.prepare(sql).get(...args)
const run=(sql,...args)=>db.prepare(sql).run(...args)
function check(ok,msg='Действие недоступно для вашей роли'){if(!ok)throw new Error(msg)}
function transaction(fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
function csv(name){return fs.readFileSync('materials/'+name+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(x=>x.split(','))}
db.exec('PRAGMA foreign_keys=ON')
if(!one("SELECT name FROM sqlite_master WHERE name='orders'"))transaction(()=>{
 db.exec(fs.readFileSync('schema.sql','utf8'))
 for(const [s,f,m,l,r] of csv('Users'))run('INSERT INTO users VALUES(?,?,?,?,?)',l,s,f,m,r)
 for(const [v] of csv('Variants'))run('INSERT INTO variants(name) VALUES(?)',v)
 for(const [c,t,i,n,s,d,a,b] of csv('Products')){
  run('INSERT OR IGNORE INTO categories(name) VALUES(?)',c)
  run('INSERT OR IGNORE INTO studios(name) VALUES(?)',s)
  const cat=one('SELECT id FROM categories WHERE name=?',c).id
  run('INSERT OR IGNORE INTO types(category,name) VALUES(?,?)',cat,t)
  run('INSERT INTO models VALUES(NULL,(SELECT id FROM types WHERE category=? AND name=?),?,?,(SELECT id FROM studios WHERE name=?),?,?,?)',cat,t,i,n,s,d,a,+b)
 }
 for(const [n,s,v,q,p] of csv('Stock'))run('INSERT INTO stock VALUES(NULL,(SELECT id FROM catalog WHERE title=? AND studio=?),(SELECT id FROM variants WHERE name=?),?,?)',n,s,v,+q,+p)
 for(const [id,date,fio,,n,s,v,q,p] of csv('Orders')){
  const client=one('SELECT login FROM people WHERE fio=?',fio).login
  run('INSERT OR IGNORE INTO orders VALUES(?,?,?)',id,date,client)
  check(one('SELECT id FROM orders WHERE id=? AND day=? AND client=?',id,date,client),'Ошибка состава')
  run('INSERT INTO lines VALUES(?,(SELECT id FROM items WHERE title=? AND studio=? AND episode=?),?,?)',id,n,s,v,+q,+p)
 }
})
const sessions=new Map()
function api(b,token){
 const user=one('SELECT * FROM people WHERE login=?',sessions.get(token)||'')
 const admin=user?.role==='Администратор', staff=admin||user?.role==='Менеджер'
 if(b.action==='buy')return transaction(()=>{
  check(user)
  const client=staff?b.client:user.login
  check(client===user.login||one("SELECT login FROM users WHERE login=? AND role='Авторизованный пользователь'",client),'Выберите клиента')
  const rows=Object.entries(b.cart)
  check(rows.length,'Добавьте выпуск в корзину')
  const id=run("INSERT INTO orders(day,client) VALUES(date('now','localtime'),?)",client).lastInsertRowid
  for(const [key,{qty,price}] of rows){
   const item=one('SELECT * FROM stock WHERE id=?',key)
   check(item&&Number.isSafeInteger(qty)&&qty>0&&qty<=item.qty,'Проверьте количество и доступный остаток')
   check(item.price===price,'Цена изменилась. Удалите выпуск и добавьте заново')
   run('INSERT INTO lines VALUES(?,?,?,?)',id,item.id,qty,item.price)
   run('UPDATE stock SET qty=qty-? WHERE id=?',qty,item.id)
  }
  return {id}
 })
 if(b.action==='date'){
  check(admin)
  check(/^\d{4}-\d\d-\d\d$/.test(b.day)&&one('SELECT date(?) d',b.day).d===b.day,'Укажите корректную дату')
  check(run('UPDATE orders SET day=? WHERE id=?',b.day,b.id).changes,'Заказ не найден')
  return {}
 }
 if(b.action==='remove')return transaction(()=>{
  check(staff)
  if(b.item!=null){
   check(admin)
   check(one('SELECT count(*) n FROM lines WHERE ord=?',b.id).n>1,'Обновите список и подтвердите удаление заказа')
   check(run('DELETE FROM lines WHERE ord=? AND item=?',b.id,b.item).changes,'Строка не найдена')
  }else check(run('DELETE FROM orders WHERE id=?',b.id).changes,'Заказ не найден')
  return {}
 })
 check(b.action==='state','Неизвестная операция')
 return {user,admin,staff,models:all('SELECT * FROM catalog ORDER BY id'),items:all('SELECT * FROM items ORDER BY id'),
 people:staff?all("SELECT * FROM people WHERE role='Авторизованный пользователь' OR login=?",user.login):[],
 orders:staff?all('SELECT id,day,fio FROM orders JOIN people ON login=client ORDER BY id DESC'):[],
 lines:staff?all('SELECT ord,item,title,studio,episode,l.qty,l.price FROM lines l JOIN items i ON i.id=l.item'):[]}
}
const server=http.createServer((req,res)=>{
 let body=''
 req.setEncoding('utf8')
 req.on('data',x=>body+=x)
 req.on('end',()=>{
 try{
 const path=req.url==='/'?'index.html':req.url.slice(1)
 if(['index.html','app.js','style.css'].includes(path)||/^Images\/(IMG_22_\d{3}\.png|picture\.png|logo\.png|icon\.ico)$/.test(path)){
 const data=fs.readFileSync(path)
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'text/javascript',png:'image/png',ico:'image/x-icon'})[path.split('.').pop()])
 return res.end(data)
 }
 check(req.method==='POST'&&path==='api'&&req.headers['content-type']==='application/json','Запрос отклонён')
 const b=JSON.parse(body),token=req.headers.cookie?.match(/pod=([\w-]+)/)?.[1]
 res.setHeader('Content-Type','application/json')
 if(['login','logout'].includes(b.action)){
 if(b.action==='login')check(one('SELECT login FROM users WHERE login=?',b.login),'Логин не найден. Проверьте написание')
 sessions.delete(token)
 const key=crypto.randomUUID()
 if(b.action==='login')sessions.set(key,b.login)
 res.setHeader('Set-Cookie','pod='+key+'; HttpOnly; SameSite=Strict; Path=/')
 return res.end('{}')
 }
 res.end(JSON.stringify(api(b,token)))
 }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}
 })
})
if(require.main===module)server.listen(3177,'127.0.0.1',()=>console.log('http://127.0.0.1:3177'))
module.exports={server,db,all}
