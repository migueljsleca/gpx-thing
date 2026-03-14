Repo-local startup library for the app.

Place GPX files anywhere inside this folder and reference them from `manifest.json`.

Example:

```json
{
  "files": [
    { "path": "morning-run.gpx" }
  ],
  "folders": [
    {
      "name": "Trail da Calheta",
      "files": [
        { "path": "trail-da-calheta/2024.gpx", "name": "Trail da Calheta 2024" },
        { "path": "trail-da-calheta/2025.gpx", "name": "Trail da Calheta 2025" }
      ]
    }
  ]
}
```

Behavior:

- On local app startup, if `manifest.json` contains any entries, the app clears the current file tree and reloads it from this folder.
- Top-level `files` become ungrouped GPX files.
- `folders` become file-tree folders, with their GPX files loaded inside them in manifest order.
