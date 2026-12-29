# zruledit product design

This is the target specification. Check [current scope](../readme.md) before relying on a feature. The [review document](https://my.feishu.cn/docx/XObndZQTWolUwDx7d2YcYYvHnld) includes the original localized mockups.

## Navigation and seven views

Default to the ZionJS modern theme. Offer modern, win98 and winxp in a live theme selector. Keep both theme and language labels on the left and their dropdowns on the right. Persist both settings immediately. Use a single command strip. Keep the icon segment on the right. The left side shows the filter and file action while browsing, the Back command and file name while editing, and the localized slogan in Settings. Creating a template temporarily replaces the filter with its ID field. Center the Save and Discard pair over the middle pane. Follow both splitters and stop before the page switcher when space is limited. Enable Save for new files or edits and Discard only for edits. Confirm before discarding. Show the application mark in both the executable and the title bar. Use a compact segmented selector, a resizable sidebar, grouped settings fields and a desktop status bar. Declare shared font roles in the window XML. Use 13 px for controls and commands, 14 px for sections and Markdown source, and 12 px for secondary details. Keep the WebView at its normal scale. Ctrl+S saves from the source editor. Express the interface with standard XML controls, documented attributes, and component APIs. The Markdown editor embeds CodeMirror in a standard panel. Keep Markdown data out of executable markup.

1. **Rules.** Use a full-width tilelayout. Show cards for recognized global files, then recent project files. Include a filename, a summary and enough path information to disambiguate same-name files. Deduplicate by file identity. Support Codex, Claude Code and OpenCode. Show missing global files as drafts until saved. Opening a list must never call a model. Distinguish removing a history entry from deleting a file.
2. **Templates.** Show the entire library as tiles with names, descriptions, versions and references. Click to edit. Support create, copy, rename, archive and confirmed delete. Preserve versions required by existing rules.
3. **Template editor.** Put highlighted Markdown on the left, definitions and sample values in the center and the sample result on the right. Trial values never change defaults without an explicit action. Support child references and parameter binding.
4. **Rule editor.** Use the same three columns. Insert at the remembered caret, preserve neighboring text and select the innermost instance. The middle pane lists occurrences in document order. Live changes update only the selected instance. Block removal requires confirmation, while detach preserves the content. Support list insertion, deletion and ordering. Editing either side refreshes the preview. Preserve composition during IME input and group replacements as one undo operation.
5. **Models.** Show the settings sidebar, model list and details. Put the add control beside the list title. Configure protocol, base URL, model, timeout and a credential reference. Test tool support independently of basic connection health. Use system credential storage for secrets.
6. **Assistants.** Reuse the model layout with exactly three editable fields. Name identifies the action, description summarizes it and prompt is a multiline instruction. Built-ins summarize the current file and improve selected text. Allow creation, editing, deletion and restoring defaults.
7. **General.** Show the sidebar and language choices. Default to automatic. Use Chinese on Chinese systems and English otherwise. Manual Chinese and English choices persist. Never translate a user file, a custom prompt, CLI keys or marker syntax.

All dynamic panes have resizable dividers. Remember widths by view, with minimum sizes and reset. Model and ability rows reserve an equal trailing slot. Reveal the delete control only on hover or keyboard focus and confirm the named item before removing it. Do not select a different item on delete. Preserve settings drafts while navigating.

### Template library

Each card displays the template name, a short description, and its ID and version. Open **Release** to [try the parameters in the editor](../readme.md#try-a-template). The library below includes sample templates.

![The Templates page in English with six sample templates and a filter field](screenshots/templates.png)

## Markdown contract

Use named HTML comments outside fenced code. All three opening forms end with a matching name. Keep parameter definitions and actual values inside their Markdown files. A separate input file is optional for automation.

```markdown
<!-- template:define Build {"id":"build","version":1,"params":{"arch":{"type":"enum","values":["x64","x86"],"default":"x64"},"checks":{"type":"list","default":["Compile","Test"]}}} -->
## Build
Target: {{arch}}
{{#each checks}}
- {{this}}
{{/each}}
<!-- template:end Build -->

<!-- template:include Build {"id":"build","version":1,"as":"client","bind":{"arch":"target"},"set":{"checks":["Compile","Test"]}} -->
<!-- template:end Build -->

<!-- template:apply Build {"id":"build","version":1,"instance":"client","values":{"arch":"x64","checks":["Compile","Test"]}} -->
## Build
Target: x64
- Compile
- Test
<!-- template:end Build -->
```

Keep a stable template ID, version, sibling alias and separate occurrence identity. Definitions support text, booleans, enumerations and lists. Reject unknown keys, mismatched ends, duplicate identities, circular references and overlapping bindings. Values are data. Never evaluate them as code. Metadata is visible to tools reading the original file.

Resolve child bindings against the parent. Offer local overrides and preserve excluded children across regeneration. Lock published versions by default. Upgrade after previewing changes. When manual edits exist, compare the old expansion, current text and new expansion. Preserve independent changes and stop on conflict. If an earlier definition is missing, retain the original text and offer relinking or detaching.

### Assistant settings

Select an ability to edit its name, description and prompt. The example below shows the **Summarize** configuration. Model execution is still planned.

![The Assistants settings page showing the Summarize prompt and Save button](screenshots/assistants.png)

## Assistant execution

Use one bounded loop for OpenAI-compatible Chat Completions and Anthropic Messages. Supply the current model with tools from an in-process MCP service. No agent framework is required. Scope access to the current file header, body, full text, selection and template block. Bind requests to a document revision. Validate every argument and stage edits in memory. Return results with matching tool call IDs until completion, cancellation, timeout or a round limit. Reject repeated no-progress calls. Show differences before applying one undoable change. The user still controls the save.

## Command-line target

No arguments open the GUI. Only explicit open commands may show a window. Return one UTF-8 JSON response on stdout. Keep diagnostics on stderr. Support discovery by schema, global and file targets, stable identifiers, structured parameters and stdin. Return exit codes 0 for success, 2 for usage, 3 for missing resources, 4 for conflicts, 5 for invalid structures, 6 for model errors and 7 for I/O errors.

Target groups include document discovery, reading, inspection, validation, creation, replacement and deletion. Template commands cover listing, showing, rendering, including, applying, references, publication and archival. Instance commands cover listing, parameter changes, list edits, removal, detach and upgrades. Add model checks, assistant execution with explicit opt-in, and language configuration. Preserve preview-by-default semantics. Commit the exact reviewed result, reject stale inputs and make replay idempotent.

## Acceptance

Use isolated profiles. Insert the same template twice, alter one list, save, reopen and verify both instances. Change an unrelated paragraph and keep it through parameter edits. Exercise repeated commits, external changes, malformed fences, nested aliases, missing templates, canceled deletion, keyboard focus and localization. Verify actual IME behavior and pointer drag in an isolated interactive session separately from offscreen checks.

