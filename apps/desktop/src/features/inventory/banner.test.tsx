import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Banner } from "./ui";

describe("Banner", () => {
  it("includes a dismiss control by default", () => {
    const html = renderToStaticMarkup(
      <Banner tone="info">A price change is a scheduled record. Completed sales keep the price they used.</Banner>,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Dismiss message"');
    expect(html).toContain("A price change is a scheduled record");
  });

  it("omits dismiss when dismissible is false", () => {
    const html = renderToStaticMarkup(
      <Banner tone="error" dismissible={false}>
        Could not save.
      </Banner>,
    );
    expect(html).toContain('role="alert"');
    expect(html).not.toContain('aria-label="Dismiss message"');
  });
});
