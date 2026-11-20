import type { Metadata } from "next";
import Visualizer from "@/components/Visualizer";
import "./visualizer.css";

export const metadata: Metadata = {
  title: "See Your Code",
  description: "Paste Python code and step through it line by line with drawn arrays, trees, graphs and heaps.",
};

// Full-height on wide screens: the editor and the drawing scroll inside their panels.
// The job search (CareerSweep) is paused: its pages and the nav that linked them live in archive/jobs/.
export default function Page() {
  return (
    <div className="flex flex-col min-[801px]:h-dvh">
      <Visualizer />
    </div>
  );
}
