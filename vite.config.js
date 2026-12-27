import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { ethicaBake } from './src/bakePlugin.mjs'   // ★254-② 굽기 파일 — 소스와 열쇠가 같을 때만 앱에 내준다(개발) · 배포 빌드 때 dist에 싣는다

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ethicaBake()],
})
