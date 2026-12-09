import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";

/**
 * Tiny, dependency-free markdown renderer for assistant replies.
 * Builds React elements only (no innerHTML), so model output can't inject markup.
 * Supports: paragraphs, #-headings, -/* and 1. lists, ``` code blocks,
 * **bold**, `code`, and [label](/in-app-path | https://...) links.
 */
const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/;
const UL = /^\s*[-*]\s+(.*)$/;
const OL = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^#{1,4}\s+(.*)$/;

function inline(text: string, base: string): ReactNode[] {
  return text
    .split(INLINE)
    .filter(Boolean)
    .map((part, i) => {
      const key = `${base}-${i}`;
      if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
        return (
          <code
            key={key}
            className="rounded bg-brand-50 px-1 py-0.5 text-[0.85em] text-brand-700"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      const link = LINK.exec(part);
      if (link) {
        const [, label, href] = link;
        if (href.startsWith("/") && !href.startsWith("//")) {
          return (
            <Link key={key} to={href} className="font-semibold text-brand-700 underline">
              {label}
            </Link>
          );
        }
        if (/^https?:\/\//i.test(href)) {
          return (
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="font-semibold text-brand-700 underline"
            >
              {label}
            </a>
          );
        }
        return <Fragment key={key}>{label}</Fragment>;
      }
      return <Fragment key={key}>{part}</Fragment>;
    });
}

const isSpecial = (line: string) =>
  !line.trim() ||
  line.trim().startsWith("```") ||
  UL.test(line) ||
  OL.test(line) ||
  HEADING.test(line);

export function SupportMarkdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const key = `b${blocks.length}`;

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={key}
          className="overflow-x-auto rounded-xl bg-ink/90 p-3 text-xs text-white"
        >
          <code>{code.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push(
        <p key={key} className="font-bold text-ink">
          {inline(heading[1], key)}
        </p>,
      );
      i += 1;
      continue;
    }

    if (UL.test(line) || OL.test(line)) {
      const ordered = OL.test(line);
      const matcher = ordered ? OL : UL;
      const items: string[] = [];
      while (i < lines.length && matcher.test(lines[i])) {
        items.push((matcher.exec(lines[i]) as RegExpExecArray)[1]);
        i += 1;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List
          key={key}
          className={`space-y-1 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}
        >
          {items.map((item, n) => (
            <li key={`${key}-${n}`}>{inline(item, `${key}-${n}`)}</li>
          ))}
        </List>,
      );
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && !isSpecial(lines[i])) {
      paragraph.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={key}>
        {paragraph.map((p, n) => (
          <Fragment key={`${key}-${n}`}>
            {n > 0 ? <br /> : null}
            {inline(p, `${key}-${n}`)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return <div className="space-y-2 break-words leading-relaxed">{blocks}</div>;
}
