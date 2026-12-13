---
'@sakutto/runtime-wllama': patch
---

Release device-loss listeners after each completion instead of retaining one pending reaction per translation for the lifetime of the runtime. Skip device-loss handling on CPU and keep queued work off a failed GPU worker.
