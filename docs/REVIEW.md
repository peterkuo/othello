# 產品評審團審查意見：`othello`

> 修繕進度：已於 v003 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**82 / 100**（🟡 75-89 堪用待打磨）｜美學 86 · 介面合理性 76 · 極簡 77 · 傳播 79 · 護城河 89
> 一句總評：內核是純 JS 棋力怪獸，但手機操作列偏肥、主頁重開鍵無防誤觸，對 AI 悔棋只退一手還會讓玩家不小心幫電腦下子。

---

## 1. 一句總評與五維短評

> **一句總評**：內核是純 JS 棋力怪獸與嚴謹工程典範，但手機首屏控制列偏肥、主頁誤觸重開沒上鎖，加上「對 AI 悔棋只退一手」的 UX 陷阱，讓日常手感離真正的 90 分精品還差最後一哩打磨。

| 評審維度 | 分數 | 一句短評 |
| --- | :---: | --- |
| 🎨 美學與視覺 | **86** | 無印感暖紙配深綠棋盤極耐看，4 套護眼主題與 WCAG AA 對比紮實；僅空盤 `#moveLog` 佔位與 PNG 戰報圖卡略顯素雅。 |
| 🖐️ 互動與介面合理性 | **76** | 桌機雙欄穩固、防呆 Toast 與逃生列貼心；但 `#newGameBtn` 零確認秒刪整盤、對 AI 悔棋只退 1 手反讓玩家幫電腦下子，且缺少鍵盤操縱。 |
| ✂️ 80/20 極簡減法 | **77** | 首屏 1 秒可用無教學牆；但手機 `#playBar` 疊成三列、8 個 `<select>` 重複出現主題與輔助設定，還有工程術語殘留。 |
| 🚀 病毒傳播與分享力 | **79** | R053 原生分享、`?pos=` 與 QR 機制完整；唯獨「終局贏棋瞬間」缺乏結算炫耀引導，PNG 圖片也漏印擊敗的 AI 等級。 |
| 💎 差異化護城河 | **89** | 零外部依賴純 JS 雙 32-bit Bitboard（14 空精確解）＋L6 即時盤面評估＋14 局經典打譜＋免伺服器 WebRTC 觀戰，輕量級王者級別。 |
| **綜合總分** | **82** | **🟡 75–89 堪用待打磨（工程與演算法頂尖，介面減法與手滑防呆補齊即衝精品）** |

---

## 2. 七問直擊

### 賣點是什麼？誰在什麼情境下最受益？
- **核心賣點**：一款「零安裝、全離線、MIT 開源」卻內建準大師級純 JS AI（14 空精確殘局求解＋L6 勝率／子差透視）與 14 局定石打譜的 8×8 黑白棋工具。
- **最受益對象與情境**：
  1. **通勤／離線想認真練棋的玩家**：打開即下，開 `◎ 評估` 立刻看懂哪一手是惡手、殘局剩 14 空直接算透精確子差。
  2. **兩人面對面或遠端臨時對弈**：用 `#quickShareBtn` 或 QR 碼 5 秒開局，還能最多 8 人即時觀戰。
- **重疊與模糊處**：與同門重引擎姊妹版 `othello-master` 的定位邊界對一般玩家而言仍偏技術導向（純 JS 14 空 vs WASM 20+ 空）；對輕量版來說，最該被看見的差異化亮點其實是「**秒開、輕巧、看懂每一手的 L6 教練透視**」，目前這點在首屏文字層級上還不夠鮮明。

