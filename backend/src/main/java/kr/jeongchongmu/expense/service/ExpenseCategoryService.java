package kr.jeongchongmu.expense.service;

import java.text.Normalizer;
import java.util.*;
import kr.jeongchongmu.expense.dto.*;
import kr.jeongchongmu.expense.repository.ExpenseCategoryRepository;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ExpenseCategoryService {
 private static final Set<String> EXPENSE_IDS=Set.of("meal","drinks","cafe","snack","transport","vehicle","lodging","groceries","shopping","leisure","housing","health","education","communication","other");
 private static final Set<String> INCOME_IDS=Set.of("salary","bonus","allowance","other_income");
 private static final Set<String> DEFAULT_LABELS=Set.of("식사","술자리","카페","간식","교통비","차량비","숙박비","장보기","쇼핑","문화·여가","주거·생활","건강·의료","교육","통신","기타","급여","상여·부수입","용돈","기타 수입");
 private final ExpenseCategoryRepository categories;
 public ExpenseCategoryService(ExpenseCategoryRepository categories){this.categories=categories;}
 public List<UserCategory> list(String user){return categories.list(user);}
 public void requireAllowed(String user,String kind,String id,String previous){
  if((kind.equals("income")?INCOME_IDS:EXPENSE_IDS).contains(id==null?"":id))return;
  var category=categories.find(user,id);
  if(category==null||!kind.equals(category.kind())||(category.archived()&&!category.id().equals(previous)))
   throw ServiceValues.error(HttpStatus.BAD_REQUEST,"사용 가능한 카테고리를 선택해 주세요.");
 }
 @Transactional public UserCategory save(String user,String pathId,UserCategoryRequest request){
  if(request==null||request.id()==null||!request.id().matches("c_[A-Za-z0-9_-]{1,30}")||request.expectedRevision()==null||request.expectedRevision()<0||request.expectedRevision()==Long.MAX_VALUE||!Set.of("expense","income").contains(request.kind()==null?"":request.kind()))
   throw ServiceValues.error(HttpStatus.BAD_REQUEST,"카테고리 정보를 확인해 주세요.");
  String label=Normalizer.normalize(ServiceValues.text(request.label(),24,"카테고리 이름"),Normalizer.Form.NFKC).replaceAll("\\s+"," ").strip();
  if(label.isBlank()||label.length()>24||label.matches(".*[\\p{Cc}\\p{Cf}].*"))throw ServiceValues.error(HttpStatus.BAD_REQUEST,"카테고리 이름을 확인해 주세요.");
  if(DEFAULT_LABELS.contains(label))throw ServiceValues.error(HttpStatus.CONFLICT,"기본 카테고리에 이미 있는 이름이에요.");
  categories.lockUser(user);
  var previous=categories.find(user,request.id());
  var next=new UserCategory(request.id(),request.kind(),label,request.expectedRevision()+1,Boolean.TRUE.equals(request.archived()));
  if(pathId==null){
   if(request.expectedRevision()!=0||next.archived())throw conflict();
   if(previous!=null){if(previous.equals(next))return previous;throw conflict();}
   if(categories.list(user).size()>=50)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"직접 만든 카테고리는 숨긴 항목을 포함해 50개까지 관리할 수 있어요.");
   categories.insert(user,next,label.toLowerCase(Locale.ROOT));
  }else{
   if(previous==null)throw ServiceValues.error(HttpStatus.NOT_FOUND,"카테고리를 찾을 수 없어요.");
   if(!pathId.equals(request.id())||request.expectedRevision()<1||!previous.kind().equals(request.kind())||categories.update(user,next,label.toLowerCase(Locale.ROOT),request.expectedRevision())!=1)throw conflict();
  }
  return next;
 }
 private org.springframework.web.server.ResponseStatusException conflict(){return ServiceValues.error(HttpStatus.CONFLICT,"카테고리가 변경됐어요. 최신 목록을 불러온 뒤 다시 시도해 주세요.");}
}
