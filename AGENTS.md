# Skyport 维护说明

- 本目录是独立的本地游戏项目。保留上级工作区的权限边界。不要自动发布、部署或创建远端。
- 用 `npm ci` 安装依赖。运行 `npm test` 检查飞行与地形，再用 `npm run build` 生成离线网页。不要直接修改生成的 Skyport.html。
- 变更交互或画面后用 `node tests/smoke.js` 检查浏览器，可用 HEADLESS_SHELL 指向本机已有的 Chromium 无界面程序。保留测试浏览器隔离钥匙串的选项。
- src/flight.js 负责物理，内部用米、秒、千克、弧度。x 朝东，z 朝南，y 向上，航向从真北顺时针计算。渲染与物理必须共用跑道端点、高程和碰撞体。
- src/main.js 负责交互与场景调度。src/aircraft.js 和 airport.js 生成机体和场景，world.js 负责地形与大气，instruments.js 绘制仪表。
- data 内是离线运行所需的地理数据。更新前核对 SOURCES.md 中的来源和授权，重新验证所有机型与机场。原始下载和截图放在已忽略的 cache/。
- 避免让游戏依赖运行时网络请求或本地服务器。保留第三方署名，并明确区分真实地理数据与游戏近似。