### 操作方式與介面配置合理、最佳化了嗎？
- **資訊動線（1→2→3）**：桌機雙欄（左棋盤、右控制欄 `19rem`）非常順眼；手機直式由上而下為「頂列 → 比數狀態 → 棋譜條 → 棋盤 → 操作列」，視線算清楚，但以下 **5 個具體互動缺陷** 嚴重拖累手感：
  1. **【高危手滑】`#newGameBtn` 在右下拇指熱區且零防誤觸（`app.js:740, 1479`）**：手機單手拿著時，`New game` 就緊鄰高頻的 `Modes`（`#menuBtn`），且按下 `startNewGame()` 直接執行 `OthelloEngine.createInitialState()`，**不問確認、也清空 `history`**。下到第 45 手想點 `Modes` 換主題或看設定，大拇指稍微偏左就整盤蒸發、無法按 Undo 救回。
  2. **【反直覺陷阱】對 AI 悔棋（`#undoBtn`）只退 1 手（`app.js:1456`）**：當玩家執黑剛下錯一步、AI 已經在 160ms 後回完白子時，玩家按 `Undo` 預期是「撤回我剛剛那手、輪到我重下」。但目前程式只 `undo` 一次（退掉 AI 的白子），並把 `reviewPaused` 設為 `true`；由於 `canHumanPlayNow()` 允許 `reviewPaused` 時點擊任何顏色，玩家如果沒注意到頂部出現小小的 `▶ Let AI move`（`#resumeAiBtn`），直接點棋盤就會**不小心幫 AI 下白棋**，對一般人極度困惑。
  3. **【觸控尺寸斷層】次要膠囊未達 44px**：雖然主按鈕已補到 `--tap-min: 44px`，但狀態列右側關鍵的 `#resumeAiBtn`（`▶ Let AI move`）、`#backToStudyBtn`（`.mini-pill`）只有 `min-height: 26px`；`#moveLog` 的 `.move-chip` 也是 `26px`；`#studyBar` 下排 `.study-pills .pill-btn` 為 `30px`；線上同意橫幅 `#pvpConsentBanner` 裡的 Accept/Decline 按鈕為 `30px`。手機點起來很容易點空或誤觸。
  4. **【狀態錯位小蟲】殘局編輯後無法回到本機雙人（`app.js:950`）**：從「本機雙人」進入 `#setupBar` 擺好殘局後按 `Start`（`#setupStartBtn`），程式碼寫死 `mode = 'ai'`，強迫變成人機對戰；另外在 `#studyBar` 點 `Play from here`（`#studyTakeoverBtn`）會靜默把 `#levelSelect` 改成 `6`（Grandmaster），原本玩 Lv.2 的用戶突然被世界級 AI 暴打卻不知道難度被偷改了。
  5. **【桌面鍵盤流缺席】**：`app.js` 僅綁定 `?` 開說明與 `Esc` 關錯誤列，64 個棋格 `<g role="gridcell">` 無法用方向鍵／`Enter` 落子；`#pvpDialog` 的房號輸入框 `#roomInput` 按 `Enter` 也不會觸發 `#joinRoomBtn`。
  - **線上 P2P 規範缺口**：如 `HANDOFF.md` 已誠實記錄，`pvp.js` 尚未實作 `TWO-PLAYER-GAME-SPEC.md` 要求的「線上雙人雙方同意制悔棋」。

### KISS 了嗎？最簡了嗎？
- **5 秒直覺度**：進場零遮罩、綠盤黑白子＋半透明合法步提示點，1 秒就能下出第一手。
- **違背 80/20 克制的具體點位**：
  1. **手機 `#playBar` 疊成 3 整列太厚重**：`.move-slot`（Undo / Redo / Swap）、`.eval-slot`（Evaluate + `#evalSpeedSelect`）、`.end-slot`（New game / Modes）在直式手機佔了約 `145px` 高度，硬生生壓縮棋盤可視面積。其中 `#evalSpeedSelect`（`Fast / Deep / Max`）屬於低頻調參，沒必要長駐在主操作列搶版面。
  2. **開局第 0 手 `#moveLog` 空佔空間**：一盤還沒開始，`#moveLog` 還是畫出一個 `32px` 高、帶邊框與 `No moves yet` 文字的膠囊槽，視覺上多一條無效橫槓。
  3. **頂列 `.top-controls` 塞太滿**：`#levelSelect`＋`#language`＋`#quickShareBtn`＋`#help` 同時擠在頂列，在 `390px` 寬度手機上容易造成 `.topbar` 折行。「語言切換」屬於設定一次就幾乎不再動的功能，應考慮收進「？」或縮減頂列寬度壓力。
  4. **DOM 出現 8 個 `<select>` 的選項重複**：`2P computer assist` 同時存在於 `#modesAssistSelect`、`#pvpLobbyAssistSelect`、`#pvpAssistSelect` 三處；`Board theme` 同時存在於 `#modesThemeSelect` 與 `#helpThemeSelect` 兩處。這讓 `Modes` 選單變成「模式＋存讀檔＋偏好設定」大雜燴。
  5. **工程師腔未洗淨**：`#modesDialog` 中 `Single-player vs AI` 副標寫 `"Play against the 6-level Bitboard AI with exact endgame solver"`——一般玩家根本不在乎什麼叫「Bitboard（位元棋盤）」，改寫成「從入門到大師 6 段棋力，終局 14 步內精確算勝敗」更有感；另外 `#studyBar` 一次塞進 5 顆回放鈕＋5 顆膠囊鈕＋狀態文字，在手機上視覺壓力偏高。

