type Handler = (n: number) => number;
const register = (_spec: { name: string; handlers: { [k: string]: Handler } }): void => {};
const tasks = (_list: { name: string; run: Handler }[]): void => {};

register({
  name: 'calc',
  handlers: {
    add: (n: number) => {
      return n + 2;
    },
    twice: function (n: number) {
      return 2 * n;
    },
  },
});

tasks([
  {
    name: 'step',
    run: (n: number) => {
      return n - 3;
    },
  },
]);
