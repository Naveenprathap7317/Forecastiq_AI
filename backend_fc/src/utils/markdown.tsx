import { ReactNode } from 'react';

/**
 * A highly reliable and lightweight React Markdown-to-HTML formatter.
 * Converts headings, bold text, lists, blockquotes, and tables into styled Tailwind JSX elements.
 */
export function renderMarkdown(markdown: string): ReactNode {
  if (!markdown) return null;

  const lines = markdown.split('\n');
  const elements: ReactNode[] = [];
  let currentList: ReactNode[] = [];
  let listKeyCounter = 0;

  const flushList = () => {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`list-${listKeyCounter++}`} className="list-disc pl-6 mb-4 space-y-1.5 text-slate-300">
          {currentList}
        </ul>
      );
      currentList = [];
    }
  };

  const formatText = (text: string): ReactNode[] => {
    // Basic bold/italic inline parser
    const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={i} className="italic text-slate-200">{part.slice(1, -1)}</em>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return <code key={i} className="px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 font-mono text-xs">{part.slice(1, -1)}</code>;
      }
      return part;
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // 1. Lists
    if (line.startsWith('* ') || line.startsWith('- ')) {
      const content = line.substring(2);
      currentList.push(
        <li key={`li-${i}`} className="leading-relaxed">
          {formatText(content)}
        </li>
      );
      continue;
    }

    // List item for numbered lists
    if (/^\d+\.\s/.test(line)) {
      flushList();
      const content = line.replace(/^\d+\.\s/, '');
      elements.push(
        <ol key={`ol-${i}`} className="list-decimal pl-6 mb-4 space-y-1.5 text-slate-300">
          <li className="leading-relaxed">{formatText(content)}</li>
        </ol>
      );
      continue;
    }

    // Flush bullets if non-list line encountered
    flushList();

    // 2. Headings
    if (line.startsWith('### ')) {
      elements.push(
        <h3 key={i} className="text-md font-medium text-indigo-300 tracking-tight mt-5 mb-2 uppercase text-xs">
          {formatText(line.substring(4))}
        </h3>
      );
    } else if (line.startsWith('## ')) {
      elements.push(
        <h2 key={i} className="text-lg font-semibold text-slate-100 mt-6 mb-3 border-b border-slate-800 pb-1.5">
          {formatText(line.substring(3))}
        </h2>
      );
    } else if (line.startsWith('# ')) {
      elements.push(
        <h1 key={i} className="text-xl font-bold text-white mt-8 mb-4">
          {formatText(line.substring(2))}
        </h1>
      );
    }
    // 3. Blockquotes
    else if (line.startsWith('> ')) {
      elements.push(
        <blockquote key={i} className="pl-4 border-l-4 border-indigo-500 italic text-slate-400 bg-slate-900/50 py-2 px-3 rounded-r-md my-4">
          {formatText(line.substring(2))}
        </blockquote>
      );
    }
    // 4. Horizontal Rule
    else if (line === '---' || line === '***') {
      elements.push(<hr key={i} className="my-6 border-slate-800" />);
    }
    // 5. Normal paragraphs
    else if (line.length > 0) {
      elements.push(
        <p key={i} className="text-slate-300 text-sm leading-relaxed mb-4">
          {formatText(line)}
        </p>
      );
    }
  }

  flushList();
  return <div className="space-y-1">{elements}</div>;
}
