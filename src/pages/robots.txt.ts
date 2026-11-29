/**
 * robots.txt estático (Req. 16.4, 16.5). El contenido depende de
 * `PUBLIC_SITE_HOST` en compilación: producción permite el rastreo e indica
 * el sitemap; cualquier otro host lo prohíbe.
 */
import { buildRobotsTxt } from '../lib/robots';

export function GET() {
  return new Response(buildRobotsTxt(import.meta.env.PUBLIC_SITE_HOST ?? ''), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