### 有達到預期的目標嗎？
- **對照 `README.md` 與 `HANDOFF.md`**：幾乎完全兌現，甚至超出預期。6 段位元棋盤 AI、14 空精確解、`opponentLevel` 勝率換算、14 局驗證經典打譜、擺殘局 URL/QR、4 套主題、WebRTC P2P＋8 人觀戰、R053 分享、18 語系、單檔離線 `offline.html`、`schemaVersion: 1` 與全自動驗證／變異測試全部實作到位且有數據佐證。
- **唯二落差**：(1) 線上 P2P 雙方同意悔棋尚未落地；(2) `v002` 雖補了 `og:meta` 與分享彈窗，但實戰勝利後的傳播體驗仍缺臨門一腳。

### 有更好的做法嗎？
- **把「手滑保護」與「對局末段的爽感回饋」補齊**：
  1. 手機 `#playBar` 精簡為 **2 列**：第 1 列放「棋局微調」（Undo / Redo / Swap / Evaluate），第 2 列放「開局／切換」（New game / Modes）；把 `Fast / Deep / Max` 移進「？」或長按/右鍵，主畫面的評估開關直接一鍵觸發。
  2. 對局結束（`cur.over`）時，在 `#status-stack` 或棋盤上方浮出輕量、不遮盤面的**結算卡片條**（顯示淨勝子數如 `黑勝 +12 · 擊敗 Lv.4`＋一鍵「再來一盤」與「炫耀戰績圖片」），將玩家破關時的成就感直接轉化為 R053 分享。

---

## 3. 六大評審犀利點評

