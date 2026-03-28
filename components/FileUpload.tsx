"use client";

import { useState } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";

interface UploadedFile {
  name: string;
  size: number;
  uploadedAt: Date;
}

export default function FileUpload({ sendMessage }: any) {

  const [loading, setLoading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);

  // 🔥 Parse File (CSV + Excel)
  const parseFile = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {

      const name = file.name.toLowerCase();

      // ✅ CSV
      if (name.endsWith(".csv")) {
        Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => resolve(results.data),
          error: (err) => reject(err),
        });
      }

      // ✅ Excel
      else if (name.endsWith(".xlsx")) {
        const reader = new FileReader();

        reader.onload = (e: any) => {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: "array" });

          const sheetName = workbook.SheetNames[0];
          const sheet = workbook.Sheets[sheetName];

          const jsonData = XLSX.utils.sheet_to_json(sheet);

          resolve(jsonData);
        };

        reader.readAsArrayBuffer(file);
      }

      // ❌ Unsupported
      else {
        reject("Only CSV or Excel files allowed");
      }
    });
  };

  // 🔥 Upload Handler - handles both single and multiple files
  const handleUpload = async (e: any) => {
    const files = Array.from(e.target.files) as File[];
    if (files.length === 0) return;

    try {
      setLoading(true);

      // Parse all files
      const allData = [];
      for (const file of files) {
        const jsonData = await parseFile(file);
        allData.push({
          file_name: file.name,
          data: jsonData
        });
      }

      // Send ALL files to backend
      const res = await fetch("http://localhost:8000/api/upload-json", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          files: allData  // Changed from single file to array
        })
      });

      if (!res.ok) throw new Error("Upload failed");

      const result = await res.json();
      console.log("Upload:", result);

      // Add files to uploaded list (don't replace)
      const newFiles: UploadedFile[] = files.map(file => ({
        name: file.name,
        size: file.size,
        uploadedAt: new Date()
      }));

      setUploadedFiles(prev => [...prev, ...newFiles]);

      const fileNames = files.map(f => f.name).join(", ");
      sendMessage(`${files.length > 1 ? "Files" : "File"} uploaded: ${fileNames} ✅`);

    } catch (err: any) {
      console.error(err);
      sendMessage(err.message || "Upload failed ❌");
    } finally {
      setLoading(false);
    }
  };

  // Remove individual file
  const handleRemoveFile = (fileName: string) => {
    setUploadedFiles(prev => prev.filter(f => f.name !== fileName));
    sendMessage(`File removed: ${fileName}`);
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>

      {/* UPLOADED FILES LIST */}
      {uploadedFiles.length > 0 && (
        <div style={{ 
          display: "flex", 
          flexDirection: "column", 
          gap: "6px",
          padding: "8px",
          background: "#f0f4f8",
          borderRadius: "6px",
          border: "1px solid #d0dce6"
        }}>
          <p style={{ fontSize: "11px", fontWeight: "600", color: "#666", margin: "0 0 4px 0" }}>
            UPLOADED FILES ({uploadedFiles.length})
          </p>
          {uploadedFiles.map((file) => (
            <div
              key={file.name}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "6px 8px",
                background: "#fff",
                borderRadius: "4px",
                border: "1px solid #e0e6f2",
                fontSize: "12px"
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: "500", color: "#333", marginBottom: "2px" }}>
                  📁 {file.name}
                </div>
                <div style={{ fontSize: "10px", color: "#999" }}>
                  {formatFileSize(file.size)}
                </div>
              </div>
              <button
                onClick={() => handleRemoveFile(file.name)}
                style={{
                  padding: "4px 8px",
                  background: "#fee",
                  border: "1px solid #fcc",
                  borderRadius: "3px",
                  cursor: "pointer",
                  fontSize: "11px",
                  color: "#d32f2f",
                  fontWeight: "500"
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {/* FILE INPUT - Allow multiple */}
      <input
        type="file"
        accept=".csv, .xlsx"
        multiple
        onChange={handleUpload}
        style={{
          padding: "8px",
          border: "1px solid #ccc",
          borderRadius: "6px",
          cursor: "pointer"
        }}
      />

      {/* LOADING */}
      {loading && (
        <span style={{ fontSize: "12px", color: "#999" }}>
          Uploading & processing...
        </span>
      )}

    </div>
  );
}