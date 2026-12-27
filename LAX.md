# 洛杉矶国际机场 · 中央航站区

独立场景由 src/lax.js 构造。地理原点为游戏坐标 (350574, 408020)，机场标高由主跑道记录传入。细节顶点相对主题大楼生成，减少远离旧金山原点时的精度损失。场内主要建筑、机坪和道路为不同的显示层，远处隐藏小物件。车辆使用实例绘制。

## 建筑

- 根据[洛杉矶机场管理部门的历史建筑资料](https://www.lawa.org/sites/lawa/files/azure-blob/media-files/lawa-web/lawa-our-lax/runway-6r-24l/final-environmental-assessment/lax_6r-24l-rsa_ea_appendix-d---cultural-resources.pdf#page=35)，主题大楼的拱顶离地约 41 米，四脚最大跨度约 104 米。模型参考测绘轮廓安排两个垂直交叉的拱面、圆形餐厅、观景台、入口平台和底座。主拱分段参与碰撞。
- 塔台位于主题大楼以西，地图记录的高度为 85.8 米。参考[承建方 Swinerton 的照片](https://swinerton.com/project/lax-air-traffic-control-tower/)制作上部外挑玻璃控制室、设备层、天线和贯穿塔体的外支撑。
- [洛杉矶国际机场航站楼分布图](https://www.flylax.com/media/6936)用于核对中央航站区的布局。汤姆·布拉德利国际航站楼的曲面屋顶参考[建筑设计方 Fentress Studios 的照片](https://fentress-studios.com/project/tom-bradley-terminal-at-lax/)。航站楼 4 和 5 的部分区域在数据中为重建工地，场景使用吊机和施工布景。

## 数据与局限

地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。data/lax-survey.json 沿用 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)。它保留 14 段航站楼及连接楼轮廓、107 条廊桥路径、7 座停车设施、3 座列车站、4 段连接桥、16 段列车线及 259 条道路记录。使用 scripts/regional-fields.py 取得 cache/fields-KLAX.osm 后，执行 `python scripts/lax-survey.py` 即可重新筛选；需要 Python 和 Shapely。

照片用于形状与比例参考，未嵌入游戏。楼高、路宽、幕墙、屋顶波形、车流、地勤和绿化属于近似设计。停靠飞机由主机场逻辑放置，廊桥未逐一对接。列车及车辆静止，未模拟机场运行时刻表。塔台和航站楼的碰撞用分段几何体近似，街道车辆、缆索、支柱等细部不独立模拟碰撞。
