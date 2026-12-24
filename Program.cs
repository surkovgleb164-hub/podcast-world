using System;
using System.IO;
using System.Data;
using System.Drawing;
using System.Windows.Forms;
using System.Globalization;
using System.Collections.Generic;

class Shop : Form {
 readonly Database db;
 readonly Color mint=Color.FromArgb(210,246,231),accent=Color.FromArgb(112,178,175);
 readonly Panel top=new Panel(),body=new Panel();
 readonly Dictionary<int,int> cart=new Dictionary<int,int>(),prices=new Dictionary<int,int>();
 string login="",role="",fio="",search="",category="Все категории";
 int sort=0;
 bool staff{get{return admin||role=="Менеджер";}}
 bool admin{get{return role=="Администратор";}}
 DataGridView grid;
 ComboBox episodes,clients;
 TextBox loginBox;
 NumericUpDown count;
 DateTimePicker date;
 bool testing;
 static string Money(object price){return Convert.ToDecimal(price).ToString("N2")+" ₽";}
 static int Num(DataRow r,string key){return Convert.ToInt32(r[key]);}
 static string Str(DataRow r,string key){return r[key].ToString();}
 static void Require(bool ok,string message){if(!ok)throw new Exception(message);}
 static void Clear(Control c){while(c.Controls.Count>0)c.Controls[0].Dispose();}
 T Put<T>(Control parent,T c,int x,int y,int w,int h) where T:Control{
  c.SetBounds(x,y,w,h);parent.Controls.Add(c);return c;
 }
 Label LabelAt(Control p,string s,int x,int y,int w,int h){
  return Put(p,new Label{Text=s,TextAlign=ContentAlignment.MiddleLeft,AutoEllipsis=true},x,y,w,h);
 }
 Button Btn(Control p,string title,int x,int y,int w,Action action,bool primary=false){
  Button b=Put(p,new Button{Text=title,FlatStyle=FlatStyle.Flat,BackColor=primary?accent:Color.White},x,y,w,34);
  b.Click+=delegate{try{action();}catch(Exception e){MessageBox.Show(this,e.Message,"Ошибка",MessageBoxButtons.OK,MessageBoxIcon.Error);}};
  return b;
 }
 ComboBox List(Control p,int x,int y,int w){
  var box=Put(p,new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList,DrawMode=DrawMode.OwnerDrawFixed,ItemHeight=22},x,y,w,30);
  box.DrawItem+=delegate(object sender,DrawItemEventArgs e){
   if(e.Index<0)return;
   using(var brush=new SolidBrush((e.State&DrawItemState.Selected)!=0?mint:Color.White))e.Graphics.FillRectangle(brush,e.Bounds);
   TextRenderer.DrawText(e.Graphics,box.GetItemText(box.Items[e.Index]),box.Font,e.Bounds,Color.Black,TextFormatFlags.Left|TextFormatFlags.VerticalCenter);
  };
  return box;
 }
 PictureBox Picture(Control p,int x,int y,int w,int h){
  PictureBox b=Put(p,new PictureBox{SizeMode=PictureBoxSizeMode.Zoom},x,y,w,h);
  b.Disposed+=delegate{if(b.Image!=null)b.Image.Dispose();};return b;
 }
 bool Ask(string text){return testing||MessageBox.Show(this,text,"Подтверждение",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.Yes;}
 public Shop(Database database,bool test){
  db=database;testing=test;
  Text="Мир подкастов";Font=new Font("Calibri",12);BackColor=Color.White;ForeColor=Color.Black;
  AutoScaleMode=AutoScaleMode.None;StartPosition=FormStartPosition.CenterScreen;
  ClientSize=new Size(1000,660);FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;
  Icon=new Icon("Images/icon.ico");
  Put(this,top,0,0,1000,62);top.BackColor=mint;Put(this,body,16,70,968,580);
  Header();Catalog();
 }
 Button basketButton;
 void Header(){
  AcceptButton=null;Clear(top);
  Picture(top,10,5,190,52).Image=Image.FromFile("Images/logo.png");
  Btn(top,"Каталог",215,14,100,Catalog);
  if(login==""){
   LabelAt(top,"Вход по логину",548,13,135,34);
   loginBox=Put(top,new TextBox(),684,18,172,30);
   AcceptButton=Btn(top,"Войти",868,14,112,()=>SignIn(loginBox.Text.Trim()),true);
  }else{
   basketButton=Btn(top,"Корзина",325,14,135,Basket);
   UpdateCart();
   if(staff)Btn(top,"Заказы",470,14,100,Orders);
   LabelAt(top,fio+"\n"+role,580,3,308,56);
   Btn(top,"Выйти",892,14,92,()=>SignIn(""));
  }
 }
 void SignIn(string id){
  if(login==""&&id=="")throw new Exception("Введите логин.");
  if(id!=""){
   var users=db.Query("SELECT * FROM people WHERE login=?",id);
   Require(users.Rows.Count==1,"Логин не найден. Проверьте написание.");
   fio=Str(users.Rows[0],"fio");role=Str(users.Rows[0],"role");
  }else fio=role="";
  login=id;cart.Clear();prices.Clear();search="";category="Все категории";sort=0;
  Header();Catalog();
 }
 void UpdateCart(){int n=0;foreach(int q in cart.Values)n+=q;basketButton.Text="Корзина ("+n+")";}
 void Page(string title){
  Clear(body);Text="Мир подкастов — "+title;
  LabelAt(body,title,0,0,255,36).Font=new Font("Calibri",16,FontStyle.Bold);
 }
 DataGridView Table(int y,int h,string[] headings,params int[] widths){
  var g=Put(body,new DataGridView(),0,y,966,h);
  g.ReadOnly=true;g.AllowUserToAddRows=false;g.AllowUserToDeleteRows=false;g.AllowUserToResizeRows=false;
  g.RowHeadersVisible=false;g.MultiSelect=false;g.SelectionMode=DataGridViewSelectionMode.FullRowSelect;
  g.BackgroundColor=Color.White;g.GridColor=Color.Black;g.EnableHeadersVisualStyles=false;
  g.ColumnHeadersDefaultCellStyle.BackColor=mint;g.ColumnHeadersDefaultCellStyle.SelectionBackColor=mint;
  g.DefaultCellStyle.SelectionBackColor=accent;g.DefaultCellStyle.SelectionForeColor=Color.Black;
  g.RowTemplate.Height=31;g.ColumnHeadersHeight=32;
  for(int i=0;i<headings.Length;i++){g.Columns.Add("col"+i,headings[i]);g.Columns[i].Width=widths[i];g.Columns[i].SortMode=DataGridViewColumnSortMode.NotSortable;}
  return g;
 }
 static DataRow Current(DataGridView g){return g.CurrentRow==null?null:g.CurrentRow.Tag as DataRow;}
 void Catalog(){
  Page("Каталог");
  var find=Put(body,new TextBox{Text=search},252,5,190,30);LabelAt(body,"Поиск",192,0,60,35);
  var filter=List(body,455,5,290);filter.Items.Add("Все категории");
  foreach(DataRow r in db.Query("SELECT name FROM categories").Rows)filter.Items.Add(r[0]);
  filter.SelectedItem=category;
  var order=List(body,758,5,208);order.Items.AddRange(new[]{"По умолчанию","Сначала дешевле","Сначала дороже"});order.SelectedIndex=sort;
  grid=Table(48,305,new[]{"Подкаст","Студия","Категория","Цена","Лицензий"},242,177,278,132,110);
  var cover=Picture(body,0,368,150,150);
  var info=Put(body,new TextBox{ReadOnly=true,Multiline=true,BackColor=Color.White,ScrollBars=ScrollBars.Vertical},164,366,801,147);
  episodes=List(body,0,531,190);
  var remaining=LabelAt(body,"",203,522,374,48);
  count=Put(body,new NumericUpDown{Minimum=1,Maximum=9999},657,532,83,30);
  LabelAt(body,"Кол-во",584,527,72,37);
  var add=Btn(body,"В корзину",758,527,207,AddItem,true);
  Action update=delegate{
   var v=episodes.SelectedItem as DataRowView;
   int q=v==null?0:Num(v.Row,"qty");
   remaining.Text=v==null?"":Money(v["price"])+"    "+(q>0?"Доступно лицензий: "+q:"Недоступно для заказа");
   add.Enabled=q>0&&login!="";add.Text=login==""?"Войдите для заказа":"В корзину";count.Value=1;
  };
  episodes.SelectedIndexChanged+=delegate{update();};
  Action detail=delegate{
   var r=Current(grid);
   if(cover.Image!=null){cover.Image.Dispose();cover.Image=null;}
   episodes.DataSource=null;info.Text="";
   if(r!=null){
    string file=Path.Combine("Images",Str(r,"image"));
    cover.Image=Image.FromFile(File.Exists(file)?file:"Images/picture.png");
    info.Text=r["title"]+"   /   "+r["subtype"]+"\r\n"+r["description"]+"\r\nСостав: "+r["contents"];
    episodes.DisplayMember="episode";episodes.DataSource=db.Query("SELECT * FROM items WHERE model=? ORDER BY qty=0,id",r["id"]);
   }
   update();
  };
  bool busy=false;
  grid.SelectionChanged+=delegate{if(!busy)detail();};
  Action load=delegate{
   search=find.Text;category=filter.Text;sort=order.SelectedIndex;
   busy=true;grid.Rows.Clear();
   string sql="SELECT c.*, (SELECT sum(qty) FROM stock WHERE model=c.id) total FROM catalog c ORDER BY "+new[]{"id","base,id","base DESC,id"}[sort];
   foreach(DataRow r in db.Query(sql).Rows){
    if(Str(r,"title").IndexOf(search.Trim(),StringComparison.CurrentCultureIgnoreCase)<0||(filter.SelectedIndex>0&&Str(r,"category")!=category))continue;
    int index=grid.Rows.Add(r["title"],r["studio"],r["category"],"от "+Money(r["base"]),r["total"]);
    var row=grid.Rows[index];row.Tag=r;
    if(Num(r,"total")<=3)row.DefaultCellStyle.BackColor=row.DefaultCellStyle.SelectionBackColor=Color.FromArgb(255,128,128);
   }
   busy=false;if(grid.Rows.Count>0)grid.CurrentCell=grid[0,0];detail();
   if(grid.Rows.Count==0)info.Text="Ничего не найдено. Измените условия поиска.";
  };
  find.TextChanged+=delegate{load();};filter.SelectedIndexChanged+=delegate{load();};order.SelectedIndexChanged+=delegate{load();};load();
 }
 void AddItem(){
  var v=(DataRowView)episodes.SelectedItem;
  int id=Num(v.Row,"id"),old;cart.TryGetValue(id,out old);
  int q=old+(int)count.Value;
  Require(login!=""&&q>0&&q<=Num(v.Row,"qty"),"Количество с учётом корзины превышает остаток.");
  cart[id]=q;prices[id]=Num(v.Row,"price");UpdateCart();
 }
 void Basket(){
  Require(login!="","Сначала войдите.");Page("Корзина");
  if(cart.Count==0){LabelAt(body,"Корзина пуста. Выберите выпуск в каталоге.",0,55,700,34);return;}
  if(staff){
   LabelAt(body,"Клиент",360,0,90,35);clients=List(body,450,4,515);
   clients.DisplayMember="fio";clients.ValueMember="login";
   clients.DataSource=db.Query("SELECT * FROM people WHERE role='Авторизованный пользователь' OR login=? ORDER BY fio",login);
   clients.SelectedValue=login;
  }
  grid=Table(53,345,new[]{"Подкаст","Студия","Выпуск","Цена","Кол-во","Сумма"},232,180,123,136,88,174);
  int sum=0;
  foreach(var entry in cart){
   var r=db.Query("SELECT * FROM items WHERE id=?",entry.Key).Rows[0];
   int price=prices[entry.Key],amount=price*entry.Value;
   grid.Rows[grid.Rows.Add(r["title"],r["studio"],r["episode"],Money(price),entry.Value,Money(amount))].Tag=r;
   sum+=amount;
  }
  LabelAt(body,"Количество",0,418,112,34);
  var qty=Put(body,new NumericUpDown{Minimum=1,Maximum=9999},115,422,92,30);
  Action select=delegate{if(Current(grid)!=null)qty.Value=cart[Num(Current(grid),"id")];};
  grid.SelectionChanged+=delegate{select();};select();
  Btn(body,"Изменить",218,418,123,delegate{
   int k=Num(Current(grid),"id");
   Require(qty.Value<=db.Number("SELECT qty FROM stock WHERE id=?",k),"Недостаточно лицензий.");
   cart[k]=(int)qty.Value;RefreshBasket();
  });
  Btn(body,"Убрать",355,418,120,delegate{
   if(Ask("Убрать выпуск из корзины?")){cart.Remove(Num(Current(grid),"id"));RefreshBasket();}
  });
  LabelAt(body,"Итого: "+Money(sum),670,418,290,36).Font=new Font("Calibri",15,FontStyle.Bold);
  Btn(body,"Оформить заказ",727,512,238,delegate{
   if(!Ask("Оформить заказ на сумму "+Money(sum)+"?"))return;
   int id=Buy(staff?clients.SelectedValue.ToString():login);
   MessageBox.Show("Заказ № "+id+" оформлен.","Информация",MessageBoxButtons.OK,MessageBoxIcon.Information);
   if(staff)Orders();else Catalog();
  },true);
 }
 void RefreshBasket(){
  object client=staff?clients.SelectedValue:null;
  UpdateCart();Basket();if(staff&&cart.Count>0)clients.SelectedValue=client;
 }
 int Buy(string client){
  Require(login!=""&&cart.Count>0,"Войдите и добавьте выпуск.");
  Require(client==login||(staff&&db.Number("SELECT count(*) FROM users WHERE login=? AND role='Авторизованный пользователь'",client)==1),"Выберите клиента.");
  int id=0;
  db.Transaction(delegate{
   db.Query("INSERT INTO orders(day,client) VALUES(?,?)",DateTime.Today.ToString("yyyy-MM-dd"),client);
   id=db.Number("SELECT last_insert_rowid()");
   foreach(var pair in cart){
    int k=pair.Key,q=pair.Value;
    db.Query("UPDATE stock SET qty=qty-? WHERE id=? AND qty>=? AND price=?",q,k,q,prices[k]);
    Require(q>0&&db.Number("SELECT changes()")==1,"Изменились цена или остаток. Проверьте корзину.");
    db.Query("INSERT INTO lines VALUES(?,?,?,?)",id,k,q,prices[k]);
   }
  });
  cart.Clear();prices.Clear();UpdateCart();return id;
 }
 void Remove(int id,int item){
  Require(staff&&(item==0||admin),"Нет прав на удаление.");
  db.Transaction(delegate{
   if(item==0)db.Query("DELETE FROM orders WHERE id=?",id);
   else{
    Require(db.Number("SELECT count(*) FROM lines WHERE ord=?",id)>1,"Обновите список заказов.");
    db.Query("DELETE FROM lines WHERE ord=? AND item=?",id,item);
   }
   Require(db.Number("SELECT changes()")==1,"Обновите список заказов.");
  });
  Orders();
 }
 void Orders(){
  Require(staff,"Нет доступа.");Page("Заказы");
  Btn(body,"Новый заказ",766,1,200,Catalog,true);
  grid=Table(47,218,new[]{"№","Дата","Клиент","Итого"},85,160,511,180);
  LabelAt(body,"Состав заказа",0,273,350,34);
  var lines=Table(310,180,new[]{"Подкаст","Студия","Выпуск","Кол-во","Цена","Сумма"},224,181,125,86,149,169);
  date=Put(body,new DateTimePicker{Format=DateTimePickerFormat.Custom,CustomFormat="dd.MM.yyyy"},0,523,162,32);
  date.Visible=admin;
  if(admin){
   Btn(body,"Изменить дату",173,520,170,delegate{
    if(Current(grid)==null||!Ask("Сохранить новую дату заказа?"))return;
    db.Query("UPDATE orders SET day=? WHERE id=?",date.Value.ToString("yyyy-MM-dd"),Current(grid)["id"]);Orders();
   });
   Btn(body,"Удалить строку",560,520,185,delegate{
    if(Current(lines)==null)return;
    bool last=lines.Rows.Count==1;
    if(Ask(last?"Это последняя строка. Удалить весь заказ?":"Удалить строку и вернуть лицензии?"))
     Remove(Num(Current(grid),"id"),last?0:Num(Current(lines),"item"));
   });
  }
  Btn(body,"Удалить заказ",758,520,207,delegate{
   if(Current(grid)!=null&&Ask("Удалить заказ № "+Current(grid)["id"]+" и вернуть лицензии?"))Remove(Num(Current(grid),"id"),0);
  });
  foreach(DataRow r in db.Query("SELECT id,day,fio,(SELECT sum(qty*price) FROM lines WHERE ord=id) total FROM orders JOIN people ON client=login ORDER BY id DESC").Rows){
   grid.Rows[grid.Rows.Add(r["id"],DateTime.Parse(Str(r,"day")).ToString("dd.MM.yyyy"),r["fio"],Money(r["total"]))].Tag=r;
  }
  Action detail=delegate{
   lines.Rows.Clear();var r=Current(grid);if(r==null)return;
   date.Value=DateTime.Parse(Str(r,"day"));
   foreach(DataRow l in db.Query("SELECT title,studio,episode,item,l.qty,l.price FROM lines l JOIN items i ON l.item=i.id WHERE ord=?",r["id"]).Rows)
    lines.Rows[lines.Rows.Add(l["title"],l["studio"],l["episode"],l["qty"],Money(l["price"]),Money(Num(l,"qty")*Num(l,"price")))].Tag=l;
  };
  grid.SelectionChanged+=delegate{detail();};detail();
 }
 void Shot(string name){
  Refresh();Application.DoEvents();
  using(var bmp=new Bitmap(Width,Height)){DrawToBitmap(bmp,new Rectangle(0,0,Width,Height));bmp.Save(name+".png",System.Drawing.Imaging.ImageFormat.Png);}
 }
 void Test(){
  Show();SignIn("client01");Require(grid.Rows.Count==31,"Каталог");Shot("catalog"); search="вслух";category="Научные подкасты";sort=2;Catalog();Require(grid.Rows.Count==1,"Поиск");
  AddItem();AddItem();Basket();Shot("cart");int id=Buy(login);
  Require(db.Number("SELECT qty FROM stock WHERE id=1")==4,"Резерв");
  SignIn("manager1");Orders();Require(grid.Rows.Count==16,"Менеджер");
  SignIn("admin");Orders();Shot("orders");Remove(id,0);
  Require(db.Number("SELECT qty FROM stock WHERE id=1")==6,"Возврат");
  Require(db.Number("SELECT price FROM lines WHERE ord=3 AND item=13")==256,"Цена");Remove(3,13);Require(db.Number("SELECT count(*) FROM lines WHERE ord=3")==1,"Строка");
  Close();
 }
 [STAThread] static int Main(string[] args){
  bool test=args.Length==1&&args[0]=="--test";
  Directory.SetCurrentDirectory(AppDomain.CurrentDomain.BaseDirectory);
  string path=test?Path.Combine(Path.GetTempPath(),Guid.NewGuid()+".sqlite"):"podcasts.sqlite";
  try{
   CultureInfo.CurrentCulture=new CultureInfo("ru-RU");
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
   Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
   using(var db=new Database(path))using(var app=new Shop(db,test)){
    if(test)app.Test();else Application.Run(app);
   }
   return 0;
  }catch(Exception e){
   if(test)File.WriteAllText("test-error.txt",e.ToString());else MessageBox.Show(e.Message,"Ошибка",MessageBoxButtons.OK,MessageBoxIcon.Error);
   return 1;
  }finally{if(test&&File.Exists(path))File.Delete(path);}
 }
}


