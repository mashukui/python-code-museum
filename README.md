# Python 代码怪奇博物馆

**[在线体验 Python 代码怪奇博物馆](https://mashukui.github.io/python-code-museum/)**

一款面向 Python 初学者的单页解谜小游戏。博物馆里有 12 件待修复的代码标本。改动代码，在浏览器里运行真实的 Python 测试，每修好一件，就能读到馆长笔记并解锁下一件。

## 怎么玩

1. 读展签上的任务，编辑代码。例如第一关需要把 `answer = ...` 补成 `answer = None`。
2. 点击 **运行实验**，或在编辑器里按 **Ctrl + Enter**（macOS 使用 **⌘ + Enter**）。没通过时可以查看错误信息，卡住了就点 **?** 看提示。
3. 通过测试后，在馆长笔记里查看这段代码背后的知识。通关进度会保存在当前浏览器中。

关卡从 `None`、列表索引、切片和字典开始，逐步练习条件判断、循环、函数与异常处理，最后用测试验证一个三角形分类函数。

## 本地运行

需要 Git 和 Python 3，无需安装项目依赖。

```bash
git clone https://github.com/mashukui/python-code-museum.git
cd python-code-museum
python3 -m http.server 8000
```

打开 [http://localhost:8000/](http://localhost:8000/)。请通过 HTTP 打开页面，题库和 Web Worker 需要由浏览器从站点加载。

## 技术与部署

- 使用 HTML、CSS 和原生 JavaScript 实现响应式单页，关卡存放在 [`data/levels.json`](data/levels.json)，无需后端。
- [Pyodide](https://github.com/pyodide/pyodide) 在 Web Worker 中执行 Python。首次点击运行时从 jsDelivr 加载解释器，需要联网，可能需要等待几秒。
- 站点通过 GitHub Pages 发布。Fork 后可在 **Settings → Pages** 选择 **Deploy from a branch**，将发布源设为 `main` 分支的 `/(root)`。

## 来源与许可

关卡改编自 [Python Koans](https://github.com/gregmalcolm/python_koans)，保留其 [MIT 许可声明](LICENSE)。Pyodide 使用 MPL-2.0。源文件与改编范围见[来源说明](SOURCES.md)。
