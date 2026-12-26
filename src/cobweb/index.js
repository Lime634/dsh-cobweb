// 项目知识网模块的统一出口。
// 集成方（index.js）从 './src/cobweb/index.js' 一次拿到工具工厂、根定位与每轮召回；
// 测试、P5 面板与 CLI 可以直接用下面的底层函数（核心函数不记 activity、不写 overlay）。

export {
  WEB_VERSION,
  CONCEPT_TYPES,
  CONCEPT_STATUS,
  DIR_LABEL,
  PLUGIN_VERSION,
  DECISION_ONLY_FIELDS,
  INFLUENCE_ROLES,
  producerOf,
  normalizeRel,
  isConceptRel,
  scanWeb,
  refExists,
  validateConcept,
  expectedIndexes,
  rebuildIndexes,
  dateString,
  writeConcept,
  removeConcept,
  checkWeb,
  checkCases,
  checkIndexTrust,
  buildResolveCtx,
  findUnsafeString,
} from './web.js'

export { projectDocs, buildProjectIndex, searchProject, libraryDocs, findConcepts } from './search.js'

export { showNode, readAnchorSlice, queryEvidenceEdges } from './read.js'

export { DEFAULT_WEB_DIR, resolveWebDir, webPathOf, findProjectRoot, relativeWebDir } from './root.js'

export { hasProjectMarker, buildBootstrapText, buildRecallText } from './recall.js'

export { createCobwebTools, COBWEB_TOOL_NAMES, COBWEB_ALIAS_NAMES, COBWEB_FIND_KEYS } from './tools.js'

// I1 数据/状态层（P1–P4 共用；P5 直接调用）
export { parseRef, parseNodeId, parseAnchorRef, buildTheoryId, isQuestionKey, isCaseId, isProjectId } from './ids.js'
export { tierOf } from '../bundle.js'
export * from './cases.js'
export * from './projects.js'
export * from './overlay.js'
export * from './basis.js'
export * from './state.js'
export * from './readiness.js'
export * from './anchors.js'

export { freezeCase, addCase } from './freeze.js'
