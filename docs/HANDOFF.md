# Othello（黑白棋）專案交接現況

> 最後更新：2026-12-25｜現行版本：`v001`｜授權：`MIT`
> 正式站：https://peterkuo.github.io/othello/
> 閱讀順序：`AGENTS.md` → `docs/HANDOFF.md` → `docs/KNOWLEDGE.md` → `../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md`

## 目前狀態

- **已完成**：8×8 黑白棋完整規則、雙 32-bit Bitboard 純 JS AI（L1–L6、含 `≤14` 空殘局精確解與依 `opponentLevel` 動態換算預期勝率）、14 局名局／殘局打譜（`classics.js`）、擺殘局編輯器、4 套護眼主題、18 語系、WebRTC 雙人對戰＋觀戰、獨立分享／QR 視窗與單檔 `offline.html`。
- **驗收狀態**：6 道稽核全通過（詳見 `AUDIT_REPORT.md`）；`verify.mjs`＋`othello.test.mjs` 全綠燈。

## 常用指令

```powershell
# 建置單檔離線版與驗證
node tools/offline.mjs
node --test tools/verify.mjs tests/othello.test.mjs

# 6 道稽核與 L1–L6 分級校準
node tools/audit-othello.mjs
node tools/audit-mutation.mjs
node tools/calibrate-levels.mjs

# 本機／區網預覽（預設 http://127.0.0.1:4173/）
node tools/preview.mjs
node tools/preview.mjs --lan <LAN_IP>
```

## 已知限制

- 純 JS 精確殘局求解上限為 **14 空**；若需 20+ 空世界冠軍級深度與神經網路評估，請導向獨立姊妹專案 `othello-master`（GPL-3.0-or-later）。
- WebRTC P2P 採公開免費信令／STUN，對稱式 NAT 網路環境可能需要改用本機雙人或換網。

## 下一步

1. GitHub Pages 上線後確認實機手機／平板（iOS Safari、Android Chrome）主畫面安裝與斷網重開。
2. 確認 GoatCounter `/othello/` 正式站收件，並於 `webApps` 公開目錄同步登錄。
3. 後續若調整共用 UI 或 `ai.js`，記得至 `../othello-master` 執行 `node tools/sync-ui.mjs` 單向同步。
