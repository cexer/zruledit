#include <windows.h>
#include <commdlg.h>
#include <commctrl.h>
#include <bcrypt.h>
#include <zionjs.h>
#include <wke.h>
#include <cJSON.h>
#include <filesystem>
#include <fstream>
#include <algorithm>
#include <memory>
#include <string>
#include <vector>

namespace fs = std::filesystem;
using std::string;
using Json = std::unique_ptr<cJSON, decltype(&cJSON_Delete)>;
static fs::path base, home, profile;
static string initial;
static bool dirty, chinese, testing;

static LRESULT CALLBACK guardClose(HWND hwnd, UINT message, WPARAM wp, LPARAM lp, UINT_PTR, DWORD_PTR) {
    if (message == WM_CLOSE && dirty) {
        // A cancelled close leaves the editor and its undo history intact.
        if (testing || MessageBoxW(hwnd, chinese ? L"\u653e\u5f03\u672a\u4fdd\u5b58\u7684\u66f4\u6539\uff1f" :
            L"Discard unsaved changes?", L"zruledit", MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2) != IDYES) return 0;
    }
    return DefSubclassProc(hwnd,message,wp,lp);
}

static string digest(const string& text) {
    UCHAR hash[32];
    if (BCryptHash(BCRYPT_SHA256_ALG_HANDLE, nullptr, 0, (PUCHAR)text.data(), ULONG(text.size()), hash, sizeof hash) < 0)
        throw std::runtime_error("Digest unavailable");
    string result = "sha256:";
    for (auto byte : hash) {
        const char* hex = "0123456789abcdef";
        result += hex[byte >> 4];
        result += hex[byte & 15];
    }
    return result;
}


static string readFile(const fs::path& file) {
    std::ifstream input(file, std::ios::binary);
    if (!input || fs::file_size(file) > 8388608) throw std::runtime_error("Cannot read file or file exceeds 8 MiB");
    string data((std::istreambuf_iterator<char>(input)), {});
    if (input.bad() || data.find('\0') != string::npos ||
        (!data.empty() && !MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, data.data(), int(data.size()), nullptr, 0)))
        throw std::runtime_error("Expected a UTF-8 text file");
    return data;
}

static string printJson(cJSON* value) {
    char* raw = cJSON_PrintUnformatted(value);
    string s(raw);
    cJSON_free(raw);
    return s;
}

static void replaceFile(const fs::path& file, const string& data, const string& original, bool existed) {
    if (fs::exists(file) != existed || (existed && readFile(file) != original))
        throw std::runtime_error("File changed on disk");
    fs::create_directories(file.parent_path());
    auto temp = file;
    temp += L".zruledit_" + std::to_wstring(GetCurrentProcessId()) + L".tmp";
    HANDLE h = CreateFileW(temp.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_NEW, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) throw std::runtime_error("Cannot create temporary file");
    DWORD size = 0;
    bool ok = WriteFile(h, data.data(), DWORD(data.size()), &size, nullptr) && size == data.size() && FlushFileBuffers(h);
    CloseHandle(h);
    if (ok && existed) {
        ok = readFile(file) == original && ReplaceFileW(file.c_str(), temp.c_str(), nullptr, 0, nullptr, nullptr);
    } else if (ok) ok = MoveFileW(temp.c_str(), file.c_str()) != 0;
    if (!ok) {
        DeleteFileW(temp.c_str());
        throw std::runtime_error("Cannot save file safely");
    }
}

