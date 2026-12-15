# 開発用データの投入ツール

開発用Firestore(`qcda-quiz-king-dev`)に、`master_questions` を投入します。
**本番では使いません。** プロジェクトIDが `-dev` で終わらないキーでは、動かないようにしてあります。

## 使い方
```
cd tools/seed
npm install
node seed_master_questions.mjs --key <開発用キーの場所>          # ドライラン
node seed_master_questions.mjs --key <開発用キーの場所> --apply  # 登録
```

- `master_questions.json` は本番と同じ400問(各ジャンル40問)です。
- 同じ文章の問題はスキップされるので、何度実行しても二重登録になりません。
- キー(`*-firebase-adminsdk-*.json`)は `.gitignore` で除外しています。リポジトリの外に置くのが安全です。
