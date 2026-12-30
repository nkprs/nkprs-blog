# nkprs · технический блог

Статический сайт на Astro 7. Корень показывает выбор языка, ленты находятся
в `ru/` и `en/`, статьи — в `{lang}/posts/{slug}/`. Индексация отключена
через noindex. Аналитика не подключена.

## Работа с чистым клоном

```sh
nvm install
nvm use
npm ci
npm test
npm run check
npm run build
npm run preview
```

Без материалов ленты пусты. Для работы со статьями сначала выполните
`npm ci` и `npm run refresh` в соседнем приватном клоне nkprs-content.
Его скрипт создаёт только проверенные файлы в `src/generated/posts/`.
Этот каталог игнорируется Git. Не кладите исходники в public.

## Проверка двух вариантов размещения

После подготовки тестовой статьи с блоком Go, изображением и ссылкой
на главную выполните из nkprs-blog следующие команды. Для smoke нужен
локальный Google Chrome и свободный порт 4382.

```sh
export BLOG_SITE=https://nkprs.ru BLOG_BASE=/
npm run build && npm run smoke
export BLOG_SITE=https://nkprs.github.io BLOG_BASE=/nkprs-blog/
npm run build && npm run smoke
npm run preview
```

Открывайте URL из вывода preview. Сборка всегда пишется в dist/.
Параметры сборки не меняют DNS или настройки Pages. Тест smoke рассчитан
на пробную статью первой в русской ленте. В dev по умолчанию используется
база /nkprs-blog/. Проверка post: выполняется при отборе в приватном
репозитории, преобразование ссылок — в remark при сборке.
