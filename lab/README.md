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

## 翻译后台代码

默认构建时 GUANLAN_TRANSLATE_URL 为空。测试无须注册服务或填写密钥。使用 service/worker.js 与 service/wrangler.toml 的部署需要维护者另行开通 Cloudflare Workers 和 Azure Translator F0。未进行线上服务部署。

- 在 Worker 的密钥存储中设置 AZURE_KEY、AZURE_REGION 和随机 SALT。在配置文件中核对 ORIGIN。只在受控试验中启用。
- 匿名日额度按每日加盐的来源 IP 摘要计算。同一出口可能共享额度。所有用户合计每月最多预留 190 万个 UTF-16 码元，每个来源每天最多 5 万。UTC 切日，失败请求也计入预留。
- POST /translate 只接收 {"texts":["English paragraph"]}，返回 {"translated":["中文段落"]}。最多 40 段、合计 8000 个 UTF-16 码元。应用不记录正文或译文。处理过程中 Cloudflare 和 Microsoft 会收到请求数据。
- 维护者确认试验条件后将 GUANLAN_TRANSLATE_URL 设为已部署的 HTTPS 地址并重新构建。不要把任何服务密钥放进浏览器代码。默认构建保持禁用。
- 正式开放前需用至少 10 篇不同方向的论文人工核查 100 段译文，单独记录术语、数值、否定、公式和图表引用错误。模拟接口测试不能证明真实翻译质量。
