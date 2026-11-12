/**
 * @flow
 */
type Props = {| count: number, label: string |};

function wrap(f: any): any {
  return f;
}

export function badge(props: Props): string {
  return props.count > 99 ? '99+' : props.label + props.count;
}

export default wrap(badge) as component(
  ...props: Props
);
