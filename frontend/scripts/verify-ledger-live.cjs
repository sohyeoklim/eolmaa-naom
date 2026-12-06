const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {integratedLedger} = require('../src/features/ledger/utils/integrated-ledger');

// Only generated, fictitious test records; no tokens or production data are consumed.
const fixture = path.resolve(__dirname, '../../backend/build/integrated-ledger-live.json');
const snapshots = JSON.parse(fs.readFileSync(fixture, 'utf8'));
const checks = snapshots.map((snapshot,index)=>{
  const result = integratedLedger(snapshot.personalEntries,snapshot.events,snapshot.userId,snapshot.month,snapshot.today);
  assert.equal(result.expense,BigInt(snapshot.expectedExpense));
  assert.equal(result.receivable,BigInt(snapshot.expectedReceive));
  assert.equal(result.income,0n);
  return {case:index+1,expense:result.expense.toString(),receivable:result.receivable.toString(),income:'0',passed:true};
});
process.stdout.write(JSON.stringify({scope:'Disposable local API and MySQL snapshots, frontend calculator',checks},null,2)+'\n');
