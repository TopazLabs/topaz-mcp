import { MODELS } from "../api/models.js";

export async function handleModels(): Promise<string> {
  const grouped: Record<string, string[]> = {};

  for (const m of MODELS) {
    const cat = m.category.charAt(0).toUpperCase() + m.category.slice(1);
    if (!grouped[cat]) grouped[cat] = [];
    const extras: string[] = [];
    if (m.supports_creativity) extras.push("creativity");
    if (m.supports_prompt) extras.push("prompt");
    const suffix = extras.length ? ` [${extras.join(", ")}]` : "";
    grouped[cat].push(`  • ${m.name}${suffix} — ${m.description}`);
  }

  const sections = Object.entries(grouped).map(
    ([cat, lines]) => `**${cat} Models**\n${lines.join("\n")}`,
  );

  return sections.join("\n\n");
}
