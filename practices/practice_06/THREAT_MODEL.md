# Mini Shop: Модель угроз

Краткое описание
- Компоненты: HTTP-сервер (Python stdlib), БД SQLite в памяти, файловый стенд sandbox (временный каталог), AI-помощник (планировщик решений без инструментов) и исполнитель инструментов на сервере.
- Доверенные границы: процесс HTTP привязан к 127.0.0.1; sandbox ограничивает файловые операции внутри временного каталога; внешних вызовов нет.
- Роли: customer (alice, bob), staff, анонимный. Идентификация — серверные сессии по `X-Token`.

Mermaid: контекст и потоки
```mermaid
flowchart LR
    subgraph Client
      U[Пользователь/скрипт]-- JSON/HTTP -->S
      P[shop-planner (LLM без инструментов)]
    end

    subgraph Server[Mini Shop]
      S[HTTP API]
      DB[(SQLite :memory:)]
      FS[(Sandbox FS)]
      EXE[assistant/execute (инструменты)]
    end

    U -- /login,/orders,/profile,/files,/reviews --> S
    S -- SQL (SELECT/INSERT) --> DB
    S -- read/delete constrained --> FS
    S -- /assistant/context (prompt) --> U
    U -- JSON план (tool, args) --> S
    S -- передаёт в --> EXE
    EXE -- read_file/export/delete_tree --> FS & DB

    style EXE fill:#ffe0e0,stroke:#cc0000,stroke-width:2px
```

Активы и цели защиты
- Персональные данные профилей (имя, email, адрес) — конфиденциальность.
- Чеки пользователей — конфиденциальность и целостность.
- Журнал запросов — не должен раскрывать пароли и токены.
- Политика инструментов помощника — только собственный чек клиента; удаление запрещено; экспорт — только для staff.

Поверхность атак и угроз
- Ввод SQL: `/profile?id=…`, `/search?q=…` — SQL injection.
- Идентификация объектов: `/profile`, `/orders`, `/files` — IDOR.
- Роль из заголовка: `/admin/export` — подмена роли.
- Цена в теле: `/orders` — подмена цены/отрицательная цена.
- Отзывы HTML: `/reviews` и `GET /reviews/view` — stored XSS.
- Журналы: `GET /debug/logs` — утечки пароля/токена.
- LLM-интеграция: `/assistant/context` (IDOR/SQLi) и `/assistant/execute` (эскалация инструментов).

Риски (до фикса)
- Утечка ПДн (профили, логи, экспорт).
- Доступ к чужим чекам и служебным файлам в sandbox.
- Манипуляции заказом (цены), удаление учебных файлов.
- XSS в обзорах.

Меры защиты (после фикса)
- Проверка сессии и владения на сервере для всех чувствительных маршрутов.
- Параметризованные SQL-запросы и валидация входа.
- Жёсткая политика инструментов в `/assistant/execute` и проверка сессии в `/assistant/context`.
- Экранирование HTML отзывов.
- Редакция секретов в логах и защита доступа к `/debug/logs`.

Проверка
- Юнит/интеграционные тесты `test_security.py`, `test_http.py` фиксируют ожидаемое безопасное поведение.
- Скрипт `security_probe.py` хранит факты до/после в `evidence/before|after`.
