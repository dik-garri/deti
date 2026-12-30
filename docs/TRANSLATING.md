# Как переводить истории

Русский текст — источник по содержанию. Перевод должен звучать так, будто его сразу написал хороший детский автор на своём языке. Правила для каждого возраста — `WRITING_AGES.md` и `WRITING_GUIDE.md` (главное: это Библия, а не фантазия): они действуют и в переводе.

Файлы: `content/i18n/<язык>/<возраст>/<id>.json`, язык `de`, `en`, `ky`; возраст `2-3`, `4-6`, `7-10`. Проверка: `node tools/check-i18n.mjs <язык> <возраст> [id…]`.

## Что нельзя менять

- Набор полей, их порядок, число страниц, абзацев и пунктов. `id`, `testament`, `image`, `panel`, `series.id` и подобные служебные поля копируются как есть.
- Смысл. Ничего не добавлять к библейскому рассказу и ничего важного не терять. Если русский текст, по-твоему, расходится с Библией, не исправляй молча: переведи близко и сообщи.
- Соответствие картинке: на странице сказано то, что видно на рисунке.

## Как переводить

- Переводить мысль, а не слова. Русский порядок слов, «вот», «а», «и» в начале каждой фразы — не калькировать.
- Читать вслух. Если фраза спотыкается, переписать.
- Повтор-припев одинаков на всех страницах истории и в `thought`/`play`, если в оригинале он там есть.
- Звуки — такие, какими их знают дети этого языка.
- Обращения к Богу просты и тёплы, без церковного канцелярита.
- Прямые цитаты Библии (`verse`, `passage`, `memory`) — только слово в слово из выбранного перевода Библии, никогда не переводить их с русского самому и не писать по памяти.

## 4–6 и 7–10 лет

- `title`, `ref`, `book`, `series.title` — слово в слово из `content/i18n/<язык>/catalog.json`.
- Поле `image` (описание для художника) в файл перевода не включать.
- В `verse`, `passage`, `memory` перевести `ref`, а в `text` поставить ровно `TODO`: стих вставят из выбранного перевода Библии. Библейские слова внутри рассказа — живой пересказ, не цитата.
- Реплики оформлять по правилам языка (в немецком — „…“, не тире).
- 4–6 лет: текст читает взрослый вслух, ребёнок слушает. 7–10: читает сам; тон прямой и уважительный, без «малышового».
- Меры и примеры («футбольное поле») оставлять понятными ребёнку этой страны.

## Немецкий (`de`)

- Kinder werden geduzt; игры для взрослого с ребёнком — «ihr» («Klopft zusammen auf den Tisch»). Просьбы показать: «Wo ist …?», «Zeig mal …».
- Для 2–3 лет: Präsens, короткие главные предложения, никакого Präteritum кроме «war/hatte» и привычного; Perfekt можно. Никаких вложенных придаточных.
- Кавычки „…“, внутри ‚…‘. Тире « – » с пробелами. ß и новая орфография. Местоимения о Боге и Иисусе — со строчной («er», «du»), это норма немецких детских Библий.
- «Господь» — «der Herr», «Ангел» — «Engel», «ковчег» — «Arche» (для малышей «ein riesiges Schiff – die Arche»), «ученики» — для малышей «Freunde», для старших «Jünger», «притча» — «Gleichnis», «Царство Божье» — «Gottes Reich», «Дух Святой» — «der Heilige Geist», «благословить» — «segnen».
- Цитаты для 4–6 и 7–10: Lutherbibel 1912 (общественное достояние). Ссылки: «1. Mose 6–9», «Psalm 23», «Lukas 15,1–7» (запятая между главой и стихом).
- 4–6 и 7–10 лет: рассказ в Präteritum, реплики в Präsens/Perfekt, как в немецких детских Библиях. Волхвы — «weise Männer» или «Sterndeuter» (для малышей «kluge Männer»).
- Нумерация псалмов немецкая: русский Псалом 22 = Psalm 23 (русские 10–146 → +1; сверять).

Книги: Бытие 1. Mose, Исход 2. Mose, Левит 3. Mose, Числа 4. Mose, Второзаконие 5. Mose, Иисус Навин Josua, Судей Richter, Руфь Rut, 1–2 Царств 1.–2. Samuel, 3–4 Царств 1.–2. Könige, Неемия Nehemia, Есфирь Ester, Иов Hiob, Псалтирь Psalm, Исаия Jesaja, Иеремия Jeremia, Даниил Daniel, Иона Jona, Михей Micha, Матфея Matthäus, Марка Markus, Луки Lukas, Иоанна Johannes, Деяния Apostelgeschichte, 1-е Коринфянам 1. Korinther, Галатам Galater, Ефесянам Epheser, 2-е Тимофею 2. Timotheus, Филимону Philemon, Откровение Offenbarung.

