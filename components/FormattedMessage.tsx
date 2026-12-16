"use client";

import React from "react";

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 text-[#0b1f3a] font-mono text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function FormattedMessage({ content }: { content: string }) {
  const blocks = content.split(/```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-800">
      {blocks.map((block, blockIdx) => {
        // Odd indices are code blocks captured by regex group
        if (blockIdx % 2 === 1) {
          return (
            <pre
              key={blockIdx}
              className="p-3 rounded-lg bg-[#0b1f3a] text-slate-100 font-mono text-xs overflow-x-auto border border-[#1a4073]"
            >
              <code>{block.trim()}</code>
            </pre>
          );
        }

        const lines = block.split("\n");
        return (
          <div key={blockIdx} className="space-y-1.5">
            {lines.map((rawLine, lineIdx) => {
              const line = rawLine.trimEnd();
              if (!line.trim()) {
                return <div key={lineIdx} className="h-1" />;
              }

              if (line.startsWith("### ")) {
                return (
                  <h4
                    key={lineIdx}
                    className="text-sm font-bold text-[#0b1f3a] pt-1"
                  >
                    {renderInlineBold(line.slice(4))}
                  </h4>
                );
              }
              if (line.startsWith("## ")) {
                return (
                  <h3
                    key={lineIdx}
                    className="text-base font-bold text-[#0b1f3a] pt-1.5"
                  >
                    {renderInlineBold(line.slice(3))}
                  </h3>
                );
              }

              const bulletMatch = line.match(/^\s*[-*]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#1a4073] shrink-0" />
                    <span>{renderInlineBold(bulletMatch[1])}</span>
                  </div>
                );
              }

              const numMatch = line.match(/^\s*(\d+\.)\s+(.+)$/);
              if (numMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-2">
                    <span className="font-semibold text-[#0b1f3a] shrink-0 min-w-[1.25rem]">
                      {numMatch[1]}
                    </span>
                    <span>{renderInlineBold(numMatch[2])}</span>
                  </div>
                );
              }

              return <p key={lineIdx}>{renderInlineBold(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
