"use client";

import type { ReactNode } from "react";
import { useLesson, type Tool } from "./state";

export function ToolButton({
  pressed,
  onClick,
  children,
}: {
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick} className="stage-tool">
      {children}
    </button>
  );
}

/** Shade, Pen and Clear for the page's drawing. The choice is shared by every live board. */
export function BoardTools({ first = "shade" }: { first?: Tool }) {
  const { tool: chosen, setTool, clear } = useLesson();
  const tool = chosen ?? first;
  return (
    <div role="group" aria-label="Board tools" className="flex flex-wrap gap-1">
      <ToolButton pressed={tool === "shade"} onClick={() => setTool("shade")}>
        Shade
      </ToolButton>
      <ToolButton pressed={tool === "pen"} onClick={() => setTool("pen")}>
        Pen
      </ToolButton>
      <ToolButton onClick={clear}>Clear</ToolButton>
    </div>
  );
}
