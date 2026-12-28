function runCommand(argv) {
    "use strict";
    var r = Rules, args = argv.slice(), group = args.shift(), cmd = args.shift();
    var options = {}, selector;
    function ok(data) { return {schema_version:1, ok:true, exit:0, data:data}; }
    function required(path) {
        var file = r.read(path);
        r.check(file.exists, "File not found", 3);
        return file;
    }
    function digest(text) { return r.io("hash",{text:text}).hash; }
    function commit(path) {
        var plan = JSON.parse(required(path).text), file = required(plan.path);
        r.check(plan.schema === 1 && /\.md$/i.test(plan.path) && typeof plan.text === "string" &&
            plan.checksum === digest(JSON.stringify([plan.path,plan.base,plan.text,plan.templates])), "Invalid plan",4);
        if (file.text === plan.text) return ok({written:false,changed:false});
        r.check(digest(file.old) === plan.base,"File changed on disk",4);
        if (plan.templates) r.check(plan.templates === fingerprint(r.library()),"Template library changed",4);
        r.parse(plan.text);
        r.save(file,plan.text);
        return ok({written:true,changed:true,path:plan.path});
    }
    function fingerprint(items) {
        return digest(JSON.stringify(items.map(function (d) { return d.text; }).sort()));
    }
    try {
        if (group === "commit") {
            r.check(cmd === "--plan" && args.length === 1,"Expected --plan FILE",2);
            return commit(args[0]);
        }
        var commands = ["doc list","doc inspect","doc read","doc validate","template list","template show",
            "template render","template apply","instance list","instance remove","instance detach"];
        if (group === "--help" || group === "schema") return ok({commands:commands, target:["--file","--global"],
            parameters:"--params @file.json", write:"--plan-out FILE.json then commit --plan FILE.json"});
        if (group === "--version") return ok({version:"0.1.0"});
        r.check(commands.indexOf(group + " " + cmd) >= 0,"Unknown command. Use --help",2);
        if (group === "template" && cmd !== "list") selector = args.shift();
        while (args.length) {
            var key = args.shift();
            r.check(/^--(file|global|params|id|at|plan-out|as)$/.test(key) && args.length && !options[key],"Invalid option " + key,2);
            options[key] = args.shift();
        }
        if (group === "doc" && cmd === "list") return ok(r.globals);
        var items, def, values = {};
        if (group === "template") {
            items = r.library();
            if (cmd === "list") return ok(items.map(function (item) { return item.root.spec; }));
            def = r.find(items,selector);
            if (cmd === "show") return ok(def.root);
            var param = options["--params"];
            if (param) values = JSON.parse(param.charAt(0) === "@" ? required(param.slice(1)).text : param);
            if (cmd === "render") return ok({text:r.render(def,values,items)});
        }
        var name = options["--global"], path = options["--file"];
        r.check((path && !name) || (!path && name && Object.prototype.hasOwnProperty.call(r.globals,name)),
            "Choose --file or --global",2);
        var file = required(path || r.globals[name]), text = file.text;
        if (cmd === "read") return ok({text:text});
        var blocks = r.parse(text);
        if (group === "doc") return ok({path:file.path, valid:true, base_hash:digest(file.old), blocks:blocks});
        var instances = blocks.filter(function (b) { return b.kind === "apply"; });
        if (cmd === "list") return ok(instances);
        if (cmd === "apply") {
            var place = options["--at"] || "end";
            r.check(place === "start" || place === "end","Expected start or end",2);
            var alias = options["--as"];
            if (alias) {
                r.check(/^[A-Za-z_][A-Za-z0-9_]*$/.test(alias),"Invalid alias",2);
                r.check(!instances.some(function (b) { return b.spec.instance === alias; }),"Instance already exists",4);
            }
            var add = r.render(def,values,items,alias || "i" + Date.now());
            text = place === "start" ? add + "\n" + text : text + (text && !/\n$/.test(text) ? "\n" : "") + add + "\n";
        } else {
            var item = instances.filter(function (b) { return b.spec.instance === options["--id"]; })[0];
            r.check(item, "Instance not found",3);
            text = text.slice(0,item.start) + (cmd === "detach" ? text.slice(item.body,item.close) : "") + text.slice(item.end);
        }
        r.parse(text);
        var output = options["--plan-out"];
        if (output) {
            var plan = {schema:1,path:file.absolute,base:digest(file.old),text:text,templates:items ? fingerprint(items) : null};
            plan.checksum = digest(JSON.stringify([plan.path,plan.base,plan.text,plan.templates]));
            r.io("plan",{path:output,text:JSON.stringify(plan,null,2)});
        }
        return ok({written:false,text:text,plan:output});
    } catch (err) {
        return {schema_version:1,ok:false,exit:err.status || 5,error:{message:String(err.message)}};
    }
}
