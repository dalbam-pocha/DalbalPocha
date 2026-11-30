// Vercel 함수 진입점: /play(WebSocket)와 /api/rooms가 vercel.json rewrite로 이곳에 연결된다.
export {default} from '../server/hosted-pocha.mjs';
