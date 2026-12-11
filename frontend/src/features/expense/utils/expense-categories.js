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
  { id: 'housing', label: '주거·생활', icon: 'home-outline', description: '주거비·생활용품·공과금' },
  { id: 'health', label: '건강·의료', icon: 'medkit-outline', description: '병원·약국·건강 관리' },
  { id: 'education', label: '교육', icon: 'book-outline', description: '수업·도서·교육비' },
  { id: 'communication', label: '통신', icon: 'phone-portrait-outline', description: '휴대전화·인터넷 등 통신비' },
  { id: 'other', label: '기타', icon: 'ellipsis-horizontal-outline', description: '다른 항목에 해당하지 않는 지출' },
];
const uncategorized = { id: null, label: '미분류', icon: 'receipt-outline', description: '' };
const customCategory = (id,custom=[],snapshotLabel='') => {
  if(typeof id!=='string'||!/^c_[A-Za-z0-9_-]{1,30}$/.test(id))return null;
  const own=custom.find(category=>category.id===id&&category.kind==='expense');
  const label=own?.label||(typeof snapshotLabel==='string'?snapshotLabel.trim().slice(0,24):'');
  return label?{id,label,icon:'pricetag-outline',description:'직접 만든 카테고리',archived:!!own?.archived}:null;
};
const expenseCategory = (id,custom=[],snapshotLabel='') => expenseCategories.find(category => category.id === id) || customCategory(id,custom,snapshotLabel) || uncategorized;
const selectableExpenseCategories = (custom=[],current='') => [...expenseCategories,...custom.filter(category=>category.kind==='expense'&&(!category.archived||category.id===current)).map(category=>customCategory(category.id,custom))];
function expenseFavoriteIds(configured,custom=[]) {
  const ids=Array.isArray(configured)?configured:['meal','drinks','cafe'];
  return [...new Set(ids)].filter(id=>{
    const category=expenseCategory(id,custom);
    return category.id&&!category.archived;
  }).slice(0,3);
}
function toggleExpenseFavorite(configured,id,custom=[]) {
  const ids=expenseFavoriteIds(configured,custom),category=expenseCategory(id,custom);
  if(!category.id||category.archived)throw Error('사용 가능한 카테고리를 선택해 주세요.');
  if(ids.includes(id))return ids.filter(value=>value!==id);
  if(ids.length>=3)throw Error('자주 쓰는 카테고리는 3개까지예요. 기존 별표 하나를 해제해 주세요.');
  return [...ids,id];
}
function expenseShortcuts(favorites,current,custom=[],snapshotLabel='') {
  const ids=[...favorites],selected=expenseCategory(current,custom,snapshotLabel);
  if(selected.id&&!ids.includes(selected.id)){
    if(ids.length===3)ids.pop();
    ids.push(selected.id);
  }
  return ids.map(id=>expenseCategory(id,custom,id===current?snapshotLabel:''));
}
module.exports = { expenseCategories, expenseCategory, alcoholCategoryId,selectableExpenseCategories,expenseFavoriteIds,toggleExpenseFavorite,expenseShortcuts };
