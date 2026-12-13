# dsh-memo · 便签

<p align="center">
  <img src="icon.svg" width="96" height="96" alt="dsh-memo icon">
</p>

<p align="center">
  给 <a href="https://github.com/deepseek-ai">DeepSeek Harness</a> 的右侧栏便签：<b>便签墙 + 本会话备忘</b>，
  置顶、搜索、六色、勾选完成、回收站、Markdown 导出，还能一键引用进输入框。
</p>

## 功能

- **一个标签页，两种模式**：`便签墙` 跨会话共享；`本会话` 按会话 id 隔离，切会话各自独立。
- **每条便签**：六色、置顶、勾选完成、点正文直接改字、移入回收站（恢复 / 永久删除 / 清空）。
- **搜索**：按正文过滤；导出 Markdown 时只导出当前模式与当前搜索结果。
- **引用到输入框**：点 `⤴` 把这条便签作为引用塞进会话输入框，补一句话就能发（走宿主公开的 `insertQuote`）。
- **agent 工具**：`memo` 工具支持 `list / add / update / delete`，只操作便签墙；**不自动注入上下文**，不占每轮 token。

## 入口

- 会话顶栏右侧的便签图标；
- 右侧栏 `+` → 开始页里的「便签」卡片。

## 安装

```sh
# 直接装 GitHub 仓库
dsh plugin --profile desktop add github:LohriX/dsh-memo

# 或者本地目录（改代码时更方便，链接安装）
dsh plugin --profile desktop add "D:/path/to/dsh-memo"
```

也可以在 **插件 → 添加插件** 里选本地目录。装完打开插件页确认那一行是启用状态，刷新页面后右栏就能看到「便签」。

## 数据

- 存放于 `%DSH_HOME%/memo/notes.json`（默认 `~/.dsh/memo/notes.json`），原子写入。
- 界面通过宿主 `GET/POST /memo/api` 读写，路由声明 `auth: required`。
- 全部在本机，没有账号、没有同步。

## 限制

- 没有图片、没有月历、没有跨设备同步。
- 会话备忘按会话 id 保存，会话归档或删除后备忘不会自动清理，需要手动删。
- 便签正文上限 4000 字。

## 许可

MIT
