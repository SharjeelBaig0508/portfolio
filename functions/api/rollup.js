import { handleRollup } from '../../src/lib/rollup.js';

export const onRequest = ({ request }) => handleRollup(request);
