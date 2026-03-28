"use client";

/**
 * ChatInput — text field + file attach + send.
 *
 * Theme: all structural colours → CSS vars.
 * Send button:   --ac-1 background, --ac-text-btn text (inverts correctly
 *                for light mode, where --ac-1 is dark blue and text is white).
 * Focus ring:    --ac-1 border.
 * Disabled:      --bd-1 background, --tx-5 text.
 */

import { useState, useRef } from "react";
import { useFileParser }    from "../hooks/useFileParser";
import { uploadJSON }       from "../services/api";

interface Props {
  sendMessage: (text: string) => void;
  isDisabled?: boolean;
}

function AttachIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
      <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="animate-spin">
      <circle cx="12" cy="12" r="10" strokeOpacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}

export default function ChatInput({ sendMessage, isDisabled = false }: Props) {
  const [text,        setText]        = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; size: number }[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { parseFile } = useFileParser();

  const isBusy = isDisabled || isUploading;

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    sendMessage(trimmed);
    setText("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploading(true);

    try {
      for (const file of files) {
        const jsonData = await parseFile(file);
        await uploadJSON({ file_name: file.name, data: jsonData });
        
        // Add to uploaded files list
        setUploadedFiles(prev => [...prev, { name: file.name, size: file.size }]);
      }
      const fileNames = files.map(f => f.name).join(", ");
      sendMessage(`File${files.length > 1 ? 's' : ''} uploaded: ${fileNames}`);
    } catch (err: any) {
      console.error("[ChatInput] Upload error:", err);
      sendMessage(`Upload failed: ${err?.message ?? "unknown error"}`);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveFile = (fileName: string) => {
    setUploadedFiles(prev => prev.filter(f => f.name !== fileName));
  };

  return (
    <div className="space-y-2">
      {/* Uploaded Files Stack - near input */}
      {uploadedFiles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {uploadedFiles.map((file) => (
            <div
              key={file.name}
              className="flex items-center gap-2 px-2 py-1 border rounded"
              style={{ 
                background: "#E3F2FD",
                borderColor: "#1E88E5"
              }}
            >
              <span style={{ color: "#1E88E5" }}><AttachIcon /></span>
              <span
                className="text-[10px] truncate"
                style={{ color: "#1565C0" }}
              >
                {file.name}
              </span>
              <button
                onClick={() => handleRemoveFile(file.name)}
                className="ml-1 font-bold"
                style={{ 
                  color: "#D32F2F",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: "0 4px"
                }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        {/* Hidden file input - allow multiple */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.json"
          multiple
          className="hidden"
          onChange={handleFileUpload}
          disabled={isBusy}
        />

        {/* Attach button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy}
          className="shrink-0 p-2.5 border transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            background:  "var(--bg-1)",
            borderColor: "var(--bd-1)",
            color:       "var(--tx-3)",
          }}
          title="Attach CSV / XLSX / JSON"
          aria-label="Attach file"
        >
          <AttachIcon />
        </button>

        {/* Text field */}
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter query..."
          disabled={isBusy}
          className="flex-1 px-4 py-2.5 border text-sm font-mono transition-colors focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            background:   "var(--bg-1)",
            borderColor:  "var(--bd-1)",
            color:        "var(--tx-2)",
          }}
        />

        {/* Send button */}
        <button
          type="button"
          onClick={handleSend}
          disabled={isBusy || !text.trim()}
          className="shrink-0 flex items-center gap-2 px-5 py-2.5 text-xs tracking-[0.15em] uppercase font-semibold transition-colors disabled:cursor-not-allowed"
          style={{
            background:  isBusy || !text.trim() ? "var(--bd-1)"         : "var(--ac-1)",
            color:       isBusy || !text.trim() ? "var(--tx-4)"         : "var(--ac-text-btn)",
          }}
          aria-label="Send message"
        >
          {isDisabled ? <Spinner /> : <SendIcon />}
          <span>{isDisabled ? "Analyzing" : "Send"}</span>
        </button>
      </div>
    </div>
  );
}
