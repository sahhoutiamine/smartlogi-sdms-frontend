import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const target = process.env.API_TARGET || 'http://api:8000'
const proxy = Object.fromEntries(['/api','/openapi.json','/health','/docs','/redoc','/uploads'].map(path=>[path,{target,changeOrigin:true,timeout:250000,proxyTimeout:250000}]))

export default defineConfig({
  plugins:[react(),tailwindcss()],
  resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
  server:{host:'0.0.0.0',port:5173,strictPort:true,proxy,watch:{usePolling:process.env.CHOKIDAR_USEPOLLING==='true'}},
  preview:{host:'0.0.0.0',port:5173,strictPort:true,proxy}
})
