(function () {
    "use strict";
    function assert(value, tag) { if (!value) throw new Error(tag); }
    function nav(i) { if (i < 3) $("#sections button").eq(i).click(); else $("#save").click(); }
    function checkButtons() {
        var a = $("#save")[0], b = $("#discard")[0];
        assert(a.offsetWidth > 0 && b.offsetWidth > 0 && a.offsetLeft < b.offsetLeft,"Save then Discard");
        var pane = $("#middle_pane")[0].getBoundingClientRect();
        var first = a.getBoundingClientRect(), last = b.getBoundingClientRect();
        var tabs = $("#sections")[0].getBoundingClientRect();
        var target = Math.min((pane.left + pane.right) / 2, tabs.left - 12 - (last.right - first.left) / 2);
        assert(Math.abs((first.left + last.right) / 2 - target) <= 1,"action pair centered or clamped");
        assert(last.right <= tabs.left - 11,"page navigation remains clear");
        return a.offsetLeft + ":" + b.offsetLeft;
    }
    function checkStrip() {
        var strip = $("#command_strip")[0].getBoundingClientRect();
        var tabs = $("#sections")[0].getBoundingClientRect();
        assert(strip.height < 40 && tabs.top >= strip.top && tabs.bottom <= strip.bottom,"one toolbar");
        $("#nav,#catalog_bar").filter(":visible").children().filter(":visible").each(function () {
            var bounds = this.getBoundingClientRect();
            assert(bounds.bottom <= strip.bottom + 1 && bounds.right < tabs.left,"non-overlapping controls");
        });
    }
    try {
        checkStrip();
        assert($("#workspace").prop("hidden") && $("#cards").children()[1].offsetLeft > 0,"full-width tiles");
        assert($("#sections")[0].getBoundingClientRect().right > window.innerWidth-40,"right aligned");
        assert(parseFloat(getComputedStyle($("#sections [name=Rules]")[0]).fontSize) <= 14,"navigation font");
        assert($("#sections img").length === 3 && $("#sections img")[0].naturalWidth === 14,"navigation icons");
        assert($("#cards [name=filename]").length === 3,"global cards");
        assert($("#cards [name=filename]")[0].offsetWidth > 100,"card width");
        assert(!$("#cards button").length,"No nested buttons");
        $("#filter").val("opencode").trigger("input");
        assert($("#cards").children().length === 1,"filter");
        $("#filter").val("no-match-testing").trigger("input");
        assert(!$("#cards").children().length && !$("#recent_empty").prop("hidden"),"empty results");
        $("#filter").val("").trigger("input");
        assert($("#cards").children().length === 3,"reset filter");
        var tiles = $("#cards").children();
        tiles.first()[0].focus();
        tiles.first().trigger($.Event("keydown",{which:39}));
        assert(document.activeElement === tiles[1],"right arrow moves tile focus");
        var bounds = $("#cards").children()[0].getBoundingClientRect();
        $(document.elementFromPoint(bounds.right - 12,bounds.bottom - 9)).click();
        assert($("#editor .CodeMirror").length === 1 && $("#editor .CodeMirror")[0].offsetHeight > 200,"editor");
        assert(!$("#save")[0].disabled && $("#discard")[0].disabled,"new file can be saved empty");
        var positions = checkButtons();
        [[260,180],[365,270],[590,380],[410,216]].forEach(function (sizes) {
            $hsplitter("#first").value(sizes[0]);
            $hsplitter("#second").value(sizes[1]);
            checkButtons();
        });
        $("#save").click();
        assert(positions === checkButtons(),"stable after save");
        assert(Rules.read(Rules.globals.codex).exists && $("#save")[0].disabled,"empty document saved");
        $("#middle [name=select]").first().click();
        checkStrip();
        assert(!$("#save")[0].disabled && !$("#discard")[0].disabled,"dirty commands");
        assert(positions === checkButtons(),"stable after editing");
        $("#discard").click();
        $("#middle button").first().click();
        assert(!$("#save")[0].disabled,"cancel discard");
        assert($("#right li").last().text().trim() === "Test" && $("#right").text().indexOf("template:") < 0,"render");
        $("#middle select").val("x86").trigger("change");
        assert($("#right").text().indexOf("x86") >= 0,"parameter change");
        nav(3);
        assert($("#save")[0].disabled && $("#discard")[0].disabled,"clean commands");
        var saved = Rules.read(Rules.globals.codex);
        assert(saved.text.indexOf("x86") >= 0,"disk");
        nav(2);
        assert(parseFloat(getComputedStyle($("#right select")[0]).fontSize) === 13,"dropdown font");
        assert($("#right select").length === 2 && $("#workspace")[0].offsetWidth > 0,"settings");
        ["winxp","win98","modern"].forEach(function (theme) {
            $("#right select").first().val(theme).trigger("change");
            assert(ZUI.theme() === theme && JSON.parse(Rules.read(Rules.env.profile).text).theme === theme,"theme");
        });
        assert($("#left img").length === 3 && window.icon().length > 50,"icons");
        assert(parseFloat(getComputedStyle($("#left [name=label]")[0]).fontSize) === 13,"sidebar font");
        $("#left [name=select]").eq(2).click();
        assert($("#left img").first()[0].naturalWidth === 14,"sidebar icon decoding");
        assert($("#left [name=select]").eq(2).attr("aria-pressed") === "true","selected item");
        var rows = $("#middle [name=select]"), del = $("#middle [name=remove]");
        assert(rows[0].offsetHeight > 15 && rows[0].offsetWidth > 50,"visible rows");
        assert(rows.length === 2 && del.length === 2,"ability list");
        assert(rows[0].offsetLeft === rows[1].offsetLeft && rows[0].offsetWidth === rows[1].offsetWidth,"alignment");
        assert(del[0].hidden && del[1].hidden,"hidden delete");
        var row = rows.eq(1).parent(), pos = rows[1].getBoundingClientRect().left;
        row.trigger("mouseenter");
        assert(!del[1].hidden && del[0].hidden && del[1].offsetWidth > 0,"hover");
        assert(pos === rows[1].getBoundingClientRect().left,"stable position");
        row.trigger("mouseleave");
        assert(del[1].hidden,"leave");
        del.eq(1).trigger("click");
        assert($("#right button").length === 2,"confirm dialog");
        $("#right button").first().click();
        assert($("#middle [name=select]").length === 2,"cancel");
        $("#middle [name=remove]").eq(1).trigger("click");
        $("#right button").eq(1).click();
        assert($("#middle [name=select]").length === 1,"delete");
        $("#left [name=select]").eq(1).click();
        $("#right input").eq(0).val("Local");
        $("#right input").eq(1).val("https://example.invalid");
        $("#right input").eq(2).val("example");
        $("#right button").last().click();
        assert($("#middle [name=select]").first().text() === "Local","model");
        $("#left [name=select]").first().click();
        ["zh","auto","en"].forEach(function (language) {
            $("#right select").last().val(language).trigger("change");
            assert(JSON.parse(Rules.read(Rules.env.profile).text).language === language,"language");
            if (language === "zh") {
                nav(0);
                assert($("#catalog_title").text() === "\u5168\u5c40\u6587\u4ef6","global files");
                nav(2);
            }
            assert($("#sections button").eq(0)[0].offsetTop === $("#sections button").eq(2)[0].offsetTop,"single row");
        });
        assert($("#sections").text().indexOf("Settings") >= 0,"language");
        nav(1);
        $("#catalog_action").click();
        assert($("#filter")[0].hidden && !$("#new_id")[0].hidden,"template ID replaces filter");
        $("#new_id").trigger($.Event("keydown",{which:27}));
        assert(!$("#filter")[0].hidden && $("#new_id")[0].hidden,"cancel template creation");
        assert($("#workspace").prop("hidden") && $("#cards").children().length >= 2,"template tiles");
        assert($("#cards [name=emblem]")[0].naturalWidth === 36,"template icon");
        assert($("#cards [name=filename]").first().width() > $("#cards").children().first().width() - 80,"card fit");
        $("#cards").children().first().trigger($.Event("keydown",{which:13}));
        assert($("#right li").last().text().trim() === "Test","template sample");
        checkButtons();
        var phrase = "\u4e2d\u6587\u7f16\u8f91\u9a8c\u8bc1";
        var editor = $("#editor .CodeMirror")[0].CodeMirror;
        assert(parseFloat(getComputedStyle(editor.getWrapperElement()).fontSize) === 14,"source font");
        assert(getComputedStyle(editor.getWrapperElement()).fontFamily.indexOf("YaHei") !== -1,"CJK font");
        editor.replaceRange(phrase + "\n",{line:1,ch:0});
        nav(3);
        nav(1);
        $("#cards [name=filename]").filter(function () {return this.innerText === "Build";}).first().click();
        assert($("#editor").text().indexOf(phrase) >= 0 && $("#right").text().indexOf(phrase) >= 0,"template round trip");
        nav(0);
        $("#cards").children().first().click();
        editor = $("#editor .CodeMirror")[0].CodeMirror;
        editor.replaceRange(phrase + "\n",{line:0,ch:0});
        editor.setCursor({line:1,ch:0});
        assert($("#status").text().indexOf("Line 2") >= 0,"caret status");
        editor.getOption("extraKeys")["Ctrl-S"](editor);
        nav(0);
        $("#cards").children().first().click();
        assert($("#editor").text().indexOf(phrase) >= 0 && $("#right").text().indexOf(phrase) >= 0,"document round trip");
        // Exercise both external libraries through their real WKE integration.
        editor = $("#editor .CodeMirror")[0].CodeMirror;
        var pane = $("#right .zre-mdpreview"), host = pane[0];
        var scroll = function (pixel) {
            host.scrollTop = pixel;
            var event = document.createEvent("Event");
            event.initEvent("scroll",false,false);
            host.dispatchEvent(event);
        };
        var bounded = function (label) {
            var count = pane.find(".md-block").length;
            assert(count && count < 100 && count < pane.mdpreview.count(),label);
        };
        var sample = "**Bold** and *emphasis* and ~~old~~\n\n" +
            "| **Left** | Right |\n|:---|---:|\n| **" + phrase + "** | A\\|B |\n| 2 | 3 |\n\n" +
            "- **List**\n  - Nested\n\n> **Quoted**\n\n~~~js\n**literal**\n~~~";
        editor.setValue(sample);
        assert(pane.find("th").length === 2 && pane.find("td").length === 4,"table shape");
        assert(pane.find("td strong").text() === phrase && pane.find("td").eq(1).text() === "A|B","table markup");
        assert(getComputedStyle(pane.find("td")[1]).textAlign === "right","column alignment");
        assert(pane.find("p strong").first().text() === "Bold" && pane.find("em").text() === "emphasis","inline format");
        assert(pane.find("li strong").text() === "List" && pane.find("li li").length === 1,"nested list");
        assert(pane.find("blockquote strong").text() === "Quoted","quote");
        assert(pane.find("s").text() === "old" && pane.find("pre code").text().trim() === "**literal**","strikethrough and code");
        editor.setValue("plain");
        assert(!pane.find("strong,table").length,"format removed");
        editor.setValue("**plain**");
        assert(pane.find("strong").text() === "plain","format-only change");
        editor.setValue("<img src=x onerror='throw 1'>\n\n[go](javascript:alert) ![x](https://example.invalid)");
        assert(!pane.find("a,img,script").length,"inert destinations and HTML");
        editor.setValue("");
        assert(!pane.find(".md-block").length,"empty preview");
        var chunks = [], i;
        for (i=0;i<180;i++) chunks.push("# Chapter " + i + "\n\n**" + phrase + "** " + i + "\n\n- First\n- Second\n\n");
        chunks.splice(75,0,"~~~md\n# Not a heading\n~~~\n\n");
        editor.setValue(chunks.join(""));
        assert(pane.mdpreview.count() === 541,"full document parsed once");
        bounded("first screen");
        assert(pane.find("h1").first().text() === "Chapter 0","first block");
        var first = pane.find(".md-block")[0];
        editor.setCursor({line:30,ch:0});
        assert(first === pane.find(".md-block")[0],"cursor does not replace preview");
        scroll(host.scrollHeight / 2);
        bounded("middle");
        assert(+pane.find(".md-block").first().attr("data-index") > 0,"middle reached");
        var mid = host.scrollTop;
        editor.setCursor({line:32,ch:0});
        assert(host.scrollTop === mid,"cursor retains preview scroll");
        editor.replaceRange("updated ",{line:2,ch:0});
        assert(host.scrollTop > 0,"edit preserves scroll");
        scroll(host.scrollHeight);
        bounded("last screen");
        assert(pane.find(".md-block").last().attr("data-index") === "540","tail reached");
        scroll(0);
        assert(pane.find("h1").first().text() === "Chapter 0","return to start");
        assert(pane.text().indexOf("updated") >= 0,"changed block rendered");
        $hsplitter("#second").value(260);
        editor.setValue("# Short");
        assert(pane.find("h1").text() === "Short","replace long document");
        $("#discard").click();
        $("#middle button").last().click();
        nav(2);
        assert(!$("#right .zre-mdpreview").length,"preview released");
        nav(0);
        $("#cards").children().first().click();
        assert($("#right .zre-mdpreview").length === 1 && $("#right").text().indexOf(phrase)>=0,"fresh preview");
        return "PASS";
    } catch (e) {
        return e.message + " | " + $("#status").text() + " | " + document.body.innerText.slice(0,480);
    }
}())
