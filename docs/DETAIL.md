# 便签

右侧栏里的便签墙和本会话备忘，一个标签页承载两种模式。

## 功能

- **便签墙**：全局便签，跨会话共享。
- **本会话**：按会话 id 隔离的备忘，切换会话各自独立。
- 每条：六色、置顶、勾选完成、点正文改字、移入回收站（可恢复或永久删除）。
- 搜索、导出 Markdown、一键把便签引用进输入框（`inputActions.insertQuote`）。

## 数据

存放于 `%DSH_HOME%/memo/notes.json`（默认 `~/.dsh/memo/notes.json`），原子写入。
界面通过宿主 `GET/POST /memo/api` 读写（`auth: required`）。

## Agent 工具

`memo` 工具操作便签墙：`list` / `add` / `update` / `delete`。不自动注入上下文，不占每轮 token。

## 限制

- 便签只在本机；没有同步、没有图片、没有月历。
- 会话备忘按会话 id 保存，归档会话的备忘不会自动清理。
