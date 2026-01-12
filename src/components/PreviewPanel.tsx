import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Monitor, Tablet, Smartphone, Code, Eye, Download, Copy, Check, Save, File, Folder } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";

interface FileNode {
  path: string;
  content: string;
}

interface PreviewPanelProps {
  files: FileNode[];
  onExport: () => void;
  onSave?: () => void;
  canSave?: boolean;
}

type ViewportSize = "desktop" | "tablet" | "mobile";
type ViewMode = "preview" | "code";

const viewportSizes: Record<ViewportSize, { width: string; icon: React.ReactNode }> = {
  desktop: { width: "100%", icon: <Monitor className="w-4 h-4" /> },
  tablet: { width: "768px", icon: <Tablet className="w-4 h-4" /> },
  mobile: { width: "375px", icon: <Smartphone className="w-4 h-4" /> },
};

export function PreviewPanel({ files, onExport, onSave, canSave }: PreviewPanelProps) {
  const [viewport, setViewport] = useState<ViewportSize>("desktop");
  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<FileNode | null>(null);

  useEffect(() => {
    if (files.length > 0 && !selectedFile) {
      setSelectedFile(files[0]);
    }
  }, [files, selectedFile]);

  // Logic to find entry point for preview
  const previewHtml = useMemo(() => {
    const startFile = files.find(f => f.path.endsWith("index.html")) || files.find(f => f.path.endsWith(".html"));

    if (!startFile) return "";

    let html = startFile.content;

    // Simple relative path resolution for CSS/JS injection (for preview only)
    files.forEach(file => {
      if (file.path.endsWith(".css")) {
        const fileName = file.path.split('/').pop();
        if (fileName) {
          const regex = new RegExp(`href=["']\\.?/?${fileName}["']`, 'g');
          html = html.replace(regex, `href="javascript:void(0)" style="${file.content}"`);
        }
      }
      if (file.path.endsWith(".js")) {
        const fileName = file.path.split('/').pop();
        if (fileName) {
          const regex = new RegExp(`src=["']\\.?/?${fileName}["']`, 'g');
          html = html.replace(regex, `src="javascript:void(0)" id="${fileName}-injected"`);
        }
      }
    });

    // Inject CSS
    const cssContent = files.filter(f => f.path.endsWith(".css")).map(f => f.content).join("\\n");
    if (cssContent) {
      if (html.includes("</head>")) {
        html = html.replace("</head>", `<style>${cssContent}</style></head>`);
      } else {
        html += `<style>${cssContent}</style>`;
      }
    }

    // Inject JS
    const jsContent = files.filter(f => f.path.endsWith(".js")).map(f => f.content).join("\\n");
    if (jsContent) {
      if (html.includes("</body>")) {
        html = html.replace("</body>", `<script>${jsContent}</script></body>`);
      } else {
        html += `<script>${jsContent}</script>`;
      }
    }

    return html;
  }, [files]);


  const handleCopy = async (code: string, path: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedFile(path);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedFile(null), 2000);
  };

  const hasContent = files.length > 0;

  return (
    <div className="flex flex-col h-full bg-card">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Button
            variant={viewMode === "preview" ? "default" : "ghost"}
            size="sm"
            onClick={() => setViewMode("preview")}
            className="gap-2"
          >
            <Eye className="w-4 h-4" />
            Preview
          </Button>
          <Button
            variant={viewMode === "code" ? "default" : "ghost"}
            size="sm"
            onClick={() => setViewMode("code")}
            className="gap-2"
          >
            <Code className="w-4 h-4" />
            Code
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {viewMode === "preview" && (
            <div className="flex items-center gap-1 glass rounded-lg p-1">
              {(Object.keys(viewportSizes) as ViewportSize[]).map((size) => (
                <Button
                  key={size}
                  variant={viewport === size ? "default" : "ghost"}
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setViewport(size)}
                >
                  {viewportSizes[size].icon}
                </Button>
              ))}
            </div>
          )}

          {onSave && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onSave}
              disabled={!canSave}
              className="gap-2"
            >
              <Save className="w-4 h-4" />
              Save
            </Button>
          )}

          <Button
            variant="hero"
            size="sm"
            onClick={onExport}
            disabled={!hasContent}
            className="gap-2"
          >
            <Download className="w-4 h-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-hidden p-4">
        <AnimatePresence mode="wait">
          {!hasContent ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center text-center"
            >
              <div className="w-24 h-24 rounded-2xl bg-secondary flex items-center justify-center mb-4">
                <Code className="w-12 h-12 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-medium mb-2">No Preview Yet</h3>
              <p className="text-sm text-muted-foreground max-w-xs">
                Describe the website you want to create in the chat, and the preview will appear here.
              </p>
            </motion.div>
          ) : viewMode === "preview" ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex justify-center"
            >
              <div
                className={cn(
                  "h-full bg-background rounded-lg overflow-hidden border border-border shadow-card transition-all duration-300",
                  viewport === "desktop" && "w-full",
                  viewport === "tablet" && "w-[768px]",
                  viewport === "mobile" && "w-[375px]"
                )}
              >
                {previewHtml ? (
                  <iframe
                    srcDoc={previewHtml}
                    className="w-full h-full bg-background"
                    title="Website Preview"
                    sandbox="allow-scripts"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    No HTML entry point found for preview. Check the "Code" tab.
                  </div>
                )}

              </div>
            </motion.div>
          ) : (
            <motion.div
              key="code"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex gap-4"
            >
              {/* File Explorer Sidebar */}
              <div className="w-64 bg-card border border-border rounded-lg overflow-hidden flex flex-col">
                <div className="p-3 border-b border-border bg-muted/50">
                  <h4 className="text-sm font-medium">Files</h4>
                </div>
                <ScrollArea className="flex-1">
                  <div className="p-2 space-y-1">
                    {files.map((file) => (
                      <button
                        key={file.path}
                        onClick={() => setSelectedFile(file)}
                        className={cn(
                          "w-full flex items-center gap-2 px-3 py-2 text-sm rounded-md transition-colors text-left",
                          selectedFile?.path === file.path
                            ? "bg-primary/10 text-primary font-medium"
                            : "hover:bg-muted text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <File className="w-4 h-4 shrink-0" />
                        <span className="truncate">{file.path}</span>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {/* Code Viewer */}
              <div className="flex-1 rounded-lg border border-border overflow-hidden flex flex-col bg-secondary">
                {selectedFile ? (
                  <>
                    <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-muted/30">
                      <span className="text-sm font-mono text-muted-foreground">{selectedFile.path}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-2 h-8"
                        onClick={() => handleCopy(selectedFile.content, selectedFile.path)}
                      >
                        {copiedFile === selectedFile.path ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </Button>
                    </div>
                    <ScrollArea className="flex-1 w-full">
                      <pre className="p-4 text-sm font-mono">
                        <code className="text-foreground whitespace-pre-wrap break-all">
                          {selectedFile.content}
                        </code>
                      </pre>
                    </ScrollArea>
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center text-muted-foreground">
                    Select a file to view content
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
