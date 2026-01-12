import JSZip from "jszip";
import { saveAs } from "file-saver";

interface FileNode {
  path: string;
  content: string;
}

interface ExportOptions {
  files: FileNode[];
  name?: string;
}

export async function exportWebsite({ files, name = "generated-project" }: ExportOptions) {
  const zip = new JSZip();

  files.forEach(file => {
    zip.file(file.path, file.content);
  });

  // Generate and download
  const content = await zip.generateAsync({ type: "blob" });
  saveAs(content, `${name}.zip`);
}
