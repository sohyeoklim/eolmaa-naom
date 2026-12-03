const {test}=require('node:test');
const assert=require('node:assert/strict');
const {isAllowedApiAddress}=require('../src/shared/utils/api-address');
test('phone development permits private LAN HTTP while release still rejects it',()=>{
  for(const host of ['10.1.2.3','172.16.0.1','172.25.202.197','172.31.255.254','192.168.1.5']){
    assert.equal(isAllowedApiAddress(`http://${host}:8080`,true),true);
    assert.equal(isAllowedApiAddress(`http://${host}:8080`,false),false);
  }
});
test('public HTTP, deceptive hosts and malformed addresses stay rejected',()=>{
  for(const value of ['http://172.15.0.1','http://172.32.0.1','http://8.8.8.8','http://192.168.1.2.example.com','http://192.168.999.1','ftp://192.168.1.2','broken'])assert.equal(isAllowedApiAddress(value,true),false);
  for(const value of ['https://api.example.com','http://127.0.0.1:8080','http://10.0.2.2:8080'])assert.equal(isAllowedApiAddress(value),true);
});
