// 開発用Firestoreに master_questions を投入するスクリプト
//   標準はドライラン(書き込まない)。--apply を付けたときだけ書き込む。
//   安全のため、プロジェクトIDが "-dev" で終わらないキーでは動かない。
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const keyIdx = args.indexOf('--key');
const keyPath = keyIdx >= 0 ? args[keyIdx + 1] : null;
if (!keyPath) {
  console.error('使い方: node seed_master_questions.mjs --key <開発用のサービスアカウントキー.json> [--apply]');
  process.exit(1);
}

const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
if (!String(key.project_id).endsWith('-dev')) {
  console.error(`中止: このキーは "${key.project_id}" のものです。開発用(-dev)のキーだけを使えます。`);
  process.exit(1);
}

initializeApp({ credential: cert(key) });
const db = getFirestore();

const items = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./master_questions.json', import.meta.url)), 'utf8'));
const snap = await db.collection('master_questions').get();
const existing = new Set(snap.docs.map(d => String(d.data().question).trim()));
const toAdd = items.filter(i => !existing.has(i.question.trim()));

const byGenre = toAdd.reduce((m, x) => ((m[x.genre] = (m[x.genre] || 0) + 1), m), {});
console.log(`接続先: ${key.project_id}`);
console.log(`既存: ${snap.size} 件 / 登録対象: ${toAdd.length} 件(重複スキップ ${items.length - toAdd.length} 件)`);
console.log('ジャンル別:', byGenre);

if (!apply) {
  console.log('\n【ドライランです。何も書き込んでいません】 問題なければ --apply を付けて再実行してください。');
  process.exit(0);
}

for (let i = 0; i < toAdd.length; i += 400) {
  const batch = db.batch();
  toAdd.slice(i, i + 400).forEach(item =>
    batch.set(db.collection('master_questions').doc(), { question: item.question, genre: Number(item.genre) })
  );
  await batch.commit();
}
console.log(`\n登録しました: ${toAdd.length} 件`);
