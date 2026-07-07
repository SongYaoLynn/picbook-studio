export interface FetchMagazineOptions {
  sourceUrl: string;
  out?: string;
  name?: string;
  maxPages: number;
  headful: boolean;
  resume: boolean;
}

export interface OutputPaths {
  rootDir: string;
  pagesDir: string;
  manifestPath: string;
  pdfPath: string;
  baseName: string;
}

export interface DiscoveredResource {
  url: string;
  contentType?: string;
  kind: "image" | "config" | "html" | "script" | "other";
}

export interface PageImage {
  pageNumber: number;
  url: string;
  extension: "jpg" | "jpeg" | "png";
}

export interface ManifestPage extends PageImage {
  fileName: string;
  status: "pending" | "downloaded" | "failed";
  bytes?: number;
  error?: string;
}

export interface MagazineManifest {
  sourceUrl: string;
  createdAt: string;
  updatedAt: string;
  pages: ManifestPage[];
}
