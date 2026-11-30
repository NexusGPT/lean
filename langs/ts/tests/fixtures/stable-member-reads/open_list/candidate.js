// the sentinel cells of an untyped list raised in place
export function markSentinels(list) {
  for (let k = 0; k <= list.length; k++) {
    if (list[k] === 0xffff) list[k] = 0xffffffff;
  }
  return list;
}
