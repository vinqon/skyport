# 湾区城市与地标

## 地图范围

本次使用[旧金山](https://download.bbbike.org/osm/bbbike/SanFrancisco/)和[圣何塞](https://download.bbbike.org/osm/bbbike/SanJose/)两份 BBBike 地区切片，保留共 **195,932 条建筑记录**。旧金山切片提供 85,178 条，圣何塞切片提供 110,754 条。游戏按距离显示建筑，过滤位于水面的记录，在重点地标所在位置改用单独制作的模型。

数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，取得于 2026 年 12 月 27 日。提取并简化的地理数据库在 data/city.bin，沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。圣何塞的楼群及路网覆盖南湾部分区域。东湾铺有航空影像，另有地形、机场跑道、跨湾大桥及局部周边设施。

每栋普通建筑按最长外墙的方向拟合矩形，优先采用地图记录的高度或层数。缺失时用占地面积和稳定的随机数估算高度。高楼有窗格、楼层分隔、退台和屋顶设备。小型房屋按街区抽稀。街道在地表贴图中绘制，不能作为车辆导航依据。旧金山市中心 5 公里见方的区域额外绘制了道路、绿地、人行道和日照投影，分辨率约为每像素 2.44 米。投影采用固定光线方向。树冠位置结合地图树点、林地范围与程序采样生成。

## 真实航空影像与地形

地表使用美国地质调查局和美国农业部的公共领域航空影像。照片经过正射校正，能按经纬度铺在高程网格上。六幅原始 JPEG 文件从[美国国家地图的 NAIP 影像服务](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer)的[导出接口](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage)取得，全部内置于离线版本中。署名为 USGS, USDA, The National Map: Orthoimagery. January 09, 2025. 服务下载日期为 2026 年 12 月 27 日，各地物的实际拍摄年份和季节可能不同。

| 范围 | 每边覆盖 | 导出后的地面采样间距 |
| --- | ---: | ---: |
| 湾区整体 | 88 公里 | 22 米 |
| 旧金山半岛北部 | 18 公里 | 7.81 米 |
| 旧金山国际机场及周边 | 14.5 公里 | 6.29 米 |
| 金门海峡 | 7.2 公里 | 2.34 米 |
| 旧金山市中心 | 6.5 公里 | 3.63 米 |
| 圣何塞与南湾 | 35.5 公里 | 17.33 米 |

湾区中央 40 公里见方新增 31.25 米间隔的地形网格，渲染、地面高度和碰撞共用这一网格。高程重采样自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的第 12 级 Terrarium 切片，地形供应方署名见 [SOURCES.md](SOURCES.md)。道路与跑道、海岸线在低空仍会出现影像与模型不完全重合的情况。低于海平面的盐田、湿地和海面按高程近似处理。海水使用程序计算的风浪、深浅色、太阳高光与主要桥梁的近似投影和倒影。

旧金山市区阴影图覆盖约 6.14 公里见方。根据建筑轮廓、高程和日照方向预计算，建筑立面和地表共用。新加入 18,501 个树木候选位置，包含地图树点以及在地图林地内按固定随机种子采样的点，生成时跳过水面和楼房。树冠用随视角朝向镜头的简化图形显示。玻璃反光与室内明暗按程序估计，没有逐窗采集真景。

## 手工细化区域

- 旧金山金融区和南市场区。Salesforce 大楼采用逐层收细的塔身，181 Fremont 大楼有对角支撑，泛美金字塔带外伸翼楼。另建有千禧塔、加州街 555 号大楼以及带屋顶公园的交通中心。
- 海滨与山地。包括渡轮大厦及钟塔、码头、科伊特塔、艺术宫、恶魔岛灯塔、Oracle Park 棒球场、Chase Center 场馆与[苏特罗电视塔](https://www.sutrotower.com/about)。
- [金门大桥](https://www.goldengate.org/bridge/history-research/statistics-data/design-construction-stats/)。主跨约 1,280 米、桥塔高约 227 米，按地图轴线搭建塔柱、横梁、加劲桁架、曲线缆索、吊杆和引桥。
- [旧金山至奥克兰海湾大桥](https://www.mtc.ca.gov/operations/programs-projects/bridges/san-francisco-oakland-bay-bridge)。西段使用两段相连的双层悬索桥，东段使用单塔和高架引桥。

地标是程序化几何近似。照片级外观、精确结构受力和每栋楼的内部结构都不在本版模拟范围。碰撞使用分段桥面、桥墩及建筑包围体，转角和缆索处仍有误差。

## 数据再生成

1. 将两份切片的 PBF 文件分别保存为 cache/sf.osm.pbf 和 cache/citydev-sj.osm.pbf。脚本需要 Python、osmium、Pillow 和 Shapely。
2. 在项目根目录运行 `python scripts/city.py`，再运行 `python scripts/city-core.py`。前者生成 data/city.bin 和 data/city-sj.png，后者生成 data/city-core.png。重新构建之前先检查上游更新有无影响跑道、机位、地标和航线。
3. 再运行 `python scripts/city-core.py --presidio` 生成金门大桥南侧的 data/city-presidio.png 和 data/groves.json。公园道路依照地图数据，树冠位置按固定随机种子生成。
4. 二进制记录为小端 8 字节，采用 Python struct 格式 `<hhBBBB`。前两项是相对坐标 x 和 z，后三个字节是宽、深和高度，均以米计。最后一个字节保存水平朝向角度，最高位指定旧金山或圣何塞。两地坐标原点依次为 (0, -15000) 和 (41000, 30000)。高于 255 米的突出地标在独立模型中恢复高度。
5. 运行 `python scripts/city-aerial.py` 校验六个 JPEG 文件。缺失时从美国国家地图下载。现有文件会保留。用 `python scripts/city-relief.py` 从 36 张地形切片重建 data/city-relief.bin。该步骤还需要 NumPy、SciPy 和 curl。
6. 依次运行 `python scripts/city-shadow.py` 与 `python scripts/city-trees.py` 生成 data/city-shade.png 和 data/city-trees.bin。所有源文件均位于上述 data 与 cache 目录。
7. 用 `npm test` 验证场景和飞行模型，再执行 `npm run build` 生成离线页面。

旧金山市中心还使用了单独的高分辨率路面图层。运行 `python scripts/city-roads.py` 从同一旧金山切片重新绘制 data/city-roads.png。范围内有 6,797 条道路记录，路宽根据车道数或道路类型推算，路缘、车道线、斑马线和车辆位置为游戏近似。
