package kr.jeongchongmu.support.dto;

import java.util.*;

public record SupportTicketRequest(String type,String title,String body,String contact,String appVersion,String osName,String requestId,List<String> images) {}
