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
