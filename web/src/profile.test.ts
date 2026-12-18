import { describe, expect, it } from "vitest";
import golden from "./golden.json";
import { decodeProfile, defaultProfile, encodeProfile, profileToSearch, startingProfile } from "./profile";

// Links saved from the Streamlit app must open the same profile here.
describe("saved links decode exactly like the Python app", () => {
  for (const c of golden.links) {
    it(JSON.stringify(c.params), () => {
      const [profile, fromUrl] = decodeProfile(c.params as Record<string, string>);
      expect(profile).toEqual(c.profile);
      expect(fromUrl).toBe(c.from_url);
      expect(encodeProfile(profile)).toEqual(c.encoded);
    });
  }
});

// An app opened from the home screen starts without the saved link, so the
// last profile is also kept on the phone (never sent anywhere).
describe("startingProfile", () => {
  const mine = { ...defaultProfile("Johor"), income: 7200, spending: { ...defaultProfile().spending, "01": 1300 } };

  it("prefers a profile in the link, so a shared link always wins", () => {
    const [p, from] = startingProfile(profileToSearch(mine), profileToSearch(defaultProfile("Sabah")));
    expect(p).toEqual(mine);
    expect(from).toBe("link");
  });

  it("falls back to the one kept on the phone when the link has none", () => {
    const [p, from] = startingProfile("", profileToSearch(mine));
    expect(p).toEqual(mine);
    expect(from).toBe("phone");
  });

  it("starts from the example household when there is neither, or the kept one is unreadable", () => {
    expect(startingProfile("", null)).toEqual([defaultProfile(), "example"]);
    expect(startingProfile("?utm=x", "garbage")).toEqual([defaultProfile(), "example"]);
  });
});
