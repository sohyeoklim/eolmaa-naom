package kr.jeongchongmu.expense.controller;

import java.util.List;
import java.util.Map;
import kr.jeongchongmu.auth.service.AuthService;
import kr.jeongchongmu.expense.dto.*;
import kr.jeongchongmu.expense.service.ExpenseCategoryService;
import kr.jeongchongmu.global.config.ServiceApi;
import org.springframework.web.bind.annotation.*;

@RestController
@ServiceApi
@RequestMapping("/api/expense-categories")
public class ExpenseCategoryController {
 private final AuthService auth;private final ExpenseCategoryService categories;
 public ExpenseCategoryController(AuthService auth,ExpenseCategoryService categories){this.auth=auth;this.categories=categories;}
 @GetMapping public Map<String,List<UserCategory>> list(@RequestHeader(value="Authorization",required=false) String authorization){return Map.of("items",categories.list(user(authorization)));}
 @PostMapping public UserCategory create(@RequestHeader(value="Authorization",required=false) String authorization,@RequestBody UserCategoryRequest request){return categories.save(user(authorization),null,request);}
 @PostMapping("/{id}") public UserCategory update(@RequestHeader(value="Authorization",required=false) String authorization,@PathVariable String id,@RequestBody UserCategoryRequest request){return categories.save(user(authorization),id,request);}
 private String user(String authorization){return (String)auth.me(authorization).get("id");}
}
