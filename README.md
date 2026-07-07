# Picbook Studio

浏览器本地绘本 PDF 小册子转换工具。

## 功能

- 批量选择本地 PDF。
- 每个 PDF 独立转换为 A4 横向小册子排布。
- 默认自动补白到 4 的倍数。
- 默认将偶数输出页整体旋转 180 度。
- 支持适配不裁切和填满可裁切两种缩放模式。
- 支持单独下载转换结果。
- 支持直接合并所有已转换结果。
- 支持将成功转换的结果打包为 ZIP。

## 隐私

PDF 文件只在浏览器本地处理，不上传到服务器。

## 开发

```bash
npm install
npm run dev
```

## 验证

```bash
npm run test
npm run lint
npm run build
```

## 在线期刊归档实验工具

> 仅用于归档你已经能在浏览器中正常预览、且有权访问的期刊页面资源。不要用它绕过登录、付费、密码、防盗链或其他访问控制。

安装依赖后可运行：

```bash
npm run fetch-magazine -- "https://example.com/flipviewerxpress.html?page=0" --out downloads/期刊名称.pdf
```

常用参数：

- `--out downloads/name.pdf`：指定输出 PDF 名称；工具会在同级目录创建 `name/` 保存原图和 `manifest.json`。
- `--name name`：指定归档目录和 PDF 基础名称。
- `--max-pages 120`：限制最多解析的页数，默认 `300`。
- `--headful`：显示浏览器窗口，便于手动观察加载过程。
- `--resume`：复用已有 `manifest.json`，跳过已下载页面。

输出结构：

```text
downloads/name/
  manifest.json
  pages/001.jpg
  pages/002.jpg
  name.pdf
```
