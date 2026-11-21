import { z } from "zod";
import { motion } from "motion/react";
import { defineComponent } from "@openuidev/react-lang";
import { PictureGlyph } from "../pictures";
import { Label, str, useEnter } from "./shared";

const SIZES = { sm: 48, md: 72, lg: 112, xl: 160 } as const;

export const Picture = defineComponent({
  name: "Picture",
  description: "One big icon from the picture library, with an optional short caption. Use for a single object or idea.",
  props: z.object({
    name: z.string().describe('Picture key, e.g. "apple", "cloud", "frog"'),
    label: z.string().optional().describe("Caption, max 6 words"),
    size: z.enum(["sm", "md", "lg", "xl"]).optional(),
  }),
  component: ({ props }) => {
    const enter = useEnter(0);
    const size = SIZES[(props.size as keyof typeof SIZES) ?? "lg"] ?? SIZES.lg;
    const label = str(props.label);
    return (
      <motion.figure
        className="ek-picture"
        data-ek="picture"
        {...enter}
        style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}
      >
        <PictureGlyph name={props.name} size={size} title={label || str(props.name)} />
        {label ? (
          <figcaption>
            <Label size="md">{label}</Label>
          </figcaption>
        ) : null}
      </motion.figure>
    );
  },
});
