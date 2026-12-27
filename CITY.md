# 湾区城市与地标

## 地图范围

本次使用[旧金山](https://download.bbbike.org/osm/bbbike/SanFrancisco/)和[圣何塞](https://download.bbbike.org/osm/bbbike/SanJose/)两份 BBBike 地区切片，保留共 **195,932 条建筑记录**。旧金山切片提供 85,178 条，圣何塞切片提供 110,754 条。游戏按距离显示建筑，过滤位于水面的记录，在重点地标所在位置改用单独制作的模型。

数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，取得于 2026 年 12 月 27 日。提取并简化的地理数据库在 data/city.bin，沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。圣何塞的楼群及路网覆盖南湾部分区域。东湾只有地形、机场跑道、跨湾大桥及局部周边设施。

每栋普通建筑按最长外墙的方向拟合矩形，优先采用地图记录的高度或层数。缺失时用占地面积和稳定的随机数估算高度。高楼有窗格、楼层分隔、退台和屋顶设备。小型房屋按街区抽稀。街道在地表贴图中绘制，不能作为车辆导航依据。旧金山市中心 5 公里见方的区域额外绘制了道路、绿地、人行道和日照投影，分辨率约为每像素 2.44 米。投影采用固定光线方向，植被点位由程序生成。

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
5. 用 `npm test` 验证场景和飞行模型，再执行 `npm run build` 生成离线页面。
