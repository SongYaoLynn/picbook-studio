import path from "node:path";
import { describe, expect, it } from "vitest";
import { planOutputPaths } from "./paths";

describe("planOutputPaths", () => {
  it("uses the pdf output name as the artifact directory name", () => {
    const planned = planOutputPaths({
      sourceUrl: "https://example.com/reader.html",
      out: "downloads/婴儿画报-2019-10.pdf",
      maxPages: 300,
      headful: false,
      resume: false,
    });

    expect(planned.baseName).toBe("婴儿画报-2019-10");
    expect(planned.rootDir).toBe(path.join("downloads", "婴儿画报-2019-10"));
    expect(planned.pagesDir).toBe(path.join("downloads", "婴儿画报-2019-10", "pages"));
    expect(planned.manifestPath).toBe(path.join("downloads", "婴儿画报-2019-10", "manifest.json"));
    expect(planned.pdfPath).toBe(path.join("downloads", "婴儿画报-2019-10", "婴儿画报-2019-10.pdf"));
  });

  it("derives a safe name from the URL when no output is specified", () => {
    const planned = planOutputPaths({
      sourceUrl: "https://example.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/flipviewerxpress.html?pswd=1&page=0",
      maxPages: 300,
      headful: false,
      resume: false,
    });

    expect(planned.baseName).toBe("magazine-yehb-2019-10");
    expect(planned.pdfPath).toBe(path.join("downloads", "magazine-yehb-2019-10", "magazine-yehb-2019-10.pdf"));
  });
});
