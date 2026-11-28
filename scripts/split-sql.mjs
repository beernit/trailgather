/**
 * Split a .sql file into single statements. Neon's HTTP driver accepts only
 * one statement per query. Semicolons inside quotes and comments are ignored.
 */
export function splitSql(text) {
  const out = [];
  let current = "";
  const token = /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|(\$[A-Za-z_]*\$)[\s\S]*?\1|;|[\s\S]/g;
  for (const [part] of text.matchAll(token)) {
    if (part === ";") {
      if (current.trim()) out.push(current.trim());
      current = "";
    } else if (!part.startsWith("--") && !part.startsWith("/*")) {
      current += part;
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}
