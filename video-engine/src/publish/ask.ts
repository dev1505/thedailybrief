import * as readline from "readline";

/** one question in the terminal; "" when there is nobody to answer */
export const ask = (q: string) =>
  new Promise<string>((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let got = false;
    rl.question(q, (a) => ((got = true), rl.close(), resolve(a)));
    rl.on("close", () => !got && resolve(""));
  });
