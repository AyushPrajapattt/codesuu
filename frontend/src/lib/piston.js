// piston.js — re-exports from onecompiler.js so existing import paths still work.
// Piston and Judge0 have been removed; all execution now goes through OneCompiler.
export {
  executeCode,
  LANGUAGE_VERSIONS,
  LANGUAGE_DISPLAY,
  STARTER_CODE,
} from "./onecompiler";
