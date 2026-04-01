import * as Print from "expo-print";
import { File } from "expo-file-system";
import { Asset } from "expo-asset";

let _logoDataUri: string | null = null;

async function getLogoDataUri(): Promise<string> {
  if (_logoDataUri !== null) return _logoDataUri;
  const asset = Asset.fromModule(require("@/assets/images/Logo.png"));
  await asset.downloadAsync();
  if (!asset.localUri) return "";
  const base64 = await new File(asset.localUri).base64();
  _logoDataUri = `data:image/png;base64,${base64}`;
  return _logoDataUri;
}

export interface ExportMessagePdfOptions {
  messageContent: string;
  childName?: string;
  subject?: string;
}

function markdownToHtml(text: string): string {
  const lines = text.split("\n");
  const output: string[] = [];
  let inList = false;
  let inOrderedList = false;
  let inCodeBlock = false;
  let codeBlockContent = "";

  const escapeHtml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const processInline = (line: string): string => {
    let result = escapeHtml(line);
    // Bold
    result = result.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    // Italic
    result = result.replace(/\*(.+?)\*/g, "<em>$1</em>");
    // Inline code
    result = result.replace(/`(.+?)`/g, "<code>$1</code>");
    return result;
  };

  for (const rawLine of lines) {
    const line = rawLine;

    // Fenced code blocks
    if (line.trim().startsWith("```")) {
      if (!inCodeBlock) {
        if (inList) {
          output.push("</ul>");
          inList = false;
        }
        if (inOrderedList) {
          output.push("</ol>");
          inOrderedList = false;
        }
        inCodeBlock = true;
        codeBlockContent = "";
      } else {
        inCodeBlock = false;
        output.push(`<pre><code>${escapeHtml(codeBlockContent)}</code></pre>`);
        codeBlockContent = "";
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent += (codeBlockContent ? "\n" : "") + line;
      continue;
    }

    // Headings
    const h3 = line.match(/^###\s+(.+)/);
    if (h3) {
      if (inList) {
        output.push("</ul>");
        inList = false;
      }
      if (inOrderedList) {
        output.push("</ol>");
        inOrderedList = false;
      }
      output.push(`<h3>${processInline(h3[1])}</h3>`);
      continue;
    }
    const h2 = line.match(/^##\s+(.+)/);
    if (h2) {
      if (inList) {
        output.push("</ul>");
        inList = false;
      }
      if (inOrderedList) {
        output.push("</ol>");
        inOrderedList = false;
      }
      output.push(`<h2>${processInline(h2[1])}</h2>`);
      continue;
    }
    const h1 = line.match(/^#\s+(.+)/);
    if (h1) {
      if (inList) {
        output.push("</ul>");
        inList = false;
      }
      if (inOrderedList) {
        output.push("</ol>");
        inOrderedList = false;
      }
      output.push(`<h1>${processInline(h1[1])}</h1>`);
      continue;
    }

    // Unordered list
    const ul = line.match(/^[-*]\s+(.+)/);
    if (ul) {
      if (inOrderedList) {
        output.push("</ol>");
        inOrderedList = false;
      }
      if (!inList) {
        output.push("<ul>");
        inList = true;
      }
      output.push(`<li>${processInline(ul[1])}</li>`);
      continue;
    }

    // Ordered list
    const ol = line.match(/^\d+\.\s+(.+)/);
    if (ol) {
      if (inList) {
        output.push("</ul>");
        inList = false;
      }
      if (!inOrderedList) {
        output.push("<ol>");
        inOrderedList = true;
      }
      output.push(`<li>${processInline(ol[1])}</li>`);
      continue;
    }

    // Close open lists before other content
    if (inList) {
      output.push("</ul>");
      inList = false;
    }
    if (inOrderedList) {
      output.push("</ol>");
      inOrderedList = false;
    }

    // Empty line
    if (line.trim() === "") {
      output.push("<br/>");
      continue;
    }

    output.push(`<p>${processInline(line)}</p>`);
  }

  if (inList) output.push("</ul>");
  if (inOrderedList) output.push("</ol>");

  return output.join("\n");
}

export async function exportMessageToPdf(
  options: ExportMessagePdfOptions,
): Promise<string> {
  const { messageContent, childName, subject } = options;

  let logoDataUri = "";
  try {
    logoDataUri = await getLogoDataUri();
  } catch {
    // Logo embedding failed — continue without it
  }

  const dateStr = new Date().toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const metaChips: string[] = [];
  if (childName)
    metaChips.push(`<span class="chip">Élève : ${childName}</span>`);
  if (subject) metaChips.push(`<span class="chip">Sujet : ${subject}</span>`);
  const metaHtml =
    metaChips.length > 0 ? `<div class="meta">${metaChips.join("")}</div>` : "";

  const htmlContent = markdownToHtml(messageContent);

  const logoHtml = logoDataUri
    ? `<img src="${logoDataUri}" class="logo" />`
    : "";

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <style>
    body {
      font-family: Helvetica, Arial, sans-serif;
      color: #1E293B;
      line-height: 1.75;
      font-size: 14px;
      margin: 0;
      padding: 0;
    }
    /* Table layout makes thead repeat on every printed page */
    table.page-wrap {
      width: 100%;
      border-collapse: collapse;
    }
    thead.page-header {
      display: table-header-group;
    }
    tfoot.page-footer {
      display: table-footer-group;
    }
    tbody.page-body {
      display: table-row-group;
    }
    .header-cell {
      padding: 28px 48px 16px 48px;
      border-bottom: 2px solid #8B5CF6;
    }
    .header-inner {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo {
      width: 34px;
      height: 34px;
      object-fit: contain;
    }
    .platform-name {
      font-size: 19px;
      font-weight: 700;
      color: #8B5CF6;
      margin: 0;
    }
    .body-cell {
      padding: 24px 48px 0 48px;
    }
    .footer-cell {
      padding: 0 48px 28px 48px;
    }
    .meta {
      margin-bottom: 20px;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .chip {
      background: #F1F5F9;
      color: #475569;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
      border: 1px solid #E2E8F0;
    }
    .content h1 { font-size: 20px; color: #334155; margin-top: 20px; margin-bottom: 8px; }
    .content h2 { font-size: 17px; color: #334155; margin-top: 18px; margin-bottom: 6px; }
    .content h3 { font-size: 15px; color: #475569; margin-top: 14px; margin-bottom: 4px; }
    .content p { margin: 8px 0; }
    .content ul, .content ol { padding-left: 24px; margin: 10px 0; }
    .content li { margin-bottom: 6px; }
    .content code {
      background: #F1F5F9;
      color: #6D28D9;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 13px;
      font-family: monospace;
    }
    .content pre {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 16px 20px;
      overflow-x: auto;
      margin: 14px 0;
    }
    .content pre code {
      background: none;
      color: #1E293B;
      padding: 0;
    }
    .content strong { color: #1E293B; }
    .watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-35deg);
      font-size: 72px;
      font-weight: 900;
      color: rgba(139, 92, 246, 0.06);
      white-space: nowrap;
      pointer-events: none;
      z-index: -1;
    }
    @page {
      @bottom-right {
        content: "Page " counter(page) " / " counter(pages);
        font-family: Helvetica, Arial, sans-serif;
        font-size: 10px;
        color: #94A3B8;
      }
    }
    .footer-content {
      margin-top: 40px;
      padding-top: 14px;
      border-top: 1px solid #E2E8F0;
      color: #94A3B8;
      font-size: 11px;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="watermark">OumiSchool</div>
  <table class="page-wrap">
    <thead class="page-header">
      <tr>
        <th class="header-cell">
          <div class="header-inner">
            ${logoHtml}
            <p class="platform-name">OumiSchool</p>
          </div>
        </th>
      </tr>
    </thead>
    <tfoot class="page-footer">
      <tr>
        <td class="footer-cell">
          <div class="footer-content">
            Généré le ${dateStr} &bull; Propulsé par OumiSchool AI
          </div>
        </td>
      </tr>
    </tfoot>
    <tbody class="page-body">
      <tr>
        <td class="body-cell">
          ${metaHtml}
          <div class="content">
            ${htmlContent}
          </div>
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}
