"use client";

import React, { useState } from "react";
import { DATASET_SCHEMA } from "@/lib/schema/dataset-schema";

interface ResearchSheetModalProps {
  screenshot: any; // The raw screenshot document from MongoDB
  onClose: () => void;
}

export default function ResearchSheetModal({ screenshot, onClose }: ResearchSheetModalProps) {
  const [showRaw, setShowRaw] = useState(false);
  const analysis = screenshot.vlmAnalysis || {};
  const metadata = screenshot.vlmMetadata || {};
  const isMock = metadata.provider === "mock-analysis-service" || screenshot.mock_analysis === true;
  const analysisVersion = isMock ? "mock-v1" : (metadata.promptVersion || "1.0.0");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-card w-full max-w-5xl max-h-[90vh] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-[var(--border-subtle)]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-card-hover)]">
          <div>
            <h2 className="text-xl font-bold m-0">Research Data Sheet</h2>
            <p className="text-muted text-sm mt-1">
              Participant: {screenshot.userName} | Game: {screenshot.gameName}
            </p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded hover:bg-[var(--bg-input)] transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-8">
          
          {/* Metadata Section */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-[var(--bg-input)] p-4 rounded-lg text-sm">
            <div>
              <span className="text-muted block mb-1">Session ID</span>
              <span className="font-mono">{screenshot.sessionId}</span>
            </div>
            <div>
              <span className="text-muted block mb-1">Screenshot #</span>
              <span className="font-bold">{screenshot.captureIndex ?? "N/A"}</span>
            </div>
            <div>
              <span className="text-muted block mb-1">Timestamp</span>
              <span>{new Date(screenshot.capturedAt).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-muted block mb-1">Processing Status</span>
              <span className="badge badge--success">Completed</span>
            </div>
          </div>

          {/* Screenshot Preview */}
          <div className="flex flex-col items-center gap-2">
            <h3 className="text-lg font-bold m-0 self-start">Screenshot Preview</h3>
            {screenshot.imageUrl ? (
              <img 
                src={screenshot.imageUrl} 
                alt="Screenshot" 
                className="max-h-[400px] w-auto rounded-lg shadow-md border border-[var(--border-subtle)]"
              />
            ) : (
              <div className="w-full h-40 bg-[var(--bg-input)] rounded flex items-center justify-center text-muted">
                No image available
              </div>
            )}
          </div>

          {/* Research Analysis Table */}
          <div>
            <h3 className="text-lg font-bold mb-4">Research Analysis</h3>
            <div className="table-container rounded-lg border border-[var(--border-subtle)]">
              <table className="w-full text-left">
                <thead className="bg-[var(--bg-card-hover)]">
                  <tr>
                    <th className="p-3 border-b border-[var(--border-subtle)] w-1/3">Research Attribute</th>
                    <th className="p-3 border-b border-[var(--border-subtle)] w-2/3">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {DATASET_SCHEMA.map((field) => (
                    <tr key={field.name} className="hover:bg-[var(--bg-input)]/50 transition-colors">
                      <td className="p-3 text-muted font-mono text-sm">{field.name}</td>
                      <td className="p-3 font-medium">
                        {analysis[field.name] !== undefined && analysis[field.name] !== null 
                          ? String(analysis[field.name])
                          : <span className="text-muted italic">null</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Processing Info & Raw JSON */}
          <div className="bg-[var(--bg-input)] rounded-lg p-4">
            <h3 className="text-md font-bold mb-3">Processing Information</h3>
            <div className="flex gap-4 mb-4 text-sm">
              <div>
                <span className="text-muted mr-2">Analysis Engine:</span>
                <span className="badge badge--primary">{isMock ? "Mock Analysis" : "VLM"}</span>
              </div>
              <div>
                <span className="text-muted mr-2">Version:</span>
                <span className="font-mono">{analysisVersion}</span>
              </div>
            </div>

            <details className="group">
              <summary className="cursor-pointer text-sm font-bold text-primary select-none">
                {showRaw ? "Hide Raw JSON" : "View Raw JSON"}
              </summary>
              <div className="mt-3 bg-[#1e1e1e] p-4 rounded-md overflow-x-auto text-xs font-mono text-[#d4d4d4]">
                <pre>{JSON.stringify(analysis, null, 2)}</pre>
              </div>
            </details>
          </div>

        </div>
      </div>
    </div>
  );
}
