// EduKit — thư viện hình minh họa giáo dục cho trẻ (OpenUI Lang + React).
export { edukitLibrary, edukitJSONSchema, type EdukitLibrary } from "./library";
export { edukitPrompt, KIND_TO_COMPONENT, PROMPT_EXAMPLE_KINDS } from "./prompt";
export { edukitFixtures } from "./fixtures";
export { FocusStepProvider, useFocusStep } from "./focus";
export {
  PICTURE_KEYS,
  PICTURE_CATEGORIES,
  PictureGlyph,
  resolvePicture,
  isKnownPicture,
  normalizePictureKey,
  type PictureCategory,
} from "./pictures";
export * from "./components";

// W1 (theme + nhân vật Annie)
export * from "./theme";
export * from "./assets/annie/AnnieAvatar";
