import { describe, expect, it } from "vitest";
import { resolvePageImages } from "./pageUrls";

describe("resolvePageImages", () => {
  it("orders observed page images by numeric file name", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/files/page/2.jpg" },
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg" },
      ],
      300,
    );

    expect(pages).toEqual([
      { pageNumber: 1, url: "https://cdn.example.com/files/page/1.jpg", extension: "jpg" },
      { pageNumber: 2, url: "https://cdn.example.com/files/page/2.jpg", extension: "jpg" },
    ]);
  });

  it("deduplicates equivalent image URLs without query string noise", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg?ts=1" },
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg?ts=2" },
      ],
      300,
    );

    expect(pages).toHaveLength(1);
    expect(pages[0]?.url).toBe("https://cdn.example.com/files/page/1.jpg?ts=1");
  });

  it("ignores non-page icons and unsupported formats", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/assets/loading.gif" },
        { kind: "image", url: "https://cdn.example.com/assets/logo.png" },
        { kind: "script", url: "https://cdn.example.com/app.js" },
      ],
      300,
    );

    expect(pages).toEqual([]);
  });

  it("respects maxPages", () => {
    const pages = resolvePageImages(
      [
        { kind: "image", url: "https://cdn.example.com/files/page/1.jpg" },
        { kind: "image", url: "https://cdn.example.com/files/page/2.jpg" },
      ],
      1,
    );

    expect(pages).toHaveLength(1);
  });

  it("orders fliphtml5 tablet normal images by spread and side", () => {
    const pages = resolvePageImages(
      [
        {
          kind: "image",
          url: "https://shoutu.61read.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/html5/tablet/normal/yehb800SL_2_r.jpg",
        },
        {
          kind: "image",
          url: "https://shoutu.61read.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/html5/tablet/normal/yehb800SL_1.jpg",
        },
        {
          kind: "image",
          url: "https://shoutu.61read.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/html5/tablet/normal/yehb800SL_2_l.jpg",
        },
      ],
      300,
    );

    expect(pages).toEqual([
      {
        pageNumber: 1,
        url: "https://shoutu.61read.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/html5/tablet/normal/yehb800SL_1.jpg",
        extension: "jpg",
      },
      {
        pageNumber: 2,
        url: "https://shoutu.61read.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/html5/tablet/normal/yehb800SL_2_l.jpg",
        extension: "jpg",
      },
      {
        pageNumber: 3,
        url: "https://shoutu.61read.com/fliphtml5/password/main/qikan/yehb/2019/10/800/web/html5/tablet/normal/yehb800SL_2_r.jpg",
        extension: "jpg",
      },
    ]);
  });
});
