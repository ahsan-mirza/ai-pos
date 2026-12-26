import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QueueNoticeBanner } from "./RegisterShell";

describe("queue notice banner", () => {
  it("stays a soft dismissible notice", () => {
    const html = renderToStaticMarkup(
      <QueueNoticeBanner notice="1 queued record has not reached the server after several tries. It will keep retrying." />,
    );
    expect(html).toContain("1 queued record");
    expect(html).toContain("Dismiss");
    expect(html).not.toContain("signed-in user");
  });
});
