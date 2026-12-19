# Python 代码怪奇博物馆

**[在线体验 Python 代码怪奇博物馆](https://mashukui.github.io/python-code-museum/)**

一款面向 Python 初学者的单页解谜小游戏。博物馆有 39 件代码标本，分成 7 个展厅。改动代码，在浏览器里运行真实的 Python 测试。每修好一件，就能读到馆长笔记并解锁下一件。

## 怎么玩

1. 读展签上的任务，编辑代码。例如第一关需要把 `answer = ...` 补成 `answer = None`。
2. 点击 **运行实验**，或在编辑器里按 **Ctrl + Enter**（macOS 使用 **⌘ + Enter**）。没通过时可以查看错误信息，卡住了就点 **?** 看提示。
3. 通过测试后，可以停下来读馆长笔记，再点 **下一件标本**。通关进度会保存在当前浏览器中，刷新会回到第一道未完成的关卡。

## 展厅目录

| 关卡 | 展厅 | 练习内容 |
| --- | --- | --- |
| 01–06 | 入门与容器 | `None`、列表索引与切片、字典、条件、列表推导式 |
| 07–12 | 代码组合与应用 | 循环累加、函数返回值、异常、集合、三角形分类 |
| 13–18 | 字符与数据整理 | 字符串处理、元组解包、字典分组、嵌套遍历 |
| 19–24 | 循环与惰性迭代 | `enumerate`、`zip`、排序、生成器 |
| 25–30 | 函数与异常处理 | 可变参数、默认值陷阱、闭包、装饰器、精确捕获异常 |
| 31–36 | 对象与小项目 | 实例方法、类属性、继承、自定义对象协议、馆藏管理 |
| 37–39 | 模块与工具 | 标准库导入、`with`、正则表达式 |

关卡包含多组测试。馆藏管理台会检查重复编号、插入顺序和搜索，生成器关会检查何时读入数据，以及耗尽后再迭代的行为。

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

练习参考 [Python Koans](https://github.com/gregmalcolm/python_koans)，保留其 [MIT 许可声明](LICENSE)。馆藏管理台为原创综合练习。Pyodide 使用 MPL-2.0。源文件与改编范围见[来源说明](SOURCES.md)。
