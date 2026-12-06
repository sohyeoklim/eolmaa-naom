package kr.jeongchongmu.global.util;

import java.sql.*;

/** Exact current-catalog table lookup for optional historical schemas. */
public final class DatabaseTables {
 private DatabaseTables() {}
 public record Table(String catalog,String schema,String name) {
  public String quoted(){return "`"+name.replace("`","``")+"`";}
 }
 public static Table find(Connection connection,String expected)throws SQLException{
  String schema;
  try{schema=connection.getSchema();}catch(SQLFeatureNotSupportedException ignored){schema=null;}
  try(var tables=connection.getMetaData().getTables(connection.getCatalog(),schema,null,null)){
   while(tables.next())if(expected.equalsIgnoreCase(tables.getString("TABLE_NAME"))&&
    ("TABLE".equals(tables.getString("TABLE_TYPE"))||"BASE TABLE".equals(tables.getString("TABLE_TYPE"))))
    return new Table(tables.getString("TABLE_CAT"),tables.getString("TABLE_SCHEM"),tables.getString("TABLE_NAME"));
  }
  return null;
 }
 public static boolean isReferenced(Connection connection,Table table)throws SQLException{
  try(var keys=connection.getMetaData().getExportedKeys(table.catalog(),table.schema(),table.name())){return keys.next();}
 }
}
