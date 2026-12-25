# Vespera Quill Library

Each character, persona, and image lives in its own folder:

- `library/characters/<id>/meta.json` plus optional portrait files
- `library/personas/<id>/meta.json` plus optional portrait files
- `library/images/<id>/meta.json` plus the image file

When you launch with `start-windows.bat`, `start.sh`, or `npm run dev`, the local `/api/library` bridge reads and writes these folders. If the app is opened as static files, the same Library tab falls back to IndexedDB.
