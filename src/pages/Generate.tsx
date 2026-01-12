import { useState } from "react";
import { motion } from "framer-motion";
import { Toaster } from "sonner";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { ChatInterface } from "@/components/ChatInterface";
import { PreviewPanel } from "@/components/PreviewPanel";
import { exportWebsite } from "@/lib/exportWebsite";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface FileNode {
  path: string;
  content: string;
  type: "file";
}

export default function Generate() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [files, setFiles] = useState<FileNode[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState<CurrentPrompt | null>(null);
  const { user } = useAuth();

  const handleGenerate = async (prompt: string) => {
    // Add user message
    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: prompt,
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setCurrentPrompt({ text: prompt });

    try {
      const { data, error } = await supabase.functions.invoke("generate-website", {
        body: { prompt },
      });

      if (error) {
        console.error("Supabase function error:", error);
        throw new Error(error.message || "Failed to generate website");
      }

      if (data.error) {
        throw new Error(data.error);
      }

      // Update generated files
      let newFiles: FileNode[] = data.files || [];

      // Backward compatibility for legacy backend response
      if (newFiles.length === 0 && (data.html || data.css || data.js)) {
        if (data.html) newFiles.push({ path: "index.html", content: data.html, type: "file" });
        if (data.css) newFiles.push({ path: "styles.css", content: data.css, type: "file" });
        if (data.js) newFiles.push({ path: "script.js", content: data.js, type: "file" });
      }

      setFiles(newFiles);

      // Add assistant message
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.description || "I've generated your project! Check out the file explorer in the Code tab or the live preview.",
      };
      setMessages((prev) => [...prev, assistantMessage]);

      toast.success("Website generated successfully!");
    } catch (error) {
      console.error("Error generating website:", error);

      const errorMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: error instanceof Error
          ? `Sorry, I encountered an error: ${error.message}. Please try again.`
          : "Sorry, something went wrong. Please try again.",
      };
      setMessages((prev) => [...prev, errorMessage]);

      toast.error(error instanceof Error ? error.message : "Failed to generate website");
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      await exportWebsite({
        files,
        name: "generated-project",
      });
      toast.success("Project exported successfully!");
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export project");
    }
  };

  const handleSave = async () => {
    if (!user) {
      toast.error("Please sign in to save websites");
      return;
    }

    if (files.length === 0) {
      toast.error("No website to save");
      return;
    }

    try {
      const websiteName = currentPrompt?.text.slice(0, 50) || "My Website";

      // Serialize files to JSON for storage
      // Note: You might need to update your Supabase schema to support a 'files' jsonb column
      // For now, we'll try to map it to the existing structure if possible, or just fail gracefully if schema isn't ready.
      // This is a breaking change as noted in the plan.

      // Ideally:
      // const { error } = await supabase.from("saved_websites").insert({
      //   user_id: user.id,
      //   name: websiteName,
      //   prompt: currentPrompt?.text || "",
      //   files: files, 
      // });

      // For backward compatibility with the existing schema (html, css, js), 
      // we'll try to find these files in the list.
      const htmlFile = files.find(f => f.path.endsWith(".html"))?.content || "";
      const cssFile = files.find(f => f.path.endsWith(".css"))?.content || "";
      const jsFile = files.find(f => f.path.endsWith(".js"))?.content || "";

      const { error } = await supabase.from("saved_websites").insert({
        user_id: user.id,
        name: websiteName,
        prompt: currentPrompt?.text || "",
        html: htmlFile,
        css: cssFile,
        js: jsFile,
      });

      if (error) throw error;

      toast.success("Website saved to dashboard!");
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save website");
    }
  };

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <Toaster position="top-center" theme="dark" />
      <Header />

      <main className="flex-1 flex overflow-hidden">
        {/* Chat Panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="w-full md:w-[400px] lg:w-[450px] border-r border-border flex-shrink-0"
        >
          <ChatInterface
            onGenerate={handleGenerate}
            isLoading={isLoading}
            messages={messages}
          />
        </motion.div>

        {/* Preview Panel */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="flex-1 hidden md:block"
        >
          <PreviewPanel
            files={files}
            onExport={handleExport}
            onSave={handleSave}
            canSave={!!user && files.length > 0}
          />
        </motion.div>
      </main>

      {/* Mobile Preview Toggle (visible on small screens) */}
      <div className="md:hidden fixed bottom-4 right-4 z-50">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3 }}
        >
          {/* Mobile preview would go here - keeping it simple for now */}
        </motion.div>
      </div>
    </div>
  );
}
