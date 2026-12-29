/**
 * A block of code, as the site shows it: highlighted on the server by
 * Sluurp's own highlighter (the one Markdown's code blocks use), so the
 * page still sends no JavaScript.
 */
declare const highlight: ((code: string, lang: string) => [string, string][]) | undefined;

export function Code({ children, title, lang = "tsx" }: { children: string; title?: string; lang?: string }) {
  const code = String(children).replace(/^\n/, "").replace(/\s+$/, "");
  const runs: [string, string][] = typeof highlight === "function" ? highlight(code, lang) : [["", code]];
  return (
    <figure className="code-block min-w-0">
      {title ? <figcaption>{title}</figcaption> : null}
      <pre className="code">
        <code>{runs.map(([kind, text], i) => (kind ? <span key={i} className={kind}>{text}</span> : text))}</code>
      </pre>
    </figure>
  );
}
