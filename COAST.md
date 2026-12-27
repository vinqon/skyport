# 蒙特雷以南的加州海岸

## 覆盖和精度

从蒙特雷沿大苏尔海岸向南，经过圣西米恩、莫罗湾和圣路易斯奥比斯波，延伸到圣玛丽亚以南。影像目标范围从 (10000, 98000) 到 (218000, 340000)，按完整地图瓦片向外取整。海岸底图和局部细节图随飞行位置在本地加载，复用湾区远景的两个图层。363 张原始影像瓦片共分六组。

| 地区 | 地面影像采样间隔 | 高程网格间隔 |
| --- | ---: | ---: |
| 海岸走廊 | 约 123 米 | 156.25 米 |
| 大苏尔与莫罗湾 | 约 15 米 | 31.25 米 |
| 圣路易斯奥比斯波、圣玛丽亚 | 约 15 米 | 62.5 米 |
| 莫罗岩及港口 | 约 3.9 米 | 岩体区域约 4.69 米，外围 31.25 米 |
| 比克斯比溪大桥 | 约 1.9 米 | 9.375 米 |

局部网格与区域网格平滑衔接，圣卢西亚山地和圣西米恩分别采用 87.5 米和 62.5 米网格。高程覆盖约 220 × 250 公里。物理与绘制共用高程源，近处渲染网格按视距采样，无法表现悬垂峭壁和所有小型岩礁。

新增 47,466 条候选建筑记录，着陆区与水域会进一步筛除。桥面轴线取自开放街图，桥幅、拱肋、支柱、路缘和栏杆按游戏比例近似。比克斯比溪桥和洛基溪桥用分段碰撞体保留桥下空间。海岸一号公路近景使用测绘中心线。莫罗岩采用高程、航空影像和程序化岩石纹理，港区包含栈桥、电厂烟囱与小艇。简化的市区街网、教堂、行道树和码头设施用于辨认位置。堤岸与水面低空近看仍有误差。

海岸水陆数据沿用美国人口普查局 2025 年县界和水域多边形。用 `scripts/hydrology.py` 生成 data/pacific-distance.bin，记录岸线两侧的近似距离，按 `128 + 4 × 符号 × 距离的平方根` 量化成一个字节，距离单位是米。比克斯比桥一带约 7 米一格，莫罗岩附近 14 米一格。游戏共用这套数据判断撞水、放置岸边白浪。浪花、潮水、海水深浅颜色和水位都是模拟效果。岸线上有局部台阶，桥头接缝与崖壁仍有简化。

## 来源

- 影像来自[美国国家地图 USGS Imagery Only](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer)。署名为 USDA, USGS The National Map: Orthoimagery. Data refreshed June, 2024.v1.2. 官方服务按尺度组合航空、Blue Marble 和 Landsat 影像，拍摄年份与季节因瓦片而异。
- 高程取自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)，美国高程资料来自美国地质调查局，海底地形资料来自美国国家海洋和大气管理局。署名详见 [SOURCES.md](SOURCES.md)。
- 建筑轮廓来自 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)，采用 [CDLA Permissive 2.0](data/city-CDLA-Permissive-2.0.txt)，六个分块的原始来源见 [coast-sources.json](data/coast-sources.json)。
- 地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。从[地图接口](https://api.openstreetmap.org/api/0.6/capabilities)提取四处局部街区与桥梁、栈桥、烟囱和教堂位置。data/coast-landmarks.json 按 [开放数据库许可 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。
- 下载日期为 2026 年 12 月 27 日。机场、水域资料见 [SOURCES.md](SOURCES.md)。

## 开发

普通离线构建直接读取 data 文件。更新地理数据时沿用 [CITY.md](CITY.md) 的依赖，在仓库根目录运行下列命令。

```sh
python scripts/coast-relief.py
python scripts/coast-photos.py
python scripts/coast-buildings.py
python scripts/coast-osm.py
npm test
npm run build
```

data/coast-relief.bin 每行宽 1538，共 3892 行，按小端 16 位有符号整数编码。首列为绝对海拔米数，之后为相对前一格的差值。图块范围和采样步长见 data/coast-grids.json。影像范围见 data/coast-imagery.json。建筑轮廓使用与内华达山脉相同的四公里网格编码，原点为 (30000, 120000)。
