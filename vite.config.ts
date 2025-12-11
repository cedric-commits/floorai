import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Cast process to any to fix type error 'cwd does not exist on type Process' when @types/node is missing
  const env = loadEnv(mode, (process as any).cwd(), '');
  return {
    plugins: [react()],
    define: {
      // This maps the Vercel Environment Variable to the code
      'process.env.API_KEY': JSON.stringify(env.API_KEY)
    }
  };
});