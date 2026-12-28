<!-- template:define Build {"id":"build","version":1,"description":"Choose the target architecture and build checks.","params":{"arch":{"type":"enum","values":["x64","x86"],"default":"x64"},"checks":{"type":"list","default":["Compile","Test"]}}} -->
## Build

Target: {{arch}}

{{#each checks}}
- {{this}}
{{/each}}
<!-- template:end Build -->
