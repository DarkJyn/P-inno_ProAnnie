import { Fragment } from "react";
import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { stepState, useFocusStep } from "../focus";
import { Label, Panel, arr, cat, str, useEnter } from "./shared";

/** 6 thanh của tiếng Việt. "ngang" = không dấu (không vẽ thẻ dấu). */
export const TONES = ["ngang", "sắc", "huyền", "hỏi", "ngã", "nặng"] as const;
type Tone = (typeof TONES)[number];

/**
 * Dấu thanh vẽ bằng SVG (to, rõ, không phụ thuộc font): ô vuông chấm mờ tượng trưng cho chữ cái,
 * dấu đặt trên (sắc, huyền, hỏi, ngã) hoặc dưới (nặng) đúng vị trí khi viết.
 */
const TONE_PATH: Record<Exclude<Tone, "ngang">, string> = {
  sắc: "M27 20L39 6",
  huyền: "M25 6L37 20",
  hỏi: "M26 9q6-5 10 0t-4 8v3",
  ngã: "M22 15q4-7 8-2t9-2",
  nặng: "",
};

function ToneMark({ tone }: { tone: Exclude<Tone, "ngang"> }) {
  const ink = "var(--ek-color-ink, #1F2A44)";
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <rect x="18" y="26" width="28" height="26" rx="6" fill="none" stroke={ink} strokeWidth="2.5" strokeDasharray="4 4" opacity=".45" />
      {tone === "nặng" ? (
        <circle cx="32" cy="60" r="4.5" fill={ink} />
      ) : (
        <path d={TONE_PATH[tone]} fill="none" stroke={ink} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

/** Số bước của SyllableBuilder: mỗi mảnh 1 bước, dấu thanh 1 bước (nếu có), cả tiếng 1 bước. */
export function syllableStepCount(parts: number, tone: unknown): number {
  return parts + (isTone(tone) && tone !== "ngang" ? 1 : 0) + 1;
}

function isTone(t: unknown): t is Tone {
  return typeof t === "string" && (TONES as readonly string[]).includes(t);
}

function Op({ children }: { children: string }) {
  return (
    <span className="ek-eq-op" aria-hidden="true">
      {children}
    </span>
  );
}

export const SyllableBuilder = defineComponent({
  name: "SyllableBuilder",
  description:
    'Vietnamese phonics (ghép vần, grade 1): letter cards joined with + into one syllable, e.g. ["b","a"] + tone "huyền" = "bà" with a picture of the word. Steps: one per part, then the tone (if not "ngang"), then the whole word.',
  props: z.object({
    parts: z.array(z.string()).describe('2-3 pieces in reading order, e.g. ["b", "a"], ["ch", "uối"], ["c", "á"] (lowercase)'),
    word: z.string().describe('The finished syllable/word with its tone mark, e.g. "bà"'),
    picture: z.string().optional().describe("Picture key that shows the word's meaning, e.g. \"grandma\" for \"bà\""),
    tone: z.enum(TONES).optional().describe('Tone mark added after joining: ngang (none), sắc, huyền, hỏi, ngã, nặng'),
    showWord: z.boolean().optional().describe("false hides the finished word (shows ?) when the quiz asks for it"),
    title: z.string().optional().describe("Short heading, max 6 words"),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const parts = arr<string>(props.parts).map((p) => str(p)).filter(Boolean).slice(0, 4);
    const tone = isTone(props.tone) && props.tone !== "ngang" ? props.tone : null;
    const total = parts.length + (tone ? 1 : 0) + 1;
    const word = str(props.word);
    const hide = props.showWord === false;
    const enter = useEnter(total);
    const toneEnter = useEnter(parts.length);
    const st = (i: number) => stepState(focus, i, total);
    const wordState = st(total - 1);
    return (
      <Panel kind="phonics" label={str(props.title)}>
        <div className="ek-syl" role="group" aria-label={hide ? parts.join(" + ") : `${parts.join(" + ")} = ${word}`}>
          {parts.map((p, i) => (
            <Fragment key={i}>
              {i > 0 && <Op>+</Op>}
              <SylCard text={p} index={i} state={st(i)} />
            </Fragment>
          ))}
          {tone ? (
            <>
              <Op>+</Op>
              <motion.span
                className="ek-syl-card ek-syl-tone"
                data-state={st(parts.length)}
                {...toneEnter}
                aria-label={`dấu ${tone}`}
              >
                <span className="ek-syl-mark" aria-hidden="true">
                  <ToneMark tone={tone} />
                </span>
                <span className="ek-syl-tone-name">dấu {tone}</span>
              </motion.span>
            </>
          ) : null}
          <Op>=</Op>
          <motion.div className="ek-syl-word" data-state={wordState} data-hidden={hide || undefined} {...enter}>
            {props.picture && !hide ? <PictureGlyph name={props.picture} size={84} /> : null}
            <span className="ek-syl-word-text">{hide ? "?" : word}</span>
          </motion.div>
        </div>
        {props.picture && hide ? (
          <div className="ek-row">
            <PictureGlyph name={props.picture} size={72} />
            <Label size="md">Tiếng gì đây?</Label>
          </div>
        ) : null}
      </Panel>
    );
  },
});

function SylCard({ text, index, state }: { text: string; index: number; state: "active" | "dim" | "normal" }) {
  const enter = useEnter(index);
  return (
    <motion.span className="ek-syl-card" data-state={state} style={{ ["--ek-tile" as string]: cat(index + 1) }} {...enter}>
      {text}
    </motion.span>
  );
}
