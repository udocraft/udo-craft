import { forward } from '../lib/forward.js';

export default (callback_query, ctx) => forward({ update_id: ctx?.update?.update_id, callback_query });
