using System;
using System.Data;
using System.Runtime.InteropServices;
using System.Text;
using System.IO;

// Используем библиотеку SQLite, которая входит в Windows 10 и 11.
class Database : IDisposable {
 const string Lib="winsqlite3.dll";
 [DllImport(Lib,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_open16(string path,out IntPtr db);
 [DllImport(Lib)] static extern int sqlite3_close(IntPtr db);
 [DllImport(Lib)] static extern IntPtr sqlite3_errmsg16(IntPtr db);
 [DllImport(Lib,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_prepare16_v2(IntPtr db,string sql,int length,out IntPtr statement,IntPtr tail);
 [DllImport(Lib)] static extern int sqlite3_bind_text16(IntPtr stmt,int index,byte[] text,int size,IntPtr lifetime);
 [DllImport(Lib)] static extern int sqlite3_step(IntPtr stmt);
 [DllImport(Lib)] static extern int sqlite3_finalize(IntPtr stmt);
 [DllImport(Lib)] static extern int sqlite3_column_count(IntPtr stmt);
 [DllImport(Lib)] static extern IntPtr sqlite3_column_name16(IntPtr stmt,int index);
 [DllImport(Lib)] static extern IntPtr sqlite3_column_text16(IntPtr stmt,int index);
 IntPtr db;
 public Database(string file){
  if(!File.Exists(file)) File.Copy("initial.sqlite",file);
  Check(sqlite3_open16(file,out db));
  Query("PRAGMA foreign_keys=ON");
  Query("PRAGMA busy_timeout=3000");
 }
 void Check(int code){if(code!=0) throw new Exception(Marshal.PtrToStringUni(sqlite3_errmsg16(db)));}
 public DataTable Query(string sql,params object[] values){
  IntPtr stmt;
  Check(sqlite3_prepare16_v2(db,sql,-1,out stmt,IntPtr.Zero));
  try{
   for(int i=0;i<values.Length;i++){
    byte[] bytes=Encoding.Unicode.GetBytes(values[i].ToString()+"\0");
    Check(sqlite3_bind_text16(stmt,i+1,bytes,bytes.Length-2,new IntPtr(-1)));
   }
   DataTable table=new DataTable();
   int n=sqlite3_column_count(stmt);
   for(int i=0;i<n;i++)table.Columns.Add(Marshal.PtrToStringUni(sqlite3_column_name16(stmt,i)));
   int rc;
   while((rc=sqlite3_step(stmt))==100){
    var row=table.NewRow();
    for(int i=0;i<n;i++) row[i]=Marshal.PtrToStringUni(sqlite3_column_text16(stmt,i))??"";
    table.Rows.Add(row);
   }
   if(rc!=101)Check(rc);
   return table;
  }finally{sqlite3_finalize(stmt);}
 }
 public int Number(string sql,params object[] args){return Convert.ToInt32(Query(sql,args).Rows[0][0]);}
 public void Transaction(Action work){
  Query("BEGIN IMMEDIATE");
  try{work();Query("COMMIT");}catch{Query("ROLLBACK");throw;}
 }
 public void Dispose(){sqlite3_close(db);}
}
