const test=require('node:test'),assert=require('node:assert/strict');
const {isAtLeastFourteen}=require('../src/features/user/utils/minimum-age');
test('optional birth date remains optional and the fourteenth birthday is included',()=>{assert.equal(isAtLeastFourteen('','2026-12-03'),true);assert.equal(isAtLeastFourteen('2012-12-03','2026-12-03'),true);assert.equal(isAtLeastFourteen('2012-12-04','2026-12-03'),false);});
test('February 29 uses the same anniversary as the server and malformed dates fail',()=>{assert.equal(isAtLeastFourteen('2012-02-29','2026-02-28'),true);assert.equal(isAtLeastFourteen('2012-02-29','2026-02-27'),false);assert.equal(isAtLeastFourteen('2012-02-30','2026-12-03'),false);});
