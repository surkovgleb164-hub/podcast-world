const $=id=>document.getElementById(id)
const money=n=>n.toLocaleString('ru-RU',{minimumFractionDigits:2})+' ₽'
const date=d=>d.split('-').reverse().join('.')
let data,cart={},page='catalog',choice={},query='',category='',sort='',client=''
const btn=(label,fn,cls='')=>'<button class="'+cls+'" onclick="'+fn+'">'+label+'</button>'
function popup(title,html,ok,fn){
 $('modal').innerHTML='<form><h2>'+title+'</h2>'+html+'<div class="row">'+(ok?'<button class="primary">'+ok+'</button>':'')+'<button type="button" onclick="modal.close()">'+(ok?'Отмена':'Закрыть')+'</button></div></form>'
 $('modal').querySelector('form').onsubmit=e=>{e.preventDefault();$('modal').close();fn?.()}
 $('modal').showModal()
}
async function request(action,fields={}){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})})
 const v=await r.json()
 if(v.error)throw Error(v.error)
 return v
}
async function go(next,action,fields){
 try{
 const result=action?await request(action,fields):{}
 const fresh=await request('state')
 if(data?.user?.login!==fresh.user?.login){cart={};client='';choice={};query=category=sort='';next='catalog'}
 data=fresh
 if(action==='buy')cart={}
 page=next
 render()
 window.scrollTo(0,0)
 if(result.id)popup('ⓘ Информация. Заказ № '+result.id+' оформлен','<p>Лицензии зарезервированы.</p>')
 }catch(e){if(action==='buy')await go('cart');popup('⚠ Ошибка','<p id="error"></p>');$('error').textContent=e.message}
}
function login(){
 popup('Вход в Мир подкастов','<label>Логин<input id="loginField" autofocus required placeholder="Например, client01"></label>','Войти',()=>go('catalog','login',{login:$('loginField').value.trim()}))
}
function render(){
 const u=data.user
 $('nav').innerHTML=`<img class="logo" src="Images/logo.png" alt="Мир подкастов">`+
 (page==='catalog'?'':btn('Каталог',"go('catalog')"))+
 (data.staff?btn('Заказы',"go('orders')",page==='orders'?'selected':''):'')+
 (u?btn('Корзина · '+Object.values(cart).reduce((s,x)=>s+x.qty,0),"go('cart')",page==='cart'?'selected':'')+
 `<small>${u.fio}<br>${u.role}</small>`+btn('Выйти',"go('catalog','logout')"):btn('Войти','login()','primary'))
 if(page==='orders')return orders()
 if(page==='cart')return basket()
 $('main').innerHTML=`<h1>Каталог <span class="muted" id="count"></span></h1>
 <div class="tools"><input type="search" id="search" placeholder="Поиск по названию" oninput="query=this.value;cards()">
 <select id="cat" onchange="category=this.value;cards()"><option value="">Все категории</option>${[...new Set(data.models.map(m=>m.category))].map(x=>'<option>'+x+'</option>').join('')}</select>
 <select id="sort" onchange="sort=this.value;cards()"><option value="">По умолчанию</option><option value="1">Сначала дешевле</option><option value="-1">Сначала дороже</option></select></div><div class="grid" id="grid"></div>`
 $('search').value=query;$('cat').value=category;$('sort').value=sort;cards()
}
function cards(){
 const rows=data.models.filter(m=>(!category||category===m.category)&&m.title.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>(a.base-b.base)*Number(sort))
 $('count').textContent=rows.length+' из '+data.models.length
 $('grid').innerHTML=rows.map(m=>{
 const list=data.items.filter(i=>i.model===m.id),total=list.reduce((s,i)=>s+i.qty,0)
 const i=list.find(x=>x.id===choice[m.id])||list.find(x=>x.qty)||list[0]
 return `<article class="${total<=3?'low':''}">
 
 <img class="cover" src="Images/${m.image||'picture.png'}" alt=""><div><h2>${m.title}</h2>${total<=3?'<small>Осталось лицензий: '+total+'<br></small>':''}<small>${m.studio} · от ${money(m.base)}</small>
 <details><summary>Подробнее</summary><p>${m.category}. ${m.subtype}.</p><p>${m.description}</p><p>${m.contents}</p><p>Всего лицензий: ${total}</p></details></div>
 <select aria-label="Выпуск подкаста ${m.title}" onchange="choice[${m.id}]=+this.value;cards()">${list.map(v=>`<option value="${v.id}" ${v===i?'selected':''}>${v.episode}${v.qty?'':' (нет)'}</option>`).join('')}</select>
 <div><b>${money(i.price)}</b><br><small>${i.qty?'Лицензий: '+i.qty:'Недоступно для заказа'}</small></div>
 ${i.qty&&data.user?btn(cart[i.id]?'Добавить ещё · '+cart[i.id].qty:'В корзину','add('+i.id+')','primary'):''}</article>`
 }).join('')||'<p>Ничего не найдено. Измените поиск или категорию.</p>'
}
function add(id){
 const i=data.items.find(x=>x.id===id),qty=(cart[id]?.qty||0)+1
 if(qty>i.qty)return popup('⚠ Предупреждение','<p>Вся доступная квота уже в корзине.</p>')
 cart[id]={qty,price:i.price};render()
}
function change(id,qty){
 if(!Number.isInteger(qty)||qty<1||qty>data.items.find(x=>x.id===id).qty)popup('⚠ Ошибка','<p>Введите целое число от 1 до доступного остатка.</p>')
 else cart[id].qty=qty
 render()
}
function basket(){
 const list=data.items.filter(i=>cart[i.id])
 client=client||data.user.login
 $('main').innerHTML='<h1>Корзина</h1>'+(!list.length?'Выберите выпуски в каталоге.':
 (data.staff?`<label>Заказ для <select onchange="client=this.value">${data.people.map(p=>`<option value="${p.login}" ${p.login===client?'selected':''}>${p.fio}</option>`).join('')}</select></label>`:'')+
 list.map(i=>`<div class="line row"><div><b>${i.title} · ${i.episode}</b><br>${i.studio} · Доступно лицензий · ${i.qty}</div>${money(cart[i.id].price)} × <input type="number" min="1" max="${i.qty}" value="${cart[i.id].qty}" onchange="change(${i.id},+this.value)"><strong>${money(cart[i.id].qty*cart[i.id].price)}</strong>${btn('Убрать','removeCart('+i.id+')')}</div>`).join('')+
 '<h2>Итого '+money(Object.values(cart).reduce((s,v)=>s+v.qty*v.price,0))+'</h2>'+btn('Оформить заказ','checkout()','primary'))
}
function removeCart(id){popup('? Убрать выпуск из корзины?','','Убрать',()=>{delete cart[id];render()})}
function checkout(){popup('? Подтвердить заказ?','<p>Количество лицензий в каталоге уменьшится.</p>','Подтвердить',()=>go(data.staff?'orders':'catalog','buy',{cart,client}))}
function orders(){
 $('main').innerHTML='<div class="row spread"><h1>Заказы</h1>'+btn('Новый заказ',"go('catalog')",'primary')+'</div>'+data.orders.map(o=>{
 const lines=data.lines.filter(l=>l.ord===o.id)
 return `<section><article><div class="row spread"><b>№ ${o.id} · ${date(o.day)}</b>${o.fio}<strong>${money(lines.reduce((s,l)=>s+l.qty*l.price,0))}</strong></div>
 <details><summary>Состав заказа · ${lines.length}</summary>${lines.map(l=>`<div class="line row"><div>${l.title} · ${l.studio} · ${l.episode}</div>${l.qty} × ${money(l.price)} = ${money(l.qty*l.price)} ${data.admin?btn('Удалить строку','dropOrder('+o.id+','+(lines.length===1?'null':l.item)+')','danger'):''}</div>`).join('')}</details>
 <div class="row">${data.admin?btn('Изменить дату','edit('+o.id+')'):''}${btn('Удалить заказ','dropOrder('+o.id+')','danger')}</div></article></section>`
 }).join('')
}
function edit(id){popup('Дата заказа № '+id,'<input required id="day" type="date" value="'+data.orders.find(o=>o.id===id).day+'">','Сохранить',()=>go('orders','date',{id,day:$('day').value}))}
function dropOrder(id,item){popup('? Удалить '+(item?'строку заказа':'заказ')+' № '+id+'?','<p>'+(item===null?'Это последняя строка. ':'')+'Лицензии вернутся в каталог.</p>','Удалить',()=>go('orders','remove',{id,item}))}
go('catalog')





