# 圣巴巴拉、文图拉和洛杉矶盆地

## 离线范围

南部地表从原有圣玛丽亚附近向东南延伸到洛杉矶和长滩。区域影像目标范围为项目局部坐标 (135000, 264000) 至 (445000, 482000)，向外取整到完整的影像瓦片。高程覆盖区西北角为 (125000, 259000)，网格间隔 187.5 米，局部高程网格间隔 31.25 至 62.5 米。高程放在已有海岸纹理的空闲区域，区域影像复用离开旧金山之后空闲的纹理槽。

| 区域 | 每像素地面采样间距 |
|---|---:|
| 南加州区域影像 | 约 126 米 |
| 文图拉和洛杉矶盆地 | 约 32 米 |
| 圣巴巴拉 | 约 16 米 |
| 好莱坞山、长滩港 | 约 8 米 |
| 洛杉矶市中心 | 约 4 米 |
| 格里菲斯天文台、好莱坞标志所在山坡 | 约 2 米 |

主影像 422 张瓦片，山坡近景另有 32 张瓦片。与原有加州海岸地图渐变衔接。所有数据随网页离线分发。区域和近景按视距加载。

## 建筑与模型

新增 175,385 条候选建筑记录，其中洛杉矶 141,559 条，圣巴巴拉 5,098 条，文图拉县和周边 28,728 条。模型会排除跑道保护区、部分水域和重点地标重叠处，按距离抽稀。普通建筑的占地按外墙方向拟合，缺失的高度由游戏估算。

31 座市中心高楼单独建模，威尔希尔大厦使用玻璃塔冠、弧形顶帆和尖塔，美国银行大厦使用圆柱塔身与逐层收窄的屋顶。另有格里菲斯天文台、好莱坞标志、道奇球场、港口吊机和部分街区的道路与行道树。路网取样 16,983 条，主干道按地图中心线绘制，宽度为估计值。楼体、外立面、球场、天文台和山顶字牌都是按地图位置作的几何近似，近看仍有缺失、错位和重复细节。

## 来源与署名

- 影像来自[美国国家地图 USGS Imagery Only](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer)，署名为 USDA, USGS The National Map: Orthoimagery. Data refreshed June, 2024.v1.2. 服务按尺度组合航空、Blue Marble 和 Landsat 影像，下载日期与实际拍摄日期不同。
- 高程来自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)。美国高程资料由美国地质调查局提供，海底地形资料由美国国家海洋和大气管理局提供，详见 [SOURCES.md](SOURCES.md)。
- 地图 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。原始数据为 BBBike 的[洛杉矶](https://download.bbbike.org/osm/bbbike/LosAngeles/)和[圣巴巴拉](https://download.bbbike.org/osm/bbbike/SantaBarbara/)切片。衍生数据库 data/angeles-urban.bin、data/angeles-streets.bin 和 data/angeles-towers.json 沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
- 文图拉及外围建筑来自 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)，采用 [CDLA Permissive 2.0](data/city-CDLA-Permissive-2.0.txt)。衍生数据单独存储于 data/angeles-county.bin，原始分块见 [来源清单](data/angeles-sources.json)。
- 地理数据取得于 2026 年 12 月 27 日。机场和水域的资料来源见 [SOURCES.md](SOURCES.md)。

## 重建

普通离线构建直接使用 data 目录。重新获取地图时沿用 [CITY.md](CITY.md) 所述依赖，先生成建筑，再生成路网。

```sh
python scripts/angeles-relief.py
python scripts/angeles-photos.py
python scripts/angeles-close.py
python scripts/angeles-buildings.py
python scripts/angeles-streets.py
npm test
npm run build
```

高程使用小端 Int16 按行差分，宽 2052、高 2916，每行首列为绝对海拔米数。图层位置见 data/angeles-grids.json。建筑按四公里网格编码，坐标原点 (180000, 280000)。上游数据会更新，重建后需重新检查地形、重叠区域和跑道净空。
