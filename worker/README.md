# 啟用 AI 肌膚分析

網站使用 GitHub Pages，分析 API 使用 Cloudflare Workers。啟用前需要 Cloudflare 帳戶，以及可呼叫 OpenAI Responses API 的專案金鑰。從網站專案根目錄執行以下指令。

```sh
npx wrangler login
npx wrangler secret put OPENAI_API_KEY --config worker/wrangler.toml
npx wrangler deploy --config worker/wrangler.toml
```

把部署指令輸出的 HTTPS 網址填入 `skin-config.js` 的 `skinAnalysisUrl`，再更新 GitHub Pages。若網站遷移至自訂網域，也要更新 `worker/wrangler.toml` 的 `SITE_ORIGIN`（只填協定和主機名稱）。上線後請用手機確認相機授權、拍照預覽和實際分析結果。

照片經瀏覽器縮小後才送出。程式未建立照片資料庫，OpenAI 請求設定 `store: false`，供應商資料處理仍適用其 API 資料政策。Worker 不記錄照片內容。此端點供網站訪客使用，每個 IP 每分鐘最多五次請求，限流由 Cloudflare 各資料中心執行。請在 OpenAI 專案設定用量通知以監控費用。
