/** Mostra o texto da IA: títulos "## " e itens "- ". Sem HTML vindo do modelo. */
export function AiText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`u${blocks.length}`} className="mb-3 list-disc space-y-1 pl-5 text-sm">{list.map((l, i) => <li key={i}>{l}</li>)}</ul>);
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim().replace(/\*\*/g, "");
    if (!line) { flush(); continue; }
    if (/^#{1,4}\s/.test(line)) { flush(); blocks.push(<h3 key={`h${blocks.length}`} className="mb-1.5 mt-3 text-sm font-semibold first:mt-0">{line.replace(/^#+\s/, "")}</h3>); continue; }
    if (/^([-*•]|\d+[.)])\s/.test(line)) { list.push(line.replace(/^([-*•]|\d+[.)])\s/, "")); continue; }
    flush();
    blocks.push(<p key={`p${blocks.length}`} className="mb-2 text-sm">{line}</p>);
  }
  flush();
  return <div>{blocks}</div>;
}
