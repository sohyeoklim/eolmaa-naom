package kr.jeongchongmu.expense.dto;

public record UserCategoryRequest(String id,String kind,String label,Long expectedRevision,Boolean archived) {}
