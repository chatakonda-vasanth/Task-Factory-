import { createHandler } from './_lib/handler.js';

/** Handler Vercel invokes for `/api/evaluate`. */
const handler = createHandler();

export { createHandler } from './_lib/handler.js';
export type { EvaluationHandler, HandlerDependencies } from './_lib/handler.js';

export default handler;
