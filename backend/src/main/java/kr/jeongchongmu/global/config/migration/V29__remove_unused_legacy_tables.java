package kr.jeongchongmu.global.config.migration;

import java.sql.*;
import java.util.*;
import kr.jeongchongmu.global.util.DatabaseTables;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

/** Retire only empty, unreferenced legacy tables. Historical rows are never discarded. */
public class V29__remove_unused_legacy_tables extends BaseJavaMigration {
 private static final List<String> RETIRED=List.of("expense_share","expense_item","transfer","expense","settlement_snapshot","event_member","event_participant","event","friend_group_member","friend_group","friend","account_backup","account_backup_head","backup_history");
 @Override public boolean canExecuteInTransaction(){return false;}
 @Override public void migrate(Context context)throws Exception{
  Connection connection=context.getConnection();
  for(String name:RETIRED){
   var table=DatabaseTables.find(connection,name);if(table==null)continue;
   boolean populated;
   try(var statement=connection.createStatement();var rows=statement.executeQuery("SELECT 1 FROM "+table.quoted()+" LIMIT 1")){populated=rows.next();}
   if(populated||DatabaseTables.isReferenced(connection,table)){
    LoggerFactory.getLogger(getClass()).info("Legacy table retained: {} (records or foreign-key references remain)",name);continue;
   }
   try(var statement=connection.createStatement()){statement.execute("DROP TABLE "+table.quoted());}
  }
  removeRetiredSettings(connection);
 }
 private void removeRetiredSettings(Connection connection)throws Exception{
  var table=DatabaseTables.find(connection,"service_configuration");if(table==null)return;
  String payload;
  try(var statement=connection.prepareStatement("SELECT payload FROM "+table.quoted()+" WHERE config_key=?")){
   statement.setString(1,"operator");try(var rows=statement.executeQuery()){if(!rows.next())return;payload=rows.getString(1);}
  }
  var mapper=new ObjectMapper();var value=mapper.readTree(payload);if(!(value instanceof ObjectNode operator))return;
  boolean changed=false;for(String field:List.of("deletionMode","deletionPolicyReviewed","deletionPolicyVersion"))if(operator.has(field)){operator.remove(field);changed=true;}
  if(!changed)return;
  try(var statement=connection.prepareStatement("UPDATE "+table.quoted()+" SET payload=? WHERE config_key=? AND payload=?")){
   statement.setString(1,mapper.writeValueAsString(operator));statement.setString(2,"operator");statement.setString(3,payload);statement.executeUpdate();
  }
 }
}
