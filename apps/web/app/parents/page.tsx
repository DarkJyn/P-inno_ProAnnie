import type { Metadata } from "next";
import { ParentsScreen } from "./ParentsScreen";

export const metadata: Metadata = { title: "Góc ba mẹ · ProAnnie" };

export default function Page() {
  return <ParentsScreen />;
}
