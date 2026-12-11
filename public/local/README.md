# public/local: your own files

Everything you put in this folder stays on your computer. Git ignores it, so it never ends up in the repository.
Use it for your parish's logo, photos of your prizes and your own sounds.

*Tudo o que puseres nesta pasta fica só no teu computador (o git ignora-a). Serve para o logótipo e os sons da tua paróquia.*

| File | What it does |
| --- | --- |
| `logo.png` (or `.webp`, `.svg`, `.jpg`) | Replaces the title lettering. A white background is cut out automatically (`logoCutout` in `src/config.ts`). |
| `prizes/<name>.jpg` (or `.png`, `.webp`) | A photo of a real prize. Point to it with `photo: 'local/prizes/<name>.jpg'` on that prize in `src/config.ts`. If it can't be loaded, the prize's model shows instead. |
| `sfx/<cue>.mp3` (or `.wav`, `.ogg`, `.m4a`) | Replaces one sound cue. The cue names are listed in [`public/sfx/README.md`](../sfx/README.md). |

Files here take priority over everything else. A cue with no file falls back to a sound synthesised in code.

**Only use files you have the right to use.** Logos, music and TV clips belong to their owners. Playing them at a private event is your
responsibility. Committing them to a public repository is a different thing, and that's why this folder is ignored.
