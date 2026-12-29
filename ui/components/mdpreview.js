ZUI.install(function () {
    "use strict";
    var parser, mounted = [];

    // markdown-it owns all Markdown syntax and HTML generation. Keep each
    // top-level block intact so tables, nested lists and references stay valid.
    function parse(text) {
        if (!parser) {
            parser = window.markdownit({html:false, linkify:false, typographer:false});
            parser.disable(["image","link","autolink"]);
        }
        var env = {}, tokens = parser.parse(text,env), items = [], start = 0;
        tokens.forEach(function (token,i) {
            if (token.level === 0 && token.nesting <= 0) {
                items.push({index:items.length, tokens:tokens.slice(start,i+1), env:env});
                start = i+1;
            }
        });
        return items;
    }

    function renderItem(item) {
        var block = document.createElement("div");
        block.className = "md-block";
        block.setAttribute("data-index",item.index);
        // The only HTML sink is the library renderer with raw HTML, remote
        // images and navigation disabled. Never insert source text as markup.
        block.innerHTML = parser.renderer.render(item.tokens,parser.options,item.env);
        return block;
    }

    function stop(state) {
        if (state.list) state.list.stop();
        state.list = null;
        state.host.textContent = "";
    }

    function start(state) {
        var dom = state.dom;
        state.width = dom.clientWidth;
        state.height = dom.clientHeight;
        if (!state.items.length || !state.width || !state.height) return;
        state.list = new window.VirtualScroller(state.host,state.items,renderItem,{
            getScrollableContainer:function () {return dom;},
            delayRecursiveRenderUntilNextTick:false,
            getEstimatedItemHeight:function () {return 42;}
        });
    }

    // Legacy WKE has no ResizeObserver. A splitter can change the available
    // wrapping width without a window resize. Re-measure after the drag settles.
    ZUI.on("layout",function () {
        mounted.forEach(function (state) {
            if (!state.items || (state.dom.clientWidth === state.width && state.dom.clientHeight === state.height)) return;
            clearTimeout(state.timer);
            state.timer = setTimeout(function () {
                var y = state.dom.scrollTop;
                stop(state);
                start(state);
                state.dom.scrollTop = y;
            },80);
        });
    });

    ZUI.component("mdpreview",{
        mount:function (dom) {
            var state = this;
            state.dom = dom;
            state.host = dom.firstElementChild;
            mounted.push(state);
            return {
                set:function (text) {
                    if (text === state.text) return;
                    var items = parse(text);
                    if (!items.length) stop(state);
                    state.items = items;
                    if (state.list) state.list.setItems(items);
                    else start(state);
                    state.text = text;
                },
                count:function () { return state.items ? state.items.length : 0; }
            };
        },
        unmount:function (dom) {
            var index = mounted.indexOf(this);
            if (index >= 0) mounted.splice(index,1);
            clearTimeout(this.timer);
            stop(this);
            this.text = this.items = this.dom = this.host = null;
        }
    });
});
