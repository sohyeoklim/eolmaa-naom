package kr.jeongchongmu.admin.dto;

import java.time.*;
import java.util.*;

public record ArticleRequest(String type,String title,String body,String category,Integer order,boolean pinned,boolean published) {}
