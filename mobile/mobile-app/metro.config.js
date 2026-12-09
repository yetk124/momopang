const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const srcRoot = path.resolve(projectRoot, 'src');
// 웹 소스 폴더 (게임 로직·이미지를 복사하지 않고 그대로 참조)
const sharedRoot = path.resolve(projectRoot, '../../frontend/src');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [sharedRoot];
// 웹 쪽 node_modules(react 18)가 섞이지 않게 모바일 것만 사용
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.disableHierarchicalLookup = true;

// 경로 별칭: '@/...' = mobile src, '@shared/...' = frontend/src
// (tsconfig paths는 타입 검사 전용으로 두고, 실제 번들 경로는 여기서 결정)
const ALIASES = [['@shared/', sharedRoot], ['@/', srcRoot]];
config.resolver.resolveRequest = (context, moduleName, platform) => {
  for (const [prefix, root] of ALIASES) {
    if (moduleName.startsWith(prefix)) {
      return context.resolveRequest(context, path.join(root, moduleName.slice(prefix.length)), platform);
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
