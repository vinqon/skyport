# 湾区城市与地标

## 地图范围

最初的湾区地图使用[旧金山](https://download.bbbike.org/osm/bbbike/SanFrancisco/)和[圣何塞](https://download.bbbike.org/osm/bbbike/SanJose/)两份 BBBike 地区切片，保留共 **195,932 条建筑记录**。旧金山切片提供 85,178 条，圣何塞切片提供 110,754 条。游戏按距离显示建筑，过滤位于水面的记录，在重点地标所在位置改用单独制作的模型。

数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，取得于 2026 年 12 月 27 日。提取并简化的地理数据库在 data/city.bin，沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。圣何塞的楼群及路网覆盖南湾部分区域。东湾和内陆扩展地图的来源与统计见下文。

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

湾区中央 40 公里见方新增 31.25 米间隔的地形网格，渲染、地面高度和碰撞共用这一网格。高程重采样自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的第 12 级 Terrarium 切片，地形供应方署名见 [SOURCES.md](SOURCES.md)。道路与跑道、海岸线在低空仍会出现影像与模型不完全重合的情况。有水域数据的地区使用水陆分类区分低地和水面，其他区域按高程近似处理。海水使用程序计算的风浪、深浅色、太阳高光与主要桥梁的近似投影和倒影。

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

## 加州北部与中部扩展地图

**航空影像和地形覆盖范围不同。** 扩展底图边长约 286 公里，西南角和东北角以本项目的米制坐标表示为 (-95,000, 138,000) 和 (191,000, -148,000)。这层图像来自美国国家地图，输出 3072 × 3072 像素，地面采样间隔约 93 米。各城市会叠加下列更清晰的局部图层。飞出覆盖区域后仍有低精度地形。近地面的楼房位置、道路宽度、岸线和河面仍会有偏差。

| 影像范围 | 数据源 | 约合地面采样间隔 |
|---|---|---:|
| 萨克拉门托及北部机场、圣罗莎 | NAIP 正射航空影像 | 17.3 米、10.2 米 |
| 奥克兰、伯克利与东湾港区 | 美国国家地图第 14 级影像瓦片 | 7.6 米 |
| 蒙特雷、斯托克顿、莫德斯托、纳帕、圣克鲁兹 | 美国国家地图第 13 级影像瓦片 | 15.2 米 |
| 奥克兰港、市政厅、伯克利大学、加州议会大厦、蒙特雷滨海区、斯托克顿河港、圣克鲁兹码头附近 | 美国国家地图第 16 级影像瓦片 | 1.9 米 |

扩展地形采用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 公开高程数据，新增 320 公里见方的地形网格，并在 12 个局部片区提高精度。蒙特雷地形间隔 31.25 米，东湾 46.875 米，其余局部片区 62.5 米。已有的湾区中央精细网格优先。渲染和飞行共用这些高度，机场附近另行整平。美国地质调查局和美国国家海洋和大气管理局的高程署名详见 [SOURCES.md](SOURCES.md)。

### 新增加的建筑数据

扩展地区共保留 147,459 条记录，加上原有数据共 **343,391 条候选建筑记录**。实际显示和可碰撞的数量会随场景变化。城市模型会过滤海面、场内跑道、航站区、重点地标重叠处，并根据视距显示普通建筑。少数机位、码头、吊机和树木属于单独的模型。

| 提取区 | 保留的记录数 | 数据来源 |
|---|---:|---|
| 奥克兰、伯克利、东湾北部 | 35,555 | OpenStreetMap |
| 萨克拉门托 | 28,939 | OpenStreetMap |
| 斯托克顿 | 12,623 | OpenStreetMap |
| 圣克鲁兹 | 8,237 | OpenStreetMap |
| 蒙特雷 | 11,946 | Microsoft |
| 圣罗莎 | 22,609 | Microsoft |
| 纳帕 | 6,097 | Microsoft |
| 莫德斯托 | 16,247 | Microsoft |
| 萨利纳斯 | 5,206 | Microsoft |

东湾港区以地图中的 30 个吊机点位布置吊臂、钢索和吊具，货船、货柜数量与堆放是游戏布景。奥克兰市政厅、梅里特湖、双体育场馆、伯克利校园钟楼和纪念体育场均有独立模型。内陆模型包括萨克拉门托塔桥、加州议会大厦、Golden 1 Center、斯托克顿体育场及球馆，海岸还包括圣克鲁兹码头和蒙特雷的小艇泊位。模型几何按地图轮廓与高度估计，街道依据地图中心线绘制，行道树混合了实测点与程序化布置。道路和树木仅在地标周边的部分街区精绘。

### 数据来源与生成

- 公开航空影像来源为 [USGS NAIP Imagery](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer) 和 [USGS Imagery Only](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer)。署名为 USGS, USDA, The National Map: Orthoimagery. January 09, 2025. USDA, USGS The National Map: Orthoimagery. Data refreshed June, 2024.v1.2. 下载日期为 2026 年 12 月 27 日。官方影像服务在不同尺度下混合航空、Landsat 及 Blue Marble 数据。下载时间与刷新日期均不代表实际拍摄日期。
- 地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。扩展地图所用的 [Berkeley](https://download.bbbike.org/osm/bbbike/Berkeley/)、[Sacramento](https://download.bbbike.org/osm/bbbike/Sacramento/)、[Stockton](https://download.bbbike.org/osm/bbbike/Stockton/) 和 [Santa Cruz](https://download.bbbike.org/osm/bbbike/SantaCruz/) 切片取自 BBBike。经提取和简化的开放街图数据库 data/city-east.bin 和 data/city-boroughs.bin 沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
- [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) 数据独立存放于 data/city-inland.bin。高度缺失时以建筑规模近似。该数据以 [Community Data License Agreement – Permissive 2.0](https://cdla.dev/permissive-2-0/) 发布，[许可全文](data/city-CDLA-Permissive-2.0.txt)与离线页面一起提供。使用的八个美国分块编号和下载地址见 [来源清单](data/city-footprint-sources.json)。

正常构建使用已打包的 data 文件。若更新数据，在项目根目录按需执行以下步骤。需安装前述 Python 依赖。上游地图可能改变，更新后须重新检查航线和机场碰撞。

1. 用 `python scripts/city-source.py` 准备不随游戏分发的地图原始下载。执行 `python scripts/city-west.py` 和 `python scripts/city-boroughs.py` 重新生成建筑、街网与绿地数据。扩展建筑为 9 字节记录，首字节指定 data/city-origins.json 中的城市，随后为小端的两个有符号 16 位相对坐标、宽度、长度、高度和朝向角。
2. 用 `python scripts/city-relief-west.py` 重新生成扩展高程网格。每一层在纹理图集中的位置与尺度见 data/city-west-heights.json。
3. 用 `python scripts/city-region.py` 获取区域影像。运行 `python scripts/city-tiles.py` 和 `python scripts/city-close.py` 可分别打包城市和地标的影像瓦片。所有官方瓦片均按原始数据内容存储，每块瓦片前记录 4 字节小端无符号长度，运行时在本地拼接。


## 机场、高程与水陆边界

- 旧金山以外的二十二座机场合计提取 2,115 条滑行线、130 片停机坪、6,465 个建筑轮廓、752 条机位线和 12 处塔台记录。取数范围也含少量机场外围设施。对重叠、视距、面积和跑道范围进行筛选，记录数不等于屏幕同时显示的数量。各地海拔按机场近似标高整平，灯位和地面宽度仍为估计值。
- 奥克兰、圣何塞、蒙特雷、斯托克顿和莫菲特机场周边使用单幅 2,304 像素见方的美国国家地图航空影像。萨克拉门托、圣罗莎、纳帕和莫德斯托使用第 15 级官方底图瓦片。共用一个近景纹理槽，接近机场时再解码。实际日期与季节不同，水岸、建筑和车辆可能与模型有偏差。
- 水域分类来自美国人口普查局 2025 年 TIGER/Line 县界和水域多边形。地图采用 70 米底图和 21 至 30 米局部网格，细小水道、码头和海岸弯曲处仍有误差。水陆分类供渲染、地表查询和撞水检测共用。蒙特雷两座栈桥、十段浮码头和沿栈桥的建筑根据开放街图单独建模，海堤和船只仅近似。
- 建筑投影按太阳方向离线计算。13 个区域共用 4,096 像素见方的阴影深度图集。图集中的另一通道保存水陆分类。机场跑道上的机体动态投影跟随低空和地面飞机。普通街区中仍有部分楼群和植被只在近处显示。

如需重建新增数据，先运行上述地图、街区与高程脚本。另需 pyshp、NumPy、SciPy 和 Playwright。

1. 按 SOURCES.md 准备 cache/runways.csv，并将圣何塞的地图保存为 cache/citydev-sj.osm.pbf。运行 `python scripts/regional-fields.py` 提取机场布局，再运行 `python scripts/marina.py` 提取蒙特雷码头。
2. 依次运行 `python scripts/airport-images.py`、`python scripts/field-tiles.py` 和 `python scripts/pack-fields.py` 取得并打包机场局部影像。
3. 运行 `python scripts/hydrology.py` 和 `python scripts/relief-chart.py` 生成水域分类和航图地形。运行 `node scripts/city-shadows.js` 更新既有阴影图集，程序使用独立浏览器按实际三维场景重新渲染深度。保留上游地图和数据许可，更新后重跑所有测试。


## 东部山地与街区细化

上面的 343,391 条是原有范围的数据。新增[内华达山脉和太浩湖](SIERRA.md)的 100,468 条后共 443,859 条候选记录。再加上[优胜美地与弗雷斯诺](YOSEMITE.md)的 73,711 条，共 517,570 条候选记录。[大苏尔和中央海岸](COAST.md)新增 47,466 条后共 565,036 条。[南加州](ANGELES.md)又增加了 175,385 条，区域总计 740,421 条候选记录。加入[橙县和圣迭戈](DIEGO.md)的 163,312 条后累计 903,733 条候选记录。五个[精细街区](BLOCKS.md)另有 97,081 个建筑轮廓，用来替换原有的简化建筑，不能重复相加。实拍参考地点与资料见 [SOURCES.md](SOURCES.md)。新增区域的地图水域数据用 `python3 scripts/hydrology.py` 生成，航图用 `python3 scripts/relief-chart.py` 重建。