- **🎨 美學與視覺總監**：`#f4f1e8` 暖紙配 `#38574a` 深森綠、4 套低刺激盤面與無數字跳動的 `tabular-nums` 做得極有氣質；可惜手機開局第 0 手空蕩蕩的 `#moveLog` 橫條像條沒畫完的分隔線，且 `exportBoardPng()` 產出的分享圖過於陽春，缺了「打贏哪一級 AI」的徽章感。
- **🖐️ 互動與介面合理性審查員**：把沒確認的 `#newGameBtn` 直接擺在手機右下拇指區是最大敗筆，誤觸等於整局報銷；對 AI 按 `#undoBtn` 只退 1 手更是隱性陷阱，點錯位置還會幫電腦下子，務必改為預設連退兩手（回到玩家自己那一手）。
- **✂️ 80/20 減法極簡師**：一顆評估按鈕旁邊還要配一個常駐的 `Fast/Deep/Max` 下拉，頂列又把 18 語系下拉永遠掛著，全頁還重複塞了 3 份輔助下拉與 2 份主題下拉——這不是 80/20，這是把工程選項攤在陽光下曬。
- **🚀 病毒傳播與分享顧問**：你們把分享彈窗、原生 `navigator.share`、QR 與 PNG+URL 匯出都做對了，但忘記最關鍵的「**什麼時候人最想分享**」！贏過 Lv.5/Lv.6 或猜對名局關鍵手時沒有任何輕量結算分享按鈕，分享圖也沒寫對手等級，等於把高光時刻靜悄悄關掉。
- **😈 魔鬼代言人**：號稱「手機也順手」，結果點開名局打譜 `#studyBar`，下面一次蹦出 10 顆大小不一的按鈕跟膠囊；按 `Play from here` 還會不聲不響把你從 Lv.2 丟去跟 Lv.6 大師單挑——這不是貼心，這是給新手挖坑。
- **🎯 領域／目標族群專家**：純 JS 做到 >1.15M NPS、14 空精確解加經典定石與 `opponentLevel` 勝率換算，黑白棋老手會感動到想捐錢；只要把「盤面空白時的評估解說」講白話一點（別再提 Bitboard），這就是市面上體驗最好的純網頁黑白棋。
- **⚡ 評審衝突點標註**：**極簡師 vs. 領域專家** 在 `#evalSpeedSelect`（`Fast/Deep/Max`）與 `#language` 的去留上意見分歧——極簡師主張兩者都該收進「？」以讓手機 `#playBar` 縮回 2 列；領域專家則認為棋手在殘局 15 空附近會想即時切 `Max`（1800ms）看深算結果。**建議折衷**：主列只留一顆 `◎ 評估` 鍵，點擊開啟評估後才在棋譜列／狀態旁浮現精巧的 `深/極速` 切換膠囊（未開評估時完全不佔位），兼顧極簡與專業。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

1. **【P0 防手滑＋修悔棋陷阱】`#newGameBtn` 加「雙擊確認／保護」＋對 AI 悔棋改為退回自己回合**
   - **位置與現況**：`app.js` `startNewGame()`（#newGameBtn）直接重開毫無確認；`#undoBtn` 在 `mode === 'ai'` 時只呼叫一次 `OthelloEngine.undo(state)` 並開啟 `reviewPaused`。
   - **怎麼改**：
     - 當 `state.moveNumber >= 2 && !state.over` 時，點擊 `#newGameBtn` 改為兩段式防誤觸（例如按鈕先變為「確定重開？」並高亮 2.5 秒，再點才重開；或重開前將舊局暫存為可恢復快照 / 彈出輕量確認），徹底消滅大拇指誤觸悲劇。
     - 在 `mode === 'ai'` 且輪到玩家時按 `#undoBtn`，預設**連續回退至上一個「輪到玩家」的狀態**（退掉 AI 的回手＋玩家自己那一手），且不鎖死 `reviewPaused`；只有當玩家主動點擊 `#moveLog` 歷史手數時才進入「覆盤暫停＋顯示 `▶ Let AI move`」。
   - **改完多爽**：單手通勤隨意按悔棋、切選單，再也不會整盤蒸發或莫名幫電腦下子。

2. **【P1 減法瘦身】手機 `#playBar` 縮為 2 列＋開局隱藏空 `#moveLog`＋清除重複下拉與工程術語**
   - **位置與現況**：`index.html` `#playBar` 在手機疊成 3 列；`#moveLog` 在 0 手時也佔 `32px` 空間；`Board theme` 重複在 `#modesThemeSelect` / `#helpThemeSelect`；`Modes` 描述出現 `"Bitboard AI"`；`#studyTakeoverBtn` 偷改 `aiLevel = 6`。
   - **怎麼改**：
     - 評估未開啟時隱藏 `#evalSpeedSelect`（或收進「？」Preferences），讓 `#playBar` 在手機直接收斂成「Row 1：Undo / Redo / Swap / Evaluate」＋「Row 2：New game / Modes」，為棋盤多釋放近 `50px` 高度。
     - `timeline.length <= 1` 時隱藏 `#moveLog`（或只在有第 1 手後展開）。
     - `Board theme` 統一保留於 `#helpDialog`（或只放 `#modesDialog` 擇一），移除 `#modesDialog` 中的「Bitboard」字樣改為「6 段棋力與 14 空終局精算」。
     - `#studyTakeoverBtn` 改為保留用戶當前的 `aiLevel`（或於狀態列明確顯示「已切換至 Lv.6 續戰」）。
   - **改完多爽**：手機主畫面一眼少掉 30% 雜訊，棋盤更大、主操作列更像無印良品而不是儀表板。

