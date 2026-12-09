import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

/**
 * WebXR exige contexto seguro. El Quest entra por la IP de la LAN, así que
 * hace falta HTTPS (certificado autofirmado: el navegador del Quest pide
 * aceptarlo una vez). Para probar en el escritorio por http://localhost:
 *   npm run dev:http      o      NO_HTTPS=1 npm run dev
 */
export default defineConfig(({ mode }) => {
  const useHttps = mode !== 'http' && !process.env.NO_HTTPS;
  return {
    base: './',
    plugins: useHttps ? [basicSsl()] : [],
    server: { host: true, port: Number(process.env.PORT) || 5173, https: useHttps, strictPort: false },
    preview: { host: true, port: Number(process.env.PORT) || 4173, https: useHttps },
    build: { target: 'es2020', sourcemap: false }
  };
});
