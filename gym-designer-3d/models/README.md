# models/ — 擬真模型槽

把 `.glb` 檔丟進本資料夾，在 `model-map.json` 登記 `"type": "檔名.glb"`，
重新整理頁面，該類器材就從內建幾何造型升級成擬真模型。

- 自動縮放貼合 footprint、底部貼地、依旋轉角轉向
- 缺檔 / 載入失敗 → 自動 fallback 內建造型，不會破圖
- 單件器材要用特定模型：在 layout JSON 該 item 加 `"model": "檔名.glb"`

## 模型哪裡來

| 來源 | 說明 |
|---|---|
| Poly Haven | CC0 完全免費免標註，polyhaven.com |
| Sketchfab | 大量免費 CC 模型，下載時看授權（多要標作者） |
| Open3dModel / TurboSquid 免費區 | 健身器材類多 |
| Meshy / Tripo | AI 圖生 3D，拍照片就能生，免費額度 |
| 本機 Hunyuan3D | 開源、無額度限制（RTX 5060 Ti 可跑） |

## 注意

- 只支援標準 glTF/GLB；**Draco 壓縮檔不支援**（載入會失敗、自動 fallback）
- 模型面數建議 < 50k tris/件，整場館才順
- 商用（給客戶看的正式資料）前確認每件模型的授權
