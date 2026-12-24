# Рефлексия: OpenSpec и Spec Kit

## Что реально есть в репозитории

- **OpenSpec** настроен и использован: `openspec/config.yaml` (schema `spec-driven`), основной spec `openspec/specs/task-filtering/spec.md` (9 требований), архив `openspec/changes/archive/2026-12-24-task-filter/` и активное изменение `openspec/changes/task-keyboard-shortcuts/` (proposal, delta-spec на 10 требований, design с Mermaid-диаграммой, tasks на 12 незавершённых задач).
- **Spec Kit** только инициализирован: `.specify` версии 1.5.1, интеграция `opencode`, скрипты `sh`, последовательная нумерация фич. В `.specify/memory/constitution.md` остался шаблон с плейсхолдерами, а каталог `specs/###-feature/` с реальной спецификацией, планом или задачами не создавался.
- Поэтому сравнение Spec Kit ниже основано на его фактических шаблонах и конфигурации в `.specify/`, а не на выдуманной фиче. Спецификации `practices/practice_05/UI_BEFORE.md`, `LOGIC_BEFORE.md`, `CONTRACT.md`, `UI_AFTER.md`, `LOGIC_AFTER.md` — отдельные документы согласования, не артефакты OpenSpec или Spec Kit.

## Реальные различия спецификаций

| Аспект | OpenSpec в этом репозитории | Spec Kit в этом репозитории |
| --- | --- | --- |
| Единица спецификации | Возможность (capability) и её изменение относительно текущей истины: `openspec/specs/<capability>/spec.md` + delta в `openspec/changes/<change>/specs/...` | Фича и пользовательские истории в `specs/###-feature/spec.md`; шаблон делит её на P1/P2/P3 User Stories |
| Формат требований | `## Purpose`, `## Requirements`, `### Requirement:` с нормативным SHALL/MUST и `#### Scenario:` с `WHEN/THEN`; в delta — `ADDED/MODIFIED/REMOVED/RENAMED Requirements` | User Stories с **Why this priority**, **Independent Test**, Acceptance Scenarios в `Given/When/Then`; Functional Requirements `FR-001` с MUST и пометками `[NEEDS CLARIFICATION]`; Key Entities |
| Критерии успеха | Поведение фиксируется требованиями и сценариями; отдельный блок измеримых Success Criteria шаблоном не предусмотрен | Обязательный раздел **Success Criteria** с измеримыми исходами `SC-001` и раздел **Assumptions** |
| Состав планирования | В одном change: `proposal.md`, delta `specs/`, `design.md`, `tasks.md`; design условный, задачи — чекбоксы в `tasks.md` | Цепочка `specify → plan → tasks → implement`; plan-шаблон предполагает `plan.md`, `research.md`, `data-model.md`, `quickstart.md`, `contracts/`, отдельный `tasks.md` |
| Конституция и контроль | Валидация через CLI (`openspec validate --strict`, `status`, `list`), правила артефактов в `openspec/config.yaml` | `constitution.md` как отдельный документ и Constitution Check в плане; в репозитории конституция пока шаблонная |
| Жизненный цикл | Изменение живёт в `changes/`, затем его delta синхронизируется в основной spec и change архивируется | Feature-спецификация и план создаются в `specs/###-feature/`; отдельного механизма delta-синхронизации в шаблонах нет |
| Валидация формы | Строгая структура заголовков и сценариев проверяется OpenSpec; `task-keyboard-shortcuts` прошёл `--strict` | Шаблон задаёт структуру и подсказки, но в репозитории нет созданной фичи, которую можно было бы проверить |

Главное практическое различие: OpenSpec удобнее для эволюции существующего поведения — он хранит текущую истину по возможностям и явно описывает, что добавляется или меняется. Spec Kit сильнее как продуктовая рамка для новой фичи: пользовательские истории с приоритетами, независимой проверкой, измеримыми критериями успеха и конституцией. При этом в нашем репозитории Spec Kit остался на уровне каркаса, поэтому его преимущества видны только по шаблонам, а не по рабочему процессу.

## Принятые решения

1. **OpenSpec для изменений task-list.** Использовал schema `spec-driven`, новый capability-путь `task-keyboard-shortcuts` и не менял существующий `task-filtering`: горячие клавиши — аддитивное поведение, а фильтрация уже описана отдельной возможностью. Для `task-keyboard-shortcuts` зафиксировал клавиши `1`/`2`/`3`, навигацию `ArrowUp`/`ArrowDown`, `?`, доступный `<dialog>`, защиту от ввода/модификаторов/IME и сохранение фокуса. Реализацию не начинал: все 12 задач остались незавершёнными.
2. **Правило Mermaid и доказательства.** Добавил в `openspec/config.yaml` правило `rules.design` об обязательной Mermaid-диаграмме, повторно получил инструкции через `openspec instructions design`, добавил flowchart в `design.md`. До изменения сохранил оригинал в `evidence/design.md`, а разницу — в `evidence/design.diff`.
3. **Общий контракт для `UI_BEFORE.md` и `LOGIC_BEFORE.md`.** В `CONTRACT.md` выбрал вариант логики для результата `addTask` (`{ ok: true, tasks, task }` / `{ ok: false, error, tasks }`), формат `task-list-v2` (`{ version: 2, tasks }`), строгую проверку `completed === true`, нормализацию названия 1–200 символов, скрытие ошибки по `input` и успешной отправке (но не по `blur`), отдельный `#task-save-status` и трактовку неизвестной ошибки/исключения без изменения данных. После подтверждения создал `UI_AFTER.md` и `LOGIC_AFTER.md`, не меняя код приложения.
4. **Не создавал фиктивную спецификацию Spec Kit.** Поскольку в `.specify` нет конституции с реальными принципами и нет созданной фичи, сравнивал инструменты по фактическим артефактам и шаблонам, а не выдавал ожидаемый результат Spec Kit за существующий.
