# Translations

The game speaks **Português (Portugal)**, **English**, **Português (Brasil)** and **Español**. It follows the browser's language (English for a language it doesn't speak), and `language` in `src/config.ts` fixes one.

Português (Brasil) and Español are in **beta**: complete, but not yet checked by a native speaker. If you speak one of them, a review is the most useful help there is. Read a file in `src/i18n/`, and open an issue or a pull request with anything that sounds off.

## The words of the show

| | pt-PT | pt-BR | es | en |
| --- | --- | --- | --- | --- |
| Prize | Prémio | Prêmio | Premio | Prize |
| The wheel | A Roda | A Roda | La Ruleta | The Wheel |
| The final | Montra Final | Vitrine Final | Gran Final | Final Showcase |
| Contestant | Concorrente | Participante | Concursante | Contestant |
| A bid | Lance | Lance | Oferta | Bid |
| Spin | Rodar | Girar | Girar | Spin |
| Going over 100 | Rebentou | Estourou | Se pasó | Bust |
| The shout after a win | Espetáculo! | Espetacular! | ¡Espectacular! | Fantastic! |

The game's name, **Acerta no Preço!**, stays the same in every language.

## Style

- **pt-PT**: *tu* to the person running the game, as in the rest of the project.
- **pt-BR**: *você*, and Brazilian words: *tela*, *girar*, *participante*, *prêmio*.
- **es**: neutral Spanish, understood in Spain and Latin America alike: *tú*, never *vosotros*.
- **en**: plain British English.
- Prices are always in euros, written as each language writes them: `12,49 €` in Portuguese and Spanish, `€12.49` in English.

## Adding a language

1. Copy `src/i18n/en.ts` to a new file named after the language (`fr.ts`), and translate every value. Keep the keys. TypeScript stops the build if a line is missing.
2. Translate the example event and prize names in `demo`. Keep the prices and models as they are.
3. Add the language to `LANGUAGES` and `STRINGS` in `src/i18n/languages.ts`, marked `beta: true` until a native speaker has read it, and teach `detectLanguage` its browser code.
4. Run `pnpm check`, and play a round in it with your browser set to that language.
