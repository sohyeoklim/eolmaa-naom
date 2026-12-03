package kr.jeongchongmu.user.dto;

import java.util.*;

public record AccountDeletionRequest(String password,boolean confirmed,Map<String,String> successors) {}
