// The embedded WebKit predates the ES2015 methods used by the Markdown lexer.
(function () {
    function add(type, name, fn) {
        if (!type[name]) Object.defineProperty(type,name,{value:fn,configurable:true,writable:true});
    }
    add(Array.prototype,"includes",function (x,start) { return this.indexOf(x,start) >= 0; });
    add(String.prototype,"includes",function (x,start) { return this.indexOf(x,start) >= 0; });
    add(String.prototype,"repeat",function (n) { return new Array(n + 1).join(String(this)); });
    // Only marked's hook membership check requires a set in this runtime.
    if (!window.Set) window.Set = function (items) {
        this.has = function (item) { return items.indexOf(item) !== -1; };
    };
}());
