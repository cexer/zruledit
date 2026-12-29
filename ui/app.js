ZionJS.ready(function () {
    "use strict";
    var r = Rules, nav = $("#nav"), left = $("#left"), mid = $("#middle"), right = $("#right"), status = $("#status");
    Object.keys(iconData).forEach(function (name) {
        $("[name=icon_" + name + "]").attr("src",iconData[name]);
    });
    var settings = r.read(r.env.profile), current = null, cm, defs, section, sample, active, saved, busy = false;
    var config = settings.exists ? JSON.parse(settings.text) : {
        language:"auto", recent:[], models:[], assistants:[
            {name:"Summarize", description:"Describe the document in one sentence.",
                prompt:"Read the current document and update its summary without changing the body."},
            {name:"Polish", description:"Improve the selection.",
                prompt:"Rewrite the selection for clarity. Keep its meaning and Markdown structure."}
        ]
    };
    function t(s) {
        return (config.language === "zh" || config.language === "auto" && r.env.zh) &&
            Object.prototype.hasOwnProperty.call(translations,s) ? translations[s] : s;
    }
    function protect(fn) {
        return function () {
            try { return fn.apply(this,arguments); }
            catch (e) { status.text(String(e.message || e)); }
            finally { ZUI.layout(); }
        };
    }
    function persist() { r.save(settings,JSON.stringify(config,null,2)); }
    // Clone standard controls from the hidden XML bank and mount each copy once.
    function control(parent,id) {
        var element = $("#bank #" + id).clone().removeAttr("id").appendTo(parent);
        r.check(element.length === 1,"Missing control: " + id);
        ZUI.mount(element[0]);
        if (id.slice(-4) === "_box") ZUI.translate(element,t);
        return element;
    }
    function clear(parent) {
        parent.children().each(function () { ZUI.unmount(this); });
        parent.empty();
    }
    function label(parent,text,kind) {
        return control(parent,kind || "title").text(text);
    }
    function button(parent,text,fn,on) {
        var id = "action";
        return control(parent,id + (on ? "_active" : "")).text(text).on("click",protect(fn));
    }
    function confirmAction(parent,name,action,back) {
        clear(parent);
        label(parent,t("Delete") + " “" + name + "” ?");
        button(parent,t("Cancel"),back);
        button(parent,t("Delete"),action,true);
    }
    function field(parent,title,value,choices,multiline) {
        var box;
        if (section === "Settings" && !multiline) {
            var row = control(parent,choices ? "protocol_field" : "text_field");
            row.find("[name=label]").text(title);
            box = row.find("[name=input]");
        } else {
            if (title) label(parent,title,"heading");
            box = control(parent, choices ? "choice" : multiline ? "long_value" : "short_value");
        }
        if (choices) {
            choices.forEach(function (choice) {
                var option = ZUI.clone($("#choice")[0],"option");
                option.textContent = choice;
                option.value = choice;
                box[0].appendChild(option);
            });
            box.val(value);
        }
        else box.val(value == null ? "" : value);
        return box;
    }
    function entry(parent,title,selected,open,remove) {
        if (!remove) return button(parent,title,open,selected);
        var row = control(parent,"list_entry");
        row.choiceitem.set(title,selected,null,t("Delete"));
        row.on("pick",protect(open)).on("requestremove",protect(remove));
    }
    function dirty() { return cm && cm.getValue() !== saved; }
    function syncState() {
        var changed = !!dirty();
        r.io("state",{dirty:changed,zh:t("Save") !== "Save"});
        $("#discard").prop("disabled",!changed);
        var canSave = !!current && (changed || !current.exists);
        $("#save").prop("disabled",!canSave);
        if (current) {
            $("#current_file").text((changed ? "* " : "") + current.path.split(/[\\/]/).pop())
                .attr("title",current.path);
        }
    }
    function page(name,editing) {
        if (dirty()) { $("#sections").segment.select(section); status.text(t("Save or discard changes before leaving.")); return false; }
        cm = null;
        current = previewView = parsedSource = null;
        parsedBlocks = [];
        right.attr("height",editing ? "fill" : "auto");
        syncState();
        section = name;
        catalogItems.forEach(function (item) {
            if (!item.node[0].parentNode) ZUI.unmount(item.node[0]);
        });
        catalogItems = [];
        [left,mid,right,$("#cards"),$("#recent_cards")].forEach(clear);
        var browse = !editing && name !== "Settings";
        $("#catalog,#catalog_bar").prop("hidden",!browse);
        $("#filter").val("");
        $("#catalog_title").prop("hidden",false);
        $("#filter").prop("hidden",false).attr("title",t("Filter") + " (Ctrl+F)");
        $("#filter").attr("placeholder",t(name === "Templates" ? "Filter templates" : "Filter files") + "  (Ctrl+F)");
        $("#workspace").prop("hidden",browse);
        // Classic settings panes should use the theme's dialog face.
        $("#right_pane").attr("face",editing ? "paper" : "dialog");
        nav.prop("hidden",!editing);
        $("#section_slot").attr("width",editing ? "fill" : "310");
        $("#slogan").prop("hidden",name !== "Settings").text(t("Write once. Reuse across projects."));
        ["Rules","Templates","Settings"].forEach(function (item) {
            $("#sections [name=" + item + "]").text(t(item));
        });
        $("#sections").segment.select(name);
        $("#editor").empty().prop("hidden",true);
        left.prop("hidden",false);
        $("#middle_pane,#second").prop("hidden",false);
        status.text("");
        $hsplitter("#first").value(name === "Settings" ? 152 : 410);
        $hsplitter("#second").value(name === "Settings" ? 197 : 216);
        ZUI.layout();
        return true;
    }
    function setting(group,title,values,currentValue,changed,names) {
        var row = control(group,"setting_row");
        row.find("[name=label]").text(t(title));
        var box = row.find("[name=value]");
        values.forEach(function (value,i) {
            var option = ZUI.clone($("#choice")[0],"option");
            option.textContent = names ? names[i] : value;
            option.value = value;
            box[0].appendChild(option);
        });
        box.val(currentValue).on("change",protect(function () { changed(box.val()); }));
    }
    function preferences(tab,index) {
        if (!page("Settings")) return;
        ["General","Models","Assistants"].forEach(function (item) {
            var side = control(left,"category");
            var icon = item.toLowerCase() + (tab === item ? "_selected" : "");
            side.choiceitem.set(t(item),tab === item,iconData[icon]);
            side.on("pick",protect(function () { preferences(item); }));
        });
        if (tab === "General") {
            $("#middle_pane,#second").prop("hidden",true);
            var group = control(right,"appearance_box");
            status.text(t("Changes apply immediately"));
            setting(group,"Theme",["modern","win98","winxp"],config.theme || "modern",function (v) {
                ZUI.theme(v);
                config.theme = v;
                persist();
                preferences("General");
            });
            setting(group,"Language",["auto","zh","en"],config.language,function (v) {
                config.language = v; persist(); preferences("General");
            },[t("Automatic"),"\u4e2d\u6587","English"]);
            return;
        }
        var model = tab === "Models", items = model ? config.models : config.assistants;
        if (index == null) index = items.length ? 0 : -1;
        var header = control(mid,"list_heading");
        header.find("[name=label]").text(t(model ? "All models" : "All abilities"));
        header.find("[name=add]").on("click",protect(function () { preferences(tab,-1); }));
        items.forEach(function (item,i) {
            entry(mid,t(item.name),index === i,function () { preferences(tab,i); },function () {
                confirmAction(right,t(item.name),function () {
                    items.splice(i,1); persist(); preferences(tab);
                },function () { preferences(tab,index); });
            });
        });
        var item = items[index] || {}, inputs = {};
        var details = control(right,model ? "model_box" : "ability_box");
        inputs.name = field(details,t("Name"),t(item.name || ""));
        if (model) {
            inputs.protocol = field(details,t("Protocol"),item.protocol || "OpenAI",["OpenAI","Anthropic"]);
            inputs.url = field(details,t("Base URL"),item.url);
            inputs.model = field(details,t("Model"),item.model);
        } else {
            inputs.description = field(details,t("Description"),t(item.description || ""));
            inputs.prompt = field(details,t("Prompt"),t(item.prompt || ""),null,true);
        }
        control(right,"save_row").find("[name=save]").text(t("Save")).on("click",protect(function () {
            var next = {};
            Object.keys(inputs).forEach(function (k) {
                next[k] = inputs[k].val().trim();
                r.check(next[k],"Missing " + k);
            });
            if (index < 0) index = items.length;
            items[index] = next;
            persist(); preferences(tab,index);
        }));
        status.text(t("Configuration only. Model execution is not connected yet."));
    }
    function tile(parent,title,path,description,fn) {
        var card = control(parent,"file_card");
        var kind = section === "Templates" ? "template" : parent[0].id === "recent_cards" ? "recent" : "rule";
        card.filetile.set(title,description.replace(/\s+/g," "),path.replace(r.env.home,"~"),iconData["file_" + kind]);
        card.on("activatefile",protect(fn));
    }
    // Filtering reflows the visible tiles without discarding their native handlers.
    var catalogItems = [];
    function filterCatalog() {
        var query = $("#filter").val().toLowerCase().trim(), count = 0;
        catalogItems.forEach(function (item) {
            var show = item.words.indexOf(query) >= 0;
            if (show) {
                item.parent.append(item.node);
                count++;
            } else item.node.detach();
        });
        status.text(count + " " + t(section === "Rules" ? "files" : "templates"));
        $("#catalog_title").prop("hidden",!!query && !$("#cards").children().length);
        $("#recent_title,#recent_cards").prop("hidden",section !== "Rules" || !!query && !$("#recent_cards").children().length);
        $("#recent_empty").text(t(query ? "No matches" : "No recent files")).prop("hidden",query ? count !== 0 : section !== "Rules" || !!config.recent.length);
        ZUI.layout();
    }
    function indexCatalog() {
        catalogItems = [];
        [$("#cards"),$("#recent_cards")].forEach(function (parent) {
            parent.children().each(function () {
                catalogItems.push({node:$(this),parent:parent,words:$(this).text().toLowerCase()});
            });
        });
    }
    $("#new_id").on("keydown",function (e) {
        if (e.which === 27) $("#catalog_cancel").click();
        if (e.which === 13) $("#catalog_action").click();
    });
    $("#filter").on("input",filterCatalog).on("keydown",function (e) {
        if (e.which === 27) { $(this).val(""); filterCatalog(); }
        if (e.which === 13) $("#cards,#recent_cards").children().first().trigger("click");
    });
    $(document).on("keydown",function (e) {
        if (e.ctrlKey && e.which === 70 && !$("#catalog").prop("hidden") && !$("#filter").prop("hidden")) {
            e.preventDefault();
            $("#filter").focus().select();
        }
    });
    function summary(path) {
        try {
            var file = r.read(path);
            if (!file.exists) return t("Not created yet");
            var lines = file.text.split("\n").filter(function (line) {
                return line.trim() && !/^(\s*#|\s*<!--|---)/.test(line);
            });
            return (lines[0] || "").slice(0,56);
        } catch (err) { return err.message; }
    }
    function home() {
        if (!page("Rules")) return;
        $("#catalog_title").text(t("Global files"));
        status.text((Object.keys(r.globals).length + config.recent.length) + " " + t("files"));
        $("#new_id,#catalog_cancel").prop("hidden",true);
        $("#recent_title,#recent_cards").prop("hidden",false);
        $("#recent_title").text(t("Recent"));
        $("#recent_empty").text(t("No recent files")).prop("hidden",!!config.recent.length);
        Object.keys(r.globals).forEach(function (key) {
            var path = r.globals[key];
            tile($("#cards"),({codex:"Codex",claude:"Claude Code",opencode:"OpenCode"})[key] + "  ·  " + path.split("\\").pop(),path,summary(path),function () { edit(path); });
        });
        $("#catalog_action").text(t("Open or create")).off("click").on("click",protect(function () {
            var path = r.io("choose").path;
            if (path) edit(path);
        }));
        config.recent.forEach(function (path) {
            tile($("#recent_cards"),path.split("\\").pop(),path,summary(path),function () { edit(path); });
        });
        indexCatalog();
    }
    function templates() {
        if (!page("Templates")) return;
        $("#catalog_title").text(t("Templates"));
        $("#recent_title,#recent_cards,#recent_empty").prop("hidden",true);
        var id = $("#new_id").prop("hidden",true).val("").attr("placeholder",t("Template ID"));
        var cancel = $("#catalog_cancel").text(t("Cancel")).prop("hidden",true).off("click").on("click",protect(templates));
        var library = r.library();
        status.text(library.length + " " + t("templates"));
        library.forEach(function (d) {
            tile($("#cards"),d.root.name,d.root.spec.id + "  /  v" + d.root.spec.version,
                t(d.root.spec.description || d.text.slice(d.root.body,d.root.close).split("\n")[0].replace(/^#+\s*/,"")),
                function () { edit(d.path,true); });
        });
        indexCatalog();
        $("#catalog_action").text(t("New template")).off("click").on("click",protect(function () {
            if (id.prop("hidden")) {
                $("#filter").prop("hidden",true);
                id.prop("hidden",false);
                cancel.prop("hidden",false);
                $("#catalog_action").text(t("New"));
                ZUI.layout();
                return;
            }
            var key = id.val().trim();
            r.check(/^[a-z][a-z0-9_]*$/.test(key),t("Use lowercase letters, digits and underscores"));
            var path = r.env.home + "\\.zruledit\\templates\\" + key + ".md";
            r.check(!r.read(path).exists && !r.library().some(function (d) {return d.root.spec.id === key;}),"Duplicate template");
            edit(path,true,'<!-- template:define ' + key + ' {"id":"' + key + '","version":1,"params":{}} -->\n## ' +
                key + '\n<!-- template:end ' + key + ' -->\n');
        }));
    }
    var previewView = null, parsedSource = null, parsedBlocks = [];
    function blocksFor(text) {
        if (parsedSource !== text) {
            parsedBlocks = r.parse(text);
            parsedSource = text;
        }
        return parsedBlocks;
    }
    function preview(text, blocks) {
        if (!previewView) {
            label(right,t(current.isTemplate ? "Example" : "Preview"),"pane_title");
            previewView = control(right,"preview_view").mdpreview;
            // The scroller needs the final pane height before its first measurement.
            ZUI.layout();
        }
        // Remove boundary comments in one pass without copying the entire
        // document once per marker. Never modify the editor's source buffer.
        var ranges = [], chunks = [], offset = 0;
        (blocks || r.parse(text)).forEach(function (b) {
            ranges.push([b.start,b.body],[b.close,b.end]);
        });
        if (ranges.length) {
            ranges.sort(function (a,b) { return a[0]-b[0]; }).forEach(function (range) {
                chunks.push(text.slice(offset,range[0]));
                offset = range[1];
            });
            chunks.push(text.slice(offset));
            text = chunks.join("");
        }
        previewView.set(text);
    }
    function replace(start,end,value) {
        var text = cm.getValue();
        r.parse(text.slice(0,start) + value + text.slice(end));
        busy = true;
        try { cm.replaceRange(value,cm.posFromIndex(start),cm.posFromIndex(end)); }
        finally { busy = false; }
    }
    function form(def,args,update) {
        var params = def.root.spec.params || {};
        if (!current.isTemplate) label(mid,t("Parameters"),"heading");
        Object.keys(params).forEach(function (key) {
            var p = params[key];
            if (p.type === "list") {
                label(mid,key,"note");
                args[key].forEach(function (v,i) {
                    var row = control(mid,"list_value");
                    var input = row.find("[name=value]").val(v);
                    input.on("input",protect(function () { args[key][i] = input.val(); update(false); }));
                    row.find("[name=minus]").on("click",protect(function () { args[key].splice(i,1); update(true); }));
                });
                button(mid,"+",function () { args[key].push(""); update(true); });
            } else {
                var box = field(mid,key,String(args[key]),p.type === "boolean" ? ["true","false"] : p.values);
                box.on(p.values || p.type === "boolean" ? "change" : "input", protect(function () {
                    args[key] = p.type === "boolean" ? box.val() === "true" : box.val();
                    update(false);
                }));
            }
        });
    }
    function locationText() {
        var pos = cm.getCursor();
        return t("Line") + " " + (pos.line + 1) + "    " + t("Column") + " " + (pos.ch + 1) +
            "    UTF-8    " + (dirty() ? "* " : "") + current.path.replace(r.env.home,"~");
    }
    function refresh(force) {
        if (busy || !cm) return;
        var text = force ? cm.getValue() : parsedSource, cursor = cm.indexFromPos(cm.getCursor());
        status.text(locationText());
        var block = null;
        if (current.isTemplate) {
            if (!force) return;
            var d = r.definition(text);
            sample = r.values(d.root.spec,sample);
            clear(mid);
            label(mid,t("Parameters"),"pane_title");
            label(mid,t("Parameters update the example only."),"body");
            var show = function (rebuild) {
                preview(r.render(d,sample,defs));
                if (rebuild) refresh(true);
            };
            form(d,sample,show);
            show(false);
            return;
        }
        var list = blocksFor(text);
        if (force) preview(text,list);
        list.forEach(function (b) {
            if (b.kind === "apply" && cursor >= b.start && cursor <= b.end) block = b;
        });
        var key = block && block.spec.instance;
        if (!force && active === key) return;
        active = key;
        clear(mid);
        label(mid,t("Insert template"),"pane_title");
        defs.forEach(function (item) {
            var insert = control(mid,"list_entry");
            insert.choiceitem.set(item.root.name,false,iconData.templates);
            insert.on("pick",protect(function () {
                var at = cm.indexFromPos(cm.getCursor()), src = cm.getValue();
                var add = r.render(item,{},defs,"i" + Date.now());
                var prefix = at && src.charAt(at-1) !== "\n" ? "\n" : "";
                replace(at,at,prefix + add + "\n");
                cm.setCursor(cm.posFromIndex(at + prefix.length + 1));
                refresh(true);
            }));
        });
        if (list.length) label(mid,t("Instances"),"heading");
        list.forEach(function (b) {
            if (b.kind !== "apply") return;
            entry(mid,b.name + " · " + b.line,b === block,function () {
                cm.setCursor(cm.posFromIndex(b.start)); cm.focus();
            },function () {
                confirmAction(mid,b.name,function () {
                    r.check(cm.getValue() === text,"Document changed");
                    replace(b.start,b.end,""); refresh(true);
                },function () { refresh(true); });
            });
        });
        if (!block) return;
        var s = block.spec, def = r.find(defs,s.id + "@" + s.version);
        var args = r.values(def.root.spec,s.values);
        if (text.slice(block.start,block.end) !== r.render(def,args,defs,key)) {
            label(mid,t("Content changed manually. Edit the source to preserve it."),"note"); return;
        }
        form(def,args,function (rebuild) {
            var next = r.render(def,args,defs,key);
            r.check(cm.getValue() === text,"Document changed");
            replace(block.start,block.end,next);
            block.end = block.start + next.length;
            text = cm.getValue();
            preview(text,blocksFor(text));
            status.text(locationText());
            if (rebuild) refresh(true);
        });
    }
    function edit(path,isTemplate,initial) {
        var file = r.read(path);
        defs = r.library();
        if (!page(isTemplate ? "Templates" : "Rules",true)) return;
        current = file;
        current.isTemplate = !!isTemplate;
        saved = file.text;
        sample = null;
        active = null;
        left.prop("hidden",true);
        $("#editor").prop("hidden",false);
        cm = CodeMirror($("#editor")[0],{value:initial || saved,mode:"markdown",lineNumbers:true,lineWrapping:true});
        var save = $("#save").text(t("Save")).off("click").on("click",protect(function () {
            if (file.exists && !dirty()) return;
            var value = cm.getValue();
            if (isTemplate) r.definition(value); else r.parse(value);
            if (isTemplate && file.path.indexOf(r.env.templates + "\\") === 0) {
                var copy = r.read(r.env.home + "\\.zruledit\\templates\\" + file.path.split("\\").pop());
                r.check(!copy.exists,"A local override already exists");
                copy.isTemplate = true;
                file = copy;
                current = file;
            }
            r.save(file,value);
            saved = value;
            syncState();
            status.text(t("Saved") + "    " + locationText());
            if (!isTemplate && !Object.keys(r.globals).some(function (k) {
                return r.globals[k].toLowerCase() === path.toLowerCase();
            })) {
                config.recent = [path].concat(config.recent.filter(function (p) { return p !== path; })).slice(0,15);
                persist();
            }
        }));
        save.attr("title",t("Save") + " (Ctrl+S)");
        cm.setOption("extraKeys",{"Ctrl-S":function () { save.click(); }});
        $("#back").text(t("Back")).off("click").on("click",protect(isTemplate ? templates : home));
        $("#discard").text(t("Discard")).off("click").on("click",protect(function () {
            if (!dirty()) return;
            clear(mid);
            label(mid,t("Discard changes") + "?");
            button(mid,t("Cancel"),function () { refresh(true); });
            button(mid,t("Discard changes"),function () { cm.setValue(saved); refresh(true); });
        }));
        cm.on("change",protect(function (editor) {
            if (editor !== cm) return;
            parsedSource = null;
            syncState();
            if (!busy) { sample = null; refresh(true); }
        }));
        cm.on("cursorActivity",function (editor) {
            if (busy || editor !== cm) return;
            status.text(locationText());
            if (current.isTemplate || !parsedSource || !parsedBlocks.length) return;
            // A selection change does not invalidate the Markdown preview.
            var previous = active;
            try { refresh(false); }
            catch (e) { status.text(String(e.message || e)); }
            if (previous !== active) ZUI.layout();
        });
        resizeEditor();
        syncState();
        refresh(true);
    }
    // Both splitters move the center of the parameter pane. Resize the command
    // group through ZionJS so the filename absorbs the difference. Leave room
    // for the actual translated segment, even with the preview at minimum width.
    var aligning = false;
    ZUI.on("layout",function () {
        if (aligning || !current || nav.prop("hidden")) return;
        var pane = $("#middle_pane")[0].getBoundingClientRect();
        var start = nav[0].getBoundingClientRect().left;
        var save = $("#save")[0].getBoundingClientRect();
        var discard = $("#discard")[0].getBoundingClientRect();
        var pair = discard.right - save.left;
        if (!pair || !pane.width) return;
        var desired = Math.round((pane.left + pane.right + pair) / 2 - start);
        var limit = $("#command_strip")[0].clientWidth - $("#sections")[0].offsetWidth -
            Number($("#command_strip").attr("spacing"));
        var width = Math.min(limit,Math.max(desired,save.left - start - $("#current_file")[0].offsetWidth + 48 + pair));
        if (Number(nav.attr("width")) === width) return;
        aligning = true;
        try {
            nav.attr("width",width);
            ZUI.layout();
        } finally { aligning = false; }
    });
    function resizeEditor() {
        if (cm) cm.setSize("100%",Math.max(1,$("#left_pane")[0].clientHeight - 1));
    }
    $("#first,#second").on("change",resizeEditor);
    $(window).on("resize",resizeEditor);
    $("#sections").on("segment",protect(function (event) {
        var target = event.originalEvent.detail.value;
        if (target === "Settings") preferences("General");
        else if (target === "Templates") templates();
        else home();
    }));
    if (config.theme && config.theme !== ZUI.theme()) ZUI.theme(config.theme);
    protect(function () { if (r.env.open) edit(r.env.open); else home(); })();
});
