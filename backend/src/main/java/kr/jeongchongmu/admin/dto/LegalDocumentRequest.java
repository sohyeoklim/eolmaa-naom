package kr.jeongchongmu.admin.dto;

import java.time.*;
import java.util.*;

public record LegalDocumentRequest(String type,String version,String title,String body,String effectiveAt,boolean required,boolean reconfirm,boolean published) {}
