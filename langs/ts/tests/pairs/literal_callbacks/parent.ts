type Handler = (n: number) => number;
const register = (_spec: { name: string; handlers: { [k: string]: Handler } }): void => {};
const tasks = (_list: { name: string; run: Handler }[]): void => {};

register({
  name: 'calc',
  handlers: {
    add: (n: number) => {
      return n + 1;
    },
    twice: function (n: number) {
      return n * 2;
    },
  },
});

tasks([
  {
    name: 'step',
    run: (n: number) => {
      return n - 1;
    },
  },
]);
