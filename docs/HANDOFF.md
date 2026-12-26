# Othello（黑白棋）專案交接現況

> 最後更新：2026-12-26｜現行版本：`v003`｜授權：`MIT`
> 正式站：https://peterkuo.github.io/othello/
> 閱讀順序：`AGENTS.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md` → `../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md`

## 目前狀態

- **已完成（`v003` 依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕）**：
  - **防手滑確認（R099）**：`#newGameBtn` 於進行中對局（`moveNumber >= 2 && !over`）改為兩段式防誤觸（首擊轉紅高亮顯示「確定重開？」並以 Top Layer `#appToast` 輕提示，2.8 秒內再點才重開；未滿 2 手或已終局直接一鍵重開）。
  - **修正對 AI 悔棋陷阱**：`mode === 'ai'` 正常對局按 `#undoBtn` 預設連退回玩家自己回合（退掉 AI 回手＋玩家該手）且不鎖死 `reviewPaused`，避免誤幫電腦下子；僅主動點 `#moveLog` 覆盤或 `#redoBtn` 時進入覆盤暫停。
  - **手機首屏 80/20 減法與排版修正**：將 `#evalBtn` 併入 `.move-slot`、`#evalSpeedSelect` 改為開啟評估後才展開，手機 `#playBar` 從 3 列縮為 2 列（高 `95px`）；開局第 0 手自動收合空 `#moveLog`；直式改以 `flex-direction: column` 確保隱藏元件時棋盤自動填滿且操作列不拉伸；移除 `#modesDialog` 重複的 `#modesThemeSelect`；洗淨 18 語系 `soloAiDesc` 的工程術語「Bitboard」並補齊 3 個新翻譯鍵（每語系 190 鍵）。
  - **傳播與細節補完**：`exportBoardPng()` 底部副標補印對戰模式／AI 等級、終局淨勝子數與網址；終局時於狀態列右側顯示 `≥44px` 的「分享戰績」（`#shareResultBtn`）膠囊；補齊 `.mini-pill`、`#pvpConsentBanner`、`#studyBar` 膠囊觸控高度（R100）；`#roomInput` 支援 `Enter` 加入；`startFromSetup()` 尊重原模式（`local`/`ai`）；`#studyTakeoverBtn` 保留用戶原 `aiLevel`；補上 8×8 棋格方向鍵／Enter 鍵盤操作。
  - 未改動 `engine.js`／`ai.js`／`pvp.js` 核心演算法；已重建單檔 `offline.html`（`v003`）。
- **已完成（`v002` R2 規範升級與 UI 打磨）**：
  - 升級四層 `docs/KNOWLEDGE.md`（對齊 `webapp-kit` `d6540e5`，≤ 150 行）。
  - 防禦性前端：`othello.prefs`（`schemaVersion: 1`）統一安全讀寫包裝、舊鍵無痛遷移與損毀 JSON 安全降級；全域 `error` / `unhandledrejection` 逃生提示列（`#errorBanner`，提供重設設定與 `history.go(0)` 重新載入，不觸發 `offline.html` `location.reload` 限制）；零外部執行期 CDN 依賴。
  - R053 分享強化：保留右上角獨立彎箭頭 `#quickShareBtn`（符合棋類憲法），於 `#shareDialog` 頂端新增 `#shareNativeBtn`（優先呼叫 `navigator.share`，`AbortError` 靜默返回，不支援時複製乾淨網址並顯示 1.8s 不擠動版面 `#appToast`；同時修正 `exportBoardPng` 取消分享誤觸下載的問題）。
  - UI／無障礙與微互動打磨：補齊 OG meta（`og:type` / `og:title` / `og:description`）；對齊 CSS Design Tokens（`--radius: 12px`、`--tap-min: 44px`），主要按鈕全面達 `≥ 44×44px`（桌機右側欄擴至 `19rem`）；`--muted` 微調至 `#5f584e`（對 `--btn` 對比 5.43:1，達 WCAG AA）；支援 `@media (prefers-reduced-motion: reduce)`、hover/active 觸覺微互動、`?` 開說明、`Esc` 關彈窗／錯誤列與彈窗點擊遮罩關閉；18 語系補齊 5 個新翻譯鍵（每語系 187 鍵）。
  - 封存舊版：已透過 `tools/history.mjs` 封存 `v001`（`5c3658f`）至 `history/v001.html` 與 `history/index.json`。
  - GitHub Actions CI：新增 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（內聯白名單正則）。
- **既有核心功能**：8×8 黑白棋完整規則、雙 32-bit Bitboard 純 JS AI（L1–L6、含 `≤14` 空殘局精確解與 `opponentLevel` 預期勝率）、14 局名局／殘局打譜（`classics.js`）、擺殘局編輯器、4 套護眼主題、18 語系、WebRTC 雙人對戰＋觀戰、獨立分享／QR 視窗與單檔 `offline.html`。

## 驗收狀態（`v003`）

- `node --test tools/verify.mjs tests/othello.test.mjs`：**31 / 31 PASS**（含 18 語系 190 鍵完整性與 `v003` 單檔離線一致性）。
- `node ../webapp-kit/tools/stability-lint.mjs othello`：**PASS**（0 error, 0 warn）。
- `node ../webapp-kit/tools/stability-smoke.mjs othello`：**PASS**（5/5 gates）。
- 針對性無頭 Edge CDP 功能驗收（手機 `390×844`）：**7 / 7 PASS**（0 手隱藏 `#moveLog` 與 `#evalSlot`、`#playBar` 95px 兩列、對 AI 悔棋退回玩家回合、進行中重開兩段式確認、名局接手保留難度、雙人擺殘局回雙人、0 runtime error、0px 水平溢位）。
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
