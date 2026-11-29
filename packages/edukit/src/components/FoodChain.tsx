import { Fragment } from "react";
import { z } from "zod";
import { defineComponent } from "@openuidev/react-lang";
import { stepState, useFocusStep } from "../focus";
import { Panel, arr, cat, pictureItem, str, type PictureItem } from "./shared";
import { ClayArrow, StepTile } from "./v2";

export const FoodChain = defineComponent({
  name: "FoodChain",
  description:
    'Food chain (chuỗi thức ăn): living things joined by arrows meaning "is food for", from the plant to the top eater, e.g. grass → rabbit → fox. 2-5 links, each link is one step.',
  props: z.object({
    links: z.array(pictureItem).describe("2-5 living things in order: plant first, then who eats it, …"),
    title: z.string().optional().describe("Short heading, max 6 words"),
  }),
  component: ({ props }) => {
    const focus = useFocusStep();
    const links = arr<PictureItem>(props.links).slice(0, 5);
    return (
      <Panel kind="food_chain" label={str(props.title)}>
        <ol className="ek-chain">
          {links.map((l, i) => {
            const state = stepState(focus, i, links.length);
            return (
              <Fragment key={i}>
                {i > 0 && (
                  <li className="ek-chain-link" aria-hidden="true">
                    <ClayArrow color={cat(i + 1)} active={state === "active"} width={52} />
                    <span>là thức ăn của</span>
                  </li>
                )}
                <li className="ek-chain-node">
                  <StepTile item={l} index={i} state={state} size={64} />
                </li>
              </Fragment>
            );
          })}
        </ol>
      </Panel>
    );
  },
});
