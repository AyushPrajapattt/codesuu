import Editor from "@monaco-editor/react";
import { Loader2Icon, PlayIcon } from "lucide-react";
import { LANGUAGE_DISPLAY } from "../lib/onecompiler";

function CodeEditorPanel({
  selectedLanguage, code, isRunning, onLanguageChange, onCodeChange, onRunCode, readOnly = false, languageOptions = LANGUAGE_DISPLAY
}) {
  return (
    <div className="h-full bg-base-300 flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 bg-base-100 border-t border-base-300">
        <div className="flex items-center gap-3">
          <select className="select select-sm" value={selectedLanguage} onChange={onLanguageChange}>
            {Object.entries(languageOptions).map(([key, lang]) => (
              <option key={key} value={key}>{lang.name}</option>
            ))}
          </select>
        </div>

        <button className="btn btn-primary btn-sm gap-2" disabled={isRunning} onClick={onRunCode}>
          {isRunning ? (
            <><Loader2Icon className="size-4 animate-spin" />Running...</>
          ) : (
            <><PlayIcon className="size-4" />Run Code</>
          )}
        </button>
      </div>

      <div className="flex-1">
        <Editor
          height="100%"
          language={languageOptions[selectedLanguage]?.monacoLang || LANGUAGE_DISPLAY[selectedLanguage]?.monacoLang || "plaintext"}
          value={code}
          onChange={onCodeChange}
          theme="vs-dark"
          options={{
            fontSize: 16,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            minimap: { enabled: false },
            readOnly,
            quickSuggestions: true,
          }}
        />
      </div>
    </div>
  );
}
export default CodeEditorPanel;
