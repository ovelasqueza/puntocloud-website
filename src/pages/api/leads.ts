/**
 * Servicio_Leads: `POST /api/leads` (Req. 10.11, 11.1–11.10).
 *
 * Única ruta bajo demanda del sitio: se ejecuta en el Worker de Cloudflare. La
 * lógica vive en `src/server/leads-handler.ts`; aquí solo se conecta con el
 * entorno del Worker. `ALL` recibe también los otros métodos para responder
 * 405 con `Allow: POST`.
 */

import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { handleLeadRequest, leadsDepsFromEnv } from '../../server/leads-handler';

export const prerender = false;

export const ALL: APIRoute = ({ request }) => handleLeadRequest(request, leadsDepsFromEnv(env));
