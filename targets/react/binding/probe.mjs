// Single browser operations over the same driver protocol as the iOS probe.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const browser = await chromium.launch({
  executablePath: process.env.POC_BROWSER, headless: true, args: ["--disable-background-networking"]
});
try {
  const page = await browser.newPage({ viewport: {width: 1000, height: 740} });
  const input = page.getByRole("textbox", {name: "Draft"});
  const button = name => page.getByRole("button", {name});
  let output = {ready: true};
  for (;;) {
    const response = await fetch("http://127.0.0.1:18762/driver", {
      method: "POST", body: JSON.stringify(output)
    });
    const { op, value } = await response.json();
    if (op === "stop") break;
    output = {};
    switch (op) {
      case "launch":
        await page.goto("http://127.0.0.1:18761/");
        await input.waitFor();
        break;
      case "type":
        await input.press("End");
        await page.keyboard.type(value);
        break;
      case "tap": {
        const {x,y,width,height} = await button(value).boundingBox();
        await page.mouse.click(x + width / 2, y + height / 2);
        break;
      }
      case "enter":
        await (value === "Draft" ? input : button(value)).press("Enter");
        break;
      case "read":
        output = {
          draft: await input.inputValue(),
          submit: await button("Submit").isEnabled(),
          retry: !!(await button("Retry").count()) && await button("Retry").isEnabled(),
          status: await page.getByRole("status").textContent()
        };
        break;
      case "capture": await page.screenshot({path: value}); break;
      default: throw new Error("Unknown browser operation");
    }
  }
} finally {
  await browser.close();
}
