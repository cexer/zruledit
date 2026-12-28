solution("zruledit", function()
    configurations {"lib-debug", "lib-release"}
    platforms {"x64"}
    removeplatforms {"x32"}
    project("zruledit", function()
        category("WindowedApp")
        entrypoint("wmainCRTStartup")
        directory("build")
        sourcedirs {"src"}
        local sdk = "../../libraries/zionjs/"
        files {"src/resource.rc", sdk .. "3rdparty/cJSON/cJSON.c"}
        includedirs {sdk .. "include", sdk .. "3rdparty/cJSON"}
        libdirs {sdk .. "lib"}
        links {"zionjs", "wke", "user32", "comdlg32", "bcrypt", "comctl32"}
        cppdialect("C++17")
        defines {"NOMINMAX", "UNICODE", "_UNICODE", "_CRT_SECURE_NO_WARNINGS"}
        buildoptions {"/utf-8"}
        targetdir("bin")
        targetname("zruledit")
        targetsuffix("")
        postbuildcmds {}
    end)
end)



