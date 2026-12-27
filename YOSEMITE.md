# 优胜美地与中央谷地

## 覆盖范围

连续地表从莫德斯托、默塞德延伸到弗雷斯诺和优胜美地。区域影像目标范围以游戏中的米制坐标表示，西北角为 (100000, -60000)，东南角为 (295000, 145000)，边界向外对齐到完整的影像瓦片。在旧地图边缘做渐变衔接。六组实际地图瓦片随离线网页分发，飞行时按位置加载。纹理与旧金山地标图层共用绘制槽，避免增加显卡所需的纹理单元数量。

| 范围 | 来源级别 | 每像素约合 |
|---|---:|---:|
| 中央谷地及山地接合区 | 10 | 120 米 |
| 默塞德 | 12 | 30 米 |
| 优胜美地、弗雷斯诺 | 13 | 15 米 |
| 优胜美地谷核心 | 14 | 7.5 米 |
| 弗雷斯诺市中心 | 16 | 1.9 米 |

山脉基础高程覆盖 216 公里见方，采样间隔为 140.625 米。优胜美地高地、弗雷斯诺和默塞德的局部网格间隔为 62.5 米。峡谷部分采用间隔 18.75 米的高程数据。绘制时会根据视距抽稀，极陡的岩壁仍可见折面，也不能模拟悬空的巨石。树冠覆盖程度从航空影像颜色估计，林木、积雪和花岗岩纹理按程序渲染。两段瀑布的路径参考开放街图中的溪流，外观和流量为视觉近似，不代表实际季节水量。

本区新增 73,711 条候选建筑轮廓，包含中央谷地的农场和城镇。绘制与建立碰撞体时排除机场、场馆和水域。普通建筑采用简化矩形，缺失的高度按面积估算。弗雷斯诺市中心另有 35 条较高建筑的地图记录与 627 条街道，以及按地图估计形状、位置的棒球场。

## 数据来源与署名

- 影像来自 [美国国家地图 USGS Imagery Only](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer)。署名为 USDA, USGS The National Map: Orthoimagery. Data refreshed June, 2024.v1.2. 官方服务根据尺度组合航空、Blue Marble 和 Landsat 数据，不同瓦片的拍摄日期和季节可能不同。
- 地形来自 [Mapzen 公开地形切片](https://registry.opendata.aws/terrain-tiles/)，美国高程资料来自美国地质调查局。完整署名见 [SOURCES.md](SOURCES.md)。
- 建筑数据来自 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)，许可为 [CDLA Permissive 2.0](data/city-CDLA-Permissive-2.0.txt)。六个数据分块的详细来源见 [yosemite-sources.json](data/yosemite-sources.json)。
- 地图 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。从[开放街图接口](https://api.openstreetmap.org/api/0.6/capabilities)读取三处地标区。衍生数据 data/yosemite-landmarks.json 以 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。
- 上述数据下载于 2026 年 12 月 27 日。水陆边界和机场资料见 [SOURCES.md](SOURCES.md)。

## 开发

常规离线构建只需要代码与 data 目录。更新原始地图时使用 [CITY.md](CITY.md) 所述的依赖和同一组下载工具。

```sh
python scripts/yosemite-relief.py
python scripts/yosemite-photos.py
python scripts/yosemite-canopy.py
python scripts/yosemite-buildings.py
python scripts/yosemite-osm.py
npm test
npm run build
```

影像、地形范围分别见 data/yosemite-imagery.json、data/yosemite-grids.json。高程以小端有符号 16 位整数存储，每行宽 1538 个数，首列为绝对海拔米数，其余依次为相对前一格的高差。城市建筑采用和 [SIERRA.md](SIERRA.md) 相同的四公里网格编码。