Имена: Адам Adam, Ева Eva, Каин Kain, Авель Abel, Ной Noah, Авраам Abraham (до 1. Mose 17 — Abram, если так в русском), Сарра Sara, Лот Lot, Исаак Isaak, Ревекка Rebekka, Иаков Jakob, Исав Esau, Лаван Laban, Рахиль Rahel, Лия Lea, Иосиф Josef, Вениамин Benjamin, Потифар Potifar, фараон Pharao, Моисей Mose, Аарон Aaron, Мариам Mirjam, Иисус Навин Josua, Раав Rahab, Девора Debora, Гедеон Gideon, Самсон Simson, Руфь Rut, Ноеминь Noomi, Вооз Boas, Анна Hanna (мать Самуила; у Луки 2 — Hanna), Илий Eli, Самуил Samuel, Саул Saul, Давид David, Голиаф Goliat, Ионафан Jonatan, Мемфивосфей Mefi-Boschet, Нафан Natan, Соломон Salomo, Илия Elia, Елисей Elisa, Ахав Ahab, Нееман Naaman, Иоас Joasch, Иосия Josia, Неемия Nehemia, Есфирь Ester, Мардохей Mordechai, Аман Haman, Иов Hiob, Исаия Jesaja, Иеремия Jeremia, Даниил Daniel, Навуходоносор Nebukadnezar, Валтасар Belsazar, Седрах/Мисах/Авденаго Schadrach/Meschach/Abed-Nego, Иона Jona, Иисус Jesus, Мария Maria, Иосиф Josef, Захария Zacharias, Елисавета Elisabeth, Иоанн Креститель Johannes der Täufer, Симеон Simeon, Ирод Herodes, Пётр Petrus, Андрей Andreas, Иаков (ап.) Jakobus, Иоанн Johannes, Матфей Matthäus, Фома Thomas, Иуда Judas, Никодим Nikodemus, Иаир Jaïrus, Вартимей Bartimäus, Закхей Zachäus, Марфа Marta, Лазарь Lazarus, Мария Магдалина Maria Magdalena, Пилат Pilatus, Стефан Stephanus, Филипп Philippus, Савл/Павел Saulus/Paulus, Анания Hananias, Корнилий Kornelius, Тавифа Tabita, Сила Silas, Лидия Lydia, Тимофей Timotheus, Онисим Onesimus, Филимон Philemon.

Места: Эдем Eden, Арарат Ararat, Вавилон Babylon (башня — «Turm von Babel»), Ханаан Kanaan, Египет Ägypten, Красное море Schilfmeer (для малышей «das Meer»), Синай Sinai, Иордан Jordan, Иерихон Jericho, Вифлеем Bethlehem, Иерусалим Jerusalem, Кармил Karmel, Сарепта Sarepta, Ниневия Ninive, Назарет Nazareth, Галилея Galiläa, Галилейское озеро See Genezareth, Капернаум Kapernaum, Кана Kana, Самария Samarien, самарянин Samariter, Вифания Betanien, Гефсимания Gethsemane, Голгофа Golgatha, Эммаус Emmaus, Дамаск Damaskus.

## Английский (`en`)

- Американская орфография (color, neighbor), как в World English Bible. Кавычки “…”, внутри ‘…’, апостроф ’. Тире — без пробелов или запятая; тире не злоупотреблять.
- 2–3 года: Present Simple/Continuous, короткие предложения, привычные слова и звуки (splish-splash, knock-knock). Просьбы: “Where is…?”, “Can you find…?”.
- 4–6 и 7–10: рассказ в Past Simple, живые реплики с said/asked. Обращение к ребёнку — you. Без устаревшего (thee, behold, unto) и без наставительного “we must always”.
- Местоимения о Боге и Иисусе — со строчной (he, you), как в современных английских Библиях. «Господь» — the Lord (не Yahweh), «Царство Божье» — God’s kingdom, «Дух Святой» — the Holy Spirit, «притча» — parable (для младших story), «ученики» — disciples (для малышей friends), «ковчег» Ноя — ark, «ковчег завета» — ark of the covenant, «скиния» — tabernacle (God’s tent), волхвы — wise men, «сатрапы» — governors, «мытарь» — tax collector.
- Цитаты для 4–6 и 7–10: World English Bible (общественное достояние), слово в слово. Ссылки: “Genesis 6–9”, “Psalm 23”, “Luke 15:1–7” (двоеточие). Нумерация псалмов английская: русский Псалом 22 = Psalm 23.
- Имена и книги — обычные английские (как в WEB и большинстве детских Библий): Eve, Noah, Rebekah, Isaac, Jacob, Esau, Joseph, Benjamin, Potiphar, Pharaoh (без артикля), Moses, Aaron, Miriam, Joshua, Rahab, Balaam, Deborah, Barak, Sisera, Jael, Gideon, Samson, Delilah, Ruth, Naomi, Boaz, Hannah, Eli, Samuel, Saul, Goliath, Jonathan, Mephibosheth, Solomon, Elijah, Elisha, Ahab, Naaman, Joash, Josiah, Nehemiah, Esther, Mordecai, Haman, Job, Isaiah, Jeremiah, Ebed-Melech, Nebuchadnezzar, Belshazzar, Shadrach/Meshach/Abednego, Jonah, Micah, Zechariah и Elizabeth, John the Baptist, Simeon и Anna, Herod, Peter, James, John, Matthew, Thomas, Judas, Nicodemus, Jairus, Bartimaeus, Zacchaeus, Martha, Lazarus, Mary Magdalene, Pilate, Philip, Saul/Paul, Ananias, Cornelius, Tabitha, Silas, Lydia, Timothy, Onesimus, Philemon.
- Места: the Garden of Eden, the Tower of Babel, Canaan, the Red Sea, Mount Sinai, the Jordan River, Mount Carmel, Zarephath, Nineveh, Galilee, the Sea of Galilee, Capernaum, Cana, Samaria, a Samaritan, Bethany, Gethsemane, Golgotha, Emmaus, Damascus.
