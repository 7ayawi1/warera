import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({plugins:[react(),tailwind()],server:{proxy:{'/api':{target:'https://api2.warera.io',changeOrigin:true,rewrite:p=>p.replace(/^\/api/,'')}}}})
