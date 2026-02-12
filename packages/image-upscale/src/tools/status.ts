import { getStatus } from "../api/client.js";

export interface StatusInput {
  process_id: string;
}

export async function handleStatus(input: StatusInput): Promise<string> {
  const status = await getStatus(input.process_id);

  const lines = [
    `Process ID: ${status.process_id}`,
    `Status: ${status.status}`,
  ];

  if (status.progress !== undefined) {
    lines.push(`Progress: ${Math.round(status.progress * 100)}%`);
  }
  if (status.eta_seconds !== undefined) {
    lines.push(`ETA: ${status.eta_seconds}s`);
  }
  if (status.error) {
    lines.push(`Error: ${status.error}`);
  }
  if (status.download_url) {
    lines.push(`Download URL: ${status.download_url}`);
  }

  return lines.join("\n");
}