static string invoke(const string& action, const char* raw) {
    Json input(cJSON_Parse(raw), cJSON_Delete), out(cJSON_CreateObject(), cJSON_Delete);
    auto get = [&](const char* key) -> string {
        auto field = cJSON_GetObjectItemCaseSensitive(input.get(), key);
        return cJSON_IsString(field) ? field->valuestring : "";
    };
    try {
        auto path = fs::u8path(get("path"));
        if (action == "state") {
            dirty = cJSON_IsTrue(cJSON_GetObjectItem(input.get(),"dirty"));
            chinese = cJSON_IsTrue(cJSON_GetObjectItem(input.get(),"zh"));
        } else if (action == "hash") {
            cJSON_AddStringToObject(out.get(),"hash",digest(get("text")).c_str());
        } else if (action == "init") {
            cJSON_AddStringToObject(out.get(), "home", home.u8string().c_str());
            cJSON_AddStringToObject(out.get(), "profile", profile.u8string().c_str());
            cJSON_AddStringToObject(out.get(), "templates", (base / "templates").u8string().c_str());
            cJSON_AddStringToObject(out.get(), "open", initial.c_str());
            cJSON_AddBoolToObject(out.get(), "zh", PRIMARYLANGID(GetUserDefaultUILanguage()) == LANG_CHINESE);
        } else if (action == "list") {
            auto items = cJSON_AddArrayToObject(out.get(), "items");
            if (fs::exists(path))
                for (const auto& f : fs::directory_iterator(path))
                    if (f.is_regular_file() && f.path().extension() == ".md")
                        cJSON_AddItemToArray(items, cJSON_CreateString(f.path().u8string().c_str()));
        } else if (action == "read") {
            bool exists = fs::exists(path);
            cJSON_AddBoolToObject(out.get(), "exists", exists);
            cJSON_AddStringToObject(out.get(),"absolute",fs::absolute(path).u8string().c_str());
            if (exists) cJSON_AddStringToObject(out.get(), "text", readFile(path).c_str());
        } else if (action == "plan") {
            if (path.extension() != ".json" || fs::exists(path)) throw std::runtime_error("Use a new JSON plan file");
            replaceFile(fs::absolute(path),get("text"),"",false);
        } else if (action == "save") {
            path = fs::absolute(path);
            if (path != profile && _wcsicmp(path.extension().c_str(), L".md"))
                throw std::runtime_error("Only Markdown files can be saved");
            replaceFile(path, get("text"), get("old"), cJSON_IsTrue(cJSON_GetObjectItem(input.get(), "exists")));
        } else if (action == "choose" && !testing) {
            wchar_t buffer[32768] = {};
            OPENFILENAMEW dlg = {};
            dlg.lStructSize = sizeof dlg;
            dlg.lpstrFilter = L"Markdown\0*.md\0";
            dlg.lpstrFile = buffer;
            dlg.nMaxFile = 32768;
            dlg.lpstrDefExt = L"md";
            dlg.Flags = OFN_NOCHANGEDIR | OFN_PATHMUSTEXIST | OFN_HIDEREADONLY;
            if (GetOpenFileNameW(&dlg)) cJSON_AddStringToObject(out.get(), "path", fs::path(buffer).u8string().c_str());
        } else throw std::runtime_error("Unsupported operation");
    } catch (const std::exception& error) {
        cJSON_AddStringToObject(out.get(), "error", error.what());
    }
    return printJson(out.get());
}

static const char* __cdecl receive(ZionJSWindow*, const char* action, const char* args, void*) {
    static string result;
    result = invoke(action, args);
    return result.c_str();
}

static wkeJSValue JS_CALL bridge(wkeJSState* es) {
    string action = wkeJSToTempString(es, wkeJSParam(es, 0));
    string args = wkeJSToTempString(es, wkeJSParam(es, 1));
    return wkeJSString(es, invoke(action, args.c_str()).c_str());
}

static string eval(wkeWebView* view, const string& script) {
    auto result = wkeRunJS(view, script.c_str());
    return wkeJSToTempString(wkeGlobalExec(view), result);
}

// A Windows-subsystem process has no implicit console. Honor inherited pipes
// and files first. Only an actual terminal write may need the parent's console.
static bool writeLine(DWORD stream, const string& text) {
    HANDLE handle = GetStdHandle(stream);
    if (!handle || handle == INVALID_HANDLE_VALUE || GetFileType(handle) == FILE_TYPE_UNKNOWN) {
        if (!AttachConsole(ATTACH_PARENT_PROCESS)) return false;
        handle = GetStdHandle(stream);
    }
    if (!handle || handle == INVALID_HANDLE_VALUE) return false;

    DWORD mode;
    if (GetConsoleMode(handle, &mode)) {
        // Avoid changing the caller's code page for Unicode JSON.
        const string line = text + "\r\n";
        int length = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, line.data(), int(line.size()), nullptr, 0);
        if (!length) return false;
        std::wstring wide(length, L'\0');
        if (!MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, line.data(), int(line.size()), wide.data(), length))
            return false;
        for (size_t pos = 0; pos < wide.size();) {
            DWORD count = 0;
            DWORD chunk = DWORD(std::min<size_t>(wide.size() - pos, 8192));
            if (IS_HIGH_SURROGATE(wide[pos + chunk - 1])) --chunk;
            if (!WriteConsoleW(handle, wide.data() + pos, chunk, &count, nullptr) || !count) return false;
            pos += count;
        }
        return true;
    }
    const string line = text + "\n";
    for (size_t pos = 0; pos < line.size();) {
        DWORD count = 0;
        DWORD chunk = DWORD(std::min<size_t>(line.size() - pos, 65536));
        if (!WriteFile(handle, line.data() + pos, chunk, &count, nullptr) || !count) return false;
        pos += count;
    }
    return true;
}

