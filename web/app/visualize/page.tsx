import type { Metadata } from "next";
import Visualizer from "@/components/Visualizer";
import { SiteHeader } from "../nav";
import "./visualizer.css";

export const metadata: Metadata = {
  title: "See Your Code: visualize Python",
  description: "Paste any Python code and step through it line by line with drawn arrays, trees, graphs and heaps.",
  alternates: { canonical: "/visualize" },
};

// Full-height on wide screens: the editor and the drawing scroll inside their panels.
export default function Page() {
  return (
    <div className="flex flex-col min-[801px]:h-dvh">
      <SiteHeader wide />
      <Visualizer />
    </div>
  );
}
