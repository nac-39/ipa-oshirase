# IPA お知らせ Bot

Cloudflare Workers + KV で [IPA 応用情報 CBT (2026)](https://www.ipa.go.jp/shiken/2026/ap_koudo_sc-cbt.html) を約3時間ごとにチェックし、更新があればWebhookへ通知するシンプルなボットです。

## `src/index.ts` の内容
- `Env` インターフェースで KV (`STATE`) と通知先 Webhook (`NOTIFY_WEBHOOK`) を受け取る
- `TARGET_URL` で監視先を指定し、`STATE_KEY` で KV 上の保存キーを固定
- `hashContent` で HTML を SHA-256 にハッシュ化し、KV に保存されている前回値と比較
- 差分があれば `notify` で Webhook に `text` メッセージを POST
- 初回は KV にハッシュを記録するだけで通知しない
- `scheduled` ハンドラ: cron から実行（`ctx.waitUntil` で非同期処理）
- `fetch` ハンドラ: 手動実行・疎通確認用に結果文字列を返す

## Cloudflare へのデプロイ
1. 事前準備
   - Cloudflare アカウントを作成し、`npm install -g wrangler` 済みであること
   - `wrangler login` でブラウザ連携を済ませておく
2. KV 名前空間の作成（binding 名 `STATE`）
   ```bash
   wrangler kv:namespace create state --binding STATE
   # 出力された ID が `wrangler.toml` の [[kv_namespaces]] に入っていることを確認
   ```
3. Webhook URL をシークレットに登録
   ```bash
   wrangler secret put NOTIFY_WEBHOOK
   ```
4. デプロイ
   ```bash
   wrangler deploy
   ```
   `wrangler.toml` の cron 設定（`0 */3 * * *`）で 3 時間ごとに自動実行されます。

## ローカルテスト
```bash
wrangler dev
# http://127.0.0.1:8787/ を叩くとその場でチェックし、結果文字列を返します
```

## 設定調整
- チェック間隔を変える場合は `wrangler.toml` の `[triggers] crons` を編集 (例: 1時間おきは `0 * * * *`).
- 監視先を変える場合は `src/index.ts` の `TARGET_URL` を変更。
- 初回実行時は通知せずハッシュを初期化し、2回目以降の差分で通知する仕様です。

## よくあるハマりどころ
- macOS 等で `~/.wrangler/logs` への書き込み権限がなくエラーになる場合は、任意の書き込み可能パスを指定して実行  
  `WRANGLER_LOG_PATH=.wrangler-logs npx wrangler dev` や `WRANGLER_LOG_PATH=.wrangler-logs npx wrangler deploy`

## 想定コスト
- Cloudflare Workers (無料枠) + KV (無料枠) + Webhook (Slack/Discord 無料) で完結する構成です。
