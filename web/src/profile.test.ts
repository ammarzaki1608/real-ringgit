import { describe, expect, it } from "vitest";
import golden from "./golden.json";
import { decodeProfile, encodeProfile } from "./profile";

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
