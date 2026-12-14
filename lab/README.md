# 观澜 2.0 · 研读实验室

[进入网页实验版](https://jiaotang666.github.io/paper-reading-room/lab/) · [返回稳定版](https://jiaotang666.github.io/paper-reading-room/)

## 从一篇论文开始

1. 导入本地 PDF。选择多份文件会批量加入书架。书架右侧可切换封面或列表。
2. 选中原文后选择高亮、批注或引用。点页边标记回看内容，点阅读器上方的手札回顾整篇。批注按页码和位置排列，有目录时会显示可识别的章节。
3. 点击手札中的引用图标，把摘录放进知识簿。点击知识簿引用块的定位按钮回到原文。缺少可验证的位置时仅跳转到页码。
4. 在知识簿左侧点击加号建立子页。拖到页面中部可改变层级，拖到上下边缘可调整顺序。行首输入 / 可插入表格、代码、公式或研究模板。图片支持上传和粘贴。
5. 选择对读，可载入等页译文 PDF，或在本机提取英文段落。当前公开版本没有开启翻译后台。“示例”只展示三条预设例句。未接通时不发送论文。

## 保存与迁移

同一浏览器下，实验版与稳定版共享论文库、PDF 和批注。请避免同时在两个窗口编辑同一份资料。知识簿首次使用时将旧知识点复制到 IndexedDB，之后独立保存。清除站点数据会清除本机内容。

请从实验版设置导出完整 ZIP。实验版能接收旧 ZIP，恢复会生成副本并重映射引用。包含 knowledge.json 的新版 ZIP 请在实验版恢复。旧版论文 JSON 和单篇 Markdown 均不能替代完整备份。缓存译文不随备份迁移。

## 开发与测试

在 lab 目录中使用 Node.js 24 和 npm。项目从上级目录读取共享脚本，构建结果为本目录下的 index.html、studio.js 和 studio.css。第三方许可汇总在 THIRD-PARTY.txt。

    npm ci
    npm run build
    npm test
    node tests/browser.cjs
    node tests/papers.mjs path/to/paper.pdf
    python -m http.server 8080 --bind 127.0.0.1 --directory ..

打开 http://127.0.0.1:8080/lab/ 。浏览器回归使用独立的 Edge 测试上下文和合成 PDF，需已安装 Edge。论文测试仅在本地进行文本提取和占位符回环检查。

## 用 Qwen3.8-Flash 翻译论文

在 Windows 上安装 Node.js 22 或更高版本。在 lab 目录打开 PowerShell，运行以下命令。

```powershell
.\start-qwen.ps1
```

按提示输入北京地域百炼密钥，保持终端开启，打开 http://127.0.0.1:18736/lab/ 。导入 PDF 后先试译一段，再按需翻译本页或全文。按 Ctrl+C 停止。脚本也支持读取 DASHSCOPE_API_KEY。使用业务空间专属地址时，可先将 GUANLAN_BAILIAN_BASE_URL 设置为北京地域 OpenAI 兼容 Base URL，结尾为 /compatible-mode/v1。

本机网页与 GitHub Pages 的书库独立。需要迁移时先导出完整 ZIP。在本机确认翻译后，后端逐段向阿里云百炼发送原文，译文缓存在当前浏览器。按量计费请参阅[百炼价格表](https://help.aliyun.com/zh/model-studio/model-pricing)。

### 试用限制与部署

- 每次 POST /translate 接收一段英文，格式为 `{"texts":["English paragraph"]}`，返回 `{"translated":["中文段落"]}`。单段最多 8000 个 UTF-16 码元，最多输出 4096 Token。
- 每次按原文字节数加 512 和四倍输出上限预留试用点数。单来源每天 15 万点，合计每月 30 万点，UTC 切日，失败也计入。点数仅用于限流，不代表实际账单。本机重启后计数重置。
- 公共网页默认仅预览。受控部署需在 Worker 设置 DASHSCOPE_API_KEY 和随机 SALT，可选 BASE_URL。核对 ORIGIN，配置访问控制后用 GUANLAN_TRANSLATE_URL 指定 HTTPS 翻译地址并重新构建。跨域限制不能代替身份验证。Worker 使用 Durable Object 保存计数，Cloudflare 和阿里云会处理翻译请求。
