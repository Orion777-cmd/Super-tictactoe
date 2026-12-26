import { useEffect } from "react";
import { PAGES, SITE_URL } from "../seo";

function setMeta(selector: string, attr: string, value: string) {
  const el = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (el) el.setAttribute(attr, value);
}

// Keeps the title, description, canonical URL and robots directive in sync
// with the page as the user navigates client-side.
export function usePageMeta(path: keyof typeof PAGES, canonicalPath = path) {
  useEffect(() => {
    const page = PAGES[path];
    document.title = page.title;
    setMeta('meta[name="description"]', "content", page.description);
    setMeta('meta[property="og:title"]', "content", page.title);
    setMeta('meta[property="og:description"]', "content", page.description);
    setMeta('meta[property="og:url"]', "content", SITE_URL + canonicalPath);
    setMeta('link[rel="canonical"]', "href", SITE_URL + canonicalPath);
    setMeta(
      'meta[name="robots"]',
      "content",
      page.index ? "index, follow" : "noindex, follow"
    );
  }, [path, canonicalPath]);
}
