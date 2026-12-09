/**
 * 웹(Vite) 전용 문법을 Metro(React Native)에서 돌아가게 바꿔주는 Babel 플러그인
 *
 * 1) import.meta.glob('../assets/x/*.webp', { eager: true, import: 'default' })
 *    → { '../assets/x/a.webp': require('../assets/x/a.webp'), ... }
 *    (빌드할 때 폴더를 읽어서 require 목록으로 펼침)
 * 2) import.meta.env.XXX → 모바일용 값 (VITE_* 는 undefined → 웹 코드의 기본값 사용)
 *
 * 덕분에 frontend/src 코드를 고치지 않고 앱에서 그대로 import 할 수 있음
 */
const fs = require('fs');
const path = require('path');

function globToRegex(glob) {
  const esc = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*');
  return new RegExp('^' + esc + '$');
}

module.exports = function viteShim({ types: t }) {
  const isImportMeta = (n) => t.isMetaProperty(n) && n.meta.name === 'import' && n.property.name === 'meta';
  return {
    name: 'vite-shim',
    visitor: {
      CallExpression(p, state) {
        const callee = p.node.callee;
        if (!t.isMemberExpression(callee) || !isImportMeta(callee.object) || !t.isIdentifier(callee.property, { name: 'glob' })) return;
        const arg = p.node.arguments[0];
        if (!t.isStringLiteral(arg)) throw p.buildCodeFrameError('import.meta.glob 패턴은 문자열이어야 해요');
        const pattern = arg.value; // 예: ../assets/chars/*.webp
        const fileDir = path.dirname(state.filename);
        const dirPart = path.posix.dirname(pattern);
        const re = globToRegex(path.posix.basename(pattern));
        const absDir = path.resolve(fileDir, dirPart);
        const files = fs.existsSync(absDir) ? fs.readdirSync(absDir).filter((f) => re.test(f)).sort() : [];
        const props = files.map((f) => {
          const rel = `${dirPart}/${f}`;
          return t.objectProperty(t.stringLiteral(rel), t.callExpression(t.identifier('require'), [t.stringLiteral(rel)]));
        });
        p.replaceWith(t.objectExpression(props));
      },
      MemberExpression(p) {
        const n = p.node;
        if (isImportMeta(n.object) && t.isIdentifier(n.property, { name: 'env' })) {
          p.replaceWith(t.objectExpression([
            t.objectProperty(t.identifier('MODE'), t.stringLiteral('mobile')),
            t.objectProperty(t.identifier('DEV'), t.identifier('__DEV__')),
            t.objectProperty(t.identifier('PROD'), t.unaryExpression('!', t.identifier('__DEV__'))),
          ]));
        }
      },
    },
  };
};
