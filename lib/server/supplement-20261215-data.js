import {gunzipSync} from 'node:zlib';
import {supplementBatch1Archive} from './supplement-batch1-data.js';
const decode=archive=>JSON.parse(gunzipSync(Buffer.from(archive,'base64')).toString('utf8'));
export const supplementRows=[...decode(supplementBatch1Archive)];
