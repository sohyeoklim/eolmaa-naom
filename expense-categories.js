// Stable IDs are stored in the existing account-data JSON; labels can change independently.
const alcoholCategoryId = 'drinks';
const expenseCategories = [
  { id: 'meal', label: '식사', icon: 'restaurant-outline', description: '아침·점심·저녁, 배달 음식' },
  { id: alcoholCategoryId, label: '술자리', icon: 'beer-outline', description: '술과 안주, 회식' },
  { id: 'cafe', label: '카페', icon: 'cafe-outline', description: '커피·음료·디저트' },
  { id: 'snack', label: '간식', icon: 'fast-food-outline', description: '과자·빵·아이스크림·가벼운 먹거리' },
  { id: 'transport', label: '교통비', icon: 'bus-outline', description: '택시·버스·지하철·기차·항공' },
  { id: 'vehicle', label: '차량비', icon: 'car-outline', description: '주유·충전·주차·통행료·렌터카' },
  { id: 'lodging', label: '숙박비', icon: 'bed-outline', description: '호텔·펜션·게스트하우스' },
  { id: 'groceries', label: '장보기', icon: 'basket-outline', description: '마트·편의점, 함께 먹을 식재료' },
  { id: 'shopping', label: '쇼핑', icon: 'bag-outline', description: '공동 물품·여행용품·기념품' },
  { id: 'leisure', label: '문화·여가', icon: 'ticket-outline', description: '영화·공연·입장권·체험·스포츠' },
  { id: 'other', label: '기타', icon: 'ellipsis-horizontal-outline', description: '다른 항목에 해당하지 않는 지출' },
];
const uncategorized = { id: null, label: '미분류', icon: 'receipt-outline', description: '' };
const expenseCategory = id => expenseCategories.find(category => category.id === id) || uncategorized;
module.exports = { expenseCategories, expenseCategory, alcoholCategoryId };
