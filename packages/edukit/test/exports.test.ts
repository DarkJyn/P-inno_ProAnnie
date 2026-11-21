import { describe, expect, it } from "vitest";
import * as edukit from "../src";

describe("package exports", () => {
  it("exposes the W2 API and re-exports W1 theme/avatar", () => {
    for (const name of [
      "edukitLibrary",
      "edukitPrompt",
      "edukitJSONSchema",
      "edukitFixtures",
      "FocusStepProvider",
      "useFocusStep",
      "PICTURE_KEYS",
      "Picture",
      "Quiz",
      "Scene",
      "isQuizAnswerEvent",
      "EduThemeProvider",
      "annieStates",
      "AnnieAvatar",
    ]) {
      expect(edukit, name).toHaveProperty(name);
    }
    expect(typeof edukit.edukitPrompt()).toBe("string");
    expect(edukit.edukitJSONSchema()).toHaveProperty("$defs");
  });
});
