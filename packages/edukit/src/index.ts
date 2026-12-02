// EduKit — thư viện hình minh họa giáo dục cho trẻ (OpenUI Lang + React).
export { edukitLibrary, edukitLibraryFor, edukitJSONSchema, type EdukitLibrary } from "./library";
export { edukitPrompt, examplesFor, KIND_TO_COMPONENT, KIND_COMPONENTS, PROMPT_EXAMPLE_KINDS, PROMPT_EXTRA_EXAMPLES, DIORAMA_KINDS } from "./prompt";
export { DIORAMA_PLACES, DIORAMA_FX, type DioramaPlace } from "./diorama/vocab";
export { edukitFixtures } from "./fixtures";
export { DIORAMA_DEMOS, type DioramaDemo } from "./fixtures/dioramas";
export { FocusStepProvider, useFocusStep } from "./focus";
export { PlanProvider, usePlanInfo, type PlanInfo } from "./plan";
export { expandSteps, expandQuiz, type ExpandedStep } from "./diorama/compact";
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
