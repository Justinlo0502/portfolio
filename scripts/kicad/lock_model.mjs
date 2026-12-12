// Encrypts a board's 3D model (and its part list) for a passcode-locked board,
// next to the layer bundle that scripts/kicad/lock.mjs makes.
//
//   node scripts/kicad/lock_model.mjs <board.glb> <models-entry.json> <slug> "<passcode>"
//
// <models-entry.json> is the board's entry in the shape of src/data/boards/models.json
// ({ parts, missing, standIns }), kept OUT of the repo with the .glb.
// Output: public/locked/<slug>-model.bin (AES-256-GCM, key from PBKDF2-SHA256).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const [glbPath, entryPath, slug, pass] = process.argv.slice(2);
if (!glbPath || !entryPath || !slug || !pass) { console.error('usage: lock_model.mjs <board.glb> <entry.json> <slug> "<passcode>"'); process.exit(1); }
const entry = JSON.parse(readFileSync(entryPath, 'utf8'));
const glb = readFileSync(glbPath).toString('base64');
const plain = new TextEncoder().encode(JSON.stringify({ glb, parts: entry.parts, missing: entry.missing, standIns: entry.standIns }));
const ITER = 310000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
const b64 = (u) => Buffer.from(u).toString('base64');
mkdirSync('public/locked', { recursive: true });
writeFileSync(`public/locked/${slug}-model.bin`, JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) }));
console.log(`public/locked/${slug}-model.bin: ${(data.length / 1048576).toFixed(1)} MB encrypted`);
