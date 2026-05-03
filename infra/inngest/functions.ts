/**
 * Inngest function index.
 *
 * The Next.js webhook at apps/web/app/api/webhooks/inngest/route.ts is the
 * registered handler — see lib/inngest/functions/. This file exists as a
 * placeholder for the dedicated Inngest CLI / dashboard sync flow used in
 * Phase 1+ when the function count grows.
 */

export { heartbeat } from '../../apps/web/lib/inngest/functions/heartbeat';
