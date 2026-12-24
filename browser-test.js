process.env.TEST_DB=':memory:'
const {server}=require('./server')
server.listen(0,'127.0.0.1',async()=>{
let browser
try{
 browser=await require('playwright').chromium.launch({channel:'msedge',headless:true})
 const p=await browser.newPage({viewport:{width:1080,height:608}})
 p.on('pageerror',console.error)
 p.setDefaultTimeout(4000)
 await p.goto('http://127.0.0.1:'+server.address().port)
 const click=x=>p.getByText(x,{exact:true}).first().click()
 await click('Войти');await p.fill('#loginField','admin');await p.click('dialog .primary')
 await p.waitForSelector('article .primary')
 if((await p.innerText('nav')).includes('undefined'))throw Error('name');await p.screenshot({path:'catalog.png'})
 console.log(await p.locator('.low').count(),await p.locator('.low').first().evaluate(e=>getComputedStyle(e).backgroundColor),await p.locator('img').evaluateAll(imgs=>imgs.filter(i=>!i.naturalWidth).length))
 await p.selectOption('#cat',{label:'Научные подкасты'})
 await p.selectOption('#sort','-1');await p.fill('#search','вслух')
 console.log(await p.locator('article').count())
 await click('В корзину');await click('Добавить ещё · 1');await click('Корзина · 2')
 await p.selectOption('main select','client01');await p.screenshot({path:'cart.png',clip:{x:0,y:0,width:1080,height:420}})
 await click('Оформить заказ');await click('Подтвердить');await click('Закрыть')
 await p.locator('summary').first().click();await p.screenshot({path:'orders.png',clip:{x:0,y:0,width:1080,height:340}});await click('Удалить заказ');await click('Отмена');await click('Удалить заказ');await click('Удалить')
 await p.waitForSelector('dialog',{state:'hidden'})
 await p.waitForFunction(()=>document.querySelectorAll('article').length===15)
 console.log('Browser OK')
}catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
})





