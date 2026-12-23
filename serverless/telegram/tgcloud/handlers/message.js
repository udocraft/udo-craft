import { forward } from '../lib/forward.js';

export default (message, ctx) => forward({ update_id: ctx?.update?.update_id, message });
