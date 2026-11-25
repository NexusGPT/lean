export function evaluate() {
let result = 0;
for (let i = 0; i < 800000; i++) result += Math.sqrt(i);
return result;
}
