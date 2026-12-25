# Othello（黑白棋）專案交接現況

> 最後更新：2026-12-25｜現行版本：`v002`｜授權：`MIT`
> 正式站：https://peterkuo.github.io/othello/
> 閱讀順序：`AGENTS.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md` → `../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md`

## 目前狀態

- **已完成（`v002` R2 規範升級與 UI 打磨）**：
  - 升級四層 `docs/KNOWLEDGE.md`（對齊 `webapp-kit` `d6540e5`，≤ 150 行）。
  - 防禦性前端：`othello.prefs`（`schemaVersion: 1`）統一安全讀寫包裝、舊鍵無痛遷移與損毀 JSON 安全降級；全域 `error` / `unhandledrejection` 逃生提示列（`#errorBanner`，提供重設設定與 `history.go(0)` 重新載入，不觸發 `offline.html` `location.reload` 限制）；零外部執行期 CDN 依賴。
  - R053 分享強化：保留右上角獨立彎箭頭 `#quickShareBtn`（符合棋類憲法），於 `#shareDialog` 頂端新增 `#shareNativeBtn`（優先呼叫 `navigator.share`，`AbortError` 靜默返回，不支援時複製乾淨網址並顯示 1.8s 不擠動版面 `#appToast`；同時修正 `exportBoardPng` 取消分享誤觸下載的問題）。
  - UI／無障礙與微互動打磨：補齊 OG meta（`og:type` / `og:title` / `og:description`）；對齊 CSS Design Tokens（`--radius: 12px`、`--tap-min: 44px`），主要按鈕全面達 `≥ 44×44px`（桌機右側欄擴至 `19rem`）；`--muted` 微調至 `#5f584e`（對 `--btn` 對比 5.43:1，達 WCAG AA）；支援 `@media (prefers-reduced-motion: reduce)`、hover/active 觸覺微互動、`?` 開說明、`Esc` 關彈窗／錯誤列與彈窗點擊遮罩關閉；18 語系補齊 5 個新翻譯鍵（每語系 187 鍵）。
  - 封存舊版：已透過 `tools/history.mjs` 封存 `v001`（`5c3658f`）至 `history/v001.html` 與 `history/index.json`。
  - GitHub Actions CI：新增 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（內聯白名單正則）。
- **既有核心功能**：8×8 黑白棋完整規則、雙 32-bit Bitboard 純 JS AI（L1–L6、含 `≤14` 空殘局精確解與 `opponentLevel` 預期勝率）、14 局名局／殘局打譜（`classics.js`）、擺殘局編輯器、4 套護眼主題、18 語系、WebRTC 雙人對戰＋觀戰、獨立分享／QR 視窗與單檔 `offline.html`。

## 驗收狀態（`v002`）

- `node --test tools/verify.mjs tests/othello.test.mjs`：**31 / 31 PASS**（含 `v001` 封存隔離、18 語系完整性與單檔離線一致性）。
- `node tools/audit-othello.mjs`：**PASS**（2,000 局差分、119,927 手、8,400 D4 對稱、AI 戰術 5/5、P2P 故障注入 10/10）。
- 無頭 Edge CDP 煙霧測試（桌面 `1280×800`＋手機 `390×844`＋`file://` `offline.html`）：**39 / 39 PASS**（0 console/pageerror/HTTP≥400、0px 水平溢位、主要按鍵全 ≥ 44×44px、核心對弈／評估／悔棋、R053 分享與 1.8s Toast 零版面偏移、QR `<svg>`、`?`/`Esc`、`history` 載入 `v001`、錯誤逃生列、`schemaVersion: 1` 重整還原與損毀 JSON 降級全過）。
- 未改動 `engine.js`／`ai.js`／`pvp.js`；6 道完整稽核紀錄維持見 `AUDIT_REPORT.md`。

## 常用指令

```powershell
# 編版預覽與單檔離線建置
node tools/prepare-preview.mjs
node tools/offline.mjs

# 靜態、單元與煙霧驗證
node --test tools/verify.mjs tests/othello.test.mjs
node tools/audit-othello.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs

# 本機／區網預覽（預設 http://127.0.0.1:4173/）
node tools/preview.mjs
node tools/preview.mjs --lan <LAN_IP>
```

## 已知限制與待辦

- 純 JS 精確殘局求解上限為 **14 空**；若需 20+ 空世界冠軍級深度與神經網路評估，請導向獨立姊妹專案 `othello-master`（GPL-3.0-or-later）。
- WebRTC P2P 採公開免費信令／STUN，對稱式 NAT 網路環境可能需要改用本機雙人或換網。
- 線上 P2P 尚未實作雙方同意制悔棋請求協議（目前僅電腦／本機雙人開放悔棋），列於 `docs/KNOWLEDGE.md` 待裁決區供後續評估。
- **未修改 `webApps` 公開清單**（依本輪協調流程留待協調者統一同步 `v002`）。

## 下一步

1. 由協調者統一同步 `webApps` 公開清單至 `v002`，並待 GitHub Pages 部署後核對線上 `v002`、`/history/v001.html` 與 CI 綠燈。
2. 實機抽驗手機／平板（iOS Safari、Android Chrome）主畫面安裝、系統分享選單與斷網重開。
3. 若後續調整共用 UI 或 `ai.js`，記得至 `../othello-master` 執行 `node tools/sync-ui.mjs` 單向同步。
