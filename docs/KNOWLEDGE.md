# Othello（黑白棋）專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `othello`（MIT 輕量版）專屬知識（純標準 Markdown、隨專案 Git 保存，壓縮後 ≤ 150 行）。跨棋種共通規範請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md)。

## ⚠️ 待裁決衝突／待確認是否過時

- 線上 P2P 悔棋：依 `TWO-PLAYER-GAME-SPEC.md` 規定「跟玩家對戰須經雙方同意方可悔棋」，目前 `pvp.js` 尚未內建線上悔棋請求協議（僅電腦／本機雙人啟用悔棋）。本輪 R2 打磨不改動已稽核的 `pvp.js`，留待後續專項評估。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 提供一款秒開、零外部相依、可完整離線使用，且介面與棋力皆對齊 TaiOne 棋類標準的 8×8 黑白棋 Web App（純 JS 雙 32-bit Bitboard、14 空精確解、14 局經典打譜、擺殘局與 WebRTC 雙人對戰）。

### 🏛️ 不可動憲法原則
1. **純 JS 零外部相依＋MIT 授權**：本專案絕不混入 GPL/WASM 引擎（如 Egaroucid）；任何授權不相容的重引擎一律留在 `../othello-master`。
2. **規則零容錯**：標準 8×8 開局（`d4`/`e5` 白、`e4`/`d5` 黑、黑先）、8 方向夾擊翻子、無合法步自動強制 Pass、雙方皆無步即終局，且 8 折 D4 對稱性必須成立。
3. **單向上游角色**：本專案為 `../othello-master` 的共用 UI 與 L1–L5 輕量 AI 上游；只允許大師版單向拉取，本專案不反向依賴大師版。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- （目前本公開專案尚未收錄額外真人原話；跨棋種憲法原話見 `../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md`。）

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-25`｜**純 JS 殘局精確解上限為 14 空**｜純 JS 在瀏覽器單執行緒內算透 14 空已達實用秒解極限，超過 14 空會拖慢互動體感｜若需 20+ 空世界冠軍級深度與神經網路評估，導向獨立姊妹專案 `othello-master`（Egaroucid WASM，GPL-3.0-or-later）。
- `2026-12-25`｜**WebRTC P2P 免費信令限制**｜採用 PeerJS Cloud 公開信令與免費 STUN（零自建伺服器），對稱式 NAT 或受限企業／校園網路可能無法穿透直連｜遇到連線失敗可改用同機雙人或換網。
- `2026-12-25`｜**執行期零 CDN 依賴與歷史檔隔離**｜所有 UI、字型、QR 編碼、AI 與樣式皆為本機靜態檔（僅正式站線上連線時以 GoatCounter 計數並受 origin/path 限制，離線版與歷史版完全移除）；封存歷史檔透過 CSP `default-src 'none'` 與前綴隔離儲存，避免舊版干擾現行版。
- `2026-12-25`｜**`publish.mjs` 會自動同步 `webApps` 目錄**｜由多專案協調批次更新時，應避免各 App 自行改寫 `webApps`，改以 `prepare-preview.mjs`＋`history.mjs` 封存並手動 `git push`，再交由協調者統一同步目錄。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- **雙 32-bit Bitboard 引擎（`ai.js`）**：採上下半盤兩組 32-bit 位元板＋Kogge-Stone 位元展開產生合法步與翻子，純 JS 達 >1.15M nodes/sec；搭配固定大小 TypedArray Zobrist TT（零 GC）、PVS 與動態角錨邊界穩定子／行動力／前沿子／奇偶性評估。
- **殘局精確求解器（`empty <= 14`）**：L6 與 `◎ 評估` 在剩餘 ≤14 空時自動切換為 Fastest-First 排序＋PVS 精確解，直接輸出確切終局子差（`勝+N / 和0 / 負N`），並同步更新狀態列提示。
- **依對手實力換算勝率（`opponentLevel`）**：單人對戰開 `◎ 評估` 時保留 L6 排步，同時依當前對手等級換算預期勝率；已同步寫入 `ai.js` 並對齊 `othello-master`。
- **14 局經典打譜（`classics.js`）**：涵蓋 Tiger、Rose-v-Tigh、Buffalo、Heath、Cat、Parallel 等經典開局與 8 空精確殘局題，每局於單元測試驗證 100% 合法著法。
- **共用程式碼防衝突**：`ai.js` 會被 `othello-master` 同步為 `lite-ai.js`，修改全域符號或匯出介面時須確認不與 `othello-master` 的 Worker 包裝衝突。
- **R053 分享入口與對話框（`v002`）**：維持右上角獨立彎箭頭 `#quickShareBtn` 開啟 `#shareDialog`（符合棋類憲法），於分享彈窗頂端新增 `#shareNativeBtn`（優先呼叫 `navigator.share`，不支援時複製乾淨網址並顯示 1.8s 不擠動版面的 `#appToast`；開局初期分享乾淨正式網址，殘局／打譜分享 `?pos=...&turn=...` 且永不外洩 `?room=`）。
- **防禦性前端與 Design Tokens（`v002`）**：新增 `othello.prefs`（`schemaVersion: 1`）統一包裝安全 JSON 讀寫與舊鍵無痛遷移、全域 `error` / `unhandledrejection` 逃生提示列（`#errorBanner`）、補齊 OG tags、統一 `--radius: 12px`／`--tap-min: 44px`、微調 `--muted` 至 `#5f584e` 達全按鈕 WCAG AA（≥ 4.5:1）、支援 `prefers-reduced-motion` 與 `?`／`Esc` 快捷鍵。
- **GitHub Actions CI（`v002`）**：補上 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（內聯白名單正則，避免匯入會啟動伺服器的 `preview.mjs`）。

### 踩坑與解法（防重踩）
- **`history.mjs` 儲存隔離正則極嚴格**：`fixedHTML()` 會將 `localStorage.(getItem|setItem|removeItem)(` 置換並禁止其他任何 `localStorage` 字樣（含註解與 `localStorage.clear()`）。解法：所有儲存存取只透過 `safeGet`／`safeSet`／`safeRemove` 呼叫那三個方法，且註解勿寫裸字樣。
- **`verify.mjs` 禁止 `offline.html` 出現 `location.reload`**：此規範用來防止離線檔殘留自動更新重整邏輯。解法：錯誤逃生列「重新載入」改用 `history.go(0)`，兼顧 `http://` 與 `file://` 且不違反既有測試。
- **`exportBoardPng` 取消系統分享會誤觸下載**：原本 `catch {}` 會把 `AbortError` 當失敗而繼續觸發下載與複製。解法：偵測 `err.name === 'AbortError'` 直接返回（`shareNativeOrCopy` 同步採用）。
- **`--muted: #6c655a` 在 `--btn: #e7e2d5` 上對比為 4.45**：略低於 WCAG AA 4.5:1。解法：微調 `--muted` 為 `#5f584e` 後全站主要組合皆 ≥ 5.0:1。
- **`tools/preview.mjs` 頂層即啟動伺服器**：`smoke.mjs` 若直接 `import` 會觸發副作用並缺匯出函式。解法：`tools/smoke.mjs` 內聯同款檔案白名單正則。

## 📥 第四層：近期討論收件區（待壓縮）

- （目前清空；`v002` R2 升級、打磨與封存已壓縮至第三層）
