# zruledit

Built with [ZionJS](https://github.com/cexer/zionjs), zruledit is a Windows x64 editor for writing, previewing, and reusing Markdown instructions for AI coding agents.

![A release checklist in the Modern theme with Markdown source, template shortcuts and a live preview of the table and checklist](doc/screenshots/editor.png)

Edit a rule on the left, insert a template in the middle and check the result on the right. The screenshots use an English interface and sample files. See the [design guide](doc/design.md) for the planned features.

## Build and check

Use VS2022 with Desktop development with C++, the Windows SDK, zmake on PATH, and a built ZionJS checkout at ../../libraries/zionjs. Use the SDK revision with components/font.zut and matching compiler and root templates. Keep the matching SDK headers, import libraries, runtime and DLLs together. Python 3 is used by the verification scripts.

```bat
zmake.bat vs2022
build.bat
python tests/check.py
```

The build regenerates the VS2022 solution and project from zmake.lua. Run bin\zruledit.exe with no arguments to start the desktop editor. Use the whole bin directory. Generated solution files and SDK files keep their upstream names.

## Startup behavior

The executable uses the Windows GUI subsystem and the Unicode CRT entry point. Explorer launches do not create a console. CLI calls write UTF-8 to inherited pipes and files, or attach to an existing parent console for Unicode output. No second executable is required.

Interactive shells can return early for GUI executables. For synchronous output in PowerShell, use a pipeline such as `bin\zruledit.exe --version | Out-String`. In interactive Command Prompt use `start "" /wait bin\zruledit.exe --version`. Automated callers should wait for process completion and capture stdout.

## Current commands

```bat
bin\zruledit.exe --help
bin\zruledit.exe doc list
bin\zruledit.exe doc inspect --global codex
bin\zruledit.exe template list
bin\zruledit.exe template render project --params @values.json
bin\zruledit.exe template apply project --file rules.md --as client --plan-out preview.json
bin\zruledit.exe commit --plan preview.json
bin\zruledit.exe instance list --file rules.md
bin\zruledit.exe open --file rules.md
```

Use an existing disposable rules.md for the example. A parameter file for project can contain `{"target":"x86"}`. Apply, remove and detach return candidate text by default. Inspect it before committing. Use a new JSON filename for each plan. Plans contain file content and absolute paths. Keep them private and only commit plans from trusted sources. The checksum catches accidental changes, not malicious replacement.

The GUI reads summaries of known rule files locally. Theme and language dropdowns apply immediately. Use tools/icons.py with Pillow to regenerate the application icon and navigation assets. It stores settings in %APPDATA%\zruledit\settings.json and templates under %USERPROFILE%\.zruledit\templates. Saving a bundled example creates a local override. The model and assistant forms store configuration only. They do not transmit data or store API keys.

## Scope

The current build includes a Markdown source editor, virtualized Markdown preview, global shortcuts, recent files, template examples, parameter forms, nested expansion and settings. Raw HTML, link navigation and image loading are disabled. The complete command catalog, comprehensive template lifecycle management, settings draft retention, model connections and MCP execution remain open. Use the embedded help for the implemented subset.

## Desktop navigation

The Rules and Templates views use one keyboard-accessible tile per file. Type Ctrl+F to filter by name, summary or path. Escape resets the filter. Press Enter to open the first match. Focus a tile to move with the arrow keys and press Enter or Space to open it. In Settings, the highlighted row identifies the current selection. The trailing delete control appears on hover or focus and requests confirmation.

The local filetile, choiceitem, deskframe, deskheading and mdpreview components live in ui/components. Their styles are private to each component and support the three themes. The application does not patch the shared SDK.

### Find a rule file

The Win98 theme shows global instructions above recent project files. Use the path below each name to distinguish files with the same name.

![The Rules page in the Win98 theme showing global files for Codex, Claude Code and OpenCode and six recent files](doc/screenshots/files.png)

### Try a template

In this WinXP example, the template defaults to **Beta**. Selecting **Stable** and adding **Publish release notes** changes the example while leaving the source defaults intact.

![The Release template with an editable channel, three checks and the rendered example](doc/screenshots/parameters.png)

## Preview rendering

[markdown-it](https://github.com/markdown-it/markdown-it) parses the document and renders complete Markdown blocks. [Virtual Scroller](https://github.com/catamphetamine/virtual-scroller) mounts a moving window of variable-height blocks in the DOM. Headings, bold, italics, strikethrough, code fences, quotes, nested lists and tables use the library renderer. The application does not implement Markdown syntax or a scroll-range algorithm.

Opening or changing the source still requires a full parse. Moving the caret alone does not. Each top-level table or list is a single item, so an unusually large individual block may still be expensive to display. No document is sent to a rendering service.

## Dependencies

Runtime assets are in ui/vendor with the license notices for CodeMirror 5.65.21, markdown-it 14.4.1, virtual-scroller 1.16.5 and es6-shim 0.35.8. Run tools/vendor.py with Python and Node.js to refresh pinned files. Babel standalone 7.28.5 is used only during refresh to target legacy WebKit. CodeMirror inherits the source panel font for CJK fallback. Check SDK redistribution requirements before packaging.
