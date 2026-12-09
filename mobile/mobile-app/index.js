// 앱 시작점: 웹 코드가 쓰는 브라우저 전역(crypto·localStorage)을 가장 먼저 채운 뒤 Expo Router 시작
// (Expo Router 는 화면 파일을 이름순으로 불러와서, _layout 에서 import 하면 다른 화면·store 가 먼저 실행될 수 있음)
import './src/polyfills';
import 'expo-router/entry';
