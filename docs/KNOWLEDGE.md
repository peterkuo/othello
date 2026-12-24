# Othello（黑白棋）專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔僅記錄 **Othello 輕量版（MIT）專屬**的憲法、決策與踩坑；跨棋種共通規範請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md)。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🏛️ 第一層：憲法原則（不可動底線）

1. **純 JS 零外部相依＋MIT 授權**：本專案絕不混入 GPL/WASM 引擎（如 Egaroucid）；任何授權不相容的重引擎一律留在 `../othello-master`。
2. **規則零容錯**：標準 8×8 開局（`d4`/`e5` 白、`e4`/`d5` 黑、黑先）、8 方向夾擊翻子、無合法步自動強制 Pass、雙方皆無步即終局，且 8 折 D4 對稱性必須成立。
3. **單向上游角色**：本專案為 `../othello-master` 的共用 UI 與 L1–L5 輕量 AI 上游；只允許大師版單向拉取，本專案不反向依賴大師版。

## ⭐ 第二層：核心重點與現行決策

- **雙 32-bit Bitboard 引擎（`ai.js`）**：採上下半盤兩組 32-bit 位元板＋Kogge-Stone 位元展開產生合法步與翻子，純 JS 達 >1.15M nodes/sec；搭配固定大小 TypedArray Zobrist TT（零 GC）、PVS 與動態角錨邊界穩定子／行動力／前沿子／奇偶性評估。
- **殘局精確求解器（`empty <= 14`）**：L6 與 `◎ 評估` 在剩餘 ≤14 空時自動切換為 Fastest-First 排序＋PVS 精確解，直接輸出確切終局子差（`勝+N / 和0 / 負N`），並同步更新狀態列提示。
- **依對手實力換算勝率（`opponentLevel`）**：單人對戰開 `◎ 評估` 時保留 L6 排步，同時依當前對手等級換算預期勝率；已同步寫入 `ai.js` 並對齊 `othello-master`。
- **14 局經典打譜（`classics.js`）**：涵蓋 Tiger、Rose-v-Tigh、Buffalo、Heath、Cat、Parallel 等經典開局與 8 空精確殘局題，每局於單元測試驗證 100% 合法著法。
- **共用程式碼防衝突**：`ai.js` 會被 `othello-master` 同步為 `lite-ai.js`，修改全域符號或匯出介面時須確認不與 `othello-master` 的 Worker 包裝衝突。

## 📥 第三層：近期討論收件區（待壓縮）

（目前清空）
