# Sound cues

The game looks for each cue in this order and plays the first file it finds:

1. `public/local/sfx/<cue>.(mp3|wav|ogg|m4a)`: your own sounds, never committed (see [`public/local/README.md`](../local/README.md))
2. `public/sfx/<cue>.(mp3|wav|ogg|m4a)`: sounds shipped with the game (this folder, empty for now)
3. a short sound synthesised in code (`src/sfx.ts`)

Only add files here that may be redistributed (your own recordings, or CC0 sounds) and credit them below.

| Cue           | When it plays                                                      |
| ------------- | ------------------------------------------------------------------ |
| `abertura`    | Title screen / start of the show                                   |
| `chamada`     | A contestant is called on stage                                    |
| `montra`      | A prize is presented                                               |
| `lance`       | A bid is locked in                                                 |
| `suspense`    | Loops while the price is being revealed                            |
| `preco`       | The price (or a wheel value) lands                                 |
| `vitoria`     | Someone wins a prize                                               |
| `acima`       | Every bid was over the price                                       |
| `roda-musica` | Loops while the wheel spins fast                                   |
| `roda-tick`   | Each value passing the pointer as the wheel slows (keep it short!) |
| `roda-cem`    | Exactly 100 on the wheel                                           |
| `rebentou`    | Over 100 on the wheel                                              |
| `final`       | The Montra Final is won                                            |
| `espetaculo`  | The shout after a win (with no file, the browser says the word)    |

## Credits

None yet.
