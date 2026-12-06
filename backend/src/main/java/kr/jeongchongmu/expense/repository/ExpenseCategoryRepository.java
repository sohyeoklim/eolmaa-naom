package kr.jeongchongmu.expense.repository;

import java.util.List;
import kr.jeongchongmu.expense.dto.UserCategory;
import kr.jeongchongmu.user.repository.UserRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class ExpenseCategoryRepository {
 private final JdbcTemplate jdbc;
 private static final RowMapper<UserCategory> ROW=(rs,n)->new UserCategory(rs.getString("id"),rs.getString("kind"),rs.getString("label"),rs.getLong("revision"),rs.getBoolean("archived"));
 public ExpenseCategoryRepository(JdbcTemplate jdbc){this.jdbc=jdbc;}
 public void lockUser(String user){UserRepository.requireActive(jdbc,user);}
 public List<UserCategory> list(String user){return jdbc.query("SELECT * FROM expense_category WHERE user_id=? ORDER BY archived,label,id",ROW,user);}
 public UserCategory find(String user,String id){var rows=jdbc.query("SELECT * FROM expense_category WHERE user_id=? AND id=?",ROW,user,id);return rows.isEmpty()?null:rows.getFirst();}
 public void insert(String user,UserCategory value,String normalized){jdbc.update("INSERT INTO expense_category(user_id,id,kind,label,normalized_label,revision,archived) VALUES (?,?,?,?,?,?,?)",user,value.id(),value.kind(),value.label(),normalized,value.revision(),value.archived());}
 public int update(String user,UserCategory value,String normalized,long expected){return jdbc.update("UPDATE expense_category SET label=?,normalized_label=?,revision=?,archived=? WHERE user_id=? AND id=? AND revision=?",value.label(),normalized,value.revision(),value.archived(),user,value.id(),expected);}
}
