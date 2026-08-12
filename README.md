# 場館設計工具

規劃訓練工作室平面配置的一組網頁工具。可以擺器材、量走道、看 3D 立體效果，
存成一份共用的配置檔在各工具之間互通。全部在瀏覽器裡跑，不需要安裝任何東西。

**線上使用**：https://vitaslime01-oss.github.io/gym-venue-designer/

## 工具

| 工具 | 路徑 | 說明 |
|------|------|------|
| 3D 場館設計工具 | `gym-designer-3d/` | 3D 場景中拖曳擺放器材、走道警示、小地圖、undo/redo、存讀 JSON |
| 3D 檢視器 v3 | `gym_3d_viewer_v3.html` | 唯讀 360° 環繞檢視，每種器材有專屬造型 |
| 2D 平面規劃器 v2.4 | `gym_layout_planner_v2_4.html` | 由上而下的平面編輯器，快速抓格局與坪數 |

## 資料

三個工具共用根目錄的 `gym-layout.json`。在 3D 工具按「下載 JSON」後覆蓋這個檔案，即同步到其他工具。

## 深色 / 淺色

入口頁與兩個 3D 工具都有主題切換鈕，選擇記在瀏覽器（`localStorage` 鍵 `gym3d_theme_v1`），三者共用同一份設定。預設深色。

調色盤的單一真相在 `gym-designer-3d/src/theme.mjs`；`gym_3d_viewer_v3.html` 因為要能用 `file://` 直接開啟（相對模組會被 CORS 擋），內嵌了一份副本，改色時兩邊要一起改。2D 平面規劃器 v2.4 未納入，維持原本深色外觀。

## 本機執行

3D 設計工具使用 ES modules，**不能用 `file://` 直接雙擊開啟**，需要一個本機 HTTP server：

```
python -m http.server 8323
```

然後開 http://localhost:8323/ 。或用 `gym-designer-3d/start.bat` 一鍵啟動。

其餘兩個單檔工具可直接雙擊開啟（3D 檢視器在 `file://` 下走內嵌快照，需手動「載入 JSON」同步）。

## 相依

three.js 已 vendor 在 `gym-designer-3d/vendor/`，完全離線可用，無需 npm install。

測試（在 `gym-designer-3d/` 底下跑；目錄形式的 `--test tests/` 在中文路徑上會 MODULE_NOT_FOUND，要用萬用字元）：

```
node --test "tests/*.test.mjs"
```
