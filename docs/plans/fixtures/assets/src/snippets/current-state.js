// P1 fixture 快照：单一布尔同时驱动视觉当前态与 aria 属性。
export function currentState(activeId, id) {
  return activeId === id
}

export function tabProps(activeId, id) {
  const on = currentState(activeId, id)
  return {
    'aria-selected': on ? 'true' : 'false',
    tabIndex: on ? 0 : -1,
    'data-current': on ? 'true' : 'false',
  }
}