static int runCli(const string& arguments) {
    wkeInitialize();
    wkeJSBindFunction("requestNative", bridge, 2);
    auto view = wkeCreateWebView();
    eval(view, readFile(base / "ui" / "engine.js"));
    eval(view, readFile(base / "ui" / "cli.js"));
    string result = eval(view, "JSON.stringify(runCommand(" + arguments + "))");
    wkeDestroyWebView(view);
    wkeFinalize();
    Json response(cJSON_Parse(result.c_str()), cJSON_Delete);
    auto code = cJSON_GetObjectItem(response.get(), "exit");
    if (!code) { writeLine(STD_ERROR_HANDLE, "CLI initialization failed"); return 7; }
    if (!writeLine(STD_OUTPUT_HANDLE, result)) return 7;
    return code->valueint;
}

static int runWindow() {
    ZionJSWindowOptions options = {};
    options.size = sizeof options;
    options.entry = "ui/app.xml";
    options.onWebCall = receive;
    if (testing) options.onConsole = [](ZionJSWindow*,int,const char* src,int line,const char* message,void*) {
        writeLine(STD_ERROR_HANDLE, string(src ? src : "") + ":" + std::to_string(line) + " " + message);
    };
    auto window = zionjsCreateWindow(&options);
    if (!window) { writeLine(STD_ERROR_HANDLE, zionjsGetLastError()); return 7; }
    if (!SetWindowSubclass((HWND)zionjsGetHwnd(window),guardClose,1,0)) return 7;
    if (!testing) return zionjsRunWindow(window);
    auto view = (wkeWebView*)zionjsGetWebView(window);
    for (int i = 0; i < 100; ++i) {
        MSG msg;
        while (PeekMessage(&msg, nullptr, 0, 0, PM_REMOVE)) {
            TranslateMessage(&msg);
            DispatchMessage(&msg);
        }
        Sleep(5);
    }
    string output = eval(view, readFile(base.parent_path() / "tests" / "smoke.js"));
    writeLine(STD_OUTPUT_HANDLE, output);
    if (_wgetenv(L"ZRULEDIT_CAPTURE")) {
        int width = wkeGetWidth(view), height = wkeGetHeight(view);
        std::vector<unsigned char> pixels(size_t(width) * height * 4);
        wkePaint2(view, pixels.data(), width * 4);
        BITMAPFILEHEADER header = {};
        BITMAPINFOHEADER info = {};
        header.bfType = 0x4d42;
        header.bfOffBits = sizeof header + sizeof info;
        header.bfSize = header.bfOffBits + DWORD(pixels.size());
        info.biSize = sizeof info;
        info.biWidth = width;
        info.biHeight = -height;
        info.biBitCount = 32;
        info.biPlanes = 1;
        fs::create_directories(home);
        std::ofstream image(home / "view.bmp", std::ios::binary);
        image.write((const char*)&header,sizeof header);
        image.write((const char*)&info,sizeof info);
        image.write((const char*)pixels.data(),pixels.size());
    }
    zionjsDestroyWindow(window);
    return output == "PASS" ? 0 : 1;
}

int wmain(int argc, wchar_t** argv) {
    wchar_t exe[32768];
    GetModuleFileNameW(nullptr, exe, 32768);
    base = fs::path(exe).parent_path();
    home = _wgetenv(L"USERPROFILE");
    profile = fs::path(_wgetenv(L"APPDATA")) / "zruledit/settings.json";
    try {
        if (argc == 1) return runWindow();
        if (argc == 2 && !wcscmp(argv[1], L"--smoke") && _wgetenv(L"ZRULEDIT_TEST_HOME")) {
            testing = true;
            home = _wgetenv(L"ZRULEDIT_TEST_HOME");
            profile = home / "settings.json";
            return runWindow();
        }
        if (argc == 4 && !wcscmp(argv[1], L"open") && !wcscmp(argv[2], L"--file")) {
            initial = fs::absolute(argv[3]).u8string();
            return runWindow();
        }
        Json array(cJSON_CreateArray(), cJSON_Delete);
        for (int i = 1; i < argc; ++i)
            cJSON_AddItemToArray(array.get(), cJSON_CreateString(fs::path(argv[i]).u8string().c_str()));
        return runCli(printJson(array.get()));
    } catch (const std::exception& e) {
        writeLine(STD_ERROR_HANDLE, e.what());
        return 7;
    }
}
