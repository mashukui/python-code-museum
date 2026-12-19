# Python 代码怪奇博物馆

一款单页 Python 编程解谜游戏。玩家编辑代码、在浏览器里运行真实 Python 测试，并逐件修复来自 [Python Koans](https://github.com/gregmalcolm/python_koans) 的代码标本。

## 本地运行

静态文件需要通过 HTTP 服务打开，直接双击 `index.html` 会阻止 Worker 和题库加载。

```bash
python3 -m http.server 8000
```

然后打开 <http://localhost:8000>。

## 许可与来源

- 关卡内容改编自 [gregmalcolm/python_koans](https://github.com/gregmalcolm/python_koans)，原项目使用 MIT License。
- 本项目保留原始文件路径、来源链接和许可说明，并对题面、测试和页面交互做了改编。
- 浏览器 Python 引擎使用 [Pyodide](https://github.com/pyodide/pyodide) v314.0.8，通过 jsDelivr 在首次运行时懒加载。Pyodide 使用 MPL-2.0。

## GitHub Pages

这是纯静态站点。将仓库的 Pages 设置为 `main` 分支根目录即可发布。
