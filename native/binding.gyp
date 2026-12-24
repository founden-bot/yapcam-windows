{
  "targets": [
    {
      "target_name": "yapcam_store",
      "sources": ["store.cc"],
      "defines": ["NAPI_VERSION=8", "WIN32_LEAN_AND_MEAN", "NOMINMAX", "UNICODE", "_UNICODE"],
      "libraries": ["WindowsApp.lib"],
      "msvs_settings": {
        "VCCLCompilerTool": { "ExceptionHandling": 1, "AdditionalOptions": ["/std:c++20", "/permissive-"] }
      }
    }
  ]
}
