# 内华达山脉与太浩湖

## 范围与精度

新增萨克拉门托以东、翻越内华达山脉到太浩湖和里诺的连续地表。山地影像目标范围约 220 公里见方，区域坐标从 (60000, -248000) 到 (280000, -28000)，实际取整至完整的地图瓦片。与旧金山湾区和中央谷地的原有底图重叠。游戏在离开旧金山附近时将远区影像放入原有纹理槽，局部影像只在接近对应区域时加载。所有数据均在本地游戏文件中。

| 图层 | 实际采样间距或内容 |
|---|---|
| 山脉高程 | 240 公里见方，156.25 米网格 |
| 太浩湖、里诺、唐纳与卡森 | 62.5 米网格 |
| 翡翠湾与湖泊西南侧 | 31.25 米网格 |
| 大区影像 | 约 120 米每像素 |
| 太浩湖全湖影像 | 约 30 米每像素 |
| 里诺与特拉基 | 约 15 米每像素 |
| 太浩湖北岸与南岸翡翠湾 | 约 7.5 米每像素 |

太浩湖由水域掩码确定湖岸，游戏湖面为海拔 1,897 米。湖岸颜色、波光、山峰夏季残雪、林间空隙和局部明暗由程序模拟。根据影像中植被色彩推算 96 米间距的林地分布，再按海拔、机场范围和水域筛选程序生成的针叶林。树木为视觉表现，未逐棵设置碰撞。

山城新增 **100,468 条候选建筑**，包括里诺、特拉基、湖岸和山麓城镇。按面积、建筑高度和所在位置抽稀，实际显示时再排除机场、重叠位置与水面。普通建筑按外墙方向拟合矩形，缺失的高度为估计值。里诺中心的道路与 64 条建筑轮廓另采用开放街图数据。城市和岛屿的碰撞按包围体近似。翡翠湾的小岛和岛上茶室用地图轮廓定位，崖石、树木及石墙均以简化几何体呈现。近景岛松使用分枝针簇，石面色带、苔藓、裂隙与树影由程序模拟。南岸图层由美国国家地图 80 张第 14 级影像瓦片拼成，覆盖翡翠湾、南太浩湖与周边。低空近看会有接缝和几何误差，远山按视距降低细节。

## 数据与署名

- 高程来自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)，美国高程数据来自美国地质调查局。数据供应方的完整署名见 [SOURCES.md](SOURCES.md)。渲染和物理查询共用同一组高程，机场范围另行整平。
- 地表影像来自[美国国家地图 USGS Imagery Only](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer)，署名为 USDA, USGS The National Map: Orthoimagery. Data refreshed June, 2024.v1.2. 官方服务按尺度组合航空、Landsat 与 Blue Marble 影像。实际拍摄日期和季节因瓦片而异。瓦片以原始编码保存。
- 建筑轮廓来自 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)，以 [CDLA Permissive 2.0](data/city-CDLA-Permissive-2.0.txt) 提供。数据独立存放于 data/sierra-towns.bin，八个分块的来源见 [sierra-sources.json](data/sierra-sources.json)。
- 地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。从[地图接口](https://api.openstreetmap.org/api/0.6/capabilities)取得翡翠湾、里诺中心两小片区域的地标和街道。data/sierra-landmarks.json 为提取后的数据库，沿用 [开放数据库许可 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
- 数据取得于 2026 年 12 月 27 日。水域边界和机场来源见 [SOURCES.md](SOURCES.md)。本游戏不提供真实飞行资料。

## 再生成

开发依赖沿用 [CITY.md](CITY.md)。正常构建直接使用 data 目录中的文件，无需下载。更新地图时从项目根目录依次执行以下命令。

```sh
python scripts/sierra-relief.py
python scripts/sierra-photos.py
python scripts/sierra-canopy.py
python scripts/sierra-buildings.py
python scripts/sierra-osm.py
npm test
npm run build
```

影像与地形范围见 data/sierra-imagery.json 和 data/sierra-grids.json。高程按行存储连续采样点间的米数差，第一列为绝对海拔，格式为小端有符号 16 位整数。建筑按四公里网格划分。上游数据更新后须重新检验山脉净空、机场、岸线和自动航线。
