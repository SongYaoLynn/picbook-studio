export default function App() {
  return (
    <main className="app-shell">
      <section className="hero-panel" aria-labelledby="app-title">
        <div>
          <p className="eyebrow">本地处理 · 不上传 PDF</p>
          <h1 id="app-title">绘本小册子转换器</h1>
          <p className="intro">
            批量选择 PDF，转换成 A4 横向双面小册子排布，并自动旋转偶数输出页。
          </p>
        </div>
      </section>
    </main>
  );
}
