"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

interface LatexMarkdownProps {
  content: string;
}

export function LatexMarkdown({ content }: LatexMarkdownProps) {
  if (!content) return null;

  return (
    <div className="prose prose-xs max-w-none text-xs leading-relaxed font-sans text-slate-800 space-y-2">
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          strong: ({ node, ...props }) => <strong className="font-bold text-slate-900" {...props} />,
          em: ({ node, ...props }) => <em className="italic text-slate-800" {...props} />,
          h1: ({ node, ...props }) => <h1 className="text-base font-bold text-slate-900 my-2" {...props} />,
          h2: ({ node, ...props }) => <h2 className="text-sm font-bold text-slate-900 my-1.5" {...props} />,
          h3: ({ node, ...props }) => <h3 className="text-xs font-bold text-slate-900 my-1" {...props} />,
          ul: ({ node, ...props }) => <ul className="list-disc list-inside space-y-1 my-1.5 text-slate-700" {...props} />,
          ol: ({ node, ...props }) => <ol className="list-decimal list-inside space-y-1 my-1.5 text-slate-700" {...props} />,
          li: ({ node, ...props }) => <li className="text-xs leading-normal" {...props} />,
          code: ({ node, className, children, ...props }) => {
            const isInline = !className;
            return isInline ? (
              <code className="bg-slate-100 border border-slate-200 text-indigo-600 font-mono text-[11px] px-1.5 py-0.5 rounded" {...props}>
                {children}
              </code>
            ) : (
              <code className="block bg-slate-900 text-indigo-300 font-mono text-[11px] p-3 rounded-xl overflow-x-auto my-2" {...props}>
                {children}
              </code>
            );
          },
          p: ({ node, ...props }) => <p className="mb-1.5 leading-relaxed" {...props} />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
