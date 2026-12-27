---
type: Decision
title: 网络读模型 readBase 跨请求缓存与写入失效
description: "readBase 是 /okf/net 的共享读取层，每次请求都重新读取 state 目录与 annotations，开销大；引入 TTL(5s)+mtime 缓存减少 I/O，同时在 applyOverlay 写入后主动 invalidateNetCache，避免 stale 数据。"
status: draft
generated: { by: dsh-cobweb/0.4.0, at: "2026-12-26T23:50:16.802Z" }
question_key: net.readbase_cache
options: [ "TTL(5s)+mtime 缓存 + applyOverlay 主动失效", 无缓存，每次重新读取, 纯 TTL 缓存无 mtime 失效 ]
choice: "TTL(5s)+mtime 缓存 + applyOverlay 主动失效"
why: "readBase 是 /okf/net 的共享读取层，每次请求都重新读取 state 目录与 annotations，开销大；引入 TTL(5s)+mtime 缓存减少 I/O，同时在 applyOverlay 写入后主动 invalidateNetCache，避免 stale 数据。"
---


