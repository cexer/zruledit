# Working on zruledit

Use English for source, comments, documentation, tests and skills. Keep translations in locale resources. Name files and directories in lowercase with underscores between words. Preserve mandated names such as AGENTS.md, external user files and names produced by zmake or third-party runtimes.

## Build and layout

- Work from the project root. Keep scratch data under .tmp/<task>/ and separate from user profiles.
- Use Windows x64, VS2022, C++17 and the sibling ZionJS SDK. Edit zmake.lua and run build.bat. Do not edit generated projects or the runtime copy in bin.
- Keep the CLI and GUI on one template engine. No arguments open the GUI. Automation must not show dialogs. Reserve stdout for command results.
- Follow the ZionJS template, build and test guides under ../../libraries/zionjs/docs/skills. Use two spaces in XML and ZUT and four in ES5. Start with standard ZionJS components and documented attributes. When they cannot express the required interaction, extend the control or implement a reusable local component in ui/components with its own scoped presentation, lifecycle and public API. Declare layouts and reusable controls in ui/app.xml. Bind data and events via public APIs. Keep page code free of page CSS, inline styles, empty ZUT wrappers, HTML strings and selectors tied to generated markup. Register component contracts in tests/check.py. Declare reusable font roles once in ui/app.xml and reference them through the font attribute. CodeMirror inherits the source panel font. Never scale the entire WebView to change text size. Never edit generated HTML.
- Keep native paths Unicode and file contents UTF-8. Treat Markdown and model output as untrusted data. Never execute templates as code. Protect hand edits and reject ambiguous writes.
- Keep assistant capability definitions separate from implementation and credentials. Never log secrets or send documents to a provider without an explicit user action.

## Verification

Run tests with isolated inputs and a hidden WebView. Never show a test window, change desktop focus, move the pointer or use the clipboard. Do not modify real global instructions or existing app data during tests. Report builds, offscreen checks and real interaction coverage separately. Preserve unrelated user edits.

