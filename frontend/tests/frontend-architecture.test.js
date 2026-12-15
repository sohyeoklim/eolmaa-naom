const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const repoRoot = path.resolve(root, '..');
const slash = value => value.replaceAll('\\', '/');
const walk = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const file = path.join(directory, entry.name);
  return entry.isDirectory() ? walk(file) : /\.(?:js|jsx|ts|tsx)$/.test(file) ? [file] : [];
});
const sources = walk(path.join(root, 'src'));
const relative = file => slash(path.relative(root, file));

function dependencies(file) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const specs = [];
  function visit(node) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) specs.push(node.moduleSpecifier.text);
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) specs.push(node.argument.literal.text);
    if (ts.isCallExpression(node) && ['require', 'require.resolve', 'import'].includes(node.expression.getText(source)) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) specs.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  }
  visit(source);
  return specs.filter(spec => typeof spec === 'string' && spec.startsWith('.')).map(spec => {
    const base = path.resolve(path.dirname(file), spec);
    const target = [base, ...['.js', '.jsx', '.ts', '.tsx', '.d.ts', '.native.js'].map(ext => base + ext), ...['index.ts', 'index.tsx', 'index.js'].map(name => path.join(base, name))]
      .find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    assert.ok(target, `${relative(file)}: unresolved ${spec}`);
    return relative(target);
  });
}

test('프론트 소스는 기능별 features, 범용 shared, 화면 pages와 App에 배치한다', () => {
  for (const file of sources) {
    const name = relative(file);
    assert.match(name, /^src\/(?:App\.tsx|features\/[^/]+\/(?:components|hooks|api|types|utils)\/.+|shared\/(?:components|hooks|utils|api|theme)\/.+|pages\/.+)$/, name);
  }
  const rootCode = fs.readdirSync(root).filter(name => /\.(?:js|jsx|ts|tsx)$/.test(name) && !['expo-env.d.ts', 'app.config.js'].includes(name));
  assert.deepEqual(rootCode, [], 'Application source belongs under src');
  for (const directory of ['components', 'theme', 'src/screens', 'src/workspace'])
    assert.equal(fs.existsSync(path.join(root, directory)) ? walk(path.join(root, directory)).length : 0, 0, directory);
});

test('공통 코드는 기능·화면에, 기능 코드는 화면에 의존하지 않으며 상대 경로가 모두 유효하다', () => {
  for (const file of [...sources, ...walk(path.join(root, 'app'))]) {
    const name = relative(file);
    for (const target of dependencies(file)) {
      if (name.startsWith('src/shared/')) assert.ok(!/^src\/(?:features\/|pages\/|App\.tsx)/.test(target), `${name} -> ${target}`);
      if (name.startsWith('src/features/')) assert.ok(!/^src\/(?:pages\/|App\.tsx)/.test(target), `${name} -> ${target}`);
    }
  }
});

test('Expo Router 진입점과 경로 파일을 유지한다', () => {
  assert.equal(require('../package.json').main, 'expo-router/entry');
  assert.match(fs.readFileSync(path.join(root, 'app/_layout.tsx'), 'utf8'), /export \{ default, unstable_settings \} from '\.\.\/src\/App'/);
  for (const file of ['app/sign-in.tsx', 'app/group/[id].tsx', 'app/expense/new.tsx', 'app/settle/[id].tsx', 'app/join/[token].jsx'])
    assert.ok(fs.existsSync(path.join(root, file)), file);
});

test('프론트 프로젝트와 백엔드는 저장소 루트의 별도 폴더로 유지한다', () => {
  assert.equal(path.basename(root), 'frontend');
  for (const name of ['package.json', 'package-lock.json', 'app.json', 'eas.json', 'tsconfig.json']) {
    assert.ok(fs.existsSync(path.join(root, name)), name);
    assert.equal(fs.existsSync(path.join(repoRoot, name)), false, `Root must not contain frontend ${name}`);
  }
  for (const name of ['src', 'app', 'assets', 'tests', 'scripts'])
    assert.equal(fs.existsSync(path.join(repoRoot, name)), false, `Root must not contain frontend ${name}`);
  assert.ok(fs.existsSync(path.join(repoRoot, 'backend/build.gradle')));
  assert.equal(fs.existsSync(path.join(root, '.git')), false, 'Use the repository at the shared root');
});
