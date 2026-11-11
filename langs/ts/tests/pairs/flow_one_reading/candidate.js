// @flow
export function createThing(base: number): Object {
  function cloneIt(props: Object): Object {
    const clone: Object = {
      text: props.flag
        ? show((props.children: any) + '', base)
        : null,
      hidden: !!props.hidden,
    };
    if (props.flag) {
      clone.extra = 1;
    }
    return clone;
  }

  function show(text: string, n: number): string {
    return text + ':' + n;
  }
  return {cloneIt, show};
}
