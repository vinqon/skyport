# Skyport 数据与署名

本地数据取得于 2026 年 12 月 27 日。下面的资料用于地理布局、外形比例与游戏参数参考，不提供实时导航或实际飞行资料。

## 地图

- 地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。从 [BBBike 旧金山切片](https://download.bbbike.org/osm/bbbike/SanFrancisco/) 导出道路、机场轮廓、航站楼、滑行道、停机位、城市建筑等。简化后的地图数据库沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)，见 data/bay.json 和 data/streets.png。模型、涂装和游戏界面由本项目生成。
- 跑道数据来自 [OurAirports](https://ourairports.com/data/) 的 [runways.csv](https://github.com/davidmegginson/ourairports-data/blob/main/runways.csv)。另参考[旧金山机场公布的布局](https://www.flysfo.com/about/airport-operations/policies-regulations/runway-constraints)。游戏使用跑道两端点、编号和宽度，简化了标线、灯光、地面高程与入口内移。
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 Terrarium 高程切片，按[上游署名说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)标注来源。美国地形来自美国地质调查局的 3DEP、GMTED2010 和 SRTM，全球海底地形 ETOPO1 来自美国国家海洋和大气管理局。覆盖范围南端可能涉及墨西哥，地形来源包括墨西哥国家统计与地理研究所 INEGI 的 Continental relief 2016。
- Terrain Tiles was accessed on 2026-12-27 from https://registry.opendata.aws/terrain-tiles. Mapzen. United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration. Mexico terrain data source INEGI, Continental relief, 2016.

## 外形与飞行模型

参考 [Airbus A320 机场规划资料](https://www.aircraft.airbus.com/sites/g/files/jlcbta126/files/2024-06/AC_A320_0624.pdf)、[Airbus A380 机场规划资料](https://www.aircraft.airbus.com/sites/default/files/2025-12/AC_A380_20251201.pdf)、[Boeing 737](https://www.boeing.com/commercial/737ng) 和 [Boeing 787](https://www.boeing.com/content/theboeingcompany/us/en/commercial/787.html) 的公开规格。参考 [NASA 地球大气分层模型](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/earth-atmosphere-equation-metric/) 设计高度变化。游戏的载重、升阻系数、推力衰减、速度限制、损伤阈值和控制响应均为近似值。

## 重新生成地理数据

正常构建直接使用仓库里的 data，无需下载。更新数据时先在 cache 目录准备 SanFrancisco.osm.pbf（保存为 sf.osm.pbf）与 runways.csv。在 Python 3.11 环境安装 numpy、scipy、pillow、shapely、osmium，运行 `python scripts/geo.py`。脚本下载缺少的高程切片并改写 data。地形网格为 1601 × 1601、小端有符号 16 位整数，每单位半米。上游数据会更新，需重新验证机位、地面碰撞及自动航线。

## 运行库

三维渲染使用 [Three.js](https://threejs.org/)，解压使用 [fflate](https://github.com/101arrowz/fflate)。构建时将两者的许可与署名附在离线网页中。

## 扩充的机场和街区

- src/airportSurvey.js 内的滑行道边界、等待线和廊桥来自同一旧金山 OpenStreetMap 切片的简化数据。机场塔台参考[旧金山机场资料](https://www.flysfo.com/pt-pt/node/15364)，地面标记参考[美国联邦航空管理局资料](https://www.faa.gov/AIR_TRAFFIC/PUBLICATIONS/atpubs/aim_html/chap2_section_3.html)。地勤设备位置、机位连接道、滑行道宽度和建筑外立面由游戏估算。
- 圣何塞数据和地标来源见 [CITY.md](CITY.md)。同样适用 OpenStreetMap 署名与开放数据库许可。

## 本轮影像与机场细节

- [美国国家地图航空影像](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer)来自美国地质调查局和美国农业部。各区域范围、署名、采样尺度和地形处理见 [CITY.md](CITY.md)。
- [美国联邦航空管理局进近指示灯说明](https://www.faa.gov/about/office_org/headquarters_offices/ato/service_units/techops/navservices/lsg/papi)用于参考红白灯的含义。游戏中各练习入口的灯位及切换角度均为估计值。
- 机场道路、停车区域和轨道沿用旧金山 OpenStreetMap 切片。地表污迹、线路磨损、窗面反光与交通工具的分布由程序模拟。

## 北加州扩展

- 县界与水域来自美国人口普查局的 [2025 TIGER/Line 县界](https://www2.census.gov/geo/tiger/TIGER2025/COUNTY/) 和 [区域水面](https://www2.census.gov/geo/tiger/TIGER2025/AREAWATER/)。涉及的县编号见 scripts/hydrology.py。
- 蒙特雷、圣罗莎、纳帕和莫德斯托的机场，以及蒙特雷的栈桥数据来自 [OpenStreetMap 地图接口](https://api.openstreetmap.org/api/0.6/capabilities)。其他机场依照 CITY.md 中的地区切片。© OpenStreetMap 贡献者。由这些数据简化得到的 data/field-plans.json 和 data/marina.json 沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。
- 扩充街区还使用了 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) 的建筑轮廓，原始数据与其许可均独立保存。影像、建筑、投影、机场的范围和重建说明见 [CITY.md](CITY.md)。

## 实拍参照和手工建模

这一版在 Google 地图的地点相册里查看了公开实拍。照片用于辨认建筑细节、材质和环境关系。下列链接打开地点搜索页，照片会随时间与所在地区变化。没有把照片、街景、Google 地图瓦片或三维模型放进游戏。坐标和轮廓取自本地开放地图数据。下表中的外观由程序独立建模，未逐一量测。

| 地点相册入口 | 参照的细节 | 仍有近似 |
|---|---|---|
| [旧金山渡轮大厦](https://www.google.com/maps/search/San+Francisco+Ferry+Building) | 底层拱廊、上层拱窗、钟盘和分层塔尖 | 拱跨、广场铺装和钟面时间 |
| [彩绘女士](https://www.google.com/maps/search/Painted+Ladies+San+Francisco) | 沿坡排列的木屋、凸窗、山墙与门阶 | 油漆色调和木饰 |
| [艺术宫](https://www.google.com/maps/search/Palace+of+Fine+Arts+San+Francisco) | 穹顶、红褐色柱身、弧形柱廊及倒影 | 浮雕、步道与岸边植被 |
| [旧金山国际机场](https://www.google.com/maps/search/San+Francisco+International+Airport+International+Terminal) | 车道一侧的玻璃外墙、顶棚、桁架和高架桥 | 道路走向、支柱、招牌和车流 |
| [太浩湖翡翠湾](https://www.google.com/maps/search/Emerald+Bay+State+Park+Lake+Tahoe) | 岛上岩石、松林、石墙遗迹与湖岸的层次 | 树木、岩壁、茶室和水色 |

外形另核对了[旧金山机场国际航站楼说明](https://www.flysfo.com/sites/default/files/2022-07/International_Terminal_Fact_Sheet.pdf#page=2)、[航站楼照片](https://www.flysfo.com/sites/default/files/14B_Update_Informational_Presentation_1272022.pdf#page=8)、[艺术宫场地介绍](https://sfrecpark.org/facilities/facility/details/Palace-of-Fine-Arts-423)和[渡轮大厦场地资料](https://www.ferrybuildingmarketplace.com/wp-content/uploads/FerryBuilding-PrivateEvents-Faq.pdf)。机身尺度也可对照[空客 A350 机场规划手册](https://www.aircraft.airbus.com/sites/g/files/jlcbta126/files/2023-02/Airbus-Commercial-Aircraft-AC-A350-900-1000.pdf)。

## 山区和精细街区

马瑟、南太浩湖、特拉基和里诺机场继续用 OurAirports 的[跑道字段](https://ourairports.com/help/data-dictionary.html)、开放街图的机场平面及美国国家地图影像。场区按近似标高整平。路线为游戏设计，不能用于导航。太浩湖和周边跨州水域来自上述美国人口普查局水域数据，湖面按固定高度处理。详见[山地影像与地形](SIERRA.md)、[五个街区的房屋轮廓与估算高度](BLOCKS.md)和[本地游戏截图](previews/landmarks.html)。

## 优胜美地、中央谷地南段和机队

- 优胜美地和弗雷斯诺的地形、影像、溪流和街道来源见 [YOSEMITE.md](YOSEMITE.md)。原始高程与影像的来源不同。两者均有误差，单个岩体轮廓、散落树木和水面不能视作现场测量结果。
- 从 [Google 地图隧道观景台相册](https://www.google.com/maps/search/Tunnel+View+Yosemite)观察了峡谷两侧岩壁、林线、半圆顶与新娘面纱瀑布的相对位置和色调，又对照[美国国家公园管理局的山谷介绍](https://www.nps.gov/yose/planyourvisit/yv.htm)。游戏的相机略高于现场，方便从林冠上方观察景观。另两处新增地点提供[优胜美地瀑布](https://www.google.com/maps/search/Yosemite+Falls+California)和[弗雷斯诺球场](https://www.google.com/maps/search/Chukchansi+Park+Fresno)的地图入口，定位来自开放街图。游戏未内嵌 Google 的影像或几何数据。
- 弗雷斯诺与卡斯尔机场使用 OurAirports 跑道端点、开放街图平面和美国国家地图第 15 级影像。另核对了[弗雷斯诺机场公布的布局图](https://flyfresno.com/wp-content/uploads/2025/06/Appendix-A_ALP_FAT-ATCT-1.pdf#page=7)。游戏不还原管制与真实进场程序。场地按统一海拔整平，路面细节与塔台外形有简化。
- 对照[美国国家气象局的云层说明](https://www.weather.gov/source/zhu/ZHU_Training_Page/clouds/cloud_development/clouds.htm)处理积云平底和起伏的云顶。低空散射和高空大气色调为视觉近似。体积云由离线三维噪声生成，程序根据视线积分密度、估计遮光并向地面投影。云量由玩家选择。高空薄云为独立的二维效果，晴空模式只关闭低空积云。云层没有实时数据，不改变飞行动力。重建密度数据使用 Python 3 的 NumPy、SciPy 运行 `scripts/cloud-volume.py`。
- 机型外形依据、选用的发动机版本及厂商参考链接见 [AIRFRAME.md](AIRFRAME.md)。可打开[机队观察](previews/fleet.html)逐机对比。


## 中央海岸与雨天飞行

- 参照 [Google 地图比克斯比桥照片](https://www.google.com/maps/search/Bixby+Creek+Bridge+Big+Sur)中的桥拱、混凝土桥墩、立柱和公路转弯，及[莫罗岩照片](https://www.google.com/maps/search/Morro+Rock+Morro+Bay+California)中的岩体色调、坡面和水线。照片只作为视觉参照。地形与道路使用[海岸资料](COAST.md)中列出的开放数据。
- 圣路易斯奥比斯波和圣玛丽亚机场使用 OurAirports 跑道端点、开放街图和美国国家地图影像。另核对了[圣路易斯奥比斯波机场规划图](https://sloairport.com/wp-content/uploads/2024/02/Master-Plan.pdf#page=165)。本游戏使用局部平面投影，机场跑道长度由投影后的端点计算，可能与公布长度有差异。
- 参考[美国联邦航空管理局机场标志标准](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC-150-5340-18H-Airport-Signs.pdf#page=73)的黑底白字跑道剩余距离标志和[飞行员手册中的灯光说明](https://www.faa.gov/air_traffic/publications/media/AIM_Basic_dtd_12-24-26_Final.pdf#page=92)。距离数字以千英尺为单位，灯光方向、颜色和数量按游戏近似布置，未核对每条跑道的实际安装清单。
- 新版驾驶舱参考文献和简化范围见[机长视角与仪表](COCKPIT.md)。雨天效果用本地程序模拟。机坪和主要跑道局部反射当前机队，机场建筑与其他景物没有全部反射，湿跑道制动见下文，未模拟阵风、积冰或即时天气。


## 南加州、抓地力和回放

- [南加州与洛杉矶](ANGELES.md)和[洛杉矶国际机场](LAX.md)列出地理数据、航站区和实际照片来源。三座新增机场沿用 OurAirports 跑道数据、开放街图和美国国家地图的实拍影像。海岸水陆边界来自同一版美国人口普查局县界与水域数据。圣巴巴拉等机场的跑道范围按铺装面处理，避免县级水域多边形覆盖近岸跑道。
- 湿跑道模型参照美国联邦航空管理局的[起飞安全资料](https://www.faa.gov/sites/faa.gov/files/takeoff_safety.pdf#page=24)和[着陆性能通告](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_91-79B_FAA.pdf#page=26)，区分气动阻力、轮刹和反推。程序根据机轮正压力、地速、转向与制动需求限制轮胎合力。干湿两组摩擦系数为游戏调校值。切换天气时路面立刻随预设改变，不模拟积水深度、水漂临界速度或自然干燥。
- 录像来自本地引擎。自动化测试通过正常游戏控制制造进近俯冲，逐帧录制撞水回放和倒回重飞的画面。视频为无声演示，不是现场影像。简单刚体姿态和水花、尘雾、火星仅用于说明碰撞位置和方向，不能判断真实事故后果。


## 圣迭戈、夜景和机坪

- 橙县和圣迭戈机场使用 OurAirports 端点、开放街图与美国国家地图影像。圣迭戈机场的跑道与周围布局另对照[机场公布的场区资料](https://www.san.org/wp-content/uploads/2025/10/FINAL-SDIA-Part-150-Chapter-1-Inventory-May-2022.pdf#page=8)。采用简化投影和统一场区高度，游戏没有完整还原入口内移及进场限制。水陆和海岸使用美国人口普查局县界与水域数据，来源和派生数据许可见[圣迭戈说明](DIEGO.md)。
- 夜间强度取自 NASA Earth Observatory 的 [Earth at Night / Black Marble 2016 地图](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/)，由 [2016 年灰度 A1 地理栅格](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_A1_geo_gray.tif)提取。数据署名为 NASA Earth Observatory，Black Marble 2016。 `scripts/nightlight.py` 读取其中西经 125 至 116 度、北纬 41 至 32 度的 2160 × 2160 个灯光强度值，生成 `data/night-intensity.bin`。数据用于控制区域灯光疏密，属于历史合成图的明暗值，不能当作现场照度。窗户、路灯、机坪照明及航站楼发光分布由程序估计。
- 日落和夜间是预设的光照场景，不随真实日期或者当地时间变化。驾驶舱照明、云层颜色、星点和水面反射均有简化，部分远景仍使用白天影像。车辆、装卸设施和人物制作说明见[地勤建模](RAMP.md)。