3. **【P2 補齊傳播與觸控細節】終局 PNG 戰報加上難度勳章＋補齊 `≥44px` 膠囊與 Enter 快捷鍵**
   - **位置與現況**：`app.js` `exportBoardPng()` 僅印出 `Othello  ● X : ○ Y`；`.mini-pill`（`#resumeAiBtn`）與 `.study-pills .pill-btn` 高度僅 `26px–30px`；`#roomInput` 不支援 Enter 送出；`startFromSetup()` 寫死轉回 `ai` 模式。
   - **怎麼改**：
     - `exportBoardPng()` 在底部副標補上對戰資訊（如 `vs Lv.5 Master · +14` 或 `Classic Study`）與乾淨網址文字，並在 `cur.over` 勝利時於 `#status-right` 浮出一個 `44px` 高的「分享戰績」主色膠囊。
     - 將 `#resumeAiBtn`、`#backToStudyBtn`、`#pvpConsentBanner` 按鈕放大至至少 `36–44px` 觸控區；`#roomInput` 補上 `Enter` 觸發加入房間；`startFromSetup()` 若來自 `local` 則保留雙人模式或提供二選一。
   - **改完多爽**：贏棋瞬間能帶著「幾級 AI＋幾子勝」的漂亮圖卡一鍵分享出去，小細節零卡頓。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

1. **雙 32-bit Bitboard 引擎＋`empty <= 14` 精確殘局求解＋`opponentLevel` 勝率換算**：這是整個專案最硬核的靈魂，純 JS 零依賴零 GC 還能跑出 >1.15M NPS 與 6 道稽核全過，千萬別為了輕量化去簡化這套演算法。
2. **「對齊 L6 棋力」的 `◎ 評估` 棋盤即時標註**：直接把勝率與精確終局子差（`勝+4 / 負2`）畫在合法格子上，對棋類學習極有幫助。
3. **極度克制的防禦性工程底座**：`othello.prefs`（`schemaVersion: 1`）安全降級、無 CDN 單檔離線、`history/` 儲存隔離、18 語系完整同步、以及「開局分享乾淨網址、殘局分享 `?pos=` 且絕不外洩 `?room=`」的分享隱私紀律——這些都是超水準的產品基本功。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> 建議下一輪針對 `othello`（`v003`）優先聚焦「**防手滑與減法打磨**」，不更動 `engine.js`／`ai.js` 核心演算法，討論確認後依下列範圍施工：
> 1. **防誤觸與悔棋體驗修正**：為 `#newGameBtn` 加上局中（`moveNumber >= 2 && !over`）兩段式確認防誤觸；將 `mode === 'ai'` 下按 `#undoBtn` 改為預設回退到上一個玩家回合（僅點擊 `#moveLog` 時才進入 `reviewPaused`）。
> 2. **手機首屏 80/20 減法**：開局 0 手時收合空 `#moveLog`；評估未開啟時收起 `#evalSpeedSelect`（或併入選單），將手機 `#playBar` 從 3 列精簡為 2 列；移除重複的 `Board theme` 下拉並將 `Modes` 中的「Bitboard」改為白話棋力說明。
> 3. **細節補完與傳播增強**：把 `.mini-pill` 與同意列按鈕觸控高度升至 `≥ 38–44px`；`#roomInput` 支援 Enter 加入；`startFromSetup()` 尊重原模式（`local`/`ai`）；`#studyTakeoverBtn` 保留原難度或明確提示；並在 `exportBoardPng()` 圖卡補上對戰模式／AI 等級與淨勝子數，於終局時引導玩家分享。
> （註：線上 P2P 雙方同意悔棋協議則維持單獨排期處理，避免污染現行輕量版節奏。）
