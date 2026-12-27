# 低空街区和斯坦纳街

## 范围和依据

旧金山中心、日落区金门公园附近、诺埃谷、奥克兰和伯克利共提取 97,081 个建筑候选轮廓。五个区域的位置在 data/city-blocks.json，实际显示时过滤水面、机场和单独建模的地标。范围内原来的矩形楼块和屋顶设备由新模型替换。建筑碰撞使用同一批简化多边形，最高处按屋顶近似，独立屋顶机组、天线、坡顶下的空隙和檐口仍有误差。

建筑数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，来自 BBBike 的[旧金山](https://download.bbbike.org/osm/bbbike/SanFrancisco/)和[伯克利](https://download.bbbike.org/osm/bbbike/Berkeley/)切片。data/city-blocks.bin 是按 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 使用的派生数据库。屋面明暗参考离线航空影像，来自 USGS、USDA、The National Map，参见 [CITY.md](CITY.md) 的地区影像来源与时效。

## 建模方法和限制

- 保留有闭合外轮廓的独立建筑，剔除高度重合的重复轮廓。平面轮廓按 0.74 米容差简化，四分之一米量化。未完整保留建筑分部与中庭。
- 45,117 条有源数据高度或层数。余下 51,964 条依据占地、用途、街区估算。屋顶形状、玻璃颜色、帘幕、雨棚、屋顶设备、光伏板、烟囱、女儿墙和大部分屋顶颜色是近似设计。使用外墙外侧三种距离的邻楼高度估计遮光，配合项目原有烘焙投影。
- 斯坦纳街 710 至 722 号七栋住宅以测绘轮廓和标高为基础，逐栋搭建了尖顶、斜切凸窗、白色木饰、拱廊、栏杆、门阶和带枝叶的行道树。配色与街道车辆为场景近似。参考机位为眼睛 (-5140, 78, -17326)，目标 (-5101, 69, -17341)，垂直视角随画幅变化。
- 分区边长 800 米。近处显示完整轮廓和附加屋顶设备，飞远后按高度保留楼群。视距切换时可能看到小建筑显隐。

## 重建

在项目目录准备 CITY.md 指定的本机切片和航空影像。使用 Python 3.11、osmium、Shapely 2.2、NumPy、Pillow、mapbox-earcut，依次运行下列命令。首个脚本会将中间数据保存在 cache/，来源文件应为可信的本地下载。

```sh
python scripts/city-blocks.py
python scripts/city-block-context.py
npm test
node scripts/city-shadows.js
npm run build
```

每条记录的小端头部格式为 `<hhHBBBBBBhh`，保存平面中心、建筑高度、顶点数、三角形数、类别与形状标志、方位、外观种子、内接圆半径和相对圆心。后接轮廓偏移量、每条墙的遮光权重、屋顶三角形索引。data/city-block-tones.bin 按记录顺序单独保存每栋楼的近似屋顶色调。

## 斯坦纳街近景

彩色木屋近景使用单独的木饰、瓦片、烟囱、雨水管、斜切凸窗和折光近似。树冠由程序生成的枝叶簇组成。前庭绿篱、信箱、小汽车、井盖和天窗是游戏布景。道路与人行道跟随本地坡度，并非逐项测量。用于检查的照片没有嵌入离线地图。
