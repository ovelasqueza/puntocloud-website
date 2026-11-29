// Compilación de publicación (Req. 25.6, 16.5).
//
// Ejecuta en orden: verificación de tipos, pruebas y compilación de Astro
// (que valida contenido y metadatos). Si un paso falla, el proceso termina con
// código distinto de cero y el pipeline NO publica; Cloudflare conserva la
// versión anterior (Req. 25.3).
//
// Host de indexación: `PUBLIC_SITE_HOST` se fija al compilar. Si ya viene
// definido se respeta. Si no, y la rama de Workers Builds es `main`, se usa
// `puntocloud.com.co`; en cualquier otro caso queda vacío y todas las páginas
// salen con `noindex` (vistas previas).
import { spawnSync } from 'node:child_process';

const PRODUCTION_HOST = 'puntocloud.com.co';
const env = { ...process.env };

if (env.PUBLIC_SITE_HOST === undefined && env.WORKERS_CI_BRANCH === 'main') {
  env.PUBLIC_SITE_HOST = PRODUCTION_HOST;
}

console.log(
  `[release-build] rama=${env.WORKERS_CI_BRANCH ?? '(local)'} PUBLIC_SITE_HOST=${env.PUBLIC_SITE_HOST ?? '(vacío → noindex)'}`,
);

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
for (const script of ['typecheck', 'test', 'build']) {
  console.log(`[release-build] npm run ${script}`);
  const result = spawnSync(npm, ['run', script], { stdio: 'inherit', env, shell: process.platform === 'win32' });
  if (result.status !== 0) {
    console.error(`[release-build] Falló "${script}". Se detiene la publicación.`);
    process.exit(result.status ?? 1);
  }
}
