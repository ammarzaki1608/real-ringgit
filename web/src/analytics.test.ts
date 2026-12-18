import { describe, expect, it } from "vitest";
import { countUrl, isReturnAfterUpdate } from "./analytics";

const END = "https://real-ringgit.goatcounter.com/count";

describe("countUrl", () => {
  it("counts a visit by path alone, so the saved spending in the address never leaves the phone", () => {
    const url = new URL(countUrl(END, "/real-ringgit/", false, 7));
    expect(url.origin + url.pathname).toBe(END);
    expect(url.searchParams.get("p")).toBe("/real-ringgit/");
    expect(url.searchParams.get("e")).toBe("false");
    expect(url.search).not.toMatch(/sp=|inc=|pr=/);
  });

  it("counts a named event", () => {
    const url = new URL(countUrl(END, "summary-shared", true, 7));
    expect(url.searchParams.get("p")).toBe("summary-shared");
    expect(url.searchParams.get("e")).toBe("true");
    expect(url.searchParams.get("rnd")).toBe("7");
  });
});

describe("isReturnAfterUpdate", () => {
  it("is a return when someone who saw an earlier forecast update comes back to a newer one", () => {
    expect(isReturnAfterUpdate("20261103_030512", "20261203_030608")).toBe(true);
  });
  it("is not a return on a first visit or a second visit within the same update", () => {
    expect(isReturnAfterUpdate(null, "20261203_030608")).toBe(false);
    expect(isReturnAfterUpdate("20261203_030608", "20261203_030608")).toBe(false);
  });
});
