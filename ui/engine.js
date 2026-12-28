var Rules = (function () {
    "use strict";
    var own = Object.prototype.hasOwnProperty;
    function check(ok, message, code) {
        if (!ok) {
            var error = new Error(message);
            error.status = code || 5;
            throw error;
        }
    }
    function io(action, data) {
        var response = typeof requestNative === "function" ?
            JSON.parse(requestNative(action, JSON.stringify(data || {}))) : ZionJS.call(action, data || {});
        check(!response.error, response.error, response.error === "File changed on disk" ? 4 : 7);
        return response;
    }
    var env = io("init");
    var globals = {
        codex: env.home + "\\.codex\\AGENTS.md",
        claude: env.home + "\\.claude\\CLAUDE.md",
        opencode: env.home + "\\.config\\opencode\\AGENTS.md"
    };
    function read(path) {
        var file = io("read", {path:path});
        file.path = path;
        file.old = file.text || "";
        file.text = file.old.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
        return file;
    }
    function save(file, text) {
        var content = (file.old.charAt(0) === "\uFEFF" ? "\uFEFF" : "") +
            (file.old.indexOf("\r\n") >= 0 ? text.replace(/\r?\n/g, "\r\n") : text);
        io("save", {path:file.path, old:file.old, text:content, exists:file.exists});
        file.old = content;
        file.text = text;
        file.exists = true;
    }
    function parse(text) {
        var stack = [], blocks = [], seen = {}, fence = "", lines = text.split("\n"), offset = 0;
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i], start = offset, number = i + 1;
            offset += line.length + 1;
            var f = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
            if (f || fence) {
                if (!fence) fence = f[1];
                else if (f && f[1].indexOf(fence) === 0 && !f[2].trim()) fence = "";
                continue;
            }
            if (!/^ {0,3}<!--\s*template:/.test(line)) continue;
            while (line.indexOf("-->") < 0 && i + 1 < lines.length) {
                line += "\n" + lines[++i];
                offset += lines[i].length + 1;
            }
            var m = /^\s*<!--\s*template:(define|include|apply|end)\s+([^{}\n]+?)(?:\s+(\{[\s\S]*\}))?\s*-->\s*$/.exec(line);
            check(m && (m[1] === "end") === !m[3], "Invalid marker at line " + number);
            var name = m[2].trim(), block;
            if (m[1] === "end") {
                block = stack.pop();
                check(block && block.name === name, "Mismatched end at line " + number);
                block.close = start;
                block.end = offset - 1;
                continue;
            }
            var spec = JSON.parse(m[3]);
            check(spec && typeof spec.id === "string" && spec.id, "Missing template id at line " + number);
            if (m[1] === "apply") {
                check(spec.instance && !seen["$" + spec.instance], "Missing or duplicate instance");
                seen["$" + spec.instance] = true;
            }
            block = {kind:m[1], name:name, spec:spec, start:start, body:offset, line:number, depth:stack.length};
            blocks.push(block);
            stack.push(block);
        }
        check(!stack.length, "Missing template:end");
        return blocks;
    }
    function definition(text) {
        var blocks = parse(text), root = blocks[0];
        check(root && root.kind === "define" && !text.slice(0,root.start).trim() && !text.slice(root.end).trim(),
            "Expected one template:define block");
        blocks.slice(1).forEach(function (b) {
            check(b.kind === "include" && b.depth === 1 && !text.slice(b.body,b.close).trim(), "Expected an empty include");
        });
        return {root:root, children:blocks.slice(1), text:text};
    }
    function library() {
        var items = [];
        [env.templates, env.home + "\\.zruledit\\templates"].forEach(function (folder) {
            io("list", {path:folder}).items.forEach(function (path) {
                var def = definition(read(path).text);
                def.path = path;
                def.bundled = folder === env.templates;
                if (!def.bundled) {
                    items = items.filter(function (existing) {
                        return !existing.bundled || existing.root.spec.id !== def.root.spec.id ||
                            existing.root.spec.version !== def.root.spec.version;
                    });
                }
                items.push(def);
            });
        });
        return items;
    }
    function find(items, selector) {
        var found = items.filter(function (item) {
            var s = item.root.spec;
            return s.id === selector || s.id + "@" + s.version === selector;
        }).sort(function (a,b) { return b.root.spec.version - a.root.spec.version; });
        check(found.length, "Unknown template " + selector, 3);
        check(found.length === 1 || found[0].root.spec.version !== found[1].root.spec.version, "Ambiguous template");
        return found[0];
    }
    function values(spec, supplied) {
        var params = spec.params || {}, result = {};
        Object.keys(supplied || {}).forEach(function (key) {
            check(own.call(params,key), "Unknown parameter " + key, 2);
        });
        Object.keys(params).forEach(function (key) {
            check(/^[A-Za-z_][\w]*$/.test(key) && key !== "__proto__", "Invalid parameter name");
            var p = params[key], v = supplied && own.call(supplied,key) ? supplied[key] : p.default;
            check(p.type === "list" ? Array.isArray(v) && v.every(function (x) { return typeof x === "string"; }) :
                p.type === "enum" ? Array.isArray(p.values) && p.values.indexOf(v) >= 0 :
                typeof v === (p.type === "boolean" ? "boolean" : "string"), "Invalid value for " + key, 2);
            result[key] = v;
        });
        return result;
    }
    function expand(text, args) {
        function scalar(key) {
            check(own.call(args,key) && !Array.isArray(args[key]), "Unknown scalar " + key);
            return String(args[key]);
        }
        return text.replace(/^\{\{#each (\w+)\}\}\n([\s\S]*?)^\{\{\/each\}\}\n?|\{\{(\w+)\}\}/gm,
            function (_, list, body, key) {
                if (!list) return scalar(key);
                check(Array.isArray(args[list]), "Unknown list " + list);
                return args[list].map(function (item) {
                    return body.replace(/\{\{(\w+)\}\}/g, function (_, k) { return k === "this" ? item : scalar(k); });
                }).join("");
            });
    }
    function render(def, input, items, id, chain) {
        var root = def.root, s = root.spec, args = values(s,input), pos = root.body, text = "";
        chain = chain || [];
        check(chain.length < 24 && chain.indexOf(s.id) < 0, "Circular or deep include");
        def.children.forEach(function (child,index) {
            var ref = child.spec, nested = find(items,ref.id + (ref.version ? "@" + ref.version : ""));
            var data = JSON.parse(JSON.stringify(ref.set || {}));
            Object.keys(ref.bind || {}).forEach(function (key) {
                check(!own.call(data,key) && own.call(args,ref.bind[key]), "Invalid binding " + key);
                data[key] = args[ref.bind[key]];
            });
            text += expand(def.text.slice(pos,child.start),args);
            text += render(nested,data,items,id && id + "." + (ref.as || index),chain.concat(s.id));
            check(text.length < 4194304, "Rendered output too large");
            pos = child.end;
        });
        text += expand(def.text.slice(pos,root.close),args);
        if (!id) return text;
        var meta = JSON.stringify({id:s.id,version:s.version,instance:id,values:args}).replace(/--/g,"\\u002d\\u002d");
        return "<!-- template:apply " + root.name + " " + meta + " -->\n" + text + "<!-- template:end " + root.name + " -->";
    }
    return {env:env, globals:globals, io:io, read:read, save:save, parse:parse, definition:definition,
        library:library, find:find, render:render, values:values, check:check};
}());
