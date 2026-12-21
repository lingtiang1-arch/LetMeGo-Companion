# LetMeGo-Companion 1.0.0 · 陪伴小屋

独立可选的 AGPL-3.0 插件。使用带 ui.stage 接口的 LetMeGo，在插件管理中导入 LetMeGo-Companion-1.0.0.zip 并授权启用。打开角色聊天的更多菜单，进入陪伴小屋。可以摸头、投喂、玩耍、休息、唤醒，也可以切换到可拖动的聊天内小窗。输入 /陪伴 查看今日互动。小猫是原创矢量形象，不支持 Live2D 文件和系统悬浮窗。

舞台与面板权限用于显示互动，桥接权限读取当前面板进度。存储按角色记录当日次数、最近动作、时间和会话 ID。聊天权限用于回复表情与口型，提示词权限允许把五分钟内同会话的最近互动交给当前聊天模型。插件本身不联网。选择远程聊天模型时，互动上下文可能随对话发送给模型服务。可在宿主撤销权限或停用。更新请导入相同 ID 的新版 ZIP。卸载前自行导出想保留的数据，源码包不含个人数据。

使用 Node.js 24 或以上执行 `node test.mjs` 测试并构建，或 `node build.mjs` 单独构建。dist 下生成安装 ZIP 和完整源码 ZIP。无需安装依赖。安装包也包含源码、上游文件、测试、构建脚本、NOTICE 与 LICENSE。不要把 source.zip 当作插件安装。

改编自 [DSH Go Companion](https://github.com/ccch1mneyyy/dsh-Go/tree/8e5304517603f1d873d48cf60efbfec337db7776/app/assets/companion)，见 NOTICE 和 build.mjs 中的行范围。许可为 GNU AGPL 第 3 版，无担保。再分发请保留声明并提供对应源码。若修改后通过网络提供交互，请遵循 LICENSE 第 13 条。
