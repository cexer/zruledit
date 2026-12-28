<!-- template:define Project {"id":"project","version":1,"description":"Combine project instructions and build requirements.","params":{"target":{"type":"enum","values":["x64","x86"],"default":"x64"}}} -->
# Project rules

<!-- template:include Build {"id":"build","version":1,"as":"client","bind":{"arch":"target"}} -->
<!-- template:end Build -->
<!-- template:end Project -->
