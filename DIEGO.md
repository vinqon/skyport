# 橙县与圣迭戈海岸

## 覆盖范围

地图从长滩附近沿加州南部海岸接入橙县、拉古纳海滩、欧申赛德、拉霍亚、圣迭戈湾和科罗纳多，延伸到美国一侧的边境地区。底图目标范围为项目局部坐标 (350000, 408000) 至 (526000, 560000)，边缘向外对齐至整张瓦片。南端受影像和美国境内数据覆盖范围限制。

本轮增加 7 组、421 张离线影像瓦片，运行时根据飞机所在区域加载，复用中央海岸离开视野后的纹理槽。

| 地区 | 地表影像每像素约合 | 高程网格间隔 |
| --- | ---: | ---: |
| 南海岸走廊 | 128 米 | 187.5 米 |
| 圣迭戈周边 | 32 米 | 31.25 米 |
| 橙县、拉古纳海滩 | 16 米 | 62.5 米 |
| 欧申赛德 | 16 米 | 75 米 |
| 圣迭戈湾 | 8 米 | 31.25 米 |
| 洛马角 | 8 米 | 25 米 |
| 拉霍亚 | 8 米 | 62.5 米 |

高程和碰撞共用地形源。在北岛平坦场区附近，原始高程数据有两簇孤立尖峰。构建脚本仅在该小片区检查偏离邻近中位数超过 32 米的格点，并以附近中位数替代异常值。机场范围另做地势整平。

## 城镇与地标

扩展区提取 163,312 条候选建筑记录。普通房屋按占地和距离抽稀，部分高度缺失时按面积估算。游戏过滤水面和跑道保护区，不会同时显示全部建筑。市中心及港湾局部另有 161 条较高建筑轮廓、1,709 条街道和 61 条码头轮廓或中心线记录。

科罗纳多大桥按地图提供的 63 个线路点生成曲线桥面、蓝色箱梁、桥墩、灯杆和车辆。道路宽度、高度曲线、桥梁净空与支撑间距为近似值。桥面按分段包围体检测撞击，桥下空隙不保证可飞行。港湾还包含圣迭戈会展中心、佩特科棒球场和中途岛号博物馆的简化外形。低飞时可能看到水面与图像交界、楼房和道路之间的偏差。本游戏不用于真实飞行。

## 来源与署名

- 影像来自[美国国家地图 USGS Imagery Only](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer)。署名为 USDA, USGS The National Map: Orthoimagery. Data refreshed June, 2024.v1.2. 官方服务在不同尺度混合航空、Blue Marble 和 Landsat 资料，实际拍摄时间不一。
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 提供高程数据。美国陆地高程由美国地质调查局提供，海底资料来自美国国家海洋和大气管理局。完整的全球数据源署名见 [SOURCES.md](SOURCES.md)。
- 普通建筑轮廓来自 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)。四个美国分块的地址见 [数据清单](data/diego-sources.json)。提取数据为 data/diego-towns.bin，使用 [CDLA Permissive 2.0](data/city-CDLA-Permissive-2.0.txt) 许可。
- 地图 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。使用[开放街图接口](https://api.openstreetmap.org/api/0.6/capabilities)提取五个港湾和市中心局部区域的资料，衍生数据库 data/diego-survey.json 沿用 [开放数据库许可 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
- 地图数据下载于 2026 年 12 月 27 日。机场与水域边界资料见 [SOURCES.md](SOURCES.md)。

## 重建数据

常规离线构建直接读取 data 文件。更新地图时按 [CITY.md](CITY.md) 提供的依赖，在仓库根目录执行下列命令。

```sh
python scripts/diego-relief.py
python scripts/diego-photos.py
python scripts/diego-buildings.py
python scripts/diego-survey.py
npm test
npm run build
```

高程文件使用小端 Int16，宽 2052 高 1180。每行首列存绝对海拔米数，其余各列存储与前一列的差值。高程图块范围见 data/diego-grids.json，影像图块范围见 data/diego-imagery.json。普通建筑采用四公里网格编码，横纵坐标原点为 (360000, 390000)。
