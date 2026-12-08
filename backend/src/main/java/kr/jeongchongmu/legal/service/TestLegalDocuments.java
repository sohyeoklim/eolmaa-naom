package kr.jeongchongmu.legal.service;

import jakarta.annotation.PostConstruct;
import java.util.*;
import kr.jeongchongmu.global.util.ServiceValues;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Unpublished fixtures, available only when the server explicitly enables testing. */
@Service
@DependsOnDatabaseInitialization
public class TestLegalDocuments {
 public static final String VERSION="test-only-development-v1";
 private final JdbcTemplate jdbc;
 private final boolean enabled;
 public TestLegalDocuments(JdbcTemplate jdbc,@Value("${JEONGCHONGMU_TEST_LEGAL_DOCUMENTS:false}") boolean enabled){this.jdbc=jdbc;this.enabled=enabled;}

 @PostConstruct
 public void initialize(){
  if(!enabled)return;
  var documents=List.of(
   List.of("dddddddd-dddd-4ddd-8ddd-ddddddddddd1","terms","[테스트용] 서비스 이용 안내","""
    얼마 나옴 개발·기능 테스트를 위한 임시 안내입니다. 정식 서비스 이용약관은 아직 확정되지 않았습니다.
    테스트 계정으로 가입·로그인하고 모임, 지출, 가계부와 정산 기능을 확인할 수 있습니다.
    실제 송금이나 은행 연동은 제공하지 않습니다. 테스트 데이터는 점검 중 변경되거나 초기화될 수 있습니다.
    다른 사람의 실제 개인정보나 금융 인증 정보를 입력하지 마세요.
    이 항목의 체크는 테스트 참여 확인이며 정식 이용약관 동의로 전환되지 않습니다.
    정식 공개 전 운영 정책을 확정하고 별도로 안내합니다. 출시일과 정책 시행일은 미정입니다.
    """),
   List.of("dddddddd-dddd-4ddd-8ddd-ddddddddddd2","privacy","[테스트용] 데이터 처리 안내","""
    얼마 나옴 개발·기능 테스트를 위한 임시 데이터 안내입니다. 정식 개인정보 처리방침은 아직 확정되지 않았습니다.
    테스트 과정에서 입력한 이메일, 표시 이름, 비밀번호 해시, 로그인 세션, 모임·지출·가계부·정산 기록 및 동의 이력이 서버에 저장됩니다.
    문의·신고·알림 등을 시험하면 해당 입력과 설정도 저장될 수 있습니다.
    테스트용 이메일과 가명을 사용하고, 다른 사람의 실제 정보나 민감한 내용을 입력하지 마세요.
    데이터는 기능 점검에 사용하며 변경되거나 초기화될 수 있습니다. 이메일 발송과 푸시는 해당 서버 설정에 따라 동작합니다.
    실제 운영의 보유·파기 기간, 처리 위탁과 국외 이전 등은 정식 공개 전 확정합니다.
    이 항목의 체크는 테스트 안내 확인이며 정식 운영을 위한 개인정보 동의를 대신하지 않습니다.
    """),
   List.of("dddddddd-dddd-4ddd-8ddd-ddddddddddd3","optional_profile","[테스트용] 선택 프로필 입력 안내","""
    생년월일·성별 입력과 동의 철회 기능을 점검하기 위한 선택 항목입니다.
    실제 정보를 제공할 필요가 없으며, 비워 두어도 가입과 기본 기능을 테스트할 수 있습니다.
    입력하는 경우 만 14세 이상에 해당하는 가상의 생년월일과 테스트 값을 사용하세요.
    입력한 값은 테스트 서버에 저장되며 프로필에서 삭제하거나 선택 정보 동의를 철회할 수 있습니다.
    정식 서비스의 수집 목적과 보유 기간은 미정이며, 이 확인은 정식 운영 동의로 전환되지 않습니다.
    """));
  for(var document:documents){
   var now=ServiceValues.now();
   jdbc.update("INSERT IGNORE INTO legal_document(id,document_type,version,title,body,effective_at,published,consent_required,reconfirm,created_at,updated_at) VALUES (?,?,?,?,?,NULL,FALSE,?,FALSE,?,?)",
    document.get(0),document.get(1),VERSION,document.get(2),document.get(3).strip(),!"optional_profile".equals(document.get(1)),now,now);
  }
 }

 public List<Map<String,Object>> current(){
  return enabled?jdbc.queryForList("SELECT * FROM legal_document WHERE version=? AND published=FALSE ORDER BY document_type",VERSION):List.of();
 }
 public boolean enabled(){return enabled;}
 public static boolean isTestDocument(Map<String,Object> document){return VERSION.equals(document.get("version"));}
}
