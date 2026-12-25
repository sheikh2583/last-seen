# JetBrains tools: what was used and what came of it

WebStorm 2026.3.2, with the project open, driven by Claude Code over WebStorm's built-in MCP server. Written as the work happened, dead ends included. All on 25 December 2026.

| Step | Tool | What happened | What changed |
|---|---|---|---|
| 1 | `get_repositories`, `get_project_modules`, `get_run_configurations` | One Git root, one web module, no run configurations. | A baseline. |
| 2 | `lint_files` on 14 files, after the core and simulations were written | 70 findings. 40-odd were `JSCommentMatchesSignature`: the IDE reads one `@param` a line, and the code had several on a line, so every parameter after the first had silently lost its type. The tests could not have shown this: all 52 passed. | Every JSDoc block in the project was rewritten to one tag a line and one typedef a comment. |
| 3 | `lint_files` again, `get_symbol_info` on `lock()` | Down to 20 findings. Quick documentation now shows `lock(state: Session, call: Call or null, crowd: boolean): Session`. | `process` is now imported explicitly, and the fairness results have a named type. The last few are the IDE failing to follow types through `await` and `JSON.parse`. |
| 4 | `run_inspection_kts`, `compile_inspection_kts` | Aim: a custom inspection that stops the crowd window's code from importing the answer. Failed. Even the template WebStorm itself supplies would not compile, and `idea.log` said why: "kotlin scripting engine not found". | Nothing kept: no script went into the repo that had never run. |
| 5 | A structural-search inspection in `.idea/inspectionProfiles` | Aim as above. Failed. The running IDE did not pick up a profile written from outside: first "defines duplicated name", then silence, even for a stock inspection switched on as a control. | The rule became `test/boundaries.test.js`, which runs anywhere. |
