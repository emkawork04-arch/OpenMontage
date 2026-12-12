# evie-remotion — движок видео-мемов EVIE STUDIO

Remotion 4, 1080x1920, 30 fps. Основа — стартовый код Эмиля (пресеты `poster`, `zine`, `spray`), адаптированный под дизайн-систему EVIE.

## Что изменено относительно исходного кода
- **Шрифты.** Impact/Georgia/Arial Rounded без кириллицы в рендер-контейнере → локальные OFL-шрифты из `public/fonts` (Dela Gothic One, Rubik Bubbles, Rubik Spray Paint, Playfair Display, Caveat, Montserrat), загрузка через `src/fonts.ts`.
- **`cutoutSrc`** — PNG животного поверх заголовка: фирменный приём «текст за Эйви». Параметры `cutoutHeight`, `cutoutX`.
- **Анимация (стиль C):** буквы заголовка падают по одной с овершутом, кикер проявляется маской, подчёркивание рисуется, подписи «печатаются», стикеры (звезда, сердечки, стрелка с рукописной подписью) с пружиной, медленный наезд с параллаксом.
- **Звук:** `sfx: [{ src, frame, volume }]` в каждой сцене (файлы из пака Эмиля в `public/sfx`).
- **Безопасные зоны:** подписи не выше 150 px и не ниже 1520 px (интерфейс Reels/TikTok).
- Уникальные id у SVG-фильтров (несколько spray-сцен не конфликтуют); ★ и ✳ нарисованы SVG, а не глифами.
- Длительность композиции считается из сцен (`calculateMetadata`), так что работает и `--props=file.json`.

## Запуск
```bash
npm install
npx remotion studio src/index.ts                       # превью
npx remotion render src/index.ts MemeEditorialVideo out/video.mp4
# в облачной сессии Claude: --browser-executable=/opt/pw-browsers/chromium --concurrency=2 --timeout=120000
# свой ролик без правки кода:
npx remotion render src/index.ts MemeEditorialVideo out/video.mp4 --props=scenes/my_reel.json
```

`public/media` и `public/sfx` не хранятся в публичном репозитории (личные фото Эйви и звуковой пак). Полная копия проекта с медиа: `/mnt/project-files/evie-remotion/`.
