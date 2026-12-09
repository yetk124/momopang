module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // 웹 코드(frontend/src)의 Vite 전용 문법(import.meta.glob/env)을 RN용으로 변환
    plugins: ['./babel-plugin-vite-shim.js'],
  };
};
