import { connect } from "stand-kit";
export function setup(name: string): number {
  const conn = connect(name);
  conn.step0();
  conn.step1();
  conn.step2();
  conn.step3();
  conn.step4();
  return name.length + 2;
}
