# eval/runs 目录说明

这里放 P6 实验的**原始运行记录**（基线组 / 网络组 / 面板走查），供 `../../06-validation-and-rollout.md` §3 的止损线判读。不是验收报告、评分卡或签字；不写「通过/不通过」。

## 命名与结构

```text
runs/
├── baseline-<YYYY-MM-DD>/       # 基线组：P4 前 / 冻结副本，旧 10 工具 + 旧 skill
│   ├── manifest.md
│   ├── answers/T01.md … T12.md
│   ├── citations.md
│   ├── scoring-blind.md
│   └── trigger-log.md
├── network-<YYYY-MM-DD>/        # 网络组：P4 后 4 工具 + P2 annotations + P3 字段 + basis
└── walkthrough-<YYYY-MM-DD>/    # 面板走查（2–3 名独立评审者）
    ├── reviewer-1.md …
    ├── merged.md
    └── audit-vs-human.md
```

## 硬规则

1. 运行前冻结 `../tasks.md` 与止损线；跑后只追加 `amend-*.md`，不改原记录。
2. 答题 agent 看不到 `docs/plans/`（含本目录、`tasks.md`、`06`）；项目副本必须删掉 `docs/plans/` 并用 grep 确认无任务/期望关键词。
3. 写任务（T11/T12）只在项目副本里跑；真实仓库、`packs/` 库不得被实验改动。
4. 逐条引用核对；判读盲组；不合成总分、不排名；允许等价正确解。
5. 原始答案原样保留（含错误）；长文本可另存 `.raw.txt`；不存密钥/个人路径，分享前脱敏。
6. 模板见 `../run-template.md`；填表示意不是结果。

## 当前状态

- 2026-12-19：目录与模板建立，**尚未运行**；无任何实验数据。
