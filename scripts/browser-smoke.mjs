// Optional automated browser regression test. Install Playwright and its Chromium
// browser first. Runs against an isolated temporary SQLite database.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import {createApp,createStorage} from "../server.mjs";
const storage=createStorage(":memory:");
const server=createApp(storage);
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const base="http://127.0.0.1:"+server.address().port;
let browser;
try {
 browser=await chromium.launch();
 const desktop=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await desktop.newPage();
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 await page.goto(base);
 await page.getByRole("heading",{name:"Montréal weekend",exact:true}).waitFor();
 await page.getByRole("button",{name:"Add expense",exact:true}).click();
 await page.getByLabel("Description",{exact:true}).fill("Test picnic");
 await page.getByLabel("Amount (CAD)",{exact:true}).fill("40.01");
 await page.getByRole("button",{name:"Save",exact:true}).click();
 await page.getByText("$873.21",{exact:true}).first().waitFor();
 mkdirSync("artifacts",{recursive:true});
 await page.screenshot({path:"artifacts/desktop.png",fullPage:true});
 await page.getByRole("button",{name:"Share trip",exact:true}).click();
 await page.getByRole("button",{name:"Create invite",exact:true}).click();
 await page.getByText("Shared trip · Synced",{exact:true}).waitFor();
 assert.match(page.url(),/#trip=[A-Za-z0-9_-]{43}$/);
 // New context has no persisted browser data: it uses the server-side invite.
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const phone=await mobile.newPage();phone.on("pageerror",error=>errors.push(error.message));
 await phone.goto(page.url());
 await phone.getByText("$873.21",{exact:true}).first().waitFor();
 assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await phone.screenshot({path:"artifacts/mobile.png",fullPage:true});
 await phone.getByRole("button",{name:"Itinerary",exact:true}).click();
 await phone.getByRole("button",{name:"Add activity",exact:true}).first().click();
 await phone.getByLabel("Activity",{exact:true}).fill("Test city walk");
 await phone.getByLabel("Location",{exact:true}).fill("City centre");
 await phone.getByRole("button",{name:"Save",exact:true}).click();
 await phone.getByText("Test city walk",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Itinerary",exact:true}).click();
 await page.getByText("Test city walk",{exact:true}).waitFor({timeout:10000});
 assert.deepEqual(errors,[]);
 console.log("Desktop, mobile layout, expense entry, invite and cross-device sync checks passed.");
} finally {
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));storage.close();
}
