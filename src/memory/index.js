// 记忆子系统 barrel：catalog/配置、存储、服务、工具、命令。
// 业务方（index.js）用 createMemoryService / createMemoryTools / createMemoryCommand。

export {
  MEMORY_DOMAINS,
  MEMORY_METHODS,
  MEMORY_PRESETS,
  MEMORY_TOOL_GROUPS,
  DEFAULT_MEMORY_PRESET,
  RECOMMENDED_MEMORY_PRESET,
  methodById,
  listMethods,
  presetById,
  domainById,
  toolGroupById,
  isOn as isMethodValueOn,
} from './catalog.js'

export {
  DEFAULT_MEMORY_CONFIG,
  PRESET_IDS,
  SESSION_MODES,
  normalizeMemoryConfig,
  normalizePreset,
  resolveMemoryConfig,
  readRuntimeSettings,
  updateRuntimeSettings,
  settingsPath,
  validateMethodValue,
  valueSupported,
  isOn,
  valueOf,
  diffFromPreset,
  presetList,
  enabledOf,
} from './config.js'

export {
  IMPLEMENTED,
  implementedOf,
  implementedCounts,
} from './implemented.js'

export {
  STORE_SCHEMA,
  STORE_FORMATS,
  DEFAULT_FORMAT,
  ENTRY_MARK,
  storeDir,
  readStore,
  readStoreStrict,
  writeStore,
  withStoreLock,
  parseEntryDocument,
  entryDocument,
  renderIndex,
  appendAudit,
  readAudit,
  appendInjection,
  readInjections,
  createBackup,
  listBackups,
  backupName,
  storeFiles,
} from './store.js'

export { MEMORY_SCOPES, resolveMemoryContext, projectKeyOf } from './context.js'

export {
  createMemoryService,
  ENTRY_KINDS,
  ENTRY_STATUSES,
  ENTRY_TRUSTS,
  MEMORY_TOOL_NAMES,
  MEMORY_BASE_TOOL_NAMES,
} from './service.js'

export { createMemoryTools } from './tools.js'
export { createMemoryCommand, MEMORY_HELP } from './command.js'
export { nowIso, newEntryId, isIsoTime, redactSecrets, clip, truncate, firstLine, parseArgv, parseFlags, sha12 } from './util.js'
