process.env.TEST_DB=':memory:'
const {server,all,db}=require('./server'),assert=require('node:assert/strict')
async function test(){
 for(const [table,n] of Object.entries({users:20,models:31,stock:93,orders:15,lines:30}))assert.equal(all('SELECT * FROM '+table).length,n)
 assert.equal(all('PRAGMA foreign_key_check').length,0)
 assert.deepEqual(all('SELECT price FROM lines WHERE ord=3 ORDER BY item').map(x=>x.price),[256,276])
 assert.deepEqual(all('SELECT SUM(qty) n FROM stock WHERE model>=28 GROUP BY model ORDER BY model').map(x=>x.n),[4,3,2,0])
 for(const {image} of all('SELECT image FROM models'))assert.equal(require('fs').readFileSync('Images/'+(image||'picture.png')).readUInt32BE(),0x89504e47)
 let cookie=''
 async function call(action,args={},status=200){
 const r=await fetch('http://127.0.0.1:'+server.address().port+'/api',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({action,...args})})
 cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
 const v=await r.json();assert.equal(r.status,status,JSON.stringify(v).slice(0,100));return v
 }
 await call('buy',{},400)
 await call('login',{login:'unknown'},400)
 await call('login',{login:'client01'})
 assert.equal((await call('state')).orders.length,0)
 await call('remove',{id:1},400)
 const qty=()=>all('SELECT qty FROM stock WHERE id=1')[0].qty
 const cart={1:{qty:2,price:190}}
 for(const n of [-1,0,1.5,999])await call('buy',{cart:{...cart,2:{qty:n,price:0}}},400)
 assert.equal(qty(),6)
 await call('buy',{cart:{1:{qty:1,price:1}}},400)
 const {id}=await call('buy',{cart});assert.equal(qty(),4)
 await call('login',{login:'manager1'})
 await call('date',{id,day:'2026-02-01'},400)
 await call('remove',{id,item:1},400)
 await call('remove',{id});assert.equal(qty(),6)
 await call('login',{login:'admin'})
 await call('date',{id:3,day:'2026-02-01'})
 await call('remove',{id:3,item:13})
 assert.equal(all('SELECT qty FROM stock WHERE id=13')[0].qty,18+Number(require('fs').readFileSync('materials/Orders.csv','utf8').split(/\r?\n/).find(x=>x.startsWith('3,')).split(',')[7]))
 console.log('OK')
}
server.listen(0,'127.0.0.1',()=>test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{server.close();db.close()}))
